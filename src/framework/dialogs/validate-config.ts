export interface IssueLine {
  path: readonly (string | number)[];
  message: string;
}

/** A path below a top-level field reads `items[1].label` ahead of its message. */
function below(path: readonly (string | number)[]): string {
  let out = "";
  for (const seg of path.slice(1)) {
    if (typeof seg === "number") out += `[${seg}]`;
    else out += out ? `.${seg}` : seg;
  }
  return out;
}

/** Issues keyed by their top-level field, which the form draws under that field, and the root issues that name none. */
export function groupIssues(issues: readonly IssueLine[]): {
  fields: Record<string, string>;
  root: string[];
} {
  const fields: Record<string, string> = {};
  const root: string[] = [];
  for (const issue of issues) {
    const key = issue.path[0];
    if (key === undefined) {
      root.push(issue.message);
      continue;
    }
    const inner = below(issue.path);
    const line = inner ? `${inner}: ${issue.message}` : issue.message;
    const name = String(key);
    fields[name] = fields[name] ? `${fields[name]} ${line}` : line;
  }
  return { fields, root };
}
