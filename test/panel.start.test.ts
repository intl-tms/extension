// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { startPanel, type PanelApi } from "../src/panel/start.js";

type Listener = (message: unknown, sender: unknown) => unknown;

const EXTENSION = "chrome-extension://abcdefgh";

function panel() {
  const listeners: Listener[] = [];
  const api = {
    runtime: {
      getURL: (path: string) => `${EXTENSION}/${path}`,
      getManifest: () => ({ version: "0.0.0" }),
      sendMessage: async () => null,
      onMessage: { addListener: (listener: Listener) => void listeners.push(listener) },
    },
    tabs: { create: async () => undefined },
    storage: { sync: { get: async () => ({}), set: async () => undefined }, onChanged: { addListener: () => undefined } },
  };
  Object.defineProperty(window, "matchMedia", { value: () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }), configurable: true });
  const container = document.createElement("div");
  document.body.replaceChildren(container);
  startPanel(api as unknown as PanelApi, container);
  const deliver = (message: unknown, sender: unknown) => listeners.forEach((listener) => listener(message, sender));
  return { container, deliver };
}

const opened = (key: string) => ({ to: "panel", kind: "selection-opened", payload: { key, locale: "en", value: "Hello" }, tab: 7, site: "https://a.example" });

describe("what the Side Panel listens to", () => {
  it("shows what the Worker relays", () => {
    const { container, deliver } = panel();
    deliver(opened("from.worker"), { id: "abcdefgh", url: `${EXTENSION}/worker.js` });
    expect(container.textContent).toContain("from.worker");
  });

  it("ignores a message from a page, whatever it says it is for", () => {
    const { container, deliver } = panel();
    deliver(opened("from.page"), { id: "abcdefgh", tab: { id: 7 }, url: "https://a.example/pricing" });
    expect(container.textContent).not.toContain("from.page");
  });

  it("ignores a message from another extension", () => {
    const { container, deliver } = panel();
    deliver(opened("from.other"), { id: "zzzzzzzz", url: "chrome-extension://zzzzzzzz/worker.js" });
    expect(container.textContent).not.toContain("from.other");
  });
});
