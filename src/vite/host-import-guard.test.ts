import { describe, expect, test } from "bun:test";
import { hostImportGuard, isHostImportSource } from "./import-guards";

describe("isHostImportSource", () => {
  test("flags widget source importing the host subpath, static or dynamic", () => {
    const file = "/repo/src/light/index.tsx";
    expect(
      isHostImportSource(file, 'import { WidgetCtx } from "@glasshome/widget-sdk/host";'),
    ).toBe(true);
    expect(
      isHostImportSource(file, "import {\n  injectTokens,\n} from '@glasshome/widget-sdk/host'"),
    ).toBe(true);
    expect(isHostImportSource(file, 'const h = await import("@glasshome/widget-sdk/host");')).toBe(
      true,
    );
    expect(isHostImportSource(file, 'import "@glasshome/widget-sdk/host";')).toBe(true);
  });

  test("ignores the entry, other subpaths, lookalikes and dependencies", () => {
    const file = "/repo/src/light/index.tsx";
    expect(isHostImportSource(file, 'import { useEntity } from "@glasshome/widget-sdk";')).toBe(
      false,
    );
    expect(isHostImportSource(file, 'import { useHass } from "@glasshome/widget-sdk/hass";')).toBe(
      false,
    );
    expect(isHostImportSource(file, 'import x from "@glasshome/widget-sdk/hosting";')).toBe(false);
    expect(
      isHostImportSource(
        "/repo/node_modules/dep/index.js",
        'import x from "@glasshome/widget-sdk/host";',
      ),
    ).toBe(false);
  });
});

describe("hostImportGuard", () => {
  test("refuses a widget file with a message naming the file and the way out", () => {
    const transform = hostImportGuard().transform as (code: string, id: string) => unknown;
    expect(() =>
      transform(
        'import { WidgetCtx } from "@glasshome/widget-sdk/host";',
        "/repo/src/light/index.tsx",
      ),
    ).toThrow(/must not import "@glasshome\/widget-sdk\/host".*useWidgetContext/s);
    expect(
      transform('import { useEntity } from "@glasshome/widget-sdk";', "/repo/src/light/index.tsx"),
    ).toBeNull();
  });
});
