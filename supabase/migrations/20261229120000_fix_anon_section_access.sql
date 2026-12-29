-- Logged-out visitors could not read sections, subjects or curriculum tables
-- because their read policies call public.has_role(), and EXECUTE on that
-- function was revoked from anon. Grant it back to anon and authenticated.
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO anon, authenticated;
