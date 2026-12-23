# API Security Reference (`server/cms-server.mjs`)

All endpoints enforce `Host` allowlisting, global IP rate limiting (`240 req/min`), safe URL/JSON parsing (`400` on malformed input), security headers (`nosniff`, `DENY`, `CSP`, `CORP`, `COOP`, `Referrer-Policy`, `Permissions-Policy`), and `Origin` checks on mutating methods.

| Method | Path | Auth / Role | CSRF | Rate Limit | Validation / Notes |
|---|---|---|---|---|---|
| GET | `/uploads/*` | Public (static media) | No | Global | `resolveSafeChildPath` + `realpathSync`, Range `416`, sandboxed CSP on `.svg`/`.pdf` |
| GET | `/api/auth/session` | Public | No | Global | Returns auth status, `needsSetup`, `csrfToken`, user summary |
| POST | `/api/auth/setup` | Public (only if 0 admins) | No | 20/15m IP | Email + strong password policy (`min 12`), atomic write |
| POST | `/api/auth/login` | Public | No | 5/15m IP+email, 20/15m IP | Argon2id/scrypt verify, auto-rehash, optional TOTP MFA, session rotation |
| POST | `/api/auth/logout` | Any | Optional | Global | Server-side session revocation + cookie clearing |
| POST | `/api/auth/password` | Authenticated | **Yes** | Global | Verifies current password, enforces strength, revokes all other sessions |
| GET | `/api/auth/sessions` | Authenticated | No | Global | Lists user's active sessions (truncated IDs, no raw tokens) |
| POST | `/api/auth/sessions/revoke-others` | Authenticated | **Yes** | Global | Revokes all sessions except current |
| POST | `/api/auth/mfa/setup` / `enable` / `disable` | Authenticated | **Yes** | Global | RFC 6238 TOTP secret, step replay block, password confirm on disable |
| GET | `/api/security/status` / `audit` | Admin | No | Global | Posture metrics, alerts, redacted audit JSONL (max 250 lines) |
| POST | `/api/contact` | Public | No | 5/15m IP | Schema/length validation, requires explicit privacy consent |
| GET | `/api/contact` | Staff / Admin | No | Global | Lists up to 100 stored enquiries |
| POST | `/api/privacy/request` | Public | No | 5/15m IP | Validated DSR intake (access/correction/deletion/grievance/withdrawal) |
| POST | `/api/privacy/consent` | Public | No | Global | Stores timestamped consent receipt |
| GET | `/api/projects` | Public / Staff | No | Global | Public sees `visible` + `Published` only; staff sees all |
| PUT | `/api/projects` | Staff / Admin | **Yes** | Global | Schema & GPS lat/lng bounds check (`max 500` projects) |
| GET | `/api/cms/public` | Public | No | Global | Published snapshot only |
| GET | `/api/cms/admin` | Staff / Admin | No | Global | Draft, published, revisions, activity, media, storage stats |
| PUT | `/api/cms/draft` | Staff / Admin | **Yes** | Global | Schema validation (`validateCmsDraft`), atomic locked write |
| POST | `/api/cms/publish` | Admin | **Yes** | Global | Records revision (max 25) + audit event |
| POST | `/api/cms/revert` | Admin | **Yes** | Global | Restores verified revision + audit event |
| GET | `/api/media` | Staff / Admin | No | Global | Lists assets + cross-reference `inUse` |
| PUT | `/api/media/upload` | Staff / Admin | **Yes** | 30/15m IP | Allowlist + magic bytes + SVG XSS block + quota + optional ClamAV |
| PATCH | `/api/media/:id` | Staff / Admin | **Yes** | Global | Validates non-empty name & folder regex |
| DELETE | `/api/media/:id` | Admin | **Yes** | Global | Usage check unless `force=true`, safe `basename` + `realpath` deletion |
| GET/POST | `/api/local-3d/*` | Admin | **Yes** (POST) | Global | Local-only 3D inspection, processing, cancel, publish, allowlisted preview |

### Important Note on Local-Only Endpoints
`/api/local-3d/inspect`, `/api/local-3d/jobs`, and `/api/local-3d/import-assets` accept local filesystem paths by design for the studio administrator's workstation. **Never expose port `4175` directly to the public internet.** For hosted multi-user production deployments, replace local path inspection with authenticated presigned object storage uploads and isolated worker containers.
