import type {
  ModalSize,
  Button as UIButton,
  ResponsiveDialog as UIResponsiveDialog,
  ResponsiveDialogContent as UIResponsiveDialogContent,
  ResponsiveDialogDescription as UIResponsiveDialogDescription,
  ResponsiveDialogHeader as UIResponsiveDialogHeader,
  ResponsiveDialogTitle as UIResponsiveDialogTitle,
  SchemaForm as UISchemaForm,
} from "@glasshome/ui/solid";
import {
  type CopyState,
  Empty,
  Icon,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  ResponsiveDialogBody,
  ResponsiveDialogFooter,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  useCopyText,
} from "@glasshome/ui/solid";
import {
  type Accessor,
  type Component,
  createContext,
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
import { localizeManifest } from "@glasshome/widget-contract/catalog-keys";
import { formatMessage } from "@glasshome/widget-contract/i18n-format";
import type { ZodType } from "zod";
import { widgetRegistry } from "../hooks/widget-registry";
import { WidgetCtx } from "../hooks/use-widget-context";
import { toFormSchema } from "../to-form-schema";
import { type SdkKey } from "../../locales/compiled/en";
import { messageEnv, messageOf } from "../i18n/context";
import { sdkI18n } from "../i18n/sdk-text";
import { WidgetDebugTab } from "./debug-view";
import { validateConfigDraft } from "./validate-config";
import { createNarrow } from "./narrow";
import { warmSheets } from "./warm-dialogs";

/** The JSON Schema dialect ui's SchemaForm accepts, sourced from ui itself. */
type SchemaFormSchema = ComponentProps<typeof UISchemaForm>["schema"];

/**
 * `toFormSchema` returns `object` (zod's JSON Schema output is untyped here).
 * The single narrowing point where that meets ui's declared schema type.
 */
const asFormSchema = (schema: ZodType): SchemaFormSchema =>
  toFormSchema(schema) as SchemaFormSchema;

/** Widths a widget could name before ui's modal size scale existed. */
type LegacyMaxWidth = "2xl" | "3xl" | "4xl";

const PANEL_SIZE: Record<ModalSize | LegacyMaxWidth, ModalSize> = {
  sm: "sm",
  md: "md",
  lg: "lg",
  xl: "xl",
  full: "full",
  "2xl": "xl",
  "3xl": "xl",
  "4xl": "full",
};

export interface WidgetDialogTab {
  id: string;
  label: string;
  icon: JSX.Element;
  content: JSX.Element;
}

/** A closed dialog builds none of its tabs: icon and content render only inside the open one. */
type BuiltTab = {
  id: string;
  label: () => string;
  icon: () => JSX.Element;
  content: () => JSX.Element;
};

export interface SheetTile {
  /** Iconify name, the tile's own icon. */
  icon?: string;
  /** The tile's colour: a CSS colour or `var(--tone-*)`. */
  tone?: string;
  /** URL of the tile's picture. */
  backdrop?: string;
}

export interface WidgetDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** Rendered under the title. Omitted panels are named by the title alone. */
  description?: JSX.Element;
  onSave?: () => void;
  hasUnsavedChanges?: boolean;
  onDelete?: () => void;
  editContent?: JSX.Element;
  controlsContent?: JSX.Element;
  /** What holding the tile opens: only what the tile cannot show (a group's members, colours, modes),
      as `PanelSection`s. It opens beside the tile, or from the bottom on a phone. A widget with nothing
      the tile lacks passes none, and holding it says there is nothing more. */
  sheet?: () => JSX.Element;
  /** The tile's look, worn by its sheet so the tile reads as growing open: its icon in the head,
      its tone in the glass, its picture (a room, an album cover) as a band behind the head. */
  tile?: SheetTile;
  debugContent?: JSX.Element;
  debugData?: string | Record<string, unknown>;
  tabs?: WidgetDialogTab[];
  class?: string;
  /** Panel width on desktop. `2xl`/`3xl`/`4xl` are deprecated aliases. */
  maxWidth?: ModalSize | LegacyMaxWidth;
  defaultTab?: string;
  /** Controlled active tab (pair with `onActiveTabChange`); overrides `defaultTab`. */
  activeTab?: string;
  onActiveTabChange?: (tab: string) => void;
  headerActions?: JSX.Element;
  // Schema-driven config editing (optional — replaces editContent when provided)
  configSchema?: ZodType;
  config?: Record<string, unknown>;
  onConfigSave?: (config: Record<string, unknown>) => void;

  // Injected UI primitives. Typed as the real @glasshome/ui components so a
  // prop-signature change in ui breaks tsc here instead of only at runtime.
  // `keep` named here: the ui this package pins predates it, and an older host's dialog ignores it.
  ResponsiveDialog: Component<ComponentProps<typeof UIResponsiveDialog> & { keep?: boolean }>;
  ResponsiveDialogContent: typeof UIResponsiveDialogContent;
  ResponsiveDialogHeader: typeof UIResponsiveDialogHeader;
  ResponsiveDialogTitle: typeof UIResponsiveDialogTitle;
  ResponsiveDialogDescription: typeof UIResponsiveDialogDescription;
  Button: typeof UIButton;
  SchemaForm?: typeof UISchemaForm;
  // Optional: a widget built against the older bag still mounts, and the
  // fallback is the same host module the bag would have carried.
  ResponsiveDialogBody?: typeof ResponsiveDialogBody;
  ResponsiveDialogFooter?: typeof ResponsiveDialogFooter;
  Tabs?: typeof Tabs;
  TabsList?: typeof TabsList;
  TabsTrigger?: typeof TabsTrigger;
  TabsContent?: typeof TabsContent;
}

const SheetDormant = createContext<Accessor<boolean>>(() => false);

/** True from a sheet's close to its next open: a warm sheet stays mounted, so a ticker inside it pauses on this. */
export function useSheetDormant(): Accessor<boolean> {
  return useContext(SheetDormant);
}

const COPY_LABEL: Record<CopyState, SdkKey> = {
  idle: "sdk.dialog.copy-all",
  copied: "sdk.dialog.copied",
  failed: "sdk.dialog.copy-failed",
};

export function WidgetDialog(props: WidgetDialogProps) {
  const { text } = sdkI18n();
  const instanceI18n = useContext(WidgetCtx)?.i18n;
  const lookup = (key: string): string | undefined => {
    const current = instanceI18n?.();
    const message = messageOf(current?.catalog, key);
    return current && message
      ? formatMessage(message, {}, messageEnv(current.language, current.formatting))
      : undefined;
  };

  // Schema-driven config editing: draft lifecycle
  const schemaMode = () =>
    !!props.configSchema && !!props.config && !!props.onConfigSave && !!props.SchemaForm;
  const [draftConfig, setDraftConfig] = createSignal<Record<string, unknown>>((prev) => {
    const config = props.config;
    return config ? untrack(() => ({ ...config })) : (prev ?? {});
  });
  const formSchema = createMemo(() => {
    const schema = props.configSchema;
    if (!schema) return null;
    return localizeManifest({ name: "", schema: asFormSchema(schema) }, lookup)
      .schema as SchemaFormSchema;
  });
  const [configErrors, setConfigErrors] = createSignal<string[]>([]);

  const schemaDirty = () =>
    schemaMode() && JSON.stringify(draftConfig()) !== JSON.stringify(props.config);

  const handleSchemaClose = (open: boolean) => {
    if (!open && props.config) {
      setDraftConfig({ ...props.config });
      setConfigErrors([]);
    }
    props.onOpenChange(open);
  };

  // Invalid drafts must not reach onConfigSave: the host's resolveConfig
  // falls back to defaults on parse failure, silently wiping the config.
  const handleSchemaSave = () => {
    const schema = props.configSchema;
    if (schema) {
      const errors = validateConfigDraft(schema, draftConfig());
      if (errors) {
        setConfigErrors(errors);
        return;
      }
    }
    setConfigErrors([]);
    props.onConfigSave?.(draftConfig());
  };

  // Controlled when `activeTab`/`onActiveTabChange` provided; internal signal otherwise.
  const [internalTab, setInternalTab] = createSignal(untrack(() => props.defaultTab) ?? "controls");
  const activeTab = () => props.activeTab ?? internalTab();
  const setActiveTab = (tab: string) => {
    if (props.onActiveTabChange) {
      props.onActiveTabChange(tab);
    } else {
      setInternalTab(tab);
    }
  };

  const panelSize = () => PANEL_SIZE[props.maxWidth ?? "xl"];

  const resolvedTabs = (): BuiltTab[] => {
    if (props.tabs) {
      return props.tabs.map((tab) => ({
        ...tab,
        label: () => tab.label,
        icon: () => tab.icon,
        content: () => tab.content,
      }));
    }

    const tabs: BuiltTab[] = [];

    tabs.push({
      id: "edit",
      label: () => text("sdk.dialog.edit"),
      icon: () => (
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
      ),
      content: () =>
        props.editContent ??
        (() => {
          const SchemaFormEdit = props.SchemaForm;
          const schema = schemaMode() ? formSchema() : undefined;
          if (!schema || !SchemaFormEdit) {
            return (
              <div class="bg-muted/30 rounded-lg p-2 text-center md:p-6">
                <p class="text-muted-foreground text-sm">{text("sdk.dialog.no-edit-options")}</p>
              </div>
            );
          }
          return (
            <SchemaFormEdit
              schema={schema}
              // Tracked: SchemaForm is controlled, so a Select/Switch only
              // repaints when its data prop is a live read. builtTabs does not
              // depend on the draft, so this updates fields without a rebuild.
              data={draftConfig()}
              onChange={setDraftConfig}
              errors={configErrors()}
            />
          );
        })(),
    });

    tabs.push({
      id: "controls",
      label: () => text("sdk.dialog.controls"),
      icon: () => (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          class="size-3.5"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          stroke-width="2"
        >
          <line x1="4" y1="21" x2="4" y2="14" />
          <line x1="4" y1="10" x2="4" y2="3" />
          <line x1="12" y1="21" x2="12" y2="12" />
          <line x1="12" y1="8" x2="12" y2="3" />
          <line x1="20" y1="21" x2="20" y2="16" />
          <line x1="20" y1="12" x2="20" y2="3" />
          <line x1="1" y1="14" x2="7" y2="14" />
          <line x1="9" y1="8" x2="15" y2="8" />
          <line x1="17" y1="16" x2="23" y2="16" />
        </svg>
      ),
      content: () =>
        props.controlsContent ?? (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>{text("sdk.dialog.no-controls")}</EmptyTitle>
              <EmptyDescription>{text("sdk.dialog.shown-as-is")}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ),
    });

    tabs.push({
      id: "debug",
      label: () => text("sdk.dialog.debug"),
      icon: () => (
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
      ),
      content: () => props.debugContent ?? <WidgetDebugTab data={props.debugData} />,
    });

    return tabs;
  };

  const ctx = useContext(WidgetCtx);
  const registry = widgetRegistry(ctx);
  createEffect(
    () => props.sheet !== undefined,
    (hasSheet) => {
      registry?.setHasSheet(hasSheet);
    },
  );
  onCleanup(() => {
    registry?.setHasSheet(false);
    if (ctx) warmSheets.drop(ctx);
  });
  // The sheet wears the tile: its head icon and colour unless the widget passes its own.
  const look = () => ({
    icon: props.tile?.icon ?? registry?.icon(),
    tone: props.tile?.tone ?? registry?.accent() ?? registry?.tone(),
    backdrop: props.tile?.backdrop,
  });
  const developer = () => ctx?.developer?.() ?? false;
  const sheetMode = () => tabValue() === "controls" && props.sheet !== undefined;
  const narrow = createNarrow();
  const anchor = () => ctx?.anchor?.();
  const sheetBeside = () => sheetMode() && !narrow() && anchor() !== undefined;

  const debugCopy = useCopyText();

  const handleCopyDebug = () => {
    if (props.debugData === undefined) return;
    const text =
      typeof props.debugData === "string"
        ? props.debugData
        : JSON.stringify(props.debugData, null, 2);
    void debugCopy.copy(text);
  };

  // A host passes its parts once; they are fixed for the dialog's life.
  const RD = untrack(() => props.ResponsiveDialog);
  const RDContent = untrack(() => props.ResponsiveDialogContent);
  const RDHeader = untrack(() => props.ResponsiveDialogHeader);
  const RDTitle = untrack(() => props.ResponsiveDialogTitle);
  const RDDescription = untrack(() => props.ResponsiveDialogDescription);
  const RDBody = untrack(() => props.ResponsiveDialogBody ?? ResponsiveDialogBody);
  const RDFooter = untrack(() => props.ResponsiveDialogFooter ?? ResponsiveDialogFooter);
  const TabsRoot = untrack(() => props.Tabs ?? Tabs);
  const TabsListPart = untrack(() => props.TabsList ?? TabsList);
  const TabsTriggerPart = untrack(() => props.TabsTrigger ?? TabsTrigger);
  const TabsContentPart = untrack(() => props.TabsContent ?? TabsContent);
  const Btn = untrack(() => props.Button);

  const builtTabs = createMemo(() => {
    void [props.open, formSchema(), props.config, props.tabs];
    return untrack(resolvedTabs);
  });

  const effectiveOnOpenChange = (open: boolean) =>
    schemaMode() ? handleSchemaClose(open) : props.onOpenChange(open);
  const effectiveHasChanges = () => (schemaMode() ? schemaDirty() : props.hasUnsavedChanges);
  const effectiveOnSave = () => (schemaMode() ? handleSchemaSave : props.onSave);

  // Custom `tabs` ids need not include the "controls" default useWidgetDialog
  // starts on; the tab row falls back to the first tab, so the footer must too.
  const visibleTabs = () => builtTabs().filter((tab) => tab.id !== "debug" || developer());
  // With a sheet, "controls" is the sheet itself, which has no tab row to come back by.
  const rowTabs = () =>
    visibleTabs().filter((tab) => tab.id !== "controls" || props.sheet === undefined);
  const tabValue = () => {
    const tabs = visibleTabs();
    // Nothing extra to show: a configure button or a held empty tile lands on the settings.
    const bare =
      activeTab() === "controls" &&
      props.sheet === undefined &&
      !("controlsContent" in props) &&
      !props.tabs;
    const active = bare ? "edit" : activeTab();
    return tabs.some((tab) => tab.id === active) ? active : (tabs[0]?.id ?? active);
  };

  const showFooter = () =>
    (tabValue() === "edit" && (effectiveOnSave() || props.onDelete)) ||
    (tabValue() === "debug" && props.debugData !== undefined);

  return (
    <RD
      open={props.open}
      onOpenChange={(open: boolean) => effectiveOnOpenChange(open)}
      keep={sheetMode() && !!ctx && warmSheets.has(ctx)}
    >
      <Show
        when={!sheetMode()}
        fallback={
          <RDContent
            size="sm"
            ariaLabel={props.title}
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
            <RDHeader
              class="items-center"
              media={
                <Show when={look().icon}>
                  {(icon) => (
                    <span class="glasshome-widget-icon glass glass-tint glasshome-sheet-icon">
                      <Icon icon={icon()} class="glasshome-widget-icon-glyph" />
                    </span>
                  )}
                </Show>
              }
            >
              <RDTitle class="truncate">{props.title}</RDTitle>
            </RDHeader>
            <RDBody>
              <div class="glasshome-sheet">
                <SheetDormant value={() => !props.open}>{props.sheet?.()}</SheetDormant>
              </div>
            </RDBody>
          </RDContent>
        }
      >
        <RDContent size={panelSize()} class={props.class}>
          <TabsRoot value={tabValue()} onChange={setActiveTab} layout="split">
            {/* A phone leaves no room for the tab row beside the title, so the
              header wraps rather than truncating it away. */}
            <RDHeader
              class="flex-wrap"
              action={
                <>
                  {/* Homeowners see one view per door (a held tile's controls, edit mode's
                    settings); the tab row is Developer Mode's way between them. */}
                  <Show when={developer() || props.tabs !== undefined}>
                    <TabsListPart class="w-auto">
                      <For each={rowTabs()}>
                        {(tab) => (
                          <TabsTriggerPart value={tab.id}>
                            <span class="inline-flex size-3.5 shrink-0 items-center">
                              {tab.icon()}
                            </span>
                            {tab.label()}
                          </TabsTriggerPart>
                        )}
                      </For>
                    </TabsListPart>
                  </Show>
                  {props.headerActions}
                </>
              }
            >
              <RDTitle class="truncate">{props.title}</RDTitle>
              <Show when={props.description}>
                <RDDescription>{props.description}</RDDescription>
              </Show>
            </RDHeader>

            <RDBody>
              <For each={visibleTabs()}>
                {(tab) => <TabsContentPart value={tab.id}>{tab.content()}</TabsContentPart>}
              </For>
            </RDBody>

            <Show when={showFooter()}>
              <RDFooter>
                <Show when={tabValue() === "edit" && props.onDelete}>
                  <Btn size="sm" variant="destructive" onClick={() => props.onDelete?.()}>
                    {text("sdk.dialog.delete")}
                  </Btn>
                </Show>
                <Show when={tabValue() === "edit" && effectiveOnSave()}>
                  <Btn
                    size="sm"
                    disabled={!effectiveHasChanges()}
                    onClick={() => effectiveOnSave()?.()}
                  >
                    {text("sdk.dialog.save")}
                  </Btn>
                </Show>
                <Show when={tabValue() === "debug" && props.debugData !== undefined}>
                  <Btn size="sm" variant="outline" onClick={handleCopyDebug}>
                    {text(COPY_LABEL[debugCopy.state()])}
                  </Btn>
                </Show>
              </RDFooter>
            </Show>
          </TabsRoot>
        </RDContent>
      </Show>
    </RD>
  );
}
