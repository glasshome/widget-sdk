/**
 * One corner for the whole widget: the shell, the content clip and the slider
 * fill all round on `--widget-radius`, which tracks the host theme's radius
 * scale. A fixed radius on the shell, or a square clip inside it, is the bleed
 * a household sees when it drags Border Radius.
 *
 */

import { render } from "@solidjs/testing-library";
import { describe, expect, it } from "vitest";
import tokensCss from "../../src/framework/theming/tokens.css?raw";
import { Widget } from "../../src/framework/core/Widget";

function shell(container: HTMLElement) {
  const el = container.querySelector<HTMLElement>(".glasshome-widget");
  if (!el) throw new Error("widget shell did not render");
  return el;
}

// A selector can carry more than one rule (the shell has a token block and a
// material block), so every body is joined rather than taking the first.
function ruleBody(selector: string): string {
  const bodies: string[] = [];
  let from = 0;
  for (;;) {
    const start = tokensCss.indexOf(`${selector} {`, from);
    if (start === -1) break;
    const end = tokensCss.indexOf("}", start);
    bodies.push(tokensCss.slice(start, end));
    from = end + 1;
  }
  if (bodies.length === 0) throw new Error(`no rule for ${selector}`);
  return bodies.join("\n");
}

function clipPaths(): string[] {
  return tokensCss
    .split("clip-path:")
    .slice(1)
    .map((chunk) => chunk.slice(0, chunk.indexOf(";")).trim());
}

describe("widget radius", () => {
  it("rounds the shell on the token, not a fixed radius", () => {
    const { container } = render(() => <Widget />);
    expect(shell(container).className).toContain("rounded-xl");
  });

  it("takes the token from the host theme's radius scale", () => {
    expect(ruleBody(".glasshome-widget")).toContain("--widget-radius: var(--radius-xl, 12px)");
  });

  it("clips the content layer on the same corner", () => {
    expect(ruleBody(".glasshome-widget-grid:not(:has(> [data-part]))")).toContain(
      "border-radius: var(--widget-radius)",
    );
  });

  it("rounds every slider fill clip, horizontal and vertical", () => {
    const clips = clipPaths();
    expect(clips.length).toBeGreaterThan(1);
    for (const clip of clips) expect(clip).toContain("round var(--widget-radius)");
  });
});
