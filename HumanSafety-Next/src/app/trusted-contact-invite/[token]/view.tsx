
"use client";

import { useEffect, useState } from "react";

type InviteDetails = {
  recipientName: string;
  invitedBy: string;
  relationship: string;
  state: string;
  expiresAt?: string;
};

export default function TrustedContactInvitationView({
  token,
}: {
  token: string;
}) {
  const [invite, setInvite] = useState<InviteDetails | null>(null);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState<
    "success" | "error" | ""
  >("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;

    void fetch(
      `/api/v1/public/trusted-contact-invite/${encodeURIComponent(token)}`,
      { cache: "no-store" }
    )
      .then(async (response) => {
        const body = await response.json();

        if (!response.ok || !body.success) {
          throw new Error(
            "This invitation link is invalid or has expired."
          );
        }

        if (active) {
          setInvite(body.data as InviteDetails);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setMessage(
            error instanceof Error
              ? error.message
              : "Could not load this invitation."
          );
          setMessageType("error");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token]);

  const answer = async (
    responseValue: "accepted" | "declined"
  ) => {
    if (submitting) return;

    setSubmitting(true);
    setMessage("");
    setMessageType("");

    try {
      const response = await fetch(
        `/api/v1/public/trusted-contact-invite/${encodeURIComponent(token)}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({ response: responseValue }),
        }
      );

      const body = await response.json();

      if (!response.ok || !body.success) {
        throw new Error(
          body.error?.message ?? "Could not update this invitation."
        );
      }

      setInvite((current) =>
        current
          ? { ...current, state: responseValue }
          : current
      );

      setMessage(
        responseValue === "accepted"
          ? "You accepted the invitation. You may now receive safety alerts from this person."
          : "You declined the invitation. No safety alerts will be sent."
      );

      setMessageType("success");
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not update this invitation."
      );
      setMessageType("error");
    } finally {
      setSubmitting(false);
    }
  };

  const canAnswer =
    invite?.state === "invited" || invite?.state === "active";

  const answered =
    invite?.state === "accepted" ||
    invite?.state === "declined";

  const expired = invite?.expiresAt
    ? new Date(invite.expiresAt).getTime() <= Date.now()
    : false;

  const statusLabel = invite?.state === "accepted"
    ? "Accepted"
    : invite?.state === "declined"
      ? "Declined"
      : expired
        ? "Expired"
        : canAnswer
          ? "Awaiting response"
          : invite?.state ?? "Unknown";

  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-slate-50 px-4 py-10 text-slate-900 dark:bg-[#0c1220] dark:text-slate-100 sm:px-6">

      {/* Background decoration */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-32 -top-32 h-80 w-80 rounded-full bg-blue-200/40 blur-3xl dark:bg-blue-600/10"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-32 -right-32 h-80 w-80 rounded-full bg-blue-200/40 blur-3xl dark:bg-blue-600/10"
      />

      <section className="relative w-full max-w-lg overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-200/60 dark:border-slate-800 dark:bg-slate-900 dark:shadow-black/20">

        {/* Brand header */}
        <div className="border-b border-slate-100 bg-gradient-to-br from-blue-700 to-blue-900 px-6 py-7 text-white sm:px-8">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold tracking-wide">
                HumanSafety
              </p>
              <p className="mt-1 text-xs text-blue-100">
                Trusted people. Better preparedness.
              </p>
            </div>

            <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/20 bg-white/10">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                className="h-6 w-6"
                stroke="currentColor"
                strokeWidth="1.8"
                aria-hidden="true"
              >
                <path
                  d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="m9 12 2 2 4-4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          </div>

          <div className="mt-8">
            <span className="inline-flex items-center rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium text-blue-50">
              Personal invitation
            </span>

            <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
              Trusted contact invitation
            </h1>

            <p className="mt-2 max-w-sm text-sm leading-6 text-blue-100">
              Someone wants to add you to their trusted safety circle.
            </p>
          </div>
        </div>

        <div className="p-6 sm:p-8">

          {/* Loading state */}
          {loading && (
            <div
              className="flex flex-col items-center py-12 text-center"
              role="status"
            >
              <div className="h-11 w-11 animate-spin rounded-full border-4 border-blue-100 border-t-blue-600 dark:border-slate-700 dark:border-t-blue-400" />

              <p className="mt-5 text-sm font-semibold">
                Loading invitation
              </p>

              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Please wait while we verify your invitation.
              </p>
            </div>
          )}

          {/* Invitation error */}
          {!loading && !invite && (
            <div className="py-7 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-50 text-3xl dark:bg-amber-400/10">
                ⚠️
              </div>

              <h2 className="mt-5 text-lg font-bold">
                Invitation unavailable
              </h2>

              <p
                role="alert"
                className="mx-auto mt-2 max-w-sm text-sm leading-6 text-slate-600 dark:text-slate-400"
              >
                {message || "This invitation could not be loaded."}
              </p>

              <p className="mt-5 text-xs text-slate-500 dark:text-slate-500">
                Please ask the sender for a new invitation link.
              </p>
            </div>
          )}

          {/* Invitation details */}
          {!loading && invite && (
            <>
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  Invitation details
                </p>

                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    invite.state === "accepted"
                      ? "bg-blue-50 text-blue-700 dark:bg-blue-400/10 dark:text-blue-300"
                      : invite.state === "declined" || expired
                        ? "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                        : "bg-amber-50 text-amber-700 dark:bg-amber-400/10 dark:text-amber-300"
                  }`}
                >
                  {statusLabel}
                </span>
              </div>

              <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800">

                <div className="flex items-center gap-4 bg-blue-50/70 p-4 dark:bg-blue-950/20">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-lg font-bold text-blue-700 dark:bg-blue-900/50 dark:text-blue-300">
                    {invite.invitedBy?.charAt(0)?.toUpperCase() || "H"}
                  </div>

                  <div className="min-w-0">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Invited by
                    </p>
                    <p className="truncate font-semibold text-slate-900 dark:text-white">
                      {invite.invitedBy}
                    </p>
                  </div>
                </div>

                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  <div className="flex items-center justify-between gap-4 p-4">
                    <span className="text-sm text-slate-500 dark:text-slate-400">
                      Your name
                    </span>
                    <span className="text-right text-sm font-semibold">
                      {invite.recipientName}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-4 p-4">
                    <span className="text-sm text-slate-500 dark:text-slate-400">
                      Relationship
                    </span>
                    <span className="text-right text-sm font-semibold">
                      {invite.relationship}
                    </span>
                  </div>

                  {invite.expiresAt && (
                    <div className="flex items-center justify-between gap-4 p-4">
                      <span className="text-sm text-slate-500 dark:text-slate-400">
                        Expires
                      </span>
                      <span className="text-right text-xs font-medium text-slate-700 dark:text-slate-300">
                        {new Date(invite.expiresAt).toLocaleString()}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Explanation */}
              <div className="mt-5 rounded-xl border border-blue-100 bg-blue-50/60 p-4 dark:border-blue-900/40 dark:bg-blue-950/20">
                <div className="flex gap-3">
                  <span className="text-lg" aria-hidden="true">
                    🔐
                  </span>

                  <p className="text-sm leading-6 text-slate-700 dark:text-slate-300">
                    Accept only if you know this person and agree to
                    receive their safety alerts by email. You can
                    decline without affecting your account.
                  </p>
                </div>
              </div>

              {/* Feedback */}
              {message && (
                <div
                  role={messageType === "error" ? "alert" : "status"}
                  aria-live="polite"
                  className={`mt-5 rounded-xl border p-4 text-sm leading-6 ${
                    messageType === "success"
                      ? "border-blue-200 bg-blue-50 text-blue-800 dark:border-blue-900 dark:bg-blue-950/30 dark:text-blue-200"
                      : "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-200"
                  }`}
                >
                  <div className="flex gap-2">
                    <span aria-hidden="true">
                      {messageType === "success" ? "✓" : "!"}
                    </span>
                    <p>{message}</p>
                  </div>
                </div>
              )}

              {/* Accept / decline actions */}
              {canAnswer && !answered && !expired && (
                <div className="mt-6 space-y-3">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void answer("accepted")}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-700 px-5 py-3.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-300 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500 dark:focus-visible:ring-blue-900"
                  >
                    {submitting ? (
                      <>
                        <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                        Processing...
                      </>
                    ) : (
                      <>
                        Accept invitation
                        <span aria-hidden="true">→</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void answer("declined")}
                    className="w-full rounded-xl border border-slate-200 bg-white px-5 py-3.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-200 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    Decline invitation
                  </button>
                </div>
              )}

              {/* Final status */}
              {(answered || expired) && (
                <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4 text-center dark:border-slate-800 dark:bg-slate-800/50">
                  <div className="text-2xl" aria-hidden="true">
                    {invite.state === "accepted"
                      ? "✓"
                      : invite.state === "declined"
                        ? "—"
                        : "⏱"}
                  </div>

                  <p className="mt-2 text-sm font-bold text-slate-900 dark:text-white">
                    {invite.state === "accepted"
                      ? "Invitation accepted"
                      : invite.state === "declined"
                        ? "Invitation declined"
                        : "Invitation expired"}
                  </p>

                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {invite.state === "accepted"
                      ? "You can now receive safety alerts from this person."
                      : invite.state === "declined"
                        ? "No safety alerts will be sent."
                        : "Ask the sender for a new invitation."}
                  </p>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-slate-100 bg-slate-50 px-6 py-4 text-center dark:border-slate-800 dark:bg-slate-950/40">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            HumanSafety · Trusted connections, with your consent.
          </p>
        </div>
      </section>
    </main>
  );
}
