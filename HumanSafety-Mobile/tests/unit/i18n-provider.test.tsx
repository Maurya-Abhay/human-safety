import { prefs } from "@/storage/secure";
import { loadSavedLanguagePreference } from "@/localization/I18nProvider";

afterEach(() => jest.restoreAllMocks());

test("a synchronous preference-storage failure falls back to the device language", async () => {
  jest.spyOn(prefs, "get").mockImplementation(() => {
    throw new Error("storage unavailable");
  });
  const warning = jest.spyOn(console, "warn").mockImplementation(() => undefined);

  await expect(loadSavedLanguagePreference()).resolves.toBeNull();
  expect(warning).toHaveBeenCalledWith("[i18n] Could not restore language preference.", expect.any(Error));
});

test("restores Hinglish as a saved language preference", async () => {
  jest.spyOn(prefs, "get").mockResolvedValue("hinglish");
  await expect(loadSavedLanguagePreference()).resolves.toBe("hinglish");
});
