import { HOLD_MS } from "@glasshome/ui";
import { useFakeTime } from "@glasshome/ui/testing";
import { render, screen } from "@solidjs/testing-library";
import { createSignal, flush } from "solid-js";
import { describe, expect, it, vi } from "vitest";
import "../../src/framework/theming/tokens.css";
import { Sheet } from "../../src/framework/sheet/sheet";
import { mouseOn } from "./harness/press";

describe("Sheet.Row hold", () => {
  it("holds with the handler it has now, given after the row mounted", async () => {
    useFakeTime();
    const onTap = vi.fn();
    const onHold = vi.fn();
    const [hold, setHold] = createSignal<{ run: () => void }>();
    render(() => <Sheet.Row icon="mdi:lightbulb" name="Ceiling" tap={onTap} hold={hold()?.run} />);
    setHold({ run: onHold });
    flush();
    const row = screen.getByRole("button", { name: /Ceiling/ });

    await mouseOn("down", row);
    await vi.advanceTimersByTimeAsync(HOLD_MS);
    await mouseOn("up", row);

    expect(onHold).toHaveBeenCalledOnce();
    expect(onTap).not.toHaveBeenCalled();
  });
});
