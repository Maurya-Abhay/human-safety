export function formatDateTime(iso: string | null | undefined, locale: string): string {
  if (!iso) return "—";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  try {
    return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(date);
  } catch {
    return date.toISOString();
  }
}

/** Minutes until (negative = past). */

export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

export function formatMoney(amountPaise: number, currency: string, locale: string): string {
  try { return new Intl.NumberFormat(locale, { style: "currency", currency }).format(amountPaise / 100); } catch { return `${(amountPaise / 100).toFixed(2)} ${currency}`; }
}
