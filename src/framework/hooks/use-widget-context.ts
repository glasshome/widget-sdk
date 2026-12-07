import type { EntityCommandRpc } from "@glasshome/sync-layer/guest";
import type { MaterialTerms } from "@glasshome/ui/tokens";
import type { WidgetStateVerdict } from "@glasshome/widget-contract/state";
import { createContext, useContext } from "solid-js";
import type { WidgetI18n } from "../i18n/context";
import type { NoFormattedFields } from "../i18n/format";

/**
 * Reactive widget context.
 *
 * Visual scale (icon size, text size, padding, layout direction) lives in
 * CSS via container queries on `.glasshome-widget`. This context only
 * carries host RPC (updateConfig, dialog opener, service calls); a widget
 * reads it through `useWidget()`.
 */
export interface WidgetDimensions {
  width: number;
  height: number;
}

export interface WidgetDashboard {
  name: string;
  icon: string;
  areaId: string | null;
}

/** Capability-routed service call: an RPC into the host's HA bridge worker,
    validated there against the widget's granted capabilities. Pass
    `{ returnResponse: true }` for services that return data (e.g.
    `todo.get_items`); the resolved value is the HA service response, else
    `undefined`. Data refuses formatted text: send the number. */
export type ServiceCallFn = <
  D extends Record<string, unknown> & NoFormattedFields<D> = Record<string, unknown>,
>(
  domain: string,
  service: string,
  serviceData?: D,
  target?: Record<string, unknown>,
  options?: { returnResponse?: boolean },
) => Promise<unknown>;

export interface WidgetViewer {
  /** The signed-in person's name, or null for a paired screen. */
  name: string | null;
}

export interface WidgetMaterial {
  /** The preset today; a shared material's id once materials can be shared. */
  id: string;
  terms: MaterialTerms;
}

/** Values a widget keeps across reloads. `read` is reactive; `write(key, undefined)` deletes; a refused write changes nothing. */
export interface WidgetStateStore {
  read(key: string): unknown;
  write(key: string, value: unknown): WidgetStateVerdict;
}

/** What a host provides a mounted widget: dash's slot, the realm's guest and the preview host. */
export interface HostWidgetContext {
  updateConfig: (config: Record<string, unknown>) => void;
  /** Host RPC: `<Widget>` registers its opener here so the host can
      open the widget's dialog on a chosen tab. Called with `null` on cleanup. */
  registerDialogOpener?: (open: ((tab?: string) => void) | null) => void;
  /** Present when the host mounts the widget; the service hooks route
      through it. Absent in previews/tests (direct sync-layer fallback). */
  callService?: ServiceCallFn;
  /** Whether the widget's own grant lets it make this call, so a control it cannot run is never drawn. */
  canCall: (domain: string, service: string, entityIds: string[]) => boolean;
  /** The home's command door: checks the widget's grant, then lowers the command. Answers `{ deadlineMs }`, how long the home takes to report. Absent: every command is refused. */
  runCommand?: (rpc: EntityCommandRpc) => Promise<unknown>;
  /** Whether the widget's own grant covers the command. */
  canRun?: (rpc: Omit<EntityCommandRpc, "value">) => boolean;
  /** The dashboard this instance sits on. */
  dashboard: () => WidgetDashboard | null;
  /** The name the home gave this placed widget; null when it has none. */
  name?: () => string | null;
  /** Who is looking. */
  viewer: () => WidgetViewer;
  /** The material the home wears. */
  material: () => WidgetMaterial;
  /** True when the household turned on Developer Mode; widget dialogs show Debug only then. */
  developer?: () => boolean;
  /** The host's word on whether a person's press for this widget is being handled now; without it the SDK watches presses itself. */
  pressing?: () => boolean;
  /** The host's word on whether a finger it saw go down on this widget is still down; a hold's own action counts as the press then. */
  held?: () => boolean;
  /** The tile's box on the page, so a held tile's sheet opens beside it. Absent: it opens centred. */
  anchor?: () => HTMLElement | undefined;
  /** Host hook: whether holding this widget opens anything. */
  onHoldable: (holds: boolean) => void;
  /** Host hook: what moves this widget's slide by whole scroll wheel notches; null when nothing does. */
  registerStepper?: (step: ((notches: number) => void) | null) => void;
  /** Host hook: a hold on this widget fired. */
  onHeld: () => void;
  /** Host hook: the widget's shell, its tone and its lift (null for the defaults); null when the shell goes. A host that sets it draws the shell's outer glow and shadow, and the widget draws none of its own. */
  onShell?: (shell: { tone: string | null; lift: number | null } | null) => void;
  /** Kept by the host across reloads, for this widget and this person. */
  state?: WidgetStateStore;
  /** The member's language and the catalogs for this instance. Absent: the widget speaks its bundled English. */
  i18n?: () => WidgetI18n | undefined;
  /** Where this widget's own files are served from; null when it has none. */
  assetBase?: () => string | null;
}

export const WidgetCtx = createContext<HostWidgetContext | null>(null);

export function useWidgetContext(): HostWidgetContext {
  const context = useContext(WidgetCtx);
  if (!context) {
    throw new Error("useWidgetContext must be used within a Widget component");
  }
  return context;
}
