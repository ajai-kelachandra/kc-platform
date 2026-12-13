-- Guests can call a waiter or ask for the bill, as well as ask for cleaning. Safe to run more than once.
-- Run after 20261218_cleaning_requests.sql.
-- A table can have one open request of each kind at the same time.

ALTER TABLE table_requests ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'CLEAN';
ALTER TABLE table_requests DROP CONSTRAINT IF EXISTS table_requests_kind_check;
ALTER TABLE table_requests ADD CONSTRAINT table_requests_kind_check CHECK (kind IN ('CLEAN', 'WAITER', 'BILL'));

DROP INDEX IF EXISTS one_open_request_per_table;
-- Tapping again does not make a second request of the same kind
CREATE UNIQUE INDEX IF NOT EXISTS one_open_request_per_kind ON table_requests (table_id, kind) WHERE status = 'OPEN';

-- Only while the table's session is open, so a copied code cannot call staff to an empty table later
CREATE OR REPLACE FUNCTION qr_request_help(p_token TEXT, p_kind TEXT)
RETURNS VOID AS $$
DECLARE
  v_table restaurant_tables%ROWTYPE;
  v_session UUID;
BEGIN
  IF p_kind NOT IN ('CLEAN', 'WAITER', 'BILL') THEN RAISE EXCEPTION 'This is not available right now.'; END IF;

  SELECT t.* INTO v_table FROM restaurant_tables t JOIN restaurants r ON r.id = t.restaurant_id
  WHERE t.qr_token = p_token AND t.is_active
    AND r.registration_status = 'APPROVED' AND r.operational_status = 'ACTIVE';
  IF NOT FOUND THEN RAISE EXCEPTION 'This is not available right now.'; END IF;

  SELECT id INTO v_session FROM table_sessions WHERE table_id = v_table.id AND status = 'OPEN' FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Please ask the staff to start your table first.'; END IF;

  IF EXISTS (SELECT 1 FROM table_requests WHERE table_session_id = v_session AND kind = p_kind AND status = 'OPEN') THEN RETURN; END IF;
  -- Cleaning waits a few minutes before it can be asked again; a waiter or the bill only a minute
  IF EXISTS (SELECT 1 FROM table_requests WHERE table_session_id = v_session AND kind = p_kind
      AND done_at > now() - CASE WHEN p_kind = 'CLEAN' THEN interval '3 minutes' ELSE interval '1 minute' END) THEN
    RAISE EXCEPTION 'Your table was just attended to. Please try again in a few minutes.';
  END IF;

  -- Requests left over from earlier guests are closed first
  UPDATE table_requests SET status = 'DONE', done_at = now()
  WHERE table_id = v_table.id AND status = 'OPEN' AND table_session_id <> v_session;
  INSERT INTO table_requests (restaurant_id, table_id, table_session_id, kind)
  VALUES (v_table.restaurant_id, v_table.id, v_session, p_kind);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- The cleaning button keeps working through its old name
CREATE OR REPLACE FUNCTION qr_request_cleaning(p_token TEXT)
RETURNS VOID AS $$
BEGIN
  PERFORM qr_request_help(p_token, 'CLEAN');
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- True while a cleaning request is waiting
CREATE OR REPLACE FUNCTION qr_cleaning(p_token TEXT)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM table_requests q
    JOIN table_sessions s ON s.id = q.table_session_id AND s.status = 'OPEN'
    JOIN restaurant_tables t ON t.id = q.table_id
    WHERE t.qr_token = p_token AND t.is_active AND q.status = 'OPEN' AND q.kind = 'CLEAN');
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

-- Every kind of request waiting for this table, such as ["WAITER", "BILL"]
CREATE OR REPLACE FUNCTION qr_requests(p_token TEXT)
RETURNS JSON AS $$
  SELECT COALESCE(json_agg(q.kind), '[]'::json)
  FROM table_requests q
  JOIN table_sessions s ON s.id = q.table_session_id AND s.status = 'OPEN'
  JOIN restaurant_tables t ON t.id = q.table_id
  WHERE t.qr_token = p_token AND t.is_active AND q.status = 'OPEN';
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION qr_request_help(TEXT, TEXT), qr_request_cleaning(TEXT), qr_cleaning(TEXT), qr_requests(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION qr_request_help(TEXT, TEXT), qr_request_cleaning(TEXT), qr_cleaning(TEXT), qr_requests(TEXT) TO anon, authenticated;

SELECT 'Waiter and bill requests are ready' AS result;
