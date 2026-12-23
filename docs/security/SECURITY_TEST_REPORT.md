# Security Test Report — ASK Architectural Studio

**Executed:** 2026-12-23  
**Environment:** Windows PowerShell 5.1 · Node `v26.15.1` · npm `12.2.3` · Python `3.15.3`  
**Target:** Local isolated ephemeral test server (`127.0.0.1`, temp dirs) — never ran destructive tests against production or live `server/data/`.

## 1. Automated Test Results

| Suite / Command | Result | Evidence |
|---|---|---|
| `npm run test:security` — Node (`tests/security/security.test.mjs`) | **PASS** (7 / 7, `0` fail, `3566.8 ms`) | Argon2id + legacy scrypt verify, password strength policy, TOTP generation/replay blocking, upload allowlist/magic-byte/SVG XSS/GLB/glTF URI validation, path/sibling-prefix containment, Host/Origin/Cookie/Range/Rate-Limit/Redaction/Contact/DSR unit tests, and 13-step live CMS HTTP integration test. |
| `npm run test:security` — Python (`tests/security/test_zip_helper.py`) | **PASS** (3 / 3, `0.674 s`) | Metadata JSON & invalid GLB & symlink filtering; ZIP Slip & symlink extraction blocking; `extract-assets` safe web extension allowlist. |
| `npm run build` (`tsc -b && vite build`) | **PASS** (`exit 0`, `13.55 s`) | `1677` modules transformed; `dist/index.html` contains injected production `Content-Security-Policy` `<meta>` tag (no `'unsafe-inline'` in `script-src`). |
| `npm audit --audit-level=low` | **PASS** (`0` vulnerabilities) | Baseline npm audit clean; Dependabot + CI gate added. |
| `npm run sbom` (`scripts/generate-sbom.mjs`) | **PASS** | Generated `docs/security/sbom.cdx.json` (CycloneDX 1.5, **235** components). |
| `node --check` & `python -m py_compile` | **PASS** (`exit 0`) | All backend JS/MJS and Python scripts compiled cleanly. |

## 2. External Tools & Manual Tests NOT Executed Locally

| Category / Tool | Status | Reason |
|---|---|---|
| Gitleaks secret scan | **PENDING** | Not installed on local machine; wired into `.github/workflows/ci.yml`. |
| Semgrep SAST | **PENDING** | Not installed on local machine; wired into `.github/workflows/ci.yml`. |
| Trivy / OWASP Dependency-Check / Snyk | **PENDING** | Not installed locally (`npm audit` clean). |
| ClamAV malware scan | **PENDING** | `clamscan` not installed locally (`ASK_ENABLE_CLAMAV=1` fail-closed hook implemented). |
| Burp Suite / OWASP ZAP / Nuclei / Nmap | **PENDING** | No live hosted staging environment available yet. |
| SSL Labs / SecurityHeaders.com | **PENDING** | Requires live HTTPS production domain. |
| Blender CLI end-to-end conversion test | **PENDING** | Blender is not installed on this workstation. |
| SQL / NoSQL injection testing | **NOT APPLICABLE** | Flat JSON file storage; no SQL/NoSQL database engine exists. |
| Browser E2E visual QA (desktop/mobile/dark mode) | **PENDING** | Manual browser walkthrough recommended against `npm run preview` before push/deploy. |

## 3. Summary Counts (Baseline → Post-Hardening)
- **Total vulnerabilities/gaps catalogued:** 17 (`ASK-SEC-001` through `ASK-SEC-017`)
- **Critical fixed / mitigated:** 1 partial (`ASK-SEC-001`: untracked & ignored going forward; **rotation + history purge PENDING owner approval**)
- **High fixed (verified):** 5 / 5 (`ASK-SEC-002` – `ASK-SEC-006`)
- **Medium fixed (verified):** 8 / 8 (`ASK-SEC-007` – `ASK-SEC-014`)
- **Low fixed (verified):** 1 / 3 (`ASK-SEC-015` PASS; `ASK-SEC-016` PARTIAL pending domain; `ASK-SEC-017` PENDING owner cleanup approval)
