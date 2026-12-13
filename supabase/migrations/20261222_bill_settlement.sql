-- Taking payment at the counter. Safe to run more than once. Run after the earlier files.
--
-- Guests pay the cashier. Settling a table does four things in one step, so none can be left half done:
--   1. writes the bill (totals as they were at that moment, how it was paid)
--   2. marks the table's orders as paid, and served ones as completed
--   3. closes the table's session
--   4. refuses to run twice for the same session
-- Bills cannot be changed or deleted from the app, only read.

CREATE TABLE IF NOT EXISTS table_bills (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  table_id UUID REFERENCES restaurant_tables(id) ON DELETE SET NULL,
  table_session_id UUID NOT NULL REFERENCES table_sessions(id),
  table_number VARCHAR(50) NOT NULL,
  subtotal NUMERIC(12, 2) NOT NULL,
  tax_amount NUMERIC(12, 2) NOT NULL,
  service_charge NUMERIC(12, 2) NOT NULL,
  total_amount NUMERIC(12, 2) NOT NULL,
  method VARCHAR(10) NOT NULL CHECK (method IN ('CASH', 'UPI', 'CARD')),
  reference VARCHAR(100),
  received_by_user_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- One bill for each session
CREATE UNIQUE INDEX IF NOT EXISTS one_bill_per_session ON table_bills (table_session_id);
CREATE INDEX IF NOT EXISTS bills_by_day ON table_bills (restaurant_id, created_at);

ALTER TABLE table_bills ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON table_bills TO authenticated;

DROP POLICY IF EXISTS "money_roles_read" ON table_bills;
CREATE POLICY "money_roles_read" ON table_bills FOR SELECT TO authenticated
  USING (restaurant_role(restaurant_id) IN ('OWNER', 'ADMIN', 'MANAGER', 'CASHIER'));

CREATE OR REPLACE FUNCTION settle_table_bill(p_table UUID, p_method TEXT, p_reference TEXT DEFAULT NULL)
RETURNS UUID AS $$
DECLARE
  v_table restaurant_tables%ROWTYPE;
  v_session UUID;
  v_charged INTEGER;
  v_waiting INTEGER;
  v_sub NUMERIC(12, 2);
  v_tax NUMERIC(12, 2);
  v_service NUMERIC(12, 2);
  v_total NUMERIC(12, 2);
  v_bill UUID;
BEGIN
  SELECT * INTO v_table FROM restaurant_tables WHERE id = p_table;
  IF NOT FOUND OR COALESCE(restaurant_role(v_table.restaurant_id), '') NOT IN ('OWNER', 'ADMIN', 'MANAGER', 'CASHIER') THEN
    RAISE EXCEPTION 'Only the cashier or a manager can take payment.';
  END IF;
  IF p_method NOT IN ('CASH', 'UPI', 'CARD') THEN
    RAISE EXCEPTION 'Choose how the guest paid.';
  END IF;

  -- Locking the session stops two cashiers settling the same table together
  SELECT id INTO v_session FROM table_sessions WHERE table_id = p_table AND status = 'OPEN' FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'This table has no open session. It may already have been paid.';
  END IF;

  SELECT count(*) FILTER (WHERE status NOT IN ('CANCELLED', 'REJECTED')),
         count(*) FILTER (WHERE status NOT IN ('CANCELLED', 'REJECTED', 'SERVED', 'COMPLETED')),
         COALESCE(sum(subtotal) FILTER (WHERE status NOT IN ('CANCELLED', 'REJECTED')), 0),
         COALESCE(sum(tax_amount) FILTER (WHERE status NOT IN ('CANCELLED', 'REJECTED')), 0),
         COALESCE(sum(service_charge) FILTER (WHERE status NOT IN ('CANCELLED', 'REJECTED')), 0),
         COALESCE(sum(total_amount) FILTER (WHERE status NOT IN ('CANCELLED', 'REJECTED')), 0)
  INTO v_charged, v_waiting, v_sub, v_tax, v_service, v_total
  FROM orders WHERE table_session_id = v_session;

  IF v_charged = 0 THEN
    RAISE EXCEPTION 'There is nothing to bill. Stop the session instead.';
  END IF;
  IF v_waiting > 0 THEN
    RAISE EXCEPTION '% of the orders have not been served yet. Serve or cancel them first.', v_waiting;
  END IF;

  INSERT INTO table_bills (restaurant_id, table_id, table_session_id, table_number, subtotal, tax_amount,
    service_charge, total_amount, method, reference, received_by_user_id)
  VALUES (v_table.restaurant_id, p_table, v_session, v_table.table_number, v_sub, v_tax, v_service, v_total,
    p_method, left(NULLIF(trim(p_reference), ''), 100), auth.uid())
  RETURNING id INTO v_bill;

  UPDATE orders SET payment_status = 'PAID', payment_method = 'COUNTER',
    status = CASE WHEN status = 'SERVED' THEN 'COMPLETED' ELSE status END, updated_at = now()
  WHERE table_session_id = v_session AND status NOT IN ('CANCELLED', 'REJECTED');

  UPDATE table_sessions SET status = 'CLOSED', closed_at = now() WHERE id = v_session;
  RETURN v_bill;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION settle_table_bill(UUID, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION settle_table_bill(UUID, TEXT, TEXT) TO authenticated;

SELECT 'Bill settlement is ready' AS result;
