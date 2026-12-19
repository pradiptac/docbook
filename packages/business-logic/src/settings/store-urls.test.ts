import { describe, expect, it } from "vitest";
import { SETTINGS_DEFS, validateSettingValue } from "./service";

describe("app store link settings", () => {
  it("are listed under general settings", () => {
    const keys = SETTINGS_DEFS.general.map((d) => d.key);
    expect(keys).toContain("general.play_store_url");
    expect(keys).toContain("general.app_store_url");
  });

  it("accept https links on the store's own host", () => {
    expect(
      validateSettingValue(
        "general.play_store_url",
        "https://play.google.com/store/apps/details?id=com.example.app",
      ),
    ).toBeNull();
    expect(
      validateSettingValue(
        "general.app_store_url",
        "https://apps.apple.com/in/app/example/id1234567890",
      ),
    ).toBeNull();
    expect(validateSettingValue("general.app_store_url", "")).toBeNull();
  });

  it("reject other hosts, http and malformed links", () => {
    expect(
      validateSettingValue("general.play_store_url", "https://evil.example/app"),
    ).toMatch(/play\.google\.com/);
    expect(
      validateSettingValue(
        "general.app_store_url",
        "http://apps.apple.com/in/app/example/id1",
      ),
    ).toMatch(/https/);
    expect(validateSettingValue("general.play_store_url", "play store")).toMatch(
      /https/,
    );
  });

  it("leave other settings alone", () => {
    expect(validateSettingValue("general.tagline", "anything")).toBeNull();
  });
});
