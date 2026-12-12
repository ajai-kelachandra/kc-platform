-- Fixes "Forbidden: Missing required permission" and locks down restaurant tables.
-- Safe to run more than once.

CREATE OR REPLACE FUNCTION is_platform_admin(user_uuid UUID)
RETURNS BOOLEAN AS $$
  SELECT EXISTS (SELECT 1 FROM public.platform_admins WHERE user_id = user_uuid AND status = 'ACTIVE');
$$ LANGUAGE sql SECURITY DEFINER SET search_path = public;

GRANT USAGE ON SCHEMA public TO authenticated;

-- Every Super Admin table: row-level security on, active platform admins only
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'platform_admins', 'platform_roles', 'platform_permissions', 'platform_role_permissions',
    'platform_user_roles', 'restaurants', 'restaurant_branches', 'subscription_plans',
    'subscriptions', 'subscription_payments', 'support_tickets', 'support_ticket_messages',
    'platform_notifications', 'platform_settings'
  ] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated', t);
    EXECUTE format('DROP POLICY IF EXISTS "platform_admin_access" ON public.%I', t);
    EXECUTE format(
      'CREATE POLICY "platform_admin_access" ON public.%I FOR ALL TO authenticated USING (is_platform_admin(auth.uid())) WITH CHECK (is_platform_admin(auth.uid()))',
      t
    );
  END LOOP;
END $$;

-- Audit logs stay append-only: admins can read and add, never change or delete
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
REVOKE UPDATE, DELETE, TRUNCATE ON audit_logs FROM authenticated;
GRANT SELECT, INSERT ON audit_logs TO authenticated;
DROP POLICY IF EXISTS "platform_admin_read" ON audit_logs;
CREATE POLICY "platform_admin_read" ON audit_logs FOR SELECT TO authenticated
  USING (is_platform_admin(auth.uid()));
DROP POLICY IF EXISTS "platform_admin_insert" ON audit_logs;
CREATE POLICY "platform_admin_insert" ON audit_logs FOR INSERT TO authenticated
  WITH CHECK (is_platform_admin(auth.uid()) AND actor_user_id = auth.uid());

-- Give the platform owner the Super Admin role
INSERT INTO platform_roles (name, description)
VALUES ('Super Admin', 'Full access to the platform')
ON CONFLICT (name) DO NOTHING;

INSERT INTO platform_user_roles (user_id, role_id)
SELECT '4b9aff98-c14f-42f5-b122-001d3cf0cb45', id FROM platform_roles WHERE name = 'Super Admin'
ON CONFLICT (user_id, role_id) DO NOTHING;

-- Result: this should show one row with status ACTIVE and role Super Admin
SELECT pa.status, pr.name AS role
FROM platform_admins pa
JOIN platform_user_roles pur ON pur.user_id = pa.user_id
JOIN platform_roles pr ON pr.id = pur.role_id
WHERE pa.user_id = '4b9aff98-c14f-42f5-b122-001d3cf0cb45';
