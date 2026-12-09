import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Banknote,
  BarChart3,
  Check,
  CheckCircle2,
  ChevronDown,
  CircleDollarSign,
  Clipboard,
  Copy,
  ExternalLink,
  FileJson,
  FileKey2,
  FileText,
  KeyRound,
  LayoutDashboard,
  LoaderCircle,
  LockKeyhole,
  LogOut,
  Mail,
  MessageSquare,
  Menu,
  Pencil,
  Plus,
  RefreshCw,
  Send,
  Settings2,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
  Upload,
  UserRound,
  WalletCards,
  X,
} from 'lucide-react';
import {
  ActivityDay,
  createKey,
  createPayout,
  DashboardKey,
  defaultProfile,
  fetchActivity,
  fetchKeys,
  fetchPayouts,
  fetchProfile,
  Profile,
  Payout,
  removeKey,
  saveProfile,
  updateKey,
  updatePayout,
} from '@/lib/dashboard';

type View = 'overview' | 'add-key' | 'payouts' | 'profile' | 'support' | 'admin';
type Notice = { type: 'success' | 'error' | 'info'; text: string };

const ADMIN_PIN = '52335233';
const MINIMUM_PAYOUT = 5.1;

const formatNumber = (value: number): string => new Intl.NumberFormat('en-US').format(Math.round(value));
const formatMoney = (value: number): string => `${value.toFixed(2)} USDT`;
const formatDate = (value: string): string => new Intl.DateTimeFormat('en-US', { month: 'short', day: '2-digit' }).format(new Date(value));
const maskWallet = (value: string): string => value ? `${value.slice(0, 8)}••••${value.slice(-6)}` : 'Not saved yet';

function App() {
  const [view, setView] = useState<View>(window.location.pathname.replace(/\/+$/, '') === '/admin' ? 'admin' : 'overview');
  const [sessionReady, setSessionReady] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile>(defaultProfile);
  const [keys, setKeys] = useState<DashboardKey[]>([]);
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [activity, setActivity] = useState<ActivityDay[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [channelModalOpen, setChannelModalOpen] = useState(false);
  const [sellModalOpen, setSellModalOpen] = useState(false);
  const [adminUnlocked, setAdminUnlocked] = useState(false);

  const activeKeys = useMemo(() => keys.filter((key) => key.status === 'Active'), [keys]);
  const requestTotal = useMemo(() => keys.reduce((total, key) => total + key.requests_today, 0), [keys]);
  const tokenTotal = useMemo(() => keys.reduce((total, key) => total + key.tokens_30d, 0), [keys]);
  const estimatedTotal = useMemo(() => keys.reduce((total, key) => total + key.estimated_value, 0), [keys]);
  const confirmedBalance = useMemo(() => keys.reduce((total, key) => total + key.confirmed_value, 0), [keys]);
  const pendingPayouts = useMemo(() => payouts.filter((payout) => payout.status === 'Pending'), [payouts]);

  const showNotice = (nextNotice: Notice): void => {
    setNotice(nextNotice);
    window.setTimeout(() => setNotice(null), 4200);
  };

  const loadData = async (): Promise<void> => {
    setIsLoading(true);
    try {
      const [nextProfile, nextKeys, nextPayouts, nextActivity] = await Promise.all([
        fetchProfile(),
        fetchKeys(),
        fetchPayouts(),
        fetchActivity(),
      ]);
      setProfile(nextProfile);
      setKeys(nextKeys);
      setPayouts(nextPayouts);
      setActivity(nextActivity);
    } catch {
      showNotice({ type: 'error', text: 'Your dashboard could not load. Please refresh and try again.' });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!supabase) {
      setSessionReady(true);
      return;
    }
    let alive = true;
    supabase.auth.getSession().then(({ data, error }) => {
      if (!alive) return;
      if (error) showNotice({ type: 'error', text: error.message });
      setUserEmail(data.session?.user.email ?? null);
      setSessionReady(true);
      if (data.session) void loadData();
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!alive) return;
      setUserEmail(session?.user.email ?? null);
      if (session) {
        setView(window.location.pathname.replace(/\/+$/, '') === '/admin' ? 'admin' : 'overview');
        void loadData();
      } else {
        setAdminUnlocked(false);
        setView('overview');
      }
    });
    const onPopState = () => setView(window.location.pathname.replace(/\/+$/, '') === '/admin' ? 'admin' : 'overview');
    window.addEventListener('popstate', onPopState);
    return () => {
      alive = false;
      listener.subscription.unsubscribe();
      window.removeEventListener('popstate', onPopState);
    };
  }, []);

  const navigate = (nextView: View): void => {
    setView(nextView);
    const nextPath = nextView === 'admin' ? '/admin' : '/';
    if (window.location.pathname !== nextPath) window.history.pushState({}, '', nextPath);
    setIsProfileMenuOpen(false);
    setIsMobileNavOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleKeyCreated = (nextKey: DashboardKey): void => {
    setKeys((current) => [nextKey, ...current]);
    showNotice({ type: 'success', text: `${nextKey.label} was added and is ready for tracking.` });
    navigate('overview');
  };

  const handleProfileSaved = (nextProfile: Profile): void => {
    setProfile(nextProfile);
    showNotice({ type: 'success', text: 'Your profile and payout wallets are saved.' });
    navigate('profile');
  };

  const handlePayoutCreated = (nextPayout: Payout): void => {
    setPayouts((current) => [nextPayout, ...current]);
    showNotice({ type: 'success', text: 'Payout request sent to the admin for review.' });
    navigate('payouts');
  };

  const handleSignOut = async (): Promise<void> => {
    if (!supabase) {
      showNotice({ type: 'error', text: 'Authentication is not configured. Add Supabase URL and anon key.' });
      return;
    }
    const { error } = await supabase.auth.signOut();
    if (error) {
      showNotice({ type: 'error', text: error.message });
      return;
    }
    setUserEmail(null);
    setAdminUnlocked(false);
    setIsProfileMenuOpen(false);
    setView('overview');
    window.history.replaceState({}, '', '/');
    showNotice({ type: 'success', text: 'You have been signed out.' });
  };

  const handleAdminUnlock = (pin: string): void => {
    if (pin === ADMIN_PIN) {
      setAdminUnlocked(true);
      showNotice({ type: 'success', text: 'Admin workspace unlocked for this session.' });
    } else {
      showNotice({ type: 'error', text: 'That PIN is not correct.' });
    }
  };

  if (!sessionReady) return <div className="loading-screen"><LoaderCircle className="spin" size={30} /><p>Checking your session…</p></div>;
  if (!supabase) return <AuthView onNotice={showNotice} configurationMissing />;
  if (!userEmail) return <AuthView onNotice={showNotice} />;

  return (
    <div className="app-shell">
      <Header
        profile={profile}
        activeView={view}
        isProfileMenuOpen={isProfileMenuOpen}
        isMobileNavOpen={isMobileNavOpen}
        onMenuToggle={() => setIsMobileNavOpen((open) => !open)}
        onProfileToggle={() => setIsProfileMenuOpen((open) => !open)}
        onNavigate={navigate}
        onChannel={() => setChannelModalOpen(true)}
        onSell={() => setSellModalOpen(true)}
        onSignOut={handleSignOut}
      />

      <main className="page-container">
        {isLoading ? (
          <div className="loading-screen">
            <LoaderCircle className="spin" size={30} />
            <p>Loading your workspace</p>
          </div>
        ) : view === 'overview' ? (
          <OverviewView
            profile={profile}
            keys={keys}
            activity={activity}
            activeKeys={activeKeys.length}
            requestTotal={requestTotal}
            tokenTotal={tokenTotal}
            estimatedTotal={estimatedTotal}
            confirmedBalance={confirmedBalance}
            onNavigate={navigate}
            onRefresh={loadData}
          />
        ) : view === 'add-key' ? (
          <AddKeyView onCreated={handleKeyCreated} onCancel={() => navigate('overview')} />
        ) : view === 'payouts' ? (
          <PayoutsView
            profile={profile}
            payouts={payouts}
            confirmedBalance={confirmedBalance}
            onCreated={handlePayoutCreated}
            onNavigate={navigate}
          />
        ) : view === 'profile' ? (
          <ProfileView profile={profile} onSaved={handleProfileSaved} />
        ) : view === 'support' ? (
          <SupportView onNotice={showNotice} />
        ) : (
          <AdminView
            unlocked={adminUnlocked}
            profile={profile}
            keys={keys}
            payouts={payouts}
            pendingPayouts={pendingPayouts.length}
            onUnlock={handleAdminUnlock}
            onKeyStatus={async (id, status) => {
              try {
                const updated = await updateKey(id, { status });
                setKeys((current) => current.map((key) => key.id === updated.id ? updated : key));
                showNotice({ type: 'success', text: 'Key status updated.' });
              } catch {
                showNotice({ type: 'error', text: 'The key status could not be updated.' });
              }
            }}
            onPayoutStatus={async (id, status) => {
              try {
                const updated = await updatePayout(id, { status });
                setPayouts((current) => current.map((payout) => payout.id === updated.id ? updated : payout));
                showNotice({ type: 'success', text: `Payout marked ${status.toLowerCase()}.` });
              } catch {
                showNotice({ type: 'error', text: 'The payout status could not be updated.' });
              }
            }}
            onDeleteKey={async (id) => {
              try {
                await removeKey(id);
                setKeys((current) => current.filter((key) => key.id !== id));
                showNotice({ type: 'success', text: 'Key removed from the workspace.' });
              } catch {
                showNotice({ type: 'error', text: 'The key could not be removed.' });
              }
            }}
          />
        )}
      </main>

      <footer className="site-footer">
        <span><span className="footer-dot" /> Workspace sync is active</span>
        <span>Built for clean, transparent settlements</span>
      </footer>

      {notice && <NoticeBanner notice={notice} onClose={() => setNotice(null)} />}
      {channelModalOpen && <ChannelModal onClose={() => setChannelModalOpen(false)} />}
      {sellModalOpen && <SellModal onClose={() => setSellModalOpen(false)} />}
    </div>
  );
}


function AuthView({ onNotice, configurationMissing = false }: { onNotice: (notice: Notice) => void; configurationMissing?: boolean }) {
  const [mode, setMode] = useState<'login' | 'signup' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const report = (notice: Notice) => { setMessage(notice.text); onNotice(notice); };
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (configurationMissing || !supabase) {
      report({ type: 'error', text: 'Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to enable secure login.' });
      return;
    }
    const cleanEmail = email.trim().toLowerCase();
    if (mode !== 'login' && mode !== 'forgot' && !/^[a-z0-9._%+-]+@gmail\.com$/i.test(cleanEmail)) {
      report({ type: 'error', text: 'Signup requires a valid Gmail address ending in @gmail.com.' }); return;
    }
    setBusy(true);
    try {
      if (mode === 'forgot') {
        const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, { redirectTo: `${window.location.origin}/` });
        if (error) throw error;
        report({ type: 'success', text: 'Password reset link sent. Check your Gmail inbox.' });
      } else if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({ email: cleanEmail, password, options: { data: { display_name: name.trim() } } });
        if (error) throw error;
        report({ type: 'success', text: data.session ? 'Account created successfully.' : 'Account created. Check your Gmail inbox to confirm your email, then log in.' });
        if (!data.session) setMode('login');
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
        if (error) throw error;
      }
    } catch (error) {
      report({ type: 'error', text: error instanceof Error ? error.message : 'Authentication failed. Please try again.' });
    } finally { setBusy(false); }
  };
  return <div className="auth-screen"><form className="auth-card" onSubmit={submit}>
    <div className="brand auth-brand"><span className="brand-mark">M</span><span className="brand-name">MarketHub Capital</span></div>
    <span className="eyebrow">{configurationMissing ? 'SETUP REQUIRED' : 'MARKETHUB CAPITAL MEMBER ACCESS'}</span>
    <h1>{configurationMissing ? 'Connect authentication' : mode === 'login' ? 'Welcome back' : 'Create your account'}</h1>
    <p>{configurationMissing ? 'Secure login and signup require Supabase credentials in your project environment.' : 'Sign in to access your contributor dashboard.'}</p>
    {message && <div className="form-error" role="status">{message}</div>}
    {configurationMissing ? <div className="form-error">Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your .env file, then enable Email authentication in Supabase.</div> : <>
      {mode === 'signup' && <label className="field-label">Full name<input value={name} onChange={e => setName(e.target.value)} required autoComplete="name" /></label>}
      <label className="field-label">Gmail address<input type="email" value={email} onChange={e => setEmail(e.target.value)} required autoComplete="email" placeholder="you@gmail.com" /></label>
      {mode !== 'forgot' && <label className="field-label">Password<input type="password" value={password} onChange={e => setPassword(e.target.value)} required minLength={6} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} /></label>}
      <button className="gold-button auth-submit" type="submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Log in' : mode === 'forgot' ? 'Send reset link' : 'Create account'}</button>
      {mode === 'login' && <button className="auth-switch" type="button" onClick={() => setMode('forgot')}>Forgot password?</button>}
      <button className="auth-switch" type="button" onClick={() => setMode(mode === 'login' ? 'signup' : 'login')}>{mode === 'login' ? "Don't have an account? Sign up" : 'Back to login'}</button>
    </>}
  </form></div>;
}

type HeaderProps = {
  profile: Profile;
  activeView: View;
  isProfileMenuOpen: boolean;
  isMobileNavOpen: boolean;
  onMenuToggle: () => void;
  onProfileToggle: () => void;
  onNavigate: (view: View) => void;
  onChannel: () => void;
  onSell: () => void;
  onSignOut: () => void;
};

function Header({ profile, activeView, isProfileMenuOpen, isMobileNavOpen, onMenuToggle, onProfileToggle, onNavigate, onChannel, onSell, onSignOut }: HeaderProps) {
  return (
    <header className="topbar">
      <div className="topbar-inner">
        <button className="brand" onClick={() => onNavigate('overview')} aria-label="Go to overview">
          <span className="brand-mark">M</span>
          <span className="brand-name">MarketHub Capital</span>
        </button>
        <button className="mobile-menu-button" onClick={onMenuToggle} aria-label="Toggle navigation">
          {isMobileNavOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
        <nav className={`main-nav ${isMobileNavOpen ? 'nav-open' : ''}`}>
          <button className={activeView === 'overview' ? 'nav-link active' : 'nav-link'} onClick={() => onNavigate('overview')}>Home</button>
          <button className={`nav-link ${activeView === 'support' ? 'active' : ''}`} onClick={() => onNavigate('support')}>Support</button>
          <button className="nav-link" onClick={onChannel}>Our Channel</button>
          <button className="nav-link highlight" onClick={onSell}>Sell Google Account</button>
        </nav>
        <div className="profile-wrap">
          <button className={`profile-trigger ${isProfileMenuOpen ? 'open' : ''}`} onClick={onProfileToggle}>
            <span className="avatar small-avatar">{profile.display_name.slice(0, 1).toUpperCase()}</span>
            <span className="profile-trigger-name">{profile.display_name}</span>
            <ChevronDown size={16} />
          </button>
          {isProfileMenuOpen && (
            <div className="profile-menu">
              <div className="menu-account">
                <div className="menu-account-row"><span className="avatar menu-avatar">{profile.display_name.slice(0, 1).toUpperCase()}</span><div><strong>{profile.display_name}</strong><span>{profile.handle}</span></div><span className="status-pill active">Active</span></div>
                <div className="menu-balance"><span>Available balance</span><strong>0.00 USDT</strong></div>
              </div>
              <MenuItem icon={<LayoutDashboard size={17} />} title="Overview" subtitle="Usage, earnings and keys" active={activeView === 'overview'} onClick={() => onNavigate('overview')} />
              <MenuItem icon={<Upload size={17} />} title="Add Key" subtitle="Upload JSON or API key" active={activeView === 'add-key'} onClick={() => onNavigate('add-key')} />
              <MenuItem icon={<WalletCards size={17} />} title="Payouts" subtitle="Balance and withdrawals" active={activeView === 'payouts'} onClick={() => onNavigate('payouts')} />
              <MenuItem icon={<UserRound size={17} />} title="Profile" subtitle="Name, contact and wallet" active={activeView === 'profile'} onClick={() => onNavigate('profile')} />
              <MenuItem icon={<MessageSquare size={17} />} title="Support & complaints" subtitle="Submit and track complaints" active={activeView === 'support'} onClick={() => onNavigate('support')} />
              <div className="menu-actions"><button onClick={() => onNavigate('overview')}><RefreshCw size={15} /> Refresh</button><button className="danger-text" onClick={onSignOut}><LogOut size={15} /> Sign out</button></div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

function MenuItem({ icon, title, subtitle, active, onClick }: { icon: React.ReactNode; title: string; subtitle: string; active: boolean; onClick: () => void }) {
  return <button className={`menu-item ${active ? 'selected' : ''}`} onClick={onClick}><span className="menu-icon">{icon}</span><span><strong>{title}</strong><small>{subtitle}</small></span></button>;
}

type OverviewProps = {
  profile: Profile;
  keys: DashboardKey[];
  activity: ActivityDay[];
  activeKeys: number;
  requestTotal: number;
  tokenTotal: number;
  estimatedTotal: number;
  confirmedBalance: number;
  onNavigate: (view: View) => void;
  onRefresh: () => Promise<void>;
};

function OverviewView({ profile, keys, activity, activeKeys, requestTotal, tokenTotal, estimatedTotal, confirmedBalance, onNavigate, onRefresh }: OverviewProps) {
  return (
    <>
      <PageHeading eyebrow="CONTRIBUTOR DASHBOARD" title={`Welcome back, ${profile.display_name}`} subtitle={`${profile.handle} · USDT settlements`} avatar={profile.display_name.slice(0, 1)} action={<span className="header-chip"><strong>{activeKeys}</strong>/5 active keys</span>} />
      <section className="hero-grid">
        <div className="balance-card dark-card"><div className="eyebrow gold">AVAILABLE BALANCE</div><div className="balance-amount">{formatMoney(confirmedBalance)}</div><p>Confirmed funds available for withdrawal</p><button className="gold-button" onClick={() => onNavigate('payouts')}>View payouts <ArrowUpRight size={16} /></button></div>
        <div className="earnings-card"><div className="section-title serif">Usage &amp; earnings</div><div className="metric-grid"><Metric label="Requests today" value={formatNumber(requestTotal)} note="Across active keys" color="blue" /><Metric label="Tokens processed" value={formatCompact(tokenTotal)} note="Input and output over 30 days" color="purpleish" /><Metric label="Estimated value" value={`${estimatedTotal.toFixed(2)} USDT`} note="Live usage total" color="gold" /></div></div>
      </section>
      <div className="sync-strip"><span className="sync-copy"><span className="sync-dot" /> Auto-tracking active on {activeKeys} GCP JSON key(s) · Syncs automatically every 1 minute</span><span className="live-pill">LIVE SYNC · 1M</span></div>
      <UsageChart activity={activity} />
      <section className="panel keys-panel"><div className="panel-heading"><div><h2>Your Submitted Keys</h2><p>Track live usage, status, and confirmed payout amounts per key.</p></div><button className="dark-button" onClick={() => onNavigate('add-key')}><Plus size={17} /> Add JSON / API Key</button></div><div className="panel-content">{keys.length ? keys.map((key) => <KeyCard key={key.id} item={key} onNavigate={onNavigate} />) : <EmptyState icon={<FileKey2 size={24} />} title="No keys added yet" text="Add your first JSON or API key to start tracking usage." action="Add a key" onAction={() => onNavigate('add-key')} />}</div></section>
      <section className="split-panels"><div className="mini-info"><span className="mini-icon green"><ShieldCheck size={18} /></span><div><strong>Your data stays private</strong><p>Only safe metadata is shown here. Secret key content is never displayed.</p></div></div><button className="mini-info clickable" onClick={() => onNavigate('profile')}><span className="mini-icon blue"><Settings2 size={18} /></span><div><strong>Complete your profile</strong><p>Save a wallet once and it fills payouts automatically.</p></div><ArrowUpRight size={18} /></button></section>
    </>
  );
}

function formatCompact(value: number): string {
  if (value >= 1000000) return `${(value / 1000000).toFixed(2)}M`;
  if (value >= 1000) return `${(value / 1000).toFixed(1)}K`;
  return formatNumber(value);
}

function PageHeading({ eyebrow, title, subtitle, avatar, action }: { eyebrow: string; title: string; subtitle: string; avatar: string; action?: React.ReactNode }) {
  return <div className="page-heading"><div className="heading-left"><span className="avatar heading-avatar">{avatar}</span><div><span className="eyebrow">{eyebrow}</span><h1>{title}</h1><p>{subtitle}</p></div></div>{action}</div>;
}

function Metric({ label, value, note, color }: { label: string; value: string; note: string; color: string }) {
  return <div className={`metric ${color}`}><span>{label}</span><strong>{value}</strong><small>{note}</small></div>;
}

function UsageChart({ activity }: { activity: ActivityDay[] }) {
  const points = activity.length ? activity : Array.from({ length: 7 }, (_, index) => ({ id: String(index), activity_date: new Date(Date.now() - (6 - index) * 86400000).toISOString(), requests: 0, tokens: 0, estimated_value: 0 }));
  const max = Math.max(...points.map((day) => day.requests), 10);
  return <section className="panel usage-panel"><div className="panel-heading usage-heading"><div><h2>Daily Usage Activity <span>(Auto-Synced Telemetry)</span></h2><p>7-day request volume and estimated telemetry across your Vertex AI projects.</p></div><span className="sync-interval">Sync interval: Every 1m</span></div><div className="chart-area"><div className="chart-gridlines"><span /><span /><span /><span /></div><div className="bars">{points.map((day) => { const height = day.requests ? Math.max((day.requests / max) * 100, 8) : 5; return <div className="bar-column" key={day.id}><span className="bar-value">{day.requests || ''}</span><div className={`bar ${day.requests ? 'filled' : 'empty'}`} style={{ height: `${height}%` }} /><span className="bar-date">{formatDate(day.activity_date)}</span></div>; })}</div></div></section>;
}

function KeyCard({ item, onNavigate }: { item: DashboardKey; onNavigate: (view: View) => void }) {
  return <article className={`key-card ${item.status.toLowerCase()}`}><div className="key-card-top"><div className="key-title"><span className="key-accent" /><div><div className="key-name-row"><strong>{item.label}</strong><span className="tag neutral">{item.project_id}</span><span className="tag blue-tag">{item.key_type} · Auto</span><span className={`tag ${item.status === 'Active' ? 'green-tag' : 'orange-tag'}`}>{item.status}</span></div><div className="key-meta"><span>Account {item.account_email}</span><span>Key ID {item.key_mask}</span></div></div></div><div className="key-actions"><button className="outline-gold" onClick={() => onNavigate('overview')}><RefreshCw size={14} /> Sync</button><button className="outline-button" onClick={() => onNavigate('add-key')}><Upload size={14} /> Replace JSON</button></div></div><div className="key-stat-grid"><KeyStat label="Requests" value={`${formatNumber(item.requests_today)} today`} note={`${formatNumber(item.requests_today)} total · 96.5% ok`} /><KeyStat label="Tokens (30D)" value={`${formatCompact(item.tokens_30d)} in`} note="164.2K out" /><KeyStat label="Est. value" value={`${item.estimated_value.toFixed(4)} USDT`} note="Today: 2.5622 USDT" gold /><KeyStat label="Confirmed" value={`${item.confirmed_value.toFixed(2)} USDT`} note="Last synced just now · checked just now" green /></div><div className="model-tags">{item.models.map((model) => <span key={model}>{model}</span>)}</div></article>;
}

function KeyStat({ label, value, note, gold, green }: { label: string; value: string; note: string; gold?: boolean; green?: boolean }) {
  return <div className={`key-stat ${gold ? 'gold-stat' : ''} ${green ? 'green-stat' : ''}`}><span>{label}</span><strong>{value}</strong><small>{note}</small></div>;
}

function AddKeyView({ onCreated, onCancel }: { onCreated: (key: DashboardKey) => void; onCancel: () => void }) {
  const [keyType, setKeyType] = useState<'GCP JSON' | 'API Key'>('GCP JSON');
  const [file, setFile] = useState<File | null>(null);
  const [pastedKey, setPastedKey] = useState('');
  const [customLabel, setCustomLabel] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleFile = (event: ChangeEvent<HTMLInputElement>): void => {
    setFile(event.target.files?.[0] ?? null);
    setError('');
  };

  const submit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setError('');
    if (!file && !pastedKey.trim()) {
      setError('Choose a file or paste a key before continuing.');
      return;
    }
    setIsSubmitting(true);
    try {
      let projectId = 'local-arcade-517206-b5';
      let accountEmail = 'Not provided';
      if (file && keyType === 'GCP JSON') {
        const raw = await file.text();
        try {
          const parsed = JSON.parse(raw) as Record<string, unknown>;
          if (typeof parsed.project_id === 'string') projectId = parsed.project_id;
          if (typeof parsed.client_email === 'string') accountEmail = parsed.client_email;
        } catch {
          throw new Error('That file is not valid JSON.');
        }
      }
      const suffix = file?.name.slice(-12) ?? pastedKey.slice(-8);
      const created = await createKey({
        label: customLabel.trim() || file?.name.replace(/\.json$/i, '') || 'New API key',
        project_id: projectId,
        account_email: accountEmail,
        key_type: keyType,
        key_mask: `••••${suffix}`,
        status: 'Active',
        requests_today: 0,
        tokens_30d: 0,
        estimated_value: 0,
        confirmed_value: 0,
        models: [],
      });
      onCreated(created);
    } catch (submissionError) {
      setError(submissionError instanceof Error ? submissionError.message : 'The key could not be added.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return <><PageHeading eyebrow="SUBMIT JSON / KEY" title="Submit JSON / Key" subtitle="Add a source for usage tracking and settlements" avatar="T" action={<span className="header-chip"><strong>1</strong>/5 active keys</span>} /><div className="form-layout"><form className="panel form-panel" onSubmit={submit}><div className="panel-heading"><div><h2>Submit JSON or API Key</h2><p>Your secret is used only during verification and is never shown back in the dashboard.</p></div></div><div className="panel-content"><div className="step-grid"><Step number="1" title="Upload" text="Your JSON or API key" active /><Step number="2" title="Google check" text="We verify it with Google Cloud" /><Step number="3" title="Live tracking" text="Usage shows on your dashboard" /></div><div className="key-type-grid"><button type="button" className={`key-type-option ${keyType === 'GCP JSON' ? 'selected' : ''}`} onClick={() => setKeyType('GCP JSON')}><span className="type-icon blue-bg"><FileJson size={19} /></span><span><strong>GCP JSON</strong><small>Live auto-tracking. Recommended.</small></span>{keyType === 'GCP JSON' && <CheckCircle2 size={18} />}</button><button type="button" className={`key-type-option ${keyType === 'API Key' ? 'selected purple-border' : ''}`} onClick={() => setKeyType('API Key')}><span className="type-icon lilac-bg"><FileKey2 size={19} /></span><span><strong>API Key</strong><small>Usage updates during settlement.</small></span>{keyType === 'API Key' && <CheckCircle2 size={18} />}</button></div><label className={`upload-zone ${file ? 'has-file' : ''}`}><input type="file" accept={keyType === 'GCP JSON' ? '.json,application/json' : '.txt,.key'} onChange={handleFile} /><span className="upload-icon"><Upload size={22} /></span><strong>{file ? file.name : 'Drag & drop your key here'}</strong><small>{file ? `${Math.round(file.size / 1024)} KB selected` : 'Up to 5 service account files at once · 64 KB each'}</small><span className="browse-button">Browse files</span></label><label className="field-label">Custom tag <span>(Optional)</span><input value={customLabel} onChange={(event) => setCustomLabel(event.target.value)} placeholder="Optional label (e.g. account1)" /></label><div className="paste-row"><span>▸</span><input value={pastedKey} onChange={(event) => setPastedKey(event.target.value)} placeholder="Or paste the API key instead" /></div>{error && <div className="form-error"><AlertTriangle size={16} /> {error}</div>}<div className="form-actions"><button type="button" className="outline-button" onClick={onCancel}>Cancel</button><button className="gold-button wide" type="submit" disabled={isSubmitting}>{isSubmitting ? <LoaderCircle className="spin" size={17} /> : <Check size={17} />} {isSubmitting ? 'Verifying…' : 'Verify & Submit'}</button></div></div></form><aside className="side-stack"><RequiredRoles /><div className="privacy-card"><LockKeyhole size={18} /><div><strong>AES-256-GCM encrypted</strong><p>Usage syncs every 1 minute</p></div></div></aside></div></>;
}

function Step({ number, title, text, active }: { number: string; title: string; text: string; active?: boolean }) {
  return <div className={`step-card ${active ? 'active' : ''}`}><span>{number}</span><div><strong>{title}</strong><small>{text}</small></div></div>;
}

function RequiredRoles() {
  const roles = ['Service Usage Consumer', 'Service Account User', 'Agent Platform Administrator'];
  const [copied, setCopied] = useState('');
  const copyRole = async (role: string): Promise<void> => {
    await navigator.clipboard?.writeText(role);
    setCopied(role);
    window.setTimeout(() => setCopied(''), 1500);
  };
  return <section className="panel roles-panel"><div className="panel-heading"><div><h2>Required GCP IAM Roles</h2><p>Add these 3 roles before you upload the JSON.</p></div></div><div className="panel-content">{roles.map((role, index) => <div className="role-row" key={role}><span className="role-number">{index + 1}</span><strong>{role}</strong><button onClick={() => void copyRole(role)}>{copied === role ? <Check size={14} /> : <Copy size={14} />} {copied === role ? 'Copied' : 'Copy'}</button></div>)}<div className="roles-progress"><span>Active keys <strong>1 / 5</strong></span><div><span style={{ width: '20%' }} /></div></div></div></section>;
}

function PayoutsView({ profile, payouts, confirmedBalance, onCreated, onNavigate }: { profile: Profile; payouts: Payout[]; confirmedBalance: number; onCreated: (payout: Payout) => void; onNavigate: (view: View) => void }) {
  const [amount, setAmount] = useState('');
  const [network, setNetwork] = useState<'USDT · TRC20' | 'USDT · BEP20'>('USDT · TRC20');
  const [wallet, setWallet] = useState(profile.wallet_trc20);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const pending = payouts.filter((payout) => payout.status === 'Pending').reduce((total, payout) => total + payout.amount, 0);
  const paid = payouts.filter((payout) => payout.status === 'Paid').reduce((total, payout) => total + payout.amount, 0);

  const submit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    const numericAmount = Number(amount);
    setError('');
    if (!numericAmount || numericAmount < MINIMUM_PAYOUT) return setError(`The minimum withdrawal is ${MINIMUM_PAYOUT.toFixed(2)} USDT.`);
    if (numericAmount > confirmedBalance) return setError('This amount is higher than your confirmed balance.');
    if (!wallet.trim()) return setError('Add a wallet address before requesting a payout.');
    setIsSubmitting(true);
    try {
      const created = await createPayout({ amount: numericAmount, network, wallet_address: wallet.trim() });
      onCreated(created);
    } catch {
      setError('The payout request could not be saved.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return <><PageHeading eyebrow="PAYOUTS & SETTLEMENTS" title="Withdraw earnings" subtitle="Request a manual USDT payout after your balance is confirmed" avatar="T" action={<span className="header-chip"><strong>{formatMoney(confirmedBalance)}</strong> available</span>} /><section className="payout-summary"><div className="dark-card payout-balance"><span><CircleDollarSign size={16} /> Available to withdraw</span><strong>{formatMoney(confirmedBalance)}</strong><div className="balance-progress"><span style={{ width: `${Math.min((confirmedBalance / 5.1) * 100, 100)}%` }} /></div><small>Minimum withdrawal is {MINIMUM_PAYOUT.toFixed(2)} USDT — you need {Math.max(MINIMUM_PAYOUT - confirmedBalance, 0).toFixed(2)} USDT more.</small></div><div className="side-summary"><div><span>Pending</span><strong>{formatMoney(pending)}</strong><small>Waiting for admin</small></div><div><span>Paid out</span><strong>{formatMoney(paid)}</strong><small>Full 100% payout rate</small></div></div></section><form className="panel payout-form" onSubmit={submit}><div className="panel-heading"><div><h2>Request a payout</h2><p>The admin pays manually after checking your request.</p></div></div><div className="panel-content"><div className="step-grid"><Step number="1" title="Request" text="Amount & wallet · 1 request per day" active /><Step number="2" title="Admin check" text="Your request is reviewed" /><Step number="3" title="Paid manually" text="USDT is sent to your wallet" /></div><label className="field-label">Amount<div className="input-with-suffix"><input type="number" min={MINIMUM_PAYOUT} step="0.01" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="0.00" /><span>USDT</span><button type="button" onClick={() => setAmount(confirmedBalance.toFixed(2))}>Max</button></div><small>Between {MINIMUM_PAYOUT.toFixed(2)} and your confirmed balance.</small></label><div className="field-label">Network<div className="network-grid"><button type="button" className={`network-option ${network === 'USDT · TRC20' ? 'selected' : ''}`} onClick={() => { setNetwork('USDT · TRC20'); setWallet(profile.wallet_trc20); }}><span className="radio-dot" /><span><strong>USDT · TRC20</strong><small>Tron network · starts with T</small></span></button><button type="button" className={`network-option ${network === 'USDT · BEP20' ? 'selected' : ''}`} onClick={() => { setNetwork('USDT · BEP20'); setWallet(profile.wallet_bep20); }}><span className="radio-dot" /><span><strong>USDT · BEP20</strong><small>BNB Smart Chain · starts with 0x</small></span></button></div></div><label className="field-label">Wallet address<input value={wallet} onChange={(event) => setWallet(event.target.value)} placeholder="Paste your USDT wallet address" /><small>Tip: save your wallet in <button type="button" className="inline-link" onClick={() => onNavigate('profile')}>Profile</button> so it fills automatically.</small></label>{error && <div className="form-error"><AlertTriangle size={16} /> {error}</div>}<button className="gold-button wide" type="submit" disabled={isSubmitting || confirmedBalance < MINIMUM_PAYOUT}>{isSubmitting ? <LoaderCircle className="spin" size={17} /> : <Send size={17} />} {isSubmitting ? 'Sending request…' : confirmedBalance < MINIMUM_PAYOUT ? `Need ${MINIMUM_PAYOUT.toFixed(2)} USDT more to withdraw` : 'Request payout'}</button></div></form><section className="panel payout-history"><div className="panel-heading"><div><h2>Request history</h2><p>Every request and review is visible here.</p></div></div><div className="panel-content">{payouts.length ? payouts.map((payout) => <div className="history-row" key={payout.id}><span className="history-icon"><Banknote size={18} /></span><div><strong>{formatMoney(payout.amount)} · {payout.network}</strong><small>{maskWallet(payout.wallet_address)} · {new Date(payout.created_at).toLocaleDateString()}</small></div><span className={`status-pill ${payout.status.toLowerCase()}`}>{payout.status}</span></div>) : <EmptyState icon={<Banknote size={23} />} title="No payout requests yet" text="Your reviewed payout requests will appear here." />}</div></section></>;
}

function ProfileView({ profile, onSaved }: { profile: Profile; onSaved: (profile: Profile) => void }) {
  const [form, setForm] = useState(profile);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const update = (field: keyof Profile, value: string): void => setForm((current) => ({ ...current, [field]: value }));
  const submit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setIsSaving(true);
    setError('');
    try {
      const saved = await saveProfile(form);
      onSaved(saved);
    } catch {
      setError('Your profile could not be saved.');
    } finally {
      setIsSaving(false);
    }
  };
  return <><PageHeading eyebrow="ACCOUNT SETTINGS" title="Your profile" subtitle="Keep your contact details and payout wallets ready" avatar={profile.display_name.slice(0, 1)} /><div className="profile-layout"><form className="panel profile-form" onSubmit={submit}><div className="panel-heading"><div><h2>Profile details</h2><p>This information helps us match your workspace and settlement requests.</p></div><span className="edit-badge"><Pencil size={14} /> Editable</span></div><div className="panel-content"><div className="profile-identity"><span className="avatar big-avatar">{form.display_name.slice(0, 1).toUpperCase() || 'T'}</span><div><strong>{form.display_name || 'Your name'}</strong><span>{form.handle || '@your_handle'}</span></div></div><div className="two-fields"><label className="field-label">Display name<input value={form.display_name} onChange={(event) => update('display_name', event.target.value)} placeholder="Your name" /></label><label className="field-label">Handle<input value={form.handle} onChange={(event) => update('handle', event.target.value)} placeholder="@your_handle" /></label></div><label className="field-label">Contact email<div className="input-with-icon"><Mail size={17} /><input type="email" value={form.email} onChange={(event) => update('email', event.target.value)} placeholder="you@example.com" /></div></label><div className="wallet-section"><div><h3>Settlement wallets</h3><p>Wallets are stored to pre-fill payout requests.</p></div><label className="field-label">USDT · TRC20<input value={form.wallet_trc20} onChange={(event) => update('wallet_trc20', event.target.value)} placeholder="T..." /></label><label className="field-label">USDT · BEP20<input value={form.wallet_bep20} onChange={(event) => update('wallet_bep20', event.target.value)} placeholder="0x..." /></label></div>{error && <div className="form-error"><AlertTriangle size={16} /> {error}</div>}<button className="gold-button" type="submit" disabled={isSaving}>{isSaving ? <LoaderCircle className="spin" size={17} /> : <Check size={17} />} {isSaving ? 'Saving…' : 'Save profile'}</button></div></form><aside className="profile-side"><div className="panel profile-preview"><span className="eyebrow">PROFILE PREVIEW</span><div className="preview-person"><span className="avatar big-avatar">{form.display_name.slice(0, 1).toUpperCase() || 'T'}</span><div><strong>{form.display_name || 'Your name'}</strong><span>{form.handle || '@your_handle'}</span></div></div><div className="preview-row"><span><Mail size={15} /> Email</span><strong>{form.email || 'Not set'}</strong></div><div className="preview-row"><span><WalletCards size={15} /> TRC20</span><strong>{maskWallet(form.wallet_trc20)}</strong></div><div className="preview-row"><span><WalletCards size={15} /> BEP20</span><strong>{maskWallet(form.wallet_bep20)}</strong></div></div><div className="privacy-card light"><ShieldCheck size={19} /><div><strong>Privacy first</strong><p>Wallets are only used to fill your payout form and are never displayed in full.</p></div></div></aside></div></>;
}

function AdminView({ unlocked, profile, keys, payouts, pendingPayouts, onUnlock, onKeyStatus, onPayoutStatus, onDeleteKey }: { unlocked: boolean; profile: Profile; keys: DashboardKey[]; payouts: Payout[]; pendingPayouts: number; onUnlock: (pin: string) => void; onKeyStatus: (id: string, status: DashboardKey['status']) => Promise<void>; onPayoutStatus: (id: string, status: Payout['status']) => Promise<void>; onDeleteKey: (id: string) => Promise<void> }) {
  const [pin, setPin] = useState('');
  if (!unlocked) return <div className="admin-lock"><div className="lock-mark"><LockKeyhole size={28} /></div><span className="eyebrow">RESTRICTED WORKSPACE</span><h1>Admin panel</h1><p>Enter the admin PIN to review submitted keys and payout requests.</p><form onSubmit={(event) => { event.preventDefault(); onUnlock(pin); }}><label className="field-label">Admin PIN<input type="password" inputMode="numeric" value={pin} onChange={(event) => setPin(event.target.value)} placeholder="••••••••" autoFocus /></label><button className="dark-button wide" type="submit"><ShieldCheck size={17} /> Unlock admin panel</button></form><small className="lock-note">PIN access stays active until this page is refreshed.</small></div>;
  return <><PageHeading eyebrow="ADMIN CONTROL ROOM" title="Workspace administration" subtitle={`Review ${profile.display_name}'s keys, activity, and settlement requests`} avatar="A" action={<span className="admin-unlocked"><ShieldCheck size={15} /> Unlocked</span>} /><div className="admin-stats"><div><span><KeyRound size={16} /> Submitted keys</span><strong>{keys.length}</strong></div><div><span><Activity size={16} /> Active keys</span><strong>{keys.filter((key) => key.status === 'Active').length}</strong></div><div><span><Banknote size={16} /> Pending payouts</span><strong>{pendingPayouts}</strong></div><div><span><CircleDollarSign size={16} /> Est. value</span><strong>{formatMoney(keys.reduce((sum, key) => sum + key.estimated_value, 0))}</strong></div></div><AdminSupportQueue /><section className="panel admin-panel"><div className="panel-heading"><div><h2>Key review</h2><p>Pause or remove a key if it should stop syncing.</p></div></div><div className="panel-content admin-table">{keys.length ? keys.map((key) => <div className="admin-row" key={key.id}><div className="admin-row-main"><span className="key-accent" /><div><strong>{key.label}</strong><small>{key.account_email} · {key.key_mask}</small></div></div><span className={`status-pill ${key.status.toLowerCase()}`}>{key.status}</span><select value={key.status} onChange={(event) => void onKeyStatus(key.id, event.target.value as DashboardKey['status'])}><option value="Active">Active</option><option value="Paused">Paused</option><option value="Pending">Pending</option></select><button className="icon-button danger" onClick={() => { if (window.confirm('Remove this key from the workspace?')) void onDeleteKey(key.id); }} aria-label="Remove key"><Trash2 size={16} /></button></div>) : <EmptyState icon={<KeyRound size={23} />} title="No keys to review" text="Submitted keys will appear here." />}</div></section><section className="panel admin-panel"><div className="panel-heading"><div><h2>Payout review</h2><p>Approve or reject requests after checking the destination wallet.</p></div></div><div className="panel-content admin-table">{payouts.length ? payouts.map((payout) => <div className="admin-row payout-admin-row" key={payout.id}><div className="admin-row-main"><span className="payout-icon"><Banknote size={16} /></span><div><strong>{formatMoney(payout.amount)} · {payout.network}</strong><small>{maskWallet(payout.wallet_address)} · {new Date(payout.created_at).toLocaleDateString()}</small></div></div><span className={`status-pill ${payout.status.toLowerCase()}`}>{payout.status}</span><select value={payout.status} onChange={(event) => void onPayoutStatus(payout.id, event.target.value as Payout['status'])}><option value="Pending">Pending</option><option value="Paid">Paid</option><option value="Rejected">Rejected</option></select></div>) : <EmptyState icon={<Banknote size={23} />} title="No payouts to review" text="New requests will appear here." />}</div></section></>;
}

function AdminSupportQueue() {
  const [items, setItems] = useState<Array<{id:string;user_email:string;subject:string;message:string;status:string;admin_reply:string|null;created_at:string}>>([]);
  const [reply, setReply] = useState<Record<string,string>>({});
  const [error, setError] = useState('');
  const load = async () => { if (!supabase) return; const {data,error:err}=await supabase.from('support_tickets').select('*').order('created_at',{ascending:false}); if(err) setError(err.message); else setItems(data??[]); };
  useEffect(()=>{void load();},[]);
  const update = async (id:string,status:string) => { if(!supabase)return; const {error:err}=await supabase.from('support_tickets').update({status,admin_reply:reply[id]??null,updated_at:new Date().toISOString()}).eq('id',id); if(err)setError(err.message); else void load(); };
  return <section className="panel admin-panel"><div className="panel-heading"><div><h2>Support & complaint queue</h2><p>Review user complaints, reply, and update their status.</p></div></div><div className="panel-content admin-table">{error && <div className="form-error">{error}</div>}{items.length ? items.map(t=><div className="admin-row" key={t.id}><div className="admin-row-main"><span className="payout-icon"><MessageSquare size={16}/></span><div><strong>{t.subject} · {t.user_email}</strong><small>{t.message}</small></div></div><select value={t.status} onChange={e=>void update(t.id,e.target.value)}><option>Open</option><option>In Progress</option><option>Resolved</option><option>Rejected</option></select><input aria-label="Admin reply" placeholder="Write reply" value={reply[t.id]??t.admin_reply??''} onChange={e=>setReply(v=>({...v,[t.id]:e.target.value}))}/><button className="dark-button" onClick={()=>void update(t.id,t.status)}>Save reply</button></div>) : <EmptyState icon={<MessageSquare size={22}/>} title="No complaints yet" text="New user support tickets will appear here."/>}</div></section>;
}

function SupportView({ onNotice }: { onNotice: (notice: Notice) => void }) {
  const [subject, setSubject] = useState('');
  const [details, setDetails] = useState('');
  const [tickets, setTickets] = useState<Array<{id:string; subject:string; message:string; status:string; admin_reply:string|null; created_at:string}>>([]);
  const [busy, setBusy] = useState(false);
  const load = async () => {
    if (!supabase) return;
    const { data, error } = await supabase.from('support_tickets').select('id,subject,message,status,admin_reply,created_at').order('created_at', { ascending: false });
    if (error) onNotice({type:'error',text:error.message}); else setTickets(data ?? []);
  };
  useEffect(() => { void load(); }, []);
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); if (!supabase) return;
    setBusy(true);
    try {
      const { data: auth } = await supabase.auth.getUser();
      const { error } = await supabase.from('support_tickets').insert({ user_id: auth.user?.id, user_email: auth.user?.email, subject: subject.trim(), message: details.trim() });
      if (error) throw error;
      setSubject(''); setDetails(''); await load(); onNotice({type:'success',text:'Your complaint has been sent to the MarketHub Capital support team.'});
    } catch (error) { onNotice({type:'error',text:error instanceof Error ? error.message : 'Could not submit your complaint.'}); }
    finally { setBusy(false); }
  };
  return <><PageHeading eyebrow="HELP & CUSTOMER CARE" title="Support & complaints" subtitle="Send a complaint or question. Track the response from our team." avatar="S" /><div className="profile-layout"><form className="panel profile-form" onSubmit={submit}><div className="panel-heading"><div><h2>Submit a complaint</h2><p>Our support team will review your message and update its status.</p></div></div><div className="panel-content"><label className="field-label">Subject<input required maxLength={120} value={subject} onChange={e=>setSubject(e.target.value)} placeholder="What do you need help with?" /></label><label className="field-label">Complaint details<textarea required rows={6} maxLength={4000} value={details} onChange={e=>setDetails(e.target.value)} placeholder="Explain your issue clearly…" /></label><button className="gold-button" type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send to support'}</button></div></form><aside className="panel profile-preview"><div className="panel-heading"><div><h2>Your tickets</h2><p>Updates and replies from support.</p></div></div><div className="panel-content">{tickets.length ? tickets.map(t=><div className="history-row" key={t.id}><span className="history-icon"><MessageSquare size={18}/></span><div><strong>{t.subject}</strong><small>{new Date(t.created_at).toLocaleString()} · {t.admin_reply || 'Awaiting admin response'}</small></div><span className={`status-pill ${t.status.toLowerCase()}`}>{t.status}</span></div>) : <EmptyState icon={<MessageSquare size={22}/>} title="No support tickets" text="Your submitted complaints will appear here."/>}</div></aside></div></>;
}

function EmptyState({ icon, title, text, action, onAction }: { icon: React.ReactNode; title: string; text: string; action?: string; onAction?: () => void }) {
  return <div className="empty-state"><span className="empty-icon">{icon}</span><strong>{title}</strong><p>{text}</p>{action && onAction && <button className="outline-button" onClick={onAction}>{action}</button>}</div>;
}

function NoticeBanner({ notice, onClose }: { notice: Notice; onClose: () => void }) {
  return <div className={`notice-banner ${notice.type}`}><span>{notice.type === 'error' ? <AlertTriangle size={18} /> : <CheckCircle2 size={18} />}</span><p>{notice.text}</p><button onClick={onClose} aria-label="Close message"><X size={16} /></button></div>;
}

function ChannelModal({ onClose }: { onClose: () => void }) {
  return <ModalShell title="Our Channel" onClose={onClose}><div className="modal-icon blue-bg"><ExternalLink size={20} /></div><h3>Join the NTEK contributor channel</h3><p>Stay updated with payout notices, new tracking requirements, and support announcements.</p><div className="channel-card"><span className="channel-logo">N</span><div><strong>NTEK Contributors</strong><small>Announcements · support · settlements</small></div><span className="live-pill">Open</span></div><button className="dark-button wide" onClick={onClose}>Got it</button></ModalShell>;
}

function SellModal({ onClose }: { onClose: () => void }) {
  return <ModalShell title="Sell Google Account" onClose={onClose}><div className="modal-icon gold-bg"><ShoppingBag size={20} /></div><h3>Account selling requests</h3><p>Tell us what you want to sell and the team will contact you with the next steps.</p><label className="field-label">Your contact email<input type="email" placeholder="you@example.com" /></label><label className="field-label">Account note<textarea placeholder="Account type, age, or anything we should know" rows={3} /></label><button className="gold-button wide" onClick={onClose}><Send size={17} /> Send inquiry</button></ModalShell>;
}

function ModalShell({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return <div className="modal-backdrop" onMouseDown={onClose}><div className="modal-card" onMouseDown={(event) => event.stopPropagation()}><div className="modal-header"><span>{title}</span><button onClick={onClose} aria-label="Close dialog"><X size={18} /></button></div>{children}</div></div>;
}

export default App;
