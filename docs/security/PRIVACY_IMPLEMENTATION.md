# Privacy Implementation & Engineering Controls

## Implemented Controls
- **Data Minimization:** Contact form collects only business enquiry fields; no SSN/Aadhaar/PAN/payment fields exist. No ad/tracking SDKs are installed.
- **Privacy by Default:** `PrivacyConsentBanner.tsx` keeps optional categories (`externalMedia`, `analytics`) **unchecked / OFF** by default, with equal-prominence **Reject Optional**, **Customize**, and **Accept Optional** buttons (no dark patterns).
- **Consent Versioning & Receipts:** `src/lib/consent.ts` stores `{ version: '1.0', timestamp, preferences }` locally and posts an anonymous receipt to `/api/privacy/consent` when the Node backend is active.
- **Dedicated Transparency Pages:**
  - `/privacy` (`PrivacyPage.tsx`)
  - `/terms` (`TermsPage.tsx`)
  - `/cookies` (`CookiesPage.tsx`) — exact table of cookies, `localStorage`, `sessionStorage`, and IndexedDB keys + button to reopen preferences
  - `/data-request` (`DataRequestPage.tsx`) — access, correction, erasure, consent withdrawal, and grievance intake form wired to `POST /api/privacy/request` (rate-limited, audit-logged)
- **Contact Form Consent:** `ContactPage.tsx` enforces an unchecked required consent checkbox linked to `/privacy` and validates `consentGiven === true` on the backend (`server/security-utils.mjs`).
- **Admin Logout Hygiene:** Logging out clears private CMS drafts, revisions, activity logs, and uploaded-media metadata from memory and `localStorage`.

## Pending Operational Controls
- Automated retention purge job (e.g., cron deleting `enquiries.json` / `privacy-requests.json` entries older than 12–24 months).
- Real email/mailbox delivery + identity verification procedure for fulfilling DSRs.
- Vendor DPA signatures & international transfer assessment (TIAs/SCCs) once final hosting/email providers are selected.
- Optional font self-hosting to remove external Google Fonts requests on initial load.
