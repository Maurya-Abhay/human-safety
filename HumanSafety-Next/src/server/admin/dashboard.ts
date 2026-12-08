import "server-only";
import type { Model } from "mongoose";
import { connectDb } from "@/server/db/mongoose";
import {
  CheckIn,
  Emergency,
  Incident,
  NotificationOutbox,
  Organization,
  OrganizationApplication,
  OrganizationMember,
  OrganizationRequest,
  Refund,
  SubscriptionPlan,
  Subscription,
  SupportTicket,
  User,
} from "@/server/db/models";
import type { Permission } from "@/server/authorization/permissions";

const TZ = "Asia/Kolkata";
export const RANGES = [7, 30, 90] as const;

/* eslint-disable @typescript-eslint/no-explicit-any */
async function perDay(model: Model<any>, match: Record<string, unknown>, since: Date, days: number) {
  const rows = await model.aggregate([
    { $match: { ...match, createdAt: { $gte: since } } },
    { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt", timezone: TZ } }, count: { $sum: 1 } } },
  ]) as { _id: string; count: number }[];
  const byDay = new Map(rows.map((row) => [row._id, row.count]));
  const formatter = new Intl.DateTimeFormat("en-CA", { timeZone: TZ });
  return Array.from({ length: days }, (_, index) => {
    const date = new Date(since.getTime() + index * 86_400_000);
    const label = formatter.format(date);
    return { label, value: byDay.get(label) ?? 0 };
  });
}

export type Card = {
  section: string;
  label: string;
  value: number;
  href: string;
  hint?: string;
  tone?: "warn" | "bad";
};
export type Series = { title: string; total: number; points: { label: string; value: number }[] };

/** Role-aware dashboard. Organization operations are deliberately first; no coordinates or private case content are returned. */
export async function getDashboard(granted: Set<Permission>, days: number) {
  await connectDb();
  const now = new Date();
  const since = new Date(now.getTime() - (days - 1) * 86_400_000);
  since.setHours(0, 0, 0, 0);

  const cards: Card[] = [];
  const attention: Omit<Card, "section">[] = [];
  const series: Series[] = [];

  // Organization work is the primary operational workload.
  if (granted.has("organizations.read")) {
    const [pending, underReview, changesRequested, verified, activeOperators] = await Promise.all([
      OrganizationApplication.countDocuments({ state: "pending" }),
      OrganizationApplication.countDocuments({ state: "under-review" }),
      OrganizationApplication.countDocuments({ state: "changes-requested" }),
      Organization.countDocuments({ status: "verified" }),
      OrganizationMember.countDocuments({ status: "active" }),
    ]);
    cards.push(
      { section: "Organization operations", label: "New applications", value: pending, href: "/admin/organizations?tab=organization-applications&state=pending", tone: pending ? "warn" : undefined },
      { section: "Organization operations", label: "Applications under review", value: underReview, href: "/admin/organizations?tab=organization-applications&state=under-review" },
      { section: "Organization operations", label: "Awaiting applicant updates", value: changesRequested, href: "/admin/organizations?tab=organization-applications&state=changes-requested", tone: changesRequested ? "warn" : undefined },
      { section: "Organization operations", label: "Verified organizations", value: verified, href: "/admin/organizations?tab=organizations&status=verified" },
      { section: "Organization operations", label: "Active organization operators", value: activeOperators, href: "/admin/organizations?tab=organization-members&status=active" },
    );
    if (pending) attention.push({ label: "New organization applications waiting for review", value: pending, href: "/admin/organizations?tab=organization-applications&state=pending", tone: "warn" });
    if (changesRequested) attention.push({ label: "Applications awaiting applicant updates", value: changesRequested, href: "/admin/organizations?tab=organization-applications&state=changes-requested", tone: "warn" });
  }

  if (granted.has("organization-requests.read")) {
    const openStates = ["submitted", "queued", "delivered", "acknowledged", "accepted", "in-progress"];
    const [open, failed] = await Promise.all([
      OrganizationRequest.countDocuments({ state: { $in: openStates } }),
      OrganizationRequest.countDocuments({ state: "delivery-failed" }),
    ]);
    const submitted = await OrganizationRequest.countDocuments({ state: "submitted" });
    cards.push({ section: "Organization operations", label: "Open organization requests", value: open, href: "/admin/organization-requests?state=open", tone: open ? "warn" : undefined });
    cards.push({ section: "Organization operations", label: "Submitted requests", value: submitted, href: "/admin/organization-requests?state=submitted" });
    if (open) attention.push({ label: "Organization requests awaiting action", value: open, href: "/admin/organization-requests?state=open", tone: "warn" });
    if (failed) attention.push({ label: "Organization requests with delivery failures", value: failed, href: "/admin/organization-requests?state=delivery-failed", tone: "bad" });
  }

  if (granted.has("users.read")) {
    const active = await User.countDocuments({ status: "active" });
    cards.push({ section: "People and accounts", label: "Active users", value: active, href: "/admin/users?status=active" });
    const points = await perDay(User, {}, since, days);
    series.push({ title: "New users per day", total: points.reduce((sum, point) => sum + point.value, 0), points });
  }

  if (granted.has("emergencies.read")) {
    const [open, overdue] = await Promise.all([
      Emergency.countDocuments({ state: "active" }),
      CheckIn.countDocuments({ state: "overdue" }),
    ]);
    cards.push({ section: "Safety operations", label: "Active emergency events", value: open, href: "/admin/emergencies?state=active", tone: open ? "bad" : undefined });
    cards.push({ section: "Safety operations", label: "Overdue check-ins", value: overdue, href: "/admin/check-ins?state=overdue", tone: overdue ? "warn" : undefined });
    if (open) attention.push({ label: "Active emergency events", value: open, href: "/admin/emergencies?state=active", tone: "bad" });
    if (overdue) attention.push({ label: "Overdue safety check-ins", value: overdue, href: "/admin/check-ins?state=overdue", tone: "warn" });
    const points = await perDay(Emergency, {}, since, days);
    series.push({ title: "Emergency events per day", total: points.reduce((sum, point) => sum + point.value, 0), points });
  }

  if (granted.has("incidents.read")) {
    const [open, newReports, critical] = await Promise.all([
      Incident.countDocuments({ status: { $in: ["submitted", "triage", "under-review", "more-information", "appealed"] } }),
      Incident.countDocuments({ status: "submitted" }),
      Incident.countDocuments({ priority: "critical", status: { $nin: ["resolved", "dismissed"] } }),
    ]);
    cards.push({ section: "Reports and support", label: "Open incident reports", value: open, href: "/admin/incidents?status=open", tone: critical ? "bad" : undefined });
    cards.push({ section: "Reports and support", label: "New incident reports", value: newReports, href: "/admin/incidents?status=submitted" });
    if (critical) attention.push({ label: "Critical incident reports", value: critical, href: "/admin/incidents?priority=critical", tone: "bad" });
  }

  if (granted.has("support.read")) {
    const [open, unassigned] = await Promise.all([
      SupportTicket.countDocuments({ status: { $in: ["open", "assigned"] } }),
      SupportTicket.countDocuments({ status: "open", assigneeId: null }),
    ]);
    cards.push({ section: "Reports and support", label: "Open support tickets", value: open, href: "/admin/support?tab=support-tickets&status=open" });
    if (unassigned) attention.push({ label: "Unassigned support tickets", value: unassigned, href: "/admin/support?tab=support-tickets&status=open&unassigned=true", tone: "warn" });
  }

  if (granted.has("notifications.read")) {
    const failed = await NotificationOutbox.countDocuments({ state: "failed" });
    cards.push({ section: "Communications", label: "Failed notifications", value: failed, href: "/admin/notifications?tab=notifications&state=failed", tone: failed ? "warn" : undefined });
    if (failed) attention.push({ label: "Notifications failed to deliver", value: failed, href: "/admin/notifications?tab=notifications&state=failed", tone: "warn" });
    const points = await perDay(NotificationOutbox, { state: "failed" }, since, days);
    series.push({ title: "Failed notifications per day", total: points.reduce((sum, point) => sum + point.value, 0), points });
  }

  if (granted.has("billing.read")) {
    const [refunds, active, plans] = await Promise.all([
      Refund.countDocuments({ state: "requested" }),
      Subscription.countDocuments({ status: "active" }),
      SubscriptionPlan.countDocuments({ active: true }),
    ]);
    cards.push({ section: "Plans and payments", label: "Active subscriptions", value: active, href: "/admin/payments?tab=subscriptions&status=active" });
    cards.push({ section: "Plans and payments", label: "Refund requests", value: refunds, href: "/admin/refunds?state=requested", tone: refunds ? "warn" : undefined });
    if (refunds) attention.push({ label: "Refund requests awaiting review", value: refunds, href: "/admin/refunds?state=requested", tone: "warn" });
    if (!plans) attention.push({ label: "No VIP plan is open for checkout", value: 0, href: "/admin/plans", hint: "Checkout stays closed until a plan is activated." });
  }

  return { cards, attention, series, since, generatedAt: now.toISOString() };
}
