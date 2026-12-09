import { STORAGE } from "./storage.js";

/** What the Editor chose: a fixed theme, or whatever the device prefers. */
export type Theme = "light" | "dark" | "device";

/** The choices, in the order the Settings tab offers them. */
export const THEMES: readonly Theme[] = ["light", "dark", "device"];

/** Narrows a stored value to a theme. Anything else, including nothing, is the device's. */
export function readTheme(stored: unknown): Theme {
  return THEMES.find((theme) => theme === stored) ?? "device";
}

/** The device's colour preference, as `matchMedia("(prefers-color-scheme: dark)")` gives it. */
export interface DarkPreference {
  readonly matches: boolean;
  addEventListener(type: "change", listener: () => void): void;
}

/** What {@link startTheme} needs from the browser. */
export interface ThemePorts {
  /** The element whose `data-theme` the stylesheets key on: the document's root. */
  root: HTMLElement;
  prefersDark: DarkPreference;
  /** Reads the stored theme. May reject: that is the device's theme. */
  read(): Promise<unknown>;
  /** Stores a theme. May reject: the page has already changed, so that is swallowed. */
  write(theme: Theme): Promise<void>;
  /** Calls back with the stored value whenever another page changes it. */
  onStored(listener: (stored: unknown) => void): void;
}

/** The Editor's theme, live: what the Settings tab reads, sets and repaints from. */
export interface ThemeSetting {
  get(): Theme;
  set(theme: Theme): void;
  subscribe(listener: (theme: Theme) => void): void;
}

/**
 * Applies the Editor's theme to a page and keeps it applied. The root always
 * carries the resolved "light" or "dark", so the stylesheets have one dark
 * block and no media query; "device" follows the preference as it changes.
 * The device's theme is applied at once, before storage answers, so a page
 * only flashes when the Editor chose against their device.
 */
export function startTheme(ports: ThemePorts): ThemeSetting {
  let theme: Theme = "device";
  /** The Editor chose before storage answered: the answer is older than the choice. */
  let chosen = false;
  const listeners: ((theme: Theme) => void)[] = [];

  const apply = () => {
    const dark = theme === "dark" || (theme === "device" && ports.prefersDark.matches);
    ports.root.dataset.theme = dark ? "dark" : "light";
  };
  const adopt = (next: Theme) => {
    theme = next;
    apply();
    for (const listener of listeners) listener(theme);
  };

  apply();
  ports.prefersDark.addEventListener("change", apply);
  ports.onStored((stored) => adopt(readTheme(stored)));
  void Promise.resolve()
    .then(ports.read)
    .then(
      (stored) => {
        if (!chosen) adopt(readTheme(stored));
      },
      () => undefined,
    );

  return {
    get: () => theme,
    set(next) {
      chosen = true;
      adopt(next);
      void Promise.resolve()
        .then(() => ports.write(next))
        .catch(() => undefined);
    },
    subscribe(listener) {
      listeners.push(listener);
    },
  };
}

/** The parts of the browser's extension storage the theme uses. */
export interface ThemeStorage {
  sync: { get(key: string): Promise<Record<string, unknown>>; set(items: Record<string, unknown>): Promise<void> };
  onChanged: { addListener(listener: (changes: Record<string, { newValue?: unknown }>, area: string) => void): void };
}

/** The storage half of {@link ThemePorts}, over the synchronised area. Kept here so the Popup and the Side Panel read it the same way. */
export function storedTheme(storage: ThemeStorage): Pick<ThemePorts, "read" | "write" | "onStored"> {
  return {
    read: async () => (await storage.sync.get(STORAGE.theme))[STORAGE.theme],
    write: (theme) => storage.sync.set({ [STORAGE.theme]: theme }),
    onStored: (listener) =>
      storage.onChanged.addListener((changes, area) => {
        if (area === "sync" && STORAGE.theme in changes) listener(changes[STORAGE.theme]?.newValue);
      }),
  };
}
