/**
 * Safe-place geofence evaluation (pure). Runs only on location updates a person has already chosen to share with family.
 * - First observation records state silently (no false "arrived" when a place is created).
 * - Hysteresis: arrive inside the radius, leave only beyond 115% of it, so GPS jitter does not flap.
 * - A reading less accurate than the place radius is ignored rather than guessed.
 */
export type GeofencePlace = { lat: number; lng: number; radiusMeters: number; insideState?: boolean | null };
export type GeofencePoint = { lat: number; lng: number; accuracy?: number };
export type GeofenceResult = { inside: boolean | null; transition: "arrived" | "left" | null; distanceMeters: number; ignored?: "low-accuracy" };

const EXIT_FACTOR = 1.15;
const rad = (value: number) => (value * Math.PI) / 180;

export function distanceMeters(aLat: number, aLng: number, bLat: number, bLng: number) {
  const h = Math.sin(rad(bLat - aLat) / 2) ** 2 + Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(rad(bLng - aLng) / 2) ** 2;
  return 6_371_000 * 2 * Math.asin(Math.sqrt(h));
}

export function evaluateGeofence(place: GeofencePlace, point: GeofencePoint): GeofenceResult {
  const distance = distanceMeters(place.lat, place.lng, point.lat, point.lng);
  if (point.accuracy !== undefined && point.accuracy > place.radiusMeters) return { inside: place.insideState ?? null, transition: null, distanceMeters: distance, ignored: "low-accuracy" };
  const previous = place.insideState;
  if (previous === undefined || previous === null) return { inside: distance <= place.radiusMeters, transition: null, distanceMeters: distance };
  if (!previous && distance <= place.radiusMeters) return { inside: true, transition: "arrived", distanceMeters: distance };
  if (previous && distance >= place.radiusMeters * EXIT_FACTOR) return { inside: false, transition: "left", distanceMeters: distance };
  return { inside: previous, transition: null, distanceMeters: distance };
}

/** Only people who both received the safe place AND can currently see the owner's shared location are told. */
export function geofenceRecipients(placeRecipients: string[], shareRecipients: string[], ownerId: string) {
  const allowed = new Set(shareRecipients);
  return placeRecipients.filter((id) => id !== ownerId && allowed.has(id));
}
