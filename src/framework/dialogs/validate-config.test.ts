import { describe, expect, test } from "bun:test";
import { groupIssues } from "./validate-config";

describe("groupIssues", () => {
  test("keys a field issue by its field, message alone", () => {
    expect(groupIssues([{ path: ["title"], message: "Title is required" }])).toEqual({
      fields: { title: "Title is required" },
      root: [],
    });
  });

  test("an issue below a list item names the item path ahead of its message", () => {
    expect(groupIssues([{ path: ["nodes", 1, "label"], message: "Required" }]).fields).toEqual({
      nodes: "[1].label: Required",
    });
  });

  test("two issues on one field share its line", () => {
    expect(
      groupIssues([
        { path: ["a"], message: "One." },
        { path: ["a"], message: "Two." },
      ]).fields,
    ).toEqual({ a: "One. Two." });
  });

  test("a root issue names no field", () => {
    expect(groupIssues([{ path: [], message: "root problem" }])).toEqual({
      fields: {},
      root: ["root problem"],
    });
  });
});
