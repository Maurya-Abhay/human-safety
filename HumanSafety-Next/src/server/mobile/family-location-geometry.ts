export function approximateFamilyCoordinates(lat: number, lng: number) {
  return { lat: Math.round(lat * 1000) / 1000, lng: Math.round(lng * 1000) / 1000 };
}

export function isFamilyLocationTimestampValid(capturedAt: Date, now = Date.now()) {
  const timestamp = capturedAt.getTime();
  return timestamp <= now + 5 * 60_000 && timestamp >= now - 5 * 60_000;
}
