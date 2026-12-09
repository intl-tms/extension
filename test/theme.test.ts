// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { STORAGE } from "../src/shared/storage.js";
import { readTheme, startTheme, storedTheme, type ThemePorts } from "../src/shared/theme.js";

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

function setup(options: { stored?: unknown; dark?: boolean; read?: () => Promise<unknown> } = {}) {
  const root = document.createElement("html");
  const media = { matches: options.dark ?? false, listeners: [] as (() => void)[] };
  const stored: ((value: unknown) => void)[] = [];
  const write = vi.fn(async () => undefined);
  const ports: ThemePorts = {
    root,
    prefersDark: { get matches() { return media.matches; }, addEventListener: (_type, listener) => void media.listeners.push(listener) },
    read: options.read ?? (async () => options.stored),
    write,
    onStored: (listener) => void stored.push(listener),
  };
  const theme = startTheme(ports);
  return {
    root,
    theme,
    write,
    deviceGoes: (dark: boolean) => {
      media.matches = dark;
      for (const listener of media.listeners) listener();
    },
    storedElsewhere: (value: unknown) => {
      for (const listener of stored) listener(value);
    },
  };
}

describe("theme: reading what was stored", () => {
  it("keeps the three choices", () => {
    expect(["light", "dark", "device"].map(readTheme)).toEqual(["light", "dark", "device"]);
  });

  it("anything else is the device's", () => {
    expect([undefined, null, "Dark", 1, {}].map(readTheme)).toEqual(["device", "device", "device", "device", "device"]);
  });
});

describe("theme: applying it", () => {
  it("wears the device's theme at once, before storage answers", () => {
    const { root } = setup({ dark: true, read: () => new Promise(() => undefined) });
    expect(root.dataset.theme).toBe("dark");
  });

  it("a stored choice overrides the device", async () => {
    const { root, theme } = setup({ dark: true, stored: "light" });
    await settle();
    expect([theme.get(), root.dataset.theme]).toEqual(["light", "light"]);
  });

  it("Device follows the device as it changes", async () => {
    const { root, deviceGoes } = setup({ stored: "device" });
    await settle();
    deviceGoes(true);
    expect(root.dataset.theme).toBe("dark");
  });

  it("a fixed choice ignores the device changing", async () => {
    const { root, deviceGoes } = setup({ stored: "light" });
    await settle();
    deviceGoes(true);
    expect(root.dataset.theme).toBe("light");
  });

  it("an unreadable store is the device's theme", async () => {
    const { root, theme } = setup({ dark: true, read: () => Promise.reject(new Error("Extension context invalidated.")) });
    await settle();
    expect([theme.get(), root.dataset.theme]).toEqual(["device", "dark"]);
  });
});

describe("theme: changing it", () => {
  it("applies at once and stores it", async () => {
    const { root, theme, write } = setup();
    await settle();
    theme.set("dark");
    expect(root.dataset.theme).toBe("dark");
    await settle();
    expect(write).toHaveBeenCalledWith("dark");
  });

  it("tells subscribers", () => {
    const { theme } = setup();
    const listener = vi.fn();
    theme.subscribe(listener);
    theme.set("light");
    expect(listener).toHaveBeenCalledWith("light");
  });

  it("a choice made before storage answers is not undone by the answer", async () => {
    let answer: (value: unknown) => void = () => undefined;
    const { theme, root } = setup({ read: () => new Promise((resolve) => (answer = resolve)) });
    theme.set("dark");
    answer("light");
    await settle();
    expect([theme.get(), root.dataset.theme]).toEqual(["dark", "dark"]);
  });

  it("a failed write keeps the choice", async () => {
    const { theme, write } = setup();
    write.mockRejectedValueOnce(new Error("quota"));
    theme.set("dark");
    await settle();
    expect(theme.get()).toBe("dark");
  });

  it("a change stored by another window is applied here", async () => {
    const { theme, root, storedElsewhere } = setup();
    await settle();
    storedElsewhere("dark");
    expect([theme.get(), root.dataset.theme]).toEqual(["dark", "dark"]);
  });
});

describe("theme: over extension storage", () => {
  function storage(values: Record<string, unknown> = {}) {
    const listeners: ((changes: Record<string, { newValue?: unknown }>, area: string) => void)[] = [];
    return {
      sync: { get: vi.fn(async (key: string) => ({ [key]: values[key] })), set: vi.fn(async () => undefined) },
      onChanged: { addListener: (listener: (typeof listeners)[number]) => void listeners.push(listener) },
      fire: (changes: Record<string, { newValue?: unknown }>, area: string) => {
        for (const listener of listeners) listener(changes, area);
      },
    };
  }

  it("reads and writes the synchronised area", async () => {
    const area = storage({ [STORAGE.theme]: "dark" });
    const ports = storedTheme(area);
    expect(await ports.read()).toBe("dark");
    await ports.write("light");
    expect(area.sync.set).toHaveBeenCalledWith({ [STORAGE.theme]: "light" });
  });

  it("reports only a change to the theme in the synchronised area", () => {
    const area = storage();
    const seen: unknown[] = [];
    storedTheme(area).onStored((value) => seen.push(value));
    area.fire({ [STORAGE.sites]: { newValue: [] } }, "sync");
    area.fire({ [STORAGE.theme]: { newValue: "light" } }, "local");
    area.fire({ [STORAGE.theme]: { newValue: "dark" } }, "sync");
    expect(seen).toEqual(["dark"]);
  });
});
