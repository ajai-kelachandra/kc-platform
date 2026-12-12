-- QR ordering. Safe to run more than once.
-- Run after 20261210_restaurant_owner_and_menu.sql and 20261210_tables_and_sessions.sql.

-- Each table has one permanent code, printed and placed on the table.
-- Ordering works only while that table has an open session.
ALTER TABLE restaurant_tables ADD COLUMN IF NOT EXISTS qr_token TEXT NOT NULL
  DEFAULT replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
CREATE UNIQUE INDEX IF NOT EXISTS restaurant_tables_qr_token ON restaurant_tables (qr_token);
ALTER TABLE table_sessions DROP COLUMN IF EXISTS access_token;

-- Staff may read orders and change only their status
REVOKE ALL ON orders, order_items FROM anon, authenticated;
GRANT SELECT ON orders, order_items TO authenticated;
GRANT UPDATE (status, updated_at) ON orders TO authenticated;

DROP POLICY IF EXISTS "member_read" ON orders;
CREATE POLICY "member_read" ON orders FOR SELECT TO authenticated
  USING (restaurant_role(restaurant_id) IS NOT NULL);
DROP POLICY IF EXISTS "staff_status" ON orders;
CREATE POLICY "staff_status" ON orders FOR UPDATE TO authenticated
  USING (restaurant_role(restaurant_id) IS NOT NULL)
  WITH CHECK (restaurant_role(restaurant_id) IS NOT NULL);
DROP POLICY IF EXISTS "member_read" ON order_items;
CREATE POLICY "member_read" ON order_items FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM orders o WHERE o.id = order_id AND restaurant_role(o.restaurant_id) IS NOT NULL));

-- Diners have no table access at all. They can only use the two functions below,
-- and only with the code printed on a table.
CREATE OR REPLACE FUNCTION qr_menu(p_token TEXT)
RETURNS JSON AS $$
  SELECT json_build_object(
    'restaurant', r.name,
    'table', t.table_number,
    'open', s.id IS NOT NULL,
    'categories', COALESCE((
      SELECT json_agg(json_build_object('id', c.id, 'name', c.name) ORDER BY c.display_order, c.name)
      FROM menu_categories c WHERE c.restaurant_id = r.id AND c.is_active), '[]'::json),
    'items', COALESCE((
      SELECT json_agg(json_build_object('id', i.id, 'category_id', i.category_id, 'name', i.name,
        'description', i.description, 'price', i.base_price, 'veg', COALESCE(i.dietary_labels ? 'veg', false))
        ORDER BY i.display_order, i.name)
      FROM menu_items i WHERE i.restaurant_id = r.id AND i.is_available), '[]'::json),
    'orders', COALESCE((
      SELECT json_agg(json_build_object('id', o.id, 'status', o.status, 'total', o.total_amount,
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
CREATE OR REPLACE FUNCTION qr_place_order(p_token TEXT, p_items JSONB, p_notes TEXT DEFAULT NULL)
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
BEGIN
  SELECT * INTO v_table FROM restaurant_tables WHERE qr_token = p_token AND is_active;
  IF NOT FOUND OR NOT EXISTS (
    SELECT 1 FROM restaurants WHERE id = v_table.restaurant_id
      AND registration_status = 'APPROVED' AND operational_status = 'ACTIVE'
  ) THEN RAISE EXCEPTION 'Ordering is not available right now.'; END IF;

  SELECT * INTO v_session FROM table_sessions WHERE table_id = v_table.id AND status = 'OPEN' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Ordering is not open for this table yet. Please ask the staff.'; END IF;

  IF jsonb_typeof(p_items) IS DISTINCT FROM 'array' OR jsonb_array_length(p_items) NOT BETWEEN 1 AND 50 THEN
    RAISE EXCEPTION 'Choose between 1 and 50 dishes.';
  END IF;
  IF (SELECT count(*) FROM orders WHERE table_session_id = v_session.id) >= 20 THEN
    RAISE EXCEPTION 'Too many orders for this table. Please ask the staff.';
  END IF;

  INSERT INTO orders (restaurant_id, branch_id, table_id, table_session_id, subtotal, tax_amount, total_amount, customer_notes)
  VALUES (v_table.restaurant_id, v_table.branch_id, v_table.id, v_session.id, 0, 0, 0, left(p_notes, 500))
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

  -- Tax is added only if the restaurant has saved a rate
  SELECT tax_percentage INTO v_tax_rate FROM restaurant_settings WHERE restaurant_id = v_table.restaurant_id;
  v_tax := round(v_subtotal * COALESCE(v_tax_rate, 0) / 100, 2);
  UPDATE orders SET subtotal = v_subtotal, tax_amount = v_tax, total_amount = v_subtotal + v_tax WHERE id = v_order;
  RETURN v_order;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

GRANT EXECUTE ON FUNCTION qr_menu(TEXT), qr_place_order(TEXT, JSONB, TEXT) TO anon, authenticated;

SELECT 'QR ordering is ready' AS result;
