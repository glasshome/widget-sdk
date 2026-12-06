import { FILE_PATH } from "@glasshome/widget-contract/sidecars";
import type { HostWidgetContext } from "../hooks/use-widget-context";

/**
 * The URL of `name`, one of this widget's own files; null on a host that serves none.
 * For sources set from script (`<img src>`, `style.backgroundImage`); a widget stylesheet's `url()` cannot reach these files.
 */
export function assetUrl(ctx: Pick<HostWidgetContext, "assetBase">, name: string): string | null {
  if (!FILE_PATH.test(`files/${name}`)) {
    throw new TypeError(
      `asset("${name}"): a file name is lowercase letters, digits and dashes ending in .png, .jpg or .webp`,
    );
  }
  const base = ctx.assetBase?.() ?? null;
  return base === null ? null : `${base}${name}`;
}
