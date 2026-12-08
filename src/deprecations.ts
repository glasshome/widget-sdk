/**
 * Deprecation registry: one entry per pattern with no runtime symbol, read by the
 * widget-cli source lint, the SDK build guard and the generated docs table.
 */

export interface DeprecationEntry {
  /** Stable identifier. Used for lint matching. */
  id: string;
  /** Version the symbol/pattern was deprecated in. */
  since: string;
  /** Version that drops it. */
  removeIn: `${number}.${number}.${number}` | "SDK 1 end"; // major-none: field declaration
  /** Human-readable replacement. */
  replacement: string;
  /** Public docs URL for the migration. */
  docsUrl: string;
  /** Regex source matched against widget files by the CLI lint. */
  sourcePattern?: string;
}

export const deprecations: readonly DeprecationEntry[] = [
  {
    // No wrappable runtime symbol: the host serves @glasshome/ui/solid through its
    // import map with no compat gate, so direct imports drift ungated across the Hub
    // auto-update boundary. The SDK re-exports the same primitives behind sdkVersion.
    id: "direct-ui-import",
    since: "1.9.0",
    // major: L-C-001
    removeIn: "SDK 1 end",
    replacement:
      'the same export from "@glasshome/widget-sdk" (keep @glasshome/ui installed: its styles stay in the build)',
    docsUrl: "https://glasshome.app/md/widgets/widget-sdk-2-0#sdk-ui-import",
    sourcePattern: "from\\s+[\"']@glasshome/ui(/[^\"']*)?[\"']",
  },
  {
    // No wrappable runtime symbol: the <iconify-icon> element lives in the host
    // import map and only renders because dash points its API at /iconify/. 2.0
    // drops the import-map entry, that provider, and the element's CSP policy.
    id: "iconify-icon",
    since: "1.15.0",
    // major: L-C-002
    removeIn: "SDK 1 end",
    replacement: '<Icon icon="prefix:name" /> from "@glasshome/widget-sdk"',
    docsUrl: "https://glasshome.app/md/widgets/widget-sdk-2-0#sdk-iconify",
    sourcePattern: "(?:from|import)\\s+[\"']@?iconify-icon(/solid)?[\"']",
  },
];

/** Format a registry entry into the one-line notice shared by every channel. */
export function formatDeprecation(d: DeprecationEntry): string {
  const removal =
    // major-none: formats the field, no removal of its own
    d.removeIn === "SDK 1 end" ? "removed when SDK 1 ends" : `removed in ${d.removeIn}`;
  return `[@glasshome/widget-sdk] ${d.id} is deprecated since ${d.since}, ${removal}. Use ${d.replacement}. See ${d.docsUrl}`;
}
