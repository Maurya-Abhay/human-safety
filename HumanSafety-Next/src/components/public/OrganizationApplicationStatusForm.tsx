"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Download,
  LoaderCircle,
  Search,
} from "lucide-react";
import { downloadOrganizationApplicationPdf } from "@/components/public/organization-application-pdf";

type ApplicationStatus = {
  organizationName: string;
  category: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
  services: string[];
  documents: string[];
  submittedAt: string;
  state: string;
  updatedAt: string;
  message?: string | null;
  notice: string;
};

type State = "idle" | "loading" | "success" | "error";

const inputClass =
  "h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-400 dark:focus:ring-teal-500/20";

const stateLabel: Record<string, string> = {
  pending: "Submitted — awaiting review",
  "under-review": "Under review",
  "changes-requested": "More information requested",
  approved: "Approved and verified",
  rejected: "Not approved",
  suspended: "Suspended",
};

const categoryLabel: Record<string, string> = {
  "hospital-clinic": "Hospital or clinic",
  ambulance: "Ambulance provider",
  "police-help-desk": "Police or help desk",
  "petrol-support": "Petrol or support point",
  other: "Other approved organization",
};

export function OrganizationApplicationStatusForm() {
  const [state, setState] = useState<State>("idle");
  const [result, setResult] = useState<ApplicationStatus | null>(null);
  const [error, setError] = useState("");
  const [reference, setReference] = useState("");
  const [statusToken, setStatusToken] = useState("");
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState("");
  const [verifiedCredentials, setVerifiedCredentials] = useState<{
    reference: string;
    statusToken: string;
  } | null>(null);

  useEffect(() => {
    function receiveReceipt(event: Event) {
      const detail = (
        event as CustomEvent<{ reference?: string; statusToken?: string }>
      ).detail;
      if (detail?.reference) setReference(detail.reference);
      if (detail?.statusToken) setStatusToken(detail.statusToken);
    }
    window.addEventListener("organization-application-receipt", receiveReceipt);
    return () =>
      window.removeEventListener(
        "organization-application-receipt",
        receiveReceipt
      );
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const applicationReference = reference.trim();
    const applicationStatusToken = statusToken.trim();

    setState("loading");
    setResult(null);
    setError("");
    setDownloadError("");
    setVerifiedCredentials(null);

    try {
      const response = await fetch(
        "/api/v1/public/organization-applications/status",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            reference: applicationReference,
            statusToken: applicationStatusToken,
          }),
          cache: "no-store",
        }
      );
      const body = await response.json().catch(() => null);
      if (!response.ok || !body?.success || !body?.data) {
        setState("error");
        setError(body?.error?.message ?? "No application matched those details.");
        return;
      }
      setResult(body.data as ApplicationStatus);
      setVerifiedCredentials({
        reference: applicationReference,
        statusToken: applicationStatusToken,
      });
      setState("success");
    } catch {
      setState("error");
      setError("Unable to check the application right now. Please try again.");
    }
  }

  async function downloadApplicationCopy() {
    if (!result || !verifiedCredentials || isDownloading) return;
    setIsDownloading(true);
    setDownloadError("");
    try {
      await downloadOrganizationApplicationPdf({
        reference: verifiedCredentials.reference,
        statusToken: verifiedCredentials.statusToken,
        submittedAt: new Date(result.submittedAt).toLocaleString(),
        updatedAt: new Date(result.updatedAt).toLocaleString(),
        state: result.state,
        message: result.message,
        details: {
          organizationName: result.organizationName,
          category: result.category,
          contactName: result.contactName,
          contactEmail: result.contactEmail,
          contactPhone: result.contactPhone,
          address: result.address,
          services: result.services,
        },
        documents: result.documents,
      });
    } catch (downloadError) {
      console.error(
        "Unable to generate the organization application PDF from status results.",
        downloadError
      );
      setDownloadError(
        "Unable to generate the PDF. Please try again and keep your reference and status code safe."
      );
    } finally {
      setIsDownloading(false);
    }
  }

  return (
    <div className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900/80 sm:p-6">
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700 dark:bg-teal-950/80 dark:text-teal-300">
          <Search className="h-4 w-4" aria-hidden="true" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-slate-950 dark:text-white sm:text-base">
            Check application status
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400 sm:text-[13.5px]">
            Enter the application reference and one-time status code shown after
            submission. Both are required to protect application details.
          </p>
        </div>
      </div>

      {state === "error" && (
        <p
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-800 dark:border-red-800/70 dark:bg-red-950/40 dark:text-red-200 sm:text-[13px]"
        >
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-red-700 dark:text-red-400"
            aria-hidden="true"
          />
          <span>{error}</span>
        </p>
      )}

      {state === "success" && result && (
        <div
          role="status"
          aria-live="polite"
          className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/80 p-4 dark:border-emerald-800/70 dark:bg-emerald-950/35"
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400"
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-emerald-950 dark:text-emerald-100">
                {result.organizationName}
              </p>
              <p className="mt-0.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300 sm:text-[13px]">
                {stateLabel[result.state] ?? result.state}
              </p>
              <p className="mt-1 text-[11px] text-emerald-700 dark:text-emerald-400">
                Last updated: {new Date(result.updatedAt).toLocaleString()}
              </p>
              {result.message && (
                <p className="mt-2.5 rounded-lg border border-emerald-200/70 bg-white/80 p-3 text-xs leading-relaxed text-emerald-950 dark:border-emerald-800/50 dark:bg-slate-900/70 dark:text-emerald-100 sm:text-[13px]">
                  {result.message}
                </p>
              )}
              <div className="mt-3.5 border-t border-emerald-200/80 pt-3 dark:border-emerald-800/60">
                <h4 className="text-xs font-bold text-emerald-950 dark:text-emerald-100 sm:text-[13px]">
                  Application details
                </h4>
                <dl className="mt-2 grid gap-x-5 gap-y-2.5 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="text-emerald-700 dark:text-emerald-400">
                      Category
                    </dt>
                    <dd className="mt-0.5 font-semibold text-emerald-950 dark:text-emerald-100">
                      {categoryLabel[result.category] ?? result.category}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-emerald-700 dark:text-emerald-400">
                      Authorized contact
                    </dt>
                    <dd className="mt-0.5 font-semibold text-emerald-950 dark:text-emerald-100">
                      {result.contactName}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-emerald-700 dark:text-emerald-400">
                      Phone
                    </dt>
                    <dd className="mt-0.5 break-all font-semibold text-emerald-950 dark:text-emerald-100">
                      {result.contactPhone}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-emerald-700 dark:text-emerald-400">
                      Email
                    </dt>
                    <dd className="mt-0.5 break-all font-semibold text-emerald-950 dark:text-emerald-100">
                      {result.contactEmail}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-emerald-700 dark:text-emerald-400">
                      Address
                    </dt>
                    <dd className="mt-0.5 font-semibold text-emerald-950 dark:text-emerald-100">
                      {result.address}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-emerald-700 dark:text-emerald-400">
                      Services
                    </dt>
                    <dd className="mt-0.5 font-semibold text-emerald-950 dark:text-emerald-100">
                      {result.services.join(", ") || "Not provided"}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-emerald-700 dark:text-emerald-400">
                      Supporting documents
                    </dt>
                    <dd className="mt-0.5 break-words font-semibold text-emerald-950 dark:text-emerald-100">
                      {result.documents.join(", ") || "None"}
                    </dd>
                  </div>
                </dl>
              </div>
              <p className="mt-2.5 text-[11px] leading-relaxed text-emerald-800 dark:text-emerald-300/85 sm:text-xs">
                {result.notice}
              </p>
              <button
                type="button"
                onClick={downloadApplicationCopy}
                disabled={isDownloading}
                className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-700/60 bg-white/80 px-3.5 text-xs font-semibold text-emerald-900 transition hover:bg-emerald-100 disabled:cursor-wait disabled:opacity-70 dark:border-emerald-700 dark:bg-slate-900/70 dark:text-emerald-200 dark:hover:bg-emerald-950/60 sm:text-[13px]"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                {isDownloading
                  ? "Preparing PDF..."
                  : "Download application details (PDF)"}
              </button>
              {downloadError && (
                <p
                  role="alert"
                  className="mt-2 text-xs font-medium text-red-700 dark:text-red-300"
                >
                  {downloadError}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      <form onSubmit={submit} className="mt-4 grid gap-3.5 sm:grid-cols-2">
        <label className="grid gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 sm:text-[13px]">
          Application reference
          <input
            name="reference"
            required
            minLength={24}
            maxLength={24}
            pattern="[a-fA-F0-9]{24}"
            placeholder="24-character reference"
            value={reference}
            onChange={(event) => setReference(event.target.value)}
            className={inputClass}
          />
        </label>

        <label className="grid gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 sm:text-[13px]">
          One-time status code
          <input
            name="statusToken"
            required
            minLength={20}
            maxLength={100}
            autoComplete="off"
            placeholder="Enter your saved status code"
            value={statusToken}
            onChange={(event) => setStatusToken(event.target.value)}
            className={inputClass}
          />
        </label>

        <div className="sm:col-span-2">
          <button
            type="submit"
            disabled={state === "loading"}
            className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-slate-950 px-4 text-xs font-medium text-white transition hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-teal-600 dark:hover:bg-teal-500 sm:w-auto sm:text-sm"
          >
            {state === "loading" ? (
              <>
                <LoaderCircle className="h-4 w-4 animate-spin" />
                Checking status...
              </>
            ) : (
              <>
                <Building2 className="h-4 w-4" aria-hidden="true" />
                Check application
              </>
            )}
          </button>
        </div>
      </form>

      <p className="mt-3 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400 sm:text-xs">
        Keep your one-time status code private. HumanSafety staff will never ask
        you to share it over an unsolicited call or message.
      </p>
    </div>
  );
}