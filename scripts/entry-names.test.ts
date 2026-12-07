import { resolve } from "node:path";
import { expect, test } from "bun:test";
import { scanPackage } from "./export-names";

const names = new Set(scanPackage(resolve(import.meta.dir, "..")) ?? []);

test("the raw store is off the entry", () => {
  for (const gone of ["state", "useStore"]) expect(names.has(gone)).toBe(false);
  expect(names.has("useEntities")).toBe(true);
});

test("the history and forecast hooks replace the track pair and the old readers", () => {
  for (const gone of [
    "trackEntityHistory",
    "untrackEntityHistory",
    "getForecasts",
    "useEntityHistory",
    "useEntityStatistics",
  ])
    expect(names.has(gone)).toBe(false);
  for (const kept of ["useHistory", "useForecast"]) expect(names.has(kept)).toBe(true);
});

test("the home's facts come through useHome; the hass config and unit hooks leave", () => {
  for (const gone of [
    "useCurrency",
    "useUnitSystem",
    "mediaUrl",
    "useHassConfig",
    "useConnection",
    "useDaylight",
    "zonedTime",
    "useArea",
  ])
    expect(names.has(gone)).toBe(false);
  expect(names.has("useHome")).toBe(true);
});

test("entity facts are view fields; the entity helpers leave", () => {
  for (const gone of [
    "isEntityActive",
    "getEntityAttribute",
    "countActiveEntities",
    "isOn",
    "isLive",
  ])
    expect(names.has(gone)).toBe(false);
});

test("a kind query replaces byDomain, and the home's unit replaces useTemperatureUnit", () => {
  for (const gone of ["byDomain", "useTemperatureUnit", "byKind"])
    expect(names.has(gone)).toBe(false);
});

test("useEntityCommand(target, command) is the one command door; the service hooks and confirm leave", () => {
  for (const gone of ["useService", "useConfirm", "useTurnOn", "useTurnOff", "useToggle"])
    expect(names.has(gone)).toBe(false);
  expect(names.has("useEntityCommand")).toBe(true);
});

test("host names live on ./host, not the entry", () => {
  for (const gone of [
    "WidgetCtx",
    "WidgetSizeCtx",
    "injectTokens",
    "HostI18nContext",
    "CameraSourceContext",
    "provideCameraSource",
    "useCameraSource",
    "SDK_VERSION",
  ])
    expect(names.has(gone)).toBe(false);
});

test("internal and gone names leave the entry", () => {
  for (const gone of [
    "WidgetDebugTab",
    "WidgetDebugView",
    "isPanelControllable",
    "calculateLightGroup",
    "calculateSensorGroup",
    "svgColors",
    "ToneSchema",
    "WidgetManifestSchema",
    "formatSchemaError",
    "deprecations",
    "formatDeprecation",
  ])
    expect(names.has(gone)).toBe(false);
});

test("useWidget is the one widget door; the old reads and the theme and asset helpers leave", () => {
  for (const gone of [
    "useWidgetContext",
    "useMaterial",
    "useWidgetDashboard",
    "useWidgetViewer",
    "useWidgetDimensions",
    "WidgetSizeCtx",
    "useIntersectionPause",
    "useReducedMotion",
    "isDark",
    "asset",
  ])
    expect(names.has(gone)).toBe(false);
  expect(names.has("useWidget")).toBe(true);
});

test("the language helpers come only through useTranslation; the copy, camera and sheet duplicates leave", () => {
  for (const gone of [
    "t",
    "formatDate",
    "formatDateParts",
    "formatNumber",
    "formatRelative",
    "formatTemperature",
    "translateState",
    "useSheetDormant",
    "copyText",
    "useCopyText",
    "CopyState",
    "useCamera",
  ])
    expect(names.has(gone)).toBe(false);
  expect(names.has("useTranslation")).toBe(true);
});

test("the ui re-exports match the SDK 2 surface; one image resolver; the spline leaves", () => {
  for (const gone of [
    "CarouselNext",
    "CarouselPrevious",
    "ResponsiveDialogClose",
    "ResponsiveDialogHeader",
    "ResponsiveDialogTitle",
    "ResponsiveDialogDescription",
    "SchemaForm",
    "SectionIcon",
    "SectionTitle",
    "SelectContent",
    "SelectItem",
    "SelectTrigger",
    "SelectValue",
    "imageUrl",
    "imagePreset",
    "presetValue",
    "monotoneCubicPath",
    "ResponsiveDialogHead",
  ])
    expect(names.has(gone)).toBe(false);
  expect(names.has("imageSrc")).toBe(true);
});

test("the widget parts are Widget.X only; the flat names leave", () => {
  for (const gone of [
    "WidgetAction",
    "WidgetBackdrop",
    "WidgetChip",
    "WidgetChoice",
    "WidgetContent",
    "WidgetControls",
    "WidgetGlyph",
    "WidgetHead",
    "WidgetHero",
    "WidgetIcon",
    "WidgetLayer",
    "WidgetSliderFill",
    "WidgetStatus",
    "WidgetStepper",
    "WidgetTitle",
    "WidgetValue",
  ])
    expect(names.has(gone)).toBe(false);
  expect(names.has("Widget")).toBe(true);
});

test("useWidgetGestures returns one ref; its handler bag stays internal", () => {
  expect(names.has("GestureHandlers")).toBe(false);
  expect(names.has("useWidgetGestures")).toBe(true);
});

test("the widget draws its own sheet; the dialog names leave", () => {
  for (const gone of [
    "ResponsiveDialog",
    "ResponsiveDialogContent",
    "ResponsiveDialogBody",
    "ResponsiveDialogFooter",
    "ResponsiveDialogHead",
    "WidgetDialog",
  ])
    expect(names.has(gone)).toBe(false);
});

test("useWidget opens and closes the sheet; useWidgetDialog leaves", () => {
  expect(names.has("useWidgetDialog")).toBe(false);
  expect(names.has("WidgetDialogReturn")).toBe(false);
});

test("the SDK draws the empty state, the debug view and the group rows; their helpers leave", () => {
  for (const gone of [
    "useWidgetEntityGroup",
    "buildDebugData",
    "WidgetDebugData",
    "WidgetDebugEntity",
    "AggregationPreset",
    "UseWidgetEntityGroupOptions",
    "UseWidgetEntityGroupResult",
  ])
    expect(names.has(gone)).toBe(false);
});

test("the sheet parts are Sheet.X only; the panel names leave", () => {
  for (const gone of ["PanelSection", "PanelRows", "PanelRow", "PanelFacts", "PanelEntityRow"])
    expect(names.has(gone)).toBe(false);
  expect(names.has("Sheet")).toBe(true);
});

test("the ui controls leave the entry; Widget and Sheet parts draw them", () => {
  for (const gone of [
    "Badge",
    "Button",
    "ButtonGroup",
    "Carousel",
    "CarouselContent",
    "CarouselDots",
    "CarouselItem",
    "ColorDisc",
    "CountPill",
    "Input",
    "Label",
    "Progress",
    "Select",
    "Slider",
    "SwatchPicker",
    "Switch",
    "Tabs",
    "TabsContent",
    "TabsList",
    "TabsTrigger",
    "TemperatureBar",
    "Toggle",
    "ToggleGroup",
    "ToggleGroupItem",
  ])
    expect(names.has(gone)).toBe(false);
  expect(names.has("Icon")).toBe(true);
});

test("widget state is useWidget().state with an accept guard; useWidgetState and z leave", () => {
  for (const gone of ["useWidgetState", "z"]) expect(names.has(gone)).toBe(false);
  expect(names.has("useWidget")).toBe(true);
});

test("the camera is the Widget.Camera part; CameraStream leaves", () => {
  expect(names.has("CameraStream")).toBe(false);
  expect(names.has("Widget")).toBe(true);
});
