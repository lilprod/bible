import { useEffect, useRef, type RefObject } from "react";

/** Part de la hauteur à dépasser, ou vitesse (px/ms) d'un geste vif, pour fermer. */
const FAR = 0.25;
const FAST = 0.4;
const FAST_MIN = 40;

/**
 * Glisser vers le bas pour fermer. Le geste ne part que du haut du contenu : ailleurs, il fait défiler.
 * C'est un raccourci : le bouton de fermeture reste la façon normale de sortir.
 */
export function useSwipeToClose(ref: RefObject<HTMLDialogElement | null>, enabled: () => boolean, onClose: () => void): void {
  const latest = useRef({ enabled, onClose });
  useEffect(() => {
    latest.current = { enabled, onClose };
  });

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    let start: { x: number; y: number } | null = null;
    let moved = 0;
    let last = { y: 0, at: 0 };
    let speed = 0;

    const release = () => {
      start = null;
      moved = 0;
      dialog.style.transition = "";
    };
    const cancel = () => {
      release();
      dialog.style.transform = "";
    };

    const onStart = (event: TouchEvent) => {
      const target = event.target as Element;
      const touch = event.touches[0];
      // Un curseur ou un champ garde ses gestes ; un dialogue posé dessus a les siens.
      const busy = target.closest("input") !== null || target.closest("dialog") !== dialog;
      if (moved > 0) cancel();
      start = !busy && touch && event.touches.length === 1 && dialog.scrollTop <= 0 && latest.current.enabled()
        ? { x: touch.clientX, y: touch.clientY }
        : null;
    };

    const onMove = (event: TouchEvent) => {
      const touch = event.touches[0];
      if (!start || !touch) return;
      const down = touch.clientY - start.y;
      const side = Math.abs(touch.clientX - start.x);
      if (moved === 0) {
        if (down === 0 && side === 0) return;
        // Décidé dès le premier mouvement : ensuite, le navigateur aurait commencé à défiler.
        if (down <= side || !event.cancelable) {
          start = null;
          return;
        }
        last = { y: touch.clientY, at: event.timeStamp };
        dialog.style.transition = "none";
      }
      event.preventDefault();
      const elapsed = event.timeStamp - last.at;
      if (elapsed > 0) speed = (touch.clientY - last.y) / elapsed;
      last = { y: touch.clientY, at: event.timeStamp };
      moved = Math.max(1, down);
      dialog.style.transform = `translateY(${moved}px)`;
    };

    const onEnd = (event: TouchEvent) => {
      if (!start || moved === 0) return;
      const still = event.timeStamp - last.at > 100;
      const close = moved > dialog.clientHeight * FAR || (!still && speed > FAST && moved > FAST_MIN);
      if (!close) return cancel();
      release();
      // Continue jusqu'en bas ; `Dialog` efface ce style en fermant.
      dialog.style.transform = "translateY(100%)";
      latest.current.onClose();
    };

    dialog.addEventListener("touchstart", onStart, { passive: true });
    dialog.addEventListener("touchmove", onMove, { passive: false });
    dialog.addEventListener("touchend", onEnd);
    dialog.addEventListener("touchcancel", cancel);
    return () => {
      dialog.removeEventListener("touchstart", onStart);
      dialog.removeEventListener("touchmove", onMove);
      dialog.removeEventListener("touchend", onEnd);
      dialog.removeEventListener("touchcancel", cancel);
    };
  }, [ref]);
}
