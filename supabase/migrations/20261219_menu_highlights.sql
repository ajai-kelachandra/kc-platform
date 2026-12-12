-- The offer banner and the bestsellers row on the guest menu. Safe to run more than once.
-- Run after the earlier files.

CREATE TABLE IF NOT EXISTS restaurant_offers (
  restaurant_id UUID PRIMARY KEY REFERENCES restaurants(id) ON DELETE CASCADE,
  message TEXT CHECK (char_length(message) <= 80),
  item_id UUID REFERENCES menu_items(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE restaurant_offers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON restaurant_offers FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON restaurant_offers TO authenticated;

DROP POLICY IF EXISTS "manager_all" ON restaurant_offers;
CREATE POLICY "manager_all" ON restaurant_offers FOR ALL TO authenticated
  USING (restaurant_role(restaurant_id) IN ('OWNER', 'ADMIN', 'MANAGER'))
  WITH CHECK (restaurant_role(restaurant_id) IN ('OWNER', 'ADMIN', 'MANAGER'));

-- What a guest sees: the offer, and the six dishes ordered most in the last 30 days
CREATE OR REPLACE FUNCTION qr_highlights(p_token TEXT)
RETURNS JSON AS $$
  SELECT json_build_object(
    'offer', (SELECT json_build_object('message', f.message, 'itemId', f.item_id)
              FROM restaurant_offers f WHERE f.restaurant_id = t.restaurant_id),
    'bestsellers', COALESCE((
      SELECT json_agg(top.item_id ORDER BY top.sold DESC)
      FROM (
        SELECT oi.item_id, sum(oi.quantity) AS sold
        FROM orders o
        JOIN order_items oi ON oi.order_id = o.id
        JOIN menu_items i ON i.id = oi.item_id AND i.is_available
        WHERE o.restaurant_id = t.restaurant_id
          AND o.status NOT IN ('CANCELLED', 'REJECTED')
          AND o.created_at > now() - interval '30 days'
        GROUP BY oi.item_id
        ORDER BY sold DESC
        LIMIT 6
      ) top), '[]'::json))
  FROM restaurant_tables t
  JOIN restaurants r ON r.id = t.restaurant_id
  WHERE t.qr_token = p_token AND t.is_active
    AND r.registration_status = 'APPROVED' AND r.operational_status = 'ACTIVE';
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION qr_highlights(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION qr_highlights(TEXT) TO anon, authenticated;

SELECT 'Offer banner and bestsellers are ready' AS result;
