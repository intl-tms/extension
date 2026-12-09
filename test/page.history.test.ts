// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { boot, byId, cleanup, click, mark, settle } from "./support/page.js";

const TEXT = `<p id="p">${mark("Hej", "greeting")}</p>`;
const entry = { id: "r1", locale: "da", value: "Hej før", at: "2026-01-01T00:00:00.000Z", by: { id: "u-1", name: "Ada" } };

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

async function opened(options: Parameters<typeof boot>[0] = {}) {
  const page = boot({ html: TEXT, lang: "da", history: async () => ({ entries: [entry], next: "c-2" }), ...options });
  await page.on();
  click(byId("p"));
  await settle();
  page.requests.length = 0;
  return page;
}

async function ask(page: Awaited<ReturnType<typeof opened>>, payload: unknown) {
  const sent = page.command("history", payload);
  await settle();
  return { ...sent, reply: sent.replies[0] as Record<string, unknown> | undefined };
}

describe("page: history", () => {
  it("PH1 the configuration slice names what the website serves", async () => {
    const page = await opened();
    expect(page.last("config-loaded")?.payload.config?.capabilities).toContain("history");
  });

  it("PH1 a website without history does not name it", async () => {
    const page = await opened({ history: undefined });
    expect(page.last("config-loaded")?.payload.config?.capabilities).not.toContain("history");
  });

  it("PH2 a history command is answered later", async () => {
    expect((await opened()).command("history", { key: "greeting" }).pending).toBe(true);
  });

  it("PH2 it reads the key's history from the website and answers it", async () => {
    const page = await opened();
    const { reply } = await ask(page, { key: "greeting" });
    expect([page.requests.map((r) => [r.method, r.url]), reply]).toEqual([
      [["GET", "http://localhost:3000/api/tms/keys/greeting/history"]],
      { entries: [entry], next: "c-2", error: false, configured: true },
    ]);
  });

  it("PH3 the query travels to the website", async () => {
    const page = await opened();
    await ask(page, { key: "greeting", query: { locale: "da", cursor: "c-2" } });
    expect(page.requests[0]?.url).toBe("http://localhost:3000/api/tms/keys/greeting/history?locale=da&cursor=c-2");
  });

  it("PH4 a website that serves no history is answered without a request", async () => {
    const page = await opened({ history: undefined });
    const { reply } = await ask(page, { key: "greeting" });
    expect([page.requests.length, reply]).toEqual([0, { entries: [], error: false, configured: false }]);
  });

  it("PH5 a website that fails is an error, answered once", async () => {
    const page = await opened({
      history: async () => {
        throw new Error("down");
      },
    });
    const { replies } = await ask(page, { key: "greeting" });
    expect([replies.length, (replies[0] as { error: boolean }).error]).toEqual([1, true]);
  });

  it("PH6 a command with no key is not a history command", async () => {
    expect((await opened()).command("history", {}).pending).toBe(false);
  });

  it("PH6 a query that is not an object is not a history command", async () => {
    expect((await opened()).command("history", { key: "greeting", query: "x" }).pending).toBe(false);
  });

  it("PH6 a query member that is not text is not a history command", async () => {
    expect((await opened()).command("history", { key: "greeting", query: { cursor: 3 } }).pending).toBe(false);
  });

  it("PH7 with edit mode off nothing is read", async () => {
    const page = await opened();
    page.host.switchOff();
    const { reply } = await ask(page, { key: "greeting" });
    expect([page.requests.length, (reply as { error: boolean }).error]).toEqual([0, true]);
  });
});
