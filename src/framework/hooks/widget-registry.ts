import { type Accessor, createSignal, type Setter } from "solid-js";

/** What a widget's parts tell each other: the look and the name its sheet wears, and a press that ran. */
export interface WidgetRegistry {
  /** The shell's colour (`tone` on `<Widget>`). */
  tone: Accessor<string | undefined>;
  setTone: Setter<string | undefined>;
  /** The `Widget.Backdrop` picture, which the sheet wears. */
  backdrop: Accessor<string | undefined>;
  setBackdrop: Setter<string | undefined>;
  /** The Head's `active`: what a tappable shell reports as pressed. */
  active: Accessor<boolean | undefined>;
  setActive: Setter<boolean | undefined>;
  /** The head's icon. */
  icon: Accessor<string | undefined>;
  setIcon: Setter<string | undefined>;
  /** The head's name, when it is plain text. */
  name: Accessor<string | undefined>;
  setName: Setter<string | undefined>;
  /** What a widget the home never named wears: its area's name, else the one entity its first entity field holds. */
  fieldName: Accessor<string | undefined>;
  setFieldName: Setter<string | undefined>;
  /** A press command under this widget ran a moment ago: the head and glyph read as a check. */
  pressed: Accessor<boolean>;
  /** Adds a press command's `done`; returns its removal. */
  addPress: (done: () => boolean) => () => void;
  /** Adds a command made under this widget, read by the debug tab; returns its removal. */
  addCommand: (read: () => CommandReading) => () => void;
  commands: () => readonly CommandReading[];
}

export interface CommandReading {
  command: string;
  value: unknown;
  busy: boolean;
}

const registries = new WeakMap<object, WidgetRegistry>();

/** `<Widget>` hands its parts a copy of the host context; this points the copy back at the original. */
export const REGISTRY_KEY = Symbol("glasshome.widget.registry");

/** The host's own context behind the copy `<Widget>` hands its parts. */
export function hostContextOf(ctx: object): object {
  return (ctx as { [REGISTRY_KEY]?: object })[REGISTRY_KEY] ?? ctx;
}

/** The registry for a widget, keyed by its host context; created on first use. */
export function widgetRegistry(ctx: object | null | undefined): WidgetRegistry | undefined {
  if (!ctx) return undefined;
  const key = hostContextOf(ctx);
  let registry = registries.get(key);
  if (!registry) {
    const [tone, setTone] = createSignal<string | undefined>(undefined, { ownedWrite: true });
    const [backdrop, setBackdrop] = createSignal<string | undefined>(undefined, {
      ownedWrite: true,
    });
    const [active, setActive] = createSignal<boolean | undefined>(undefined, { ownedWrite: true });
    const [icon, setIcon] = createSignal<string | undefined>(undefined, { ownedWrite: true });
    const [name, setName] = createSignal<string | undefined>(undefined, { ownedWrite: true });
    const [fieldName, setFieldName] = createSignal<string | undefined>(undefined, {
      ownedWrite: true,
    });
    // A press command joins as its widget sets up, which is a write inside that owner.
    const [presses, setPresses] = createSignal<readonly (() => boolean)[]>([], {
      ownedWrite: true,
    });
    const commands = new Set<() => CommandReading>();
    registry = {
      tone,
      setTone,
      backdrop,
      setBackdrop,
      active,
      setActive,
      icon,
      setIcon,
      name,
      setName,
      fieldName,
      setFieldName,
      pressed: () => presses().some((done) => done()),
      addPress: (done) => {
        setPresses((all) => [...all, done]);
        return () => setPresses((all) => all.filter((d) => d !== done));
      },
      addCommand: (read) => {
        commands.add(read);
        return () => void commands.delete(read);
      },
      commands: () => [...commands].map((read) => read()),
    };
    registries.set(key, registry);
  }
  return registry;
}
