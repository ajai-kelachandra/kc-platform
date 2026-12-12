-- Restaurant owners can see their plan and ask for a change. Safe to run more than once.
-- Run 20261210_restaurant_owner_and_menu.sql first (it creates restaurant_role).
-- No table access is added: restaurants can only use the two functions below.

CREATE OR REPLACE FUNCTION restaurant_subscription(p_restaurant UUID)
RETURNS JSON AS $$
  SELECT json_build_object(
    'current', (
      SELECT json_build_object('status', s.status, 'planId', s.plan_id, 'planName', p.name,
        'amount', s.monthly_amount, 'periodEnd', s.current_period_end,
        'maxBranches', p.max_branches, 'maxStaff', p.max_staff, 'maxTables', p.max_tables)
      FROM subscriptions s JOIN subscription_plans p ON p.id = s.plan_id
      WHERE s.restaurant_id = p_restaurant ORDER BY s.created_at DESC LIMIT 1),
    'plans', COALESCE((
      SELECT json_agg(json_build_object('id', p.id, 'name', p.name, 'description', p.description,
        'price', p.monthly_price, 'maxBranches', p.max_branches, 'maxStaff', p.max_staff, 'maxTables', p.max_tables)
        ORDER BY p.monthly_price)
      FROM subscription_plans p WHERE p.is_active), '[]'::json),
    'usage', json_build_object(
      'branches', (SELECT count(*) FROM restaurant_branches WHERE restaurant_id = p_restaurant),
      'staff', (SELECT count(*) FROM restaurant_memberships WHERE restaurant_id = p_restaurant AND status = 'ACTIVE'),
      'tables', (SELECT count(*) FROM restaurant_tables WHERE restaurant_id = p_restaurant AND is_active)),
    'pendingRequest', (
      SELECT json_build_object('subject', t.subject, 'createdAt', t.created_at)
      FROM support_tickets t
      WHERE t.restaurant_id = p_restaurant AND t.subject LIKE 'Plan change request:%'
        AND t.status NOT IN ('RESOLVED', 'CLOSED')
      ORDER BY t.created_at DESC LIMIT 1)
  )
  WHERE restaurant_role(p_restaurant) IN ('OWNER', 'ADMIN');
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

-- Opens a support ticket and alerts the Super Admin. It does not change the plan.
CREATE OR REPLACE FUNCTION restaurant_request_plan(p_restaurant UUID, p_plan UUID, p_note TEXT DEFAULT NULL)
RETURNS VOID AS $$
DECLARE
  v_plan subscription_plans%ROWTYPE;
  v_name TEXT;
  v_ticket UUID;
BEGIN
  IF COALESCE(restaurant_role(p_restaurant), '') NOT IN ('OWNER', 'ADMIN') THEN
    RAISE EXCEPTION 'Only the owner or an admin can request a plan change.';
  END IF;
  -- Stops two clicks at once from making two requests
  SELECT name INTO v_name FROM restaurants WHERE id = p_restaurant FOR UPDATE;

  SELECT * INTO v_plan FROM subscription_plans WHERE id = p_plan AND is_active;
  IF NOT FOUND THEN RAISE EXCEPTION 'That plan is not available.'; END IF;

  IF EXISTS (SELECT 1 FROM support_tickets WHERE restaurant_id = p_restaurant
      AND subject LIKE 'Plan change request:%' AND status NOT IN ('RESOLVED', 'CLOSED')) THEN
    RAISE EXCEPTION 'A plan change request is already waiting for a reply.';
  END IF;

  INSERT INTO support_tickets (restaurant_id, created_by_user_id, subject, description, category)
  VALUES (p_restaurant, auth.uid(), 'Plan change request: ' || v_plan.name,
    v_name || ' asked to move to the ' || v_plan.name || ' plan.'
      || COALESCE(E'\n\nNote: ' || left(NULLIF(trim(p_note), ''), 500), ''),
    'Subscription Issue')
  RETURNING id INTO v_ticket;

  INSERT INTO platform_notifications (title, message, type, link)
  VALUES ('Plan change request', v_name || ' wants the ' || v_plan.name || ' plan.',
    'TICKET_CREATED', '/super-admin/support/' || v_ticket);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION restaurant_subscription(UUID), restaurant_request_plan(UUID, UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION restaurant_subscription(UUID), restaurant_request_plan(UUID, UUID, TEXT) TO authenticated;

SELECT 'Restaurant subscription is ready' AS result;
