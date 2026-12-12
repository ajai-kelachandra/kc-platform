-- Lets the server's service key finish "Add staff". Safe to run more than once.
-- The service key is used only on the server (app/api/restaurant/staff/route.ts) and by the
-- integration test. No access is added for signed-in users or guests.

GRANT SELECT, INSERT, DELETE ON restaurant_memberships TO service_role;
GRANT SELECT, DELETE ON restaurant_invites TO service_role;

SELECT 'Staff grants are ready' AS result;
