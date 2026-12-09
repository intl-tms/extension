import { describe, expect, it } from "vitest";
import { createController, type ControllerPorts, type PanelDriver } from "../src/panel/controller.js";
import type { Message } from "../src/shared/protocol.js";

const entry = { id: "r1", locale: "da", value: "Hej", at: "2026-01-01T00:00:00.000Z", by: { id: "u-1", name: "Ada" } };

function setup(reply: (message: Message) => unknown = () => undefined) {
  const calls: unknown[][] = [];
  const record = (name: string) => (...args: unknown[]) => void calls.push([name, ...args]);
  const driver: PanelDriver = {
    open: record("open"),
    setValues: record("setValues"),
    setUsage: record("setUsage"),
    setConfig: record("setConfig"),
    setHidden: record("setHidden"),
    setMarkers: record("setMarkers"),
    setSignIn: record("setSignIn"),
  };
  const sent: Message[] = [];
  const ports: ControllerPorts = {
    send: (message) => {
      sent.push(message);
      return reply(message);
    },
    openTab: () => undefined,
  };
  const controller = createController(ports);
  controller.bind(driver);
  const push = (kind: string, payload: unknown, extra: Record<string, unknown> = {}) => controller.handle({ to: "panel", kind, payload, ...extra });
  return { controller, calls, sent, push };
}

describe("controller: history", () => {
  it("CH1 a configuration's capabilities reach the panel", () => {
    const { calls, push } = setup();
    push("config-loaded", { config: { languages: ["en"], schema: null, capabilities: ["history"] } });
    expect(calls[0]).toEqual(["setConfig", { locales: ["en"], schema: undefined, sourceLocale: undefined, capabilities: ["history"] }]);
  });

  it("CH1 a slice from an older version has none", () => {
    const { calls, push } = setup();
    push("config-loaded", { config: { languages: ["en"], schema: null } });
    expect((calls[0]?.[1] as { capabilities: unknown }).capabilities).toEqual([]);
  });

  it("CH2 asks the Worker for the key's history, for the Selection's tab", async () => {
    const { controller, sent, push } = setup(() => ({ entries: [], error: false }));
    push("selection-opened", { key: "hero.title", locale: "da", value: "x" }, { tab: 7 });
    await controller.callbacks.history("hero.title", { cursor: "c-2" });
    expect(sent.at(-1)).toEqual({ to: "worker", kind: "history", payload: { key: "hero.title", query: { cursor: "c-2" } }, tab: 7 });
  });

  it("CH3 answers the page of entries", async () => {
    const { controller } = setup(() => ({ entries: [entry], next: "c-2", error: false, configured: true }));
    expect(await controller.callbacks.history("hero.title", {})).toEqual({ entries: [entry], next: "c-2", error: false });
  });

  it("CH3 an error stays an error", async () => {
    const { controller } = setup(() => ({ entries: [], error: true }));
    expect(await controller.callbacks.history("hero.title", {})).toEqual({ entries: [], error: true });
  });

  it("CH4 an entry that does not fit the wire is dropped", async () => {
    const { controller } = setup(() => ({ entries: [{ ...entry, id: 3 }, { ...entry, at: "never" }, null, entry], error: false }));
    expect((await controller.callbacks.history("hero.title", {}))?.entries).toEqual([entry]);
  });

  it("CH4 a next that is not text is left out", async () => {
    const { controller } = setup(() => ({ entries: [], next: 3, error: false }));
    expect(await controller.callbacks.history("hero.title", {})).toEqual({ entries: [], error: false });
  });

  it("CH5 a reply that is not a page is no answer", async () => {
    const { controller } = setup(() => ({ nope: true }));
    expect(await controller.callbacks.history("hero.title", {})).toBeUndefined();
  });

  it("CH5 nobody listening is no answer, never a rejection", async () => {
    const { controller } = setup(() => {
      throw new Error("Could not establish connection");
    });
    expect(await controller.callbacks.history("hero.title", {})).toBeUndefined();
  });
});
