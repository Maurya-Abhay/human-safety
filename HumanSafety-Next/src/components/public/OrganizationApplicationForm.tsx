"use client";

import { useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  AlertCircle,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Download,
  LoaderCircle,
  Send,
} from "lucide-react";
import {
  downloadOrganizationApplicationPdf,
  type OrganizationApplicationPdfData,
  type OrganizationApplicationPdfDetails,
} from "@/components/public/organization-application-pdf";

type FormStatus = "idle" | "loading" | "success" | "partial" | "error";
type OtpStatus = "idle" | "sending" | "sent" | "verifying" | "verified";
type PendingUpload = {
  reference: string;
  statusToken: string;
  files: File[];
  nextIndex: number;
  errorMessage?: string;
};
type ApplicationDetails = OrganizationApplicationPdfDetails;
type ApplicationReceipt = OrganizationApplicationPdfData;
type ReviewData = { details: ApplicationDetails; documents: string[] };

const inputClass =
  "h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-400 dark:focus:ring-teal-500/20";

const textareaClass =
  "w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm leading-relaxed text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-400 dark:focus:ring-teal-500/20";

const labelClass =
  "grid gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 sm:text-[13px]";

function normalizePhone(value: string) {
  return value.replace(/[\s().-]/g, "");
}

function readApplicationDetails(
  form: FormData,
  phone: string
): ApplicationDetails {
  return {
    organizationName: String(form.get("organizationName") ?? "").trim(),
    category: String(form.get("category") ?? ""),
    contactName: String(form.get("contactName") ?? "").trim(),
    contactEmail: String(form.get("contactEmail") ?? "").trim(),
    contactPhone: normalizePhone(phone),
    address: String(form.get("address") ?? "").trim(),
    services: String(form.get("services") ?? "")
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean),
  };
}

export function OrganizationApplicationForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const personalStepRef = useRef<HTMLDivElement>(null);
  const organizationStepRef = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [reviewData, setReviewData] = useState<ReviewData | null>(null);
  const [status, setStatus] = useState<FormStatus>("idle");
  const [reference, setReference] = useState("");
  const [statusToken, setStatusToken] = useState("");
  const [pendingUpload, setPendingUpload] = useState<PendingUpload | null>(
    null
  );
  const [receipt, setReceipt] = useState<ApplicationReceipt | null>(null);
  const [isDownloadingReceipt, setIsDownloadingReceipt] = useState(false);
  const [receiptDownloadError, setReceiptDownloadError] = useState("");
  const [phone, setPhone] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpProof, setOtpProof] = useState("");
  const [otpStatus, setOtpStatus] = useState<OtpStatus>("idle");
  const [otpMessage, setOtpMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  function validateStepFields(container: HTMLDivElement | null) {
    const fields =
      container?.querySelectorAll<
        HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
      >("input:required, textarea:required, select:required");
    if (!fields) return false;
    for (const field of fields) {
      if (!field.checkValidity()) {
        field.reportValidity();
        return false;
      }
    }
    return true;
  }

  function continueToOrganization() {
    if (!validateStepFields(personalStepRef.current)) return;
    const form = formRef.current ? new FormData(formRef.current) : null;
    if (!form) return;
    if (
      String(form.get("password") ?? "") !==
      String(form.get("passwordConfirm") ?? "")
    ) {
      setStatus("error");
      setErrorMessage("The passwords do not match.");
      return;
    }
    if (otpStatus !== "verified" || !otpProof) {
      setOtpMessage("Verify your phone before continuing.");
      return;
    }
    setStatus("idle");
    setErrorMessage("");
    setStep(2);
  }

  function continueToReview() {
    if (!validateStepFields(organizationStepRef.current)) return;
    const form = formRef.current ? new FormData(formRef.current) : null;
    if (!form) return;
    const files = form
      .getAll("documents")
      .filter((value): value is File => value instanceof File && value.size > 0);
    if (files.length > 5 || files.some((file) => file.size > 4 * 1024 * 1024)) {
      setStatus("error");
      setErrorMessage("Attach up to five files, each no larger than 4 MB.");
      return;
    }
    setReviewData({
      details: readApplicationDetails(form, phone),
      documents: files.map((file) => file.name),
    });
    setStatus("idle");
    setErrorMessage("");
    setStep(3);
  }

  function resetVerification() {
    setPhone("");
    setOtpCode("");
    setOtpProof("");
    setOtpStatus("idle");
    setOtpMessage("");
  }

  async function sendVerificationCode() {
    const target = normalizePhone(phone);
    if (!/^\+[1-9]\d{7,14}$/.test(target)) {
      setOtpStatus("idle");
      setOtpMessage("Enter a valid phone number with country code first.");
      return;
    }
    setOtpStatus("sending");
    setOtpMessage("");
    setOtpProof("");
    try {
      const response = await fetch("/api/v1/auth/otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target, purpose: "register" }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.success) {
        setOtpStatus("idle");
        setOtpMessage(
          result?.error?.message ??
            "The verification code could not be sent. Please try again."
        );
        return;
      }
      setOtpStatus("sent");
      setOtpMessage(
        result.data?.delivery === "development-console"
          ? "Development code sent. Check the backend terminal."
          : "Verification code sent to your phone."
      );
    } catch {
      setOtpStatus("idle");
      setOtpMessage(
        "Unable to send the verification code. Check your connection and try again."
      );
    }
  }

  async function verifyPhone() {
    if (!/^\d{6}$/.test(otpCode)) {
      setOtpMessage("Enter the six-digit verification code.");
      return;
    }
    setOtpStatus("verifying");
    setOtpMessage("");
    try {
      const response = await fetch("/api/v1/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          target: normalizePhone(phone),
          purpose: "register",
          otp: otpCode,
        }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.success || !result.data?.proof) {
        setOtpStatus("sent");
        setOtpMessage(
          result?.error?.message ??
            "The verification code is invalid or expired."
        );
        return;
      }
      setOtpProof(result.data.proof as string);
      setOtpStatus("verified");
      setOtpMessage(
        "Phone verified. Use the same password for your HumanSafety account."
      );
    } catch {
      setOtpStatus("sent");
      setOtpMessage("Unable to verify the code. Please try again.");
    }
  }

  async function downloadReceipt() {
    if (!receipt || isDownloadingReceipt) return;
    setIsDownloadingReceipt(true);
    setReceiptDownloadError("");
    try {
      await downloadOrganizationApplicationPdf(receipt);
    } catch (error) {
      console.error(
        "Unable to generate the organization application PDF receipt.",
        error
      );
      setReceiptDownloadError(
        "Unable to generate the PDF receipt. Please try again and keep your reference and status code safe."
      );
    } finally {
      setIsDownloadingReceipt(false);
    }
  }

  function showReceipt(
    referenceValue: string,
    token: string,
    details: ApplicationDetails,
    documents: string[]
  ) {
    const submittedReceipt = {
      reference: referenceValue,
      statusToken: token,
      submittedAt: new Date().toLocaleString(),
      updatedAt: new Date().toLocaleString(),
      state: "pending",
      details,
      documents,
    };
    setReceipt(submittedReceipt);
    window.dispatchEvent(
      new CustomEvent("organization-application-receipt", {
        detail: { reference: referenceValue, statusToken: token },
      })
    );
    setStep(4);
  }

  async function uploadFiles(upload: PendingUpload) {
    for (let index = upload.nextIndex; index < upload.files.length; index += 1) {
      const data = new FormData();
      data.set("statusToken", upload.statusToken);
      data.set("file", upload.files[index]);
      try {
        const response = await fetch(
          `/api/v1/public/organization-applications/${upload.reference}/documents`,
          { method: "POST", body: data }
        );
        if (!response.ok) {
          const result = await response.json().catch(() => null);
          setPendingUpload({
            ...upload,
            nextIndex: index,
            errorMessage:
              result?.error?.message ??
              "The upload could not be completed.",
          });
          setStatus("partial");
          return;
        }
      } catch {
        setPendingUpload({
          ...upload,
          nextIndex: index,
          errorMessage:
            "Connection failed while uploading. Retry or skip this file.",
        });
        setStatus("partial");
        return;
      }
    }

    setPendingUpload(null);
    setStatus("success");
    setReference(upload.reference);
    setStatusToken(upload.statusToken);
    formRef.current?.reset();
    resetVerification();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const files = form
      .getAll("documents")
      .filter((value): value is File => value instanceof File && value.size > 0);
    if (files.length > 5 || files.some((file) => file.size > 4 * 1024 * 1024)) {
      setStatus("error");
      setErrorMessage("Attach up to five files, each no larger than 4 MB.");
      return;
    }
    const details = readApplicationDetails(form, phone);
    const password = String(form.get("password") ?? "");
    const passwordConfirm = String(form.get("passwordConfirm") ?? "");
    if (!otpProof) {
      setOtpMessage("Verify your phone before submitting the application.");
      return;
    }
    if (password !== passwordConfirm) {
      setStatus("error");
      setErrorMessage("The passwords do not match.");
      return;
    }
    if (form.get("declaration") !== "on") {
      setStatus("error");
      setErrorMessage(
        "Confirm the declaration before submitting your application."
      );
      return;
    }
    setStatus("loading");
    setErrorMessage("");

    const body = {
      ...details,
      declaration: form.get("declaration") === "on",
      password,
      proof: otpProof,
    };

    try {
      const response = await fetch("/api/v1/public/organization-applications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await response.json().catch(() => null);
      const application = result?.data as
        | { id?: string; statusToken?: string }
        | undefined;
      if (
        !response.ok ||
        !result?.success ||
        !application?.id ||
        !application.statusToken
      ) {
        setStatus("error");
        setErrorMessage(
          result?.error?.message ??
            "Check your details and connection, then try again."
        );
        if (result?.error?.code === "PROOF_INVALID") {
          setOtpProof("");
          setOtpStatus("sent");
          setOtpMessage("The verification expired. Verify your phone again.");
        }
        return;
      }

      setReference(application.id);
      setStatusToken(application.statusToken);
      showReceipt(
        application.id,
        application.statusToken,
        details,
        files.map((file) => file.name)
      );
      const upload = {
        reference: application.id,
        statusToken: application.statusToken,
        files,
        nextIndex: 0,
      };
      if (files.length) {
        await uploadFiles(upload);
      } else {
        setStatus("success");
        formElement.reset();
        resetVerification();
      }
    } catch {
      setStatus("error");
      setErrorMessage(
        "Unable to submit application. Check your connection and try again."
      );
    }
  }

  return (
    <form
      ref={formRef}
      id="organization-application-form"
      onSubmit={submit}
      className="space-y-5"
      aria-busy={status === "loading"}
      noValidate
    >
      {/* Step indicator */}
      <ol
        aria-label="Application steps"
        className="grid grid-cols-4 gap-2 rounded-xl border border-slate-200/80 bg-slate-50/80 p-2.5 dark:border-slate-800 dark:bg-slate-950/60"
      >
        {["Personal", "Organization", "Review", "Receipt"].map(
          (label, index) => {
            const number = index + 1;
            const current = step === number;
            const complete = step > number;
            return (
              <li
                key={label}
                aria-current={current ? "step" : undefined}
                className="min-w-0 text-center"
              >
                <span
                  className={`mx-auto flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold transition ${
                    current || complete
                      ? "bg-teal-700 text-white dark:bg-teal-600"
                      : "bg-slate-200/80 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                  }`}
                >
                  {complete ? <CheckCircle2 className="h-3.5 w-3.5" /> : number}
                </span>
                <span
                  className={`mt-1.5 block truncate text-[11px] font-semibold sm:text-xs ${
                    current
                      ? "text-teal-800 dark:text-teal-300"
                      : complete
                        ? "text-slate-700 dark:text-slate-300"
                        : "text-slate-500 dark:text-slate-400"
                  }`}
                >
                  {label}
                </span>
              </li>
            );
          }
        )}
      </ol>

      {status === "success" && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/80 p-4 dark:border-emerald-800/70 dark:bg-emerald-950/35"
        >
          <CheckCircle2
            className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400"
            aria-hidden="true"
          />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-emerald-950 dark:text-emerald-100 sm:text-sm">
              Application submitted successfully
            </p>
            <p className="mt-1 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300/90 sm:text-[13px]">
              Your information has been received for review. Submission does not
              mean that your organization has been verified.
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300/90 sm:text-[13px]">
              This application is linked to your verified HumanSafety account.
              After approval, sign in to the mobile app with this phone number and
              password to open the organization workspace.
            </p>
            <div className="mt-2.5 space-y-1 rounded-lg border border-emerald-200/70 bg-white/80 p-3 text-xs text-emerald-950 dark:border-emerald-800/50 dark:bg-slate-900/70 dark:text-emerald-100">
              <p>
                <strong>Reference:</strong>{" "}
                <code className="break-all font-mono text-[11px]">
                  {reference}
                </code>
              </p>
              <p>
                <strong>One-time status code:</strong>{" "}
                <code className="break-all font-mono text-[11px]">
                  {statusToken}
                </code>
              </p>
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-emerald-800 dark:text-emerald-300/80 sm:text-xs">
              Download the receipt to keep all submitted details and the
              one-time status code. Keep it private.
            </p>
            <div className="mt-3.5 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={downloadReceipt}
                disabled={isDownloadingReceipt}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-800 px-3.5 text-xs font-medium text-white transition hover:bg-emerald-900 disabled:cursor-wait disabled:opacity-70 dark:bg-emerald-700 dark:hover:bg-emerald-600 sm:text-[13px]"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                {isDownloadingReceipt
                  ? "Preparing PDF..."
                  : "Download application receipt (PDF)"}
              </button>
              <a
                href="#application-status"
                className="inline-flex h-9 items-center rounded-lg border border-emerald-700/60 bg-white/70 px-3.5 text-xs font-medium text-emerald-900 transition hover:bg-emerald-100 dark:border-emerald-700 dark:bg-slate-900/60 dark:text-emerald-200 dark:hover:bg-emerald-950/60 sm:text-[13px]"
              >
                Check status on this page
              </a>
            </div>
            {receiptDownloadError && (
              <p
                role="alert"
                className="mt-2.5 text-xs font-medium text-red-700 dark:text-red-300"
              >
                {receiptDownloadError}
              </p>
            )}
          </div>
        </div>
      )}

      {status === "partial" && pendingUpload && (
        <div
          role="alert"
          aria-live="assertive"
          className="rounded-xl border border-amber-200 bg-amber-50/80 p-4 text-xs text-amber-950 dark:border-amber-800/70 dark:bg-amber-950/35 dark:text-amber-100 sm:text-[13px]"
        >
          <p className="font-bold">
            Application submitted; some documents still need uploading.
          </p>
          <p className="mt-1 leading-relaxed">
            Your reference is{" "}
            <code className="break-all font-mono text-[11px]">
              {pendingUpload.reference}
            </code>
            ; your one-time status code is{" "}
            <code className="break-all font-mono text-[11px]">
              {pendingUpload.statusToken}
            </code>
            . Save both values.
          </p>
          {pendingUpload.errorMessage && (
            <p className="mt-1.5 font-medium text-amber-900 dark:text-amber-200">
              {pendingUpload.errorMessage}
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={downloadReceipt}
              disabled={isDownloadingReceipt}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-amber-400 bg-white/80 px-3 text-xs font-medium text-amber-950 transition hover:bg-amber-100 disabled:cursor-wait disabled:opacity-70 dark:border-amber-700 dark:bg-slate-900 dark:text-amber-200 dark:hover:bg-amber-950"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              {isDownloadingReceipt ? "Preparing PDF..." : "Download receipt (PDF)"}
            </button>
            <button
              type="button"
              onClick={() => {
                setStatus("loading");
                void uploadFiles({ ...pendingUpload, errorMessage: undefined });
              }}
              className="inline-flex h-9 items-center rounded-lg border border-amber-400 bg-white/80 px-3 text-xs font-medium text-amber-950 transition hover:bg-amber-100 dark:border-amber-700 dark:bg-slate-900 dark:text-amber-200 dark:hover:bg-amber-950"
            >
              Retry document uploads
            </button>
            <button
              type="button"
              onClick={() => {
                setStatus("loading");
                void uploadFiles({
                  ...pendingUpload,
                  nextIndex: pendingUpload.nextIndex + 1,
                  errorMessage: undefined,
                });
              }}
              className="inline-flex h-9 items-center rounded-lg border border-amber-400 bg-white/80 px-3 text-xs font-medium text-amber-950 transition hover:bg-amber-100 dark:border-amber-700 dark:bg-slate-900 dark:text-amber-200 dark:hover:bg-amber-950"
            >
              Skip this file
            </button>
          </div>
          {receiptDownloadError && (
            <p
              role="alert"
              className="mt-2.5 text-xs font-medium text-red-700 dark:text-red-300"
            >
              {receiptDownloadError}
            </p>
          )}
        </div>
      )}

      {status === "error" && (
        <div
          role="alert"
          aria-live="assertive"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50/80 p-4 dark:border-red-800/70 dark:bg-red-950/40"
        >
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-red-700 dark:text-red-400"
            aria-hidden="true"
          />
          <div>
            <p className="text-xs font-bold text-red-950 dark:text-red-200 sm:text-sm">
              Unable to submit application
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-red-800 dark:text-red-200/85 sm:text-[13px]">
              {errorMessage ||
                "Check your details and connection, then try again."}
            </p>
          </div>
        </div>
      )}

      {step === 4 && status === "loading" && (
        <p
          role="status"
          aria-live="polite"
          className="flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50/80 p-3.5 text-xs font-medium text-teal-900 dark:border-teal-800/70 dark:bg-teal-950/35 dark:text-teal-200 sm:text-[13px]"
        >
          <LoaderCircle className="h-4 w-4 animate-spin" />
          Application received. Finishing document uploads...
        </p>
      )}

      <fieldset
        hidden={step === 4}
        disabled={status === "loading" || status === "partial"}
        className="space-y-4"
      >
        {/* Step 2: Organization */}
        <div ref={organizationStepRef} hidden={step !== 2} className="space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-2.5 dark:border-slate-800">
            <Building2
              className="h-4 w-4 text-teal-700 dark:text-teal-400"
              aria-hidden="true"
            />
            <h3 className="text-sm font-semibold text-slate-950 dark:text-white">
              Step 2 · Organization information
            </h3>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className={`${labelClass} sm:col-span-2`}>
              <span>
                Organization name{" "}
                <span className="text-red-600 dark:text-red-400">*</span>
              </span>
              <input
                name="organizationName"
                required
                maxLength={200}
                autoComplete="organization"
                placeholder="Enter registered or operating name"
                className={inputClass}
              />
            </label>

            <label className={`${labelClass} sm:col-span-2`}>
              <span>Supporting documents</span>
              <input
                type="file"
                name="documents"
                multiple
                accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-700 outline-none transition file:mr-3 file:rounded-md file:border-0 file:bg-teal-50 file:px-2.5 file:py-1 file:text-xs file:font-semibold file:text-teal-800 hover:file:bg-teal-100 focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:file:bg-teal-950 dark:file:text-teal-300 dark:hover:file:bg-teal-900"
              />
              <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400 sm:text-xs">
                Optional. Up to five files, 4 MB each. Files are scanned before
                private storage.
              </span>
            </label>

            <label className={`${labelClass} sm:col-span-2`}>
              <span>
                Organization category{" "}
                <span className="text-red-600 dark:text-red-400">*</span>
              </span>
              <select
                name="category"
                required
                defaultValue=""
                className={inputClass}
              >
                <option value="" disabled>
                  Select a category
                </option>
                <option value="hospital-clinic">Hospital or clinic</option>
                <option value="ambulance">Ambulance provider</option>
                <option value="police-help-desk">Police or help desk</option>
                <option value="petrol-support">Petrol or support point</option>
                <option value="other">Other approved organization</option>
              </select>
            </label>

            <label className={`${labelClass} sm:col-span-2`}>
              <span>
                Organization address{" "}
                <span className="text-red-600 dark:text-red-400">*</span>
              </span>
              <textarea
                name="address"
                required
                rows={3}
                maxLength={500}
                autoComplete="street-address"
                placeholder="Enter the complete organization address"
                className={textareaClass}
              />
            </label>

            <label className={`${labelClass} sm:col-span-2`}>
              <span>Services offered</span>
              <textarea
                name="services"
                rows={3}
                maxLength={1000}
                placeholder="Describe services, separated by commas"
                className={textareaClass}
              />
              <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400 sm:text-xs">
                Example: Emergency care, general consultation, first aid
              </span>
            </label>
          </div>
        </div>

        {/* Step 1: Personal */}
        <div ref={personalStepRef} hidden={step !== 1} className="space-y-4">
          <div className="border-b border-slate-100 pb-2.5 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-950 dark:text-white">
              Step 1 · Your personal details
            </h3>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className={labelClass}>
              <span>
                Contact name{" "}
                <span className="text-red-600 dark:text-red-400">*</span>
              </span>
              <input
                name="contactName"
                required
                maxLength={100}
                autoComplete="name"
                placeholder="Full name"
                className={inputClass}
              />
            </label>

            <label className={labelClass}>
              <span>
                Contact phone{" "}
                <span className="text-red-600 dark:text-red-400">*</span>
              </span>
              <input
                type="tel"
                name="contactPhone"
                required
                minLength={8}
                maxLength={20}
                autoComplete="tel"
                value={phone}
                onChange={(event) => {
                  setPhone(event.target.value.trim());
                  setOtpCode("");
                  setOtpProof("");
                  setOtpStatus("idle");
                  setOtpMessage("");
                }}
                placeholder="+91 98765 43210"
                className={inputClass}
              />
            </label>

            <label className={`${labelClass} sm:col-span-2`}>
              <span>
                Contact email{" "}
                <span className="text-red-600 dark:text-red-400">*</span>
              </span>
              <input
                type="email"
                name="contactEmail"
                required
                maxLength={200}
                autoComplete="email"
                placeholder="name@organization.com"
                className={inputClass}
              />
            </label>
          </div>

          <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/50">
            <h3 className="text-sm font-semibold text-slate-950 dark:text-white">
              HumanSafety account
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
              Use your existing HumanSafety password, or choose one for your new
              account. You can later use it to sign in to the mobile app.
            </p>

            <div className="mt-3.5 grid gap-4 sm:grid-cols-2">
              <label className={labelClass}>
                <span>
                  Account password{" "}
                  <span className="text-red-600 dark:text-red-400">*</span>
                </span>
                <input
                  name="password"
                  type="password"
                  required
                  minLength={8}
                  maxLength={128}
                  autoComplete="new-password"
                  className={inputClass}
                />
                <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400">
                  At least 8 characters.
                </span>
              </label>

              <label className={labelClass}>
                <span>
                  Confirm password{" "}
                  <span className="text-red-600 dark:text-red-400">*</span>
                </span>
                <input
                  name="passwordConfirm"
                  type="password"
                  required
                  minLength={8}
                  maxLength={128}
                  autoComplete="new-password"
                  className={inputClass}
                />
              </label>

              <div className="sm:col-span-2">
                {otpStatus !== "verified" ? (
                  <div className="flex flex-wrap items-end gap-2.5">
                    {otpStatus === "sent" || otpStatus === "verifying" ? (
                      <label className={`${labelClass} min-w-44 flex-1`}>
                        <span>Six-digit phone verification code</span>
                        <input
                          type="text"
                          inputMode="numeric"
                          autoComplete="one-time-code"
                          value={otpCode}
                          onChange={(event) => {
                            setOtpCode(
                              event.target.value.replace(/\D/g, "").slice(0, 6)
                            );
                            setOtpProof("");
                          }}
                          maxLength={6}
                          placeholder="000000"
                          className={inputClass}
                        />
                      </label>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => {
                        void sendVerificationCode();
                      }}
                      disabled={
                        otpStatus === "sending" || otpStatus === "verifying"
                      }
                      className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-teal-700 bg-white px-3.5 text-xs font-medium text-teal-800 transition hover:bg-teal-50 disabled:opacity-60 dark:border-teal-600 dark:bg-slate-900 dark:text-teal-300 dark:hover:bg-teal-950/70 sm:text-[13px]"
                    >
                      {otpStatus === "sending" ? (
                        <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                      ) : null}
                      {otpStatus === "sent"
                        ? "Resend code"
                        : "Send verification code"}
                    </button>
                    {otpStatus === "sent" || otpStatus === "verifying" ? (
                      <button
                        type="button"
                        onClick={() => {
                          void verifyPhone();
                        }}
                        disabled={otpStatus === "verifying"}
                        className="inline-flex h-10 items-center rounded-lg bg-slate-900 px-3.5 text-xs font-medium text-white transition hover:bg-slate-800 disabled:opacity-60 dark:bg-teal-600 dark:hover:bg-teal-500 sm:text-[13px]"
                      >
                        {otpStatus === "verifying"
                          ? "Verifying..."
                          : "Verify phone"}
                      </button>
                    ) : null}
                  </div>
                ) : null}
                {otpMessage ? (
                  <p
                    role="status"
                    aria-live="polite"
                    className={`mt-2 text-xs font-medium sm:text-[13px] ${
                      otpStatus === "verified"
                        ? "text-emerald-700 dark:text-emerald-400"
                        : "text-slate-600 dark:text-slate-300"
                    }`}
                  >
                    {otpMessage}
                  </p>
                ) : null}
                {otpStatus !== "verified" ? (
                  <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                    Verify your phone before submitting. If the code expires,
                    request another one.
                  </p>
                ) : null}
              </div>
            </div>
          </div>
        </div>

        {/* Step 3: Review */}
        <div hidden={step !== 3} className="space-y-4">
          <section
            aria-labelledby="application-review-heading"
            className="rounded-xl border border-slate-200/90 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60 sm:p-5"
          >
            <div className="flex items-center gap-2">
              <ClipboardCheck
                className="h-4 w-4 text-teal-700 dark:text-teal-400"
                aria-hidden="true"
              />
              <h3
                id="application-review-heading"
                className="text-sm font-bold text-slate-950 dark:text-white sm:text-base"
              >
                Step 3 · Review your application
              </h3>
            </div>
            <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 sm:text-[13px]">
              Check every detail before submitting. Use Back to make changes.
            </p>
            {reviewData && (
              <dl className="mt-4 grid gap-3.5 sm:grid-cols-2">
                {[
                  ["Contact name", reviewData.details.contactName],
                  ["Phone", reviewData.details.contactPhone],
                  ["Email", reviewData.details.contactEmail],
                  ["Organization", reviewData.details.organizationName],
                  ["Category", reviewData.details.category],
                  ["Address", reviewData.details.address],
                  [
                    "Services",
                    reviewData.details.services.join(", ") || "Not provided",
                  ],
                  ["Documents", reviewData.documents.join(", ") || "None"],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="min-w-0 rounded-lg border border-slate-200/70 bg-white px-3 py-2 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {label}
                    </dt>
                    <dd className="mt-0.5 break-words text-xs font-medium text-slate-900 dark:text-slate-100 sm:text-[13px]">
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>
            )}
          </section>

          <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
            <label className="flex cursor-pointer items-start gap-2.5">
              <input
                type="checkbox"
                name="declaration"
                required
                className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 accent-teal-700 dark:border-slate-700 dark:accent-teal-500"
              />
              <span className="text-xs leading-relaxed text-slate-600 dark:text-slate-300 sm:text-[13px]">
                I confirm that I am authorized to submit this information and
                that the details provided are accurate to the best of my
                knowledge. I understand that submission is subject to internal
                review and does not guarantee approval.
                <span className="text-red-600 dark:text-red-400"> *</span>
              </span>
            </label>
          </div>
        </div>
      </fieldset>

      {step < 4 && (
        <div className="flex flex-col-reverse gap-2.5 border-t border-slate-100 pt-4 dark:border-slate-800 sm:flex-row sm:justify-between">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => {
                setStatus("idle");
                setErrorMessage("");
                setStep(step === 3 ? 2 : 1);
              }}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 text-xs font-medium text-slate-700 transition hover:border-teal-600 hover:text-teal-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-teal-500 dark:hover:text-teal-300 sm:text-sm"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back
            </button>
          ) : (
            <span />
          )}
          {step === 1 && (
            <button
              type="button"
              onClick={continueToOrganization}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-4 text-xs font-medium text-white transition hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 sm:text-sm"
            >
              Continue to organization details
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          {step === 2 && (
            <button
              type="button"
              onClick={continueToReview}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-4 text-xs font-medium text-white transition hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 sm:text-sm"
            >
              Review application
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          {step === 3 && (
            <button
              type="submit"
              disabled={status === "loading" || status === "partial"}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-4 text-xs font-medium text-white transition hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-teal-600 dark:hover:bg-teal-500 sm:text-sm"
            >
              {status === "loading" ? (
                <>
                  <LoaderCircle className="h-4 w-4 animate-spin" />
                  Submitting application...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" aria-hidden="true" />
                  Submit application
                </>
              )}
            </button>
          )}
        </div>
      )}

      {step === 1 && (
        <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400 sm:text-xs">
          Your password is only used to create or verify your HumanSafety
          account; it is never included in the application or receipt. Submit
          only information necessary for review.
        </p>
      )}
    </form>
  );
}