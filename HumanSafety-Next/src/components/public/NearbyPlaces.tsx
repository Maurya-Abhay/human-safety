"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { AlertTriangle, Crosshair, ExternalLink, MapPin, Navigation, Phone, Search } from "lucide-react";

export type Category = "hospital" | "clinic" | "police" | "ambulance" | "fire-station" | "fuel";
type Place = {
  id: string; category: Category; categoryLabel: string; name: string; phone: string | null; address: string | null;
  openingHours: string | null; location: { lat: number; lng: number }; distanceKm: number; osmUrl: string; directionsUrl: string;
};
type PlacesData = { items: Place[]; dataStatus: "fresh" | "cached" | "stale"; fetchedAt: string; truncated: boolean; attribution: string; disclaimer: string };
type Point = { lat: number; lng: number; label: string };
type GeoHit = { name: string; lat: number; lng: number };

const categories: { value: Category; label: string }[] = [
  { value: "hospital", label: "Hospitals" }, { value: "clinic", label: "Clinics" }, { value: "police", label: "Police stations" },
  { value: "ambulance", label: "Ambulance services" }, { value: "fire-station", label: "Fire stations" }, { value: "fuel", label: "Petrol pumps" },
];
const reasons = [
  { value: "incorrect-contact", label: "Phone number is incorrect" }, { value: "incorrect-address", label: "Address or map location is incorrect" },
  { value: "closed-or-unavailable", label: "Place is closed or does not exist" }, { value: "other", label: "Other issue" },
];
const inputClass = "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100";

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { cache: "no-store", ...init });
  const payload = await response.json().catch(() => null) as { success?: boolean; data?: T; error?: { message?: string } } | null;
  if (!response.ok || !payload?.success || !payload.data) throw new Error(payload?.error?.message ?? "Something went wrong. Please try again.");
  return payload.data;
}

export function NearbyPlaces({ initialTypes }: { initialTypes?: Category[] } = {}) {
  const [selected, setSelected] = useState<Category[]>(initialTypes?.length ? initialTypes : ["hospital", "police"]);
  const [radiusKm, setRadiusKm] = useState("5");
  const [point, setPoint] = useState<Point | null>(null);
  const [data, setData] = useState<PlacesData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<GeoHit[]>([]);
  const [mapId, setMapId] = useState("");
  const [report, setReport] = useState<Place | null>(null);
  const [reportState, setReportState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [reportError, setReportError] = useState("");

  async function search(next: Point, types = selected, radius = radiusKm) {
    if (!types.length) { setError("Choose at least one place type."); return; }
    setLoading(true); setError(""); setPoint(next); setMapId("");
    try {
      const params = new URLSearchParams({ lat: String(next.lat), lng: String(next.lng), radiusKm: radius, types: types.join(",") });
      setData(await api<PlacesData>(`/api/v1/public/emergency-places?${params}`));
    } catch (reason) {
      setData(null);
      setError(reason instanceof Error ? reason.message : "Nearby places could not be loaded.");
    } finally { setLoading(false); }
  }

  function useMyLocation() {
    if (!navigator.geolocation) { setError("Location is not available in this browser. Search for a place instead."); return; }
    if (typeof window !== "undefined" && !window.isSecureContext) {
      setError("Live location requires HTTPS or localhost. Open this page on a secure address, or search a town or address.");
      return;
    }
    setError(""); setLoading(true);
    navigator.geolocation.getCurrentPosition(
      (position) => void search({ lat: position.coords.latitude, lng: position.coords.longitude, label: "your current location" }),
      (reason) => {
        setLoading(false);
        if (reason.code === reason.PERMISSION_DENIED) {
          setError("Location permission was denied. Allow location for this site in browser settings, or search for a town or address.");
        } else if (reason.code === reason.POSITION_UNAVAILABLE) {
          setError("Your live location could not be determined. Enable device location services or search for a town or address.");
        } else if (reason.code === reason.TIMEOUT) {
          setError("Getting your live location timed out. Try again or search for a town or address.");
        } else {
          setError("Your location could not be determined. Search for a town or area instead.");
        }
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 60_000 },
    );
  }

  async function manualSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(""); setHits([]);
    if (query.trim().length < 3) { setError("Enter at least 3 characters."); return; }
    setLoading(true);
    try {
      const result = await api<{ items: GeoHit[] }>(`/api/v1/public/geocode?${new URLSearchParams({ q: query.trim() })}`);
      if (!result.items.length) setError("No matching place was found. Try a nearby town or a more specific name.");
      else if (result.items.length === 1) await search({ lat: result.items[0].lat, lng: result.items[0].lng, label: result.items[0].name });
      else setHits(result.items);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Location search failed."); }
    finally { setLoading(false); }
  }

  function toggle(value: Category) {
    setSelected((current) => current.includes(value) ? current.filter((item) => item !== value) : [...current, value]);
  }

  async function submitReport(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!report) return;
    const form = new FormData(event.currentTarget);
    setReportState("sending"); setReportError("");
    try {
      await api("/api/v1/public/emergency-directory/reports", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          external: { id: report.id, name: report.name, category: report.category, lat: report.location.lat, lng: report.location.lng },
          reason: String(form.get("reason")), description: String(form.get("description") || "").trim() || undefined, consent: form.get("consent") === "on",
        }),
      });
      setReportState("sent");
    } catch (reason) { setReportState("error"); setReportError(reason instanceof Error ? reason.message : "The report could not be sent."); }
  }

  return (
    <section aria-labelledby="nearby-places-title" className="border-t border-slate-200 dark:border-slate-800">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <h2 id="nearby-places-title" className="text-2xl font-bold">Find nearby emergency places</h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">Hospitals, clinics, police stations, ambulance services, fire stations and petrol pumps from OpenStreetMap. No login needed.</p>
        <div role="note" className="mt-4 flex gap-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-100">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <p><strong>External data.</strong> These listings come from OpenStreetMap contributors. They are <strong>not verified by HumanSafety</strong> and may be incomplete, outdated or wrong. In an emergency call your local emergency number first.</p>
        </div>

        <fieldset className="mt-6">
          <legend className="text-sm font-semibold">Place types</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {categories.map((category) => (
              <label key={category.value} className={`cursor-pointer rounded-full border px-3 py-1.5 text-sm ${selected.includes(category.value) ? "border-teal-600 bg-teal-50 text-teal-900 dark:bg-teal-950 dark:text-teal-100" : "border-slate-300 dark:border-slate-700"}`}>
                <input type="checkbox" className="sr-only" checked={selected.includes(category.value)} onChange={() => toggle(category.value)} />{category.label}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="mt-5 grid gap-4 md:grid-cols-[auto_1fr]">
          <div>
            <label htmlFor="places-radius" className="text-sm font-semibold">Search radius</label>
            <select id="places-radius" className={`${inputClass} mt-1`} value={radiusKm} onChange={(event) => { setRadiusKm(event.target.value); if (point) void search(point, selected, event.target.value); }}>
              {["2", "5", "10", "25"].map((value) => <option key={value} value={value}>{value} km</option>)}
            </select>
          </div>
          <form onSubmit={manualSearch} className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label htmlFor="places-search" className="text-sm font-semibold">Search a town, area or address</label>
              <input id="places-search" className={`${inputClass} mt-1`} value={query} maxLength={100} onChange={(event) => setQuery(event.target.value)} placeholder="e.g. Hisar, Haryana" />
            </div>
            <button type="submit" disabled={loading} className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold disabled:opacity-60 dark:border-slate-700"><Search className="h-4 w-4" aria-hidden />Search</button>
            <button type="button" onClick={useMyLocation} disabled={loading} className="inline-flex items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"><Crosshair className="h-4 w-4" aria-hidden />Use my location</button>
          </form>
        </div>

        {hits.length > 0 && (
          <ul className="mt-3 divide-y divide-slate-200 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800" aria-label="Matching places">
            {hits.map((hit) => (
              <li key={`${hit.lat},${hit.lng}`}><button type="button" className="w-full px-3 py-2 text-left text-sm hover:bg-slate-50 dark:hover:bg-slate-900" onClick={() => { setHits([]); void search({ lat: hit.lat, lng: hit.lng, label: hit.name }); }}>{hit.name}</button></li>
            ))}
          </ul>
        )}

        <div aria-live="polite" className="mt-4">
          {loading && <p className="text-sm text-slate-600 dark:text-slate-300">Searching…</p>}
          {error && <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-900 dark:border-red-800 dark:bg-red-950/40 dark:text-red-100">{error} You can still use the verified directory above.</p>}
          {data?.dataStatus === "stale" && <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">Showing saved results from {new Date(data.fetchedAt).toLocaleString()} because live OpenStreetMap data is unavailable. Details may be out of date.</p>}
        </div>

        {data && point && !loading && (
          <div className="mt-4">
            <p className="text-sm text-slate-600 dark:text-slate-300">{data.items.length ? `${data.items.length} place${data.items.length === 1 ? "" : "s"} within ${radiusKm} km of ${point.label}${data.truncated ? " (closest shown)" : ""}.` : `No listings found within ${radiusKm} km of ${point.label}. Try a larger radius — the map may simply be missing entries here.`}</p>
            <ul className="mt-3 grid gap-3 md:grid-cols-2">
              {data.items.map((place) => (
                <li key={place.id} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                  <div className="flex items-start justify-between gap-2">
                    <div><p className="text-xs font-semibold uppercase tracking-wide text-teal-800 dark:text-teal-300">{place.categoryLabel}</p><h3 className="font-semibold">{place.name}</h3></div>
                    <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-xs dark:bg-slate-800">{place.distanceKm} km</span>
                  </div>
                  <span className="mt-1 inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-700 dark:bg-slate-800 dark:text-slate-300">OpenStreetMap · not verified</span>
                  {place.address && <p className="mt-2 flex gap-1.5 text-sm text-slate-700 dark:text-slate-300"><MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />{place.address}</p>}
                  {place.openingHours && <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">Hours (as listed): {place.openingHours}</p>}
                  <div className="mt-3 flex flex-wrap gap-2">
                    {place.phone ? <a href={`tel:${place.phone.replace(/[^\d+]/g, "")}`} className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-sm font-semibold text-white"><Phone className="h-4 w-4" aria-hidden />Call {place.phone}</a> : <span className="text-xs text-slate-500">No phone number listed</span>}
                    <a href={place.directionsUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-sm dark:border-slate-700"><Navigation className="h-4 w-4" aria-hidden />Directions</a>
                    <button type="button" onClick={() => setMapId(mapId === place.id ? "" : place.id)} aria-expanded={mapId === place.id} className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm dark:border-slate-700">{mapId === place.id ? "Hide map" : "Map"}</button>
                    <button type="button" onClick={() => { setReport(place); setReportState("idle"); setReportError(""); }} className="rounded-lg px-3 py-1.5 text-sm text-slate-600 underline dark:text-slate-300">Report a problem</button>
                  </div>
                  {mapId === place.id && (
                    <div className="mt-3 overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800">
                      <iframe title={`Map showing ${place.name}`} className="h-56 w-full" loading="lazy" referrerPolicy="no-referrer"
                        src={`https://www.openstreetmap.org/export/embed.html?bbox=${place.location.lng - 0.01}%2C${place.location.lat - 0.01}%2C${place.location.lng + 0.01}%2C${place.location.lat + 0.01}&layer=mapnik&marker=${place.location.lat}%2C${place.location.lng}`} />
                      <a className="block p-2 text-xs text-teal-800 underline dark:text-teal-300" href={place.osmUrl} target="_blank" rel="noreferrer">View on OpenStreetMap <ExternalLink className="inline h-3 w-3" aria-hidden /></a>
                    </div>
                  )}
                </li>
              ))}
            </ul>
            <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">{data.attribution}. {data.disclaimer}</p>
          </div>
        )}
        {!data && !loading && !error && <p className="mt-4 text-xs text-slate-500">Map data © OpenStreetMap contributors (ODbL). Search results are cached to respect the shared OpenStreetMap servers.</p>}
      </div>

      {report && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 p-4" role="dialog" aria-modal="true" aria-labelledby="osm-report-title">
          <form onSubmit={submitReport} className="w-full max-w-md space-y-4 rounded-xl bg-white p-5 text-slate-900 shadow-xl dark:bg-slate-900 dark:text-slate-100">
            <div><h2 id="osm-report-title" className="text-lg font-bold">Report a listing problem</h2><p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{report.name} ({report.categoryLabel})</p></div>
            {reportState === "sent" ? (
              <><p role="status" className="text-sm">Thank you. Our team will review this report. We do not edit OpenStreetMap for you — you can also fix the data directly on openstreetmap.org.</p><button type="button" onClick={() => setReport(null)} className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white">Close</button></>
            ) : (
              <>
                <div><label htmlFor="osm-reason" className="text-sm font-semibold">What is wrong?</label><select id="osm-reason" name="reason" required className={`${inputClass} mt-1`}>{reasons.map((reason) => <option key={reason.value} value={reason.value}>{reason.label}</option>)}</select></div>
                <div><label htmlFor="osm-desc" className="text-sm font-semibold">Details (optional)</label><textarea id="osm-desc" name="description" maxLength={1500} rows={3} className={`${inputClass} mt-1`} /></div>
                <label className="flex gap-2 text-sm"><input type="checkbox" name="consent" required className="mt-1" />I agree this report is stored for review. Do not include personal information.</label>
                {reportState === "error" && <p role="alert" className="text-sm text-red-700 dark:text-red-300">{reportError}</p>}
                <div className="flex justify-end gap-2"><button type="button" onClick={() => setReport(null)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm dark:border-slate-700">Cancel</button><button type="submit" disabled={reportState === "sending"} className="rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">{reportState === "sending" ? "Sending…" : "Send report"}</button></div>
              </>
            )}
          </form>
        </div>
      )}
    </section>
  );
}
