-- Limits on orders placed from a table's QR code, so a copied code cannot flood the kitchen.
-- Safe to run more than once. Run after the earlier files.
-- These are triggers, so running an earlier ordering file again does not remove them.

ALTER TABLE restaurant_settings ADD COLUMN IF NOT EXISTS max_waiting_orders INTEGER NOT NULL DEFAULT 3;
ALTER TABLE restaurant_settings ADD COLUMN IF NOT EXISTS max_orders_per_10_min INTEGER NOT NULL DEFAULT 5;
ALTER TABLE restaurant_settings ADD COLUMN IF NOT EXISTS max_dishes_per_order INTEGER NOT NULL DEFAULT 30;

ALTER TABLE restaurant_settings DROP CONSTRAINT IF EXISTS restaurant_settings_limits;
ALTER TABLE restaurant_settings ADD CONSTRAINT restaurant_settings_limits CHECK (
  max_waiting_orders BETWEEN 1 AND 20 AND max_orders_per_10_min BETWEEN 1 AND 20 AND max_dishes_per_order BETWEEN 1 AND 500);

-- Counted per open table session, however many phones are used at the table.
-- qr_place_order locks the session first, so two phones cannot slip past together.
CREATE OR REPLACE FUNCTION check_order_limits()
RETURNS TRIGGER AS $$
DECLARE
  v_waiting INTEGER;
  v_recent INTEGER;
BEGIN
  IF NEW.table_session_id IS NULL THEN RETURN NEW; END IF;
  SELECT max_waiting_orders, max_orders_per_10_min INTO v_waiting, v_recent
  FROM restaurant_settings WHERE restaurant_id = NEW.restaurant_id;

  IF (SELECT count(*) FROM orders WHERE table_session_id = NEW.table_session_id AND status = 'NEW') >= COALESCE(v_waiting, 3) THEN
    RAISE EXCEPTION 'Your earlier orders are still waiting. Please wait for the staff to start them, or ask for help.';
  END IF;
  IF (SELECT count(*) FROM orders WHERE table_session_id = NEW.table_session_id
        AND created_at > now() - interval '10 minutes') >= COALESCE(v_recent, 5) THEN
    RAISE EXCEPTION 'Several orders were just placed from this table. Please wait a few minutes, or ask the staff.';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION check_order_size()
RETURNS TRIGGER AS $$
DECLARE v_max INTEGER;
BEGIN
  SELECT s.max_dishes_per_order INTO v_max
  FROM orders o JOIN restaurant_settings s ON s.restaurant_id = o.restaurant_id
  WHERE o.id = NEW.order_id;

  IF (SELECT sum(quantity) FROM order_items WHERE order_id = NEW.order_id) > COALESCE(v_max, 30) THEN
    RAISE EXCEPTION 'One order can have up to % dishes. Please ask the staff for a larger order.', COALESCE(v_max, 30);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS order_limits ON orders;
CREATE TRIGGER order_limits BEFORE INSERT ON orders
  FOR EACH ROW EXECUTE FUNCTION check_order_limits();

DROP TRIGGER IF EXISTS order_size_limit ON order_items;
CREATE TRIGGER order_size_limit AFTER INSERT ON order_items
  FOR EACH ROW EXECUTE FUNCTION check_order_size();

SELECT 'Order limits are ready' AS result;
