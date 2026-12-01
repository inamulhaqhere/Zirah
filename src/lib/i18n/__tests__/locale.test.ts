import { describe, expect, it } from "vitest";
import { dirFor, localeFromAcceptLanguage, localeFromCountry, resolveLocale } from "@/lib/i18n/locale";
import { translate } from "@/lib/i18n/dictionary";

describe("locale detection", () => {
  it("maps Urdu-speaking regions to Urdu and leaves other regions alone", () => {
    expect(localeFromCountry("PK")).toBe("ur");
    expect(localeFromCountry("ae")).toBe("ur");
    expect(localeFromCountry("DE")).toBeNull();
    expect(localeFromCountry(null)).toBeNull();
  });

  it("reads the highest-weighted supported language from Accept-Language", () => {
    expect(localeFromAcceptLanguage("ur-PK,ur;q=0.9,en;q=0.8")).toBe("ur");
    expect(localeFromAcceptLanguage("en-GB,en;q=0.9,ur;q=0.2")).toBe("en");
    expect(localeFromAcceptLanguage("fr-FR,de;q=0.8")).toBeNull();
    expect(localeFromAcceptLanguage("")).toBeNull();
  });

  it("prefers an explicit cookie, then region, then browser, then English", () => {
    expect(resolveLocale({ cookie: "en", country: "PK" })).toBe("en");
    expect(resolveLocale({ cookie: "bogus", country: "PK" })).toBe("ur");
    expect(resolveLocale({ country: "DE", acceptLanguage: "ur" })).toBe("ur");
    expect(resolveLocale({ country: "DE", acceptLanguage: "fr" })).toBe("en");
    expect(resolveLocale({})).toBe("en");
  });

  it("lays Urdu out right to left", () => {
    expect(dirFor("ur")).toBe("rtl");
    expect(dirFor("en")).toBe("ltr");
  });
});

describe("translate", () => {
  it("returns the English original for English", () => {
    expect(translate("en", "Courses")).toBe("Courses");
  });

  it("translates chrome strings and falls back for anything not yet translated", () => {
    expect(translate("ur", "Courses")).toBe("کورسز");
    expect(translate("ur", "Some string nobody translated yet")).toBe("Some string nobody translated yet");
  });
});
