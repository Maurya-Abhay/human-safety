import { CheckCircle2, CircleSlash, Clock, Cpu, ShieldCheck, Sparkles } from "lucide-react";
import { env } from "@/lib/env";
import { emailDeliveryConfigured } from "@/server/email/mailer";
import { currentPermissions } from "@/server/admin/page";
import { pushConfigured } from "@/server/push/fcm";
import { JobLock } from "@/server/db/models";
import { JOB_SCHEDULES, isJobRunning, isJobStale } from "@/server/jobs";

type Integration = {
  name: string;
  purpose: string;
  configured: boolean;
  detail: string;
  category: "Core" | "Comms" | "Commerce & AI";
};

/** Status only. Keys and secrets are never displayed or editable here. */
function integrations(): Integration[] {
  return [
    {
      name: "Database (MongoDB)",
      purpose: "All platform records",
      configured: Boolean(env.MONGODB_URI),
      detail: env.MONGODB_URI ? "Connection string present." : "MONGODB_URI is not set.",
      category: "Core",
    },
    {
      name: "Rate limiting (Upstash Redis)",
      purpose: "Brute-force and abuse protection",
      configured: Boolean(env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN),
      detail: env.UPSTASH_REDIS_REST_URL
        ? "Configured."
        : "Not set. Production requests that need rate limiting fail closed.",
      category: "Core",
    },
    {
      name: "Scheduled jobs",
      purpose: "Escalations, outbox, reconciliation, purge",
      configured: Boolean(env.CRON_SECRET),
      detail: env.CRON_SECRET ? "CRON_SECRET present." : "CRON_SECRET missing. Job endpoints reject every call.",
      category: "Core",
    },
    {
      name: "Session and MFA secrets",
      purpose: "Sessions, MFA encryption, OTP hashing",
      configured: Boolean(env.SESSION_SECRET && env.MFA_ENCRYPTION_KEY && env.OTP_HASH_SECRET),
      detail:
        env.SESSION_SECRET && env.MFA_ENCRYPTION_KEY && env.OTP_HASH_SECRET
          ? "All three present."
          : "One or more secrets are missing.",
      category: "Core",
    },
    {
      name: "SMS (Twilio)",
      purpose: "OTP and emergency follow-up SMS",
      configured:
        env.SMS_PROVIDER === "twilio" &&
        Boolean(env.TWILIO_ACCOUNT_SID && env.TWILIO_AUTH_TOKEN && env.TWILIO_FROM_NUMBER),
      detail: env.SMS_PROVIDER === "twilio" ? "Provider selected." : "SMS_PROVIDER is disabled. No SMS is sent.",
      category: "Comms",
    },
    {
      name: env.EMAIL_PROVIDER === "ethereal" ? "Email (Ethereal test inbox)" : "Email (Resend)",
      purpose: "Verification and notification email",
      configured: emailDeliveryConfigured(),
      detail: env.EMAIL_PROVIDER === "ethereal"
        ? emailDeliveryConfigured() ? "Test-only. Open the preview URL printed by the backend after an email is sent." : "Ethereal credentials are missing."
        : env.EMAIL_PROVIDER === "resend" ? "Resend selected." : "EMAIL_PROVIDER is disabled. No email is sent.",
      category: "Comms",
    },
    {
      name: "Push notifications (FCM)",
      purpose: "Alerts to mobile devices",
      configured: pushConfigured(),
      detail: pushConfigured()
        ? "Provider configured. Push is queued per device; delivery is only confirmed by the provider."
        : "PUSH_PROVIDER is disabled. In-app notifications still work; no push is sent.",
      category: "Comms",
    },
    {
      name: "Payments (Razorpay)",
      purpose: "VIP checkout and refunds",
      configured: Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET && env.RAZORPAY_WEBHOOK_SECRET),
      detail: env.RAZORPAY_KEY_ID
        ? "Keys present."
        : "Not configured. Checkout and refunds are unavailable.",
      category: "Commerce & AI",
    },
    {
      name: "AI assistant",
      purpose: "Safety guidance assistant",
      configured: env.AI_PROVIDER !== "disabled" && Boolean(env.AI_API_KEY && env.AI_MODEL),
      detail:
        env.AI_PROVIDER === "disabled"
          ? "AI_PROVIDER is disabled. The assistant returns a safe static response."
          : "Provider selected.",
      category: "Commerce & AI",
    },
  ];
}

export default async function Page() {
  const granted = await currentPermissions();

  if (!granted.has("settings.read")) {
    return (
      <div
        role="alert"
        className="rounded-xl border border-amber-200/80 bg-amber-50/70 p-4 text-sm text-amber-900 transition duration-200 dark:border-amber-800/60 dark:bg-amber-950/30 dark:text-amber-200"
      >
        Your role does not include integrations.
      </div>
    );
  }

  const items = integrations();
  const configuredCount = items.filter((item) => item.configured).length;

  const jobs = await JobLock.find({ name: { $in: JOB_SCHEDULES.map((job) => job.name) } })
    .select("name lockedUntil lastStartedAt lastFinishedAt lastStatus lastError runCount")
    .lean();
  const jobsByName = new Map(jobs.map((job) => [job.name, job]));

  const healthyJobsCount = JOB_SCHEDULES.filter((schedule) => {
    const job = jobsByName.get(schedule.name);
    const stale = isJobStale(job?.lastStartedAt, schedule.intervalMs);
    const failed = job?.lastStatus !== undefined && (job.lastStatus < 200 || job.lastStatus >= 300);
    return !stale && !failed;
  }).length;

  return (
    <div className="space-y-6">
      {/* Compact Header & Live Telemetry Strip */}
      <div className="flex flex-col gap-3 border-b border-slate-200/80 pb-4 dark:border-slate-800/80 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100 sm:text-2xl">
            Integrations
          </h1>
          <p className="mt-0.5 max-w-2xl text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
            Deployment status for connected services and workers. Secrets remain server-side and are never displayed.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="flex items-center gap-2 rounded-lg border border-slate-200/90 bg-white/80 px-3 py-1.5 shadow-2xs backdrop-blur-xs transition duration-200 hover:border-teal-500/40 dark:border-slate-800/90 dark:bg-slate-900/80 dark:hover:border-teal-500/40">
            <ShieldCheck className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
            <span className="text-slate-500 dark:text-slate-400">Providers:</span>
            <span className="font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {configuredCount}/{items.length}
            </span>
          </div>

          <div className="flex items-center gap-2 rounded-lg border border-slate-200/90 bg-white/80 px-3 py-1.5 shadow-2xs backdrop-blur-xs transition duration-200 hover:border-teal-500/40 dark:border-slate-800/90 dark:bg-slate-900/80 dark:hover:border-teal-500/40">
            <Cpu className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
            <span className="text-slate-500 dark:text-slate-400">Jobs Healthy:</span>
            <span className="font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {healthyJobsCount}/{JOB_SCHEDULES.length}
            </span>
          </div>
        </div>
      </div>

      {/* Providers Grid */}
      <section aria-labelledby="providers-heading" className="space-y-3">
        <div className="flex items-center justify-between">
          <h2
            id="providers-heading"
            className="text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
          >
            Connected Providers
          </h2>
        </div>

        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => (
            <li
              key={item.name}
              className="group relative overflow-hidden rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-teal-500/45 hover:shadow-md dark:border-slate-800/90 dark:bg-slate-900/75 dark:hover:border-teal-400/40 dark:hover:shadow-teal-950/30"
            >
              <div className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-linear-to-r from-teal-500/0 via-teal-500/60 to-teal-500/0 opacity-0 transition-opacity duration-300 group-hover:opacity-100" />

              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-[10px] font-medium uppercase tracking-wider text-teal-600 dark:text-teal-400">
                    {item.category}
                  </span>
                  <h3 className="truncate text-sm font-semibold text-slate-900 transition-colors group-hover:text-teal-700 dark:text-slate-100 dark:group-hover:text-teal-300">
                    {item.name}
                  </h3>
                </div>

                <span
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                    item.configured
                      ? "border border-teal-500/25 bg-teal-500/10 text-teal-700 dark:border-teal-400/25 dark:bg-teal-400/10 dark:text-teal-300"
                      : "border border-amber-500/25 bg-amber-500/10 text-amber-700 dark:border-amber-400/25 dark:bg-amber-400/10 dark:text-amber-300"
                  }`}
                >
                  {item.configured ? (
                    <CheckCircle2 className="h-3 w-3" />
                  ) : (
                    <CircleSlash className="h-3 w-3" />
                  )}
                  {item.configured ? "Active" : "Off"}
                </span>
              </div>

              <p className="mt-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
                {item.purpose}
              </p>
              <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                {item.detail}
              </p>
            </li>
          ))}
        </ul>
      </section>

      {/* Scheduled Job Health */}
      <section aria-labelledby="jobs-heading" className="space-y-3">
        <div>
          <h2
            id="jobs-heading"
            className="text-sm font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
          >
            Scheduled Job Health
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Flagged automatically if a worker has not started within twice its scheduled interval.
          </p>
        </div>

        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {JOB_SCHEDULES.map((schedule) => {
            const job = jobsByName.get(schedule.name);
            const stale = isJobStale(job?.lastStartedAt, schedule.intervalMs);
            const running = isJobRunning(job?.lockedUntil);
            const failed =
              job?.lastStatus !== undefined && (job.lastStatus < 200 || job.lastStatus >= 300);

            const statusLabel = running
              ? "Running"
              : stale
              ? "Overdue"
              : failed
              ? "Failed"
              : job?.lastStatus === undefined
              ? "Idle"
              : "Healthy";

            const isAlert = stale || failed;

            return (
              <li
                key={schedule.name}
                className="group relative overflow-hidden rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-2xs transition-all duration-200 hover:-translate-y-0.5 hover:border-teal-500/45 hover:shadow-md dark:border-slate-800/90 dark:bg-slate-900/75 dark:hover:border-teal-400/40 dark:hover:shadow-teal-950/30"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="relative flex h-2 w-2 shrink-0">
                      {running && (
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-teal-400 opacity-75" />
                      )}
                      <span
                        className={`relative inline-flex h-2 w-2 rounded-full ${
                          isAlert
                            ? "bg-amber-500"
                            : running
                            ? "bg-teal-500"
                            : "bg-teal-600/80 dark:bg-teal-400/80"
                        }`}
                      />
                    </span>
                    <h3 className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {schedule.name}
                    </h3>
                  </div>

                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold transition-colors ${
                      isAlert
                        ? "border border-amber-500/25 bg-amber-500/10 text-amber-700 dark:border-amber-400/25 dark:bg-amber-400/10 dark:text-amber-300"
                        : running
                        ? "border border-teal-500/30 bg-teal-500/15 text-teal-700 dark:text-teal-300"
                        : "border border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    }`}
                  >
                    {statusLabel}
                  </span>
                </div>

                <div className="mt-2.5 flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs dark:bg-slate-950/60">
                  <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
                    <Clock className="h-3 w-3 text-teal-600 dark:text-teal-400" />
                    Schedule
                  </span>
                  <code className="font-mono text-[11px] font-medium text-slate-800 dark:text-slate-200">
                    {schedule.schedule}
                  </code>
                </div>

                <dl className="mt-2.5 space-y-1 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-slate-500 dark:text-slate-400">Last start</dt>
                    <dd className="truncate font-mono text-[11px] tabular-nums text-slate-700 dark:text-slate-300">
                      {job?.lastStartedAt?.toISOString() ?? "Never"}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-slate-500 dark:text-slate-400">Last finish</dt>
                    <dd className="truncate font-mono text-[11px] tabular-nums text-slate-700 dark:text-slate-300">
                      {job?.lastFinishedAt?.toISOString() ?? "Never"}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <dt className="text-slate-500 dark:text-slate-400">HTTP / Runs</dt>
                    <dd className="font-medium tabular-nums text-slate-800 dark:text-slate-200">
                      {job?.lastStatus ?? "—"} · {job?.runCount ?? 0} runs
                    </dd>
                  </div>
                </dl>

                {job?.lastError ? (
                  <p className="mt-2 rounded-lg border border-rose-500/20 bg-rose-500/10 px-2.5 py-1.5 text-xs text-rose-700 dark:text-rose-300">
                    Error: {job.lastError}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}