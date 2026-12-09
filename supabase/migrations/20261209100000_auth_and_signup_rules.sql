-- Require authenticated sessions for dashboard data and validate new email signups.
-- Dashboard data remains a shared workspace for authenticated members, matching the original data model.
DO $$
DECLARE
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['dashboard_profiles','dashboard_keys','dashboard_payouts','dashboard_activity']
  LOOP
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon', tbl);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO authenticated', tbl);
    EXECUTE format('DROP POLICY IF EXISTS shared_read_%I ON public.%I', replace(tbl, 'dashboard_', ''), tbl);
  END LOOP;
END $$;

-- Remove the original anonymous policies and recreate authenticated-only policies.
DROP POLICY IF EXISTS shared_read_profiles ON public.dashboard_profiles;
DROP POLICY IF EXISTS shared_insert_profiles ON public.dashboard_profiles;
DROP POLICY IF EXISTS shared_update_profiles ON public.dashboard_profiles;
DROP POLICY IF EXISTS shared_delete_profiles ON public.dashboard_profiles;
CREATE POLICY authenticated_profiles ON public.dashboard_profiles FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS shared_read_keys ON public.dashboard_keys;
DROP POLICY IF EXISTS shared_insert_keys ON public.dashboard_keys;
DROP POLICY IF EXISTS shared_update_keys ON public.dashboard_keys;
DROP POLICY IF EXISTS shared_delete_keys ON public.dashboard_keys;
CREATE POLICY authenticated_keys ON public.dashboard_keys FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS shared_read_payouts ON public.dashboard_payouts;
DROP POLICY IF EXISTS shared_insert_payouts ON public.dashboard_payouts;
DROP POLICY IF EXISTS shared_update_payouts ON public.dashboard_payouts;
DROP POLICY IF EXISTS shared_delete_payouts ON public.dashboard_payouts;
CREATE POLICY authenticated_payouts ON public.dashboard_payouts FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS shared_read_activity ON public.dashboard_activity;
DROP POLICY IF EXISTS shared_insert_activity ON public.dashboard_activity;
DROP POLICY IF EXISTS shared_update_activity ON public.dashboard_activity;
DROP POLICY IF EXISTS shared_delete_activity ON public.dashboard_activity;
CREATE POLICY authenticated_activity ON public.dashboard_activity FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE OR REPLACE FUNCTION public.validate_gmail_signup()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.email IS NOT NULL AND lower(NEW.email) !~ '^[a-z0-9._%+-]+@gmail[.]com$' THEN
    RAISE EXCEPTION 'Signup requires a Gmail address ending in @gmail.com.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS validate_gmail_signup_trigger ON auth.users;
CREATE TRIGGER validate_gmail_signup_trigger
BEFORE INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.validate_gmail_signup();
