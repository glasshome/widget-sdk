import { STANDALONE_HOST } from "../hooks/standalone-host";
import { describe, expect, test } from "bun:test";
import { children, createComponent, createRoot } from "solid-js";
import { type HostWidgetContext, WidgetCtx } from "../hooks/use-widget-context";
import type { WidgetI18n } from "./context";
import { i18nScope } from "./context";
import { formattersOf } from "./format";

const formatters = (name: string) => formattersOf(i18nScope(name));

function inWidget(formatting: string, read: () => string): string {
  const i18n: WidgetI18n = {
    language: "en",
    formatting,
    catalog: null,
    sdk: null,
    ui: null,
    states: null,
  };
  const ctx: HostWidgetContext = {
    ...STANDALONE_HOST,
    updateConfig: () => {},
    i18n: () => i18n,
  };
  let out = "";
  createRoot((dispose) => {
    children(() =>
      createComponent(WidgetCtx, {
        value: ctx,
        get children() {
          out = read();
          return null;
        },
      }),
    )();
    dispose();
  });
  return out;
}

describe("formatNumber", () => {
  test("writes the formatting locale's decimal mark", () => {
    expect(inWidget("de-DE", () => formatters("formatNumber").formatNumber(21.5))).toBe("21,5");
    expect(inWidget("en-US", () => formatters("formatNumber").formatNumber(21.5))).toBe("21.5");
  });

  test("refuses to run outside a widget", () => {
    expect(() => formatters("formatNumber").formatNumber(21.5)).toThrow(
      "formatNumber() must run inside a widget",
    );
  });
});

describe("formatTemperature", () => {
  test("writes the number in the formatting locale beside its unit", () => {
    expect(inWidget("fr-FR", () => formatters("formatTemperature").formatTemperature(21.5))).toBe(
      "21,5 °C",
    );
  });

  test("keeps the unit it was given and never converts", () => {
    expect(
      inWidget("en-US", () =>
        formatters("formatTemperature").formatTemperature(70.7, { unit: "°F" }),
      ),
    ).toBe("70.7 °F");
  });

  test("a small negative that rounds to zero shows 0, never -0", () => {
    expect(
      inWidget("en-US", () =>
        formatters("formatTemperature").formatTemperature(-0.3, { digits: 0 }),
      ),
    ).toBe("0 °C");
    expect(
      inWidget("fr-FR", () =>
        formatters("formatTemperature").formatTemperature(-0.04, { digits: 1 }),
      ),
    ).toBe("0,0 °C");
    expect(
      inWidget("en-US", () =>
        formatters("formatTemperature").formatTemperature(-2.4, { digits: 0 }),
      ),
    ).toBe("-2 °C");
  });
});

describe("formatDate", () => {
  test("writes a date in the formatting locale", () => {
    const date = new Date(Date.UTC(2026, 10, 3));
    expect(
      inWidget("de-DE", () =>
        formatters("formatDate").formatDate(date, {
          day: "numeric",
          month: "short",
          timeZone: "UTC",
        }),
      ),
    ).toBe("3. Nov.");
  });

  test("an empty or unknown zone writes in the device zone", () => {
    const date = new Date(Date.UTC(2026, 10, 3, 12));
    const base = { hour: "numeric", minute: "2-digit" } as const;
    const device = inWidget("de-DE", () => formatters("formatDate").formatDate(date, base));
    expect(
      inWidget("de-DE", () => formatters("formatDate").formatDate(date, { ...base, timeZone: "" })),
    ).toBe(device);
    expect(
      inWidget("de-DE", () =>
        formatters("formatDate").formatDate(date, { ...base, timeZone: "Not/AZone" }),
      ),
    ).toBe(device);
  });
});

describe("formatRelative", () => {
  test("writes a relative time in the formatting locale", () => {
    expect(
      inWidget("fr-FR", () =>
        formatters("formatRelative").formatRelative(-1, "day", { numeric: "auto" }),
      ),
    ).toBe("hier");
  });
});

describe("formatDateParts", () => {
  const options: Intl.DateTimeFormatOptions = {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
  };
  const moment = Date.UTC(2026, 10, 3, 15, 4);

  test("formatDateParts follows the formatting locale", () => {
    const american = inWidget("en-US", () =>
      formatters("formatDateParts")
        .formatDateParts(moment, options)
        .map((part) => `${part.type}:${part.value}`)
        .join("|"),
    );
    expect(american).toContain("dayPeriod:PM");
    const german = inWidget("de-DE", () =>
      formatters("formatDateParts")
        .formatDateParts(moment, options)
        .map((part) => `${part.type}:${part.value}`)
        .join("|"),
    );
    expect(german).not.toContain("dayPeriod");
    expect(german).toContain("hour:15");
  });

  test("an empty or unknown zone gives the device zone parts", () => {
    const read = (timeZone: string) =>
      inWidget("de-DE", () =>
        formatters("formatDateParts")
          .formatDateParts(moment, { hour: "numeric", minute: "2-digit", timeZone })
          .map((part) => part.value)
          .join(""),
      );
    const device = inWidget("de-DE", () =>
      formatters("formatDateParts")
        .formatDateParts(moment, { hour: "numeric", minute: "2-digit" })
        .map((part) => part.value)
        .join(""),
    );
    expect(read("")).toBe(device);
    expect(read("Not/AZone")).toBe(device);
  });
});
