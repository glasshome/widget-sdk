import { describe, expect, test } from "bun:test";
import { issueLines } from "./validate-config";

describe("issueLines", () => {
  test("formats a field issue as path: message", () => {
    expect(issueLines([{ path: ["title"], message: "Title is required" }])).toEqual([
      "title: Title is required",
    ]);
  });

  test("indexes into list items as nodes[n].field", () => {
    expect(issueLines([{ path: ["nodes", 1, "label"], message: "Required" }])).toEqual([
      "nodes[1].label: Required",
    ]);
  });

  test("a root issue carries no path prefix", () => {
    expect(issueLines([{ path: [], message: "root problem" }])).toEqual(["root problem"]);
  });
});
