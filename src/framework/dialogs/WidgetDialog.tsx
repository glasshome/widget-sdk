import {
  type CopyState,
  Button,
  Icon,
  ResponsiveDialog as UIResponsiveDialog,
  ResponsiveDialogBody,
  ResponsiveDialogContent,
  ResponsiveDialogFooter,
  ResponsiveDialogHead,
  SchemaForm as UISchemaForm,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  useCopyText,
} from "@glasshome/ui/solid";
import {
  type Accessor,
  type Component,
  createEffect,
  createMemo,
  createSignal,
  For,
  onCleanup,
  Show,
  untrack,
  useContext,
} from "solid-js";
import { type ComponentProps, type JSX } from "@solidjs/web";
import { getEntityView } from "@glasshome/sync-layer/guest";
import { useEntities, useHome } from "@glasshome/sync-layer/solid";
import { localizeManifest } from "@glasshome/widget-contract/catalog-keys";
import { widgetNameOf } from "../hooks/widget-name";
import { stateRefused } from "../hooks/use-widget-state";
import { type CommandReading, hostContextOf, widgetRegistry } from "../hooks/widget-registry";
import type { SheetState } from "../hooks/sheet-state";
import { isConfirm, type PageEntry, type SheetEntry } from "../sheet/page-stack";
import { type PageRunner, SheetActions, SheetConfirm } from "../sheet/sheet-pages";
import { watchPresses } from "../sheet/press-turn";
import { WidgetCtx } from "../hooks/use-widget-context";
import { type SettingsShape } from "../config/field";
import { allEntityIds, entityKeys, firstEntityIds } from "../first-entity-key";
import { toFormSchema } from "../to-form-schema";
import { type SdkKey } from "../../locales/compiled/en";
import { DefinitionContext } from "../definition-context";
import { catalogLookup } from "../i18n/lookup";
import { sdkI18n } from "../i18n/sdk-text";
import type { EntityView, JsonValue } from "../types";
import { inSeveralPlaces, SheetEntityRow } from "../sheet/entity-row";
import { Sheet } from "../sheet/sheet";
import { debugData, WidgetDebugTab } from "./debug-view";
import { groupIssues } from "./validate-config";
import { createNarrow } from "./narrow";
import { warmSheets } from "./warm-dialogs";

/** The JSON Schema dialect ui's SchemaForm accepts, sourced from ui itself. */
type SchemaFormSchema = ComponentProps<typeof UISchemaForm>["schema"];

/**
 * `toFormSchema` returns `object` (zod's JSON Schema output is untyped here).
 * The single narrowing point where that meets ui's declared schema type.
 */
const asFormSchema = (shape: SettingsShape): SchemaFormSchema =>
  toFormSchema(shape) as SchemaFormSchema;

/** `keep` named here: the ui this package pins predates it, and an older host's dialog ignores it. */
const ResponsiveDialog = UIResponsiveDialog as Component<
  ComponentProps<typeof UIResponsiveDialog> & { keep?: boolean }
>;

export type SheetScope = Accessor<readonly EntityView[]>;

export interface WidgetDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The head's name; empty falls back to the widget's own name from its manifest. */
  title: string;
  /** What holding the tile opens: only what the tile cannot show, as `Sheet.Section`s. It opens beside the
      tile, or from the bottom on a phone. Absent: holding opens the widget's settings. */
  sheet?: (scope: SheetScope) => JSX.Element;
  sheetSize?: "sm" | "md" | "full";
  /** The first entity field names several entities worth listing: the sheet draws their rows. */
  group?: boolean;
  /** The sheet's stack of pages; absent, the sheet shows the widget's own `sheet` view. */
  pages?: SheetState;
  debug?: JsonValue;
  activeTab: string;
  onActiveTabChange: (tab: string) => void;
}

/** The longest exit a sheet's layer runs (ui's sheet motion), so the body stays until the panel is gone. */
const SHEET_EXIT_MS = 500;

const COPY_LABEL: Record<CopyState, SdkKey> = {
  idle: "sdk.dialog.copy-all",
  copied: "sdk.dialog.copied",
  failed: "sdk.dialog.copy-failed",
};

const editIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    class="size-3.5"
    fill="none"
    viewBox="0 0 24 24"
    stroke="currentColor"
    stroke-width="2"
  >
    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
  </svg>
);

const debugIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    class="size-3.5"
    fill="none"
    viewBox="0 0 24 24"
    stroke="currentColor"
    stroke-width="2"
  >
    <path d="m8 2 1.88 1.88" />
    <path d="M14.12 3.88 16 2" />
    <path d="M9 7.13v-1a3.003 3.003 0 1 1 6 0v1" />
    <path d="M12 20c-3.3 0-6-2.7-6-6v-3a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v3c0 3.3-2.7 6-6 6" />
    <path d="M12 20v-9" />
    <path d="M6.53 9C4.6 8.8 3 7.1 3 5" />
    <path d="M6 13H2" />
    <path d="M3 21c0-2.1 1.7-3.9 3.8-4" />
    <path d="M20.97 5c0 2.1-1.6 3.8-3.5 4" />
    <path d="M22 13h-4" />
    <path d="M17.2 17c2.1.1 3.8 1.9 3.8 4" />
  </svg>
);

/** The sheet's body: with two or more entities in the first entity field their rows come first, and holding one narrows `scope` to it. The sheet mounts once; `scope` changes in place. */
function SheetBody(props: {
  sheet: ((scope: SheetScope) => JSX.Element) | undefined;
  ids: (() => readonly string[]) | undefined;
  rows: boolean;
  focus: string | undefined;
  onFocus: (id: string) => void;
  name: string;
}) {
  const { text } = sdkI18n();
  const ids = untrack(() => props.ids);
  const all: SheetScope = ids ? useEntities(ids) : () => [];
  const scope: SheetScope = createMemo(() => {
    const id = props.focus;
    const one = id ? all().find((e) => e.id === id) : undefined;
    return one ? [one] : all();
  });
  const sheet = untrack(() => props.sheet);
  const narrows = sheet !== undefined;
  const home = useHome();
  const mixed = createMemo(() => inSeveralPlaces(all()));
  return (
    <>
      <Show when={props.rows}>
        <Show
          when={props.focus}
          fallback={
            <Show when={narrows} fallback={<Sheet.Section rows={all()} />}>
              <Sheet.Section label={text("sdk.sheet.group")}>
                <For keyed={false} each={all()}>
                  {(e) => (
                    <SheetEntityRow
                      entityId={e().id}
                      within={props.name}
                      mixed={mixed()}
                      home={home}
                      onHold={() => props.onFocus(e().id)}
                    />
                  )}
                </For>
              </Sheet.Section>
            </Show>
          }
        >
          {(id) => <Sheet.Section rows={[id()]} />}
        </Show>
      </Show>
      {sheet?.(scope)}
    </>
  );
}

/** Reads the entities its ids name only while the Debug tab is mounted. */
function DebugTab(props: {
  ids: () => readonly string[];
  config: () => Record<string, unknown>;
  extras: JsonValue | undefined;
  commands: () => readonly CommandReading[];
  notes: () => readonly string[];
}) {
  const views = useEntities(untrack(() => props.ids));
  const data = createMemo(() => debugData(props.config(), views(), props.commands(), props.extras));
  return <WidgetDebugTab data={data()} notes={props.notes()} />;
}

const OWN_ROOT: readonly SheetEntry[] = [{ own: true }];

/** A page of the stack: it stays mounted while a page above it shows, so what it holds survives a Back. */
function StackedPage(props: { shown: boolean; children: JSX.Element }) {
  return (
    <div class="glasshome-sheet" style={props.shown ? undefined : { display: "none" }}>
      {props.children}
    </div>
  );
}

export function WidgetDialog(props: WidgetDialogProps) {
  const { text } = sdkI18n();
  const ctx = useContext(WidgetCtx);
  const hostKey = ctx ? hostContextOf(ctx) : undefined;
  const lookup = (key: string): string | undefined => catalogLookup(ctx?.i18n?.())?.(key);
  const definition = useContext(DefinitionContext);
  const shape = () => definition?.settings;
  const entries = () => {
    const stack = props.pages?.entries() ?? [];
    return stack.length > 0 ? stack : OWN_ROOT;
  };
  const viewEntries = () => entries().filter((e) => !isConfirm(e));
  const shown = (): SheetEntry | undefined => viewEntries().at(-1);
  const top = () => entries().at(-1);
  const shownPage = () => {
    const entry = shown();
    return entry && "page" in entry ? entry.page : undefined;
  };
  const shownFocus = () => {
    const entry = shown();
    return entry && "own" in entry ? entry.focus : undefined;
  };
  const pageEntries = () => viewEntries().filter((e): e is PageEntry => "page" in e);
  const ownShown = () => {
    const entry = shown();
    return !!entry && "own" in entry;
  };
  const hasOwn = () => entries().some((e) => "own" in e);
  const runner: PageRunner = {
    ctx: hostKey ?? {},
    current: () => props.pages?.current() ?? OWN_ROOT,
    pop: (entry) => props.pages?.pop(entry),
  };
  const [stackEl, setStackEl] = createSignal<HTMLDivElement | undefined>();
  createEffect(stackEl, (el) => {
    if (el && hostKey) return watchPresses(hostKey, el);
  });
  const back = () => {
    const entry = shown();
    if (entry) runner.pop(entry);
  };
  const ownTitle = () => props.title || widgetNameOf(ctx, definition);
  const title = () => shownPage()?.title || ownTitle();
  const hasPages = () => entries().some((e) => "page" in e);

  // A widget with no settings has an empty shape, which is still truthy.
  const schemaMode = () => Object.keys(shape() ?? {}).length > 0;
  const [dismissed, setDismissed] = createSignal(false);
  createEffect(
    () => props.open,
    (open) => {
      if (open) setDismissed(false);
    },
  );
  const isOpen = () => props.open && !dismissed();

  // The host hands back what this dialog saved; that echo must not wipe what the homeowner typed since.
  let savedEcho: string | undefined;
  const [draftConfig, setDraftConfig] = createSignal<Record<string, unknown>>((prev) => {
    const config = definition?.config();
    const echo = config !== undefined && JSON.stringify(config) === savedEcho;
    if (echo && prev !== undefined && untrack(isOpen)) return prev;
    return config ? untrack(() => ({ ...config })) : (prev ?? {});
  });
  const formSchema = createMemo(() => {
    const schema = shape();
    if (!schema || !schemaMode()) return null;
    return localizeManifest({ name: "", schema: asFormSchema(schema) }, lookup)
      .schema as SchemaFormSchema;
  });
  const [configErrors, setConfigErrors] = createSignal<string[]>([]);
  const [fieldErrors, setFieldErrors] = createSignal<Record<string, string>>({});
  const clearErrors = () => {
    setConfigErrors([]);
    setFieldErrors({});
  };

  const schemaDirty = () =>
    schemaMode() && JSON.stringify(draftConfig()) !== JSON.stringify(definition?.config());

  const handleOpenChange = (open: boolean) => {
    const config = definition?.config();
    if (!open) {
      setDismissed(true);
      if (schemaMode() && config) {
        setDraftConfig({ ...config });
        clearErrors();
      }
    }
    props.onOpenChange(open);
  };

  // An invalid draft never reaches updateConfig: the host falls back to the defaults on a refused config.
  const handleSave = () => {
    if (!definition) return;
    let result: ReturnType<typeof definition.validate>;
    try {
      result = definition.validate(draftConfig(), lookup);
    } catch {
      setFieldErrors({});
      setConfigErrors([text("sdk.dialog.check-failed")]);
      return;
    }
    if (!result.ok) {
      const { fields, root } = groupIssues(result.issues);
      setFieldErrors(fields);
      setConfigErrors(root);
      return;
    }
    clearErrors();
    const stored = definition.config().configVersion;
    const saved = {
      ...(result.config as Record<string, unknown>),
      configVersion: Math.max(typeof stored === "number" ? stored : 1, definition.configVersion),
    };
    savedEcho = JSON.stringify(saved);
    ctx?.updateConfig(saved);
    setDismissed(true);
    props.onOpenChange(false);
  };

  const hasEntityField = definition ? entityKeys(definition.settings).length > 0 : false;
  const scopeIds = () => firstEntityIds(definition);
  const hasSheetView = () => props.sheet !== undefined || props.group === true;
  const debugIds = () => allEntityIds(definition);

  const registry = widgetRegistry(ctx);
  const [exited, setExited] = createSignal(untrack(() => !isOpen()));
  createEffect(isOpen, (open) => {
    if (open) {
      setExited(false);
      return;
    }
    const timer = setTimeout(() => setExited(true), SHEET_EXIT_MS);
    return () => clearTimeout(timer);
  });
  const wanted = () => isOpen() || (props.pages?.primed() ?? false);
  const mounted = () => wanted() || !exited();
  // The body mounts in the job after its shell: one pass through both overflows an iPhone Worker's stack.
  const [bodyReady, setBodyReady] = createSignal(false);
  createEffect(wanted, (on) => {
    if (!on) return;
    let live = true;
    void Promise.resolve().then(() => live && setBodyReady(true));
    return () => {
      live = false;
    };
  });
  createEffect(mounted, (on) => {
    if (!on) setBodyReady(false);
  });
  onCleanup(() => {
    if (hostKey) warmSheets.drop(hostKey);
  });
  const look = () => ({
    icon: registry?.icon() ?? definition?.icon,
    tone: registry?.tone(),
    backdrop: registry?.backdrop(),
  });
  const widgetIcon = () => (
    <Show when={look().icon}>
      {(icon) => (
        <span class="glasshome-widget-icon glass glass-tint glasshome-sheet-icon">
          <Icon icon={icon()} class="glasshome-widget-icon-glyph" />
        </span>
      )}
    </Show>
  );
  const developer = () => ctx?.developer?.() ?? false;
  const tabValue = (): "controls" | "edit" | "debug" => {
    if (props.activeTab === "controls" && (hasSheetView() || hasPages())) return "controls";
    return props.activeTab === "debug" && developer() ? "debug" : "edit";
  };
  const sheetMode = () => tabValue() === "controls";
  // A pushed page with no size keeps the size of the page beneath it, so the sheet turns a page in place.
  const sheetSize = () => {
    for (const entry of [...viewEntries()].reverse()) {
      if ("own" in entry) break;
      if (entry.page.size) return entry.page.size;
    }
    return props.sheetSize ?? "sm";
  };
  const sheetOpen = () => isOpen() && (!sheetMode() || shown() !== undefined);
  const confirm = (): PageEntry | undefined => {
    const entry = top();
    return isOpen() && sheetMode() && entry && "page" in entry && isConfirm(entry)
      ? entry
      : undefined;
  };
  const narrow = createNarrow();
  const anchor = () => ctx?.anchor?.();
  const sheetBeside = () =>
    sheetMode() && sheetSize() === "sm" && !narrow() && anchor() !== undefined;

  const debugCopy = useCopyText();

  const handleCopyDebug = () => {
    const views = debugIds().flatMap((id) => {
      const view = getEntityView(id) as EntityView | undefined;
      return view ? [view] : [];
    });
    const data = debugData(
      definition?.config() ?? {},
      views,
      registry?.commands() ?? [],
      props.debug,
    );
    void debugCopy.copy(JSON.stringify(data, null, 2));
  };

  const settingsView = () => {
    const schema = formSchema();
    if (!schema) {
      return (
        <div class="bg-muted/30 rounded-lg p-2 text-center md:p-6">
          <p class="text-muted-foreground text-sm">{text("sdk.dialog.no-edit-options")}</p>
        </div>
      );
    }
    return (
      <UISchemaForm
        schema={schema}
        // Tracked: SchemaForm is controlled, so a Select/Switch only repaints when its data prop is a live read.
        data={draftConfig()}
        onChange={setDraftConfig}
        errors={configErrors()}
        fieldErrors={fieldErrors()}
      />
    );
  };

  const showFooter = () => (tabValue() === "edit" && schemaMode()) || tabValue() === "debug";

  return (
    <>
      <ResponsiveDialog
        open={sheetOpen()}
        onOpenChange={handleOpenChange}
        keep={sheetMode() && !!hostKey && (warmSheets.has(hostKey) || !!props.pages?.primed())}
      >
        <Show
          when={!sheetMode()}
          fallback={
            <ResponsiveDialogContent
              size={sheetSize()}
              data-size={sheetSize()}
              aria-label={title()}
              anchor={sheetBeside() ? anchor() : undefined}
              class="glasshome-sheet-surface"
              style={
                look().tone
                  ? ({
                      "--glass-tone": look().tone,
                      "--widget-color": look().tone,
                    } as JSX.CSSProperties)
                  : undefined
              }
            >
              <Show when={look().backdrop}>
                {(src) => (
                  <div class="glasshome-sheet-band" aria-hidden="true">
                    <img src={src()} alt="" />
                  </div>
                )}
              </Show>
              <ResponsiveDialogHead
                title={title()}
                line={shownPage()?.line}
                avatar={widgetIcon()}
                action={
                  <Show when={viewEntries().length > 1}>
                    <Button variant="ghost" size="sm" onClick={back}>
                      <Icon icon="mdi:chevron-left" />
                      {text("sdk.sheet.back")}
                    </Button>
                  </Show>
                }
              />
              <ResponsiveDialogBody>
                <div ref={setStackEl}>
                  <Show when={bodyReady()}>
                    <Show when={hasOwn() && hasSheetView()}>
                      <StackedPage shown={ownShown()}>
                        <SheetBody
                          sheet={props.sheet}
                          ids={hasEntityField ? scopeIds : undefined}
                          rows={props.group === true}
                          focus={shownFocus()}
                          onFocus={(id) => props.pages?.push({ own: true, focus: id })}
                          name={ownTitle()}
                        />
                      </StackedPage>
                    </Show>
                    <For each={pageEntries()}>
                      {(entry) => (
                        <StackedPage shown={entry === shown()}>
                          {untrack(() => entry.page.view?.())}
                        </StackedPage>
                      )}
                    </For>
                  </Show>
                </div>
              </ResponsiveDialogBody>
              <Show when={shownPage()?.actions?.length ? shown() : undefined} keyed>
                {(entry) => (
                  <ResponsiveDialogFooter>
                    <SheetActions
                      entry={entry}
                      actions={shownPage()?.actions ?? []}
                      runner={runner}
                    />
                  </ResponsiveDialogFooter>
                )}
              </Show>
            </ResponsiveDialogContent>
          }
        >
          <ResponsiveDialogContent size="lg">
            <Tabs value={tabValue()} onChange={props.onActiveTabChange} layout="split">
              {/* A phone leaves no room for the tab row beside the title, so the
              header wraps rather than truncating it away. */}
              <ResponsiveDialogHead
                title={title()}
                avatar={widgetIcon()}
                wrap
                action={
                  <Show when={developer()}>
                    <TabsList class="w-auto">
                      <TabsTrigger value="edit">
                        <span class="inline-flex size-3.5 shrink-0 items-center">{editIcon()}</span>
                        {text("sdk.dialog.edit")}
                      </TabsTrigger>
                      <TabsTrigger value="debug">
                        <span class="inline-flex size-3.5 shrink-0 items-center">
                          {debugIcon()}
                        </span>
                        {text("sdk.dialog.debug")}
                      </TabsTrigger>
                    </TabsList>
                  </Show>
                }
              />

              <ResponsiveDialogBody>
                <Show when={mounted()}>
                  <TabsContent value="edit">{settingsView()}</TabsContent>
                  <Show when={developer()}>
                    <TabsContent value="debug">
                      <DebugTab
                        ids={debugIds}
                        config={() => definition?.config() ?? {}}
                        extras={props.debug}
                        commands={() => registry?.commands() ?? []}
                        notes={() => [
                          ...(props.pages?.refused() ? [text("sdk.sheet.refused")] : []),
                          ...(ctx && stateRefused(ctx)() ? [text("sdk.state.refused")] : []),
                        ]}
                      />
                    </TabsContent>
                  </Show>
                </Show>
              </ResponsiveDialogBody>

              <Show when={showFooter()}>
                <ResponsiveDialogFooter>
                  <Show when={tabValue() === "edit"}>
                    <Button size="sm" disabled={!schemaDirty()} onClick={handleSave}>
                      {text("sdk.dialog.save")}
                    </Button>
                  </Show>
                  <Show when={tabValue() === "debug"}>
                    <Button size="sm" variant="outline" onClick={handleCopyDebug}>
                      {text(COPY_LABEL[debugCopy.state()])}
                    </Button>
                  </Show>
                </ResponsiveDialogFooter>
              </Show>
            </Tabs>
          </ResponsiveDialogContent>
        </Show>
      </ResponsiveDialog>
      <Show when={confirm()} keyed>
        {(entry) => (
          <SheetConfirm entry={entry} page={entry.page} avatar={widgetIcon()} runner={runner} />
        )}
      </Show>
    </>
  );
}
