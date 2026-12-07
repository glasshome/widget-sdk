import { describe, expect, it } from "vitest";
import guide from "../../guide/widgets.md?raw";
import { SDK_2_REMOVED } from "../../scripts/sdk-2-surface";
import * as sdk from "../../src";
import { Widget } from "../../src/framework/core/Widget";

const code = [...guide.matchAll(/`([^`]+)`/g)].map((m) => m[1] ?? "");

describe("the widget guide", () => {
  it("names only Widget parts that exist", () => {
    const parts = code.flatMap((c) => [...c.matchAll(/\bWidget\.([A-Z]\w+)/g)].map((m) => m[1]));
    expect(parts.length).toBeGreaterThan(0);
    const widget = Widget as unknown as Record<string, unknown>;
    for (const part of parts) expect(widget[part as string], `Widget.${part}`).toBeDefined();
  });

  it("names only SDK exports", () => {
    const names = code
      .map((c) => c.replace(/\(\)$/, ""))
      .filter((c) => /^(use[A-Z]|Panel|is)[A-Za-z]*$|^[A-Z][a-z]+(?:[A-Z][a-z]+)*$/.test(c))
      .filter((c) => c !== "Widget" && c !== "Index");
    expect(names.length).toBeGreaterThan(10);
    for (const name of names) expect(sdk, name).toHaveProperty(name);
  });

  it("tells an SDK 1 author the command", () =>
    expect(guide.split("\n")[2]).toContain("bunx @glasshome/widget-cli@1 upgrade"));

  it("imports and names no removed export", () => {
    const imported = [
      ...guide.matchAll(/import\s*\{([^}]*)\}\s*from\s*"@glasshome\/widget-sdk"/g),
    ].flatMap((m) => (m[1] ?? "").split(",").map((n) => n.trim().replace(/^type\s+/, "")));
    const spans = [...guide.matchAll(/`([A-Za-z_]\w*)`/g)].map((m) => m[1] ?? "");
    expect([...imported, ...spans].filter((n) => SDK_2_REMOVED.includes(n))).toEqual([]);
  });

  it("names no manifest.json", () => expect(guide).not.toContain("manifest.json"));
});
