# GlassHome widgets

Matches the installed `@glasshome/widget-sdk` 2, on Solid 2. Wins over memory and older docs, which may describe SDK 1 on Solid 1. Moving from SDK 1: https://glasshome.app/md/widgets/widget-sdk-2-0.

## Loop

1. `bun widget add --name <name>`: `src/<name>/` with a working sensor tile (`index.tsx`, `manifest.json`). Start there.
2. Write it. `examples` in `defineWidget` (label, size, config) are what preview renders. Demo entity ids: `node_modules/@glasshome/sync-layer/dist/demo/ids.d.ts`; a wrong id renders the empty state. Missing a kind of entity: use a stand-in and config to show each state.
3. `bun widget build`: typecheck, bundle, validate. Fix every error before previewing.
4. `bun widget preview <name> --sizes grid`: every example at common tile sizes, light and dark, into `preview/sweep/` with a contact sheet each. Look at the images. First run: `bun add -d playwright && bunx playwright install chromium`. A crash fails the render.
   - Narrow: `--sizes 150x156,340x242`, `--theme dark`, `--example 0`.
   - Change state: `--config '<json>'`, `--service '<domain.service>|<entity_id>|<json>'`, `--at 2026-06-15T21:00:00`, `--click '<selector>'`.
   - Inspect: `--eval '<expr>'` prints per render (`root` = shadow root).
5. Repeat 3-4 until 1×1, 2×2 and a big tile read right in both themes.
6. Live: `bun widget connect <dashboard-url>`.
7. Ship: `bun widget publish --name <name> --bump patch|minor|major`. Version lives in `manifest.json`.

## Imports

- Everything from `@glasshome/widget-sdk`, UI primitives included.
- Never `@glasshome/ui` (unchecked version, dead tile on mismatch) or `@glasshome/sync-layer` (second store). Keep `@glasshome/ui` installed; the build reads its CSS.
- Home data and control only via SDK hooks (`useEntity`, `useEntities`, `useEntityCommand(target, command)`, …). Declare every read/controlled domain in manifest capabilities.
- SDK too old for the docs: `bun widget upgrade`.
- The inline `manifest` in `defineWidget` is the manifest. The build writes `dist/<name>/manifest.json` from it, adding the settings schema, defaults, `configVersion` (the highest `migrate` key) and the `sdkVersion` floor from what the bundle imports.
- Config: `defineConfig` + `field.*`. `field.entity(domain)` stores a one-item array: read `config.entityIds[0]`.

## Tile

Parts go straight inside `Widget`; they lay out and resize themselves. Never measure to lay out.

| Need | Part |
|---|---|
| Colour | `tone` on `Widget`: a tone name (`accent info success warning danger neutral`) or any CSS colour |
| Icon, name, eyebrow, chips, faint corner icon | `Widget.Head` (`icon` defaults to the manifest's, `glyph`, `active`, `count`, `aside`) |
| Big value, unit, art | `Widget.Hero` |
| Control row | `Widget.Controls` with `Widget.Control` (a command draws its own pill, stepper, pick-one or action), `Widget.Choice`, `Widget.Action` |
| Reading in a range | `Widget.Meter` |
| Text, date or time field | `Widget.Input` |
| One picture or item at a time | `Widget.Slides` (`autoplay` in ms, `dots`) |
| Stateless action | `Widget.Action`; a `useEntityCommand(target, "press")` that ran marks the head with a check |
| Small fact | `Widget.Chip` |
| Photo behind tile | `Widget.Backdrop` (`src`; the sheet wears it too) |
| Own full-bleed layer | `Widget.Layer` |
| Controllable continuous value | `Widget.SliderFill` |

## Sizes

1×1 to 8×8. Under 130px tall or 140px wide the tile is compact: `eyebrow` and `sub` hide, so carry state in `tone` and the icon. Tokens, never px: `--widget-text-value`, `--widget-text-name`, `--widget-text-meta`, `--widget-text-sub`, `--widget-text-caption`, `--widget-control-h`, `--widget-grid-pad`, `--widget-grid-gap`, `--widget-icon-box`, `--widget-icon-glyph`. Layout by container query (`@[150px]:…`, `@container widget (…)`). What renders by `widget.size()`.

## Sheet

Pass `sheet` to `<Widget>`: `<Widget sheet={() => <MySheet />}>`. A hold opens it, wide as `sheetSize` says (`"sm"` by default, `"md"`, `"full"`). Without a `sheet` a hold opens the widget's settings, which the SDK draws from `settings`; check issues show there with the field's own text. Only what the tile lacks (group members, colours, modes, forecast), so pass `sheet` only then: `sheet={extras() ? () => <MySheet /> : undefined}`. A Developer Mode home also sees `debug`, the extras you pass. Build from `Sheet.Section` (`label`, and `rows` for entities), `Sheet.Row`, `Sheet.Facts`, `Sheet.Control` (a command draws its switch, slider, band, kelvin bar, colour disc or pick-one), `Widget.Choice` (`swatch` options for colours), `Widget.Action`. Never repeat the tile's value, name or art. Widget CSS does not reach it. Its content mounts only while open.

A setting that matters only for some choices takes `when`, which every `field.*` accepts: `{ key: "style", eq: "analog" }`, `oneOf`, `range: { min, max }` on a number, and `not`, `all`, `any` of those. `key` names any setting outside a list or variant, a group's by dotted path (`"analog.border"`). Hidden, a setting keeps its value and `check` skips it; a group hides everything in it.

## Primitives

`Icon`, never `iconify-icon`. Every other control is a `Widget` or `Sheet` part. Never restyle with own classes.

Hooks: the home through `useEntity`, `useEntities`, `useEntityCommand`, `useHistory`, `useForecast`, `useCalendarEvents`, `useHome`; the slot through `useWidget` (its `state` keeps small values), `useTranslation`.

Pictures: `imageSrc(value)` turns a `field.image` value into a URL. It reads the presets declared in `defineWidget`, so call it while rendering inside the widget's tree (a memo, effect or child component, sheet bodies included).

## Rules

- No hand-rolling what the SDK has: sliders, steppers, dialogs, sheets, hold gestures, loading/error states.
- Theme vars only (`--foreground`, `--muted-foreground`, `--card`, `--primary`, `--border`, `--success`, `--warning`, `--destructive`, `--radius`). Never declare them on `:host`; no own colour/radius tokens; no `--color-*`.
- Material: a part you draw follows the home's material through `--material-*` (`--material-accent`, `--material-face`, `--material-well`, `--material-raised`, `--material-pressed`, `--material-control-track|fill|knob`, `--material-blur`, `--material-clarity`, `--material-tint`, `--material-glow`) and its own color through `--surface-tone`, `--surface-wash`. `widget.material()` to decide (`terms.face`, `terms.glow`), never to paint. Never read `--glass-*` or `--_*`; the build warns, and names the retired `--material-*` ones.
- Own CSS = layout and bespoke art, no custom panel/row/chip/button chrome.
- Tailwind classes literal in source, never concatenated.
- Dark mode: style with `dark:` and theme vars, which follow the home everywhere. `widget.colorScheme()` for logic, reactive in a memo or effect. `prefers-color-scheme` is the device's setting, not the home's mode.
- No dot status lamps. No thin vertical bars (read as a text caret). No all-caps. Separator ` · `.
- One icon per item, not per line. Icons, fills and pictures before text.
- Lead with the answer (value + unit, or a verdict) and one small line. Never show a value twice. States per device class (Open/Closed, Detected/Clear).
- Continuous values keep the full-tile slider; buttons beside it. A stepper never stands alone.
- A `slide` answers the scroll wheel with no code: a notch moves it a twentieth of its range. Set `scrollWheelStep` (slide units) when the value has a natural step, like a setpoint or a fan speed; `0` where a stray turn could do harm (doors, gates, shutters).
- The sheet scrolls for you; no own `overflow`/`max-height` in it.
- Groups: one tap brings all members to one state; locks never unlock in one tap; doors, gates, garage doors never join bulk actions.
- Readings update text in place; never rebuild DOM. `<For keyed={false}>` for lists of readings. Over 20 s of changing demo data a widget adds and removes no DOM nodes.
- Everything sits on an edge; text left, values/actions right. One accent per view. No card in a card.
- Motion: colours morph, never snap; time transitions with `--duration-state` / `--ease-morph` (zeroed under reduced motion). Decorative loops scale by `var(--motion-ambient, 0)`. Gate on `widget.reducedMotion()` (the device's setting or the home's Reduce motion); pause offscreen on `!widget.visible()`. `const widget = useWidget()` is the one door to the slot: `size`, `member`, `dashboard`, `asset(name)`.

## Sealed engine

Dash 1.5 previews the engine every widget will run in: QuickJS, no page access. Test there before publishing: Settings, Developer Mode, Sealed widgets (preview), reload, then `bun widget connect`. `bun widget preview` renders in the page and proves nothing about sealed.

- Import only `@glasshome/widget-sdk`, `solid-js` and `@solidjs/web`. The build fails on any other host module and on a name the engine withholds.
- No `fetch`, `XMLHttpRequest`, WebSocket, cookies, Capacitor. `localStorage` and `sessionStorage` are in memory, one pair per widget (every copy of a widget shares it), and empty on reload. They keep widgets apart but are no security boundary: widgets in one engine share its memory. Module top-level code uses its widget's store; a timer or listener set up there runs for no widget, so storage throws a catchable SecurityError in it and the engine runs on. Keep what must last with `useWidget().state(key, fallback, accept?)`: a string, number, boolean or list of strings needs no `accept`; any other value passes a guard that returns it or `undefined`. The host keeps it for this widget on its board and this person (8 KB a value, 32 keys); config stays for settings the homeowner chooses. Built-ins are frozen: no `z.config`, no global patches.
- DOM is mirrored through an allowlist: no `<style>`, `<link>`, `<script>`, no `el.click()`; images only `data:image/…`, same-origin `blob:` or `/ha-proxy/media`.
- Limits: CPU 250 ms per second, setup 1.5 s per 10 s (both stop the widget until the homeowner turns it back on), 500 ms per run and 256 MB (both crash it), 20,000 elements, 512 timers, 128 observers.
- Refusals and CPU use: Settings > Sealed widgets (Developer Mode). Each refusal has a sentence and a code; fix every refusal.

Full page: https://glasshome.app/md/widgets/widget-sealed-engine.

## Translations

Widget words go through the SDK so each member reads their own language.

- `locales/en.json` is a flat object of key to message. Keys: lowercase words, `-` or `_` inside a word, `.` between groups; never `manifest.*`. Plurals: `{count, plural, one {# light} other {# lights}}`, `other` always present.
- `import en from "./locales/en.json"`, then `defineWidget({ manifest, component, messages: en })`. The build compiles it; no parser ships.
- `const { t, formatNumber, formatDate, formatRelative, formatTemperature, translateState, language, locale } = useTranslation()`. Take the hook once at the top; it works in handlers and after `await`. `t("key", { count: 3 })` falls back to the English, then to the key.
- `formatTemperature(value, { unit?, digits? })` writes the unit given, never converts. `translateState(entity, { field?, value? })` (`field` is `"mode"`, `"preset"`, `"fanMode"` or `"activity"`) is Home Assistant's word for a state in the member's language.
- Formatted text is for display only: never `parseFloat` it, never send it to `callService` (the types refuse it). Send the raw number.
- No bare `toLocaleString()`, `new Intl.NumberFormat()` or `localeCompare()` without a locale; the build warns. Use the helpers, or pass `locale()`.
- `manifest.name`, `manifest.description`, `manifest.examples.N.label` and `manifest.config.*` are added to the English catalog by the build; never write them in `en.json`. A `fr.json` may carry a translated `manifest.name`.
- Other languages: `fr.json`, `es.json`, `de.json` beside `en.json`. `bun widget validate` checks parsing, every literal `t("key")` against `en.json`, and stray keys. `bun widget connect` pushes the catalogs to the local dash.

Full page: https://glasshome.app/md/widgets/widget-translations.

## More

Docs as markdown: https://glasshome.app/llms.txt and `https://glasshome.app/md/widgets/<page>` (`widget-sheets`, `widget-styling`, `widget-sdk`, `widget-sdk/materials`, `widget-api-reference`, `widget-capabilities`, `widget-previews`). Official widgets as examples: https://github.com/glasshome/widgets (`src/button`, `src/sensor`); where they differ from this guide, the guide wins.
