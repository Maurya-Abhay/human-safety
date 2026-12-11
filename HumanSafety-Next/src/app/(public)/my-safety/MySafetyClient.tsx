"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";

type User = { id: string; displayName: string; phone: string };
type Activity = {
  mode: "unknown" | "stationary" | "walking" | "riding";
  speedKmh: number | null;
  location: { lat: number; lng: number; accuracy: number | null; capturedAt: string | null } | null;
  updatedAt: string;
  expiresAt: string;
};
type Envelope<T> = { success: true; data: T } | { success: false; error?: { message?: string } };

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { ...init, credentials: "same-origin", cache: "no-store" });
  const result = await response.json() as Envelope<T>;
  if (!response.ok || !result.success) {
    throw new Error(result.success ? "Request failed." : result.error?.message ?? "Request failed.");
  }
  return result.data;
}

export default function MySafetyClient() {
  const [user, setUser] = useState<User | null>(null);
  const [activity, setActivity] = useState<Activity | null>(null);
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [syncError, setSyncError] = useState("");

  const loadActivity = useCallback(async () => {
    const result = await request<{ activity: Activity | null }>("/api/v1/protection/activity");
    setActivity(result.activity);
    setSyncError("");
  }, []);

  useEffect(() => {
    let active = true;
    request<User>("/api/v1/auth/session")
      .then(async (session) => {
        if (!active) return;
        setUser(session);
        try {
          await loadActivity();
        } catch (reason) {
          if (active) setSyncError(reason instanceof Error ? reason.message : "Could not load live activity.");
        }
      })
      .catch((reason: unknown) => {
        if (active && reason instanceof Error && !reason.message.includes("Authentication required")) setError(reason.message);
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [loadActivity]);

  useEffect(() => {
    if (!user) return;
    const timer = window.setInterval(() => {
      loadActivity().catch((reason: unknown) => setSyncError(reason instanceof Error ? reason.message : "Live activity could not be refreshed."));
    }, 10_000);
    return () => window.clearInterval(timer);
  }, [user, loadActivity]);

  const signIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await request<{ user: User }>("/api/v1/auth/web-session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ phone, password }),
      });
      setUser(result.user);
      setPassword("");
      await loadActivity();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Sign-in failed.");
    } finally {
      setBusy(false);
    }
  };

  const signOut = async () => {
    setBusy(true);
    setError("");
    try {
      await request<{ loggedOut: boolean }>("/api/v1/auth/session", { method: "POST" });
      setUser(null);
      setActivity(null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not sign out.");
    } finally {
      setBusy(false);
    }
  };

  const modeLabel: Record<Activity["mode"], string> = {
    unknown: "Movement unknown",
    stationary: "Stationary",
    walking: "Walking",
    riding: "Riding",
  };

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-10 text-slate-950 dark:bg-slate-950 dark:text-white sm:px-6">
      <div className="mx-auto max-w-3xl">
        <Link href="/" className="text-sm font-semibold text-blue-700 hover:underline dark:text-blue-300">HumanSafety</Link>
        <section className="mt-8 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.15em] text-blue-700 dark:text-blue-300">Private account dashboard</p>
              <h1 className="mt-2 text-3xl font-extrabold">My safety activity</h1>
              <p className="mt-3 max-w-xl text-sm leading-6 text-slate-600 dark:text-slate-300">
                Only your signed-in account can view this page. GPS and estimated movement are sent while Protection Mode is on and expire shortly after updates stop.
              </p>
            </div>
            {user ? <button type="button" onClick={signOut} disabled={busy} className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold disabled:opacity-50 dark:border-slate-700">Sign out</button> : null}
          </div>

          {loading ? <p className="mt-8 text-sm text-slate-500">Checking your session…</p> : null}

          {!loading && !user ? (
            <form onSubmit={signIn} className="mt-8 grid max-w-md gap-4">
              <label className="grid gap-1.5 text-sm font-semibold">
                Phone number
                <input required autoComplete="tel" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="+919876543210" className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 font-normal dark:border-slate-700 dark:bg-slate-950" />
              </label>
              <label className="grid gap-1.5 text-sm font-semibold">
                Password
                <input required type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 font-normal dark:border-slate-700 dark:bg-slate-950" />
              </label>
              {error ? <p role="alert" className="text-sm text-red-600 dark:text-red-300">{error}</p> : null}
              <button type="submit" disabled={busy} className="rounded-xl bg-blue-700 px-5 py-3 text-sm font-bold text-white disabled:opacity-50">{busy ? "Signing in…" : "Sign in securely"}</button>
            </form>
          ) : null}

          {user ? (
            <div className="mt-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-slate-600 dark:text-slate-300">Signed in as <span className="font-bold text-slate-950 dark:text-white">{user.displayName}</span></p>
                <button type="button" onClick={() => loadActivity().catch((reason: unknown) => setSyncError(reason instanceof Error ? reason.message : "Refresh failed."))} className="text-sm font-semibold text-blue-700 hover:underline dark:text-blue-300">Refresh</button>
              </div>
              {error || syncError ? <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-300">{error || syncError}</p> : null}
              {activity ? (
                <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 dark:border-emerald-900 dark:bg-emerald-950/30">
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">Protection Mode active</p>
                  <h2 className="mt-2 text-2xl font-bold">{modeLabel[activity.mode]}</h2>
                  <p className="mt-2 text-sm">Speed: {activity.speedKmh == null ? "Unavailable" : `${activity.speedKmh} km/h`}</p>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">Updated {new Date(activity.updatedAt).toLocaleString()}</p>
                  {activity.location ? (
                    <a className="mt-4 inline-flex text-sm font-semibold text-blue-700 hover:underline dark:text-blue-300" href={`https://maps.google.com/?q=${activity.location.lat},${activity.location.lng}`} target="_blank" rel="noreferrer">
                      View your current location
                    </a>
                  ) : <p className="mt-4 text-sm text-slate-600 dark:text-slate-300">Waiting for the next GPS update.</p>}
                </div>
              ) : (
                <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-700 dark:bg-slate-950">
                  <h2 className="font-bold">No recent Protection Mode activity</h2>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">Turn Protection Mode on in the HumanSafety mobile app. The latest status disappears automatically if the phone stops syncing.</p>
                </div>
              )}
            </div>
          ) : null}
        </section>
      </div>
    </main>
  );
}
