import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { parseSync } from "oxc-parser";

interface ApiMember {
  text: string;
  optional: boolean;
}

interface ApiDiff {
  kind: "removed" | "changed" | "required-added";
  key: string;
}

interface Baseline {
  takenAt: string;
  versions: Record<string, string>;
  members: Record<string, ApiMember>;
  accepted: { key: string; reason: string; at: string }[];
}

type Reader = (path: string) => string;
type Node = { type: string; start: number; end: number } & Record<string, unknown>;

interface Decl {
  file: string;
  node: Node;
  src: string;
}
interface Binding {
  source: string;
  imported: string;
}
interface ExportRef {
  local?: string;
  from?: string;
  name?: string;
  ns?: string;
}
interface Parsed {
  src: string;
  decls: Map<string, Decl[]>;
  imports: Map<string, Binding>;
  exports: Map<string, ExportRef>;
  stars: string[];
}

const OWNED = ["@glasshome/ui", "@glasshome/sync-layer", "@glasshome/widget-contract"];
const BASELINE_FILE = "api-baseline.json";
const DECLARATIONS = new Set([
  "TSInterfaceDeclaration",
  "ClassDeclaration",
  "TSEnumDeclaration",
  "TSTypeAliasDeclaration",
  "TSDeclareFunction",
  "FunctionDeclaration",
  "VariableDeclaration",
  "TSModuleDeclaration",
]);

const field = (node: Node | null | undefined, key: string) =>
  node?.[key] as Node | null | undefined;
const list = (node: Node, key: string) => (node[key] as Node[] | undefined) ?? [];
const collapse = (text: string) => text.replace(/\s+/g, " ").trim();
const text = (value: unknown) =>
  typeof value === "string" || typeof value === "number" ? String(value) : "";
const nameOf = (node: Node | null | undefined): string =>
  node ? text(node.name ?? node.value) : "";

function declaredNames(node: Node): string[] {
  if (node.type === "VariableDeclaration")
    return list(node, "declarations").map((d) => nameOf(field(d, "id")));
  return [nameOf(field(node, "id"))];
}

function addDecl(parsed: Parsed, file: string, name: string, node: Node): void {
  const decls = parsed.decls.get(name) ?? [];
  decls.push({ file, node, src: parsed.src });
  parsed.decls.set(name, decls);
}

type Collector = (parsed: Parsed, file: string, node: Node) => void;

function collectNamed(parsed: Parsed, file: string, node: Node): void {
  const declaration = field(node, "declaration");
  const source = field(node, "source");
  if (declaration) {
    for (const name of declaredNames(declaration)) {
      addDecl(parsed, file, name, declaration);
      parsed.exports.set(name, { local: name });
    }
    return;
  }
  for (const spec of list(node, "specifiers")) {
    const exported = nameOf(field(spec, "exported"));
    const local = nameOf(field(spec, "local"));
    parsed.exports.set(exported, source ? { from: text(source.value), name: local } : { local });
  }
}

function collectAll(parsed: Parsed, _file: string, node: Node): void {
  const source = field(node, "source");
  const exported = field(node, "exported");
  if (exported) parsed.exports.set(nameOf(exported), { ns: text(source?.value) });
  else parsed.stars.push(text(source?.value));
}

function collectDefault(parsed: Parsed, file: string, node: Node): void {
  const declaration = field(node, "declaration");
  const local =
    declaration?.type === "Identifier"
      ? nameOf(declaration)
      : nameOf(field(declaration ?? node, "id")) || "default";
  if (declaration && declaration.type !== "Identifier") addDecl(parsed, file, local, declaration);
  parsed.exports.set("default", { local });
}

const COLLECTORS = new Map<string, Collector>([
  ["ExportNamedDeclaration", collectNamed],
  ["ExportAllDeclaration", collectAll],
  ["ExportDefaultDeclaration", collectDefault],
]);

function collectExport(parsed: Parsed, file: string, node: Node): void {
  COLLECTORS.get(node.type)?.(parsed, file, node);
}

function parseFile(file: string, src: string): Parsed {
  const parsed: Parsed = {
    src,
    decls: new Map(),
    imports: new Map(),
    exports: new Map(),
    stars: [],
  };
  for (const node of parseSync(file, src).program.body as Node[]) {
    if (node.type === "ImportDeclaration") {
      for (const spec of list(node, "specifiers"))
        parsed.imports.set(nameOf(field(spec, "local")), {
          source: text(field(node, "source")?.value),
          imported: spec.type === "ImportSpecifier" ? nameOf(field(spec, "imported")) : "*",
        });
    } else if (node.type.startsWith("Export")) collectExport(parsed, file, node);
    else if (DECLARATIONS.has(node.type))
      for (const name of declaredNames(node)) addDecl(parsed, file, name, node);
  }
  return parsed;
}

class Program {
  private parsed = new Map<string, Parsed | null>();
  constructor(readonly read: Reader) {}

  file(path: string): Parsed | null {
    if (!this.parsed.has(path)) {
      const src = this.read(path);
      this.parsed.set(path, src === "" ? null : parseFile(path, src));
    }
    return this.parsed.get(path) ?? null;
  }

  resolve(from: string, specifier: string): string | null {
    const base = join(dirname(from), specifier.replace(/\.m?js$/, ""));
    const candidates = [
      `${base}.d.ts`,
      `${base}.d.mts`,
      join(base, "index.d.ts"),
      join(base, "index.d.mts"),
      base,
    ];
    return candidates.find((path) => this.read(path) !== "") ?? null;
  }

  local(path: string, name: string, seen: Set<string>): Decl[] {
    const file = this.file(path);
    if (!file) return [];
    const own = file.decls.get(name);
    if (own) return own;
    const binding = file.imports.get(name);
    if (!binding) return [];
    return this.fromModule(path, binding.source, binding.imported, seen);
  }

  fromModule(path: string, source: string, name: string, seen: Set<string>): Decl[] {
    if (!source.startsWith(".")) return [];
    const target = this.resolve(path, source);
    return target ? [...(this.exportsOf(target, seen).get(name) ?? [])] : [];
  }

  exportsOf(path: string, seen = new Set<string>()): Map<string, Decl[]> {
    const out = new Map<string, Decl[]>();
    const file = this.file(path);
    if (!file || seen.has(path)) return out;
    seen.add(path);
    for (const star of file.stars) this.addStar(out, path, star, seen);
    for (const [name, ref] of file.exports) {
      const decls = this.refDecls(path, name, ref, seen);
      out.set(name, decls.length > 0 ? decls : [this.opaque(path, file, name, ref)]);
    }
    seen.delete(path);
    return out;
  }

  private addStar(out: Map<string, Decl[]>, path: string, star: string, seen: Set<string>): void {
    const target = star.startsWith(".") ? this.resolve(path, star) : null;
    if (!target) return;
    for (const [name, decls] of this.exportsOf(target, seen))
      if (name !== "default") out.set(name, decls);
  }

  private refDecls(path: string, name: string, ref: ExportRef, seen: Set<string>): Decl[] {
    if (ref.local !== undefined) return this.local(path, ref.local, seen);
    if (ref.from !== undefined) return this.fromModule(path, ref.from, ref.name ?? name, seen);
    return [];
  }

  private opaque(file: string, parsed: Parsed, name: string, ref: ExportRef): Decl {
    const binding = ref.local === undefined ? undefined : parsed.imports.get(ref.local);
    const source = ref.from ?? ref.ns ?? binding?.source ?? "";
    const imported = ref.ns ? "*" : (ref.name ?? binding?.imported ?? ref.local ?? name);
    const text = `${imported} from ${JSON.stringify(source)}`;
    return {
      file,
      src: text,
      node: { type: "Opaque", start: 0, end: text.length, source, imported },
    };
  }
}

const slice = (decl: Decl, from: number, to: number) => collapse(decl.src.slice(from, to));
const memberText = (decl: Decl, node: Node) =>
  slice(decl, node.start, node.end).replace(/[;,]$/, "");

function memberKey(decl: Decl, node: Node): string | null {
  if (node.accessibility === "private") return null;
  if (node.type === "TSCallSignatureDeclaration") return "(call)";
  if (node.type === "TSConstructSignatureDeclaration") return "(new)";
  if (node.type === "TSIndexSignature") return "[index]";
  const key = field(node, "key") ?? field(node, "id");
  if (!key || key.type === "PrivateIdentifier") return null;
  const name =
    key.type === "Identifier" && !node.computed
      ? nameOf(key)
      : key.type === "Literal"
        ? nameOf(key)
        : `[${slice(decl, key.start, key.end)}]`;
  return node.static ? `static ${name}` : name;
}

function memberNodes(node: Node): Node[] {
  if (node.type === "TSInterfaceDeclaration") return list(field(node, "body") ?? node, "body");
  if (node.type === "ClassDeclaration") return list(field(node, "body") ?? node, "body");
  if (node.type === "TSEnumDeclaration") return list(field(node, "body") ?? node, "members");
  const alias = field(node, "typeAnnotation");
  return node.type === "TSTypeAliasDeclaration" && alias?.type === "TSTypeLiteral"
    ? list(alias, "members")
    : [];
}

const KEYWORDS: Record<string, string> = {
  TSInterfaceDeclaration: "interface",
  ClassDeclaration: "class",
  TSEnumDeclaration: "enum",
  TSTypeAliasDeclaration: "type",
};

function headerOf(decl: Decl): string {
  const { node } = decl;
  const alias = field(node, "typeAnnotation");
  const literal = node.type === "TSTypeAliasDeclaration" && alias?.type === "TSTypeLiteral";
  const keyword = KEYWORDS[node.type];
  if (keyword && (node.type !== "TSTypeAliasDeclaration" || literal)) {
    const bodyStart = literal ? alias.start : (field(node, "body")?.start ?? node.end);
    const name = field(node, "id");
    const abstract = node.abstract === true ? "abstract " : "";
    return `${abstract}${keyword} ${slice(decl, name?.start ?? node.start, bodyStart)}`;
  }
  return withoutLiterals(decl)
    .replace(/^(export\s+)?(declare\s+)?/, "")
    .replace(/;$/, "");
}

const FUNCTIONS = new Set(["TSDeclareFunction", "FunctionDeclaration"]);

// A function's inline props literal is its own members (`<export>.(props).<name>`), so the header names it `{…}`.
function inlineLiterals(node: Node): { param: string; literal: Node }[] {
  if (!FUNCTIONS.has(node.type)) return [];
  return list(node, "params").flatMap((param, index) => {
    const literal = field(field(param, "typeAnnotation"), "typeAnnotation");
    return literal?.type === "TSTypeLiteral"
      ? [{ param: nameOf(param) || `arg${index}`, literal }]
      : [];
  });
}

function withoutLiterals(decl: Decl): string {
  let from = decl.node.start;
  let out = "";
  for (const { literal } of inlineLiterals(decl.node)) {
    out += `${decl.src.slice(from, literal.start)}{…}`;
    from = literal.end;
  }
  return collapse(out + decl.src.slice(from, decl.node.end));
}

function putMember(out: Map<string, ApiMember>, key: string, member: ApiMember): void {
  const seen = out.get(key);
  out.set(
    key,
    seen
      ? { text: `${seen.text} ; ${member.text}`, optional: seen.optional && member.optional }
      : member,
  );
}

function putMembers(out: Map<string, ApiMember>, base: string, decl: Decl, members: Node[]): void {
  for (const member of members) {
    const key = memberKey(decl, member);
    if (key)
      putMember(out, `${base}.${key}`, {
        text: memberText(decl, member),
        optional: member.optional === true,
      });
  }
}

const SIGNATURES = new Set(["TSCallSignatureDeclaration", "TSConstructSignatureDeclaration"]);

// A const's type that its file declares without exporting has no key of its own, so its members go under the const.
function constTypeDecls(program: Program, decl: Decl, declarator: Node): Decl[] {
  const type = field(field(field(declarator, "id"), "typeAnnotation"), "typeAnnotation");
  if (type?.type === "TSTypeLiteral") return [{ ...decl, node: type }];
  const name = type?.type === "TSTypeReference" ? headName(field(type, "typeName")) : "";
  const file = name ? program.file(decl.file) : null;
  if (!file || file.exports.has(name)) return [];
  return (file.decls.get(name) ?? []).filter((d) => memberNodes(d.node).length > 0);
}

function addConst(program: Program, out: Map<string, ApiMember>, base: string, decl: Decl): void {
  for (const declarator of list(decl.node, "declarations")) {
    const own = nameOf(field(declarator, "id"));
    if (!base.endsWith(`#${own}`) && !base.endsWith(`:${own}`)) continue;
    putMember(out, base, {
      text: `${text(decl.node.kind)} ${slice(decl, declarator.start, declarator.end)}`,
      optional: false,
    });
    for (const typeDecl of constTypeDecls(program, decl, declarator)) {
      const members =
        typeDecl.node.type === "TSTypeLiteral"
          ? list(typeDecl.node, "members")
          : memberNodes(typeDecl.node);
      for (const sig of members.filter((m) => SIGNATURES.has(m.type)))
        putMember(out, base, { text: memberText(typeDecl, sig), optional: false });
      putMembers(
        out,
        base,
        typeDecl,
        members.filter((m) => !SIGNATURES.has(m.type)),
      );
    }
  }
}

function addDeclaration(
  program: Program,
  out: Map<string, ApiMember>,
  base: string,
  decl: Decl,
): void {
  if (decl.node.type === "VariableDeclaration") {
    addConst(program, out, base, decl);
    return;
  }
  putMember(out, base, { text: headerOf(decl), optional: false });
  putMembers(out, base, decl, memberNodes(decl.node));
  for (const { param, literal } of inlineLiterals(decl.node))
    putMembers(out, `${base}.(${param})`, decl, list(literal, "members"));
}

interface TypeRef {
  head: string;
  tail?: string;
}

function typeRefOf(name: Node | null | undefined): TypeRef | null {
  if (!name) return null;
  if (name.type === "Identifier") return { head: nameOf(name) };
  const left = field(name, "left");
  return name.type === "TSQualifiedName" && left?.type === "Identifier"
    ? { head: nameOf(left), tail: nameOf(field(name, "right")) }
    : null;
}

const TYPE_REFS = new Map<string, (node: Node) => TypeRef | null>([
  ["TSTypeReference", (n) => typeRefOf(field(n, "typeName"))],
  ["TSTypeQuery", (n) => typeRefOf(field(n, "exprName"))],
  ["TSInterfaceHeritage", (n) => typeRefOf(field(n, "expression"))],
  ["TSClassImplements", (n) => typeRefOf(field(n, "expression"))],
  ["ClassDeclaration", (n) => typeRefOf(field(n, "superClass"))],
]);

function typeRefs(node: unknown, found: TypeRef[] = []): TypeRef[] {
  if (Array.isArray(node)) {
    for (const item of node) typeRefs(item, found);
    return found;
  }
  if (!node || typeof node !== "object") return found;
  const n = node as Node;
  const ref = TYPE_REFS.get(n.type)?.(n);
  if (ref) found.push(ref);
  for (const value of Object.values(n))
    if (value && typeof value === "object") typeRefs(value, found);
  return found;
}

function resolveRef(program: Program, decl: Decl, ref: TypeRef): Decl[] {
  const file = program.file(decl.file);
  if (!file) return [];
  const binding = ref.tail === undefined ? undefined : file.imports.get(ref.head);
  if (binding?.imported === "*") {
    return program.fromModule(decl.file, binding.source, ref.tail ?? "", new Set());
  }
  return ref.tail === undefined ? program.local(decl.file, ref.head, new Set()) : [];
}

// Types an export's signature names, exported or not, are part of its shape: each is recorded under `<export>:<Name>`.
function constSeeds(program: Program, roots: Decl[]): Decl[] {
  return roots.flatMap((root) =>
    root.node.type === "VariableDeclaration"
      ? list(root.node, "declarations").flatMap((d) => constTypeDecls(program, root, d))
      : [],
  );
}

function namedShapes(program: Program, decl: Decl): Array<[string, Decl]> {
  return typeRefs(decl.node).flatMap((ref) =>
    resolveRef(program, decl, ref)
      .filter((target) => DECLARATIONS.has(target.node.type))
      .map((target): [string, Decl] => [ref.tail ?? ref.head, target]),
  );
}

function addShapes(program: Program, out: Map<string, ApiMember>, base: string, roots: Decl[]) {
  const queue = [...roots, ...constSeeds(program, roots)];
  const seen = new Set<Node>(queue.map((d) => d.node));
  for (let decl = queue.shift(); decl; decl = queue.shift()) {
    for (const [name, target] of namedShapes(program, decl)) {
      if (seen.has(target.node)) continue;
      seen.add(target.node);
      addDeclaration(program, out, `${base}:${name}`, target);
      queue.push(target);
    }
  }
}

function addExport(
  program: Program,
  out: Map<string, ApiMember>,
  base: string,
  decls: Decl[],
): void {
  for (const decl of decls) addDeclaration(program, out, base, decl);
  addShapes(program, out, base, decls);
}

export function apiMembers(
  entries: Record<string, string>,
  readDts: Reader,
): Map<string, ApiMember> {
  const program = new Program(readDts);
  const out = new Map<string, ApiMember>();
  for (const [specifier, path] of Object.entries(entries))
    for (const [name, decls] of program.exportsOf(path))
      addExport(program, out, `${specifier}#${name}`, decls);
  return out;
}

const headName = (expr: Node | null | undefined): string =>
  expr?.type === "Identifier"
    ? nameOf(expr)
    : expr
      ? headName(field(expr, "left") ?? field(expr, "object"))
      : "";

const REFERENCES = new Map<string, (node: Node) => string>([
  ["TSTypeReference", (n) => headName(field(n, "typeName"))],
  ["TSTypeQuery", (n) => headName(field(n, "exprName"))],
  ["TSInterfaceHeritage", (n) => headName(field(n, "expression"))],
  ["TSClassImplements", (n) => headName(field(n, "expression"))],
  ["ClassDeclaration", (n) => headName(field(n, "superClass"))],
  ["Opaque", (n) => `import:${text(n.source)}:${text(n.imported)}`],
  [
    "TSImportType",
    (n) => `import:${text(field(n, "source")?.value)}:${nameOf(field(n, "qualifier"))}`,
  ],
]);

function referencedNames(node: unknown, found = new Set<string>()): Set<string> {
  if (Array.isArray(node)) {
    for (const item of node) referencedNames(item, found);
    return found;
  }
  if (!node || typeof node !== "object") return found;
  const n = node as Node;
  const ref = REFERENCES.get(n.type)?.(n);
  if (ref !== undefined) found.add(ref);
  for (const value of Object.values(n))
    if (value && typeof value === "object") referencedNames(value, found);
  return found;
}

function packageOf(specifier: string): { name: string; sub: string } {
  const parts = specifier.split("/");
  const count = specifier.startsWith("@") ? 2 : 1;
  const sub = parts.slice(count).join("/");
  return { name: parts.slice(0, count).join("/"), sub: sub ? `./${sub}` : "." };
}

function typesPath(read: Reader, specifier: string): string | null {
  const { name, sub } = packageOf(specifier);
  const text = read(join("node_modules", name, "package.json"));
  if (text === "") return null;
  const entry = (JSON.parse(text) as { exports?: Record<string, unknown> }).exports?.[sub];
  const types =
    typeof entry === "object" && entry !== null ? (entry as { types?: string }).types : undefined;
  return types ? join("node_modules", name, types) : null;
}

const isOwned = (specifier: string) =>
  OWNED.some((owned) => specifier === owned || specifier.startsWith(`${owned}/`));

export function reach(from: Record<string, string>, readDts: Reader): Map<string, ApiMember> {
  const program = new Program(readDts);
  const out = apiMembers(from, readDts);
  const done = new Set<string>();
  const queue: { specifier: string; entry: string; name: string }[] = [];
  const request = (specifier: string, name: string) => {
    const entry = Object.hasOwn(from, specifier) ? from[specifier] : typesPath(readDts, specifier);
    if (entry && isOwned(specifier) && !done.has(`${specifier}#${name}`))
      queue.push({ specifier, entry, name });
  };
  const follow = (specifier: string, exported: Map<string, Decl[]>, decl: Decl, ref: string) => {
    if (ref.startsWith("import:")) {
      const [, source, qualifier] = ref.split(":");
      if (source && qualifier) request(source, qualifier);
      return;
    }
    const binding = program.file(decl.file)?.imports.get(ref);
    if (binding && isOwned(binding.source)) request(binding.source, binding.imported);
    else if (exported.has(ref) && !Object.hasOwn(from, specifier)) request(specifier, ref);
  };
  const scan = (specifier: string, entry: string, decls: Decl[]) => {
    const exported = program.exportsOf(entry);
    for (const decl of decls)
      for (const ref of referencedNames(decl.node)) follow(specifier, exported, decl, ref);
  };
  for (const [specifier, entry] of Object.entries(from))
    for (const [, decls] of program.exportsOf(entry)) scan(specifier, entry, decls);
  for (let job = queue.shift(); job; job = queue.shift()) {
    const key = `${job.specifier}#${job.name}`;
    if (done.has(key)) continue;
    done.add(key);
    const decls = program.exportsOf(job.entry).get(job.name);
    if (!decls) continue;
    addExport(program, out, key, decls);
    scan(job.specifier, job.entry, decls);
  }
  return out;
}

const specifierOf = (key: string) => key.slice(0, key.indexOf("#"));
const isMemberKey = (key: string) => key.slice(key.indexOf("#")).includes(".");
const exportKeyOf = (key: string) => key.slice(0, key.indexOf(".", key.indexOf("#")));

export function apiDiff(
  baseline: Record<string, ApiMember>,
  live: Map<string, ApiMember>,
  owner: string,
): ApiDiff[] {
  const owns = (key: string) =>
    specifierOf(key) === owner || specifierOf(key).startsWith(`${owner}/`);
  const diffs: ApiDiff[] = [];
  for (const [key, was] of Object.entries(baseline)) {
    if (!owns(key)) continue;
    const now = live.get(key);
    if (!now) diffs.push({ kind: "removed", key });
    else if (now.text !== was.text) diffs.push({ kind: "changed", key });
  }
  for (const [key, now] of live) {
    if (!owns(key) || key in baseline || now.optional || !isMemberKey(key)) continue;
    if (exportKeyOf(key) in baseline) diffs.push({ kind: "required-added", key });
  }
  return diffs.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
}

function readFrom(root: string): Reader {
  const readIf = (path: string) => (existsSync(path) ? readFileSync(path, "utf-8") : "");
  return (path) => {
    if (!path.startsWith("node_modules/")) return readIf(join(root, path));
    for (let dir = root; ; dir = dirname(dir)) {
      const text = readIf(join(dir, path));
      if (text !== "" || dirname(dir) === dir) return text;
    }
  };
}

function ownEntries(pkg: {
  name: string;
  exports?: Record<string, unknown>;
}): Record<string, string> {
  const entries: Record<string, string> = {};
  for (const [sub, target] of Object.entries(pkg.exports ?? {})) {
    const types =
      typeof target === "object" && target !== null
        ? (target as { types?: string }).types
        : undefined;
    if (!types || sub === "./host" || sub.startsWith("./host/")) continue;
    entries[sub === "." ? pkg.name : `${pkg.name}${sub.slice(1)}`] = types.replace(/^\.\//, "");
  }
  return entries;
}

function sorted<T>(record: Record<string, T>): Record<string, T> {
  return Object.fromEntries(
    Object.entries(record).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
  );
}

function readBaseline(file: string): Baseline | null {
  return existsSync(file) ? (JSON.parse(readFileSync(file, "utf-8")) as Baseline) : null;
}

function acceptDiffs(
  file: string,
  taken: Baseline,
  live: Map<string, ApiMember>,
  diffs: ApiDiff[],
  reason: string | undefined,
): number {
  if (!reason) throw new Error("--accept needs a reason");
  for (const { key } of diffs) {
    const now = live.get(key);
    if (now) taken.members[key] = now;
    else delete taken.members[key];
    taken.accepted.push({ key, reason, at: new Date().toISOString() });
  }
  writeFileSync(file, `${JSON.stringify({ ...taken, members: sorted(taken.members) }, null, 2)}\n`);
  console.log(`accepted ${diffs.length} change${diffs.length === 1 ? "" : "s"}`);
  return 0;
}

function reportDiffs(diffs: ApiDiff[]): number {
  for (const diff of diffs) console.error(`${diff.kind}: ${diff.key}`);
  console.error(
    "a public type changed beyond an addition; bun scripts/api-baseline.ts --accept <reason> records it (see the api-baseline gate)",
  );
  return 1;
}

function writeBaseline(
  file: string,
  taken: Baseline,
  live: Map<string, ApiMember>,
  pkg: { name: string; version: string },
  isSdk: boolean,
  cut: Record<string, string>,
): void {
  if (!isSdk) throw new Error("write runs in widget-sdk, which reaches every public type");
  for (const [key, member] of live) if (!(key in taken.members)) taken.members[key] = member;
  const versions =
    Object.keys(cut).length > 0 ? cut : { ...taken.versions, [pkg.name]: pkg.version };
  writeFileSync(
    file,
    `${JSON.stringify({ ...taken, takenAt: new Date().toISOString(), versions, members: sorted(taken.members) }, null, 2)}\n`,
  );
  console.log(`api-baseline.json holds ${Object.keys(taken.members).length} members`);
}

// The baseline is taken before release-please moves package.json, so `write` names the versions it freezes: @scope/name@x.y.z.
function cutVersions(argv: string[]): Record<string, string> {
  const named = argv.map((arg) => /^(@[^@/]+\/[^@]+)@(\d+\.\d+\.\d+)$/.exec(arg));
  return Object.fromEntries(named.flatMap((m) => (m ? [[m[1], m[2]]] : [])));
}

function main(argv: string[], root: string): number {
  const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf-8")) as {
    name: string;
    version: string;
    exports?: Record<string, unknown>;
  };
  const read = readFrom(root);
  const file = join(root, BASELINE_FILE);
  const accept = argv.indexOf("--accept");
  const command = argv.includes("write") ? "write" : "check";
  const baseline = readBaseline(file);
  const entries = ownEntries(pkg);
  const isSdk = pkg.name === "@glasshome/widget-sdk";
  const wide = isSdk && (command === "write" || accept >= 0);
  const live = wide ? reach(entries, read) : apiMembers(entries, read);
  if (!baseline && command !== "write") {
    console.log("no api-baseline.json yet");
    return 0;
  }
  const taken: Baseline = baseline ?? { takenAt: "", versions: {}, members: {}, accepted: [] };
  const diffs = apiDiff(taken.members, live, wide ? "@glasshome" : pkg.name);
  if (accept >= 0) return acceptDiffs(file, taken, live, diffs, argv[accept + 1]);
  if (diffs.length > 0) return reportDiffs(diffs);
  if (command === "write") writeBaseline(file, taken, live, pkg, isSdk, cutVersions(argv));
  return 0;
}

if (import.meta.main) process.exit(main(process.argv.slice(2), process.cwd()));
