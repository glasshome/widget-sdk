import { type HostWidgetContext } from "./use-widget-context";
import { PLAIN_GLASS } from "./use-widget";

/** What a `<Widget>` outside any host reads: every control draws, nothing holds. */
export const STANDALONE_HOST: HostWidgetContext = {
  updateConfig: () => {},
  canCall: () => true,
  dashboard: () => null,
  viewer: () => ({ name: null }),
  material: () => PLAIN_GLASS,
  onHoldable: () => {},
  onHeld: () => {},
};
