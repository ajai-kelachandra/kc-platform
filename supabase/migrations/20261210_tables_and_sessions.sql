-- Restaurant tables and table sessions. Safe to run more than once.
-- Run 20261210_restaurant_owner_and_menu.sql first (it creates restaurant_role).

GRANT SELECT, INSERT, UPDATE ON restaurant_tables, table_sessions TO authenticated;
GRANT SELECT, INSERT ON restaurant_branches TO authenticated;

-- A table can have only one open session at a time
CREATE UNIQUE INDEX IF NOT EXISTS one_open_session_per_table ON table_sessions (table_id) WHERE status = 'OPEN';

-- Branches: members read their own; owner, admin and manager can add one
DROP POLICY IF EXISTS "member_read" ON restaurant_branches;
CREATE POLICY "member_read" ON restaurant_branches FOR SELECT TO authenticated
  USING (restaurant_role(restaurant_id) IS NOT NULL);
DROP POLICY IF EXISTS "manager_insert" ON restaurant_branches;
CREATE POLICY "manager_insert" ON restaurant_branches FOR INSERT TO authenticated
  WITH CHECK (restaurant_role(restaurant_id) IN ('OWNER', 'ADMIN', 'MANAGER'));

-- Tables: members read; owner, admin and manager add or change
DROP POLICY IF EXISTS "member_read" ON restaurant_tables;
CREATE POLICY "member_read" ON restaurant_tables FOR SELECT TO authenticated
  USING (restaurant_role(restaurant_id) IS NOT NULL);
DROP POLICY IF EXISTS "manager_write" ON restaurant_tables;
CREATE POLICY "manager_write" ON restaurant_tables FOR ALL TO authenticated
  USING (restaurant_role(restaurant_id) IN ('OWNER', 'ADMIN', 'MANAGER'))
  WITH CHECK (
    restaurant_role(restaurant_id) IN ('OWNER', 'ADMIN', 'MANAGER')
    AND EXISTS (SELECT 1 FROM restaurant_branches b WHERE b.id = branch_id AND b.restaurant_id = restaurant_tables.restaurant_id)
  );

-- Sessions: front-of-house roles can start and stop them
DROP POLICY IF EXISTS "member_read" ON table_sessions;
CREATE POLICY "member_read" ON table_sessions FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM restaurant_tables t WHERE t.id = table_id AND restaurant_role(t.restaurant_id) IS NOT NULL));
DROP POLICY IF EXISTS "staff_write" ON table_sessions;
CREATE POLICY "staff_write" ON table_sessions FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM restaurant_tables t WHERE t.id = table_id
    AND restaurant_role(t.restaurant_id) IN ('OWNER', 'ADMIN', 'MANAGER', 'WAITER', 'CASHIER')))
  WITH CHECK (EXISTS (SELECT 1 FROM restaurant_tables t WHERE t.id = table_id
    AND restaurant_role(t.restaurant_id) IN ('OWNER', 'ADMIN', 'MANAGER', 'WAITER', 'CASHIER')));

SELECT 'Tables and sessions are ready' AS result;
