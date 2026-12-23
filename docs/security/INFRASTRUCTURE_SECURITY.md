# Infrastructure & Network Security — ASK Architectural Studio

## Current Environment Profile
- **Public Frontend Hosting:** GitHub Pages (`.github/workflows/deploy.yml`) — static CDN over HTTPS managed by GitHub; zero server execution surface.
- **Local CMS / 3D Processor:** Windows workstation (`server/cms-server.mjs`), strictly bound to `127.0.0.1:4175` (never `0.0.0.0`). Not publicly exposed.

## Production Hosting Hardening Checklist (`PENDING` if migrating off static hosting)
1. **TLS / HTTPS:** Enforce HTTPS redirect, TLS 1.3 (TLS 1.2 fallback minimum), HSTS (`max-age=31536000; includeSubDomains`), set `ASK_COOKIE_SECURE=1` and `ASK_TRUST_PROXY=1` ONLY behind a trusted reverse proxy.
2. **HTTP Response Headers at CDN / Reverse Proxy:** Mirror `Content-Security-Policy` (including `frame-ancestors 'none'`, which `<meta>` tags cannot enforce), `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `COOP`, `CORP`.
3. **Host Firewall & Access:** Allow only `80/443` publicly; block `4175` externally; SSH key-only access restricted by IP/VPN; automated OS patching.
4. **DDoS / WAF / DNS:** Enable DNSSEC, CDN/WAF rate limiting, and bot protection on `/api/contact` and `/api/privacy/request`.
5. **Secrets Management:** Supply `ASK_SESSION_SECRET` (≥32 random bytes) via host secret manager / environment variables, never via git files. Set `ASK_ALLOWED_HOSTS` and `ASK_ALLOWED_ORIGINS` strictly to production domains.
6. **Container / Worker Isolation (if deploying 3D processor to cloud):** Run as non-root UID, minimal pinned image, read-only rootfs, drop Linux capabilities, seccomp profile, memory/CPU limits, zero egress network inside conversion workers, scan images with Trivy.
7. **Environment Separation:** Separate dev, staging, and production credentials, domains, and storage buckets.

## Status Summary
- Localhost binding & Host/Origin guards: **PASS**
- Build-time CSP & Vite dev/preview headers: **PASS**
- Production reverse-proxy headers (`frame-ancestors`, HSTS), DNSSEC, WAF, TLS Labs verification, containerization: **PENDING** (depends on production host selection)
