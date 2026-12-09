// Host-only surface for dash and the realm; no semver promise, so a host pins the SDK exact.
export { delegateInside } from "./delegate-inside";
export { readDefinition } from "./read-definition";
export type { DefinitionFields } from "../types";
export { loadSdkCatalog } from "./sdk-catalog";
export { HostI18nContext, type WidgetI18n } from "../framework/i18n";
export {
  type HostWidgetContext,
  type ServiceCallFn,
  WidgetCtx,
  type WidgetViewer,
} from "../framework/hooks/use-widget-context";
export { injectTokens } from "../framework/theming";
export {
  type CameraSource,
  CameraSourceContext,
  provideCameraSource,
  useCameraSource,
} from "../media/camera-source";
export { SDK_VERSION } from "../version";
export {
  resolveStoredConfig,
  type StoredConfig,
  type StoredConfigFailure,
} from "../framework/stored-config";
export { catalogLookup } from "../framework/i18n/lookup";
export { installPressAuthority, type PressAuthority } from "../framework/sheet/press-turn";
