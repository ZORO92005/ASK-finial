import { FormEvent, ReactNode, useEffect, useState } from 'react';
import { Lock, LogOut, ShieldCheck } from 'lucide-react';
import { useCms } from '../../data/cmsStore';

interface AuthUser {
  email: string;
  role: string;
  exp: number;
}

interface AdminAuthGateProps {
  children: (ctx: { user: AuthUser; logout: () => Promise<void> }) => ReactNode;
}

const LOCAL_HASH_KEY = 'ask_cms_local_admin_hash';
const LOCAL_SESSION_KEY = 'ask_cms_local_session';

async function sha256Hex(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function AdminAuthGate({ children }: AdminAuthGateProps) {
  const { refreshFromServer } = useCms();
  const [loading, setLoading] = useState(true);
  const [serverAvailable, setServerAvailable] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/auth/session')
      .then(async (res) => {
        if (!res.ok) throw new Error('No CMS server');
        const json = await res.json();
        if (cancelled) return;
        setServerAvailable(true);
        setNeedsSetup(Boolean(json.needsSetup));
        setUser(json.authenticated ? json.user : null);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setServerAvailable(false);
        const hasHash = Boolean(window.localStorage.getItem(LOCAL_HASH_KEY));
        setNeedsSetup(!hasHash);
        try {
          const rawSess = window.sessionStorage.getItem(LOCAL_SESSION_KEY);
          if (rawSess) {
            const parsed = JSON.parse(rawSess) as AuthUser;
            if (parsed.exp > Date.now()) setUser(parsed);
          }
        } catch {
          // ignore
        }
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSetup = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.includes('@')) {
      setError('Enter a valid administrator email.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      if (serverAvailable) {
        const res = await fetch('/api/auth/setup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Setup failed');
        setNeedsSetup(false);
        setUser(json.user);
        await refreshFromServer();
      } else {
        const hash = await sha256Hex(`${email.toLowerCase().trim()}:${password}`);
        window.localStorage.setItem(LOCAL_HASH_KEY, hash);
        const sess: AuthUser = {
          email: email.toLowerCase().trim(),
          role: 'Administrator (Local)',
          exp: Date.now() + 8 * 60 * 60 * 1000,
        };
        window.sessionStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(sess));
        setNeedsSetup(false);
        setUser(sess);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Setup error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (serverAvailable) {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Invalid credentials');
        setUser(json.user);
        await refreshFromServer();
      } else {
        const expected = window.localStorage.getItem(LOCAL_HASH_KEY);
        const actual = await sha256Hex(`${email.toLowerCase().trim()}:${password}`);
        if (!expected || actual !== expected) {
          throw new Error('Invalid administrator credentials');
        }
        const sess: AuthUser = {
          email: email.toLowerCase().trim(),
          role: 'Administrator (Local)',
          exp: Date.now() + 8 * 60 * 60 * 1000,
        };
        window.sessionStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(sess));
        setUser(sess);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setSubmitting(false);
    }
  };

  const logout = async () => {
    if (serverAvailable) {
      await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    }
    window.sessionStorage.removeItem(LOCAL_SESSION_KEY);
    setUser(null);
    setPassword('');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0D0A16] text-[#F4F2FB] flex items-center justify-center font-mono-arch text-xs uppercase tracking-[0.2em]">
        Verifying Studio Session...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#0D0A16] text-[#F4F2FB] flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-md border border-[#A78BFA]/30 bg-[#141022] p-8">
          <div className="flex items-center gap-2.5 font-mono-arch text-[11px] uppercase tracking-[0.18em] text-[#A78BFA] mb-3">
            {needsSetup ? <ShieldCheck className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
            <span>{needsSetup ? 'Initial Studio Setup' : 'Private CMS Access'}</span>
          </div>

          <h1 className="font-display text-4xl mb-2">
            ASK <span className="italic text-[#A69EC2]">Studio CMS</span>
          </h1>
          <p className="text-xs text-[#A69EC2] mb-6 leading-relaxed">
            {needsSetup
              ? 'Create your private administrator account. Credentials are hashed and never stored in frontend code.'
              : 'Sign in with your administrator credentials to manage pages, media, projects, and animations.'}
          </p>

          <div className="mb-5 px-3 py-2 border border-[#A78BFA]/20 bg-[#0D0A16] font-mono-arch text-[10px] uppercase tracking-[0.12em] text-[#A69EC2]">
            Backend: {serverAvailable ? 'Connected (Server Auth Active)' : 'Static Mode (Run `npm run cms` for Server Auth)'}
          </div>

          {error && (
            <div className="mb-4 p-3 border border-red-400/40 bg-red-500/10 text-red-200 font-mono-arch text-xs">
              {error}
            </div>
          )}

          <form onSubmit={needsSetup ? handleSetup : handleLogin} className="space-y-4">
            <div>
              <label className="block font-mono-arch text-[10px] uppercase tracking-[0.14em] text-[#A69EC2] mb-1">
                Administrator Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@askstudio.in"
                className="w-full border border-[#A78BFA]/30 bg-[#0D0A16] px-3.5 py-2.5 text-sm text-[#F4F2FB] focus:outline-none focus:border-[#A78BFA]"
              />
            </div>

            <div>
              <label className="block font-mono-arch text-[10px] uppercase tracking-[0.14em] text-[#A69EC2] mb-1">
                Password
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full border border-[#A78BFA]/30 bg-[#0D0A16] px-3.5 py-2.5 text-sm text-[#F4F2FB] focus:outline-none focus:border-[#A78BFA]"
              />
            </div>

            {needsSetup && (
              <div>
                <label className="block font-mono-arch text-[10px] uppercase tracking-[0.14em] text-[#A69EC2] mb-1">
                  Confirm Password
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full border border-[#A78BFA]/30 bg-[#0D0A16] px-3.5 py-2.5 text-sm text-[#F4F2FB] focus:outline-none focus:border-[#A78BFA]"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 bg-[#A78BFA] text-[#0D0A16] font-mono-arch text-xs uppercase tracking-[0.16em] font-bold hover:bg-[#F4F2FB] transition-colors cursor-pointer disabled:opacity-50"
            >
              {submitting
                ? 'Authenticating...'
                : needsSetup
                ? 'Create Admin & Enter CMS'
                : 'Sign In to CMS'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="bg-[#0D0A16] text-[#F4F2FB] border-b border-[#A78BFA]/25 px-6 md:px-10 py-2.5 flex flex-wrap items-center justify-between gap-3 font-mono-arch text-[11px]">
        <div className="flex items-center gap-3">
          <span className="h-2 w-2 rounded-full bg-[#A78BFA]" />
          <span>{user.email}</span>
          <span className="text-[#A69EC2]">· {user.role}</span>
        </div>
        <button
          type="button"
          onClick={logout}
          className="flex items-center gap-1.5 px-3 py-1 border border-[#A78BFA]/35 hover:bg-[#A78BFA] hover:text-[#0D0A16] transition-colors cursor-pointer uppercase text-[10px]"
        >
          <LogOut className="w-3 h-3" />
          <span>Logout</span>
        </button>
      </div>
      {children({ user, logout })}
    </div>
  );
}
