-- Restaurant owner login and menu management. Safe to run more than once.

-- The signed-in user's role at a restaurant. NULL unless the membership is active
-- AND the restaurant is approved and not suspended or closed.
CREATE OR REPLACE FUNCTION restaurant_role(p_restaurant UUID)
RETURNS TEXT AS $$
  SELECT m.role::text
  FROM public.restaurant_memberships m
  JOIN public.restaurants r ON r.id = m.restaurant_id
  WHERE m.restaurant_id = p_restaurant
    AND m.user_id = auth.uid()
    AND m.status = 'ACTIVE'
    AND r.registration_status = 'APPROVED'
    AND r.operational_status = 'ACTIVE';
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION is_restaurant_member(p_restaurant UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.restaurant_memberships
    WHERE restaurant_id = p_restaurant AND user_id = auth.uid() AND status = 'ACTIVE'
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

GRANT SELECT, INSERT, UPDATE, DELETE ON restaurant_memberships, menu_categories, menu_items TO authenticated;

-- Memberships: you can see your own; only platform admins can change them
DROP POLICY IF EXISTS "own_membership_read" ON restaurant_memberships;
CREATE POLICY "own_membership_read" ON restaurant_memberships FOR SELECT TO authenticated
  USING (user_id = auth.uid());
DROP POLICY IF EXISTS "platform_admin_access" ON restaurant_memberships;
CREATE POLICY "platform_admin_access" ON restaurant_memberships FOR ALL TO authenticated
  USING (is_platform_admin(auth.uid())) WITH CHECK (is_platform_admin(auth.uid()));

-- Members can read their own restaurant (including its suspended / pending state)
DROP POLICY IF EXISTS "member_read" ON restaurants;
CREATE POLICY "member_read" ON restaurants FOR SELECT TO authenticated
  USING (is_restaurant_member(id));

-- Categories: any member can read; owner, admin and manager can change
DROP POLICY IF EXISTS "member_read" ON menu_categories;
CREATE POLICY "member_read" ON menu_categories FOR SELECT TO authenticated
  USING (restaurant_role(restaurant_id) IS NOT NULL);
DROP POLICY IF EXISTS "manager_write" ON menu_categories;
CREATE POLICY "manager_write" ON menu_categories FOR ALL TO authenticated
  USING (restaurant_role(restaurant_id) IN ('OWNER', 'ADMIN', 'MANAGER'))
  WITH CHECK (restaurant_role(restaurant_id) IN ('OWNER', 'ADMIN', 'MANAGER'));

-- Items: same, and the category must belong to the same restaurant
DROP POLICY IF EXISTS "member_read" ON menu_items;
CREATE POLICY "member_read" ON menu_items FOR SELECT TO authenticated
  USING (restaurant_role(restaurant_id) IS NOT NULL);
DROP POLICY IF EXISTS "manager_write" ON menu_items;
CREATE POLICY "manager_write" ON menu_items FOR ALL TO authenticated
  USING (restaurant_role(restaurant_id) IN ('OWNER', 'ADMIN', 'MANAGER'))
  WITH CHECK (
    restaurant_role(restaurant_id) IN ('OWNER', 'ADMIN', 'MANAGER')
    AND EXISTS (SELECT 1 FROM menu_categories c WHERE c.id = category_id AND c.restaurant_id = menu_items.restaurant_id)
  );

-- Super Admin: give an existing Supabase user owner access to a restaurant
CREATE OR REPLACE FUNCTION link_restaurant_owner(p_restaurant UUID, p_email TEXT)
RETURNS VOID AS $$
DECLARE v_user UUID;
BEGIN
  IF NOT is_platform_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Only a platform admin can add an owner';
  END IF;
  SELECT id INTO v_user FROM auth.users WHERE lower(email) = lower(trim(p_email));
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'No user with this email. Create it in Supabase under Authentication, Users first.';
  END IF;
  INSERT INTO public.restaurant_memberships (restaurant_id, user_id, role, status)
  VALUES (p_restaurant, v_user, 'OWNER', 'ACTIVE')
  ON CONFLICT (restaurant_id, user_id) DO UPDATE SET role = 'OWNER', status = 'ACTIVE';
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION restaurant_member_list(p_restaurant UUID)
RETURNS TABLE (email TEXT, role TEXT, status TEXT) AS $$
  SELECT u.email::text, m.role::text, m.status::text
  FROM public.restaurant_memberships m
  JOIN auth.users u ON u.id = m.user_id
  WHERE m.restaurant_id = p_restaurant AND is_platform_admin(auth.uid())
  ORDER BY m.created_at;
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

REVOKE EXECUTE ON FUNCTION link_restaurant_owner(UUID, TEXT), restaurant_member_list(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION link_restaurant_owner(UUID, TEXT), restaurant_member_list(UUID) TO authenticated;

SELECT 'Restaurant owner access is ready' AS result;
