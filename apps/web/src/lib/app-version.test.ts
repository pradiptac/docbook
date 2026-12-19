import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { version } from "../../package.json";
import { SoftwareNotice } from "@/components/layout/software-notice";
import {
  APP_VERSION,
  composeAppVersion,
  formatAppVersion,
  softwareCopyrightLine,
} from "./app-version";

describe("app version", () => {
  it("reads the web package version", () => {
    expect(APP_VERSION).toBe(version);
    expect(formatAppVersion()).toBe(`v${version}`);
  });

  it("uses the build number as the last part when there is one", () => {
    expect(composeAppVersion("0.1.0", "142")).toBe("0.1.142");
    expect(composeAppVersion("1.4.2", "2612191030")).toBe("1.4.2612191030");
    expect(composeAppVersion("0.1.0", undefined)).toBe("0.1.0");
    expect(composeAppVersion("0.1.0", "abc")).toBe("0.1.0");
  });

  it("uses the Altis copyright line", () => {
    expect(softwareCopyrightLine()).toBe(
      "© 2026 Altis Infonet Private Limited. All rights reserved.",
    );
  });
});

describe("SoftwareNotice", () => {
  it("keeps copyright and version on one line", () => {
    const html = renderToStaticMarkup(createElement(SoftwareNotice));
    expect(html.match(/<p\b/g)).toHaveLength(1);
  });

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
