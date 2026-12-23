# Security Maintenance Guide — ASK Architectural Studio

## Routine Cadence

| Frequency | Task | Command / Action |
|---|---|---|
| Every PR / Push | Automated build, SAST (Semgrep), secret scan (Gitleaks), security tests, SBOM, `npm audit` | GitHub Actions `.github/workflows/ci.yml` |
| Weekly | Review Dependabot PRs; check compatibility before merging | `.github/dependabot.yml` |
| Monthly | Audit `Admin CMS → Security & Audit` alerts, failed logins, pending DSRs/enquiries; verify off-site backups | Manual review + `npm audit --audit-level=low` |
| Quarterly | Rotate admin passwords if shared/changed, confirm TOTP MFA enabled, test backup restoration, refresh `sbom.cdx.json` | `npm run sbom` + restore drill |
| Annually | Reassess international legal applicability (DPDP commencement notifications, vendor DPAs), review `SECURITY_LIMITATIONS.md`, consider independent penetration test if handling customer accounts/payments | External review |

## Local Verification Commands
```powershell
npm run test:security       # Runs Node unit/integration + Python ZIP security tests
npm run sbom                # Regenerates docs/security/sbom.cdx.json (CycloneDX 1.5)
npm audit --audit-level=low # Checks npm dependencies for known CVEs
npm run build               # TypeScript strict build + Vite production bundle with CSP
```

## Optional Local Security Scanners (Recommended to Install)
- **Gitleaks** (`gitleaks detect --source . -v`) — secret scanning before push
- **Semgrep** (`semgrep --config p/security-audit .`) — static analysis
- **Trivy** (`trivy fs .`) — vulnerability & misconfig scanning
- **ClamAV** (`ASK_ENABLE_CLAMAV=1`) — fail-closed malware scanning on uploaded files

## Adding New Features Safely
- Never interpolate untrusted data into HTML (`dangerouslySetInnerHTML`, Leaflet strings, `innerHTML`).
- Never skip server-side authentication, RBAC, CSRF, or schema validation on new `/api/*` routes.
- Never commit `.env`, `server/data/`, `server/uploads/`, or credentials.
- Re-run `npm run test:security` and add regression tests for every new endpoint or parser.
