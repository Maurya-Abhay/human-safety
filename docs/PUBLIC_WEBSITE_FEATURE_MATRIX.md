# HumanSafety Public Website Feature Matrix

Audit date: 2026-12-06. The public emergency directory uses only
HumanSafety admin-verified organization records; no external listing source is
configured or implied.

| Requested area | Status | Evidence / gap |
|---|---|---|
| Home | Implemented but not verified | Public home route exists; current browser/performance checks need rerun. |
| About | Implemented but not verified | `/about` route exists. |
| How it works | Implemented but not verified | `/how-it-works` route exists. |
| Features | Implemented but not verified | `/features` route exists. |
| Emergency safety information/disclaimer | Implemented but not verified | `/safety-guide` and `/emergency-disclaimer` routes exist; verify disclaimer placement and wording on all safety claims. |
| Public Emergency Directory | Implemented but not runtime-verified | `/emergency-directory` browses admin-verified `Organization` records; nearby search is location-permission based. No external listing provider is used. |
| Verified organization type and nearby filtering | Implemented but not runtime-verified | Filters hospital/clinic, ambulance, police, support point and other; fire-specific listings are not a separate organization type yet. |
| Map, call controls, source attribution and listing reports | Implemented but not runtime-verified | Call links, OpenStreetMap embed/attribution, and rate-limited reports reviewed in Admin are present. DB and Upstash-backed runtime checks remain outstanding. |
| Organization information/application | Partially implemented | `/organizations` and public application/status forms exist. Public discovery of verified organizations is not a directory replacement. |
| Help/support and FAQs | Partially implemented | `/faq`, `/contact` and public contact submission exist; no separate comprehensive help centre was evidenced. |
| Contact | Implemented but not verified | Contact page and rate-limited public submission route are present. |
| Privacy policy and terms | Implemented but not verified | `/privacy-policy` and `/terms` exist; lawyer review remains required before launch. |
| Responsive/accessibility/performance | Partially implemented | Existing status reports prior public accessibility checks; Lighthouse, current route review, full responsiveness and required legal/factual review are still outstanding. |
| No fabricated claims/dead links | Partially implemented | Prior status says links/placeholders were reviewed, but full current browser and factual verification remains open. |
| Mobile download | Implemented but not verified | `/download` route exists; store availability and device links need owner-side validation. |
| Pricing | Implemented but not verified | `/pricing` and public pricing API exist; checkout/store policy review remains outstanding. |

## Existing public routes

Home, About, Contact, Download, Emergency Disclaimer, FAQ, Features, How It
Works, Organizations, Pricing, Privacy Policy, Safety Guide and Terms are
present under `HumanSafety-Next/src/app/(public)/`. The short-lived emergency
share page is a separate private-by-link route.

## Directory scope and limitations

The approved source is admin-verified organization records only. Listings may
be incomplete or stale and are not emergency dispatch. Nearby search sends
coordinates to the HumanSafety API only after explicit browser location
permission. Map tiles load from OpenStreetMap only when a user opens a listing
map. Public reports are rate-limited, store a keyed IP fingerprint rather than
the raw address, and are deleted under the scheduled retention policy.
