# HumanSafety Mobile Feature Matrix

Audit date: 2026-12-06. The inspected client is Expo / React Native, not Flutter.
This matrix describes existing source and documented limits; it does not claim
fresh device or build verification.

| Requested area | Status | Evidence / gap |
|---|---|---|
| A. Authentication/onboarding | Implemented but not verified | Registration, OTP, login, reset and workspace selection screens/services exist; full staging-account flow is not verified. |
| B. Home dashboard | Partially implemented | User home, activity, safety and family tabs exist. Readiness, permission, background and battery warnings are not demonstrated as a complete dashboard. |
| C. SOS experience | Implemented but not verified | Hold-to-send/countdown, Send now, cancel/status/history, live SOS updates and emergency share are present in source/docs. Latest countdown/share code has no fresh typecheck/test/build/device run. |
| D. Trusted contacts | Implemented but not verified | Add/list/detail/incoming and consent actions are present and separate from Family. Registered recipients can separately opt in/out of generic automated voice calls; provider delivery is unverified. |
| E. Family network | Implemented in source; not fully verified | Family creation, membership, invitations, explicit-consent location sharing, alert preferences, safe places, foreground journeys and check-in recipients are represented. DB authorization/retention and real-device checks remain. |
| F. Nearby community support | Implemented in source; not fully verified | Adults self-attest, opt in with separate approximate-location consent, match by coarse radius, accept/decline/close requests, and block/report. Phone disclosure is gated on mutual consent and an accepted connection. Database/device checks remain. |
| G. Protection mode | Implemented but not verified | Opt-in protection flow and a foreground location task are documented; background persistence and manufacturer battery behavior require real Android testing. |
| H. Crash/fall/hardware detection | Implemented but not verified | Sensor logic and hardware trigger exist in `src/safety/`, with confirmation/cancellation flow. Thresholds, permissions and device compatibility need physical-device verification. |
| I. Location and journey | Implemented in source; not fully verified | Trusted-contact location shares, incoming shares, family journeys and safe places are present; family location updates are foreground-only. DB and device behavior remain unverified. |
| J. Offline emergency | Implemented but not verified | Local queue and same-key retry/idempotency are documented and unit-tested historically. Network recovery, device persistence and delivery limitations need current verification. |
| K. Account/privacy | Partially implemented | Profile, email, emergency details, devices, privacy requests/consents and notification preferences screens exist. Security/consent history and complete export/deletion flows need integration checks. |
| L. Additional safety | Partially implemented | Emergency instructions/legal pages, incidents/support and AI assistant exist. A non-sending emergency test mode and complete help/FAQ experience are not evidenced. |
| Organization workspace | Implemented but not verified | Case queue, requests, services/profile, availability, account/team and support screens exist; backend enforces membership. Device/staging verification remains. |
| Android push | Implemented but not verified | FCM registration path exists; requires Firebase config and real delivery checks. |
| iOS push | Missing | Current FCM-only token path does not register APNs/Expo iOS tokens; explicitly called out in handoff/API audit. |
| Accessibility/localization | Partially implemented | Typed localization includes English and core Hindi journeys; TalkBack/VoiceOver and native-speaker review remain. |
| Store billing | Missing | Current subscription flow uses Razorpay-hosted checkout; no App Store/Play Store purchase verification endpoint exists. |

## Integration evidence and known limits

- API services are centralized in `src/api/`; the endpoint map currently has 156
  entries and the checked-in snapshot matches 180 backend route handlers /
  231 method-path operations.
- Mobile README states access tokens are memory-only, refresh tokens use
  SecureStore, the query cache is cleared on logout/workspace change, and no
  address-book or analytics SDK access is used.
- Location is documented as foreground-only and stops when leaving its screen.
- Native hardware features require a development/release build; Expo Go is not
  sufficient for all safety features.
- Run `npm run verify` and Android/iOS bundle checks after dependencies are
  available. Push, background behavior, crash/fall thresholds and store builds
  require owner credentials and physical devices.
