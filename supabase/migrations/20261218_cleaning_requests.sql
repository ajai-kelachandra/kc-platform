-- Guests ask for their table to be cleaned; staff mark it done. Safe to run more than once.
-- Run after the earlier files.

CREATE TABLE IF NOT EXISTS table_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  table_id UUID NOT NULL REFERENCES restaurant_tables(id) ON DELETE CASCADE,
  table_session_id UUID NOT NULL REFERENCES table_sessions(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'DONE')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  done_at TIMESTAMPTZ
);
-- Tapping again does not make a second request
CREATE UNIQUE INDEX IF NOT EXISTS one_open_request_per_table ON table_requests (table_id) WHERE status = 'OPEN';

ALTER TABLE table_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON table_requests FROM anon, authenticated;
GRANT SELECT ON table_requests TO authenticated;
GRANT UPDATE (status, done_at) ON table_requests TO authenticated;

DROP POLICY IF EXISTS "staff_read" ON table_requests;
CREATE POLICY "staff_read" ON table_requests FOR SELECT TO authenticated
  USING (restaurant_role(restaurant_id) IN ('OWNER', 'ADMIN', 'MANAGER', 'WAITER', 'CASHIER'));
DROP POLICY IF EXISTS "staff_done" ON table_requests;
CREATE POLICY "staff_done" ON table_requests FOR UPDATE TO authenticated
  USING (restaurant_role(restaurant_id) IN ('OWNER', 'ADMIN', 'MANAGER', 'WAITER', 'CASHIER'))
  WITH CHECK (restaurant_role(restaurant_id) IN ('OWNER', 'ADMIN', 'MANAGER', 'WAITER', 'CASHIER'));

-- Only while the table's session is open, so a copied code cannot call staff to an empty table later
CREATE OR REPLACE FUNCTION qr_request_cleaning(p_token TEXT)
RETURNS VOID AS $$
DECLARE
  v_table restaurant_tables%ROWTYPE;
  v_session UUID;
BEGIN
  SELECT t.* INTO v_table FROM restaurant_tables t JOIN restaurants r ON r.id = t.restaurant_id
  WHERE t.qr_token = p_token AND t.is_active
    AND r.registration_status = 'APPROVED' AND r.operational_status = 'ACTIVE';
  IF NOT FOUND THEN RAISE EXCEPTION 'This is not available right now.'; END IF;

  SELECT id INTO v_session FROM table_sessions WHERE table_id = v_table.id AND status = 'OPEN' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Please ask the staff to start your table first.'; END IF;

  IF EXISTS (SELECT 1 FROM table_requests WHERE table_session_id = v_session AND status = 'OPEN') THEN RETURN; END IF;
  IF EXISTS (SELECT 1 FROM table_requests WHERE table_session_id = v_session AND done_at > now() - interval '3 minutes') THEN
    RAISE EXCEPTION 'Your table was just attended to. Please try again in a few minutes.';
  END IF;

  -- A request left over from earlier guests is closed first
  UPDATE table_requests SET status = 'DONE', done_at = now() WHERE table_id = v_table.id AND status = 'OPEN';
  INSERT INTO table_requests (restaurant_id, table_id, table_session_id) VALUES (v_table.restaurant_id, v_table.id, v_session);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION qr_cleaning(p_token TEXT)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM table_requests q
    JOIN table_sessions s ON s.id = q.table_session_id AND s.status = 'OPEN'
    JOIN restaurant_tables t ON t.id = q.table_id
    WHERE t.qr_token = p_token AND t.is_active AND q.status = 'OPEN');
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION qr_request_cleaning(TEXT), qr_cleaning(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION qr_request_cleaning(TEXT), qr_cleaning(TEXT) TO anon, authenticated;

SELECT 'Cleaning requests are ready' AS result;
