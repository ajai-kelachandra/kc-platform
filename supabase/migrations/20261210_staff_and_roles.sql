-- Staff and roles. Safe to run more than once.
-- Run 20261210_restaurant_owner_and_menu.sql first (it creates restaurant_role).
-- The owner invites an email address. That person creates their own account with it,
-- and joins the restaurant when they first sign in. Nobody else ever knows their password.

CREATE TABLE IF NOT EXISTS restaurant_invites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('ADMIN', 'MANAGER', 'KITCHEN', 'WAITER', 'CASHIER')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (restaurant_id, email)
);
-- No direct access: only the functions below read or change invites
ALTER TABLE restaurant_invites ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON restaurant_invites FROM anon, authenticated;

CREATE OR REPLACE FUNCTION restaurant_team(p_restaurant UUID)
RETURNS JSON AS $$
  SELECT json_build_object(
    'members', COALESCE((
      SELECT json_agg(json_build_object('id', m.id, 'email', u.email, 'role', m.role, 'status', m.status,
        'isSelf', m.user_id = auth.uid()) ORDER BY m.created_at)
      FROM restaurant_memberships m JOIN auth.users u ON u.id = m.user_id
      WHERE m.restaurant_id = p_restaurant), '[]'::json),
    'invites', COALESCE((
      SELECT json_agg(json_build_object('id', i.id, 'email', i.email, 'role', i.role) ORDER BY i.created_at)
      FROM restaurant_invites i WHERE i.restaurant_id = p_restaurant), '[]'::json),
    'maxStaff', (
      SELECT p.max_staff FROM subscriptions s JOIN subscription_plans p ON p.id = s.plan_id
      WHERE s.restaurant_id = p_restaurant ORDER BY s.created_at DESC LIMIT 1)
  )
  WHERE restaurant_role(p_restaurant) IN ('OWNER', 'ADMIN');
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION restaurant_invite_staff(p_restaurant UUID, p_email TEXT, p_role TEXT)
RETURNS VOID AS $$
DECLARE
  v_mine TEXT := restaurant_role(p_restaurant);
  v_email TEXT := lower(trim(p_email));
  v_max INTEGER;
  v_used INTEGER;
BEGIN
  IF COALESCE(v_mine, '') NOT IN ('OWNER', 'ADMIN') THEN RAISE EXCEPTION 'Only the owner or an admin can invite staff.'; END IF;
  IF p_role IS NULL OR p_role NOT IN ('ADMIN', 'MANAGER', 'KITCHEN', 'WAITER', 'CASHIER') THEN RAISE EXCEPTION 'Choose a role.'; END IF;
  IF p_role = 'ADMIN' AND v_mine <> 'OWNER' THEN RAISE EXCEPTION 'Only the owner can add an admin.'; END IF;
  IF v_email IS NULL OR v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' OR length(v_email) > 255 THEN
    RAISE EXCEPTION 'Enter a valid email address.';
  END IF;

  -- One invite at a time per restaurant, so the plan limit cannot be passed
  PERFORM 1 FROM restaurants WHERE id = p_restaurant FOR UPDATE;

  IF EXISTS (SELECT 1 FROM restaurant_memberships m JOIN auth.users u ON u.id = m.user_id
      WHERE m.restaurant_id = p_restaurant AND lower(u.email) = v_email) THEN
    RAISE EXCEPTION 'This person is already in your team.';
  END IF;

  SELECT p.max_staff INTO v_max FROM subscriptions s JOIN subscription_plans p ON p.id = s.plan_id
  WHERE s.restaurant_id = p_restaurant ORDER BY s.created_at DESC LIMIT 1;
  v_used := (SELECT count(*) FROM restaurant_memberships WHERE restaurant_id = p_restaurant AND status = 'ACTIVE')
          + (SELECT count(*) FROM restaurant_invites WHERE restaurant_id = p_restaurant AND email <> v_email);
  IF v_used >= v_max THEN RAISE EXCEPTION 'Your plan allows % staff accounts.', v_max; END IF;

  INSERT INTO restaurant_invites (restaurant_id, email, role) VALUES (p_restaurant, v_email, p_role)
  ON CONFLICT (restaurant_id, email) DO UPDATE SET role = EXCLUDED.role;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION restaurant_cancel_invite(p_invite UUID)
RETURNS VOID AS $$
BEGIN
  DELETE FROM restaurant_invites
  WHERE id = p_invite AND (restaurant_role(restaurant_id) = 'OWNER'
    OR (restaurant_role(restaurant_id) = 'ADMIN' AND role <> 'ADMIN'));
  IF NOT FOUND THEN RAISE EXCEPTION 'You cannot cancel this invite.'; END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- p_action is 'role', 'suspend', 'activate' or 'remove'
CREATE OR REPLACE FUNCTION restaurant_change_staff(p_member UUID, p_action TEXT, p_role TEXT DEFAULT NULL)
RETURNS VOID AS $$
DECLARE
  v_member restaurant_memberships%ROWTYPE;
  v_mine TEXT;
BEGIN
  SELECT * INTO v_member FROM restaurant_memberships WHERE id = p_member;
  v_mine := restaurant_role(v_member.restaurant_id);
  IF COALESCE(v_mine, '') NOT IN ('OWNER', 'ADMIN') THEN RAISE EXCEPTION 'You cannot change this person.'; END IF;
  IF v_member.user_id = auth.uid() THEN RAISE EXCEPTION 'You cannot change your own access.'; END IF;
  IF v_member.role = 'OWNER' THEN RAISE EXCEPTION 'The owner can only be changed by KC and CO support.'; END IF;
  IF v_mine <> 'OWNER' AND (v_member.role = 'ADMIN' OR p_role = 'ADMIN') THEN
    RAISE EXCEPTION 'Only the owner can manage admins.';
  END IF;

  IF p_action = 'remove' THEN
    DELETE FROM restaurant_memberships WHERE id = p_member;
  ELSIF p_action = 'suspend' THEN
    UPDATE restaurant_memberships SET status = 'SUSPENDED' WHERE id = p_member;
  ELSIF p_action = 'activate' THEN
    UPDATE restaurant_memberships SET status = 'ACTIVE' WHERE id = p_member;
  ELSIF p_action = 'role' AND p_role IN ('ADMIN', 'MANAGER', 'KITCHEN', 'WAITER', 'CASHIER') THEN
    UPDATE restaurant_memberships SET role = p_role WHERE id = p_member;
  ELSE
    RAISE EXCEPTION 'Unknown change.';
  END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Run at sign in: turns invites for the signed-in, confirmed email into memberships
CREATE OR REPLACE FUNCTION claim_restaurant_invites()
RETURNS VOID AS $$
DECLARE v_email TEXT;
BEGIN
  SELECT lower(email) INTO v_email FROM auth.users WHERE id = auth.uid() AND email_confirmed_at IS NOT NULL;
  IF v_email IS NULL THEN RETURN; END IF;

  INSERT INTO restaurant_memberships (restaurant_id, user_id, role, status)
  SELECT restaurant_id, auth.uid(), role, 'ACTIVE' FROM restaurant_invites WHERE email = v_email
  ON CONFLICT (restaurant_id, user_id) DO NOTHING;

  DELETE FROM restaurant_invites WHERE email = v_email;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION restaurant_team(UUID), restaurant_invite_staff(UUID, TEXT, TEXT), restaurant_cancel_invite(UUID),
  restaurant_change_staff(UUID, TEXT, TEXT), claim_restaurant_invites() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION restaurant_team(UUID), restaurant_invite_staff(UUID, TEXT, TEXT), restaurant_cancel_invite(UUID),
  restaurant_change_staff(UUID, TEXT, TEXT), claim_restaurant_invites() TO authenticated;

SELECT 'Staff and roles are ready' AS result;
