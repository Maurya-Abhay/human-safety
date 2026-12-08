/** Backend rule (every auth/contact/invite route): /^\+[1-9]\d{7,14}$/ */
export const E164 = /^\+[1-9]\d{7,14}$/;
export const isE164 = (value: string) => E164.test(value);

export function buildE164(countryCode: string, national: string): string {
  const cc = countryCode.replace(/[^\d]/g, "");
  const digits = national.replace(/[^\d]/g, "").replace(/^0+/, "");
  return `+${cc}${digits}`;
}

export function maskPhone(phone: string): string {
  return phone.length > 6 ? `${phone.slice(0, 3)}${"•".repeat(Math.max(phone.length - 6, 2))}${phone.slice(-3)}` : phone;
}
