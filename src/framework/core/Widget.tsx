/**
 * Widget — main container component.
 *
 * Renders the shell (gradient, border highlight, channel vars) and provides
 * a minimal context (updateConfig, host RPC) and reports the shell's measured
 * box and visibility to the slot's handle (`useWidget()`). All visual scale (icon size, text size, padding, gap, content layout
 * direction, slider fill orientation) lives in pure CSS via container queries
 * on `.glasshome-widget`. The widget reacts to its own rendered box without
 * any JS measurement.
 */

import {
  createEffect,
  createMemo,
  createSignal,
  onCleanup,
  onSettled,
  Show,
  untrack,
  useContext,
} from "solid-js";
import { Icon } from "@glasshome/ui/solid";
import { useConnection, useEntities, useHome } from "@glasshome/sync-layer/solid";
import { type JSX } from "@solidjs/web";
import {
  WidgetSliderFill,
  type WidgetSliderFill as WidgetSliderFillType,
} from "../backgrounds/WidgetSliderFill";
import { WIDGET_Z } from "../design-system/z-index";
import { useGestureBag } from "../gestures/use-widget-gestures";
import { createWidgetSlide, type WidgetSlide } from "../gestures/widget-slide";
import { DefinitionContext } from "../definition-context";
import { listsAsGroup } from "../commands/table";
import { allEntityIds, entityKeys, firstAreaKey, firstEntityIds } from "../first-entity-key";
import { dialogOpeners, sheetState } from "../hooks/sheet-state";
import { type SheetScope, WidgetDialog } from "../dialogs/WidgetDialog";
import { warmSheets } from "../dialogs/warm-dialogs";
import { watchPresses } from "../sheet/press-turn";
import { STANDALONE_HOST } from "../hooks/standalone-host";
import { type HostWidgetContext, WidgetCtx } from "../hooks/use-widget-context";
import { slotState } from "../hooks/use-widget";
import { widgetNameOf } from "../hooks/widget-name";
import { hostContextOf, REGISTRY_KEY, widgetRegistry } from "../hooks/widget-registry";
import type { JsonValue } from "../types";
import * as Anatomy from "../components/anatomy";
import { WidgetControl } from "../components/control";
import { WidgetInput } from "../components/input";
import { WidgetMeter } from "../components/meter";
import { WidgetSlides } from "../components/slides";
import { Camera } from "../../media/camera-stream";
import { toneCss, type Tone } from "../theming";
import { injectTokens } from "../theming/tokens";
import { sdkI18n } from "../i18n/sdk-text";
import { cn } from "../utils/cn";

interface WidgetEmptyText {
  title?: string;
  message?: string;
}

interface WidgetProps {
  /** One of the six tone names, or any CSS colour. The shell, its halo and the sheet wear it. */
  tone?: Tone | (string & {});
  /** Second-stop gradient color (`--widget-color-to`). */
  toneTo?: string;
  loading?: boolean;
  class?: string;
  /** The empty state: drawn while every entity setting is empty. `true` or text forces it, `false` withholds it. */
  empty?: boolean | WidgetEmptyText;
  /** Runs on a tap, a click or Enter. */
  tap?: () => void;
  /** Runs on a hold, in place of opening the sheet. A no-op opts a full-bleed interactive widget out. */
  hold?: () => void;
  /** What a hold opens: only what the shell cannot show. `scope` reads the first entity setting. Absent: a hold opens the settings. */
  sheet?: (scope: SheetScope) => JSX.Element;
  /** The sheet's width. */
  sheetSize?: "sm" | "md" | "full";
  /** What the Debug tab adds to the config, the entities and the commands it shows by itself. A key named config, entities or commands is ignored. */
  debug?: JsonValue;
  /** A command (or a plain value) a finger slides; the shell draws its fill and paces its sends. */
  slide?: WidgetSlide;
  /** False leaves the shell's slide fill off, for a widget that draws its own. */
  slideFill?: boolean;
  /** A shell inside another widget: draws its own shell, reports nothing to the host. */
  nested?: boolean;
  children?: JSX.Element;
}

interface WidgetComponent {
  (props: WidgetProps): JSX.Element;
  SliderFill: typeof WidgetSliderFillType;
  Head: typeof Anatomy.WidgetHead;
  Hero: typeof Anatomy.WidgetHero;
  Controls: typeof Anatomy.WidgetControls;
  Control: typeof WidgetControl;
  Meter: typeof WidgetMeter;
  Input: typeof WidgetInput;
  Slides: typeof WidgetSlides;
  Choice: typeof Anatomy.WidgetChoice;
  Action: typeof Anatomy.WidgetAction;
  Chip: typeof Anatomy.WidgetChip;
  Backdrop: typeof Anatomy.WidgetBackdrop;
  Layer: typeof Anatomy.WidgetLayer;
  Camera: typeof Camera;
}

function WidgetBase(props: WidgetProps): JSX.Element {
  const parentCtx = useContext(WidgetCtx);
  const openSettings = () => dialogOpeners.get(hostContextOf(parentCtx ?? contextValue))?.("edit");
  const emptyGestures = useGestureBag(() => ({
    tap: openSettings,
    hold: { action: openSettings },
  }));
  const nested = untrack(() => props.nested);
  const registryKey: object | undefined = nested ? {} : (parentCtx ?? undefined);
  const registry = widgetRegistry(registryKey);
  // The outermost <Widget> speaks for the widget and owns its dialog; an empty one's hold opens settings, not "see more".
  const reportsHold = !nested && !!parentCtx && !(REGISTRY_KEY in parentCtx);
  const dialog = reportsHold && parentCtx ? sheetState(parentCtx) : undefined;
  const definition = useContext(DefinitionContext);
  // Reads the entities the entity fields name only when the definition has such a field.
  const fieldViews =
    reportsHold && definition && entityKeys(definition.settings).length > 0
      ? useEntities(() => allEntityIds(definition))
      : undefined;
  const connection = fieldViews ? useConnection() : undefined;
  const nameless = () => (fieldViews ? allEntityIds(definition).length === 0 : false);
  // Ids that name no entity are empty only once the home has loaded; before that the shell loads.
  const waiting = () =>
    !!fieldViews && !nameless() && fieldViews().length === 0 && !connection?.isLoaded();
  const emptyText = createMemo((): WidgetEmptyText | undefined => {
    const own = props.empty;
    if (own !== undefined) return own === true ? {} : own === false ? undefined : own;
    if (!fieldViews || waiting()) return undefined;
    return fieldViews().length === 0 ? {} : undefined;
  });
  const group = createMemo(() => {
    const first = new Set(firstEntityIds(definition));
    return listsAsGroup((fieldViews?.() ?? []).filter((e) => first.has(e.id)));
  });
  const isEmpty = () => emptyText() !== undefined;
  if (dialog && parentCtx) {
    const key = hostContextOf(parentCtx);
    createEffect(
      () => props.sheet !== undefined || group(),
      (has) => {
        dialog.hasSheet = has;
      },
    );
    parentCtx.registerDialogOpener?.(dialog.hostOpenTab);
    dialogOpeners.set(key, dialog.openTab);
    onCleanup(() => {
      parentCtx.registerDialogOpener?.(null);
      if (dialogOpeners.get(key) === dialog.openTab) dialogOpeners.delete(key);
      warmSheets.drop(key);
    });
  }
  const dialogTitle = () => registry?.name() ?? "";
  const areaKey = reportsHold && definition ? firstAreaKey(definition.settings) : undefined;
  const home = areaKey ? useHome() : undefined;
  const fieldName = createMemo(() => {
    const areaId = areaKey ? definition?.config()[areaKey] : undefined;
    const area = typeof areaId === "string" ? home?.().area(areaId)?.name : undefined;
    const first = new Set(firstEntityIds(definition));
    const named = (fieldViews?.() ?? []).filter((e) => first.has(e.id));
    return area || (first.size === 1 ? named[0]?.friendlyName : undefined) || "";
  });
  if (reportsHold) {
    createEffect(fieldName, (name) => {
      registry?.setFieldName(name || undefined);
    });
  }
  const slide = createWidgetSlide(() => props.slide);
  // A widget that wires no gestures still holds: to its sheet, or to its settings.
  const wired = useGestureBag(() => ({
    tap: props.tap,
    hold: props.hold ? { action: props.hold } : undefined,
    slide: slide.config(),
  }));
  const fillView = createMemo(() =>
    isEmpty() || props.slideFill === false ? undefined : slide.fill(wired.sliding()),
  );
  const hasFill = createMemo(() => fillView() !== undefined);
  // One insert point for both: a shell with neither leaves one placeholder, not two.
  const overlays = () => [
    hasFill() && (
      <WidgetSliderFill value={fillView()?.value ?? 0} isDragging={fillView()?.dragging} />
    ),
    (props.loading || waiting()) && (
      <div
        class="glasshome-widget-loading pointer-events-none absolute inset-0 animate-pulse"
        style={{ "z-index": WIDGET_Z.OVERLAY }}
      />
    ),
  ];
  const gestures = () => {
    if (isEmpty()) return parentCtx ? emptyGestures : undefined;
    return props.tap || props.hold || props.slide || reportsHold ? wired : undefined;
  };
  if (reportsHold) {
    createEffect(
      () => !isEmpty() && !!gestures()?.holds?.(),
      (holds) => {
        parentCtx?.onHoldable(holds);
      },
    );
    onCleanup(() => parentCtx?.onHoldable(false));
    createEffect(
      () => {
        const g = gestures();
        return (!isEmpty() && g?.steps?.() && g.step) || null;
      },
      (step) => {
        parentCtx?.registerStepper?.(step);
      },
    );
    onCleanup(() => parentCtx?.registerStepper?.(null));
  }
  const tone = () => (props.tone ? toneCss(props.tone) : undefined);
  createEffect(tone, (value) => {
    registry?.setTone(value);
  });

  const [shellEl, setShellEl] = createSignal<HTMLDivElement | undefined>();
  const [frameEl, setFrameEl] = createSignal<HTMLDivElement | undefined>();
  createEffect(frameEl, (el) => {
    if (el && dialog && parentCtx) return watchPresses(parentCtx, el);
  });

  const slot = () => slotState(parentCtx ?? contextValue);
  // Nested <Widget>s leave the slot's box to the outermost one.
  const reportsSlot = !nested && !(parentCtx && REGISTRY_KEY in parentCtx);

  // Measure the untransformed layout box. getBoundingClientRect (what
  // createElementSize uses) folds in ancestor transforms, so the grid's
  // fade-scale entry animation reports a scaled-down size — and since the
  // layout box itself never changes, the observer never fires again to
  // correct it. borderBoxSize is the transform-free layout box.
  createEffect(shellEl, (el) => {
    if (!el || !reportsSlot) return;
    const { setSize, setVisible } = slot();
    const ro = new ResizeObserver(([entry]) => {
      if (!entry) return;
      const box = entry.borderBoxSize?.[0];
      setSize(
        box
          ? { width: box.inlineSize, height: box.blockSize }
          : { width: entry.contentRect.width, height: entry.contentRect.height },
      );
    });
    ro.observe(el);
    const io = new IntersectionObserver((entries) => {
      const entry = entries.at(-1);
      if (entry) setVisible(entry.isIntersecting);
    });
    io.observe(el);
    return () => {
      ro.disconnect();
      io.disconnect();
    };
  });

  // Tokens must land in the widget's own root: the host renders widgets
  // inside closed shadow roots, where document-level styles can't reach.
  onSettled(() => {
    const rootNode = shellEl()?.getRootNode();
    if (
      (typeof ShadowRoot !== "undefined" && rootNode instanceof ShadowRoot) ||
      (typeof Document !== "undefined" && rootNode instanceof Document)
    )
      injectTokens(rootNode);
  });

  const contextValue: HostWidgetContext = { ...(parentCtx ?? STANDALONE_HOST) };
  // Parts read the widget's registry through this copy; point it back at the host's context.
  if (registryKey) Object.defineProperty(contextValue, REGISTRY_KEY, { value: registryKey });

  const toned = () => !!props.tone && props.tone !== "neutral";

  const toneStyle = createMemo((): JSX.CSSProperties => {
    const value = tone();
    return value
      ? {
          "--widget-tone": value,
          "--widget-color": value,
          ...(toned() ? { "--glass-tone": "var(--widget-color)" } : {}),
        }
      : {};
  });

  const hostDrawsHalo = reportsHold && !!parentCtx?.onShell;
  if (reportsHold) {
    const shell = createMemo(() => ({ tone: toned() ? (tone() ?? null) : null, lift: null }), {
      equals: (a, b) => a.tone === b.tone,
    });
    createEffect(shell, (value) => {
      parentCtx?.onShell?.(value);
    });
    onCleanup(() => parentCtx?.onShell?.(null));
  }

  const channelStyle = createMemo((): JSX.CSSProperties => ({
    "container-type": "size",
    "container-name": "widget",
    "touch-action": gestures() ? gestures()?.touchAction() : undefined,
    ...toneStyle(),
    ...(props.toneTo ? { "--widget-color-to": props.toneTo, "--glass-tone-2": props.toneTo } : {}),
  }));

  const gestureEnabled = () => !!gestures();
  const onPointerEnter = (e: PointerEvent) => {
    if (gestureEnabled()) gestures()?.onPointerEnter(e);
  };
  const onPointerDown = (e: PointerEvent) => {
    if (gestureEnabled()) gestures()?.onPointerDown(e);
  };
  const onPointerMove = (e: PointerEvent) => {
    if (gestureEnabled()) gestures()?.onPointerMove(e);
  };
  const onPointerUp = (e: PointerEvent) => {
    if (gestureEnabled()) gestures()?.onPointerUp(e);
  };
  const onPointerCancel = (e: PointerEvent) => {
    if (gestureEnabled()) gestures()?.onPointerCancel(e);
  };

  const flood = () => gestures()?.hold?.() ?? null;
  // The drain plays where the fill grew, so the point outlives the hold.
  const floodPoint = { x: 0, y: 0, r: 0 };
  const holdFloodStyle = (h: { x: number; y: number; r: number } | null): JSX.CSSProperties => {
    if (h) Object.assign(floodPoint, { x: h.x, y: h.y, r: h.r });
    return {
      left: `${floodPoint.x}px`,
      top: `${floodPoint.y}px`,
      width: `${floodPoint.r * 2}px`,
      height: `${floodPoint.r * 2}px`,
      "z-index": WIDGET_Z.BACKGROUND,
    };
  };

  return (
    <WidgetCtx value={contextValue}>
      <div class="glasshome-widget-frame relative h-full w-full" ref={setFrameEl}>
        <div
          ref={(el) => {
            setShellEl(el);
            // Gesture lib has its own size observer (used for "auto" slide
            // orientation); we just hand it the element.
            wired.bindElement(el);
            emptyGestures.bindElement(el);
          }}
          class={cn(
            "glasshome-widget glass",
            "relative h-full w-full overflow-hidden rounded-xl select-none",
            props.class,
          )}
          style={channelStyle()}
          data-toned={toned() ? "" : undefined}
          role={props.tap && !isEmpty() ? "button" : undefined}
          data-confirmed={registry?.pressed() || undefined}
          aria-pressed={
            props.tap && !isEmpty() && registry?.active() !== undefined
              ? registry.active()
                ? "true"
                : "false"
              : undefined
          }
          onPointerEnter={onPointerEnter}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerCancel}
          tabindex={gestureEnabled() ? 0 : undefined}
          data-claim={gestureEnabled() ? gestures()?.claim() : undefined}
          onKeyDown={(e) => {
            if (gestureEnabled()) gestures()?.onKeyDown(e);
          }}
        >
          <Show when={gestures()?.hold}>
            <span
              class="glasshome-widget-hold-flood"
              aria-hidden="true"
              data-hold={flood() && !flood()?.fired ? "" : undefined}
              data-fired={flood()?.fired ? "" : undefined}
              style={holdFloodStyle(flood())}
            />
          </Show>
          <div
            class="glasshome-widget-grid relative h-full w-full"
            style={{ "z-index": WIDGET_Z.CONTENT }}
          >
            {isEmpty() ? (
              <WidgetEmptyStateInner title={emptyText()?.title} message={emptyText()?.message} />
            ) : waiting() ? null : (
              props.children
            )}
          </div>

          {overlays()}
        </div>
        <Show when={!hostDrawsHalo}>
          <div
            class="glasshome-widget-halo glass-halo rounded-xl"
            style={toneStyle()}
            data-toned={toned() ? "" : undefined}
            aria-hidden="true"
          />
        </Show>
        <Show when={dialog}>
          {(state) => (
            <WidgetDialog
              open={state().open()}
              onOpenChange={state().setOpen}
              pages={state()}
              title={dialogTitle()}
              sheet={props.sheet}
              group={group()}
              sheetSize={props.sheetSize}
              debug={props.debug}
              activeTab={state().tab()}
              onActiveTabChange={state().setTab}
            />
          )}
        </Show>
      </div>
    </WidgetCtx>
  );
}

function WidgetEmptyStateInner(props: { title?: string; message?: string }): JSX.Element {
  const { text } = sdkI18n();
  const ctx = useContext(WidgetCtx);
  const definition = useContext(DefinitionContext);
  const registry = widgetRegistry(ctx);
  const icon = () => definition?.icon ?? registry?.icon();
  const name = () => props.title || widgetNameOf(ctx, definition);
  return (
    <div class="flex h-full w-full flex-col items-center justify-center gap-2 text-center">
      <Show when={icon()}>
        {(src) => (
          <div class="text-muted-foreground flex items-center justify-center">
            <Icon icon={src()} width={32} />
          </div>
        )}
      </Show>
      <Show when={name()}>
        <h3 class="text-foreground text-sm font-semibold">{name()}</h3>
      </Show>
      {props.message && <p class="text-muted-foreground text-xs">{props.message}</p>}
      <p class="text-muted-foreground text-xs">{text("sdk.empty.setup")}</p>
    </div>
  );
}

/** The widget face: lays out a head, a hero and controls from ready parts. */
export const Widget = WidgetBase as unknown as WidgetComponent;
Widget.SliderFill = WidgetSliderFill;
Widget.Head = Anatomy.WidgetHead;
Widget.Hero = Anatomy.WidgetHero;
Widget.Controls = Anatomy.WidgetControls;
Widget.Control = WidgetControl;
Widget.Meter = WidgetMeter;
Widget.Input = WidgetInput;
Widget.Slides = WidgetSlides;
Widget.Choice = Anatomy.WidgetChoice;
Widget.Action = Anatomy.WidgetAction;
Widget.Chip = Anatomy.WidgetChip;
Widget.Backdrop = Anatomy.WidgetBackdrop;
Widget.Layer = Anatomy.WidgetLayer;
Widget.Camera = Camera;
