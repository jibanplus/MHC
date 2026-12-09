/*
# Create the single-tenant contributor dashboard data model

1. New Tables
- `dashboard_profiles` stores the visible contributor name, handle, contact email, and saved payout wallets.
- `dashboard_keys` stores safe key metadata only: labels, masked identifiers, status, usage totals, and model usage. Secret JSON/API key contents are never stored in the browser-facing database.
- `dashboard_payouts` stores payout requests, selected network, wallet address, amount, and admin review status.
- `dashboard_activity` stores daily request totals used by the usage chart.

2. Security
- Row level security is enabled on every table.
- This project intentionally has no sign-in screen and uses a single shared workspace, so anon and authenticated roles receive CRUD access through explicit policies.
- No secret key material is exposed or persisted by these tables.

3. Important Notes
- The admin PIN controls access to the in-app admin workspace. Payment approval should still be connected to a server-side admin identity before handling real funds.
- Seed rows create a usable empty workspace on first load and are safe to re-run.
*/

CREATE TABLE IF NOT EXISTS dashboard_profiles (
  id text PRIMARY KEY DEFAULT 'default',
  display_name text NOT NULL DEFAULT 'tubonchain',
  handle text NOT NULL DEFAULT '@tub_onchain',
  email text NOT NULL DEFAULT 'hello@tubonchain.com',
  wallet_trc20 text NOT NULL DEFAULT '',
  wallet_bep20 text NOT NULL DEFAULT '',
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS dashboard_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  label text NOT NULL,
  project_id text NOT NULL DEFAULT 'local-arcade-517206-b5',
  account_email text NOT NULL DEFAULT 'service-account@project.iam.gserviceaccount.com',
  key_type text NOT NULL DEFAULT 'GCP JSON',
  key_mask text NOT NULL DEFAULT '...a8181a61',
  status text NOT NULL DEFAULT 'Active',
  requests_today integer NOT NULL DEFAULT 0,
  tokens_30d bigint NOT NULL DEFAULT 0,
  estimated_value numeric(12,4) NOT NULL DEFAULT 0,
  confirmed_value numeric(12,4) NOT NULL DEFAULT 0,
  models jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS dashboard_payouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  amount numeric(12,4) NOT NULL CHECK (amount > 0),
  network text NOT NULL CHECK (network IN ('USDT · TRC20', 'USDT · BEP20')),
  wallet_address text NOT NULL,
  status text NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Paid', 'Rejected')),
  admin_note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz
);

CREATE TABLE IF NOT EXISTS dashboard_activity (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_date date NOT NULL UNIQUE,
  requests integer NOT NULL DEFAULT 0 CHECK (requests >= 0),
  tokens bigint NOT NULL DEFAULT 0 CHECK (tokens >= 0),
  estimated_value numeric(12,4) NOT NULL DEFAULT 0 CHECK (estimated_value >= 0)
);

ALTER TABLE dashboard_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE dashboard_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE dashboard_payouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE dashboard_activity ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON dashboard_profiles TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON dashboard_keys TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON dashboard_payouts TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON dashboard_activity TO anon, authenticated;

DROP POLICY IF EXISTS "shared_read_profiles" ON dashboard_profiles;
CREATE POLICY "shared_read_profiles" ON dashboard_profiles FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "shared_insert_profiles" ON dashboard_profiles;
CREATE POLICY "shared_insert_profiles" ON dashboard_profiles FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "shared_update_profiles" ON dashboard_profiles;
CREATE POLICY "shared_update_profiles" ON dashboard_profiles FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "shared_delete_profiles" ON dashboard_profiles;
CREATE POLICY "shared_delete_profiles" ON dashboard_profiles FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "shared_read_keys" ON dashboard_keys;
CREATE POLICY "shared_read_keys" ON dashboard_keys FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "shared_insert_keys" ON dashboard_keys;
CREATE POLICY "shared_insert_keys" ON dashboard_keys FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "shared_update_keys" ON dashboard_keys;
CREATE POLICY "shared_update_keys" ON dashboard_keys FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "shared_delete_keys" ON dashboard_keys;
CREATE POLICY "shared_delete_keys" ON dashboard_keys FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "shared_read_payouts" ON dashboard_payouts;
CREATE POLICY "shared_read_payouts" ON dashboard_payouts FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "shared_insert_payouts" ON dashboard_payouts;
CREATE POLICY "shared_insert_payouts" ON dashboard_payouts FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "shared_update_payouts" ON dashboard_payouts;
CREATE POLICY "shared_update_payouts" ON dashboard_payouts FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "shared_delete_payouts" ON dashboard_payouts;
CREATE POLICY "shared_delete_payouts" ON dashboard_payouts FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "shared_read_activity" ON dashboard_activity;
CREATE POLICY "shared_read_activity" ON dashboard_activity FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "shared_insert_activity" ON dashboard_activity;
CREATE POLICY "shared_insert_activity" ON dashboard_activity FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "shared_update_activity" ON dashboard_activity;
CREATE POLICY "shared_update_activity" ON dashboard_activity FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "shared_delete_activity" ON dashboard_activity;
CREATE POLICY "shared_delete_activity" ON dashboard_activity FOR DELETE TO anon, authenticated USING (true);

INSERT INTO dashboard_profiles (id)
VALUES ('default')
ON CONFLICT (id) DO NOTHING;

INSERT INTO dashboard_activity (activity_date, requests, tokens, estimated_value)
VALUES
  (CURRENT_DATE - 6, 0, 0, 0),
  (CURRENT_DATE - 5, 0, 0, 0),
  (CURRENT_DATE - 4, 0, 0, 0),
  (CURRENT_DATE - 3, 0, 0, 0),
  (CURRENT_DATE - 2, 0, 0, 0),
  (CURRENT_DATE - 1, 0, 0, 0),
  (CURRENT_DATE, 0, 0, 0)
ON CONFLICT (activity_date) DO NOTHING;