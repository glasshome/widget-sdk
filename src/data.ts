/**
 * Home Assistant data and service hooks, re-exported from @glasshome/sync-layer.
 * The single store instance lives in the host (via the import map), so widgets
 * import these from the SDK and never from sync-layer directly.
 */

export { hassMediaUrl } from "@glasshome/sync-layer";

export type {
  AreaView,
  ConnectionState,
  CalendarEvent,
  CalendarEventsData,
  CalendarWindowOptions,
  ForecastType,
  WeatherForecast,
} from "@glasshome/sync-layer";
export type { Daylight, DaylightPhase, HomeFacts, ZonedTime } from "@glasshome/sync-layer/solid";
export {
  byDomain,
  useCalendarEvents,
  useCamera,
  useEntities,
  useEntity,
  useForecast,
  useHistory,
  useHome,
  useTemperatureUnit,
} from "@glasshome/sync-layer/solid";
// Capability-routed inside a host-mounted widget; direct fallback elsewhere.
export { useService, useToggle, useTurnOff, useTurnOn } from "./framework/hooks/use-service";
