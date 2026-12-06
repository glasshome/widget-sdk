import { hassMediaUrl } from "@glasshome/sync-layer";
import { type RawEntityView, rawEntityView } from "@glasshome/sync-layer/guest";
import { useHassConfig } from "@glasshome/sync-layer/solid";
import type { Kind } from "@glasshome/widget-contract";
import { type Accessor, createMemo, useContext } from "solid-js";
import { type ServiceCallFn, WidgetCtx } from "../framework/hooks/use-widget-context";
import type { EntityView } from "../framework/types";

/** What only Home Assistant keeps of an entity. */
export type HassView = Readonly<
  Pick<
    RawEntityView,
    "uniqueId" | "entityCategory" | "translationKey" | "iconSource" | "context"
  > & { attributes: Readonly<RawEntityView["attributes"]> }
>;

export type ServiceCallFailureKind = "refused" | "unsupported" | "failed";

const FAILURES: ReadonlySet<string> = new Set(["refused", "unsupported", "failed"]);

/** The host's service door names its refusals by code; a sealed realm hands the guest the kind. */
const DOOR_CODES: Readonly<Record<string, ServiceCallFailureKind>> = {
  CAPABILITY_DENIED: "refused",
  UNSUPPORTED: "unsupported",
  UNBRIDGED: "unsupported",
};

function serviceCallError(
  kind: ServiceCallFailureKind,
  cause?: unknown,
): Error & { kind: ServiceCallFailureKind } {
  const error = Object.assign(new Error(kind, { cause }), { kind });
  error.name = "ServiceCallError";
  return error;
}

function kindOf(cause: unknown): ServiceCallFailureKind {
  const { kind, code } = (cause ?? {}) as { kind?: unknown; code?: unknown };
  if (typeof kind === "string" && FAILURES.has(kind)) return kind as ServiceCallFailureKind;
  if (typeof code === "string" && Object.hasOwn(DOOR_CODES, code))
    return DOOR_CODES[code] ?? "failed";
  return "failed";
}

export interface Hass {
  callService: ServiceCallFn;
  version: Accessor<string | null>;
  raw<K extends Kind>(e: EntityView<K> | undefined): HassView | undefined;
  mediaUrl(path: string | undefined): string | undefined;
}

/** Home Assistant's own lane: its services, its version, an entity's raw view and its media paths. */
export function useHass(): Hass {
  const routed = useContext(WidgetCtx)?.callService;
  const config = useHassConfig();
  const version = createMemo(() => config()?.version ?? null);
  const callService: ServiceCallFn = async (...args) => {
    if (!routed) throw serviceCallError("refused");
    try {
      return await routed(...args);
    } catch (cause) {
      throw serviceCallError(kindOf(cause), cause);
    }
  };
  return {
    callService,
    version,
    raw: (e) => {
      const raw = e && rawEntityView(e);
      if (!raw) return undefined;
      const { attributes, uniqueId, entityCategory, translationKey, iconSource, context } = raw;
      return { attributes, uniqueId, entityCategory, translationKey, iconSource, context };
    },
    mediaUrl: (path) => hassMediaUrl(path),
  };
}
