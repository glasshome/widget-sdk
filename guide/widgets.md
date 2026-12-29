# GlassHome widgets

Matches the installed `@glasshome/widget-sdk` 2 on Solid 2; wins over memory and older docs. From SDK 1: run `bunx @glasshome/widget-cli@1 upgrade`, then read [widget-sdk-2-0](https://glasshome.app/md/widgets/widget-sdk-2-0).

## Loop

1. `bun widget add --name <name>` writes `src/<name>/index.tsx`, a working light widget.
2. Preview renders manifest `examples` with demo ids from `node_modules/@glasshome/widget-contract/dist/demo-home.mjs`.
3. `bun widget build`: typecheck, bundle, check. Fix every error.
4. `bun widget dev --png --name <name> --sizes grid`: every example at common sizes, light and dark, unsealed, into `preview/sweep/`. First run: `bun add -d playwright && bunx playwright install chromium`. Flags: `bun widget --help`.
5. Repeat 3 and 4 until 1×1, 2×2 and big read right.
6. Live and sealed: `bun widget dev --dash <dashboard-url>`. Ship: `bun widget publish --name <name> --bump patch|minor|major`.

## Imports and settings

- Only `@glasshome/widget-sdk`, `solid-js` and `@solidjs/web`; any other host module fails the build. Home Assistant goes through `@glasshome/widget-sdk/hass`: `useHass().raw(e)`, `.mediaUrl(path)`, `.callService`.
- Never `@glasshome/sync-layer` or `@glasshome/ui`, which stays installed for the build's CSS.
- Home data only through `useEntity`, `useEntities`, `useEntityCommand`, `useHistory`, `useForecast`, `useCalendarEvents` and `useHome`; words through `useTranslation`; the slot through `useWidget`. The build derives `capabilities`; write one only for a runtime-picked kind or a `callService`. A view has `e.kind`, `e.on`, `e.reach`; `e.state !== null` means a reading.
- `manifest` in `defineWidget` is the only manifest. The build adds schema, defaults, `configVersion` and the `sdkVersion` floor.
- `settings` is a shape of `field.*`. Pass `field.entity(kind)` whole: `useEntity(() => props.config.lamp)`. `check` reports rules across fields. `migrate` holds one step per config version, keyed by the version it makes.
- Every `field.*` takes `when` (`eq`, `oneOf`, `range`, `not`, `all`, `any`); a hidden setting keeps its value. `advanced: true` folds it under More settings. Text and number take `placeholder`.

## Widget

Parts go straight inside `Widget` and size themselves. Gestures are props: `<Widget sheet tap hold slide>`; on another element, `ref={useWidgetGestures(() => ({ tap, hold, slide }))}`. A `slide`, here and on `Sheet.Row`, is a command or `{ value, onChange, range }`. It runs along the widget's longer side.

| Need | Part |
|---|---|
| Colour | `tone` on `Widget`: `accent info success warning danger neutral` or any CSS colour |
| Icon, name, chips | `Widget.Head` |
| Big value, unit, art | `Widget.Hero` |
| Controls | `Widget.Controls`: `Widget.Control`, `Widget.Choice`, `Widget.Action` |
| Reading in a range | `Widget.Meter` |
| Text, date or time | `Widget.Input` |
| One at a time | `Widget.Slides` (`autoplay`, `dots`) |
| Small fact | `Widget.Chip` |
| Photo behind | `Widget.Backdrop` |
| Camera | `Widget.Camera` (`entity`) |
| Own full-bleed layer | `Widget.Layer` |
| Continuous value | `Widget.SliderFill` |

Sizes run 1×1 to 8×8. Under 130px tall or 140px wide `eyebrow` and `sub` hide, so `tone` and the icon carry state. Tokens, never px: `--widget-text-value`, `--widget-text-name`, `--widget-control-h`, `--widget-grid-gap`. Lay out by container query (`@[150px]:…`), never by measuring; choose what renders by `widget.size()`.

## Sheet

`<Widget sheet={() => <MySheet />}>`: a hold opens it, as wide as `sheetSize` (`"sm"`, `"md"`, `"full"`), or the settings without `sheet`. The sheet holds only what the widget lacks, built from `Sheet.Section`, `Sheet.Row`, `Sheet.Facts`, `Sheet.Control`, `Widget.Choice` and `Widget.Action`. It scrolls itself: no `overflow` or `max-height`.

`useWidget().openSheet(page?)` opens a page (`title`, `line`, `size`, `actions`, `view`); on an open sheet it stacks with Back.

## Primitives

`Icon`, never `iconify-icon`. Other controls are `Widget` or `Sheet` parts: no hand-rolled sliders, dialogs or loading states. `const widget = useWidget()` gives `name`, `size`, `member`, `asset(name)`. `imageSrc(value)` turns a `field.image` value into a URL inside the widget's tree.

## Rules

- Theme vars only (`--foreground`, `--muted-foreground`, `--card`, `--primary`, `--border`, `--success`, `--warning`, `--destructive`, `--radius`), never declared; no own colour tokens. They and `dark:` follow the home; `widget.colorScheme()` for logic.
- A drawn part takes the home's material from `--material-*` (`--material-face`, `--material-well`, `--material-control-track|fill|knob`) and colour from `--surface-tone`; never `--glass-*` or `--_*`.
- Own CSS is layout and bespoke art; Tailwind classes literal.
- No dot status lamps, thin vertical bars, coloured left borders or all-caps. Separator ` · `. One icon per item; no arrows or sparkle icons on action labels.
- State is in words; colour reinforces it.
- Lead with the answer and one small line. Never show a value twice.
- Keys on a picture are `<Widget.Action plain>`: icon alone, no glass.
- Continuous values keep the full-widget slider, buttons beside it. `scrollWheelStep` `0` where a stray scroll could harm.
- Locks never unlock in one tap; doors and gates never join bulk actions.
- Motion: colours morph with `--duration-state`; loops scale by `var(--motion-ambient, 0)`.

## Sealed engine

SDK 2 widgets run sealed in QuickJS.

- No `fetch`, WebSocket or cookies. `localStorage` is in memory, empty on reload. Lasting values: `const [value, set] = useWidget().state(key, fallback, accept?)` (8 KB a value, 32 keys).
- An allowlist mirrors the DOM: no `<style>`, `<script>` or `el.click()`; images only `data:image/…`, `blob:` or `/ha-proxy/media`.
- CPU, memory, element and timer limits stop a widget. Settings > About > Sealed widgets inspector (Developer mode) lists each refusal's code. Page: `widget-sealed-engine`.

## Translations

- The build loads `locales/en.json` (pass no `messages`). Keys: lowercase words, `.` between groups, never `manifest.*`. Plurals: `{count, plural, one {# light} other {# lights}}`.
- `const { t, formatNumber, formatDate, translateState, locale } = useTranslation()` first in the component. Never parse formatted text or send it to a command; no `toLocaleString()` without `locale()`.
- `bun widget build` checks `fr.json` and `de.json` beside `en.json`. Page: `widget-translations`.

## More

Docs: [llms.txt](https://glasshome.app/llms.txt) and `https://glasshome.app/md/widgets/<page>`. Examples: [`src/sensor`](https://github.com/glasshome/widgets).
