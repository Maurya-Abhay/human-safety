"use client";

import { useEffect, useState } from "react";
import { openStreetMapEmbedUrl } from "@/lib/map-urls";

type ShareData = {
  displayName: string;
  category: string;
  state: string;
  createdAt: string;
  location: null | { lat: number; lng: number; accuracy: number | null; capturedAt: string | null };
  lastLocationAt: string | null;
  expiresAt: string;
  notice: string;
};

export default function EmergencyShareView({ token }: { token: string }) {
  const [data, setData] = useState<ShareData | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const response = await fetch(`/api/v1/public/emergency/${encodeURIComponent(token)}`, { cache: "no-store", headers: { Accept: "application/json" } });
        const body = await response.json();
        if (!response.ok || !body.success) throw new Error("Unavailable");
        if (active) { setData(body.data as ShareData); setError(false); }
      } catch { if (active) { setData(null); setError(true); } }
    };
    void load();
    const timer = window.setInterval(load, 15000);
    return () => { active = false; window.clearInterval(timer); };
  }, [token]);

  const mapsUrl = data?.location ? `https://www.google.com/maps?q=${data.location.lat},${data.location.lng}` : null;
  const embedUrl = data?.location ? openStreetMapEmbedUrl(data.location.lat, data.location.lng) : null;
  const stamp = data?.location?.capturedAt ?? data?.lastLocationAt;

  return (
    <main className="min-h-dvh bg-slate-950 px-4 py-10 text-slate-100">
      <section className="mx-auto w-full max-w-xl rounded-3xl border border-white/10 bg-slate-900 p-6 shadow-2xl sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-2xl bg-red-500/15 text-xl" aria-hidden="true">!</div>
          <div><p className="text-xs font-semibold uppercase tracking-[0.2em] text-red-300">HumanSafety</p><h1 className="text-xl font-bold">Shared emergency update</h1></div>
        </div>
        {error ? <div role="alert" className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-4 text-sm text-amber-100">This link is invalid, expired, or temporarily unavailable. Ask the person who shared it to send a new update.</div> : null}
        {!error && !data ? <p className="py-10 text-center text-sm text-slate-300" aria-live="polite">Loading the latest shared update…</p> : null}
        {data ? <>
          <p className="text-sm text-slate-300">Safety update for</p>
          <h2 className="mt-1 text-2xl font-bold">{data.displayName}</h2>
          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-slate-800 p-4"><p className="text-xs text-slate-400">Alert type</p><p className="mt-1 font-semibold capitalize">{data.category.replaceAll("-", " ")}</p></div>
            <div className="rounded-xl bg-slate-800 p-4"><p className="text-xs text-slate-400">Status</p><p className="mt-1 font-semibold capitalize">{data.state}</p></div>
          </div>
          <div className="mt-4 rounded-xl bg-slate-800 p-4">
            <p className="text-xs text-slate-400">Latest shared location</p>
            {mapsUrl && embedUrl ? <>
              <p className="mt-1 font-medium">{data.location!.lat.toFixed(5)}, {data.location!.lng.toFixed(5)}</p>
              <iframe title="Latest shared location map" src={embedUrl} className="mt-3 h-72 w-full rounded-xl border-0" loading="lazy" referrerPolicy="no-referrer" />
              <p className="mt-2 text-xs text-slate-400">Map data © <a className="underline underline-offset-2" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a></p>
              <a className="mt-2 inline-flex text-xs font-medium text-red-300 underline underline-offset-2 hover:text-red-200" href={mapsUrl} target="_blank" rel="noreferrer">Open this location in Google Maps</a>
              {stamp ? <p className="mt-2 text-xs text-slate-400">Location updated: {new Date(stamp).toLocaleString()}</p> : null}
            </> : <p className="mt-1 text-sm text-slate-300">No location has been shared with this alert.</p>}
          </div>
          <p className="mt-5 text-xs leading-5 text-slate-400">Alert created: {new Date(data.createdAt).toLocaleString()} · Link expires: {new Date(data.expiresAt).toLocaleString()}</p>
          <p className="mt-5 rounded-xl border border-amber-300/20 bg-amber-300/10 p-4 text-sm leading-6 text-amber-100">{data.notice}</p>
          <p className="mt-4 text-center text-xs text-slate-500">This page refreshes the latest shared location automatically while the link remains active.</p>
        </> : null}
      </section>
    </main>
  );
}
