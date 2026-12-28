import { createInstaller } from "./install";
import { createUpdater } from "./updates";

export {
  createInstaller,
  detectInstallMethod,
  type BeforeInstallPromptEvent,
  type InstallDeps,
  type InstallMethod,
  type InstallResult,
  type InstallSnapshot,
  type Installer,
} from "./install";
export { InstallGuide, ShareGlyph } from "./InstallGuide";
export { manifest } from "./manifest";
export { createUpdater, UPDATE_CHECK_INTERVAL_MS, type UpdateDeps, type UpdateSnapshot, type Updater } from "./updates";

/**
 * Instances de l'application. Importer ce module dès `main.tsx` : `beforeinstallprompt`
 * arrive tôt, et `installer` doit déjà l'avoir capté.
 */
export const installer = createInstaller();
export const updater = createUpdater();
