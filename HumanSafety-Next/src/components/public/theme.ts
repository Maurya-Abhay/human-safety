"use client";

import { useSyncExternalStore } from "react";

const themeStorageKey = "humansafety-public-theme";
const themeChangeEvent = "humansafety-public-theme-change";
export type Theme = "light" | "dark";

function getThemeSnapshot(): Theme {
  if (typeof window === "undefined") return "light";
  return window.localStorage.getItem(themeStorageKey) === "dark" ? "dark" : "light";
}

function subscribeToTheme(callback: () => void) {
  window.addEventListener(themeChangeEvent, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(themeChangeEvent, callback);
    window.removeEventListener("storage", callback);
  };
}

export function usePublicTheme() {
  return useSyncExternalStore(subscribeToTheme, getThemeSnapshot, () => "light");
}

export function setPublicTheme(theme: Theme) {
  window.localStorage.setItem(themeStorageKey, theme);
  document.documentElement.dataset.publicTheme = theme;
  document.documentElement.classList.toggle("dark", theme === "dark");
  window.dispatchEvent(new Event(themeChangeEvent));
}
