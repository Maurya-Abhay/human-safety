import type { Metadata } from "next";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  CheckCircle2,
  ClipboardList,
  Clock,
  Compass,
  Eye,
  FileText,
  HeartHandshake,
  Layers,
  Lock,
  MapPin,
  MessageCircle,
  Shield,
  ShieldCheck,
  Sliders,
  Sparkles,
  UserCheck,
  Users,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { PageHero } from "@/components/public/PageHero";

export const metadata: Metadata = {
  title: "Features",
  description:
    "Explore HumanSafety capabilities for emergency events, trusted contacts, family connections, consent-based location sharing, safety check-ins, incident reporting, safety assistant, and verified community support.",
};

type FeatureDetail = {
  id: string;
  code: string;
  icon: LucideIcon;
  title: string;
  summary: string;
  description: string;
  howItWorks: string[];
  consentRule: string;
  boundaryNote: string;
};

type CapabilityGroup = {
  code: string;
  title: string;
  subtitle: string;
  description: string;
  features: FeatureDetail[];
};

const CAPABILITY_GROUPS: CapabilityGroup[] = [
  {
    code: "01",
    title: "Personal safety",
    subtitle: "Status, location scope, and scheduled check-ins",
    description:
      "Tools built to help individuals communicate clear status updates, share location for a defined purpose, and keep predictable check-in routines without always-on surveillance.",
    features: [
      {
        id: "emergency-events",
        code: "CAP-01",
        icon: AlertTriangle,
        title: "Emergency events",
        summary: "Create an event, choose a category, and share real status with designated contacts.",
        description:
          "Start an emergency event, select its category, and share timely updates with trusted contacts you choose. Status reflects the actual state of the event rather than invented dispatch activity.",
        howItWorks: [
          "Select an event category and add clear context for your chosen recipients",
          "Share status updates with designated contacts according to your active setup",
          "Keep event state transparent so contacts know what was shared and when",
        ],
        consentRule:
          "Only reaches contacts you designate—never broadcasts broadly by default.",
        boundaryNote:
          "Creating an event does not contact or dispatch local emergency services.",
      },
      {
        id: "location-sharing",
        code: "CAP-02",
        icon: MapPin,
        title: "Consent-based location sharing",
        summary: "Share location for a defined purpose with clear visibility and stop control.",
        description:
          "Share location for a specific reason—such as a trip, route, or active check-in—with explicit permission controls, clear visibility, and the ability to stop sharing whenever you decide.",
        howItWorks: [
          "Turn on location sharing for a specific purpose rather than open-ended exposure",
          "Review who has visibility while a sharing session is active",
          "Stop sharing directly when no longer needed or when preferences change",
        ],
        consentRule:
          "Purpose-specific and opt-in; designed around user permission rather than silent tracking.",
        boundaryNote:
          "Location availability depends on device permissions, network signal, and active sharing state.",
      },
      {
        id: "safety-check-ins",
        code: "CAP-03",
        icon: ClipboardList,
        title: "Safety check-ins",
        summary: "Schedule check-ins and define calm follow-up behavior if one is missed.",
        description:
          "Set check-in schedules for commutes, solo errands, travel, or daily routines, and define what should happen if an expected check-in is not completed on time.",
        howItWorks: [
          "Set a check-in window and schedule tailored to your routine or trip",
          "Confirm your check-in on time or adjust/pause when plans shift",
          "Configure what designated contacts see if a check-in is missed",
        ],
        consentRule:
          "Schedules run on your terms and notify only configured contacts.",
        boundaryNote:
          "Timely reminders and alerts depend on connectivity, device state, and notification settings.",
      },
    ],
  },
  {
    code: "02",
    title: "Family and trusted connections",
    subtitle: "Structured circles, invitations, and activity awareness",
    description:
      "Organize safety relationships around clear boundaries so family connections, trusted contacts, and notifications stay respectful of individual privacy.",
    features: [
      {
        id: "family-groups",
        code: "CAP-04",
        icon: Users,
        title: "Family groups",
        summary: "Manage family invitations and member permissions for appropriate workflows.",
        description:
          "Create family connections, handle invitations cleanly, and configure member permissions so family coordination works without automatically granting unrestricted access.",
        howItWorks: [
          "Send and manage family invitations with clear connection roles",
          "Configure member permissions separately for each capability",
          "Adjust or remove group permissions as family needs evolve",
        ],
        consentRule:
          "Being in a family connection does not automatically unlock live location or private activity.",
        boundaryNote:
          "Available workflows depend on invitation acceptance and per-member permission settings.",
      },
      {
        id: "trusted-contacts",
        code: "CAP-05",
        icon: ShieldCheck,
        title: "Trusted contacts",
        summary: "Maintain selected contacts who can receive safety updates per your rules.",
        description:
          "Curate a clear list of trusted people who may receive relevant safety updates or check-in notices according to the permissions you configure.",
        howItWorks: [
          "Choose who belongs in your trusted circle rather than exposing status publicly",
          "Scope which updates or check-in alerts each contact is permitted to receive",
          "Update your trusted contact list anytime as relationships or routines change",
        ],
        consentRule:
          "Contacts only receive updates aligned with your configured permissions.",
        boundaryNote:
          "Delivery to contacts depends on external network, messaging, and recipient device availability.",
      },
      {
        id: "notifications-activity",
        code: "CAP-06",
        icon: Bell,
        title: "Notifications and activity",
        summary: "Track events, invitations, and check-ins with clear status visibility.",
        description:
          "Stay informed about safety events, family or contact invitations, and check-in activity with clear indicators showing notification and activity status.",
        howItWorks: [
          "Review updates across emergency events, check-ins, and connection invites",
          "Check clear status cues instead of guessing whether an action was recorded",
          "Keep activity history organized so you can verify what took place",
        ],
        consentRule:
          "Surfaces activity clearly to support informed decisions and account control.",
        boundaryNote:
          "Notification delivery timing can vary based on OS rules, push services, and connectivity.",
      },
    ],
  },
  {
    code: "03",
    title: "Community and assistance",
    subtitle: "Reviewed organizations, structured reporting, and safety guidance",
    description:
      "Connect personal preparation with reviewed community support organizations, structured reporting workflows, and transparent informational guidance.",
    features: [
      {
        id: "organization-support",
        code: "CAP-07",
        icon: HeartHandshake,
        title: "Organization support",
        summary: "Explore reviewed support organizations, listed services, and supported requests.",
        description:
          "Browse reviewed support organizations, understand what services they offer, and submit requests where supported—making helpful resources easier to find.",
        howItWorks: [
          "Explore reviewed organization profiles and listed support services",
          "Review service details to see what fits a situation or community need",
          "Submit requests where organization workflows and support channels are available",
        ],
        consentRule:
          "You choose which organizations to view and whether to submit a request.",
        boundaryNote:
          "Service scope, eligibility, and request handling depend on each listed organization.",
      },
      {
        id: "incident-reporting",
        code: "CAP-08",
        icon: ClipboardList,
        title: "Incident reporting",
        summary: "Submit structured safety reports for organized review and follow-up.",
        description:
          "Document and submit safety-related reports through structured workflows so details are captured clearly for appropriate review and follow-up.",
        howItWorks: [
          "Capture relevant details in a structured format instead of scattered notes",
          "Submit reports through defined workflows where reporting is supported",
          "Support clearer review and follow-up across safety or community channels",
        ],
        consentRule:
          "Submitted intentionally by the user with structured report details.",
        boundaryNote:
          "Incident reporting workflows do not replace immediate emergency dispatch.",
      },
      {
        id: "safety-assistant",
        code: "CAP-09",
        icon: MessageCircle,
        title: "Safety assistant",
        summary: "Access informational safety guidance with clear notes on AI limitations.",
        description:
          "Use the safety assistant for informational safety guidance, checklists, and planning ideas—paired with clear reminders of its limitations.",
        howItWorks: [
          "Ask questions for general safety preparation, planning, and structured guidance",
          "Review informational suggestions alongside your own judgment and context",
          "Treat guidance as informational support rather than guaranteed emergency instruction",
        ],
        consentRule:
          "Provides optional informational assistance without overriding user control.",
        boundaryNote:
          "AI-generated information has limitations and does not replace emergency services or professional advice.",
      },
    ],
  },
];

const CORE_PRIORITIES = [
  {
    icon: Lock,
    title: "Purpose-specific sharing & permissions",
    description:
      "Each capability is scoped to a clear purpose rather than granting unrestricted personal access.",
  },
  {
    icon: Users,
    title: "Family invitations & trusted connections",
    description:
      "Separate relationship connections from automatic tracking so privacy stays intentional.",
  },
  {
    icon: Eye,
    title: "Clear emergency & notification status",
    description:
      "Reflect real event, check-in, and notification states honestly without fabricated certainty.",
  },
  {
    icon: HeartHandshake,
    title: "Reviewed support organization info",
    description:
      "Make support organizations and their listed services easier to understand and explore.",
  },
];

const COMPARISON_MATRIX = [
  {
    capability: "Emergency events",
    group: "Personal safety",
    primaryRole: "Share real event category & status with chosen contacts",
    permissionModel: "Designated contacts & user-initiated updates",
  },
  {
    capability: "Consent-based location sharing",
    group: "Personal safety",
    primaryRole: "Share location for a defined purpose with stop control",
    permissionModel: "Explicit consent, visible sharing & stop option",
  },
  {
    capability: "Safety check-ins",
    group: "Personal safety",
    primaryRole: "Scheduled check-ins & missed check-in follow-up rules",
    permissionModel: "User schedule & configured contact rules",
  },
  {
    capability: "Family groups",
    group: "Family & trusted",
    primaryRole: "Manage family invitations & group member permissions",
    permissionModel: "Invitation flow & per-member permissions",
  },
  {
    capability: "Trusted contacts",
    group: "Family & trusted",
    primaryRole: "Designate trusted people for relevant safety updates",
    permissionModel: "Selected contacts & configured permissions",
  },
  {
    capability: "Notifications and activity",
    group: "Family & trusted",
    primaryRole: "Track events, invitations & check-ins with clear status",
    permissionModel: "Status visibility across active safety items",
  },
  {
    capability: "Organization support",
    group: "Community & assistance",
    primaryRole: "Explore reviewed organizations, services & supported requests",
    permissionModel: "User-selected exploration & request submission",
  },
  {
    capability: "Incident reporting",
    group: "Community & assistance",
    primaryRole: "Structured safety reports for review and follow-up",
    permissionModel: "Structured user submission workflow",
  },
  {
    capability: "Safety assistant",
    group: "Community & assistance",
    primaryRole: "Informational safety guidance with transparent limits",
    permissionModel: "Informational aid; not emergency/pro advice",
  },
];

const BOUNDARY_POINTS = [
  {
    icon: Shield,
    title: "Not a substitute for emergency services",
    copy: "Creating an emergency event or sending a notification does not guarantee that emergency responders have been contacted or dispatched. Always contact local emergency services when immediate help is needed.",
  },
  {
    icon: Sliders,
    title: "Rollout, permissions & coverage vary",
    copy: "Actual availability of individual features depends on product rollout, device/user permissions, organization integrations, and network or service coverage.",
  },
  {
    icon: FileText,
    title: "Informational guidance has limits",
    copy: "Safety assistant responses and organization listings are informational aids—not professional legal, medical, crisis, or emergency dispatch advice.",
  },
];

export default function FeaturesPage() {
  return (
    <div className="bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Page Hero */}
      <PageHero
        eyebrow="Platform Capabilities"
        title="Features built around safety and control"
        description="Explore all HumanSafety capabilities across personal safety, family and trusted connections, and community assistance—designed around clear permissions, honest status, and user choice."
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href="#capability-details"
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 text-sm font-medium text-white transition hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:bg-teal-600 dark:hover:bg-teal-500"
          >
            Explore all 9 features
            <ArrowRight className="h-4 w-4" />
          </a>
          <Link
            href="/how-it-works"
            className="inline-flex h-10 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 transition hover:border-teal-600 hover:text-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-teal-500 dark:hover:text-teal-300"
          >
            See how it works
          </Link>
          <Link
            href="/faq"
            className="inline-flex h-10 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-slate-700 transition hover:border-teal-600 hover:text-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-teal-500 dark:hover:text-teal-300"
          >
            View FAQs
          </Link>
        </div>
      </PageHero>

      {/* Quick Jump Navigation Bar */}
      <nav
        aria-label="Capability groups and features"
        className="border-b border-slate-200/80 bg-slate-50/90 dark:border-slate-800/80 dark:bg-slate-900/50"
      >
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Jump to group:
            </span>
            {CAPABILITY_GROUPS.map((grp) => (
              <a
                key={grp.code}
                href={`#group-${grp.code}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-teal-500 hover:text-teal-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-200 dark:hover:border-teal-600 dark:hover:text-teal-300"
              >
                <span className="font-mono text-[10px] text-teal-700 dark:text-teal-400">
                  {grp.code}
                </span>
                <span>{grp.title}</span>
              </a>
            ))}
          </div>

          <a
            href="#capability-matrix"
            className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-900 dark:text-teal-400 dark:hover:text-teal-300"
          >
            <span>Capability matrix</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </a>
        </div>
      </nav>

      {/* Platform Overview & Design Priorities */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16">
        <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-start lg:gap-12">
          <div>
            <p className="font-mono text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
              Platform overview
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-3xl">
              Connected tools. Clear permissions.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300 sm:text-base">
              HumanSafety brings personal safety routines, trusted and family
              connections, and community support resources into one coherent
              set of capabilities. Each tool is designed for a specific purpose
              rather than unrestricted access to personal data.
            </p>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              Instead of forcing all-or-nothing sharing, capabilities stay
              organized around consent, visibility, and clear status so people
              can choose what fits their everyday life or changing plans.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {CORE_PRIORITIES.map(({ icon: Icon, title, description }) => (
              <div
                key={title}
                className="rounded-xl border border-slate-200/90 bg-slate-50/80 p-4 dark:border-slate-800 dark:bg-slate-900/65 sm:p-5"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-50 text-teal-700 dark:bg-teal-950/80 dark:text-teal-300">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </div>
                <h3 className="mt-3 text-sm font-bold text-slate-950 dark:text-white">
                  {title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Detailed Feature Groups (All 9 Capabilities in One Structured Page) */}
      <div
        id="capability-details"
        className="divide-y divide-slate-200/80 border-t border-slate-200/80 dark:divide-slate-800/80 dark:border-slate-800/80"
      >
        {CAPABILITY_GROUPS.map((group) => (
          <section
            key={group.code}
            id={`group-${group.code}`}
            aria-labelledby={`group-heading-${group.code}`}
            className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16"
          >
            {/* Group Header */}
            <div className="flex flex-col gap-3 border-b border-slate-200/80 pb-6 dark:border-slate-800/80 md:flex-row md:items-end md:justify-between">
              <div className="max-w-2xl">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center rounded-md bg-teal-50 px-2.5 py-0.5 font-mono text-xs font-bold text-teal-800 dark:bg-teal-950/90 dark:text-teal-300">
                    GROUP {group.code}
                  </span>
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {group.subtitle}
                  </span>
                </div>
                <h2
                  id={`group-heading-${group.code}`}
                  className="mt-2.5 text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-3xl"
                >
                  {group.title}
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {group.description}
                </p>
              </div>

              <span className="font-mono text-xs text-slate-400 dark:text-slate-500">
                {group.features.length} CAPABILITIES
              </span>
            </div>

            {/* Group Features Cards with Full Workflow, Consent & Boundary Details */}
            <div className="mt-8 grid gap-6 lg:grid-cols-3">
              {group.features.map((feat) => {
                const Icon = feat.icon;
                return (
                  <article
                    key={feat.id}
                    id={feat.id}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 shadow-2xs transition hover:border-teal-400 hover:shadow-md dark:border-slate-800 dark:bg-slate-900/75 dark:hover:border-teal-700"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-teal-700 dark:bg-teal-950/80 dark:text-teal-300">
                          <Icon className="h-5 w-5" aria-hidden="true" />
                        </div>
                        <span className="font-mono text-[11px] font-semibold text-slate-400 dark:text-slate-500">
                          {feat.code}
                        </span>
                      </div>

                      <h3 className="mt-4 text-lg font-bold text-slate-950 dark:text-white">
                        {feat.title}
                      </h3>
                      <p className="mt-1 text-xs font-semibold text-teal-800 dark:text-teal-300">
                        {feat.summary}
                      </p>

                      <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                        {feat.description}
                      </p>

                      {/* How it works steps */}
                      <div className="mt-4 rounded-xl border border-slate-200/80 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
                        <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                          <Compass className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
                          <span>How it works</span>
                        </p>
                        <ul className="mt-2 space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                          {feat.howItWorks.map((step) => (
                            <li key={step} className="flex items-start gap-2">
                              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-700 dark:text-teal-400" />
                              <span>{step}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    {/* Consent & Boundary Footnote */}
                    <div className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-xs dark:border-slate-800">
                      <p className="rounded-lg bg-teal-50/70 px-3 py-2 text-teal-950 dark:bg-teal-950/45 dark:text-teal-200">
                        <span className="font-semibold">Consent & control: </span>
                        {feat.consentRule}
                      </p>
                      <p className="px-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                        <span className="font-semibold text-slate-700 dark:text-slate-300">
                          Note:{" "}
                        </span>
                        {feat.boundaryNote}
                      </p>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        ))}
      </div>

      {/* Complete Capability Reference Matrix */}
      <section
        id="capability-matrix"
        aria-labelledby="matrix-heading"
        className="border-t border-slate-200/80 bg-slate-50/80 dark:border-slate-800/80 dark:bg-slate-900/40"
      >
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="max-w-2xl">
              <p className="font-mono text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                At-a-glance comparison
              </p>
              <h2
                id="matrix-heading"
                className="mt-2 text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-3xl"
              >
                All 9 capabilities side by side
              </h2>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
                Compare how each capability groups into the platform, what role
                it plays, and how permissions or scope work.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 font-mono text-xs text-slate-500 dark:text-slate-400">
              <Layers className="h-3.5 w-3.5 text-teal-700 dark:text-teal-400" />
              3 GROUPS · 9 FEATURES
            </span>
          </div>

          <div className="mt-7 overflow-x-auto rounded-2xl border border-slate-200/90 bg-white shadow-2xs dark:border-slate-800 dark:bg-slate-900/80">
            <table className="w-full min-w-[680px] border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/90 text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-400">
                  <th className="px-4 py-3.5">Capability</th>
                  <th className="px-4 py-3.5">Group</th>
                  <th className="px-4 py-3.5">Primary purpose</th>
                  <th className="px-4 py-3.5">Control & scope</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {COMPARISON_MATRIX.map((row) => (
                  <tr
                    key={row.capability}
                    className="transition hover:bg-teal-50/30 dark:hover:bg-teal-950/20"
                  >
                    <td className="px-4 py-3.5 font-semibold text-slate-950 dark:text-white">
                      {row.capability}
                    </td>
                    <td className="px-4 py-3.5 text-xs font-medium text-teal-800 dark:text-teal-300">
                      {row.group}
                    </td>
                    <td className="px-4 py-3.5 text-slate-600 dark:text-slate-300">
                      {row.primaryRole}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-600 dark:text-slate-400">
                      {row.permissionModel}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Availability & Limitations Section */}
      <section
        aria-labelledby="limitations-heading"
        className="border-t border-slate-200/80 bg-white dark:border-slate-800/80 dark:bg-slate-950"
      >
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16">
          <div className="max-w-2xl">
            <p className="font-mono text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
              Availability & boundaries
            </p>
            <h2
              id="limitations-heading"
              className="mt-2 text-2xl font-bold tracking-tight text-slate-950 dark:text-white sm:text-3xl"
            >
              Feature availability and service limitations
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Features described on this page represent HumanSafety product
              capabilities. Their actual availability depends on implementation,
              product rollout, user permissions, provider integrations, and
              service coverage.
            </p>
          </div>

          <div className="mt-7 grid gap-4 md:grid-cols-3">
            {BOUNDARY_POINTS.map(({ icon: Icon, title, copy }) => (
              <div
                key={title}
                className="rounded-2xl border border-slate-200/90 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-900/70"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-50 text-teal-700 dark:bg-teal-950/80 dark:text-teal-300">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </div>
                <h3 className="mt-3.5 text-sm font-bold text-slate-950 dark:text-white sm:text-base">
                  {title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400 sm:text-sm">
                  {copy}
                </p>
              </div>
            ))}
          </div>

          {/* Emergency Disclaimer Banner */}
          <div className="mt-7 flex flex-col gap-4 rounded-2xl border border-amber-200/90 bg-amber-50/80 p-5 dark:border-amber-800/60 dark:bg-amber-950/30 sm:flex-row sm:items-start sm:p-6">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-amber-700 shadow-2xs dark:bg-amber-950/80 dark:text-amber-400">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-bold text-slate-950 dark:text-amber-100 sm:text-base">
                  Important emergency notice
                </h3>
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-200/75 px-2.5 py-0.5 text-[11px] font-semibold text-amber-950 dark:bg-amber-900/70 dark:text-amber-200">
                  <UserCheck className="h-3 w-3" />
                  Does not replace emergency services
                </span>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-700 dark:text-amber-200/85 sm:text-sm">
                An emergency event or notification does not guarantee that
                assistance has been dispatched or received, and does not mean
                emergency services have been contacted. Always contact your
                local emergency service directly when immediate assistance is
                required.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-4">
                <Link
                  href="/emergency-disclaimer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-800 transition hover:text-teal-950 dark:text-teal-300 dark:hover:text-teal-200 sm:text-sm"
                >
                  Read emergency disclaimer
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-amber-200/70">
                  <Clock className="h-3 w-3" />
                  Use local emergency services for urgent situations.
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="border-t border-slate-800 bg-slate-950 dark:bg-slate-900">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-12 sm:px-6 md:flex-row md:items-center md:justify-between">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-teal-400">
              <Sparkles className="h-3.5 w-3.5" />
              <span>HumanSafety</span>
            </div>
            <h2 className="mt-1.5 text-xl font-bold tracking-tight text-white sm:text-2xl">
              Have questions about HumanSafety?
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-300 dark:text-slate-400 sm:text-sm">
              Explore common questions, review how it works, or reach out to our
              team for more information.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/how-it-works"
              className="inline-flex h-10 items-center justify-center rounded-lg border border-slate-700 bg-slate-900 px-4 text-sm font-medium text-white transition hover:border-teal-500 hover:text-teal-300 dark:bg-slate-950"
            >
              How it works
            </Link>
            <Link
              href="/faq"
              className="inline-flex h-10 items-center justify-center rounded-lg border border-slate-700 px-4 text-sm font-medium text-white transition hover:bg-slate-800"
            >
              Read FAQs
            </Link>
            <Link
              href="/contact"
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-white px-4 text-sm font-semibold text-slate-950 transition hover:bg-teal-50"
            >
              Contact us
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}