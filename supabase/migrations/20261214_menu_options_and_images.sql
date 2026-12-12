-- Sizes, add-ons, dish photos and the restaurant logo. Safe to run more than once.
-- Run after 20261212_order_actions.sql and 20261213_restaurant_profile.sql.
-- If you ever run an earlier QR ordering file again, run this one again too.

ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS logo_url TEXT;

-- Restaurants have no direct access to these tables: they use the functions below
ALTER TABLE menu_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE menu_addons ENABLE ROW LEVEL SECURITY;
ALTER TABLE menu_item_addons ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON menu_variants, menu_addons, menu_item_addons FROM anon, authenticated;

-- An add-on that no dish uses any more is removed
CREATE OR REPLACE FUNCTION remove_unused_addon()
RETURNS TRIGGER AS $$
BEGIN
  DELETE FROM menu_addons WHERE id = OLD.addon_id AND NOT EXISTS (SELECT 1 FROM menu_item_addons WHERE addon_id = OLD.addon_id);
  RETURN OLD;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;
DROP TRIGGER IF EXISTS unused_addon ON menu_item_addons;
CREATE TRIGGER unused_addon AFTER DELETE ON menu_item_addons FOR EACH ROW EXECUTE FUNCTION remove_unused_addon();

CREATE OR REPLACE FUNCTION item_options(p_item UUID)
RETURNS JSON AS $$
  SELECT json_build_object(
    'variants', COALESCE((
      SELECT json_agg(json_build_object('id', v.id, 'name', v.name, 'extra', v.price_adjustment) ORDER BY v.display_order)
      FROM menu_variants v WHERE v.item_id = p_item AND v.is_active), '[]'::json),
    'groups', COALESCE((
      SELECT json_agg(g.data ORDER BY g.name)
      FROM (
        SELECT a.selection_group AS name, json_build_object('name', a.selection_group,
          'min', min(a.min_selections), 'max', max(a.max_selections),
          'addons', json_agg(json_build_object('id', a.id, 'name', a.name, 'price', a.price) ORDER BY a.name)) AS data
        FROM menu_addons a JOIN menu_item_addons l ON l.addon_id = a.id
        WHERE l.item_id = p_item AND a.is_active
        GROUP BY a.selection_group
      ) g), '[]'::json)
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;
REVOKE ALL ON FUNCTION item_options(UUID) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION restaurant_item_options(p_item UUID)
RETURNS JSON AS $$
  SELECT item_options(i.id) FROM menu_items i
  WHERE i.id = p_item AND restaurant_role(i.restaurant_id) IN ('OWNER', 'ADMIN', 'MANAGER');
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

-- Replaces all sizes and add-ons of one dish
CREATE OR REPLACE FUNCTION restaurant_save_options(p_item UUID, p JSONB)
RETURNS VOID AS $$
DECLARE
  v_item menu_items%ROWTYPE;
  v_variant JSONB;
  v_group JSONB;
  v_addon JSONB;
  v_id UUID;
  v_order INTEGER := 0;
  v_min INTEGER;
  v_max INTEGER;
  v_count INTEGER;
BEGIN
  SELECT * INTO v_item FROM menu_items WHERE id = p_item FOR UPDATE;
  IF COALESCE(restaurant_role(v_item.restaurant_id), '') NOT IN ('OWNER', 'ADMIN', 'MANAGER') THEN
    RAISE EXCEPTION 'You cannot change this dish.';
  END IF;
  IF jsonb_array_length(p->'variants') > 10 OR jsonb_array_length(p->'groups') > 10 THEN
    RAISE EXCEPTION 'Use at most 10 sizes and 10 add-on groups.';
  END IF;

  DELETE FROM menu_variants WHERE item_id = p_item;
  FOR v_variant IN SELECT * FROM jsonb_array_elements(p->'variants') LOOP
    IF COALESCE(trim(v_variant->>'name'), '') = '' THEN RAISE EXCEPTION 'Give every size a name.'; END IF;
    IF v_item.base_price + (v_variant->>'extra')::NUMERIC < 0 THEN RAISE EXCEPTION 'A size cannot cost less than zero.'; END IF;
    v_order := v_order + 1;
    INSERT INTO menu_variants (item_id, name, price_adjustment, display_order)
    VALUES (p_item, left(trim(v_variant->>'name'), 100), (v_variant->>'extra')::NUMERIC, v_order);
  END LOOP;

  DELETE FROM menu_item_addons WHERE item_id = p_item;
  FOR v_group IN SELECT * FROM jsonb_array_elements(p->'groups') LOOP
    v_count := jsonb_array_length(v_group->'addons');
    v_min := (v_group->>'min')::INTEGER;
    v_max := (v_group->>'max')::INTEGER;
    IF COALESCE(trim(v_group->>'name'), '') = '' OR v_count NOT BETWEEN 1 AND 20 THEN
      RAISE EXCEPTION 'Each add-on group needs a name and 1 to 20 add-ons.';
    END IF;
    IF v_min IS NULL OR v_max IS NULL OR v_min < 0 OR v_max < 1 OR v_min > v_max OR v_min > v_count THEN
      RAISE EXCEPTION 'Check the minimum and maximum for %.', v_group->>'name';
    END IF;
    FOR v_addon IN SELECT * FROM jsonb_array_elements(v_group->'addons') LOOP
      IF COALESCE(trim(v_addon->>'name'), '') = '' OR COALESCE((v_addon->>'price')::NUMERIC, -1) < 0 THEN
        RAISE EXCEPTION 'Give every add-on a name and a price of zero or more.';
      END IF;
      INSERT INTO menu_addons (restaurant_id, name, price, selection_group, min_selections, max_selections, is_required)
      VALUES (v_item.restaurant_id, left(trim(v_addon->>'name'), 100), (v_addon->>'price')::NUMERIC,
        left(trim(v_group->>'name'), 100), v_min, v_max, v_min > 0)
      RETURNING id INTO v_id;
      INSERT INTO menu_item_addons (item_id, addon_id) VALUES (p_item, v_id);
    END LOOP;
  END LOOP;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;
REVOKE ALL ON FUNCTION restaurant_item_options(UUID), restaurant_save_options(UUID, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION restaurant_item_options(UUID), restaurant_save_options(UUID, JSONB) TO authenticated;

-- Pictures: anyone can view them; a restaurant can only add or remove files in its own folder
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('menu-images', 'menu-images', TRUE, 2097152, ARRAY['image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO UPDATE SET public = TRUE, file_size_limit = EXCLUDED.file_size_limit, allowed_mime_types = EXCLUDED.allowed_mime_types;

CREATE OR REPLACE FUNCTION can_manage_images(p_path TEXT)
RETURNS BOOLEAN AS $$
  SELECT CASE WHEN split_part(p_path, '/', 1) ~ '^[0-9a-f-]{36}$'
    THEN COALESCE(restaurant_role(split_part(p_path, '/', 1)::UUID) IN ('OWNER', 'ADMIN', 'MANAGER'), FALSE)
    ELSE FALSE END;
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

DROP POLICY IF EXISTS "restaurant_images_read" ON storage.objects;
CREATE POLICY "restaurant_images_read" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'menu-images' AND can_manage_images(name));
DROP POLICY IF EXISTS "restaurant_images_add" ON storage.objects;
CREATE POLICY "restaurant_images_add" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'menu-images' AND can_manage_images(name));
DROP POLICY IF EXISTS "restaurant_images_remove" ON storage.objects;
CREATE POLICY "restaurant_images_remove" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'menu-images' AND can_manage_images(name));

CREATE OR REPLACE FUNCTION restaurant_set_logo(p_restaurant UUID, p_url TEXT)
RETURNS VOID AS $$
BEGIN
  IF COALESCE(restaurant_role(p_restaurant), '') NOT IN ('OWNER', 'ADMIN') THEN
    RAISE EXCEPTION 'Only the owner or an admin can change the logo.';
  END IF;
  IF p_url IS NOT NULL AND position('/menu-images/' || p_restaurant || '/' IN p_url) = 0 THEN
    RAISE EXCEPTION 'Upload the logo from this screen.';
  END IF;
  UPDATE restaurants SET logo_url = p_url, updated_at = now() WHERE id = p_restaurant;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;
REVOKE ALL ON FUNCTION restaurant_set_logo(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION restaurant_set_logo(UUID, TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION qr_menu(p_token TEXT)
RETURNS JSON AS $$
  SELECT json_build_object(
    'restaurant', r.name,
    'table', t.table_number,
    'open', s.id IS NOT NULL,
    'accepting', COALESCE((SELECT accepting_orders FROM restaurant_settings WHERE restaurant_id = r.id), TRUE),
    'taxRate', COALESCE((SELECT tax_percentage FROM restaurant_settings WHERE restaurant_id = r.id), 0),
    'serviceRate', COALESCE((SELECT service_charge_percentage FROM restaurant_settings WHERE restaurant_id = r.id), 0),
    'categories', COALESCE((
      SELECT json_agg(json_build_object('id', c.id, 'name', c.name) ORDER BY c.display_order, c.name)
      FROM menu_categories c WHERE c.restaurant_id = r.id AND c.is_active), '[]'::json),
    'items', COALESCE((
      SELECT json_agg(json_build_object('id', i.id, 'category_id', i.category_id, 'name', i.name,
        'description', i.description, 'price', i.base_price, 'veg', COALESCE(i.dietary_labels ? 'veg', false),
        'image', i.image_url, 'options', item_options(i.id))
        ORDER BY i.display_order, i.name)
      FROM menu_items i WHERE i.restaurant_id = r.id AND i.is_available), '[]'::json),
    'orders', COALESCE((
      SELECT json_agg(json_build_object('id', o.id, 'status', o.status, 'total', o.total_amount, 'reason', o.rejection_reason,
        'items', (SELECT json_agg(json_build_object('name', oi.item_name_snapshot || COALESCE(' (' || NULLIF(concat_ws(', ', oi.variant_name_snapshot,
          (SELECT string_agg(x->>'name', ', ') FROM jsonb_array_elements(oi.addons_snapshot) x)), '') || ')', ''), 'quantity', oi.quantity))
                  FROM order_items oi WHERE oi.order_id = o.id)) ORDER BY o.created_at)
      FROM orders o WHERE o.table_session_id = s.id), '[]'::json)
  )
  FROM restaurant_tables t
  JOIN restaurants r ON r.id = t.restaurant_id
  LEFT JOIN table_sessions s ON s.table_id = t.id AND s.status = 'OPEN'
  WHERE t.qr_token = p_token AND t.is_active
    AND r.registration_status = 'APPROVED' AND r.operational_status = 'ACTIVE';
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

-- p_items looks like [{"id": "<menu item id>", "quantity": 2}]. Prices always come from the menu.
CREATE OR REPLACE FUNCTION qr_place_order(p_token TEXT, p_items JSONB, p_notes TEXT DEFAULT NULL, p_key UUID DEFAULT NULL)
RETURNS UUID AS $$
DECLARE
  v_session table_sessions%ROWTYPE;
  v_table restaurant_tables%ROWTYPE;
  v_line JSONB;
  v_item menu_items%ROWTYPE;
  v_qty INTEGER;
  v_order UUID;
  v_subtotal NUMERIC(12, 2) := 0;
  v_tax_rate NUMERIC;
  v_tax NUMERIC(12, 2);
  v_service_rate NUMERIC;
  v_service NUMERIC(12, 2);
  v_variant menu_variants%ROWTYPE;
  v_variant_name TEXT;
  v_addon_ids UUID[];
  v_addons JSONB;
  v_addon_total NUMERIC(12, 2);
  v_unit NUMERIC(12, 2);
BEGIN
  SELECT * INTO v_table FROM restaurant_tables WHERE qr_token = p_token AND is_active;
  IF NOT FOUND OR NOT EXISTS (
    SELECT 1 FROM restaurants WHERE id = v_table.restaurant_id
      AND registration_status = 'APPROVED' AND operational_status = 'ACTIVE'
  ) THEN RAISE EXCEPTION 'Ordering is not available right now.'; END IF;

  IF EXISTS (SELECT 1 FROM restaurant_settings WHERE restaurant_id = v_table.restaurant_id AND NOT accepting_orders) THEN
    RAISE EXCEPTION 'The restaurant is not taking orders right now.';
  END IF;

  SELECT * INTO v_session FROM table_sessions WHERE table_id = v_table.id AND status = 'OPEN' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Ordering is not open for this table yet. Please ask the staff.'; END IF;

  -- The same basket sent again, for example after a lost connection, returns the first order
  IF p_key IS NOT NULL THEN
    SELECT id INTO v_order FROM orders WHERE table_session_id = v_session.id AND client_key = p_key;
    IF FOUND THEN RETURN v_order; END IF;
  END IF;

  IF jsonb_typeof(p_items) IS DISTINCT FROM 'array' OR jsonb_array_length(p_items) NOT BETWEEN 1 AND 50 THEN
    RAISE EXCEPTION 'Choose between 1 and 50 dishes.';
  END IF;
  IF (SELECT count(*) FROM orders WHERE table_session_id = v_session.id) >= 20 THEN
    RAISE EXCEPTION 'Too many orders for this table. Please ask the staff.';
  END IF;

  INSERT INTO orders (restaurant_id, branch_id, table_id, table_session_id, subtotal, tax_amount, total_amount, customer_notes, client_key)
  VALUES (v_table.restaurant_id, v_table.branch_id, v_table.id, v_session.id, 0, 0, 0, left(p_notes, 500), p_key)
  RETURNING id INTO v_order;

  FOR v_line IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    v_qty := (v_line->>'quantity')::INTEGER;
    IF v_qty IS NULL OR v_qty NOT BETWEEN 1 AND 50 THEN RAISE EXCEPTION 'Quantity must be between 1 and 50.'; END IF;

    SELECT * INTO v_item FROM menu_items
    WHERE id = (v_line->>'id')::UUID AND restaurant_id = v_table.restaurant_id AND is_available;
    IF NOT FOUND THEN RAISE EXCEPTION 'A dish is no longer available. Please refresh the menu.'; END IF;

    -- A dish with sizes needs exactly one of them
    v_unit := v_item.base_price;
    v_variant_name := NULL;
    IF EXISTS (SELECT 1 FROM menu_variants WHERE item_id = v_item.id AND is_active) THEN
      SELECT * INTO v_variant FROM menu_variants
      WHERE id = (v_line->>'variantId')::UUID AND item_id = v_item.id AND is_active;
      IF NOT FOUND THEN RAISE EXCEPTION 'Please choose a size for %. Refresh the menu if needed.', v_item.name; END IF;
      v_variant_name := v_variant.name;
      v_unit := v_unit + v_variant.price_adjustment;
    END IF;

    -- Add-ons must belong to the dish and respect each group's limits
    SELECT COALESCE(array_agg(DISTINCT value::UUID), '{}') INTO v_addon_ids
    FROM jsonb_array_elements_text(COALESCE(v_line->'addonIds', '[]'::jsonb));

    SELECT COALESCE(jsonb_agg(jsonb_build_object('name', a.name, 'price', a.price)), '[]'::jsonb), COALESCE(sum(a.price), 0)
    INTO v_addons, v_addon_total
    FROM menu_addons a JOIN menu_item_addons l ON l.addon_id = a.id
    WHERE l.item_id = v_item.id AND a.is_active AND a.id = ANY(v_addon_ids);

    IF jsonb_array_length(v_addons) <> cardinality(v_addon_ids) THEN
      RAISE EXCEPTION 'An add-on is no longer available. Please refresh the menu.';
    END IF;
    IF EXISTS (
      SELECT 1 FROM menu_addons a JOIN menu_item_addons l ON l.addon_id = a.id
      WHERE l.item_id = v_item.id AND a.is_active
      GROUP BY a.selection_group
      HAVING count(*) FILTER (WHERE a.id = ANY(v_addon_ids)) NOT BETWEEN min(a.min_selections) AND max(a.max_selections)
    ) THEN
      RAISE EXCEPTION 'Please check your choices for %.', v_item.name;
    END IF;

    v_unit := v_unit + v_addon_total;
    IF v_unit < 0 THEN RAISE EXCEPTION '% cannot be ordered. Please ask the staff.', v_item.name; END IF;

    INSERT INTO order_items (order_id, item_id, item_name_snapshot, variant_name_snapshot, addons_snapshot, unit_price_snapshot, quantity, line_total)
    VALUES (v_order, v_item.id, v_item.name, v_variant_name, v_addons, v_unit, v_qty, v_unit * v_qty);
    v_subtotal := v_subtotal + v_unit * v_qty;
  END LOOP;

  -- Tax and service charge are added only if the restaurant has saved them
  SELECT tax_percentage, service_charge_percentage INTO v_tax_rate, v_service_rate FROM restaurant_settings WHERE restaurant_id = v_table.restaurant_id;
  v_tax := round(v_subtotal * COALESCE(v_tax_rate, 0) / 100, 2);
  v_service := round(v_subtotal * COALESCE(v_service_rate, 0) / 100, 2);
  UPDATE orders SET subtotal = v_subtotal, tax_amount = v_tax, service_charge = v_service,
    total_amount = v_subtotal + v_tax + v_service WHERE id = v_order;
  RETURN v_order;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION qr_info(p_token TEXT)
RETURNS JSON AS $$
  SELECT json_build_object(
    'logo', r.logo_url, 'description', r.description, 'address', b.address, 'phone', b.phone,
    'hours', COALESCE((
      SELECT json_agg(json_build_object('day', h.day_of_week, 'open', to_char(h.opening_time, 'HH24:MI'),
        'close', to_char(h.closing_time, 'HH24:MI'), 'closed', h.is_closed) ORDER BY h.day_of_week)
      FROM restaurant_operating_hours h WHERE h.branch_id = b.id), '[]'::json))
  FROM restaurant_tables t
  JOIN restaurants r ON r.id = t.restaurant_id
  JOIN restaurant_branches b ON b.id = t.branch_id
  WHERE t.qr_token = p_token AND t.is_active
    AND r.registration_status = 'APPROVED' AND r.operational_status = 'ACTIVE';
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

GRANT EXECUTE ON FUNCTION qr_menu(TEXT), qr_info(TEXT), qr_place_order(TEXT, JSONB, TEXT, UUID) TO anon, authenticated;

SELECT 'Sizes, add-ons and images are ready' AS result;
