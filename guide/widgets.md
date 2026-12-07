# GlassHome widgets

Matches the installed `@glasshome/widget-sdk` 2, on Solid 2. Wins over memory and older docs, which may describe SDK 1 on Solid 1. Moving a widget from SDK 1: run `bunx @glasshome/widget-cli@1 upgrade`, then read https://glasshome.app/md/widgets/widget-sdk-2-0.

## Loop

1. `bun widget add --name <name>`: `src/<name>/index.tsx`, a working sensor widget.
2. Write it. Preview renders the manifest's `examples`. Demo entity ids: `node_modules/@glasshome/sync-layer/dist/demo/ids.d.ts`; a wrong id renders the empty state. No demo entity of a kind: a stand-in and config show each state.
3. `bun widget build`: typecheck, bundle, validate. Fix every error.
4. `bun widget preview <name> --sizes grid`: every example at common sizes, light and dark, into `preview/sweep/` with a contact sheet each. Look at the images. First run: `bun add -d playwright && bunx playwright install chromium`.
   - Narrow, change state or inspect: `--sizes 150x156,340x242`, `--theme`, `--example`, `--config`, `--service`, `--at`, `--click`, `--eval` (`bun widget help`).
5. Repeat 3-4 until 1×1, 2×2 and a big size read right in both themes.
6. Live: `bun widget connect <dashboard-url>`.
7. Ship: `bun widget publish --name <name> --bump patch|minor|major`.

## Imports

- Only `@glasshome/widget-sdk`, `solid-js` and `@solidjs/web`; the build fails on any other host module and on a name the engine withholds. Home Assistant's own lane is `@glasshome/widget-sdk/hass`: `useHass().raw(e)`, `.mediaUrl(path)`, `.callService`.
- Never `@glasshome/ui` (unchecked version) or `@glasshome/sync-layer` (second store). Keep `@glasshome/ui` installed; the build reads its CSS.
- Home data and control only via SDK hooks (`useEntity`, `useEntities({ kind })`, `useEntityCommand(target, command)`, …). Declare every domain read or controlled in the manifest's `capabilities`. A view `e` has `e.kind`, `e.on`, `e.reach`; `e.state !== null` means a reading.
- SDK too old for the docs: `bun widget upgrade`.
- `manifest` in `defineWidget` is the only manifest. The build adds the settings schema, defaults, `configVersion` (the highest `migrate` key) and the `sdkVersion` floor its imports need.
- Settings: `settings` in `defineWidget`, a shape of `field.*`. `field.entity(kind)` stores a one-item array: read `config.entityIds[0]`. `check` reports rules that span fields. `migrate` holds one step per config version, keyed by the version it makes.

## Widget

Parts go straight inside `Widget`; they lay out and resize themselves. Never measure to lay out. Gestures are props: `<Widget sheet tap hold slide>`; on your own element, `ref={useWidgetGestures(…)}`.

| Need | Part |
|---|---|
| Colour | `tone` on `Widget`: a tone name (`accent info success warning danger neutral`) or any CSS colour |
| Icon, name, eyebrow, chips, faint corner icon | `Widget.Head` (`icon` defaults to the manifest's, `glyph`, `active`, `count`, `aside`) |
| Big value, unit, art | `Widget.Hero` |
| Control row | `Widget.Controls` with `Widget.Control` (a command draws its own pill, stepper, pick-one or action), `Widget.Choice`, `Widget.Action` (a `useEntityCommand(target, "press")` that ran checks the head) |
| Reading in a range | `Widget.Meter` |
| Text, date or time field | `Widget.Input` |
| One picture or item at a time | `Widget.Slides` (`autoplay` in ms, `dots`) |
| Small fact | `Widget.Chip` |
| Photo behind the widget | `Widget.Backdrop` (`src`; the sheet wears it too) |
| Camera | `Widget.Camera` (`entity`; `via` follows the camera when omitted) |
| Own full-bleed layer | `Widget.Layer` |
| Controllable continuous value | `Widget.SliderFill` |

## Sizes

1×1 to 8×8. Under 130px tall or 140px wide the widget is compact: `eyebrow` and `sub` hide, so carry state in `tone` and the icon. Tokens, never px: `--widget-text-value`, `--widget-text-name`, `--widget-text-meta`, `--widget-text-sub`, `--widget-text-caption`, `--widget-control-h`, `--widget-grid-pad`, `--widget-grid-gap`, `--widget-icon-box`, `--widget-icon-glyph`. Layout by container query (`@[150px]:…`, `@container widget (…)`). What renders by `widget.size()`.

## Sheet

`<Widget sheet={() => <MySheet />}>`: a hold opens it, wide as `sheetSize` says (`"sm"` by default, `"md"`, `"full"`). With no `sheet` a hold opens the settings, drawn from `settings`; `check` issues show there in the field's own text. It holds only what the widget lacks (group members, colours, modes, forecast): `sheet={extras() ? () => <MySheet /> : undefined}`. A Developer Mode home also sees `debug`. Build from `Sheet.Section` (`label`, and `rows` for entities), `Sheet.Row`, `Sheet.Facts`, `Sheet.Control` (draws the switch, slider, colour disc or pick-one its command needs), `Widget.Choice` (`swatch` options for colours), `Widget.Action`. Never repeat the widget's value, name or art. Widget CSS does not reach it. It mounts only while open and scrolls for you: no own `overflow`/`max-height`.

A press can open a page with `useWidget().openSheet(page?)` (`title`, `line`, `size`, `actions`, `view`); on an open sheet it stacks with Back.

Every `field.*` takes `when`, for a setting only some choices need: `{ key: "style", eq: "analog" }`, `oneOf`, `range: { min, max }` on a number, and `not`, `all`, `any` of those. `key` names any setting outside a list or variant, a group's by dotted path (`"analog.border"`). A hidden setting keeps its value and `check` skips it; a group hides everything in it.

## Primitives

`Icon`, never `iconify-icon`. Every other control is a `Widget` or `Sheet` part: no hand-rolled sliders, steppers, dialogs, sheets, hold gestures or loading/error states.

Hooks: the home through `useEntity`, `useEntities`, `useEntityCommand`, `useHistory`, `useForecast`, `useCalendarEvents`, `useHome` (`connection`, `daylight`, `areas`, `time`); the slot through `useTranslation` and `useWidget` (`const widget = useWidget()`: `name`, `size`, `member`, `dashboard`, `asset(name)`).

Pictures: `imageSrc(value)` turns a `field.image` value into a URL. Call it inside the widget's tree (a memo, effect or child component, sheet bodies included).

## Rules

- Theme vars only (`--foreground`, `--muted-foreground`, `--card`, `--primary`, `--border`, `--success`, `--warning`, `--destructive`, `--radius`). Never declare them on `:host`; no own colour/radius tokens; no `--color-*`.
- Material: a part you draw follows the home's material through `--material-*` (`--material-accent`, `--material-face`, `--material-well`, `--material-raised`, `--material-pressed`, `--material-control-track|fill|knob`, `--material-blur`, `--material-clarity`, `--material-tint`, `--material-glow`) and its own color through `--surface-tone`, `--surface-wash`. `useWidget().material()` to decide (`terms.face`, `terms.glow`), never to paint. Never read `--glass-*` or `--_*`; the build warns, and names the retired `--material-*` ones.
- Own CSS = layout and bespoke art, no custom panel/row/chip/button chrome.
- Tailwind classes literal in source, never concatenated.
- Dark mode: `dark:` and theme vars follow the home. `widget.colorScheme()` for logic, in a memo or effect. `prefers-color-scheme` is the device's setting.
- No dot status lamps. No thin vertical bars. No all-caps. Separator ` · `.
- One icon per item, not per line. Icons, fills and pictures before text.
- Lead with the answer (value + unit, or a verdict) and one small line. Never show a value twice. States per device class (Open/Closed, Detected/Clear).
- Continuous values keep the full-widget slider; buttons beside it. A stepper never stands alone.
- A `slide` answers the scroll wheel. `scrollWheelStep` (slide units) sets the notch; `0` where a stray turn could do harm (doors, gates, shutters).
- Groups: one tap brings all members to one state; locks never unlock in one tap; doors, gates, garage doors never join bulk actions.
- Readings update text in place; never rebuild DOM. `<For keyed={false}>` for lists of readings.
- Everything sits on an edge; text left, values/actions right. One accent per view. No card in a card.
- Motion: colours morph, never snap; time transitions with `--duration-state` / `--ease-morph` (zeroed under reduced motion). Decorative loops scale by `var(--motion-ambient, 0)`. Gate on `widget.reducedMotion()`; pause offscreen on `!widget.visible()`.

## Sealed engine

Dash 1.5 previews the engine every widget will run in: QuickJS, no page access. Test there before publishing: Settings, Developer Mode, Sealed widgets (preview), reload, then `bun widget connect`. `bun widget preview` renders in the page and proves nothing about sealed.

- No `fetch`, `XMLHttpRequest`, WebSocket, cookies, Capacitor. `localStorage` and `sessionStorage` are in memory, shared by every copy of a widget, empty on reload, and no security boundary. Keep what must last with `const [value, set] = useWidget().state(key, fallback, accept?)`: a string, number, boolean or list of strings needs no `accept`; any other value passes a guard that returns it or `undefined`. The host keeps it per widget, board and person (8 KB a value, 32 keys). Built-ins are frozen: no global patches.
- DOM is mirrored through an allowlist: no `<style>`, `<link>`, `<script>`, no `el.click()`; images only `data:image/…`, same-origin `blob:` or `/ha-proxy/media`.
- Limits on CPU, setup time, memory, elements, timers and observers stop or crash a widget. Refusals and CPU use: Settings > Sealed widgets (Developer Mode). Fix every refusal; each has a sentence and a code.

Full page, with every limit: https://glasshome.app/md/widgets/widget-sealed-engine.

## Translations

- `locales/en.json` is a flat object of key to message. Keys: lowercase words, `-` or `_` inside a word, `.` between groups; never `manifest.*`. Plurals: `{count, plural, one {# light} other {# lights}}`, `other` always present.
- `import en from "./locales/en.json"`, then `defineWidget({ manifest, component, messages: en })`.
- `const { t, formatNumber, formatDate, formatRelative, formatTemperature, translateState, language, locale } = useTranslation()`. Take the hook once at the top; it works in handlers and after `await`. `t("key", { count: 3 })` falls back to English, then the key.
- `formatTemperature(value, { unit?, digits? })` writes the unit given, never converts. `translateState(entity, { field?, value? })` is Home Assistant's word for a state in the member's language.
- Formatted text is for display: never `parseFloat` it or send it to a command (the types refuse it).
- No `toLocaleString()`, `new Intl.NumberFormat()` or `localeCompare()` without a locale; the build warns. Use the helpers, or pass `locale()`.
- `manifest.name`, `manifest.description`, `manifest.examples.N.label` and `manifest.config.*` join the English catalog at build; never write them in `en.json`.
- Other languages: `fr.json`, `de.json` beside `en.json`. `bun widget validate` checks them and every literal `t("key")`.

Full page: https://glasshome.app/md/widgets/widget-translations.

## More

Docs as markdown: https://glasshome.app/llms.txt and `https://glasshome.app/md/widgets/<page>` (`widget-sheets`, `widget-styling`, `widget-sdk`, `widget-sdk/materials`, `widget-api-reference`, `widget-capabilities`, `widget-previews`). Official widgets as examples: https://github.com/glasshome/widgets (`src/button`, `src/sensor`); where they differ, this guide wins.
