# International Legal & Privacy Compliance Assessment — ASK Architectural Studio

> **Mandatory Legal Disclaimer:** This document maps technical obligations to recognized legal frameworks as an engineering readiness aid. **It is not legal advice and does not certify compliance.** All items marked `PENDING` or requiring entity/jurisdiction confirmation must be reviewed by qualified legal counsel.

## Context & Actual Data Flows
- **Primary Studio Location:** Dhar, Madhya Pradesh & Bilaspur, Chhattisgarh, **India**.
- **Payments:** None processed online (PCI DSS 4.0.1 is **NOT APPLICABLE** unless payments are added later).
- **Analytics / Ads:** None embedded.
- **External Requests:** GitHub Pages (hosting), Google Fonts, CartoDB/OpenStreetMap tiles (`/locations`), outbound Google Maps links.
- **Personal Data Processed:** Contact enquiries, privacy/DSR requests, consent receipts, admin auth/session metadata (local CMS server).

## Jurisdiction Applicability Matrix

| Jurisdiction | Law / Regulation | Applicability | Key Obligations | Technical Controls / Policies | Status | Owner / Open Legal Questions |
|---|---|---|---|---|---|---|
| **India** | **DPDP Act 2023 & DPDP Rules 2025** | **Applicable** (if serving residents in India) | Notice, free/specific/informed consent, purpose limitation, reasonable security safeguards, breach notification (CERT-In / DPB per phased commencement), DSRs, Grievance Officer | `/privacy`, `/data-request`, `/contact` explicit consent checkbox, Argon2id/scrypt, MFA, redacted audit logs, retention note | **PARTIAL / PENDING** | Verify phased commencement dates of DPDP Rules 2025; appoint Grievance Officer & publish real contact email/address. |
| **India** | **IT Act 2000 & IT Rules** | **Applicable** | Reasonable security practices, intermediary/grievance handling where relevant | Security controls, `TermsPage`, `PrivacyPage` | **PARTIAL** | Counsel confirmation of applicable rule set. |
| **India** | **CERT-In Directions 2022** | **Potentially Applicable** (server/entity scope) | 6-hour incident reporting for covered entities, 180-day log retention in India, NTP sync | `INCIDENT_RESPONSE_PLAN.md`, JSONL audit logging | **PENDING** | Confirm whether ASK Studio meets covered-entity threshold; enforce 180-day log archival & NTP on hosted server. |
| **India** | **Consumer Protection Act 2019 / E-Commerce Rules 2020** | **Low / Conditional** (no online checkout currently) | Clear service disclosures, no misleading claims | Representative visual disclaimers on portfolio & Terms | **NOT APPLICABLE** (no e-commerce sales) / Reassess if online sales launch | Legal review of commercial contracts. |
| **India** | **Copyright Act 1957 & Trade Marks Act 1999** | **Applicable** | Protect studio IP; avoid unauthorized third-party media | `TermsPage` IP notice; verify licensing of all renders/fonts/assets | **PARTIAL** | Confirm ownership/license rights of all `public/assets/*` images/videos. |
| **EU / EEA** | **GDPR & ePrivacy** | **Conditional** (if targeting or serving EEA visitors) | Lawful basis, Art. 13 notice, prior consent for non-essential storage, DSRs (Art. 15–22), cross-border transfer safeguards (SCCs/adequacy), 72h breach notice | Non-dark-pattern `PrivacyConsentBanner`, `/privacy`, `/cookies`, `/data-request`, Google Fonts/CartoDB disclosure | **PARTIAL / PENDING** | Confirm if EU clients are targeted; assess self-hosting fonts to avoid Google Fonts IP transfer; sign DPAs with hosting/email vendors. |
| **EU** | **NIS2 / DSA / Cyber Resilience Act** | **Likely NOT APPLICABLE** (small non-critical portfolio, no user-generated public platform, no product-with-digital-elements sold) | Monitor if scope expands | Documented baseline | **NOT APPLICABLE** | Reassess if launching SaaS/platform features. |
| **United Kingdom** | **UK GDPR, DPA 2018, PECR** | **Conditional** (if UK visitors targeted) | Same core principles as GDPR + PECR storage consent | Same controls as EU/EEA above | **PARTIAL / PENDING** | Counsel review if actively marketing to UK. |
| **United States** | **FTC Act, CCPA/CPRA, State Privacy Laws, CAN-SPAM, COPPA** | **Conditional / Low** (not targeting US consumers or children <13) | Non-deceptive disclosures, opt-out of sale/sharing (none occurs), no marketing spam without opt-out, no child data collection | No data selling/ads; clear disclosures; no children's features | **PARTIAL / NOT APPLICABLE** | Verify CCPA thresholds (not met by small local studio); COPPA N/A unless collecting child data. |
| **Canada / Brazil / China / Japan / Singapore / Australia / NZ / South Korea / UAE / SA / South Africa / Nigeria** | PIPEDA, LGPD, PIPL, APPI, PDPA, Privacy Act, NZ Privacy Act, PIPA, UAE PDPL, KSA PDPL, POPIA, NDPA | **Conditional** (only if actively collecting personal data of residents in those countries) | Privacy notice, consent/lawful basis, cross-border safeguards, breach reporting | Global baseline privacy notice & DSR intake form (`/data-request`) | **PENDING** | Reassess prior to marketing in any specific international market; engage local counsel where targeted. |
| **Payment Card Industry** | **PCI DSS 4.0.1** | **NOT APPLICABLE** | No card payments processed or stored | None | **NOT APPLICABLE** | Use hosted compliant gateway (e.g., Razorpay/Stripe) if payments are added later. |

## Required Manual Actions Before Public Commercial Launch
1. Replace all placeholder contact details (`enquiry@askarchitecturalstudio.example`, `+91 00000 00000`, office address) with verified legal details.
2. Designate and publish a named **Grievance Officer / Privacy Contact**.
3. Self-host Google Fonts (optional best practice for strict EU GDPR) or keep clearly disclosed with consent controls.
4. Execute Data Processing Agreements (DPAs) with final hosting, database, and email vendors.
5. Complete formal legal review of `/privacy`, `/terms`, `/cookies`, and client contracts.
