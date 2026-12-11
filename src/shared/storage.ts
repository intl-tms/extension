import { isSite, siteOf } from "./site.js";

/**
 * The names of every stored value, defined once. Which storage area each lives
 * in is part of its meaning: synchronised values travel with the Editor's
 * browser profile and arrive from other devices, the durable area survives a
 * browser restart, and the session area survives only a Worker restart.
 */
export const STORAGE = {
  /** Synchronised. The Listed Sites: an array of origin strings. Written only by the Popup. */
  sites: "sites",
  /** Synchronised. Each Site's configuration address, trimmed, by origin. Written only by the Popup. */
  configUrls: "configUrls",
  /**
   * Synchronised. Before 0.8 one address served every Site, so switching a
   * second Site on pointed the first at the second's endpoints. Read only to
   * carry it over to the Sites listed then; the Popup then clears it.
   */
  configUrl: "configUrl",
  /** Synchronised. The Editor's theme: "light", "dark" or "device". Written only by the Side Panel. */
  theme: "theme",
  /** Durable. The panel's slice of each Site's last configuration, by origin. Written only by the Worker. */
  configSlices: "configSlices",
  /** Session. The Worker's per-tab stash. Written only by the Worker. */
  stash: "stash",
} as const;

/** The synchronised names the Page Host and the Worker react to. */
export const SETTINGS_KEYS: readonly string[] = [STORAGE.sites, STORAGE.configUrls, STORAGE.configUrl];

/** The Editor's settings after validation. */
export interface Settings {
  /** The Listed Sites. Listed is the Editor's intent; whether the browser Granted access is a separate fact. */
  sites: string[];
  /** Each Site's configuration address, trimmed, by origin. */
  configUrls: Record<string, string>;
  /** An earlier version's single address, trimmed; empty when there is none. Use {@link configUrlFor}. */
  configUrl: string;
}

/**
 * Narrows what synchronised storage returned to settings. The store is
 * untrusted: it can be written from another device or by anything running as
 * the Extension. Anything that is not a list is no Sites, an entry is kept only
 * if it is a string equal to its own origin, and an address that is not a
 * string is no address.
 */
export function readSettings(stored: unknown): Settings {
  const record = typeof stored === "object" && stored !== null ? (stored as Record<string, unknown>) : {};
  const rawSites = record[STORAGE.sites];
  const sites = Array.isArray(rawSites) ? [...new Set(rawSites.filter(isSite))] : [];
  const rawUrl = record[STORAGE.configUrl];
  const rawUrls = record[STORAGE.configUrls];
  const configUrls: Record<string, string> = {};
  if (typeof rawUrls === "object" && rawUrls !== null && !Array.isArray(rawUrls)) {
    for (const [site, url] of Object.entries(rawUrls as Record<string, unknown>)) {
      if (isSite(site) && typeof url === "string" && url.trim() !== "") configUrls[site] = url.trim();
    }
  }
  return { sites, configUrls, configUrl: typeof rawUrl === "string" ? rawUrl.trim() : "" };
}

/**
 * The listed Site an earlier version's single address belongs to, or nothing.
 * That version rewrote the one address whenever a Site was switched on, so
 * with several Sites listed it held the last one's: it is given to the only
 * listed Site, or to the listed Site whose origin it is on, and to no other.
 */
function legacyOwner(settings: Settings): string | undefined {
  if (settings.configUrl === "") return undefined;
  if (settings.sites.length === 1) return settings.sites[0];
  const at = siteOf(settings.configUrl);
  return at !== undefined && settings.sites.includes(at) ? at : undefined;
}

/**
 * The configuration address of one Site: its own, or the single address of an
 * earlier version when it belongs to this Site. Never another Site's.
 */
export function configUrlFor(settings: Settings, site: string): string {
  if (Object.hasOwn(settings.configUrls, site)) return settings.configUrls[site]!;
  return legacyOwner(settings) === site ? settings.configUrl : "";
}

/**
 * The write that carries an earlier version's single address over to the
 * listed Site it belongs to, when that Site has none of its own, and clears
 * it; nothing when there is nothing to carry over. Every other Site's address
 * is entered again.
 */
export function migrateSettings(settings: Settings): Record<string, unknown> | undefined {
  if (settings.configUrl === "") return undefined;
  const owner = legacyOwner(settings);
  const configUrls: Record<string, string> = owner === undefined ? {} : { [owner]: settings.configUrl };
  return { [STORAGE.configUrls]: { ...configUrls, ...settings.configUrls }, [STORAGE.configUrl]: "" };
}

/** A key-value store port over one extension storage area. */
export interface KeyValueStore {
  /** Reads one value; resolves with nothing when it was never written. May reject: callers treat that as empty. */
  get(key: string): Promise<unknown>;
  /** Writes one value. May reject: callers swallow it, since the in-memory copy is still correct. */
  set(key: string, value: unknown): Promise<void>;
}
