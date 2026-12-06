import { render } from "@solidjs/testing-library";
import { type JSX } from "@solidjs/web";
import { describe, expect, it } from "vitest";
import { defineConfig, field } from "../../src/framework/config";
import { imageSrc } from "../../src/framework/image-src";
import { defineWidget } from "../../src/define-widget";
import { STANDALONE_HOST } from "../../src/framework/hooks/standalone-host";
import { WidgetCtx } from "../../src/framework/hooks";

const manifest = {
  name: "image-probe",
  minSize: { w: 1, h: 1 },
  maxSize: { w: 2, h: 2 },
  sdkVersion: "^2.0.0",
};

const settings = defineConfig({
  title: field.title(),
  pictures: field.list(
    field.group(
      {
        image: field.image({
          title: "Picture",
          presets: { porch: { src: "/p.webp", label: "Porch", thumb: "/p-thumb.webp" } },
        }),
      },
      { title: "Picture" },
    ),
    { title: "Pictures", max: 4, addLabel: "Add" },
  ),
});

function mountProbe(read: () => (string | undefined)[]) {
  const widget = defineWidget({
    manifest: { ...manifest },
    configSchema: settings,
    component: () => <p data-testid="read">{JSON.stringify(read())}</p>,
  });
  const Component = widget.component;
  const { container } = render(() => (
    <WidgetCtx value={{ ...STANDALONE_HOST, updateConfig: () => {} }}>
      {(<Component config={{ pictures: [] }} />) as JSX.Element}
    </WidgetCtx>
  ));
  return JSON.parse(container.querySelector("p")?.textContent ?? "[]") as (string | undefined)[];
}

describe("imageSrc", () => {
  it("resolves a preset the widget's settings declare, and nothing else", () => {
    const read = mountProbe(() => [
      imageSrc("preset:porch"),
      imageSrc("preset:attic"),
      imageSrc("preset:constructor"),
      imageSrc(undefined),
      imageSrc(null),
    ]);
    expect(read[0]).toBe("/p.webp");
    expect(read.slice(1)).toEqual([null, null, null, null]);
  });

  it("takes one argument", () => {
    const typesOnly = () => {
      // @ts-expect-error the presets argument is gone
      imageSrc("preset:porch", {});
    };
    expect(typesOnly).toBeTypeOf("function");
  });
});
