// Throwaway harness: mounts the real panel view in a real browser so the
// rendered result can be looked at and compared with the design boards.
// Not shipped, not tested, not imported by anything in src/.
import { createPanelView } from "../src/panel/view.js";
import { startTheme } from "../src/shared/theme.js";
import type { HistoryEntry } from "@intl-tms/core";

// History as a website might keep it: four languages, two authors and one save with none.
const ago = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();
const ada = { id: "ada", name: "Ada Jensen" };
const sam = { id: "sam", name: "Sam Berg" };
const HISTORY: HistoryEntry[] = [
  { id: "9", locale: "da", value: "Gem alle ændringer i din indkøbskurv", fields: { workflow: "legal" }, at: ago(2), by: ada },
  { id: "8", locale: "es", value: "Guardar todos los cambios de la cesta", at: ago(5), by: sam },
  { id: "7", locale: "da", value: "Gem alle ændringer i kurven", fields: { workflow: "needs-copy" }, at: ago(26), by: sam },
  { id: "6", locale: "de", value: "Alle Änderungen speichern", at: ago(50) },
  { id: "5", locale: "en", value: "Save all changes", fields: { workflow: "signed" }, at: ago(74), by: ada },
  { id: "4", locale: "da", value: "Gem ændringer", at: ago(98), by: ada },
  { id: "3", locale: "es", value: "Guardar cambios", at: ago(146), by: sam },
  { id: "2", locale: "en", value: "Save changes", at: ago(218), by: ada },
  { id: "1", locale: "de", value: "Änderungen speichern", at: ago(220) },
];
const HISTORY_PAGE = 6;

const container = document.getElementById("app") as HTMLElement;

// The theme, kept in this tab's localStorage in place of the extension's storage.
const theme = startTheme({
  root: document.documentElement,
  prefersDark: matchMedia("(prefers-color-scheme: dark)"),
  read: async () => localStorage.getItem("theme") ?? undefined,
  write: async (value) => localStorage.setItem("theme", value),
  onStored: () => undefined,
});

const driver = createPanelView({
  theme,
  callbacks: {
    save: async () => ({ ok: true, results: {} }),
    navigate: () => undefined,
    flash: () => undefined,
    openHidden: () => undefined,
    history: async (_key: string, query: { cursor?: string }) => {
      await new Promise((resolve) => setTimeout(resolve, 250));
      const from = query.cursor === undefined ? 0 : Number(query.cursor);
      const next = from + HISTORY_PAGE < HISTORY.length ? String(from + HISTORY_PAGE) : undefined;
      return { entries: HISTORY.slice(from, from + HISTORY_PAGE), ...(next === undefined ? {} : { next }) };
    },
  } as never,
  container,
  version: "preview",
  site: () => "http://localhost:3000",
});

driver.setConfig({
  locales: ["en", "da", "es", "de", "fr"],
  sourceLocale: "en",
  capabilities: ["history"],
  schema: {
    valueField: { type: "textarea", maxLengthField: "charLimit" } as never,
    fields: [
      {
        type: "select",
        name: "workflow",
        label: "Workflow",
        required: true,
        options: [
          { label: "Needs copy", value: "needs-copy" },
          { label: "With legal", value: "legal" },
          { label: "Signed off", value: "signed" },
        ],
      },
      { type: "text", name: "glossary", label: "Glossary" },
      { type: "readonly", name: "charLimit", label: "Char limit" },
    ],
    toolbar: { search: true, filters: [{ field: "workflow" }] },
  },
});

driver.open("shared.actions.saveAll", "da", "Gem alle ændringer");
driver.setValues(
  "shared.actions.saveAll",
  {
    meta: {
      sourceMessage: "Save all changes",
      description: "Button under the basket. Keep it under 20 characters.",
    },
    locales: {
      da: { value: "Gem alle ændringer i din indkøbskurv", workflow: "legal", glossary: "cart = indkøbskurv", charLimit: 32 },
      en: { value: "Save all changes", workflow: "signed", glossary: "", charLimit: 32 },
      es: { value: "Guardar todos los cambios de la cesta", workflow: "needs-copy", glossary: "", charLimit: 32 },
      de: { value: "Alle Änderungen speichern", workflow: "", glossary: "", charLimit: 32 },
      fr: { value: "", workflow: "needs-copy", glossary: "", charLimit: "" },
    },
  } as never,
  false,
);

driver.setUsage(
  "shared.actions.saveAll",
  [{ key: "shared.actions.saveAll", source: "runtime", url: "http://localhost:3000/en/checkout", count: 4, lastSeen: new Date().toISOString() }],
  false,
);

driver.setHidden([{ id: "a1:aria-label", attribute: "aria-label", key: "icon.close", value: "Close" }]);

driver.setMarkers(
  [
    { id: "t1", key: "shared.actions.saveAll", value: "Gem alle ændringer" },
    { id: "t2", key: "checkout.empty.title", value: "Din indkøbskurv er tom" },
    { id: "t3", key: "shared.actions.pay", value: "Fortsæt til betaling" },
    { id: "t4", key: "checkout.summary.heading", value: "Ordreoversigt" },
    { id: "t5", key: "checkout.giftcard.apply", value: "Brug gavekort" },
    { id: "t6", key: "checkout.delivery.note", value: "" },
    { id: "a1:aria-label", key: "common.actions.close", value: "Luk", attribute: "aria-label" },
    { id: "a2:placeholder", key: "checkout.discount.placeholder", value: "Indtast din rabatkode", attribute: "placeholder" },
    { id: "a3:alt", key: "checkout.card.alt", value: "Kreditkort", attribute: "alt" },
  ],
  "localhost:3000/da/checkout",
);

// Type into Danish so the "edited" cue and a dirty Save are on screen.
const danish = container.querySelector<HTMLTextAreaElement>('[data-role="control"][data-locale="da"][data-column="value"]');
if (danish !== null) {
  danish.value = "Gem alle ændringer i din kurv";
  danish.dispatchEvent(new Event("input", { bubbles: true }));
}
