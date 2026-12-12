-- Short order numbers: 1, 2, 3 for each restaurant, starting again every day (India time).
-- Safe to run more than once. Run after 20261216_dish_notes.sql. If you ever run an earlier
-- ordering file again, run this one again too.

ALTER TABLE orders ADD COLUMN IF NOT EXISTS day_number INTEGER;

-- The last number given out. Only the trigger below can read or change it.
CREATE TABLE IF NOT EXISTS order_counters (
  restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  day DATE NOT NULL,
  last INTEGER NOT NULL,
  PRIMARY KEY (restaurant_id, day)
);
ALTER TABLE order_counters ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON order_counters FROM anon, authenticated;

-- One statement counts up, so two tables ordering together cannot get the same number
CREATE OR REPLACE FUNCTION set_order_day_number()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO order_counters AS c (restaurant_id, day, last)
  VALUES (NEW.restaurant_id, (now() AT TIME ZONE 'Asia/Kolkata')::date, 1)
  ON CONFLICT (restaurant_id, day) DO UPDATE SET last = c.last + 1
  RETURNING c.last INTO NEW.day_number;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS order_number_daily ON orders;
CREATE TRIGGER order_number_daily BEFORE INSERT ON orders
  FOR EACH ROW EXECUTE FUNCTION set_order_day_number();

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
      SELECT json_agg(json_build_object('id', o.id, 'number', o.day_number, 'placedAt', o.created_at, 'status', o.status, 'total', o.total_amount, 'reason', o.rejection_reason,
        'items', (SELECT json_agg(json_build_object('name', oi.item_name_snapshot || COALESCE(' (' || NULLIF(concat_ws(', ', oi.variant_name_snapshot,
          (SELECT string_agg(x->>'name', ', ') FROM jsonb_array_elements(oi.addons_snapshot) x)), '') || ')', '') || COALESCE('. Note: ' || oi.note, ''), 'quantity', oi.quantity))
                  FROM order_items oi WHERE oi.order_id = o.id)) ORDER BY o.created_at)
      FROM orders o WHERE o.table_session_id = s.id), '[]'::json)
  )
  FROM restaurant_tables t
  JOIN restaurants r ON r.id = t.restaurant_id
  LEFT JOIN table_sessions s ON s.table_id = t.id AND s.status = 'OPEN'
  WHERE t.qr_token = p_token AND t.is_active
    AND r.registration_status = 'APPROVED' AND r.operational_status = 'ACTIVE';
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

GRANT EXECUTE ON FUNCTION qr_menu(TEXT) TO anon, authenticated;

SELECT 'Order numbers are ready' AS result;
