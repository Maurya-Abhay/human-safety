"use client";

import { useEffect, useState } from "react";

type InviteDetails = { recipientName: string; invitedBy: string; relationship: string; state: string; expiresAt?: string };

export default function TrustedContactInvitationView({ token }: { token: string }) {
  const [invite, setInvite] = useState<InviteDetails | null>(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    void fetch(`/api/v1/public/trusted-contact-invite/${encodeURIComponent(token)}`, { cache: "no-store" })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok || !body.success) throw new Error("This invitation link is invalid or has expired.");
        if (active) setInvite(body.data as InviteDetails);
      })
      .catch((error: unknown) => {
        if (active) setMessage(error instanceof Error ? error.message : "Could not load this invitation.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [token]);

  const answer = async (responseValue: "accepted" | "declined") => {
    setSubmitting(true);
    setMessage("");
    try {
      const response = await fetch(`/api/v1/public/trusted-contact-invite/${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ response: responseValue }),
      });
      const body = await response.json();
      if (!response.ok || !body.success) throw new Error(body.error?.message ?? "Could not update this invitation.");
      setInvite((current) => current ? { ...current, state: responseValue } : current);
      setMessage(responseValue === "accepted" ? "You accepted the invitation. You may now receive safety alerts from this person." : "You declined the invitation. No safety alerts will be sent.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not update this invitation.");
    } finally {
      setSubmitting(false);
    }
  };

  const canAnswer = invite?.state === "invited" || invite?.state === "active";
  const answered = invite?.state === "accepted" || invite?.state === "declined";
  return (
    <main className="min-h-dvh bg-slate-950 px-4 py-10 text-slate-100">
      <section className="mx-auto w-full max-w-xl rounded-3xl border border-white/10 bg-slate-900 p-6 shadow-2xl sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-teal-300">HumanSafety</p>
        <h1 className="mt-2 text-2xl font-bold">Trusted contact invitation</h1>
        {loading ? <p className="py-8 text-slate-300">Loading invitation…</p> : null}
        {message && !invite ? <p role="alert" className="mt-5 rounded-xl bg-amber-400/10 p-4 text-amber-100">{message}</p> : null}
        {invite ? <>
          <div className="mt-5 space-y-3 rounded-xl bg-slate-800 p-4">
            <p><span className="text-slate-400">Invited by:</span> {invite.invitedBy}</p>
            <p><span className="text-slate-400">Your name:</span> {invite.recipientName}</p>
            <p><span className="text-slate-400">Relationship:</span> {invite.relationship}</p>
            {invite.expiresAt ? <p className="text-sm text-slate-400">Expires: {new Date(invite.expiresAt).toLocaleString()}</p> : null}
          </div>
          <p className="mt-4 text-sm leading-6 text-slate-300">Accept only if you know this person and agree to receive their safety alerts by email. You can decline without affecting your account.</p>
          {message ? <p role="status" className="mt-4 rounded-xl bg-teal-400/10 p-4 text-teal-100">{message}</p> : null}
          {canAnswer && !answered ? <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <button type="button" disabled={submitting} onClick={() => void answer("accepted")} className="rounded-lg bg-teal-500 px-4 py-3 font-semibold text-white disabled:opacity-50">Accept invitation</button>
            <button type="button" disabled={submitting} onClick={() => void answer("declined")} className="rounded-lg border border-white/20 px-4 py-3 font-semibold text-slate-100 disabled:opacity-50">Decline</button>
          </div> : null}
          {answered ? <p className="mt-5 font-semibold">{invite.state === "accepted" ? "Invitation accepted" : "Invitation declined"}</p> : null}
        </> : null}
      </section>
    </main>
  );
}
