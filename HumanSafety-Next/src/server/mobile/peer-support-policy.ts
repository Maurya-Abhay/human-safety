export const PEER_SUPPORT_TOPICS = ["emotional-support", "safety-planning", "practical-guidance"] as const;
export const PEER_SUPPORT_REPORT_CATEGORIES = ["harassment", "unsafe-advice", "underage", "spam", "other"] as const;

export function coarseMatchPoint(lat: number, lng: number) {
  const round = (value: number) => Number((Math.round(value * 100) / 100).toFixed(2));
  return { type: "Point" as const, coordinates: [round(lng), round(lat)] };
}

export function distanceBand(distanceMeters: number) {
  if (distanceMeters < 5_000) return "under-5-km";
  if (distanceMeters < 15_000) return "5-to-15-km";
  if (distanceMeters < 30_000) return "15-to-30-km";
  return "30-km-or-more";
}

export function distanceMeters(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const radians = (degrees: number) => degrees * Math.PI / 180;
  const dLat = radians(b.lat - a.lat);
  const dLng = radians(b.lng - a.lng);
  const latA = radians(a.lat);
  const latB = radians(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(latA) * Math.cos(latB) * Math.sin(dLng / 2) ** 2;
  const boundedH = Math.min(1, Math.max(0, h));
  return 6_371_000 * 2 * Math.atan2(Math.sqrt(boundedH), Math.sqrt(1 - boundedH));
}

export function canRevealPeerPhone(input: {
  status: string;
  expiresAt: Date;
  blocked: boolean;
  requesterConsented: boolean;
  supporterConsented: boolean;
}, now = new Date()) {
  return input.status === "accepted"
    && input.expiresAt > now
    && !input.blocked
    && input.requesterConsented
    && input.supporterConsented;
}
