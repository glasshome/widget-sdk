import { render } from "@solidjs/testing-library";
import { type JSX } from "@solidjs/web";
import { describe, expect, it } from "vitest";
import { field } from "../../src/framework/config";
import { imageSrc } from "../../src/framework/image-src";
import { defineWidget } from "../../src/define-widget";
import { readDefinition } from "../../src/host";
import { STANDALONE_HOST } from "../../src/framework/hooks/standalone-host";
import { WidgetCtx } from "../../src/framework/hooks";

const manifest = {
  name: "image-probe",
  minSize: { w: 1, h: 1 },
  maxSize: { w: 2, h: 2 },
  sdkVersion: "^2.0.0",
};

const settings = {
  caption: field.text({ title: "Caption" }),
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
};

function mountProbe(read: () => (string | undefined)[], nested = false) {
  const seen: (string | undefined)[] = [];
  const Child = () => {
    seen.push(...read());
    return <p>child</p>;
  };
  const Layer = () => (
    <div>
      <Child />
    </div>
  );
  const widget = readDefinition(
    defineWidget({
      manifest: { ...manifest },
      settings,
      component: () => (nested ? <Layer /> : <Child />),
    }),
  );
  const Component = widget.component;
  render(() => (
    <WidgetCtx value={{ ...STANDALONE_HOST, updateConfig: () => {} }}>
      {(<Component config={{ pictures: [] }} />) as JSX.Element}
    </WidgetCtx>
  ));
  return seen;
}

describe("imageSrc", () => {
  const reads = () => [
    imageSrc("preset:porch"),
    imageSrc("preset:attic"),
    imageSrc("preset:constructor"),
    imageSrc(undefined),
    imageSrc(null),
  ];

  it("resolves a preset the widget's settings declare, and nothing else", () => {
    const read = mountProbe(reads);
    expect(read[0]).toBe("/p.webp");
    expect(read.slice(1).every((value) => value === undefined)).toBe(true);
    expect(read).toHaveLength(5);
  });

  it("resolves from a component nested under the widget, as a sheet's body is", () => {
    const read = mountProbe(reads, true);
    expect(read[0]).toBe("/p.webp");
    expect(read[1]).toBeUndefined();
  });

  it("takes one argument", () => {
    const typesOnly = () => {
      // @ts-expect-error the presets argument is gone
      imageSrc("preset:porch", {});
    };
    expect(typesOnly).toBeTypeOf("function");
  });
});
