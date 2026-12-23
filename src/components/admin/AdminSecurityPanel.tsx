import { FormEvent, useCallback, useEffect, useState } from 'react';
import { AlertTriangle, Check, KeyRound, Mail, RefreshCw, Shield, ShieldCheck } from 'lucide-react';
import { safeParseJson, secureFetch, setCsrfToken } from '../../lib/security';

interface SecurityStatus {
  passwordAlgorithm: string;
  mfaEnabled: boolean;
  activeSessions: number;
  clamavEnabled: boolean;
  trustProxy: boolean;
  pendingEnquiries: number;
  pendingPrivacyRequests: number;
  authFailures24h: number;
  lockouts24h: number;
  blockedRequests24h: number;
  alerts: string[];
}

interface AuditEvent {
  id: string;
  timestamp: string;
  event: string;
  actor?: string;
  ip?: string;
  target?: string;
  outcome?: string;
}

interface ActiveSessionInfo {
  id: string;
  current: boolean;
  createdAt: string;
  lastSeenAt: string;
  ip: string;
  userAgent: string;
}

interface EnquiryRecord {
  id: string;
  receivedAt: string;
  fullName: string;
  email: string;
  enquiryType: string;
  projectLocation?: string;
  message: string;
}

export function AdminSecurityPanel() {
  const [status, setStatus] = useState<SecurityStatus | null>(null);
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([]);
  const [sessions, setSessions] = useState<ActiveSessionInfo[]>([]);
  const [enquiries, setEnquiries] = useState<EnquiryRecord[]>([]);
  const [serverOffline, setServerOffline] = useState(false);

  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // MFA setup state
  const [mfaSecret, setMfaSecret] = useState<string | null>(null);
  const [mfaUri, setMfaUri] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState('');
  const [disableMfaPw, setDisableMfaPw] = useState('');

  // Password change state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const loadAll = useCallback(async () => {
    try {
      const [sRes, aRes, sessRes, eRes] = await Promise.all([
        fetch('/api/security/status', { credentials: 'same-origin' }),
        fetch('/api/security/audit?limit=40', { credentials: 'same-origin' }),
        fetch('/api/auth/sessions', { credentials: 'same-origin' }),
        fetch('/api/contact', { credentials: 'same-origin' }),
      ]);
      if (!sRes.ok) {
        setServerOffline(true);
        return;
      }
      setServerOffline(false);
      const sJson = await safeParseJson<SecurityStatus>(sRes);
      const aJson = await safeParseJson<{ events?: AuditEvent[] }>(aRes);
      const sessJson = await safeParseJson<{ sessions?: ActiveSessionInfo[] }>(sessRes);
      const eJson = await safeParseJson<{ enquiries?: EnquiryRecord[] }>(eRes);
      if (sJson) setStatus(sJson);
      if (aJson?.events) setAuditEvents(aJson.events);
      if (sessJson?.sessions) setSessions(sessJson.sessions);
      if (eJson?.enquiries) setEnquiries(eJson.enquiries);
    } catch {
      setServerOffline(true);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleStartMfa = async () => {
    setError(null);
    setNotice(null);
    const res = await secureFetch('/api/auth/mfa/setup', { method: 'POST' });
    const json = await safeParseJson<{ secret?: string; otpauthUri?: string; error?: string }>(res);
    if (!res.ok || !json?.secret) {
      setError(json?.error || 'Could not initialize MFA setup.');
      return;
    }
    setMfaSecret(json.secret);
    setMfaUri(json.otpauthUri || null);
  };

  const handleEnableMfa = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = await secureFetch('/api/auth/mfa/enable', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ totpCode: mfaCode }),
    });
    const json = await safeParseJson<{ error?: string }>(res);
    if (!res.ok) {
      setError(json?.error || 'Failed to enable MFA.');
      return;
    }
    setMfaSecret(null);
    setMfaUri(null);
    setMfaCode('');
    setNotice('TOTP multi-factor authentication enabled.');
    await loadAll();
  };

  const handleDisableMfa = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = await secureFetch('/api/auth/mfa/disable', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: disableMfaPw }),
    });
    const json = await safeParseJson<{ error?: string }>(res);
    if (!res.ok) {
      setError(json?.error || 'Failed to disable MFA.');
      return;
    }
    setDisableMfaPw('');
    setNotice('TOTP MFA disabled.');
    await loadAll();
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (newPassword !== confirmPassword) {
      setError('New passwords do not match.');
      return;
    }
    const res = await secureFetch('/api/auth/password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    const json = await safeParseJson<{ error?: string; csrfToken?: string }>(res);
    if (!res.ok) {
      setError(json?.error || 'Failed to change password.');
      return;
    }
    if (json?.csrfToken) setCsrfToken(json.csrfToken);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setNotice('Password updated and all other active sessions revoked.');
    await loadAll();
  };

  const handleRevokeOthers = async () => {
    setError(null);
    const res = await secureFetch('/api/auth/sessions/revoke-others', { method: 'POST' });
    if (!res.ok) {
      setError('Could not revoke other sessions.');
      return;
    }
    setNotice('All other active sessions have been revoked.');
    await loadAll();
  };

  if (serverOffline) {
    return (
      <div className="border border-amber-500/40 bg-amber-500/10 p-6 font-mono-arch text-xs space-y-2">
        <div className="flex items-center gap-2 font-bold uppercase text-amber-700">
          <AlertTriangle className="w-4 h-4" />
          <span>Security Center Requires Node CMS Server</span>
        </div>
        <p className="text-[#242421]/80">
          You are viewing ASK Studio in static browser mode. Server-side MFA, password hashing (Argon2id/scrypt),
          session revocation, security audit logging, and stored enquiries are active when connected to the Node CMS server.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 font-mono-arch text-xs uppercase text-[#A78BFA]">
          <Shield className="w-4 h-4" />
          <span>Security Center, MFA, Sessions &amp; Audit Logs</span>
        </div>
        <button
          type="button"
          onClick={() => void loadAll()}
          className="flex items-center gap-1.5 px-3 py-1.5 border border-[#242421]/25 font-mono-arch text-[10px] uppercase cursor-pointer"
        >
          <RefreshCw className="w-3 h-3" />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div role="alert" className="p-3 border border-red-500/40 bg-red-500/10 text-red-700 font-mono-arch text-xs">
          {error}
        </div>
      )}
      {notice && (
        <div className="p-3 bg-[#A78BFA] text-[#0D0A16] font-mono-arch text-xs flex items-center gap-2">
          <Check className="w-4 h-4" />
          <span>{notice}</span>
        </div>
      )}

      {/* Alerts */}
      {status && status.alerts.length > 0 && (
        <div className="border border-amber-500/45 bg-amber-500/10 p-4 space-y-1.5">
          <div className="font-mono-arch text-[10px] uppercase text-amber-800 font-bold">
            Active Security Recommendations / Alerts
          </div>
          {status.alerts.map((a, i) => (
            <div key={i} className="text-xs text-[#242421]">• {a}</div>
          ))}
        </div>
      )}

      {/* Posture KPIs */}
      {status && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="border border-[#242421]/20 p-4">
            <div className="font-mono-arch text-[10px] uppercase text-[#77746E]">Password Hash</div>
            <div className="font-display text-2xl uppercase">{status.passwordAlgorithm}</div>
          </div>
          <div className="border border-[#242421]/20 p-4">
            <div className="font-mono-arch text-[10px] uppercase text-[#77746E]">Auth Failures (24h)</div>
            <div className="font-display text-2xl">{status.authFailures24h}</div>
          </div>
          <div className="border border-[#242421]/20 p-4">
            <div className="font-mono-arch text-[10px] uppercase text-[#77746E]">Blocked Requests (24h)</div>
            <div className="font-display text-2xl">{status.blockedRequests24h}</div>
          </div>
          <div className="border border-[#242421]/20 p-4">
            <div className="font-mono-arch text-[10px] uppercase text-[#77746E]">ClamAV / DSR Open</div>
            <div className="font-display text-2xl">
              {status.clamavEnabled ? 'ON' : 'OFF'} / {status.pendingPrivacyRequests}
            </div>
          </div>
        </div>
      )}

      {/* MFA + Password Change */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="border border-[#242421]/20 p-5 space-y-4">
          <div className="flex items-center gap-2 font-mono-arch text-xs uppercase text-[#A78BFA]">
            <ShieldCheck className="w-4 h-4" />
            <span>TOTP Multi-Factor Authentication</span>
          </div>

          {status?.mfaEnabled ? (
            <form onSubmit={handleDisableMfa} className="space-y-3">
              <p className="text-xs text-emerald-700 font-medium">
                TOTP MFA is enabled on this administrator account.
              </p>
              <input
                type="password"
                required
                value={disableMfaPw}
                onChange={(e) => setDisableMfaPw(e.target.value)}
                placeholder="Confirm password to disable MFA"
                className="w-full border border-[#242421]/25 bg-transparent px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="px-4 py-2 border border-red-500/40 text-red-700 font-mono-arch text-[10px] uppercase cursor-pointer"
              >
                Disable MFA
              </button>
            </form>
          ) : mfaSecret ? (
            <form onSubmit={handleEnableMfa} className="space-y-3">
              <p className="text-xs text-[#77746E]">
                Add this Base32 key to your authenticator app (Google Authenticator, 1Password, Authy, Bitwarden):
              </p>
              <div className="p-2.5 bg-[#141413] text-[#A78BFA] font-mono-arch text-xs break-all select-all">
                {mfaSecret}
              </div>
              {mfaUri && (
                <div className="text-[10px] font-mono-arch text-[#77746E] break-all">
                  URI: {mfaUri}
                </div>
              )}
              <input
                type="text"
                inputMode="numeric"
                required
                maxLength={6}
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="Enter 6-digit code"
                className="w-full border border-[#242421]/25 bg-transparent px-3 py-2 text-sm font-mono-arch tracking-[0.2em]"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-[#242421] text-[#F4F2ED] font-mono-arch text-[10px] uppercase cursor-pointer"
              >
                Verify &amp; Enable MFA
              </button>
            </form>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-[#77746E]">
                Protect your administrator login with a 6-digit RFC 6238 authenticator code.
              </p>
              <button
                type="button"
                onClick={handleStartMfa}
                className="px-4 py-2 bg-[#242421] text-[#F4F2ED] font-mono-arch text-[10px] uppercase cursor-pointer"
              >
                Set Up TOTP MFA
              </button>
            </div>
          )}
        </div>

        <form onSubmit={handleChangePassword} className="border border-[#242421]/20 p-5 space-y-3">
          <div className="flex items-center gap-2 font-mono-arch text-xs uppercase text-[#A78BFA]">
            <KeyRound className="w-4 h-4" />
            <span>Change Password &amp; Rotate Sessions</span>
          </div>
          <input
            type="password"
            required
            autoComplete="current-password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            placeholder="Current password"
            className="w-full border border-[#242421]/25 bg-transparent px-3 py-2 text-xs"
          />
          <input
            type="password"
            required
            minLength={12}
            autoComplete="new-password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New password (min 12 chars)"
            className="w-full border border-[#242421]/25 bg-transparent px-3 py-2 text-xs"
          />
          <input
            type="password"
            required
            minLength={12}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="Confirm new password"
            className="w-full border border-[#242421]/25 bg-transparent px-3 py-2 text-xs"
          />
          <button
            type="submit"
            className="px-4 py-2 bg-[#242421] text-[#F4F2ED] font-mono-arch text-[10px] uppercase cursor-pointer"
          >
            Update Password
          </button>
        </form>
      </div>

      {/* Active Sessions */}
      <div className="border border-[#242421]/20 p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono-arch text-xs uppercase text-[#A78BFA]">
            Active Server Sessions ({sessions.length})
          </span>
          <button
            type="button"
            onClick={handleRevokeOthers}
            className="px-3 py-1 border border-[#242421]/25 font-mono-arch text-[10px] uppercase cursor-pointer"
          >
            Revoke All Other Sessions
          </button>
        </div>
        <div className="space-y-2 text-xs">
          {sessions.map((s) => (
            <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-[#242421]/10 pb-2">
              <div>
                <span className="font-mono-arch text-[10px] mr-2">
                  {s.id} {s.current ? '(This session)' : ''}
                </span>
                <span className="text-[#77746E]">{s.ip} · {s.userAgent.slice(0, 60)}</span>
              </div>
              <span className="font-mono-arch text-[10px] text-[#77746E]">
                Active: {new Date(s.lastSeenAt).toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Security Audit Log */}
      <div className="border border-[#242421]/20 p-5 space-y-3">
        <div className="font-mono-arch text-xs uppercase text-[#A78BFA]">
          Recent Security Audit Log ({auditEvents.length})
        </div>
        <div className="max-h-64 overflow-y-auto space-y-1.5 text-[11px] font-mono-arch">
          {auditEvents.map((ev) => (
            <div key={ev.id} className="flex flex-wrap justify-between gap-2 border-b border-[#242421]/10 pb-1">
              <span>
                <strong className="text-[#A78BFA] mr-2">{ev.event}</strong>
                <span>{ev.actor || ev.ip || ''}</span>
                {ev.target ? <span className="text-[#77746E]"> · {ev.target}</span> : null}
              </span>
              <span className="text-[#77746E]">{new Date(ev.timestamp).toLocaleString()}</span>
            </div>
          ))}
          {auditEvents.length === 0 && <div className="text-[#77746E]">No security events logged yet.</div>}
        </div>
      </div>

      {/* Contact Enquiries */}
      <div className="border border-[#242421]/20 p-5 space-y-3">
        <div className="flex items-center gap-2 font-mono-arch text-xs uppercase text-[#A78BFA]">
          <Mail className="w-4 h-4" />
          <span>Stored Contact Enquiries ({enquiries.length})</span>
        </div>
        <div className="max-h-64 overflow-y-auto space-y-2.5 text-xs">
          {enquiries.map((enq) => (
            <div key={enq.id} className="border border-[#242421]/12 p-3 space-y-1">
              <div className="flex flex-wrap justify-between gap-2 font-mono-arch text-[10px]">
                <span className="text-[#A78BFA]">{enq.id} · {enq.enquiryType}</span>
                <span className="text-[#77746E]">{new Date(enq.receivedAt).toLocaleString()}</span>
              </div>
              <div className="font-medium">{enq.fullName} ({enq.email})</div>
              <div className="text-[#77746E]">{enq.message}</div>
            </div>
          ))}
          {enquiries.length === 0 && <div className="text-[#77746E]">No enquiries submitted yet.</div>}
        </div>
      </div>
    </div>
  );
}
