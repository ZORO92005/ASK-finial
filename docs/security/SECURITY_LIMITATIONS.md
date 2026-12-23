# Security Limitations & Remaining Open Items

ASK Studio is significantly hardened against common web, API, authentication, XSS, CSRF, upload, and archive attacks — **it is NOT 100% hack-proof**, and **no formal certification (ISO 27001, SOC 2, PCI DSS) or legal compliance sign-off is claimed.**

## Evidence-Based Status of Remaining Limitations

| Item | Status | Reason / Required Action |
|---|---|---|
| Git history purge & secret rotation (`ASK-SEC-001`) | **PENDING** | Previously committed `server/data/.session-secret` & `auth.json` are untracked going forward, but still exist in git history until owner rotates secrets and runs `git filter-repo` (destructive history rewrite requires explicit owner approval). |
| Public hosted backend + DB encryption at rest | **PENDING** | GitHub Pages hosts static files only; `/api/*` and `/uploads/*` run locally on `127.0.0.1:4175`. Full production CMS requires a hosted backend, TLS reverse proxy, WAF, secret manager, and managed encrypted DB. |
| Email verification, password reset & WebAuthn/passkeys | **PENDING** | Require an official domain, HTTPS origin, and transactional email provider (not configured). |
| Malware scanning (`ClamAV`) | **PENDING** | Fail-closed `ASK_ENABLE_CLAMAV=1` hook is implemented, but `clamscan` is not installed on this workstation. |
| OS-level sandboxing for 3D workers (Docker/seccomp) | **PENDING** | Local workstation runs Python/Blender directly as the local user (mitigated by `--factory-startup`, `use_scripts=False`, timeouts, concurrency caps). Containerize before processing untrusted external user uploads. |
| External security scanners (`Gitleaks`, `Semgrep`, `Trivy`, `OWASP ZAP`, `Burp Suite`, `SSL Labs`) | **PENDING** | Not installed locally; Gitleaks & Semgrep are wired into `.github/workflows/ci.yml` to run on GitHub Actions. Dynamic DAST/pentest against a live hosted staging URL has not been performed. |
| Automated encrypted backups & restore drill | **PENDING** | Plan documented in `BACKUP_DISASTER_RECOVERY.md`; no cloud backup automation configured. |
| `frame-ancestors` & HSTS on GitHub Pages | **PENDING** | GitHub Pages does not let repositories set custom HTTP response headers (CSP `<meta>` tags cannot enforce `frame-ancestors` or HSTS). Move behind Cloudflare/Netlify/reverse proxy for full HTTP header enforcement. |
| Static-mode `/admin` demo auth | **NOT APPLICABLE** (to real security) | Client-side PBKDF2 fallback cannot defend against DevTools on a static host; clearly labeled as demo-only. |
| Formal legal counsel review & official contact details | **PENDING** | Placeholder email/phone/address, Grievance Officer details, official domain for `sitemap.xml`/`robots.txt`, DPAs, and DPDP Rules 2025 commencement dates require owner & lawyer review. |
| Payments (`PCI DSS 4.0.1`) | **NOT APPLICABLE** | No online payments exist. |
| AI/LLM prompt-injection controls | **NOT APPLICABLE** | No AI/LLM integration exists in this codebase. |
| Legacy `MARK3` references & 14 orphaned files / 13 unused assets | **PENDING** | Preserved pending explicit cleanup approval so existing repository structure remains intact. |
| Production JS bundle chunk size warning (`index` ~560 KB, `BlueprintsPage` ~517 KB, `GLTFLoader` ~646 KB) | **PARTIAL** | Works cleanly; further route lazy-loading can shrink initial payload below 500 KB. |
