# Incident Response Plan — ASK Architectural Studio

## 1. Roles & Contacts (`PENDING` — fill before launch)
- **Incident Lead / Studio Owner:** _[Name, Phone, Email]_
- **Technical Responder / Developer:** _[Name, Phone, Email]_
- **Legal / Privacy Counsel:** _[Firm / Contact]_
- **Hosting / Cloud Provider Support:** GitHub Support / _[Future Host]_

## 2. Severity Classification
- **SEV-1 (Critical):** Compromised admin account, leaked `.session-secret`/credentials, active malware upload, unauthorized access to client drawings/enquiries.
- **SEV-2 (High):** Repeated brute-force/lockouts, confirmed XSS/path traversal exploit, service downtime from DoS.
- **SEV-3 (Medium):** Suspicious blocked CSRF/origin/upload spike, vulnerable dependency discovered with public exploit.
- **SEV-4 (Low):** Isolated policy violation or scanner noise.

## 3. Response Lifecycle
1. **Detection:** Monitor `Admin CMS → Security & Audit` alerts, `server/data/security-audit.jsonl`, GitHub Dependabot/Gitleaks/Semgrep alerts.
2. **Classification:** Assign SEV-1..4 and start an incident timeline log (never edit or delete raw audit logs).
3. **Containment:**
   - Rotate `ASK_SESSION_SECRET` (or delete `.session-secret` and restart server) to immediately invalidate all sessions.
   - Change admin password & enable TOTP MFA; revoke active sessions.
   - Stop `cms-server.mjs` or block abusive IPs at firewall/WAF; preserve evidence copies of `security-audit.jsonl` and suspicious uploaded files in a quarantined offline location.
4. **Investigation:** Review `security-audit.jsonl`, `activityLog`, git history, server access logs, and uploaded file hashes.
5. **Eradication:** Patch root cause, remove malicious files/accounts, rotate all potentially exposed tokens, scrub leaked secrets from git history (`git filter-repo` + force-push with team coordination).
6. **Recovery:** Restore from verified clean backup (`BACKUP_DISASTER_RECOVERY.md`), run `npm run test:security` + `npm run build`, re-enable service gradually.
7. **Legal / Regulatory Notification Assessment:**
   - **India CERT-In Directions 2022:** Assess mandatory **6-hour** reporting window if applicable.
   - **India DPDP Act 2023 & Rules 2025:** Assess Data Protection Board & affected Data Principal notification per commenced rules.
   - **EU/UK GDPR:** Assess **72-hour** supervisory authority notification if EEA/UK personal data is breached.
   - **US / Other:** Consult counsel for state/national breach notification timelines.
8. **User Notification:** Issue clear, accurate notice stating what happened, affected data, remediation taken, and recommended user actions.
9. **Post-Incident Review:** Document root cause, timeline, lessons learned, and add a regression test to `tests/security/`.

## 4. Immediate Action for Currently Discovered Secret Exposure (ASK-SEC-001)
1. Rotate the admin password in `server/data/auth.json` (or delete `auth.json` to trigger clean Argon2id setup).
2. Delete `server/data/.session-secret` and restart `cms-server.mjs` (generates a fresh key).
3. Confirm `server/data/` is ignored in `.gitignore` and push the untrack commit.
4. With repository owner approval, scrub `server/data/` from git history using `git filter-repo` and verify via Gitleaks.
