
/**
 * HumanSafety — Central Website Configuration
 *
 * Add verified business, contact and legal information before launch.
 * Empty optional values are intentionally not displayed.
 *
 * Set legalReviewed to true only after legal approval.
 */

export const SITE = {
  // Business information
  legalName: "",
  address: "",

  // Support
  supportEmail: "",
  privacyEmail: "",
  supportHours: "",
  replyTime: "",

  // India grievance contact
  grievanceName: "",
  grievanceEmail: "",

  // Legal information
  jurisdiction: "",
  effectiveDate: "",
  refundTerms: "",
  legalReviewed: false,

  // App requirements
  minAndroid: "",

  // Emergency services
  emergencyNumber: "112",
} as const;

/* ─── Contact Helpers ─── */

export const contactEmail = () => SITE.supportEmail;

export const privacyEmail = () =>
  SITE.privacyEmail || SITE.supportEmail;

/* ─── Subscription Limits ─── */

/**
 * Must match:
 * src/server/entitlements.ts
 *
 * Verified by:
 * tests/unit/public-limits.test.ts
 */

export const PLAN_LIMITS: ReadonlyArray<
  readonly [label: string, free: string, vip: string]
> = [
  ["Trusted contacts", "10", "25"],
  ["Active location shares", "5", "15"],
  ["Longest location share", "24 hours", "72 hours"],
  ["Families you can own", "5", "15"],
  ["Pending family invitations", "20", "50"],
  ["Organizations for automatic SOS", "3", "15"],
  ["Organizations per SOS", "2", "5"],
  ["Safety assistant messages per day", "100", "500"],
  ["Data exports per day", "3", "10"],
  ["Custom SOS message", "No", "Yes"],
  ["Priority support", "No", "Yes"],
] as const;

/* ─── Free Plan Essentials ─── */

export const ESSENTIALS_FREE = [
  "SOS with countdown and trusted contact alerts",
  "Live location sharing during an active SOS",
  "Automatic alerts to permitted organizations",
  "Crash and fall detection",
  "Scheduled safety check-ins",
] as const;
