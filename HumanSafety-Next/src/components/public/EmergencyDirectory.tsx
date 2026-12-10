"use client";

import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import { AlertTriangle, MapPin, Phone, Search } from "lucide-react";

type DirectoryEntry = {
  id: string;
  name: string;
  orgType: string;
  address: string | null;
  phone: string | null;
  services: string[];
  operatingHours: string | null;
  distanceKm?: number;
  location: { lat: number; lng: number } | null;
  availability: { state: string; note: string | null; updatedAt: string | null };
};
type DirectoryResponse = { items: DirectoryEntry[]; disclaimer: string; source: string };
type ReportReason = "incorrect-contact" | "incorrect-address" | "closed-or-unavailable" | "incorrect-services" | "other";
type SearchPoint = { lat: number; lng: number };

const reasons: { value: ReportReason; label: string }[] = [
  { value: "incorrect-contact", label: "Contact details are incorrect" },
  { value: "incorrect-address", label: "Address or map location is incorrect" },
  { value: "closed-or-unavailable", label: "Organization appears closed or unavailable" },
  { value: "incorrect-services", label: "Services are described incorrectly" },
  { value: "other", label: "Other issue" },
];

const inputClass = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100";

function directoryUrl(point: SearchPoint | null, type: string, radiusKm: string) {
  const query = new URLSearchParams();
  if (point) {
    query.set("lat", String(point.lat));
    query.set("lng", String(point.lng));
    query.set("radiusKm", radiusKm);
  }
  if (type) query.set("type", type);
  const search = query.toString();
  return `/api/v1/public/emergency-directory${search ? `?${search}` : ""}`;
}

async function fetchDirectory(url: string): Promise<DirectoryResponse> {
  const response = await fetch(url, { cache: "no-store" });
  const payload = await response.json() as { success?: boolean; data?: DirectoryResponse; error?: { message?: string } };
  if (!response.ok || !payload.success || !payload.data) {
    throw new Error(payload.error?.message ?? "The directory could not be loaded.");
  }
  return payload.data;
}

export function EmergencyDirectory() {
  const [directory, setDirectory] = useState<DirectoryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [nearbyLoading, setNearbyLoading] = useState(false);
  const [error, setError] = useState("");
  const [report, setReport] = useState<DirectoryEntry | null>(null);
  const [reportState, setReportState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [reportError, setReportError] = useState("");
  const [mapEntryId, setMapEntryId] = useState("");
  const [selectedType, setSelectedType] = useState("");
  const [radiusKm, setRadiusKm] = useState("25");
  const [searchPoint, setSearchPoint] = useState<SearchPoint | null>(null);

  const load = useCallback(async (url: string) => {
    setLoading(true);
    try {
      setDirectory(await fetchDirectory(url));
      setError("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The directory could not be loaded.");
    } finally {
      setLoading(false);
      setNearbyLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchDirectory("/api/v1/public/emergency-directory")
      .then((result) => { if (active) setDirectory(result); })
      .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : "The directory could not be loaded."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  function findNearby() {
    if (!navigator.geolocation) {
      setError("Location access is not available in this browser. You can still browse all listings.");
      return;
    }
    setError("");
    setNearbyLoading(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const point = { lat: position.coords.latitude, lng: position.coords.longitude };
        setSearchPoint(point);
        void load(directoryUrl(point, selectedType, radiusKm));
      },
      (reason) => {
        setNearbyLoading(false);
        setError(reason.code === reason.PERMISSION_DENIED
          ? "Location permission was denied. You can still browse all listings."
          : "Your location could not be determined. You can still browse all listings.");
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 60_000 },
    );
  }

  async function submitReport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!report) return;
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    setReportState("sending");
    setReportError("");
    try {
      const response = await fetch("/api/v1/public/emergency-directory/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationId: report.id,
          reason: form.get("reason"),
          description: String(form.get("description") ?? "").trim() || undefined,
          consent: form.get("consent") === "on",
        }),
      });
      const payload = await response.json() as { success?: boolean; error?: { message?: string } };
      if (!response.ok || !payload.success) throw new Error(payload.error?.message ?? "Your report was not confirmed.");
      setReportState("sent");
      formElement.reset();
    } catch (reason) {
      setReportState("error");
      setReportError(reason instanceof Error ? reason.message : "Your report was not confirmed.");
    }
  }

  return (
    <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950/30 dark:text-amber-100">
        <div className="flex items-start gap-2"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /><p>{directory?.disclaimer ?? "Directory listings are not emergency dispatch and do not guarantee that an organization is open or will respond. In an immediate emergency, contact your local emergency service."}</p></div>
      </div>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600 dark:text-slate-300">{directory?.source ?? "Only admin-verified organization listings are shown."}</p>
        <button type="button" onClick={findNearby} disabled={nearbyLoading}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-teal-700 px-4 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60 dark:bg-teal-600 dark:hover:bg-teal-500">
          <Search className="h-4 w-4" aria-hidden="true" />{nearbyLoading ? "Finding nearby…" : "Find nearby"}
        </button>
      </div>
      <form className="mt-5 grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:grid-cols-[1fr_1fr_auto] dark:border-slate-800 dark:bg-slate-900" onSubmit={(event) => { event.preventDefault(); void load(directoryUrl(searchPoint, selectedType, radiusKm)); }}>
        <label className="grid gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">Organization type
          <select value={selectedType} onChange={(event) => setSelectedType(event.target.value)} className={inputClass}>
            <option value="">All verified types</option>
            <option value="hospital">Hospitals and clinics</option>
            <option value="ambulance">Ambulance</option>
            <option value="police">Police</option>
            <option value="support-point">Support points</option>
            <option value="other">Other verified organizations</option>
          </select>
        </label>
        <label className="grid gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">Nearby radius
          <select value={radiusKm} onChange={(event) => setRadiusKm(event.target.value)} disabled={!searchPoint} className={inputClass}>
            <option value="5">5 km</option><option value="25">25 km</option><option value="50">50 km</option><option value="100">100 km</option>
          </select>
        </label>
        <button type="submit" disabled={loading} className="min-h-10 self-end rounded-lg border border-slate-300 px-4 text-sm font-semibold text-slate-700 hover:bg-white disabled:opacity-60 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">Apply filters</button>
      </form>
      {error ? <p role="alert" className="mt-4 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-900 dark:border-red-800 dark:bg-red-950/30 dark:text-red-200">{error}</p> : null}
      {loading ? <p role="status" className="mt-8 text-sm text-slate-600 dark:text-slate-300">Loading directory…</p> : null}
      {!loading && directory?.items.length === 0 ? <p className="mt-8 rounded-lg border border-slate-200 p-5 text-sm text-slate-600 dark:border-slate-800 dark:text-slate-300">No verified listings match this search.</p> : null}
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {directory?.items.map((entry) => (
          <article key={entry.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-slate-950 dark:text-white">{entry.name}</h2>
                <p className="mt-1 text-xs capitalize text-teal-800 dark:text-teal-300">{entry.orgType.replaceAll("-", " ")}</p>
              </div>
              {entry.distanceKm !== undefined ? <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-200">{entry.distanceKm} km</span> : null}
            </div>
            <p className="mt-3 text-sm text-slate-700 dark:text-slate-300">{entry.address ?? "Address not available"}</p>
            {entry.services.length ? <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{entry.services.join(" · ")}</p> : null}
            {entry.operatingHours ? <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Hours: {entry.operatingHours}</p> : null}
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Reported availability: {entry.availability.state}{entry.availability.updatedAt ? ` · updated ${new Date(entry.availability.updatedAt).toLocaleString()}` : ""}. This may be out of date.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {entry.phone ? <a href={`tel:${entry.phone}`} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-teal-700 px-3 text-xs font-semibold text-white hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500"><Phone className="h-3.5 w-3.5" aria-hidden="true" />Call listed number</a> : null}
              {entry.location ? <button type="button" onClick={() => setMapEntryId(mapEntryId === entry.id ? "" : entry.id)} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"><MapPin className="h-3.5 w-3.5" aria-hidden="true" />{mapEntryId === entry.id ? "Hide map" : "Show map"}</button> : null}
              <button type="button" onClick={() => { setReport(entry); setReportState("idle"); setReportError(""); }} className="inline-flex min-h-9 items-center rounded-lg border border-slate-300 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800">Report an issue</button>
            </div>
            {mapEntryId === entry.id && entry.location ? (
              <div className="mt-4 overflow-hidden rounded-lg border border-slate-200 dark:border-slate-700">
                <iframe title={`Map location for ${entry.name}`} className="h-64 w-full border-0" loading="lazy"
                  src={`https://www.openstreetmap.org/export/embed.html?bbox=${entry.location.lng - 0.02}%2C${entry.location.lat - 0.02}%2C${entry.location.lng + 0.02}%2C${entry.location.lat + 0.02}&layer=mapnik&marker=${entry.location.lat}%2C${entry.location.lng}`} />
                <a className="block p-2 text-xs text-teal-800 underline dark:text-teal-300" href={`https://www.openstreetmap.org/?mlat=${entry.location.lat}&mlon=${entry.location.lng}#map=15/${entry.location.lat}/${entry.location.lng}`} target="_blank" rel="noreferrer">View map on OpenStreetMap</a>
              </div>
            ) : null}
          </article>
        ))}
      </div>
      {report ? (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 p-4" role="dialog" aria-modal="true" aria-labelledby="directory-report-title">
          <form onSubmit={submitReport} className="max-h-[90dvh] w-full max-w-lg space-y-4 overflow-y-auto rounded-xl bg-white p-5 shadow-xl dark:bg-slate-900">
            <div className="flex items-start justify-between gap-3">
              <div><h2 id="directory-report-title" className="text-lg font-bold text-slate-950 dark:text-white">Report listing issue</h2><p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{report.name}</p></div>
              <button type="button" onClick={() => setReport(null)} className="rounded-md px-2 py-1 text-sm text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800">Close</button>
            </div>
            {reportState === "sent" ? <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-200">Report received for administrative review. This does not confirm an immediate change to the listing.</p> : null}
            {reportState === "error" ? <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-900 dark:bg-red-950/30 dark:text-red-200">{reportError}</p> : null}
            {reportState !== "sent" ? <>
              <label className="grid gap-1.5 text-sm font-medium">Issue type
                <select name="reason" required className={inputClass}>{reasons.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select>
              </label>
              <label className="grid gap-1.5 text-sm font-medium">Details (optional)
                <textarea name="description" rows={4} maxLength={1500} placeholder="Do not include personal or medical details." className={inputClass} />
              </label>
              <label className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300">
                <input name="consent" type="checkbox" required className="mt-0.5" />
                I agree to submit this report for HumanSafety administrative review. My IP address is stored as a one-way fingerprint for abuse prevention.
              </label>
              <button type="submit" disabled={reportState === "sending"} className="min-h-10 rounded-lg bg-teal-700 px-4 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60 dark:bg-teal-600 dark:hover:bg-teal-500">{reportState === "sending" ? "Submitting…" : "Submit report"}</button>
            </> : null}
          </form>
        </div>
      ) : null}
    </section>
  );
}
