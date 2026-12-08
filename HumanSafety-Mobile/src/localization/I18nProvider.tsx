import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { getLocales } from "expo-localization";
import { prefs } from "@/storage/secure";
import { en, type TKey } from "./en";
import { hi } from "./hi";
import { hinglish } from "./hinglish";

export type Language = "en" | "hi" | "hinglish";
const dictionaries: Record<Language, Partial<Record<TKey, string>>> = { en, hi, hinglish };
const warnedMissingKeys = new Set<string>();

/** Replaces {name} placeholders and logs keys missing from every catalog. */
export function translate(lang: Language, key: TKey, vars?: Record<string, string | number>): string {
  const template = dictionaries[lang][key] ?? en[key];
  if (template === undefined) {
    if (!warnedMissingKeys.has(key)) {
      warnedMissingKeys.add(key);
      console.warn(`[i18n] Missing translation key: ${key}`);
    }
    return key;
  }
  return vars ? template.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`)) : template;
}

interface I18nValue { lang: Language; locale: string; t: (key: TKey, vars?: Record<string, string | number>) => string; setLanguage: (l: Language) => void }
const I18nContext = createContext<I18nValue | null>(null);

export async function loadSavedLanguagePreference(): Promise<Language | null> {
  try {
    const saved = await prefs.get("lang");
    return saved === "en" || saved === "hi" || saved === "hinglish" ? saved : null;
  } catch (error) {
    console.warn("[i18n] Could not restore language preference.", error);
    return null;
  }
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLang] = useState<Language>(() => (getLocales()[0]?.languageCode === "hi" ? "hi" : "en"));
  useEffect(() => {
    void loadSavedLanguagePreference().then((saved) => {
      if (saved) setLang(saved);
    });
  }, []);
  const setLanguage = useCallback((l: Language) => {
    setLang(l);
    void Promise.resolve()
      .then(() => prefs.set("lang", l))
      .catch((error: unknown) => console.warn("[i18n] Could not save language preference.", error));
  }, []);
  const locale = lang === "hi" ? "hi-IN" : lang === "hinglish" ? "hi-Latn-IN" : "en-IN";
  const value = useMemo<I18nValue>(() => ({ lang, locale, t: (key, vars) => translate(lang, key, vars), setLanguage }), [lang, locale, setLanguage]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside I18nProvider");
  return ctx;
}
