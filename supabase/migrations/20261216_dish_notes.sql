-- A note for each ordered dish, such as "less spicy". Safe to run more than once.
-- Run after 20261214_menu_options_and_images.sql. If you ever run that file or an
-- earlier ordering file again, run this one again too.

ALTER TABLE order_items ADD COLUMN IF NOT EXISTS note TEXT;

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

    INSERT INTO order_items (order_id, item_id, item_name_snapshot, variant_name_snapshot, addons_snapshot, unit_price_snapshot, quantity, line_total, note)
    VALUES (v_order, v_item.id, v_item.name, v_variant_name, v_addons, v_unit, v_qty, v_unit * v_qty, left(NULLIF(trim(v_line->>'note'), ''), 200));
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

GRANT EXECUTE ON FUNCTION qr_place_order(TEXT, JSONB, TEXT, UUID) TO anon, authenticated;

SELECT 'Dish notes are ready' AS result;
