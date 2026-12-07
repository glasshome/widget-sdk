import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
  Badge,
  Button,
  CountPill,
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  FactRow,
  FieldGroup,
  FieldTitle,
  Icon,
  SectionIcon,
  SectionMeta,
  SectionRow,
  type CopyState,
  useCopyText,
} from "@glasshome/ui/solid";
import { rawEntityView } from "@glasshome/sync-layer/guest";
import { createMemo, createSignal, For, Show } from "solid-js";
import { type JSX } from "@solidjs/web";
import { type SdkI18n, sdkI18n } from "../i18n/sdk-text";
import type { EntityView, JsonValue } from "../types";

export type WidgetDebugEntity = {
  entity_id: string;
  state: string;
  domain: string;
  friendly_name: string | null;
  device_class: string | null;
  area_id: string | null;
  last_changed: string;
  last_updated: string;
  attributes: { [key: string]: JsonValue };
};

export type WidgetDebugData = {
  widgetConfig: { [key: string]: JsonValue };
  entities: WidgetDebugEntity[];
  [key: string]: JsonValue;
};

export function buildDebugData(
  config: Record<string, unknown>,
  entities: readonly EntityView[],
  extra?: { [key: string]: JsonValue },
): WidgetDebugData {
  return {
    widgetConfig: config as { [key: string]: JsonValue },
    entities: entities.map((entity) => {
      const raw = rawEntityView(entity);
      return {
        entity_id: entity.id,
        state: raw?.state ?? entity.state ?? "",
        domain: raw?.domain ?? entity.kind,
        friendly_name: entity.friendlyName ?? null,
        device_class: entity.deviceClass ?? null,
        area_id: entity.areaId,
        last_changed: entity.lastChanged.toISOString(),
        last_updated: entity.lastUpdated.toISOString(),
        attributes: (raw?.attributes ?? {}) as { [key: string]: JsonValue },
      };
    }),
    ...extra,
  };
}

const toJson = (value: unknown) => JSON.stringify(value, null, 2);

const COPY_ICON: Record<CopyState, string> = {
  idle: "lucide:copy",
  copied: "lucide:check",
  failed: "lucide:triangle-alert",
};

const COPY_TONE: Record<CopyState, string> = {
  idle: "text-muted-foreground",
  copied: "text-success",
  failed: "text-destructive",
};

function CopyIconButton(props: { label: string; text: () => string }) {
  const { state, copy } = useCopyText();
  return (
    <Button
      variant="ghost"
      size="icon"
      class="size-8"
      aria-label={props.label}
      onClick={() => void copy(props.text())}
    >
      <Icon icon={COPY_ICON[state()]} width={16} height={16} class={COPY_TONE[state()]} />
    </Button>
  );
}

function humanize(key: string): string {
  const spaced = key.replace(/([a-z\d])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1).toLowerCase();
}

type Primitive = string | number | boolean | bigint | symbol | null | undefined;

const isPrimitive = (value: unknown): value is Primitive =>
  value === null || (typeof value !== "object" && typeof value !== "function");

function factText(value: Primitive, none: string): string {
  if (value === null || value === undefined) return none;
  return String(value);
}

function size(value: unknown): number {
  if (Array.isArray(value)) return value.length;
  if (value !== null && typeof value === "object") return Object.keys(value).length;
  return 0;
}

const TIMESTAMP: Intl.DateTimeFormatOptions = {
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  second: "numeric",
};

function localTime(iso: string, formatDate: SdkI18n["formatDate"]): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : formatDate(date, TIMESTAMP);
}

const PAGE_LINES = 200;

function JsonBlock(props: { value: unknown }) {
  const { text } = sdkI18n();
  const lines = createMemo(() => toJson(props.value).split("\n"));
  const [pages, setPages] = createSignal(1);
  const shown = () => lines().slice(0, pages() * PAGE_LINES);
  return (
    <SectionRow class="overflow-hidden p-0">
      <pre class="text-muted-foreground max-h-64 overflow-auto p-3 font-mono text-xs leading-relaxed">
        {shown().join("\n")}
      </pre>
      <Show when={lines().length > shown().length}>
        <Button variant="ghost" size="sm" class="w-full" onClick={() => setPages(pages() + 1)}>
          {text("sdk.debug.show-more")}
        </Button>
      </Show>
    </SectionRow>
  );
}

function Disclosure(props: { label: string; count?: number; value: unknown }) {
  return (
    <Accordion collapsible class="border-border/50 border-t">
      <AccordionItem value={props.label}>
        <AccordionTrigger class="text-muted-foreground py-3 text-xs">
          <span class="flex items-center gap-2">
            {props.label}
            <Show when={props.count !== undefined}>
              <CountPill>{props.count}</CountPill>
            </Show>
          </span>
        </AccordionTrigger>
        <AccordionContent>
          <JsonBlock value={props.value} />
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

/** Flat on the dialog body: the panel is the only card the debug tab has. */
function DebugSection(props: {
  icon: string;
  title: string;
  subtitle?: string;
  badge?: JSX.Element;
  source: unknown;
  children: JSX.Element;
}) {
  const { text } = sdkI18n();
  return (
    <section class="flex min-w-0 flex-col gap-2">
      <header class="flex items-center gap-3">
        <SectionIcon icon={props.icon} size="sm" />
        <div class="flex min-w-0 flex-1 flex-col">
          <FieldTitle class="truncate">{props.title}</FieldTitle>
          <Show when={props.subtitle}>
            {(subtitle) => <SectionMeta class="truncate font-mono">{subtitle()}</SectionMeta>}
          </Show>
        </div>
        {props.badge}
        <CopyIconButton
          label={text("sdk.debug.copy-title", { title: props.title })}
          text={() => toJson(props.source)}
        />
      </header>
      <div class="flex flex-col gap-2">{props.children}</div>
    </section>
  );
}

function Facts(props: { record: Record<string, unknown> }) {
  const { text } = sdkI18n();
  const entries = createMemo(() => Object.entries(props.record));
  const flat = createMemo(() =>
    entries().flatMap(([key, value]) => (isPrimitive(value) ? [[key, value] as const] : [])),
  );
  const nested = createMemo(() => entries().filter(([, value]) => !isPrimitive(value)));
  return (
    <Show
      when={entries().length > 0}
      fallback={<SectionMeta>{text("sdk.debug.nothing-set")}</SectionMeta>}
    >
      <Show when={flat().length > 0}>
        <div class="flex flex-col">
          <For each={flat()}>
            {([key, value]) => (
              <FactRow label={humanize(key)}>{factText(value, text("sdk.debug.none"))}</FactRow>
            )}
          </For>
        </div>
      </Show>
      <For each={nested()}>
        {([key, value]) => <Disclosure label={humanize(key)} count={size(value)} value={value} />}
      </For>
    </Show>
  );
}

function EntitySection(props: { entity: WidgetDebugEntity }) {
  const { formatDate, text } = sdkI18n();
  const attributes = () => props.entity.attributes ?? {};
  return (
    <DebugSection
      icon="lucide:activity"
      title={props.entity.friendly_name ?? props.entity.entity_id}
      subtitle={props.entity.entity_id}
      badge={<Badge>{props.entity.state}</Badge>}
      source={props.entity}
    >
      <div class="flex flex-col">
        <FactRow label={text("sdk.debug.domain")}>{props.entity.domain}</FactRow>
        <Show when={props.entity.device_class}>
          {(deviceClass) => (
            <FactRow label={text("sdk.debug.device-class")}>{deviceClass()}</FactRow>
          )}
        </Show>
        <Show when={props.entity.area_id}>
          {(area) => <FactRow label={text("sdk.debug.area")}>{area()}</FactRow>}
        </Show>
        <FactRow label={text("sdk.debug.changed")}>
          {localTime(props.entity.last_changed, formatDate)}
        </FactRow>
        <FactRow label={text("sdk.debug.updated")}>
          {localTime(props.entity.last_updated, formatDate)}
        </FactRow>
      </div>
      <Show when={size(attributes()) > 0}>
        <Disclosure
          label={text("sdk.debug.attributes")}
          count={size(attributes())}
          value={attributes()}
        />
      </Show>
    </DebugSection>
  );
}

function WidgetDebugView(props: { data: WidgetDebugData }) {
  const { text } = sdkI18n();
  const extraKeys = createMemo(() =>
    Object.keys(props.data).filter((key) => key !== "widgetConfig" && key !== "entities"),
  );
  return (
    <FieldGroup>
      <DebugSection
        icon="lucide:sliders-horizontal"
        title={text("sdk.debug.configuration")}
        source={props.data.widgetConfig}
      >
        <Facts record={props.data.widgetConfig} />
      </DebugSection>
      <For each={props.data.entities}>{(entity) => <EntitySection entity={entity} />}</For>
      <For each={extraKeys()}>
        {(key) => (
          <DebugSection icon="lucide:braces" title={humanize(key)} source={props.data[key]}>
            <JsonBlock value={props.data[key]} />
          </DebugSection>
        )}
      </For>
    </FieldGroup>
  );
}

function asDebugData(value: JsonValue | undefined): WidgetDebugData | undefined {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return undefined;
  return Array.isArray(value.entities) && typeof value.widgetConfig === "object"
    ? (value as unknown as WidgetDebugData)
    : undefined;
}

/** The debug tab a widget gets for free: the shaped view when its data came
 *  from buildDebugData, the raw payload otherwise. */
export function WidgetDebugTab(props: { data?: JsonValue }) {
  const { text } = sdkI18n();
  const shaped = createMemo(() => asDebugData(props.data));
  return (
    <Show
      when={props.data !== undefined}
      fallback={
        <Empty>
          <EmptyHeader>
            <EmptyTitle>{text("sdk.debug.empty-title")}</EmptyTitle>
            <EmptyDescription>{text("sdk.debug.empty-description")}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      }
    >
      <Show
        when={shaped()}
        fallback={
          <DebugSection icon="lucide:braces" title={text("sdk.debug.data")} source={props.data}>
            <JsonBlock value={props.data} />
          </DebugSection>
        }
      >
        {(data) => <WidgetDebugView data={data()} />}
      </Show>
    </Show>
  );
}
