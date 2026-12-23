# Authentication & Authorization — ASK Architectural Studio

## Password Security
- **Algorithm:** Native **Argon2id** (`crypto.argon2Sync`, 64 MiB memory, 3 passes, parallelism 1, 32-byte tag, 16-byte random salt) on Node 26+; automatic strong **scrypt** fallback (`N=32768, r=8, p=1, keylen=64`) on older Node 20/22 environments.
- **Transparent migration:** Legacy scrypt hashes remain readable and automatically upgrade to Argon2id/strong scrypt on successful login.
- **Policy (setup & password change):** Minimum 12 chars, max 128 chars, common-password denylist, repeated-char rejection, and ≥3 of 4 character classes (or 16+ char multi-word passphrase).

## Session Management
- **Cookies:** `ask_cms_session` (`HttpOnly`, `SameSite=Lax`, `Secure` when HTTPS or `ASK_COOKIE_SECURE=1`), signed with HMAC-SHA256 key (`ASK_SESSION_SECRET` env var or generated `server/data/.session-secret`).
- **Server-side revocation:** All sessions stored in `server/data/sessions.json` — logout, password change, and "Revoke Other Sessions" immediately invalidate tokens server-side.
- **Timeouts:** 30-minute idle timeout, 8-hour absolute TTL, max 10 concurrent sessions per user.
- **Rotation:** Previous session revoked and new ID + CSRF token issued upon login and password change (session fixation protection).
- **CSRF:** Double-submit / synchronizer `ask_cms_csrf` + `X-CSRF-Token` header verified via `crypto.timingSafeEqual` on all authenticated mutating routes.

## Multi-Factor Authentication (MFA)
- Optional **RFC 6238 TOTP** (`6` digits, `30s` step, `±1` window, timing-safe comparison, `lastStep` anti-replay tracking). Managed from **Admin CMS → Security & Audit**.
- **WebAuthn / Passkeys & Email Verification / Password Reset:** `PENDING` (requires HTTPS domain + transactional email provider — not yet configured).

## Role-Based Access Control (RBAC)
Mapped cleanly to existing ASK Studio roles:
- `Super Administrator` / `Administrator` (`super_admin`) — Full CMS publish/revert, security center, audit logs, local 3D processing, media delete, project CRUD.
- `Staff` — Read/write CMS drafts, projects, media uploads/rename, read enquiries (cannot publish/revert, delete media, view audit logs, or invoke local 3D processor).
- `Architect` — Reserved CMS scope; least-privilege enforced server-side.
- `Guest Visitor` — Public routes, published CMS/projects, `/api/contact`, `/api/privacy/*` only.

## Static Hosting Fallback Notice
When deployed purely to GitHub Pages (no Node CMS backend), `/admin` runs in **Static Demo Mode** with salted PBKDF2 (100k iterations) in browser storage. A clear warning banner discloses that browser-only auth is **NOT** real server security.
