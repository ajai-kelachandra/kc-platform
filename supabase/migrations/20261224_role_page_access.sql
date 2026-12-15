-- Which admin pages each role can open, chosen by the owner or an admin in Settings.
-- Safe to run more than once. A role with no row here uses the built-in default.
-- This only hides pages. What a role may read or change is still decided by the API and the database.

CREATE TABLE IF NOT EXISTS restaurant_role_pages (
  restaurant_id UUID NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('ADMIN', 'MANAGER', 'KITCHEN', 'WAITER', 'CASHIER')),
  pages TEXT[] NOT NULL CHECK (cardinality(pages) > 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (restaurant_id, role)
);

ALTER TABLE restaurant_role_pages ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON restaurant_role_pages FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON restaurant_role_pages TO authenticated;

DROP POLICY IF EXISTS "member_read" ON restaurant_role_pages;
CREATE POLICY "member_read" ON restaurant_role_pages FOR SELECT TO authenticated
  USING (restaurant_role(restaurant_id) IS NOT NULL);
DROP POLICY IF EXISTS "admin_write" ON restaurant_role_pages;
CREATE POLICY "admin_write" ON restaurant_role_pages FOR ALL TO authenticated
  USING (restaurant_role(restaurant_id) IN ('OWNER', 'ADMIN'))
  WITH CHECK (restaurant_role(restaurant_id) IN ('OWNER', 'ADMIN'));

SELECT 'Role page access is ready' AS result;
