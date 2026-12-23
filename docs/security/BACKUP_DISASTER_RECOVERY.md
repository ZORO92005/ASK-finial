# Backup & Disaster Recovery Plan — ASK Architectural Studio

## Recoverable Checkpoint Created During Hardening
- Git backup branch: `backup/pre-security-hardening` → commit `7dc6c58` (local, non-destructive).
- To roll back code changes (preserving untracked `server/data/`):
  ```powershell
  git checkout backup/pre-security-hardening -- src server vite.config.ts index.html package.json .github .gitignore
  ```

## Data Assets Requiring Backups (When Using Local Node CMS)
| Path | Sensitivity | Suggested Frequency | Notes |
|---|---|---|---|
| `server/data/cms-db.json` | Medium | Daily + before publish | Draft/published CMS + revisions |
| `server/data/projects-db.json` | Medium | Daily | Portfolio projects, GPS, model/blueprint refs |
| `server/data/media.json` + `server/uploads/` | High (client drawings) | Daily incremental | Never commit to git; store encrypted off-site |
| `server/data/enquiries.json`, `privacy-requests.json`, `consent-records.json` | High (personal data) | Daily encrypted | Follow retention policy |
| `server/data/security-audit.jsonl*` | High | Daily append | Retain ≥180 days if CERT-In applies |
| `server/data/auth.json`, `.session-secret` | Critical | On change only (encrypted vault) | Store separate from DB dumps |

## Recovery Procedure & Objectives
- **GitHub Pages Static Frontend:** Instant rollback by re-running `deploy.yml` on a previous commit tag (`RTO < 10 min`, `RPO = last push`).
- **Local CMS Server:** Restore encrypted archive of `server/data/` + `server/uploads/`, verify JSON validity (`node -e "JSON.parse(...)"`), rotate `.session-secret` if integrity is uncertain, run `npm run test:security`, start `npm run cms`.
- **Automated Backups & Tested Restore Drill:** **`PENDING`** — no automated backup cron or off-site encrypted cloud bucket is configured yet. Test restoration quarterly on an isolated directory.
