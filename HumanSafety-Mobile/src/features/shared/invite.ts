/** Pulls the single-use family invitation code out of a scanned QR value: a HumanSafety deep link or the bare code. */
const CODE = /^[A-Za-z0-9_-]{43}$/;

export function extractInviteCode(scanned: string): string | null {
  const text = scanned.trim();
  if (CODE.test(text)) return text;
  const match = /^[a-z][a-z0-9+.-]*:\/\/family\/join\?(.*)$/i.exec(text);
  if (!match) return null;
  const code = new URLSearchParams(match[1]).get("code");
  return code && CODE.test(code) ? code : null;
}
