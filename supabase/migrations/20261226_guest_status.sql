-- What changes during a meal, so the guest page can refresh it without loading the whole menu again.
-- Safe to run more than once. Run after the earlier files.
-- The order list matches qr_menu: change both together.

CREATE OR REPLACE FUNCTION qr_status(p_token TEXT)
RETURNS JSON AS $$
  SELECT json_build_object(
    'open', s.id IS NOT NULL,
    'accepting', COALESCE((SELECT accepting_orders FROM restaurant_settings WHERE restaurant_id = r.id), TRUE)
                 AND NOT qr_subscription_locked(p_token),
    'cleaning', qr_cleaning(p_token),
    'requests', qr_requests(p_token),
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

REVOKE ALL ON FUNCTION qr_status(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION qr_status(TEXT) TO anon, authenticated;

SELECT 'Guest status updates are ready' AS result;
