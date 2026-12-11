import { describe, expect, it } from "vitest";
import { STORAGE, configUrlFor, migrateSettings, readSettings } from "../src/shared/storage.js";

const settings = (sites: unknown, configUrl: unknown) => readSettings({ [STORAGE.sites]: sites, [STORAGE.configUrl]: configUrl });

describe("stored settings are untrusted", () => {
  it("keeps entries that are Sites", () => {
    expect(settings(["https://a.example", "http://localhost:3000"], "").sites).toEqual(["https://a.example", "http://localhost:3000"]);
  });

  it("skips entries that are not Sites", () => {
    expect(settings(["not a site", 7, "https://a.example/", "javascript:alert(1)", "https://b.example"], "").sites).toEqual(["https://b.example"]);
  });

  it("treats a value that is not a list as no Sites", () => {
    expect(settings({ 0: "https://a.example" }, "").sites).toEqual([]);
  });

  it("lists a repeated Site once", () => {
    expect(settings(["https://a.example", "https://a.example"], "").sites).toEqual(["https://a.example"]);
  });

  it("trims the configuration address", () => {
    expect(settings([], "  https://x/config ").configUrl).toBe("https://x/config");
  });

  it("treats an address that is not a string as absent", () => {
    expect(settings([], { url: "https://x" }).configUrl).toBe("");
  });

  it("treats a missing store as empty settings", () => {
    expect(readSettings(undefined)).toEqual({ sites: [], configUrls: {}, configUrl: "" });
  });
});

describe("each Site has its own configuration address", () => {
  const A = "https://a.example";
  const B = "https://b.example";

  it("is read per Site, trimmed", () => {
    const read = readSettings({ [STORAGE.sites]: [A, B], [STORAGE.configUrls]: { [A]: " https://a.example/config ", [B]: "https://b.example/config" } });
    expect(configUrlFor(read, A)).toBe("https://a.example/config");
    expect(configUrlFor(read, B)).toBe("https://b.example/config");
  });

  it("keeps only entries whose name is a Site and whose address is a string", () => {
    const read = readSettings({ [STORAGE.configUrls]: { [A]: "https://a.example/config", "https://b.example/": "x", __proto__: "y", [B]: 3 } });
    expect(read.configUrls).toEqual({ [A]: "https://a.example/config" });
  });

  it("treats a value that is not an object as no addresses", () => {
    expect(readSettings({ [STORAGE.configUrls]: ["https://a.example/config"] }).configUrls).toEqual({});
  });

  it("never gives one Site's address to another", () => {
    const read = readSettings({ [STORAGE.sites]: [A, B], [STORAGE.configUrls]: { [B]: "https://b.example/config" } });
    expect(configUrlFor(read, A)).toBe("");
  });

  it("falls back to the single address of an earlier version only for a Site that was listed", () => {
    const read = readSettings({ [STORAGE.sites]: [A], [STORAGE.configUrl]: "https://a.example/config" });
    expect(configUrlFor(read, A)).toBe("https://a.example/config");
    expect(configUrlFor(read, B)).toBe("");
  });

  it("an earlier version's single address is carried over to the one listed Site once, then forgotten", () => {
    const read = readSettings({ [STORAGE.sites]: [A], [STORAGE.configUrl]: "https://old/config" });
    expect(migrateSettings(read)).toEqual({ [STORAGE.configUrls]: { [A]: "https://old/config" }, [STORAGE.configUrl]: "" });
    expect(migrateSettings(readSettings({ [STORAGE.sites]: [A], [STORAGE.configUrls]: { [A]: "https://a.example/config" } }))).toBeUndefined();
  });

  it("with several Sites listed, the single address goes only to the Site it is on: it belonged to the last Site switched on", () => {
    const read = readSettings({ [STORAGE.sites]: [A, B], [STORAGE.configUrl]: "https://b.example/config" });
    expect(migrateSettings(read)).toEqual({ [STORAGE.configUrls]: { [B]: "https://b.example/config" }, [STORAGE.configUrl]: "" });
    expect(configUrlFor(read, A)).toBe("");
    expect(configUrlFor(read, B)).toBe("https://b.example/config");
  });

  it("with several Sites listed, a single address on none of them goes to none, and is forgotten", () => {
    const read = readSettings({ [STORAGE.sites]: [A, B], [STORAGE.configUrl]: "https://old/config", [STORAGE.configUrls]: { [B]: "https://b.example/config" } });
    expect(migrateSettings(read)).toEqual({ [STORAGE.configUrls]: { [B]: "https://b.example/config" }, [STORAGE.configUrl]: "" });
    expect(configUrlFor(read, A)).toBe("");
  });
});
