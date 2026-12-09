-- MarketHub Capital: Gmail-only signup, no phone requirement, and private support tickets.
CREATE OR REPLACE FUNCTION public.validate_gmail_signup()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NEW.email IS NOT NULL AND lower(NEW.email) !~ '^[a-z0-9._%+-]+@gmail[.]com$' THEN
    RAISE EXCEPTION 'Signup requires a Gmail address ending in @gmail.com.';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TABLE IF NOT EXISTS public.support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  user_email text NOT NULL,
  subject text NOT NULL CHECK (char_length(subject) BETWEEN 1 AND 120),
  message text NOT NULL CHECK (char_length(message) BETWEEN 1 AND 4000),
  status text NOT NULL DEFAULT 'Open' CHECK (status IN ('Open','In Progress','Resolved','Rejected')),
  admin_reply text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON public.support_tickets TO authenticated;
DROP POLICY IF EXISTS support_user_read ON public.support_tickets;
DROP POLICY IF EXISTS support_user_create ON public.support_tickets;
DROP POLICY IF EXISTS support_admin_read ON public.support_tickets;
DROP POLICY IF EXISTS support_admin_update ON public.support_tickets;
CREATE POLICY support_user_read ON public.support_tickets FOR SELECT TO authenticated
  USING (auth.uid() = user_id);
CREATE POLICY support_user_create ON public.support_tickets FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND status = 'Open' AND admin_reply IS NULL);
-- Set app_metadata.role = 'admin' for trusted admin accounts in Supabase Auth.
CREATE POLICY support_admin_read ON public.support_tickets FOR SELECT TO authenticated
  USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
CREATE POLICY support_admin_update ON public.support_tickets FOR UPDATE TO authenticated
  USING ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin')
  WITH CHECK ((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin');
