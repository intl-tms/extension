import { isHttpUrl, readHistoryEntry } from "@intl-tms/core/tools";
import type { HiddenItem, HistoryLoad, PanelConfig, PanelWrite, PersistOutcome } from "@intl-tms/core/tools";
import type { HistoryEntry, HistoryQuery, Usage, ValuesEnvelope } from "@intl-tms/core";
import { dispatch, message, parseFor, type Kind, type Message, type PageMarker, type Payloads } from "../shared/protocol.js";
import { readSignInStatus, type SignInStatus } from "../shared/sign-in.js";

/** The panel view's inbound calls, which mirror the Core panel store's one to one. */
export interface PanelDriver {
  /** Opens a key of one Site: drafts and configuration are kept per Site, so they never cross to another. */
  open(key: string, locale: string, onPageValue: string, site?: string): void;
  setValues(key: string, values: ValuesEnvelope, error: boolean): void;
  setUsage(key: string, usages: Usage[], error: boolean): void;
  /** The configuration one Site serves. */
  setConfig(config: PanelConfig, site?: string): void;
  setHidden(items: HiddenItem[]): void;
  /** Everything the page's last scan found, and the address it was found on. */
  setMarkers(items: PageMarker[], url: string | undefined): void;
  /** What the website last said about letting the Editor in, validated. */
  setSignIn(status: SignInStatus | undefined): void;
}

/** What the panel view calls when the Editor acts. */
export interface PanelCallbacks {
  /** Saves a key's writes. Resolves with the result, or with nothing when there was no answer at all. Never rejects. */
  save(key: string, writes: Record<string, PanelWrite>): Promise<PersistOutcome | undefined>;
  /**
   * Reads one page of a key's history from the website, through the page.
   * Resolves with the page, or with nothing when there was no answer at all.
   * Never rejects.
   */
  history(key: string, query: HistoryQuery): Promise<HistoryLoad | undefined>;
  /** Goes to a "Used on" address. */
  navigate(url: string): void;
  /** Finds a Marker on the page: flashes a Hidden one, brings a visible one into view. */
  flash(id: string): void;
  /** Opens a Marker for editing, as if it had been clicked on the page. */
  openMarker(id: string): void;
}

/** What the controller needs from the browser. */
export interface ControllerPorts {
  /** Sends a message to the Worker. Resolves with its reply, if any; may throw or reject when nobody is listening. */
  send(message: Message): unknown;
  /** Opens an address in a new tab. */
  openTab(url: string): void;
}

/** The Side Panel's half of the protocol: a mapping between messages and the panel view's driver. */
export interface Controller {
  /** Connects the view's driver. Messages before this are not handled. */
  bind(driver: PanelDriver): void;
  /** Maps one inbound message onto one driver call. Returns whether it handled the message. */
  handle(raw: unknown): boolean;
  /** Seeds the view from the panel-ready reply: open, then values if any, then usages if any. */
  seed(reply: unknown): void;
  callbacks: PanelCallbacks;
  /** The Site of the Selection the panel shows, when known. */
  site(): string | undefined;
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/** Creates the controller. */
export function createController(ports: ControllerPorts): Controller {
  let driver: PanelDriver | undefined;
  /** The tab the shown Selection was clicked in: where its save and navigation go. */
  let selectionTab: number | undefined;
  let selectionSite: string | undefined;
  /** Which opening of the key the shown Selection is: the Worker refuses a command meant for an earlier one. */
  let selectionId: string | undefined;
  /** The tab that produced the shown Hidden list. */
  let hiddenTab: number | undefined;
  /** The tab that produced the shown Page list: where flash and open go, in preference to the Hidden one's. */
  let markersTab: number | undefined;

  function send<K extends Kind>(kind: K, payload: Payloads[K], tab: number | undefined, ids: { site?: string | undefined; selection?: string | undefined } = {}): Promise<unknown> {
    try {
      return Promise.resolve(ports.send(message("worker", kind, payload, { tab, ...ids })));
    } catch (error) {
      return Promise.reject(error instanceof Error ? error : new Error(String(error)));
    }
  }

  /** Sent without waiting for anything; nobody listening is a normal event. */
  function fire<K extends Kind>(kind: K, payload: Payloads[K], tab: number | undefined): void {
    void send(kind, payload, tab).catch(() => undefined);
  }

  return {
    bind(bound) {
      driver = bound;
    },

    handle(raw) {
      const target = driver;
      const incoming = parseFor("panel", raw);
      if (target === undefined || incoming === undefined) return false;
      dispatch<"panel", void>(
        {
          "selection-opened": ({ payload, tab, site, selection }) => {
            selectionTab = tab;
            selectionSite = site;
            selectionId = selection;
            if (site === undefined) target.open(payload.key, payload.locale, payload.value);
            else target.open(payload.key, payload.locale, payload.value, site);
          },
          // Loaded data is for the Selection's tab: another tab's would fill this form with its Site's data.
          "values-loaded": ({ payload, tab }) => {
            if (selectionTab !== undefined && tab !== selectionTab) return;
            target.setValues(payload.key, payload.values ?? { locales: {} }, payload.error === true);
          },
          "usage-loaded": ({ payload, tab }) => {
            if (selectionTab !== undefined && tab !== selectionTab) return;
            target.setUsage(payload.key, payload.usages ?? [], payload.error === true);
          },
          "config-loaded": ({ payload, site }) => {
            const config: PanelConfig = {
              locales: payload.config?.languages ?? [],
              schema: payload.config?.schema ?? undefined,
              sourceLocale: payload.config?.sourceLocale,
              capabilities: Array.isArray(payload.config?.capabilities) ? payload.config.capabilities.filter((name) => typeof name === "string") : [],
            };
            if (site === undefined) target.setConfig(config);
            else target.setConfig(config, site);
          },
          "hidden-changed": ({ payload, tab }) => {
            hiddenTab = tab;
            target.setHidden(payload.items ?? []);
          },
          "page-markers": ({ payload, tab }) => {
            markersTab = tab;
            target.setMarkers(payload.items ?? [], payload.url);
          },
          "sign-in-changed": ({ payload, tab }) => {
            // The panel speaks for the tab whose translation it shows.
            if (selectionTab !== undefined && tab !== selectionTab) return;
            target.setSignIn(readSignInStatus(payload.status));
          },
        },
        incoming,
      );
      return true;
    },

    seed(reply) {
      if (driver === undefined || !isObject(reply) || typeof reply.tab !== "number" || !isObject(reply.selection)) return;
      const { key, locale, value, values, usages } = reply.selection;
      if (typeof key !== "string" || typeof locale !== "string" || typeof value !== "string") return;
      selectionTab = reply.tab;
      selectionSite = typeof reply.site === "string" ? reply.site : undefined;
      selectionId = undefined;
      if (selectionSite === undefined) driver.open(key, locale, value);
      else driver.open(key, locale, value, selectionSite);
      if (isObject(values) && isObject(values.locales)) driver.setValues(key, values as unknown as ValuesEnvelope, false);
      if (Array.isArray(usages)) driver.setUsage(key, usages as Usage[], false);
    },

    callbacks: {
      // The panel is the only party that knows what the Editor is looking at, so it names the key.
      async save(key, writes) {
        let reply: unknown;
        try {
          reply = await send("save", { key, values: writes }, selectionTab, { site: selectionSite, selection: selectionId });
        } catch {
          // Worker gone, or nobody listening: "no answer", which the store reports as a connection error.
          return undefined;
        }
        if (!isObject(reply) || typeof reply.ok !== "boolean" || !isObject(reply.results)) return undefined;
        return reply as unknown as PersistOutcome;
      },
      async history(key, query) {
        let reply: unknown;
        try {
          reply = await send("history", { key, query }, selectionTab, { site: selectionSite, selection: selectionId });
        } catch {
          return undefined;
        }
        if (!isObject(reply) || !Array.isArray(reply.entries)) return undefined;
        // The page already checked what the website said; what crosses into the panel is checked again.
        const entries = reply.entries.map(readHistoryEntry).filter((entry): entry is HistoryEntry => typeof entry !== "string");
        return {
          entries,
          ...(typeof reply.next === "string" && reply.next !== "" ? { next: reply.next } : {}),
          error: reply.error === true,
        };
      },
      navigate(url) {
        if (!isHttpUrl(url)) return;
        // A store row must not move the Editor's tab to another website: another origin opens beside it.
        if (selectionSite !== undefined && new URL(url).origin !== selectionSite) ports.openTab(url);
        else fire("navigate", { url }, selectionTab);
      },
      flash: (id) => fire("flash", { id }, markersTab ?? hiddenTab),
      openMarker: (id) => fire("open-marker", { id }, markersTab ?? hiddenTab),
    },

    site: () => selectionSite,
  };
}
