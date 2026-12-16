import { installFlow } from "./flow";
import { getScreen } from "./mode";
import { storage } from "./storage";
import { audio, restartEndless } from "./game";
import { initMenu } from "./adventure/menu";
import { seededRngFromSearch } from "./adventure/rng";
import { createAdventureView } from "./adventure/view";
import { installParentalGate } from "./parentalGate";

import { localizePage } from "./i18n";
import { installIosHint, installNativeControls, installOfflineWorker } from "./host";

localizePage();
installParentalGate();
installNativeControls();
installIosHint();
installOfflineWorker();

const dev = import.meta.env.DEV;

// Dev builds only (never in production): `?seed=N` fixes the adventure rng, and the
// localStorage key below skips the start menu so the endless-mode e2e specs can run unchanged.
const rng = seededRngFromSearch(window.location.search, dev) ?? Math.random;
const devStart = dev && storage.getItem("mathMerge10DebugStart") === "endless" ? "endless" : null;

const adventure = createAdventureView({
  store: storage,
  rng,
  audio,
  goHome: () => menu.showMenu(),
  devHooks: dev,
});
const menu = initMenu({ store: storage, adventure, devStart });
menu.start();
installFlow(() => {
  if (getScreen() === "adventure") adventure.startNew();
  else restartEndless();
}, devStart === null);
document.body.removeAttribute("data-localizing");
