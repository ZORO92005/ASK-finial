# Database & Persistence Security — ASK Architectural Studio

## Current Storage Engine
ASK Studio currently uses **flat JSON files** under `server/data/` (no SQL/NoSQL database server exists in this repository, so SQL/NoSQL injection is **NOT APPLICABLE** to the current architecture):

- `auth.json` (sensitive, `0o600` POSIX hint) — Admin accounts, Argon2id/scrypt hashes, MFA secrets.
- `sessions.json` (sensitive, `0o600`) — Revocable server-side sessions & CSRF tokens.
- `.session-secret` (sensitive, `0o600`) — HMAC-SHA256 signing key.
- `cms-db.json` — Draft/published snapshots, up to 25 revisions, activity log (capped at 100).
- `projects-db.json` — Server-synced project archive (replaces browser-only split-brain).
- `media.json` — Uploaded media metadata index.
- `enquiries.json` & `privacy-requests.json` (sensitive, `0o600`) — Personal data from forms.
- `consent-records.json` — Timestamped privacy preference receipts.
- `security-audit.jsonl` (sensitive, `0o600`) — Append-only redacted audit log (rotated at 5 MB).

## Protections Implemented
- **Git exclusion:** `server/data/` and `server/uploads/` added to `.gitignore` and untracked via `git rm --cached`.
- **Atomic writes:** `writeJsonAtomic()` writes to a randomized temp file, calls `fs.fsyncSync()`, and atomically renames over the target file to prevent partial/corrupted JSON on crash.
- **Serialized write locking:** Per-file async queue (`withWriteLock`) prevents lost updates from concurrent requests.
- **Schema validation:** Strict payload validators (`validateCmsDraft`, `validateProjectsPayload`, `validateContactEnquiry`, `validatePrivacyRequest`) block malformed/null overwrites.
- **Role-based filtering:** Public `/api/projects` filters out `hidden` and `Draft` items; `/api/contact` requires `Staff`/`Admin`.

## Limitations & Production Migration Guidance
- **Encryption at rest:** JSON files are plaintext on disk (passwords are hashed; secrets/enquiries are not envelope-encrypted). Rely on OS disk encryption (BitLocker / LUKS) locally, or migrate to managed PostgreSQL with TLS + encryption at rest + Row-Level Security (RLS) if moving to multi-tenant cloud hosting.
- **Backups:** Documented in `BACKUP_DISASTER_RECOVERY.md` (automated cloud backup verification is `PENDING`).
