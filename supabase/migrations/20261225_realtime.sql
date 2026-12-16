-- Tells open screens that orders, table sessions or requests changed, so they reload at once.
-- The signal carries no data: each screen reads the change through the same API as before.
-- Safe to run more than once. Run after the earlier files.

CREATE OR REPLACE FUNCTION notify_live()
RETURNS TRIGGER AS $$
DECLARE
  v_row JSONB := to_jsonb(CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END);
  v_restaurant UUID;
  v_token TEXT;
BEGIN
  SELECT restaurant_id, qr_token INTO v_restaurant, v_token
  FROM restaurant_tables WHERE id = (v_row->>'table_id')::UUID;
  v_restaurant := COALESCE((v_row->>'restaurant_id')::UUID, v_restaurant);

  -- Staff: a private channel, only for members of this restaurant
  IF v_restaurant IS NOT NULL THEN
    PERFORM realtime.send('{}'::jsonb, 'changed', 'restaurant:' || v_restaurant, true);
  END IF;
  -- Guests are not signed in: the channel is named by the table code, which only they and staff know
  IF v_token IS NOT NULL THEN
    PERFORM realtime.send('{}'::jsonb, 'changed', 'table:' || v_token, false);
  END IF;
  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  -- A failed signal must never stop an order; the screens still check by themselves
  RAISE WARNING 'notify_live failed: %', SQLERRM;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION notify_live() FROM PUBLIC;

DROP TRIGGER IF EXISTS notify_live ON orders;
CREATE TRIGGER notify_live AFTER INSERT OR UPDATE OR DELETE ON orders
  FOR EACH ROW EXECUTE FUNCTION notify_live();

DROP TRIGGER IF EXISTS notify_live ON table_sessions;
CREATE TRIGGER notify_live AFTER INSERT OR UPDATE OR DELETE ON table_sessions
  FOR EACH ROW EXECUTE FUNCTION notify_live();

DROP TRIGGER IF EXISTS notify_live ON table_requests;
CREATE TRIGGER notify_live AFTER INSERT OR UPDATE OR DELETE ON table_requests
  FOR EACH ROW EXECUTE FUNCTION notify_live();

-- Lets signed-in staff listen to their own restaurant's channel, and no other
DROP POLICY IF EXISTS "staff_listen_own_restaurant" ON realtime.messages;
CREATE POLICY "staff_listen_own_restaurant" ON realtime.messages FOR SELECT TO authenticated
  USING (
    CASE WHEN realtime.topic() ~ '^restaurant:[0-9a-f-]{36}$'
      THEN public.restaurant_role(split_part(realtime.topic(), ':', 2)::uuid) IS NOT NULL
      ELSE false
    END
  );

SELECT 'Live updates are ready' AS result;
