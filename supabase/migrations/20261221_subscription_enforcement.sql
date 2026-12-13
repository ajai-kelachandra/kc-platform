-- Subscription enforcement. Safe to run more than once. Run after the earlier files.
--
-- A restaurant's access is worked out from its newest subscription, so no daily job is needed:
--   OK      everything works
--   WARN    the period ends soon (7 days, or 3 for a trial); everything works
--   GRACE   the period has ended; everything works for 3 more days (or until grace_period_end)
--   LOCKED  guests can no longer place orders, and the staff screens ask for a renewal
-- SUSPENDED, CANCELLED and EXPIRED are locked at once. A restaurant with no subscription is not locked.
--
-- The lock itself is a trigger on orders, so it cannot be skipped by calling the API directly.

CREATE OR REPLACE FUNCTION _subscription_access(p_restaurant UUID)
RETURNS JSON AS $$
DECLARE
  s subscriptions%ROWTYPE;
  v_grace CONSTANT INTERVAL := interval '3 days';
  v_end TIMESTAMPTZ;
  v_lock TIMESTAMPTZ;
  v_state TEXT;
BEGIN
  SELECT * INTO s FROM subscriptions WHERE restaurant_id = p_restaurant ORDER BY created_at DESC LIMIT 1;
  IF NOT FOUND THEN
    RETURN json_build_object('state', 'OK', 'status', NULL, 'endsAt', NULL, 'lockAt', NULL, 'daysLeft', NULL);
  END IF;

  v_end := s.current_period_end;

  IF s.status IN ('SUSPENDED', 'CANCELLED', 'EXPIRED') THEN
    v_state := 'LOCKED';
    v_lock := NULL;
  ELSE
    -- An extended grace period (set by the Super Admin) replaces the usual 3 days
    IF s.status = 'GRACE_PERIOD' AND s.grace_period_end IS NOT NULL THEN
      v_lock := s.grace_period_end;
    ELSE
      v_lock := v_end + v_grace;
    END IF;

    IF now() <= v_end THEN
      v_state := CASE WHEN v_end - now() <= (CASE WHEN s.status = 'TRIAL' THEN interval '3 days' ELSE interval '7 days' END)
                      THEN 'WARN' ELSE 'OK' END;
    ELSIF now() <= v_lock THEN
      v_state := 'GRACE';
    ELSE
      v_state := 'LOCKED';
    END IF;
  END IF;

  RETURN json_build_object(
    'state', v_state,
    'status', s.status,
    'endsAt', v_end,
    'lockAt', v_lock,
    'daysLeft', GREATEST(0, ceil(extract(epoch FROM (v_end - now())) / 86400))::INTEGER);
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public;

-- What the restaurant's own staff may ask. Only members of that restaurant get an answer.
CREATE OR REPLACE FUNCTION restaurant_subscription_access(p_restaurant UUID)
RETURNS JSON AS $$
  SELECT _subscription_access(p_restaurant) WHERE restaurant_role(p_restaurant) IS NOT NULL;
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

-- For the guest menu: true when the table's restaurant is locked. Gives away nothing else.
CREATE OR REPLACE FUNCTION qr_subscription_locked(p_token TEXT)
RETURNS BOOLEAN AS $$
  SELECT COALESCE((
    SELECT _subscription_access(t.restaurant_id)->>'state' = 'LOCKED'
    FROM restaurant_tables t WHERE t.qr_token = p_token), false);
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION check_subscription_for_order()
RETURNS TRIGGER AS $$
BEGIN
  IF _subscription_access(NEW.restaurant_id)->>'state' = 'LOCKED' THEN
    RAISE EXCEPTION 'The restaurant is not taking orders right now. Please ask the staff.';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS order_subscription_check ON orders;
CREATE TRIGGER order_subscription_check BEFORE INSERT ON orders
  FOR EACH ROW EXECUTE FUNCTION check_subscription_for_order();

REVOKE ALL ON FUNCTION _subscription_access(UUID), check_subscription_for_order() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION restaurant_subscription_access(UUID), qr_subscription_locked(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION restaurant_subscription_access(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION qr_subscription_locked(TEXT) TO anon, authenticated;

SELECT 'Subscription enforcement is ready' AS result;
