import { render, screen } from "@solidjs/testing-library";
import { createMemo } from "solid-js";
import { afterEach, describe, expect, it } from "vitest";
import { STANDALONE_HOST } from "../../src/framework/hooks/standalone-host";
import { WidgetCtx } from "../../src/framework/hooks/use-widget-context";
import { useWidget } from "../../src/framework/hooks/use-widget";
import { isDark } from "../../src/theme";

const html = document.documentElement;

afterEach(() => {
  html.classList.remove("dark", "reduce-motion");
});

describe("the home's theme from <html>", () => {
  it("isDark() reads the class at once and runs a memo again when the home flips", async () => {
    render(() => {
      const mode = createMemo(() => (isDark() ? "dark" : "light"));
      return <span data-testid="mode">{mode()}</span>;
    });
    expect(screen.getByTestId("mode").textContent).toBe("light");
    html.classList.add("dark");
    expect(isDark()).toBe(true);
    await expect.poll(() => screen.getByTestId("mode").textContent).toBe("dark");
    html.classList.remove("dark");
    await expect.poll(() => screen.getByTestId("mode").textContent).toBe("light");
  });

  it("widget.reducedMotion() follows the home's Reduce motion setting", async () => {
    render(() => {
      const Probe = () => {
        const widget = useWidget();
        return <span data-testid="reduced">{String(widget.reducedMotion())}</span>;
      };
      return (
        <WidgetCtx value={STANDALONE_HOST}>
          <Probe />
        </WidgetCtx>
      );
    });
    expect(screen.getByTestId("reduced").textContent).toBe("false");
    html.classList.add("reduce-motion");
    await expect.poll(() => screen.getByTestId("reduced").textContent).toBe("true");
    html.classList.remove("reduce-motion");
    await expect.poll(() => screen.getByTestId("reduced").textContent).toBe("false");
  });
});
