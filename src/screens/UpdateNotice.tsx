import { useSyncExternalStore } from "react";
import { usePlayer } from "../app/hooks";
import { updater } from "../install";
import { Button } from "../ui";
import styles from "./screens.module.css";

/** Jamais appliquée seule, et pas pendant une lecture : la page se recharge. */
export function UpdateNotice() {
  const { available } = useSyncExternalStore(updater.subscribe, updater.getSnapshot);
  const listening = usePlayer((s) => s.status === "playing" || s.status === "loading");
  if (!available) return null;
  return (
    <div className={styles.update} role="status">
      <p>Nouvelle version disponible.{listening && " Mettez la lecture en pause pour l’installer."}</p>
      <Button disabled={listening} onClick={() => updater.apply()}>
        Mettre à jour
      </Button>
    </div>
  );
}
