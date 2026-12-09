# GlassHome widgets

Matches the installed `@glasshome/widget-sdk` 2, on Solid 2. Wins over memory and older docs, which may describe SDK 1 on Solid 1. Moving a widget from SDK 1: run `bunx @glasshome/widget-cli@1 upgrade`, then read https://glasshome.app/md/widgets/widget-sdk-2-0.

## Loop

1. `bun widget add --name <name>` writes `src/<name>/index.tsx`, a working light widget.
2. Preview renders the manifest's `examples` with demo ids from `node_modules/@glasshome/widget-contract/dist/demo-home.mjs`; the build refuses any other id.
3. `bun widget build`: typecheck, bundle, check. Fix every error.
4. `bun widget dev --png --name <name> --sizes grid`: every example at common sizes, light and dark, into `preview/sweep/`. First run: `bun add -d playwright && bunx playwright install chromium`. Narrow with `--sizes 150x156`, `--theme`, `--example`, `--config`, `--click` (`bun widget --help`).
5. Repeat 3 and 4 until 1×1, 2×2 and a big size read right in both themes.
6. Live: `bun widget dev --dash <dashboard-url>`. Ship: `bun widget publish --name <name> --bump patch|minor|major`.

## Imports and settings

- Only `@glasshome/widget-sdk`, `solid-js` and `@solidjs/web`; the build fails on any other host module. Home Assistant's own lane is `@glasshome/widget-sdk/hass`: `useHass().raw(e)`, `.mediaUrl(path)`, `.callService`.
- Never `@glasshome/ui` or `@glasshome/sync-layer`. Keep `@glasshome/ui` installed; the build reads its CSS.
- Home data only through `useEntity`, `useEntities`, `useEntityCommand`, `useHistory`, `useForecast`, `useCalendarEvents` and `useHome` (`connection`, `daylight`, `areas`, `time`); words through `useTranslation`; the slot through `useWidget`. The build derives the manifest's `capabilities` from your settings, queries and commands; write one only for a kind your code picks at runtime or a `useHass().callService`. A view `e` has `e.kind`, `e.on`, `e.reach`; `e.state !== null` means a reading.
- `manifest` in `defineWidget` is the only manifest. The build adds the settings schema, defaults, `configVersion` and the `sdkVersion` floor.
- `settings` is a shape of `field.*`. `field.entity(kind)` holds no id or one; pass it whole: `useEntity(() => props.config.lamp)`. `field.entities(kind)` goes to `useEntities` the same way. `check` reports rules across fields. `migrate` holds one step per config version, keyed by the version it makes.
- Every `field.*` takes `when` (`eq`, `oneOf`, `range`, `not`, `all`, `any`). A hidden setting keeps its value.

## Widget

Parts go straight inside `Widget` and size themselves; never measure to lay out. Gestures are props: `<Widget sheet tap hold slide>`; on your own element, `ref={useWidgetGestures(() => ({ tap, hold, slide }))}` with the same shapes. `slide` is a command or `{ value, onChange, range }`, on `Sheet.Row` too.

| Need | Part |
|---|---|
| Colour | `tone` on `Widget`: `accent info success warning danger neutral` or any CSS colour |
| Icon, name, chips | `Widget.Head` |
| Big value, unit, art | `Widget.Hero` |
| Controls | `Widget.Controls` with `Widget.Control`, `Widget.Choice`, `Widget.Action` |
| Reading in a range | `Widget.Meter` |
| Text, date or time | `Widget.Input` |
| One item at a time | `Widget.Slides` (`autoplay`, `dots`) |
| Small fact | `Widget.Chip` |
| Photo behind | `Widget.Backdrop` |
| Camera | `Widget.Camera` (`entity`) |
| Own full-bleed layer | `Widget.Layer` |
| Continuous value | `Widget.SliderFill` |

Sizes run 1×1 to 8×8. Under 130px tall or 140px wide `eyebrow` and `sub` hide, so carry state in `tone` and the icon. Tokens, never px: `--widget-text-value`, `--widget-text-name`, `--widget-control-h`, `--widget-grid-gap`. Lay out by container query (`@[150px]:…`); choose what renders by `widget.size()`.

## Sheet

`<Widget sheet={() => <MySheet />}>`: a hold opens it, as wide as `sheetSize` (`"sm"`, `"md"`, `"full"`). Without `sheet` a hold opens the settings. The sheet holds only what the widget lacks (group members, colours, modes). Build it from `Sheet.Section`, `Sheet.Row`, `Sheet.Facts`, `Sheet.Control`, `Widget.Choice` and `Widget.Action`. Never repeat the widget's value. It scrolls for you: no own `overflow` or `max-height`.

`useWidget().openSheet(page?)` opens a page (`title`, `line`, `size`, `actions`, `view`); on an open sheet it stacks with Back.

## Primitives

`Icon`, never `iconify-icon`. Every other control is a `Widget` or `Sheet` part: no hand-rolled sliders, dialogs or loading states. `const widget = useWidget()` gives `name`, `size`, `member`, `asset(name)`. `imageSrc(value)` turns a `field.image` value into a URL inside the widget's tree.

## Rules

- Theme vars only (`--foreground`, `--muted-foreground`, `--card`, `--primary`, `--border`, `--success`, `--warning`, `--destructive`, `--radius`); never declare them, no own colour tokens.
- A part you draw follows the home's material through `--material-*` (`--material-face`, `--material-well`, `--material-control-track|fill|knob`) and its colour through `--surface-tone`. Never read `--glass-*` or `--_*`.
- Own CSS is layout and bespoke art; Tailwind classes literal.
- `dark:` and theme vars follow the home; `widget.colorScheme()` for logic.
- No dot status lamps, thin vertical bars or all-caps. Separator ` · `. One icon per item.
- Lead with the answer and one small line. Never show a value twice.
- Continuous values keep the full-widget slider, buttons beside it. `scrollWheelStep` `0` where a stray scroll could do harm.
- Locks never unlock in one tap; doors and gates never join bulk actions.
- Motion: colours morph with `--duration-state`; loops scale by `var(--motion-ambient, 0)`.

## Sealed engine

Every SDK 2 widget runs sealed in QuickJS. `dev --png` renders unsealed; test sealed with `bun widget dev --dash <url>`.

- No `fetch`, WebSocket or cookies. `localStorage` is in memory and empty on reload. Keep what must last with `const [value, set] = useWidget().state(key, fallback, accept?)` (8 KB a value, 32 keys).
- The DOM is mirrored through an allowlist: no `<style>`, `<script>` or `el.click()`; images only `data:image/…`, `blob:` or `/ha-proxy/media`.
- Limits on CPU, memory, elements and timers stop a widget. Settings > Sealed widgets (Developer Mode) lists each refusal with its code. Page: https://glasshome.app/md/widgets/widget-sealed-engine.

## Translations

- `locales/en.json` maps keys to messages: lowercase words, `.` between groups, never `manifest.*`. Plurals: `{count, plural, one {# light} other {# lights}}`.
- The build loads `locales/en.json`, shared keys included; import nothing and pass no `messages`.
- `const { t, formatNumber, formatDate, translateState, locale } = useTranslation()` at the top of the component. Never parse formatted text or send it to a command; no `toLocaleString()` without `locale()`.
- `fr.json` and `de.json` sit beside `en.json`; `bun widget build` checks them. Page: https://glasshome.app/md/widgets/widget-translations.

## More

Docs as markdown: https://glasshome.app/llms.txt and `https://glasshome.app/md/widgets/<page>` (`widget-sheets`, `widget-styling`, `widget-sdk/config`, `widget-api-reference`). Examples: https://github.com/glasshome/widgets (`src/sensor`); this guide wins where they differ.
