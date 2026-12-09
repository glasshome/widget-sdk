# @glasshome/widget-sdk

SDK for building GlassHome dashboard widgets with SolidJS.

Provides `defineWidget`, the `Widget` and `Sheet` parts, hooks for the home's entities and Tailwind v4 source paths: what a widget needs to run on [GlassHome](https://glasshome.app), the local-first dashboard for Home Assistant. The build, preview and publish commands live in `@glasshome/widget-cli`. Start with the [widget development guide](https://glasshome.app/docs/widgets/widget-development).

Moving a widget from SDK 1: run `bunx @glasshome/widget-cli@1 upgrade`, then read the [SDK 2 page](https://glasshome.app/docs/widgets/widget-sdk-2-0).

## Install

```bash
npm install @glasshome/widget-sdk solid-js @solidjs/web
# or
bun add @glasshome/widget-sdk solid-js @solidjs/web
```

> `solid-js ^2.0.3` and `@solidjs/web ^2.0.3` are required peer dependencies.

## Subpath Imports

### `@glasshome/widget-sdk`: SDK API

The whole widget API: `defineWidget` with its `settings`, `check` and `migrate`, the `Widget` and `Sheet` parts, `Icon`, and the hooks.

```tsx
import { defineWidget, field, useEntity, Widget } from "@glasshome/widget-sdk";

const settings = { lamp: field.entity("light") };

export default defineWidget({
  manifest: {
    icon: "mdi:lightbulb",
    minSize: { w: 1, h: 1 },
    maxSize: { w: 4, h: 4 },
  },
  settings,
  component: (props) => {
    const light = useEntity(() => props.config.lamp);
    return (
      <Widget tone={light()?.on ? "warning" : "neutral"}>
        <Widget.Head />
      </Widget>
    );
  },
});
```

The build derives the name from the folder, the capabilities from the settings and commands, and the messages from `locales/en.json`.

Small values a widget keeps across reloads (recent picks, the last tab) go through `useWidget().state(key, fallback, accept?)`, kept by the host for this widget and this person. `localStorage` is in memory and empty after a reload.

### `@glasshome/widget-sdk/hass`: Home Assistant's Own Lane

`useHass()` gives `callService`, `version`, `raw(entity)` for what only Home Assistant keeps of an entity, and `mediaUrl(path)`. `hassField.entity(domain)` and `hassField.entities(domain)` are settings for entities of any Home Assistant domain.

### `@glasshome/widget-sdk/host`: Host Names

`HostWidgetContext`, `WidgetCtx`, `injectTokens`, `HostI18nContext` with its `WidgetI18n`, the camera source, `SDK_VERSION` and `loadSdkCatalog`, for the app that mounts widgets. It carries no semver promise: dash and the realm pin the SDK exact. A widget never imports it, and a widget test reads a definition through `readDefinition` on `/testing`.

### `@glasshome/widget-sdk/testing` and `/testing/tools`: Test Helpers

`WidgetLanguage` and `languageTools` render a widget in a language of your choice in its own tests. `readDefinition(widget)` opens a `defineWidget` result so a test can call its `validate`, read its `schema` or `manifest`, and pass the schema to `conditionProblems`; it is the one reader of a definition with a semver promise.

### `@glasshome/widget-sdk/tailwind-sources`: Tailwind v4 CSS Source

Provides a `@source` directive for Tailwind v4 so the compiler scans widget SDK source files for class names.

```css
/* In your widget's CSS entrypoint */
@import "tailwindcss";
@source "@glasshome/widget-sdk/tailwind-sources";
```

### `@glasshome/widget-sdk/deprecations` and `/export-history`: Build Data

The deprecation registry and the entry's export history, read by the build in `@glasshome/widget-cli` (`glasshome-widget build`).

## Dark mode

Style with Tailwind's `dark:` variant and the theme variables (`var(--foreground)`, `var(--card)`): they follow the home's mode in every engine and every SDK version. For logic, read `useWidget().colorScheme()`; inside a memo or effect it runs again when the home switches mode. `matchMedia("(prefers-color-scheme: dark)")` answers the device's setting, which differs from the home's mode when the home follows a schedule or the sun.

```tsx
import { useWidget } from "@glasshome/widget-sdk";
import { createMemo } from "solid-js";

const widget = useWidget();
const palette = createMemo(() => (widget.colorScheme() === "dark" ? DARK_COLORS : LIGHT_COLORS));
```

## Escape patterns, when widgets own their visual surface

Most widgets route through the channel API: `<Widget tone>` / `<Widget tone toneTo>` / `<Widget.Head active>`. A small number of widgets intentionally own their entire visual surface and bypass the channel. These escape patterns are supported.

### Weather, full-background scenes

The `weather` widget renders a `<WeatherBackground condition>` component that replaces the shell gradient entirely with an animated per-condition scene (sunny rays, rain droplets, snow particles). Channel vars do not apply to the shell; `Widget.Head` still draws the icon badge in the condition's colour.

### Media-player, vinyl gradient

The `media-player` widget composes a custom `<VinylRecord>` element with an album-art radial overlay. The album artwork sets the visual identity; the channel base color stays neutral underneath.

### Area, per-metric pill colors

The `area` widget renders quick-glance metric pills (CO2 traffic-light, humidity range, temperature) where each pill's color encodes the metric's *semantic state* (CO2 green/amber/red, humidity dry/comfortable/humid). These per-metric color rules live in the widget's own helpers.

If your widget needs full visual control (a chart, a video stream, a custom animated surface), follow these patterns: keep the `<Widget>` shell neutral (no `tone`), place your custom DOM inside `<Widget>`, and document the choice in the widget's README.

## Troubleshooting

| Variable                     | Effect                                                                                                                          |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `GLASSHOME_WIDGET_NO_WORKER` | Set to `1` to make `bun widget dev` check each rebuild in a fresh process again, instead of reusing one worker for the session. |

## Peer Dependencies

| Package                 | Required | Notes                                                                  |
| ----------------------- | -------- | ---------------------------------------------------------------------- |
| `solid-js`              | Yes      | SolidJS reactive primitives                                            |
| `@solidjs/web`          | Yes      | SolidJS JSX runtime                                                    |
| `@glasshome/sync-layer` | Yes      | The home's store; the host serves one copy                             |
| `@glasshome/ui`         | Yes      | Parts and styles; the host serves one copy and the build reads its CSS |

## License

MIT
