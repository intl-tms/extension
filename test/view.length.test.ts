// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { characterCount, lengthLimit } from "../src/panel/length.js";
import { CONFIG, PANEL, opened } from "./support/view.js";

// Typed loosely on purpose: the published Core this Extension builds against
// may predate `maxLengthField`, and the panel reads it from served data anyway.
const SCHEMA = { valueField: { type: "text", maxLengthField: "charLimit" }, fields: [{ type: "readonly", name: "charLimit" }] };
const LIMITED = { ...CONFIG, schema: SCHEMA } as never;

const limited = (values: Record<string, Record<string, unknown>> = { en: { value: "Deploy now", charLimit: 24 }, da: { value: "Udrul nu" } }) => opened({ config: LIMITED }, values);

describe("length limit: reading it", () => {
  it("is the named Read-only Field's whole number", () => {
    expect(lengthLimit(SCHEMA as never, { value: "x", charLimit: 24 })).toBe(24);
  });

  it("accepts the number written as digits", () => {
    expect(lengthLimit(SCHEMA as never, { value: "x", charLimit: "24" })).toBe(24);
  });

  it.each([["24 characters"], [-1], [2.5], [null], [undefined], [{}]])("ignores %j, which is not a whole number", (limit) => {
    expect(lengthLimit(SCHEMA as never, { value: "x", charLimit: limit })).toBeUndefined();
  });

  it("is absent when the Schema names no limit", () => {
    expect(lengthLimit({ fields: [{ type: "readonly", name: "charLimit" }] }, { value: "x", charLimit: 24 })).toBeUndefined();
  });

  it("counts what a reader sees as one character once", () => {
    expect([characterCount("Hej"), characterCount("👍🏽"), characterCount("é")]).toEqual([3, 1, 1]);
  });
});

describe("length limit: the panel", () => {
  it("shows no count when the Schema names no limit", () => {
    const view = opened();
    expect(view.shown(view.within("en", "length"))).toBe(false);
  });

  it("counts the value against the row's limit", () => {
    const view = limited();
    expect([view.shown(view.within("en", "length")), view.within("en", "length")?.textContent]).toEqual([true, PANEL.lengthCount(10, 24)]);
  });

  it("shows no count on a row the website gave no limit", () => {
    const view = limited();
    expect(view.shown(view.within("da", "length"))).toBe(false);
  });

  it("updates as the Editor types, and says how far over", () => {
    const view = limited();
    view.type(view.control("en"), "Hello world! This is too long");
    expect([view.within("en", "length")?.textContent, view.within("en", "length")?.dataset.over]).toEqual([PANEL.lengthOver(29, 24), "true"]);
  });

  it("is not over at exactly the limit", () => {
    const view = limited();
    view.type(view.control("en"), "x".repeat(24));
    expect(view.within("en", "length")?.dataset.over).toBe("false");
  });

  it("never blocks Save", () => {
    const view = limited();
    view.type(view.control("en"), "x".repeat(40));
    expect(view.button("save").disabled).toBe(false);
  });

  it("saves an over-long value as typed", async () => {
    const view = limited();
    view.type(view.control("en"), "x".repeat(40));
    await view.press("save");
    expect(view.saves[0]?.writes.en?.value).toBe("x".repeat(40));
  });

  it("describes the value control", () => {
    const view = limited();
    const counter = view.within("en", "length");
    expect(view.control("en").getAttribute("aria-describedby")?.split(" ")).toContain(counter?.id);
  });
});
