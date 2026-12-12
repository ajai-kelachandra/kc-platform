-- Accept, reject and cancel orders, and stop the same order being placed twice.
-- Safe to run more than once. Run after 20261211_restaurant_settings.sql.
-- If you ever run the QR ordering or settings file again, run this one again too.

ALTER TABLE orders ADD COLUMN IF NOT EXISTS client_key UUID;
CREATE UNIQUE INDEX IF NOT EXISTS one_order_per_client_key ON orders (table_session_id, client_key);
GRANT UPDATE (status, updated_at, rejection_reason) ON orders TO authenticated;

-- Orders can only move forward through their steps
CREATE OR REPLACE FUNCTION check_order_status()
RETURNS TRIGGER AS $$
DECLARE
  v_manual BOOLEAN := EXISTS (SELECT 1 FROM restaurant_settings
    WHERE restaurant_id = NEW.restaurant_id AND order_acceptance_mode = 'MANUAL');
BEGIN
  IF NEW.status = OLD.status THEN RETURN NEW; END IF;

  IF NOT (
    (OLD.status = 'NEW' AND NEW.status IN ('ACCEPTED', 'REJECTED', 'CANCELLED'))
    OR (OLD.status = 'NEW' AND NEW.status = 'PREPARING' AND NOT v_manual)
    OR (OLD.status = 'ACCEPTED' AND NEW.status IN ('PREPARING', 'CANCELLED'))
    OR (OLD.status = 'PREPARING' AND NEW.status IN ('READY', 'CANCELLED'))
    OR (OLD.status = 'READY' AND NEW.status IN ('SERVED', 'CANCELLED'))
    OR (OLD.status = 'SERVED' AND NEW.status = 'COMPLETED')
  ) THEN
    RAISE EXCEPTION 'This order has already changed. Please check it again.';
  END IF;

  IF restaurant_role(NEW.restaurant_id) = 'KITCHEN' AND NEW.status IN ('ACCEPTED', 'REJECTED', 'CANCELLED') THEN
    RAISE EXCEPTION 'Your role cannot do this.';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS order_status_rules ON orders;
CREATE TRIGGER order_status_rules BEFORE UPDATE OF status ON orders
  FOR EACH ROW EXECUTE FUNCTION check_order_status();

DROP FUNCTION IF EXISTS qr_place_order(TEXT, JSONB, TEXT);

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
        'description', i.description, 'price', i.base_price, 'veg', COALESCE(i.dietary_labels ? 'veg', false))
        ORDER BY i.display_order, i.name)
      FROM menu_items i WHERE i.restaurant_id = r.id AND i.is_available), '[]'::json),
    'orders', COALESCE((
      SELECT json_agg(json_build_object('id', o.id, 'status', o.status, 'total', o.total_amount, 'reason', o.rejection_reason,
        'items', (SELECT json_agg(json_build_object('name', oi.item_name_snapshot, 'quantity', oi.quantity))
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

    INSERT INTO order_items (order_id, item_id, item_name_snapshot, unit_price_snapshot, quantity, line_total)
    VALUES (v_order, v_item.id, v_item.name, v_item.base_price, v_qty, v_item.base_price * v_qty);
    v_subtotal := v_subtotal + v_item.base_price * v_qty;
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

GRANT EXECUTE ON FUNCTION qr_menu(TEXT), qr_place_order(TEXT, JSONB, TEXT, UUID) TO anon, authenticated;

SELECT 'Order actions are ready' AS result;
