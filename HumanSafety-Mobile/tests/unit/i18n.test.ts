import * as fs from "fs";
import * as path from "path";
import { en } from "@/localization/en";
import { hi } from "@/localization/hi";
import { hinglish } from "@/localization/hinglish";
import { translate } from "@/localization/I18nProvider";

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

function getStaticScreenKeys(): Set<string> {
  const sourceRoot = path.resolve(__dirname, "../../src");
  const keys = new Set<string>();
  const visit = (directory: string) => {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const filePath = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        if (entry.name !== "localization") visit(filePath);
      } else if (/\.(tsx|ts)$/.test(entry.name)) {
        const source = fs.readFileSync(filePath, "utf8");
        for (const match of source.matchAll(/\bt\(\s*["']([^"']+)["']/g)) keys.add(match[1]!);
      }
    }
  };
  visit(sourceRoot);
  return keys;
}

function getDynamicScreenPrefixes(): Set<string> {
  const sourceRoot = path.resolve(__dirname, "../../src");
  const prefixes = new Set<string>();
  const visit = (directory: string) => {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const filePath = path.join(directory, entry.name);
      if (entry.isDirectory()) {
        if (entry.name !== "localization") visit(filePath);
      } else if (/\.(tsx|ts)$/.test(entry.name)) {
        const source = fs.readFileSync(filePath, "utf8");
        for (const match of source.matchAll(/\bt\(\s*`([^`$]+)\$\{/g)) prefixes.add(match[1]!);
        for (const match of source.matchAll(/\bkeyOf\(\s*["']([^"']+)["']/g)) prefixes.add(`${match[1]!}.`);
      }
    }
  };
  visit(sourceRoot);
  return prefixes;
}

describe("localization", () => {
  test("every Hindi key exists in English and keeps the same placeholders", () => {
    for (const [k, v] of Object.entries(hi)) {
      expect(k in en).toBe(true);
      expect(placeholders(v as string)).toEqual(placeholders((en as Record<string, string>)[k] as string));
    }
  });
  test("every curated Hinglish key exists in English and keeps the same placeholders", () => {
    for (const [k, v] of Object.entries(hinglish)) {
      expect(k in en).toBe(true);
      expect(placeholders(v as string)).toEqual(placeholders((en as Record<string, string>)[k] as string));
    }
  });
  test("every static screen translation is available in all app languages", () => {
    const missing = [...getStaticScreenKeys()].filter((key) => !(key in en) || !(key in hi) || !(key in hinglish));
    expect(missing).toEqual([]);
  });
  test("every English catalog entry is translated in Hindi and Hinglish", () => {
    const missing = Object.keys(en).filter((key) => !(key in hi) || !(key in hinglish));
    expect(missing).toEqual([]);
  });
  test("missing Hindi strings fall back to English, never blank", () => {
    const key = "sos.callNumber" as const;
    const translation = hi[key];
    const english = en[key]!;
    delete hi[key];
    try {
      expect(translate("hi", key, { n: "112" })).toBe(english.replace("{n}", "112"));
    } finally {
      hi[key] = translation;
    }
    expect(translate("hi", "sos.callNumber", { n: "112" })).toContain("112");
  });
  test("Hinglish SOS strings replace placeholders and untranslated keys fall back to English", () => {
    expect(translate("hinglish", "sos.callNumber", { n: "112" })).toBe("112 par call karein");
    const key = "sos.callNumber" as const;
    const translation = hinglish[key];
    const english = en[key]!;
    delete hinglish[key];
    try {
      expect(translate("hinglish", key, { n: "112" })).toBe(english.replace("{n}", "112"));
    } finally {
      hinglish[key] = translation;
    }
  });
  test("unknown runtime keys do not crash placeholder replacement", () => {
    const warning = jest.spyOn(console, "warn").mockImplementation(() => undefined);
    expect(translate("en", "unknown.key" as keyof typeof en, { value: "x" })).toBe("unknown.key");
    expect(warning).toHaveBeenCalledWith("[i18n] Missing translation key: unknown.key");
    warning.mockRestore();
  });
  test("dynamic key families used by status mapping are complete", () => {
    const families: Record<string, string[]> = {
      emState: ["created", "active", "cancelled", "closed"],
      recState: ["queued", "sending", "sent", "provider-delivered", "acknowledged", "failed", "cancelled", "expired"],
      recShort: ["queued", "sending", "sent", "provider-delivered", "acknowledged", "failed", "cancelled", "expired"],
      recResp: ["seen", "safe", "needs-help"],
      chkState: ["scheduled", "reminded", "snoozed", "overdue", "completed", "cancelled"],
      reqState: ["submitted", "queued", "delivered", "acknowledged", "accepted", "declined", "in-progress", "completed", "cancelled", "expired", "delivery-failed"],
      shareState: ["active", "paused", "stopped", "expired"],
      "contacts.state": ["invited", "active", "declined", "blocked", "removed"],
      incState: ["submitted", "triage", "under-review", "more-information", "resolved", "dismissed", "appealed"],
      trk: ["off", "starting", "sending", "paused-background", "permission-lost", "error"],
      orgType: ["hospital", "ambulance", "police", "support-point", "other"],
      avail: ["available", "limited", "unavailable", "unknown"],
      privacyState: ["requested", "in-review", "ready", "completed", "rejected", "cancelled"],
      cat: ["medical", "accident", "personal-safety", "family", "vehicle", "unsafe", "other"],
      scope: [
        "identity",
        "contact",
        "location",
        "medical-details",
        "identity.hint",
        "contact.hint",
        "location.hint",
        "medical-details.hint",
      ],
      memStatus: ["invited", "active", "suspended", "removed"],
      "home.prot": ["on", "summary"],
      set: ["editProfile"],
      chk: ["detail"],
      org: ["detail"],
      inc: ["detail"],
      alerts: ["detail"],
      devEvent: ["crash-suspected", "fall-suspected", "sos-hardware-trigger"],
      devState: ["received", "confirmed", "dismissed", "expired"],
      "push.result": ["registered", "permission-denied", "unsupported-ios", "not-a-device", "failed"],
      consent: [
        "location-sharing",
        "emergency-contact-alerts",
        "device-events",
        "medical-details-sharing",
        "ai-assistant",
        "auto-sos",
        "organization-auto-share",
        "voice-emergency-calls",
      ],
    };
    const missing = Object.entries(families)
      .flatMap(([p, vs]) => vs.map((v) => `${p}.${v}`))
      .filter((k) => !(k in en) || !(k in hi) || !(k in hinglish));
    expect(missing).toEqual([]);
  });
  test("all catalog values used as dynamic screen labels are translated", () => {
    const prefixes = getDynamicScreenPrefixes();
    prefixes.add("country.");
    const missing = Object.keys(en)
      .filter((key) => [...prefixes].some((prefix) => key.startsWith(prefix)))
      .filter((key) => !(key in hi) || !(key in hinglish));
    expect(missing).toEqual([]);
  });
  test("delivery wording never claims more than the backend knows", () => {
    expect(en["recState.sent"]).toMatch(/not confirmed/i);
    expect(en["sos.notice"]).toMatch(/not guaranteed/i);
    expect(en["req.accepted.note"]).toMatch(/does not guarantee/i);
  });
});
