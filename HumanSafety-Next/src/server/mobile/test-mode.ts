/**
 * Emergency Test Mode (pure logic). A test walks the person through what an SOS would do WITHOUT creating an
 * emergency, an outbox item, a share link or any SMS/push/email/voice notification. This module has no database
 * or provider imports on purpose, and a test asserts the route does not import any sending code either.
 */
export type TestModeInput = { activeContacts: number; contactsWithVoiceConsent: number; hasLocation: boolean; countdownSeconds: number };
export type TestStep = { key: string; label: string; ok: boolean; detail: string };
export type TestModeReport = {
  test: true;
  realAlertSent: false;
  notificationsSent: 0;
  steps: TestStep[];
  summary: string;
  notice: string;
};

export function buildTestModeReport(input: TestModeInput): TestModeReport {
  const hasContacts = input.activeContacts > 0;
  const steps: TestStep[] = [
    { key: "countdown", label: "Cancellable countdown", ok: true, detail: `A real SOS would show a ${input.countdownSeconds}-second countdown. You could cancel it or press Send now.` },
    { key: "location", label: "Location", ok: input.hasLocation, detail: input.hasLocation ? "Your location was available, so a real SOS would include it." : "No location was available. A real SOS would still send, without a location." },
    { key: "contacts", label: "Trusted contacts", ok: hasContacts, detail: hasContacts ? `${input.activeContacts} active trusted contact${input.activeContacts === 1 ? "" : "s"} would be alerted.` : "You have no active trusted contacts yet, so no one would be alerted. Add or invite a contact." },
    { key: "voice", label: "Voice calls", ok: input.contactsWithVoiceConsent > 0, detail: input.contactsWithVoiceConsent > 0 ? `${input.contactsWithVoiceConsent} contact${input.contactsWithVoiceConsent === 1 ? "" : "s"} opted in to voice alerts.` : "No contact has opted in to voice alerts, so no calls would be made." },
    { key: "delivery", label: "Delivery status", ok: true, detail: "A real SOS shows queued, sent, delivered and acknowledged separately. This test sends nothing." },
  ];
  return {
    test: true,
    realAlertSent: false,
    notificationsSent: 0,
    steps,
    summary: hasContacts ? "Your SOS setup looks ready. No alert was sent." : "Your SOS setup is incomplete: no trusted contact would be alerted. No alert was sent.",
    notice: "This was a test. No SMS, push, email, voice call or emergency record was created, and no one was contacted.",
  };
}
