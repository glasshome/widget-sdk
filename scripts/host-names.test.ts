import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { expect, test } from "bun:test";
import { exportNames } from "@glasshome/widget-contract/sdk-floor";

const entry = resolve(import.meta.dir, "../dist/host/index.js");

// test-change-ok: the host entry serves resolveStoredConfig and catalogLookup
test("widget-sdk/host serves the host names", () => {
  const read = (path: string) => (existsSync(path) ? readFileSync(path, "utf-8") : null);
  const names = exportNames(readFileSync(entry, "utf-8"), (spec) =>
    read(resolve(dirname(entry), spec)),
  );
  expect([...(names ?? [])].sort()).toEqual(
    [
      "CameraSourceContext",
      "HostI18nContext",
      "SDK_VERSION",
      "WidgetCtx",
      "delegateInside",
      "injectTokens",
      // test-change-ok: the host entry serves installPressAuthority, which a realm installs before any widget runs
      "installPressAuthority",
      "loadSdkCatalog",
      "catalogLookup",
      "provideCameraSource",
      // test-change-ok: the host entry serves readDefinition, the one reader of a sealed definition
      "readDefinition",
      "resolveStoredConfig",
      "useCameraSource",
    ].sort(),
  );
});
