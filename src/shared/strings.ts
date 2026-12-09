/**
 * Every string the Extension shows, in one catalogue (English). No view or
 * logic module carries literal user-facing text. Status text, per-Locale
 * tokens, the Shared notice, the conflict notice and the tag reason are the
 * Core's and are not repeated here.
 */

const list = (items: readonly string[]) => items.join(", ");

/** The product's name, and the tag that prefixes what it writes to a console. */
export const PRODUCT = { name: "Intl TMS", tag: "[intl-tms]" } as const;

/** Popup. */
export const POPUP = {
  siteLine: (host: string) => `Edit mode on ${host}`,
  on: "On",
  off: "Off",
  switchLabel: "Edit mode",
  addressLabel: "Config URL",
  addressPlaceholder: "https://app.example.com/api/…/config",
  hintNoSite: "Edit mode cannot be switched on for this tab.",
  hintNoAddress: "Enter a config URL to enable.",
  hintNotGranted: "The browser has not been given access to this site. Click On and allow it.",
  hintAddressNotAbsolute: "The config URL must be a full address starting with http:// or https://.",
  hintAddressNotWeb: (scheme: string) => `The config URL must start with http:// or https://, not ${scheme}//.`,
} as const;

/** Signing in: the Popup and the Side Panel say only who is editing. */
export const SIGN_IN = {
  editingAs: (name: string) => `Editing as ${name}`,
} as const;

/**
 * The Side Panel's sections. Three answer the panel's three questions — what
 * is this translation, what else is on this page, and what just happened —
 * and the fourth holds the Editor's own preferences.
 */
export const TABS = {
  label: "Panel sections",
  translation: "Translation",
  page: "Page",
  log: "Log",
  settings: "Settings",
  /** Why the Log tab is marked. */
  logFlagged: "something failed",
} as const;

/** The Settings tab: the Editor's own preferences, which travel with their browser profile. */
export const SETTINGS = {
  theme: "Theme",
  themes: { light: "Light", dark: "Dark", device: "Device" },
  themeHint: "Device follows your system's light or dark setting.",
} as const;

/**
 * The Page list: every marked translation the page is holding. Everything here
 * is derived from the scan and the panel's own drafts — nothing is read from
 * the website, so there is no count of stored languages and no orphan mark.
 */
export const PAGE = {
  urlLabel: "The page being edited",
  unsaved: (count: number) => `${count} unsaved`,
  scopeLabel: "Which translations to show",
  scopeAll: (count: number) => `All ${count}`,
  scopeUnsaved: (count: number) => `Unsaved ${count}`,
  searchPlaceholder: "Search text or key…",
  searchLabel: "Search translations on this page",
  sortLabel: "Sort",
  sortPage: "Page order",
  sortKey: "By key",
  groupVisible: "Visible on the page",
  groupHidden: "Not visible",
  /** On the dot that marks a key with unsaved edits, for anything that cannot see it. */
  unsavedMark: "unsaved edits",
  none: "Nothing marked on this page. Switch edit mode on, or reload the page.",
  noMatch: "No translation on this page matches that.",
  footer: "Point at a row to find it on the page, click to edit it. A dot means unsaved edits.",
} as const;

/** Side Panel. */
export const PANEL = {
  placeholder: "Hold Alt (Option on a Mac) and click a highlighted translation on the page to edit it.",
  sharedBadge: "Shared",
  currentLocale: "on this page",
  sourceLocale: "source",
  dirtyCue: "edited",
  emptyCue: "empty",
  translationsTitle: "Translations",
  /** The count beside the Translations heading. Empty is a normal state, so it is said plainly. */
  localeCount: (total: number, empty: number) => `${total} ${total === 1 ? "language" : "languages"}${empty > 0 ? ` · ${empty} empty` : ""}`,
  searchPlaceholder: "Search locale or value…",
  searchLabel: "Search locales",
  /** Which Locales are shown. The Editor's choice, so it is offered whatever the Schema declares. */
  languages: "Languages",
  languagesAll: (total: number) => `all ${total}`,
  languagesSome: (shown: number, total: number) => `${shown} of ${total}`,
  languagesSearch: "Filter languages…",
  languagesSearchLabel: "Filter the language list",
  languagesSetAll: (total: number) => `All ${total}`,
  languagesSetNone: "None",
  languagesSetEmpty: (count: number) => `Empty ${count}`,
  languagesSetEdited: (count: number) => `Edited ${count}`,
  languagesShown: (shown: number, hidden: number) => `${shown} shown · ${hidden} hidden`,
  /** Why the Current Locale's checkbox cannot be cleared. */
  languagesPinned: "Always shown: it is the language on this page",
  filterAll: "All",
  selectNone: "Select…",
  required: "Required. Save is blocked.",
  /** Marks a required Field on its label. The word is for anything that cannot see the mark. */
  requiredMark: "*",
  requiredMarkLabel: "required",
  /** A Read-only Field the website has no value for. */
  emptyValue: "—",
  /** Under a translation the website gives a length limit. Over it, Save still works: the Editor decides. */
  lengthCount: (count: number, limit: number) => `${count} / ${limit} characters`,
  lengthOver: (count: number, limit: number) => `${count} / ${limit} characters, ${count - limit} over the limit`,
  valueLabel: (language: string) => `${language} translation`,
  fieldLabel: (language: string, label: string) => `${language} ${label}`,
  hintRequired: (locales: readonly string[]) => `Required field empty in hidden locale(s): ${list(locales)}`,
  hintTags: (locales: readonly string[]) => `Tags do not match the source in hidden locale(s): ${list(locales)}`,
  hintJoin: " · ",
  save: "Save all",
  cancel: "Cancel",
  usedOnTitle: "Used on",
  usedOnLoading: "Loading…",
  usedOnFailed: "Couldn’t load usage",
  usedOnNone: "No other pages recorded yet.",
  usedOnCount: (count: number) => `×${count}`,
  usedOnNewTab: "↗ new tab",
  /** History: what the website recorded. Nothing here is claimed unless the website says it. */
  historyTitle: "History",
  historyLoading: "Loading history…",
  historyFailed: "Couldn’t load history",
  historyRetry: "Try again",
  historyNone: "No changes recorded yet",
  /** The summary under the key: the newest change, and who made it when the website says. */
  historyChanged: (when: string, by: string | undefined) => `Changed ${when}${by === undefined ? "" : ` by ${by}`}`,
  historyCount: (count: number, more: boolean) => `${count}${more ? "+" : ""} ${count === 1 && !more ? "version" : "versions"}`,
  historyView: "View",
  historyClose: "Close history",
  historyCloseMark: "×",
  historyLanguage: "Language",
  historyAllLanguages: "All languages",
  historyCompared: "Compared with now",
  historyCurrent: "Current",
  historyBy: (name: string) => `by ${name}`,
  historyRestore: "Restore",
  historyRestoreLabel: (language: string, when: string) => `Put the ${language} version from ${when} into the draft`,
  historyMore: "Show older",
  historyMoreFailed: "Couldn’t load older changes. Try again",
  historyFieldsJoin: " · ",
  hiddenTooltip: (attribute: string, key: string) => `${attribute} · ${key}`,
} as const;

/** The Log: the pane and what is logged. */
export const DIAGNOSTICS = {
  copy: "Copy",
  clear: "Clear",
  copied: "Copied",
  copyFailed: "Copy failed",
  empty: "Nothing logged yet. Alt-click a translation and press Save.",
  config: (languages: readonly string[], sourceLocale: string | undefined, hasSchema: boolean) =>
    `languages: ${languages.length > 0 ? list(languages) : "(none)"}; source: ${sourceLocale ?? "(unset)"}; schema: ${hasSchema ? "yes" : "no"}`,
  open: (key: string, locale: string) => `${key} (${locale})`,
  unconfiguredLocale: (locale: string, languages: readonly string[]) =>
    `the page says lang="${locale}", which is not one of the configured languages [${list(languages)}]`,
  unconfiguredLocaleDetail:
    "A save for this Locale is refused. Set the page's language to a configured one, or add this one to the configured languages.",
  values: (key: string, locales: readonly string[]) => `${key} -> ${locales.length > 0 ? list(locales) : "(no stored rows)"}`,
  valuesFailed: (key: string) => `${key} READ FAILED -- the panel is showing the on-page value only`,
  saveSent: (key: string) => `PUT ${key}`,
  history: (key: string, count: number) => `${key} -> ${count} ${count === 1 ? "entry" : "entries"}`,
  historyFailed: (key: string) => `${key} HISTORY FAILED`,
  saved: "saved",
  refused: "refused: changed elsewhere",
  failed: "FAILED",
  threw: "THREW",
} as const;

/** What is written to a console, where a developer will look. */
export const CONSOLE = {
  cookieDropped: (cookieName: string) => `${PRODUCT.tag} edit mode stays off: cookies are blocked for this site, so ${cookieName} could not be set`,
  cookieNotKept: (cookieName: string) =>
    `${PRODUCT.tag} edit mode stays off: this site did not keep ${cookieName} across a reload, so the page was not reloaded again`,
  configFailed: (reason: string) => `${PRODUCT.tag} failed to fetch the editing configuration: ${reason}`,
  reloadFailed: (reason: string) => `${PRODUCT.tag} reload after save failed: ${reason}`,
  reconcileFailed: (reason: string) => `${PRODUCT.tag} site access is out of step: ${reason}`,
} as const;

/** Why a configuration was not accepted, in words an Editor can act on. */
export const CONFIG_REASONS = {
  timedOut: (ms: number) => `the website did not answer within ${ms / 1000} seconds`,
  status: (status: number) => `the website answered with status ${status}`,
  notConfiguration: (received: string) => `the address answered with ${received}, which is not an editing configuration`,
  websiteNewer: "this website speaks a newer editing protocol than this extension; update the extension",
  websiteOlder: "this website speaks an older editing protocol than this extension; ask the website's developer to update it",
} as const;
