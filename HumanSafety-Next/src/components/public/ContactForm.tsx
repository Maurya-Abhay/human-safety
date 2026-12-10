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
  "h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-400 dark:focus:ring-teal-500/20";

const labelClass =
  "grid gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 sm:text-[13px]";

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
        },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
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
      {status === "success" && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50/80 p-3.5 dark:border-emerald-800/70 dark:bg-emerald-950/35"
        >
          <CheckCircle2
            className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400"
            aria-hidden="true"
          />
          <div>
            <p className="text-xs font-semibold text-emerald-950 dark:text-emerald-100 sm:text-sm">
              Message submitted successfully
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-emerald-800 dark:text-emerald-300/85">
              Your message has been received by the contact system. This does
              not guarantee an immediate response.
            </p>
          </div>
        </div>
      )}

      {status === "error" && (
        <div
          role="alert"
          aria-live="assertive"
          className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50/80 p-3.5 dark:border-red-800/70 dark:bg-red-950/40"
        >
          <AlertCircle
            className="mt-0.5 h-4 w-4 shrink-0 text-red-700 dark:text-red-400"
            aria-hidden="true"
          />
          <div>
            <p className="text-xs font-semibold text-red-950 dark:text-red-200 sm:text-sm">
              Unable to send your message
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-red-800 dark:text-red-200/85">
              Please check your details and internet connection, then try again.
              Your submission has not been confirmed.
            </p>
          </div>
        </div>
      )}

      <fieldset disabled={status === "loading"} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelClass}>
            <span>
              Full name <span className="text-red-600 dark:text-red-400">*</span>
            </span>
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
            <span>
              Email or phone{" "}
              <span className="text-red-600 dark:text-red-400">*</span>
            </span>
            <input
              name="emailOrPhone"
              type="text"
              required
              minLength={5}
              maxLength={200}
              autoComplete="on"
              placeholder="Enter your email address or phone number"
              className={inputClass}
            />
          </label>
        </div>

        <label className={labelClass}>
          <span>
            Subject <span className="text-red-600 dark:text-red-400">*</span>
          </span>
          <input
            name="subject"
            required
            minLength={3}
            maxLength={150}
            placeholder="What is your enquiry about?"
            className={inputClass}
          />
        </label>

        <label className={labelClass}>
          <span>
            Message <span className="text-red-600 dark:text-red-400">*</span>
          </span>
          <textarea
            name="message"
            required
            minLength={10}
            maxLength={5000}
            rows={4}
            placeholder="Write your message here..."
            className="w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm leading-relaxed text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-400 dark:focus:ring-teal-500/20"
          />
          <span className="text-[11px] font-normal text-slate-500 dark:text-slate-400 sm:text-xs">
            Please do not include passwords, OTPs or unnecessary sensitive
            personal information.
          </span>
        </label>

        <label className="flex cursor-pointer items-start gap-2.5 pt-0.5">
          <input
            type="checkbox"
            name="consent"
            required
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 accent-teal-700 dark:border-slate-700 dark:accent-teal-500"
          />
          <span className="text-xs leading-relaxed text-slate-600 dark:text-slate-300 sm:text-[13px]">
            I consent to HumanSafety using these details to process and respond
            to my enquiry.
            <span className="text-red-600 dark:text-red-400"> *</span>
          </span>
        </label>
      </fieldset>

      <button
        type="submit"
        disabled={status === "loading"}
        className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 text-sm font-medium text-white transition hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-teal-600 dark:hover:bg-teal-500 sm:w-auto"
      >
        {status === "loading" ? (
          <>
            <LoaderCircle className="h-4 w-4 animate-spin" />
            Sending message...
          </>
        ) : (
          <>
            <Send className="h-4 w-4" aria-hidden="true" />
            Send message
          </>
        )}
      </button>
    </form>
  );
}