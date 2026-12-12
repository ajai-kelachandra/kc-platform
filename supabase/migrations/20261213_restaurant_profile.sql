-- Restaurant profile, branches and opening hours. Safe to run more than once.
-- Run 20261210_restaurant_owner_and_menu.sql and 20261210_tables_and_sessions.sql first.
-- Restaurants get no direct write access to these tables: changes go through the functions below.

ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE restaurants ADD COLUMN IF NOT EXISTS website VARCHAR(255);
ALTER TABLE restaurant_operating_hours ENABLE ROW LEVEL SECURITY;

-- A plan limits how many branches can be active
CREATE OR REPLACE FUNCTION check_branch_limit()
RETURNS TRIGGER AS $$
DECLARE v_max INTEGER;
BEGIN
  IF NOT NEW.is_active OR (TG_OP = 'UPDATE' AND OLD.is_active) THEN RETURN NEW; END IF;
  PERFORM 1 FROM restaurants WHERE id = NEW.restaurant_id FOR UPDATE;
  SELECT p.max_branches INTO v_max FROM subscriptions s JOIN subscription_plans p ON p.id = s.plan_id
  WHERE s.restaurant_id = NEW.restaurant_id ORDER BY s.created_at DESC LIMIT 1;
  IF (SELECT count(*) FROM restaurant_branches WHERE restaurant_id = NEW.restaurant_id AND is_active AND id <> NEW.id) >= v_max THEN
    RAISE EXCEPTION 'Your plan allows % active branches.', v_max;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS branch_limit ON restaurant_branches;
CREATE TRIGGER branch_limit BEFORE INSERT OR UPDATE OF is_active ON restaurant_branches
  FOR EACH ROW EXECUTE FUNCTION check_branch_limit();

CREATE OR REPLACE FUNCTION restaurant_profile(p_restaurant UUID)
RETURNS JSON AS $$
  SELECT json_build_object(
    'profile', json_build_object('name', r.name, 'email', r.email, 'phone', r.phone, 'address', r.business_address,
      'description', r.description, 'website', r.website, 'gstNumber', r.gst_number, 'fssaiLicense', r.fssai_license),
    'branches', COALESCE((
      SELECT json_agg(json_build_object('id', b.id, 'name', b.name, 'address', b.address, 'phone', b.phone,
        'isActive', b.is_active,
        'tables', (SELECT count(*) FROM restaurant_tables t WHERE t.branch_id = b.id AND t.is_active),
        'hours', COALESCE((
          SELECT json_agg(json_build_object('day', h.day_of_week, 'open', to_char(h.opening_time, 'HH24:MI'),
            'close', to_char(h.closing_time, 'HH24:MI'), 'closed', h.is_closed) ORDER BY h.day_of_week)
          FROM restaurant_operating_hours h WHERE h.branch_id = b.id), '[]'::json)
      ) ORDER BY b.created_at)
      FROM restaurant_branches b WHERE b.restaurant_id = r.id), '[]'::json),
    'maxBranches', (
      SELECT p.max_branches FROM subscriptions s JOIN subscription_plans p ON p.id = s.plan_id
      WHERE s.restaurant_id = r.id ORDER BY s.created_at DESC LIMIT 1),
    'setup', json_build_object(
      'profile', COALESCE(trim(r.description), '') <> '',
      'hours', EXISTS (SELECT 1 FROM restaurant_operating_hours h JOIN restaurant_branches b ON b.id = h.branch_id WHERE b.restaurant_id = r.id),
      'dish', EXISTS (SELECT 1 FROM menu_items WHERE restaurant_id = r.id AND is_available),
      'table', EXISTS (SELECT 1 FROM restaurant_tables WHERE restaurant_id = r.id AND is_active),
      'settings', EXISTS (SELECT 1 FROM restaurant_settings WHERE restaurant_id = r.id))
  )
  FROM restaurants r
  WHERE r.id = p_restaurant AND restaurant_role(p_restaurant) IN ('OWNER', 'ADMIN', 'MANAGER');
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

-- Only these fields. Approval and suspension stay with the Super Admin.
CREATE OR REPLACE FUNCTION restaurant_save_profile(p_restaurant UUID, p JSONB)
RETURNS VOID AS $$
BEGIN
  IF COALESCE(restaurant_role(p_restaurant), '') NOT IN ('OWNER', 'ADMIN') THEN
    RAISE EXCEPTION 'Only the owner or an admin can change the profile.';
  END IF;
  IF COALESCE(trim(p->>'name'), '') = '' OR COALESCE(trim(p->>'email'), '') = ''
    OR COALESCE(trim(p->>'phone'), '') = '' OR COALESCE(trim(p->>'address'), '') = '' THEN
    RAISE EXCEPTION 'Name, email, phone and address are required.';
  END IF;
  UPDATE restaurants SET
    name = left(trim(p->>'name'), 255), email = left(trim(p->>'email'), 255), phone = left(trim(p->>'phone'), 50),
    business_address = left(trim(p->>'address'), 1000), description = left(NULLIF(trim(p->>'description'), ''), 500),
    website = left(NULLIF(trim(p->>'website'), ''), 255), gst_number = left(NULLIF(trim(p->>'gstNumber'), ''), 50),
    fssai_license = left(NULLIF(trim(p->>'fssaiLicense'), ''), 50), updated_at = now()
  WHERE id = p_restaurant;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- p_branch is NULL for a new branch
CREATE OR REPLACE FUNCTION restaurant_save_branch(p_restaurant UUID, p_branch UUID, p JSONB)
RETURNS VOID AS $$
DECLARE
  v_name TEXT := left(trim(p->>'name'), 255);
  v_address TEXT := left(trim(p->>'address'), 1000);
  v_phone TEXT := left(trim(p->>'phone'), 50);
  v_active BOOLEAN := COALESCE((p->>'isActive')::boolean, TRUE);
BEGIN
  IF COALESCE(restaurant_role(p_restaurant), '') NOT IN ('OWNER', 'ADMIN') THEN
    RAISE EXCEPTION 'Only the owner or an admin can change branches.';
  END IF;
  IF COALESCE(v_name, '') = '' OR COALESCE(v_address, '') = '' OR COALESCE(v_phone, '') = '' THEN
    RAISE EXCEPTION 'Enter the branch name, address and phone.';
  END IF;

  IF p_branch IS NULL THEN
    INSERT INTO restaurant_branches (restaurant_id, name, address, phone, is_active)
    VALUES (p_restaurant, v_name, v_address, v_phone, v_active);
    RETURN;
  END IF;

  IF NOT v_active THEN
    IF EXISTS (SELECT 1 FROM restaurant_tables WHERE branch_id = p_branch AND is_active) THEN
      RAISE EXCEPTION 'Remove this branch''s tables before turning it off.';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM restaurant_branches WHERE restaurant_id = p_restaurant AND is_active AND id <> p_branch) THEN
      RAISE EXCEPTION 'At least one branch must stay active.';
    END IF;
  END IF;

  UPDATE restaurant_branches SET name = v_name, address = v_address, phone = v_phone, is_active = v_active, updated_at = now()
  WHERE id = p_branch AND restaurant_id = p_restaurant;
  IF NOT FOUND THEN RAISE EXCEPTION 'Branch not found.'; END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- p_hours is seven rows like {"day": 0, "open": "09:00", "close": "23:00", "closed": false}
CREATE OR REPLACE FUNCTION restaurant_save_hours(p_branch UUID, p_hours JSONB)
RETURNS VOID AS $$
DECLARE v_restaurant UUID;
BEGIN
  SELECT restaurant_id INTO v_restaurant FROM restaurant_branches WHERE id = p_branch;
  IF COALESCE(restaurant_role(v_restaurant), '') NOT IN ('OWNER', 'ADMIN') THEN
    RAISE EXCEPTION 'Only the owner or an admin can change opening hours.';
  END IF;
  IF jsonb_typeof(p_hours) IS DISTINCT FROM 'array' OR jsonb_array_length(p_hours) <> 7 THEN
    RAISE EXCEPTION 'Send the hours for all seven days.';
  END IF;

  DELETE FROM restaurant_operating_hours WHERE branch_id = p_branch;
  INSERT INTO restaurant_operating_hours (branch_id, day_of_week, opening_time, closing_time, is_closed)
  SELECT p_branch, (h->>'day')::int, (h->>'open')::time, (h->>'close')::time, (h->>'closed')::boolean
  FROM jsonb_array_elements(p_hours) h;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- What a guest sees about the restaurant, using the code printed on a table
CREATE OR REPLACE FUNCTION qr_info(p_token TEXT)
RETURNS JSON AS $$
  SELECT json_build_object(
    'description', r.description, 'address', b.address, 'phone', b.phone,
    'hours', COALESCE((
      SELECT json_agg(json_build_object('day', h.day_of_week, 'open', to_char(h.opening_time, 'HH24:MI'),
        'close', to_char(h.closing_time, 'HH24:MI'), 'closed', h.is_closed) ORDER BY h.day_of_week)
      FROM restaurant_operating_hours h WHERE h.branch_id = b.id), '[]'::json))
  FROM restaurant_tables t
  JOIN restaurants r ON r.id = t.restaurant_id
  JOIN restaurant_branches b ON b.id = t.branch_id
  WHERE t.qr_token = p_token AND t.is_active
    AND r.registration_status = 'APPROVED' AND r.operational_status = 'ACTIVE';
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION restaurant_profile(UUID), restaurant_save_profile(UUID, JSONB),
  restaurant_save_branch(UUID, UUID, JSONB), restaurant_save_hours(UUID, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION restaurant_profile(UUID), restaurant_save_profile(UUID, JSONB),
  restaurant_save_branch(UUID, UUID, JSONB), restaurant_save_hours(UUID, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION qr_info(TEXT) TO anon, authenticated;

SELECT 'Restaurant profile is ready' AS result;
