/** `nodes[3].label` for a field path, empty for a root issue. */
function formatIssuePath(path: readonly (string | number)[]): string {
  let out = "";
  for (const seg of path) {
    if (typeof seg === "number") out += `[${seg}]`;
    else out += out ? `.${seg}` : seg;
  }
  return out;
}

/** One line per issue for the settings form: `path: message`, or the bare message for a root issue. */
export function issueLines(
  issues: readonly { path: readonly (string | number)[]; message: string }[],
): string[] {
  return issues.map((issue) => {
    const path = formatIssuePath(issue.path);
    return path ? `${path}: ${issue.message}` : issue.message;
  });
}
