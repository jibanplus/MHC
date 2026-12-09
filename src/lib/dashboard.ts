import { supabase } from '@/lib/supabase';

export type Profile = {
  id: string;
  display_name: string;
  handle: string;
  email: string;
  wallet_trc20: string;
  wallet_bep20: string;
  updated_at?: string;
};

export type DashboardKey = {
  id: string;
  label: string;
  project_id: string;
  account_email: string;
  key_type: string;
  key_mask: string;
  status: 'Active' | 'Paused' | 'Pending';
  requests_today: number;
  tokens_30d: number;
  estimated_value: number;
  confirmed_value: number;
  models: string[];
  created_at: string;
  updated_at: string;
};

export type Payout = {
  id: string;
  amount: number;
  network: 'USDT · TRC20' | 'USDT · BEP20';
  wallet_address: string;
  status: 'Pending' | 'Paid' | 'Rejected';
  admin_note: string;
  created_at: string;
  reviewed_at?: string | null;
};

export type ActivityDay = {
  id: string;
  activity_date: string;
  requests: number;
  tokens: number;
  estimated_value: number;
};

export const defaultProfile: Profile = {
  id: 'default',
  display_name: 'tubonchain',
  handle: '@tub_onchain',
  email: 'hello@tubonchain.com',
  wallet_trc20: '',
  wallet_bep20: '',
};

const localKey = 'ntek-dashboard-fallback';
type LocalStore = {
  profile: Profile;
  keys: DashboardKey[];
  payouts: Payout[];
  activity: ActivityDay[];
};

function getLocalStore(): LocalStore {
  const saved = localStorage.getItem(localKey);
  if (saved) {
    try {
      return JSON.parse(saved) as LocalStore;
    } catch {
      localStorage.removeItem(localKey);
    }
  }
  return { profile: defaultProfile, keys: [], payouts: [], activity: [] };
}

function saveLocalStore(store: LocalStore): void {
  localStorage.setItem(localKey, JSON.stringify(store));
}

function normaliseKey(value: Partial<DashboardKey> & { id: string }): DashboardKey {
  return {
    id: value.id,
    label: value.label ?? 'Untitled key',
    project_id: value.project_id ?? 'project-not-set',
    account_email: value.account_email ?? 'Not provided',
    key_type: value.key_type ?? 'API Key',
    key_mask: value.key_mask ?? '••••••••',
    status: value.status ?? 'Pending',
    requests_today: Number(value.requests_today ?? 0),
    tokens_30d: Number(value.tokens_30d ?? 0),
    estimated_value: Number(value.estimated_value ?? 0),
    confirmed_value: Number(value.confirmed_value ?? 0),
    models: Array.isArray(value.models) ? value.models.map(String) : [],
    created_at: value.created_at ?? new Date().toISOString(),
    updated_at: value.updated_at ?? new Date().toISOString(),
  };
}

export async function fetchProfile(): Promise<Profile> {
  if (!supabase) return getLocalStore().profile;
  const { data, error } = await supabase.from('dashboard_profiles').select('*').eq('id', 'default').maybeSingle();
  if (error) throw error;
  return data ?? defaultProfile;
}

export async function saveProfile(profile: Profile): Promise<Profile> {
  if (!supabase) {
    const store = getLocalStore();
    const next = { ...profile, updated_at: new Date().toISOString() };
    saveLocalStore({ ...store, profile: next });
    return next;
  }
  const { data, error } = await supabase.from('dashboard_profiles').upsert({ ...profile, id: 'default' }).select().maybeSingle();
  if (error) throw error;
  return data ?? profile;
}

export async function fetchKeys(): Promise<DashboardKey[]> {
  if (!supabase) return getLocalStore().keys;
  const { data, error } = await supabase.from('dashboard_keys').select('*').order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []).map((item) => normaliseKey(item));
}

export async function createKey(input: Omit<DashboardKey, 'id' | 'created_at' | 'updated_at'>): Promise<DashboardKey> {
  if (!supabase) {
    const store = getLocalStore();
    const next = normaliseKey({ ...input, id: crypto.randomUUID(), created_at: new Date().toISOString(), updated_at: new Date().toISOString() });
    saveLocalStore({ ...store, keys: [next, ...store.keys] });
    return next;
  }
  const { data, error } = await supabase.from('dashboard_keys').insert(input).select().maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('The key could not be saved.');
  return normaliseKey(data);
}

export async function updateKey(id: string, changes: Partial<DashboardKey>): Promise<DashboardKey> {
  if (!supabase) {
    const store = getLocalStore();
    const current = store.keys.find((item) => item.id === id);
    if (!current) throw new Error('Key not found.');
    const next = normaliseKey({ ...current, ...changes, id, updated_at: new Date().toISOString() });
    saveLocalStore({ ...store, keys: store.keys.map((item) => item.id === id ? next : item) });
    return next;
  }
  const { data, error } = await supabase.from('dashboard_keys').update({ ...changes, updated_at: new Date().toISOString() }).eq('id', id).select().maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('Key not found.');
  return normaliseKey(data);
}

export async function removeKey(id: string): Promise<void> {
  if (!supabase) {
    const store = getLocalStore();
    saveLocalStore({ ...store, keys: store.keys.filter((item) => item.id !== id) });
    return;
  }
  const { error } = await supabase.from('dashboard_keys').delete().eq('id', id);
  if (error) throw error;
}

export async function fetchPayouts(): Promise<Payout[]> {
  if (!supabase) return getLocalStore().payouts;
  const { data, error } = await supabase.from('dashboard_payouts').select('*').order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as Payout[];
}

export async function createPayout(input: Pick<Payout, 'amount' | 'network' | 'wallet_address'>): Promise<Payout> {
  if (!supabase) {
    const store = getLocalStore();
    const next: Payout = { ...input, id: crypto.randomUUID(), status: 'Pending', admin_note: '', created_at: new Date().toISOString() };
    saveLocalStore({ ...store, payouts: [next, ...store.payouts] });
    return next;
  }
  const { data, error } = await supabase.from('dashboard_payouts').insert(input).select().maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('The payout request could not be saved.');
  return data as Payout;
}

export async function updatePayout(id: string, changes: Partial<Pick<Payout, 'status' | 'admin_note'>>): Promise<Payout> {
  if (!supabase) {
    const store = getLocalStore();
    const current = store.payouts.find((item) => item.id === id);
    if (!current) throw new Error('Payout not found.');
    const next = { ...current, ...changes, reviewed_at: new Date().toISOString() };
    saveLocalStore({ ...store, payouts: store.payouts.map((item) => item.id === id ? next : item) });
    return next;
  }
  const { data, error } = await supabase.from('dashboard_payouts').update({ ...changes, reviewed_at: new Date().toISOString() }).eq('id', id).select().maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('Payout not found.');
  return data as Payout;
}

export async function fetchActivity(): Promise<ActivityDay[]> {
  if (!supabase) return getLocalStore().activity;
  const { data, error } = await supabase.from('dashboard_activity').select('*').order('activity_date', { ascending: true }).limit(7);
  if (error) throw error;
  return (data ?? []) as ActivityDay[];
}
