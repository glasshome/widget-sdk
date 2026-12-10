/**
 * Home data hooks, re-exported from @glasshome/sync-layer.
 * The single store instance lives in the host (via the import map), so widgets
 * import these from the SDK and never from sync-layer directly.
 */

export type {
  AreaView,
  ConnectionState,
  EntityList,
  EntityRef,
  CalendarEvent,
  CalendarEventsData,
  CalendarWindowOptions,
  ForecastType,
  WeatherForecast,
} from "@glasshome/sync-layer";
export type { Daylight, DaylightPhase, HomeFacts, ZonedTime } from "@glasshome/sync-layer/solid";
export {
  useCalendarEvents,
  useEntities,
  useEntity,
  useForecast,
  useHistory,
  useHome,
} from "@glasshome/sync-layer/solid";
