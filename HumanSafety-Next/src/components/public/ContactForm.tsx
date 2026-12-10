
"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  LoaderCircle,
  Send,
} from "lucide-react";

type FormStatus = "idle" | "loading" | "success" | "error";

const inputClass =
  "h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:border-blue-400";

const labelClass =
  "grid gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300";

export function ContactForm() {
  const [status, setStatus] = useState<FormStatus>("idle");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const formElement = event.currentTarget;
    const form = new FormData(formElement);

    const body = {
      name: String(form.get("name") ?? "").trim(),
      emailOrPhone: String(form.get("emailOrPhone") ?? "").trim(),
      subject: String(form.get("subject") ?? "").trim(),
      message: String(form.get("message") ?? "").trim(),
      consent: form.get("consent") === "on",
    };

    setStatus("loading");

    try {
      const response = await fetch("/api/v1/public/contact", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(body),
      });

      const result = await response.json().catch(() => null);

      if (!response.ok || !result?.success) {
        setStatus("error");
        return;
      }

      formElement.reset();
      setStatus("success");
    } catch {
      setStatus("error");
    }
  }

  return (
    <form
      onSubmit={submit}
      className="space-y-4"
      aria-busy={status === "loading"}
    >
      {/* Submission feedback */}
      {status === "success" && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-start gap-2.5 rounded-lg border border-blue-200 bg-blue-50 p-3 dark:border-blue-900 dark:bg-blue-950/40"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
          <div>
            <p className="text-sm font-semibold text-blue-900 dark:text-blue-200">
              Message sent successfully
            </p>
            <p className="mt-0.5 text-xs text-blue-800 dark:text-blue-300">
              Your enquiry has been received. Our team will review it.
            </p>
          </div>
        </div>
      )}

      {status === "error" && (
        <div
          role="alert"
          aria-live="assertive"
          className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 dark:border-red-900 dark:bg-red-950/40"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
          <div>
            <p className="text-sm font-semibold text-red-900 dark:text-red-200">
              Unable to send your message
            </p>
            <p className="mt-0.5 text-xs text-red-800 dark:text-red-300">
              Please check your details and connection, then try again.
            </p>
          </div>
        </div>
      )}

      {/* Form fields */}
      <fieldset
        disabled={status === "loading"}
        className="space-y-3.5 disabled:opacity-70"
      >
        <div className="grid gap-3.5 sm:grid-cols-2">
          <label className={labelClass}>
            Full name <span className="text-red-500">*</span>
            <input
              name="name"
              required
              minLength={2}
              maxLength={100}
              autoComplete="name"
              placeholder="Enter your name"
              className={inputClass}
            />
          </label>

          <label className={labelClass}>
            Email or phone <span className="text-red-500">*</span>
            <input
              name="emailOrPhone"
              type="text"
              required
              minLength={5}
              maxLength={200}
              autoComplete="on"
              placeholder="Email address or phone"
              className={inputClass}
            />
          </label>
        </div>

        <label className={labelClass}>
          Subject <span className="text-red-500">*</span>
          <input
            name="subject"
            required
            minLength={3}
            maxLength={150}
            placeholder="Enter enquiry subject"
            className={inputClass}
          />
        </label>

        <label className={labelClass}>
          Message <span className="text-red-500">*</span>
          <textarea
            name="message"
            required
            minLength={10}
            maxLength={5000}
            rows={4}
            placeholder="How can we help you?"
            className="w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm leading-relaxed text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:focus:border-blue-400"
          />
          <span className="text-[11px] font-normal text-slate-500">
            Do not include passwords, OTPs or sensitive personal information.
          </span>
        </label>

        <label className="flex cursor-pointer items-start gap-2.5">
          <input
            type="checkbox"
            name="consent"
            required
            className="mt-0.5 h-4 w-4 shrink-0 accent-blue-600"
          />
          <span className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            I consent to HumanSafety using these details to process and
            respond to my enquiry. <span className="text-red-500">*</span>
          </span>
        </label>
      </fieldset>

      {/* Submit */}
      <button
        type="submit"
        disabled={status === "loading"}
        className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
      >
        {status === "loading" ? (
          <>
            <LoaderCircle className="h-4 w-4 animate-spin" />
            Sending...
          </>
        ) : (
          <>
            <Send className="h-4 w-4" />
            Send message
          </>
        )}
      </button>
    </form>
  );
}
