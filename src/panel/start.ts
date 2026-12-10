import { message } from "../shared/protocol.js";
import { startTheme, storedTheme } from "../shared/theme.js";
import { createController } from "./controller.js";
import { createPanelView } from "./view.js";

/** The parts of the browser's extension API the Side Panel uses. */
export type PanelApi = Pick<typeof chrome, "runtime" | "tabs" | "storage">;

/**
 * Mounts the panel view, listens for inbound messages and sends panel-ready
 * once. The view is populated by whichever arrives first, the relayed push or
 * the reply to panel-ready; both carry the same data.
 */
export function startPanel(api: PanelApi, container: HTMLElement): void {
  const document = container.ownerDocument;
  const theme = startTheme({
    root: document.documentElement,
    prefersDark: document.defaultView!.matchMedia("(prefers-color-scheme: dark)"),
    ...storedTheme(api.storage),
  });
  const controller = createController({
    send: (outgoing) => api.runtime.sendMessage(outgoing),
    openTab: (url) => void api.tabs.create({ url }),
  });
  // The running build, so a panel that did not pick up a rebuild says so itself.
  const version = api.runtime.getManifest().version;
  controller.bind(createPanelView({ callbacks: controller.callbacks, container, site: controller.site, version, theme }));

  // A page's script sends to every extension context, the panel included. Only
  // what the Worker relays, stamped with its tab and Site, is acted on.
  const extensionOrigin = api.runtime.getURL("").replace(/\/$/, "");
  api.runtime.onMessage.addListener((incoming: unknown, sender: chrome.runtime.MessageSender) => {
    if (sender.tab !== undefined || sender.url === undefined || !sender.url.startsWith(`${extensionOrigin}/`)) return false;
    controller.handle(incoming);
    // The panel never replies: the Worker does.
    return false;
  });

  void Promise.resolve()
    .then(() => api.runtime.sendMessage(message("worker", "panel-ready", {})))
    .then(controller.seed, () => undefined);
}
