-- Only a Super Admin can add or change platform admins, roles and permissions.
-- Before this, any active platform admin could give themselves Super Admin by calling the database directly.
-- Safe to run more than once. Run after the earlier files. If you ever run
-- 20261210_fix_super_admin_access.sql again, run this one again too.

-- Stops here, changing nothing, if nobody would be left able to manage admins
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM platform_admins a
    JOIN platform_user_roles u ON u.user_id = a.user_id
    JOIN platform_roles r ON r.id = u.role_id
    WHERE a.status = 'ACTIVE' AND r.name = 'Super Admin'
  ) THEN
    RAISE EXCEPTION 'There is no active Super Admin. Give one account that role first.';
  END IF;
END $$;

CREATE OR REPLACE FUNCTION is_super_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.platform_admins a
    JOIN public.platform_user_roles u ON u.user_id = a.user_id
    JOIN public.platform_roles r ON r.id = u.role_id
    WHERE a.user_id = auth.uid() AND a.status = 'ACTIVE' AND r.name = 'Super Admin'
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION is_super_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION is_super_admin() TO authenticated;

-- The old rules allowed every action to every active admin. Rules add up, so each one must go.
DROP POLICY IF EXISTS "Platform admins can view all platform tables" ON platform_admins;
DROP POLICY IF EXISTS "Platform admins can view roles" ON platform_roles;
DROP POLICY IF EXISTS "Platform admins can view user roles" ON platform_user_roles;
DROP POLICY IF EXISTS "Platform admins can view permissions" ON platform_permissions;
DROP POLICY IF EXISTS "Platform admins can view role permissions" ON platform_role_permissions;

-- Every active admin can still read these (the app needs that to check permissions)
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'platform_admins', 'platform_roles', 'platform_permissions', 'platform_role_permissions', 'platform_user_roles'
  ] LOOP
    EXECUTE format('REVOKE TRUNCATE ON public.%I FROM anon, authenticated', t);
    EXECUTE format('DROP POLICY IF EXISTS "platform_admin_access" ON public.%I', t);
    EXECUTE format('DROP POLICY IF EXISTS "platform_admin_read" ON public.%I', t);
    EXECUTE format('DROP POLICY IF EXISTS "super_admin_write" ON public.%I', t);
    EXECUTE format('CREATE POLICY "platform_admin_read" ON public.%I FOR SELECT TO authenticated USING (is_platform_admin(auth.uid()))', t);
    EXECUTE format('CREATE POLICY "super_admin_write" ON public.%I FOR ALL TO authenticated USING (is_super_admin()) WITH CHECK (is_super_admin())', t);
  END LOOP;
END $$;

SELECT 'Admin roles are locked to Super Admins' AS result;
