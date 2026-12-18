import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { version } from "../../package.json";
import { SoftwareNotice } from "@/components/layout/software-notice";
import {
  APP_VERSION,
  formatAppVersion,
  softwareCopyrightLine,
} from "./app-version";

describe("app version", () => {
  it("reads the web package version", () => {
    expect(APP_VERSION).toBe(version);
    expect(formatAppVersion()).toBe(`v${version}`);
  });

  it("uses the Altis copyright line", () => {
    expect(softwareCopyrightLine()).toBe(
      "© 2026 Altis Infonet Private Limited. All rights reserved.",
    );
  });
});

describe("SoftwareNotice", () => {
  it("links the vendor and shows the package version", () => {
    const html = renderToStaticMarkup(createElement(SoftwareNotice));
    expect(html).toContain("© 2026");
    expect(html).toContain("Altis Infonet Private Limited");
    expect(html).toContain(". All rights reserved.");
    expect(html).toContain('href="https://www.altisinfonet.com/"');
    expect(html).toContain('target="_blank"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain(`>${formatAppVersion(version)}<`);
  });
});
