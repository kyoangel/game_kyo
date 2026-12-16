import { t } from "./i18n";
import type { MessageKey } from "./i18n/en";

interface CapacitorHost {
  GameCenter?: { showLeaderboard(): Promise<unknown> };
  TipJar?: {
    getProducts(): Promise<{ products?: { id: string; price: string }[] | null }>;
    purchase(input: { productId: string }): Promise<{ success: boolean; reason?: string }>;
  };
}

const host = window as Window & {
  Capacitor?: { Plugins?: CapacitorHost };
};

export function installNativeControls(): void {
  if (!host.Capacitor) return;
  document.getElementById("powerup-modal-donate")!.style.display = "none";

  const plugins = host.Capacitor.Plugins;
  const gameCenter = document.getElementById("hud-gamecenter")!;
  gameCenter.style.display = "";
  gameCenter.addEventListener("click", () => {
    plugins?.GameCenter?.showLeaderboard().catch(() => {});
  });

  const tipJar = plugins?.TipJar;
  if (!tipJar) return;

  const panel = document.getElementById("powerup-modal-tipjar")!;
  const status = document.getElementById("tipjar-status")!;
  const buttons = panel.querySelectorAll<HTMLButtonElement>(".tipjar-btn");
  panel.hidden = false;

  tipJar.getProducts().then(({ products }) => {
    for (const product of products ?? []) {
      buttons.forEach((button) => {
        if (button.dataset.productId === product.id) {
          const name = t(button.dataset.i18n as MessageKey);
          button.textContent = t("tipPrice", { name, price: product.price });
        }
      });
    }
  }).catch(() => {});

  function showStatus(key: MessageKey, slots?: Record<string, number>): void {
    status.textContent = t(key, slots);
    status.className = "";
  }

  buttons.forEach((button) => {
    button.addEventListener("click", () => {
      status.className = "hidden";
      const wait = host.askParentalGate((passed) => {
        if (passed === null) return;
        if (!passed) {
          showStatus("tipWrong");
          return;
        }
        buttons.forEach((btn) => { btn.disabled = true; });
        tipJar.purchase({ productId: button.dataset.productId! }).then((result) => {
          if (result.success) showStatus("tipSuccess");
          else if (result.reason !== "cancelled") showStatus("tipIncomplete");
          status.className = "";
        }).catch(() => {
          showStatus("tipFailed");
        }).finally(() => {
          buttons.forEach((btn) => { btn.disabled = false; });
        });
      });
      if (wait > 0) showStatus(wait === 1 ? "tipWaitOne" : "tipWait", { n: wait });
    });
  });
}

export function installIosHint(): void {
  const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent);
  const isStandalone = "standalone" in navigator && navigator.standalone;
  if (!isIOS || isStandalone) return;
  try {
    if (localStorage.getItem("iosHintShown")) return;
    localStorage.setItem("iosHintShown", "1");
  } catch {
    // The hint still works if the browser cannot remember that it was shown.
  }

  setTimeout(() => {
    const hint = document.getElementById("ios-hint")!;
    hint.textContent = t("iosHint");
    hint.style.display = "block";
    const dismiss = () => { hint.style.display = "none"; };
    hint.addEventListener("click", dismiss);
    setTimeout(dismiss, 6000);
  }, 2000);
}

export function installOfflineWorker(): void {
  if (import.meta.env.DEV || !("serviceWorker" in navigator)) return;
  window.addEventListener("load", () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {});
  });
}
