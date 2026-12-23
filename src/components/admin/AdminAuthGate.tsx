import { FormEvent, ReactNode, useEffect, useState } from 'react';
import { Lock, LogOut, ShieldCheck } from 'lucide-react';
import { useCms } from '../../data/cmsStore';
import { safeParseJson, secureFetch, setCsrfToken } from '../../lib/security';

interface AuthUser {
  email: string;
  role: string;
  exp: number;
  mfaEnabled?: boolean;
}

interface AdminAuthGateProps {
  children: (ctx: { user: AuthUser; logout: () => Promise<void> }) => ReactNode;
}

const LOCAL_PBKDF2_KEY = 'ask_cms_local_admin_v2';
const LOCAL_SESSION_KEY = 'ask_cms_local_session';

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

async function deriveLocalPbkdf2(password: string, saltBytes: Uint8Array): Promise<string> {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: saltBytes as BufferSource, iterations: 100_000 },
    keyMaterial,
    256
  );
  return bytesToHex(new Uint8Array(bits));
}

export function AdminAuthGate({ children }: AdminAuthGateProps) {
  const { refreshFromServer, clearPrivateAdminState } = useCms();
  const [loading, setLoading] = useState(true);
  const [serverAvailable, setServerAvailable] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [mfaRequired, setMfaRequired] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Inline re-login modal state (keeps children mounted so ready 3D jobs / drafts are never lost on 401)
  const [reauthOpen, setReauthOpen] = useState(false);
  const [reauthEmail, setReauthEmail] = useState('');
  const [reauthPassword, setReauthPassword] = useState('');
  const [reauthTotp, setReauthTotp] = useState('');
  const [reauthMfaRequired, setReauthMfaRequired] = useState(false);
  const [reauthError, setReauthError] = useState<string | null>(null);
  const [reauthSubmitting, setReauthSubmitting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/auth/session', { credentials: 'same-origin' })
      .then(async (res) => {
        if (!res.ok) throw new Error('No CMS server');
        const json = await safeParseJson<{
          authenticated?: boolean;
          needsSetup?: boolean;
          csrfToken?: string | null;
          user?: AuthUser | null;
        }>(res);
        if (!json) throw new Error('Invalid session response');
        if (cancelled) return;
        setServerAvailable(true);
        setNeedsSetup(Boolean(json.needsSetup));
        setCsrfToken(json.csrfToken || null);
        if (json.authenticated && json.user) {
          setUser(json.user);
          await refreshFromServer({ includeAdmin: true });
        } else {
          setUser(null);
        }
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setServerAvailable(false);
        const hasCred = Boolean(window.localStorage.getItem(LOCAL_PBKDF2_KEY));
        setNeedsSetup(!hasCred);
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
  }, [refreshFromServer]);

  useEffect(() => {
    const onExpired = () => {
      if (!serverAvailable || !user) return;
      setReauthEmail((prev) => prev || user.email);
      setReauthError('Your session expired. Sign in again to continue without losing your work.');
      setReauthOpen(true);
    };
    const onFocusSync = () => {
      if (!serverAvailable || !user) return;
      fetch('/api/auth/session', { credentials: 'same-origin' })
        .then((res) => (res.ok ? safeParseJson<{ authenticated?: boolean; csrfToken?: string | null; user?: AuthUser | null }>(res) : null))
        .then((json) => {
          if (!json) return;
          if (json.csrfToken) setCsrfToken(json.csrfToken);
          if (json.authenticated && json.user && reauthOpen) {
            setUser(json.user);
            setReauthOpen(false);
            setReauthError(null);
            setReauthPassword('');
            setReauthTotp('');
            window.dispatchEvent(new CustomEvent('ask-auth-restored'));
          }
        })
        .catch(() => {});
    };
    window.addEventListener('ask-auth-expired', onExpired);
    window.addEventListener('focus', onFocusSync);
    return () => {
      window.removeEventListener('ask-auth-expired', onExpired);
      window.removeEventListener('focus', onFocusSync);
    };
  }, [serverAvailable, user, reauthOpen]);

  const handleReauth = async (e: FormEvent) => {
    e.preventDefault();
    setReauthError(null);
    setReauthSubmitting(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: reauthEmail.trim() || user?.email || '',
          password: reauthPassword,
          totpCode: reauthTotp.trim() || undefined,
        }),
      });
      const json = await safeParseJson<{
        error?: string;
        mfaRequired?: boolean;
        csrfToken?: string;
        user?: AuthUser;
      }>(res);
      if (!res.ok || !json?.user) {
        if (json?.mfaRequired) setReauthMfaRequired(true);
        throw new Error(json?.error || `Sign-in failed (${res.status})`);
      }
      setCsrfToken(json.csrfToken || null);
      setUser(json.user);
      setReauthOpen(false);
      setReauthMfaRequired(false);
      setReauthPassword('');
      setReauthTotp('');
      setReauthError(null);
      window.dispatchEvent(new CustomEvent('ask-auth-restored'));
    } catch (err) {
      setReauthError(err instanceof Error ? err.message : 'Re-authentication failed');
    } finally {
      setReauthSubmitting(false);
    }
  };

  const handleSetup = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.includes('@')) {
      setError('Enter a valid administrator email.');
      return;
    }
    if (password.length < 12) {
      setError('Password must be at least 12 characters long.');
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
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        });
        const json = await safeParseJson<{ error?: string; csrfToken?: string; user?: AuthUser }>(res);
        if (!res.ok || !json?.user) throw new Error(json?.error || `Setup failed (${res.status})`);
        setCsrfToken(json.csrfToken || null);
        setNeedsSetup(false);
        setUser(json.user);
        setPassword('');
        setConfirmPassword('');
        await refreshFromServer({ includeAdmin: true });
      } else {
        const salt = crypto.getRandomValues(new Uint8Array(16));
        const normalizedEmail = email.toLowerCase().trim();
        const hash = await deriveLocalPbkdf2(password, salt);
        window.localStorage.setItem(
          LOCAL_PBKDF2_KEY,
          JSON.stringify({ email: normalizedEmail, salt: bytesToHex(salt), hash })
        );
        const sess: AuthUser = {
          email: normalizedEmail,
          role: 'Demo Preview (Browser-Only)',
          exp: Date.now() + 2 * 60 * 60 * 1000,
        };
        window.sessionStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(sess));
        setNeedsSetup(false);
        setUser(sess);
        setPassword('');
        setConfirmPassword('');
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
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password, totpCode: totpCode.trim() || undefined }),
        });
        const json = await safeParseJson<{
          error?: string;
          mfaRequired?: boolean;
          csrfToken?: string;
          user?: AuthUser;
        }>(res);
        if (!res.ok || !json?.user) {
          if (json?.mfaRequired) setMfaRequired(true);
          throw new Error(json?.error || `Invalid credentials (${res.status})`);
        }
        setCsrfToken(json.csrfToken || null);
        setMfaRequired(false);
        setTotpCode('');
        setPassword('');
        setUser(json.user);
        await refreshFromServer({ includeAdmin: true });
      } else {
        const raw = window.localStorage.getItem(LOCAL_PBKDF2_KEY);
        if (!raw) throw new Error('No local demo account configured.');
        const saved = JSON.parse(raw) as { email: string; salt: string; hash: string };
        const actual = await deriveLocalPbkdf2(password, hexToBytes(saved.salt));
        if (saved.email !== email.toLowerCase().trim() || actual !== saved.hash) {
          throw new Error('Invalid credentials.');
        }
        const sess: AuthUser = {
          email: saved.email,
          role: 'Demo Preview (Browser-Only)',
          exp: Date.now() + 2 * 60 * 60 * 1000,
        };
        window.sessionStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify(sess));
        setPassword('');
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
      await secureFetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    }
    setCsrfToken(null);
    clearPrivateAdminState();
    window.sessionStorage.removeItem(LOCAL_SESSION_KEY);
    setUser(null);
    setPassword('');
    setTotpCode('');
    setMfaRequired(false);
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
              ? 'Create your administrator account (minimum 12 characters with mixed character types or a 16+ char passphrase).'
              : 'Sign in with your administrator credentials to manage pages, media, projects, and security settings.'}
          </p>

          <div
            className={`mb-5 px-3 py-2 border font-mono-arch text-[10px] tracking-[0.06em] ${
              serverAvailable
                ? 'border-[#A78BFA]/30 bg-[#0D0A16] text-[#A69EC2] uppercase'
                : 'border-amber-400/50 bg-amber-950/40 text-amber-200'
            }`}
          >
            {serverAvailable
              ? 'Backend Connected · Server-side session & CSRF protection active'
              : 'Static Demo Mode: Backend offline. Browser-only preview is NOT real server authentication; use local Node CMS server for production editing.'}
          </div>

          {error && (
            <div role="alert" className="mb-4 p-3 border border-red-400/40 bg-red-500/10 text-red-200 font-mono-arch text-xs">
              {error}
            </div>
          )}

          <form onSubmit={needsSetup ? handleSetup : handleLogin} className="space-y-4">
            <div>
              <label htmlFor="cms-email" className="block font-mono-arch text-[10px] uppercase tracking-[0.14em] text-[#A69EC2] mb-1">
                Administrator Email
              </label>
              <input
                id="cms-email"
                type="email"
                autoComplete="username"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@askstudio.in"
                className="w-full border border-[#A78BFA]/30 bg-[#0D0A16] px-3.5 py-2.5 text-sm text-[#F4F2FB] focus:outline-none focus:border-[#A78BFA]"
              />
            </div>

            <div>
              <label htmlFor="cms-password" className="block font-mono-arch text-[10px] uppercase tracking-[0.14em] text-[#A69EC2] mb-1">
                Password
              </label>
              <input
                id="cms-password"
                type="password"
                autoComplete={needsSetup ? 'new-password' : 'current-password'}
                required
                minLength={needsSetup ? 12 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full border border-[#A78BFA]/30 bg-[#0D0A16] px-3.5 py-2.5 text-sm text-[#F4F2FB] focus:outline-none focus:border-[#A78BFA]"
              />
            </div>

            {needsSetup && (
              <div>
                <label htmlFor="cms-confirm-password" className="block font-mono-arch text-[10px] uppercase tracking-[0.14em] text-[#A69EC2] mb-1">
                  Confirm Password
                </label>
                <input
                  id="cms-confirm-password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={12}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full border border-[#A78BFA]/30 bg-[#0D0A16] px-3.5 py-2.5 text-sm text-[#F4F2FB] focus:outline-none focus:border-[#A78BFA]"
                />
              </div>
            )}

            {!needsSetup && mfaRequired && (
              <div>
                <label htmlFor="cms-totp" className="block font-mono-arch text-[10px] uppercase tracking-[0.14em] text-[#A78BFA] mb-1">
                  6-Digit Authenticator Code (TOTP)
                </label>
                <input
                  id="cms-totp"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  required
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="123456"
                  className="w-full border border-[#A78BFA] bg-[#0D0A16] px-3.5 py-2.5 text-sm font-mono-arch tracking-[0.25em] text-[#F4F2FB] focus:outline-none"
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
          {serverAvailable && (
            <span className={user.mfaEnabled ? 'text-emerald-300 text-[10px]' : 'text-amber-300 text-[10px]'}>
              {user.mfaEnabled ? 'MFA ON' : 'MFA OFF'}
            </span>
          )}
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
      {reauthOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reauth-modal-title"
          className="fixed inset-0 z-[1000] bg-black/70 backdrop-blur-sm flex items-center justify-center px-4"
        >
          <div className="w-full max-w-md border border-[#A78BFA]/50 bg-[#141022] text-[#F4F2FB] p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-2 font-mono-arch text-[11px] uppercase tracking-[0.16em] text-[#A78BFA]">
              <Lock className="w-4 h-4" />
              <span>Session Expired</span>
            </div>
            <h2 id="reauth-modal-title" className="font-display text-2xl">
              Re-authenticate to Continue
            </h2>
            <p className="text-xs text-[#A69EC2]">
              Your current tab and ready 3D jobs are preserved. Sign back in and retry your action.
            </p>
            {reauthError && (
              <div role="alert" className="p-2.5 border border-red-400/40 bg-red-500/10 text-red-200 font-mono-arch text-[11px]">
                {reauthError}
              </div>
            )}
            <form onSubmit={handleReauth} className="space-y-3">
              <div>
                <label htmlFor="reauth-email" className="block font-mono-arch text-[10px] uppercase text-[#A69EC2] mb-1">
                  Administrator Email
                </label>
                <input
                  id="reauth-email"
                  type="email"
                  autoComplete="username"
                  required
                  value={reauthEmail}
                  onChange={(e) => setReauthEmail(e.target.value)}
                  className="w-full border border-[#A78BFA]/30 bg-[#0D0A16] px-3 py-2 text-sm text-[#F4F2FB]"
                />
              </div>
              <div>
                <label htmlFor="reauth-password" className="block font-mono-arch text-[10px] uppercase text-[#A69EC2] mb-1">
                  Password
                </label>
                <input
                  id="reauth-password"
                  type="password"
                  autoComplete="current-password"
                  autoFocus
                  required
                  value={reauthPassword}
                  onChange={(e) => setReauthPassword(e.target.value)}
                  className="w-full border border-[#A78BFA]/30 bg-[#0D0A16] px-3 py-2 text-sm text-[#F4F2FB]"
                />
              </div>
              {reauthMfaRequired && (
                <div>
                  <label htmlFor="reauth-totp" className="block font-mono-arch text-[10px] uppercase text-[#A78BFA] mb-1">
                    6-Digit Authenticator Code
                  </label>
                  <input
                    id="reauth-totp"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    required
                    value={reauthTotp}
                    onChange={(e) => setReauthTotp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    className="w-full border border-[#A78BFA] bg-[#0D0A16] px-3 py-2 text-sm font-mono-arch tracking-[0.25em] text-[#F4F2FB]"
                  />
                </div>
              )}
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setReauthOpen(false);
                    setReauthPassword('');
                    setReauthTotp('');
                  }}
                  className="px-3 py-2 border border-[#A78BFA]/35 text-[11px] font-mono-arch uppercase cursor-pointer hover:bg-white/10"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={reauthSubmitting}
                  className="px-4 py-2 bg-[#A78BFA] text-[#0D0A16] text-[11px] font-mono-arch uppercase font-bold cursor-pointer hover:opacity-90 disabled:opacity-50"
                >
                  {reauthSubmitting ? 'Signing In...' : 'Sign In & Resume'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
