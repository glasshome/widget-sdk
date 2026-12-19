import { FROSTED, type MaterialTerms, materialTerms } from "@glasshome/ui/tokens";
import { type Accessor, createSignal, type Setter, useContext } from "solid-js";
import { DefinitionContext } from "../definition-context";
import { htmlHasClass, isDark } from "../../theme";
import { assetUrl } from "../i18n/assets";
import {
  type HostWidgetContext,
  WidgetCtx,
  type WidgetDashboard,
  type WidgetMaterial,
} from "./use-widget-context";
import type { SheetPage } from "../sheet/page-stack";
import { sheetState } from "./sheet-state";
import { type WidgetStateDoor, widgetStateDoor } from "./use-widget-state";
import { widgetNameOf } from "./widget-name";
import { REGISTRY_KEY } from "./widget-registry";

/** Who is looking: a signed-in person. */
export interface WidgetMember {
  name: string;
}

/** The one door from a widget to the slot it runs in. */
export interface WidgetHandle {
  /** Saves the widget's settings. */
  updateConfig(config: object): void;
  /** The dashboard this widget sits on; null when the host passes none. */
  dashboard: Accessor<WidgetDashboard | null>;
  /** The person looking; null when nobody is signed in on this screen. */
  member: Accessor<WidgetMember | null>;
  /** The material the home wears, by id with its terms. Style from `--material-*`; read this to decide, never to paint. */
  material: Accessor<{ id: string; terms: Readonly<MaterialTerms> }>;
  /** What this widget is called: the name the home gave it, else its area's or its one entity's name, else its localized manifest name. */
  name: Accessor<string>;
  /** The shell's box in CSS px; 0 by 0 until `<Widget>` has measured it. */
  size: Accessor<{ width: number; height: number }>;
  /** False while the shell is scrolled out of view; true before it mounts. */
  visible: Accessor<boolean>;
  /** The device asks for reduced motion, or the home's Reduce motion is on. */
  reducedMotion: Accessor<boolean>;
  /** The home's mode. */
  colorScheme: Accessor<"light" | "dark">;
  /** The URL of one of this widget's own files, such as `asset("hero.png")`; null on a host that serves none. */
  asset(name: string): string | null;
  /** Opens a page: the sheet's root when it is closed, stacked with Back when it is open; with none, the `sheet` view of `<Widget>` as the root. Opens only while a press inside the widget is handled. */
  openSheet(page?: SheetPage): void;
  /** Closes the sheet and every page on it. */
  closeSheet(): void;
  /**
   * A small value kept across reloads for this widget on this board and this person: `[value, set]`.
   * A stored value that is not the fallback's type, or that `accept` turns down, reads as the fallback. `set` returns the
   * host's verdict; anything but `"ok"` changed nothing, and a value that would not survive a JSON round trip through
   * `accept` is refused as `"value"`. A fallback other than a string, number, boolean or list of strings needs `accept`.
   */
  state: WidgetStateDoor;
}

export const PLAIN_GLASS: WidgetMaterial = { id: FROSTED.preset, terms: materialTerms(FROSTED) };

interface SlotState {
  size: Accessor<{ width: number; height: number }>;
  setSize: Setter<{ width: number; height: number }>;
  visible: Accessor<boolean>;
  setVisible: Setter<boolean>;
}

const slots = new WeakMap<object, SlotState>();

/** `<Widget>` hands its parts a copy of the host context; this is the context the slot owns. */
const slotKey = (ctx: object): object => (ctx as { [REGISTRY_KEY]?: object })[REGISTRY_KEY] ?? ctx;

/** What `<Widget>` measures for the slot, keyed by the slot's context; created on first use. */
export function slotState(ctx: object): SlotState {
  const key = slotKey(ctx);
  let state = slots.get(key);
  if (!state) {
    const [size, setSize] = createSignal({ width: 0, height: 0 });
    const [visible, setVisible] = createSignal(true);
    state = { size, setSize, visible, setVisible };
    slots.set(key, state);
  }
  return state;
}

let deviceReducesMotion: Accessor<boolean> | undefined;

function deviceReduced(): boolean {
  if (!deviceReducesMotion) {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      deviceReducesMotion = () => false;
    } else {
      const query = window.matchMedia("(prefers-reduced-motion: reduce)");
      const [matches, setMatches] = createSignal(query.matches);
      query.addEventListener("change", (event) => setMatches(event.matches));
      deviceReducesMotion = matches;
    }
  }
  return deviceReducesMotion();
}

const handles = new WeakMap<object, WidgetHandle>();

function buildHandle(ctx: HostWidgetContext): WidgetHandle {
  const host: Partial<HostWidgetContext> = ctx;
  const state = slotState(ctx);
  let seenTerms: MaterialTerms | undefined;
  let material: { id: string; terms: Readonly<MaterialTerms> } | undefined;
  let member: WidgetMember | undefined;
  const sheet = sheetState(ctx);
  const definition = useContext(DefinitionContext);
  return Object.freeze({
    updateConfig: (config: object) => ctx.updateConfig(config as Record<string, unknown>),
    dashboard: () => host.dashboard?.() ?? null,
    member: () => {
      const name = host.viewer?.().name;
      if (typeof name !== "string") return null;
      if (member?.name !== name) member = { name };
      return member;
    },
    material: () => {
      const worn = host.material?.() ?? PLAIN_GLASS;
      if (!material || worn.terms !== seenTerms || worn.id !== material.id) {
        seenTerms = worn.terms;
        material = { id: worn.id, terms: Object.freeze({ ...worn.terms }) };
      }
      return material;
    },
    name: () => widgetNameOf(ctx, definition),
    size: state.size,
    visible: state.visible,
    reducedMotion: () => deviceReduced() || htmlHasClass("reduce-motion"),
    colorScheme: () => (isDark() ? "dark" : "light"),
    asset: (name: string) => assetUrl(ctx, name),
    openSheet: sheet.openSheet,
    closeSheet: sheet.closeSheet,
    state: widgetStateDoor(ctx),
  });
}

/** What this widget reads and does in its slot. Call it in the component body or under `<Widget>`; it throws outside a widget. */
export function useWidget(): WidgetHandle {
  const ctx = useContext(WidgetCtx);
  if (!ctx) throw new Error("useWidget must be used within a widget");
  const key = slotKey(ctx);
  let handle = handles.get(key);
  if (!handle) {
    handle = buildHandle(ctx);
    handles.set(key, handle);
  }
  return handle;
}
