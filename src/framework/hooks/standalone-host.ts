import { type HostWidgetContext } from "./use-widget-context";
import { PLAIN_GLASS } from "./use-material";
import { EMPTY_DASHBOARD } from "./use-widget-dashboard";
import { NOBODY } from "./use-widget-viewer";

/** What a `<Widget>` outside any host reads: every control draws, nothing holds. */
export const STANDALONE_HOST: HostWidgetContext = {
  updateConfig: () => {},
  canCall: () => true,
  dashboard: () => EMPTY_DASHBOARD,
  viewer: () => NOBODY,
  material: () => PLAIN_GLASS,
  onHoldable: () => {},
  onHeld: () => {},
};
