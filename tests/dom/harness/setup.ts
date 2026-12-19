import "./styles.css";
import { installDenyFetch } from "@glasshome/ui/testing";
import { installSolidDiagnosticGuard } from "./solid-diagnostics";
import { configure } from "@solidjs/testing-library";
import { afterEach } from "vitest";

installDenyFetch();
installSolidDiagnosticGuard();

// test-change-ok hang guard for findBy* and waitFor, matching the expect.poll guard in vitest.config.ts
configure({ asyncUtilTimeout: 4_000 });

// Removing a full-screen element leaves its exit in flight, which cancels the next test's full screen.
afterEach(async () => {
  if (!document.fullscreenElement) return;
  const left = new Promise((done) =>
    document.addEventListener("fullscreenchange", done, { once: true }),
  );
  await document.exitFullscreen();
  await left;
});
