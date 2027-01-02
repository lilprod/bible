import { useSyncExternalStore } from "react";
import { highlightedPassages, highlights, wantedPassage, type HighlightedPassage } from "../app/highlights";
import { navigation, player } from "../app/services";
import { Section } from "../ui";
import styles from "./Highlights.module.css";

/** Ouvre le chapitre au bon endroit, le passage déjà choisi : on peut l'écouter, le partager ou l'effacer. */
export function showPassage({ ref, range }: Pick<HighlightedPassage, "ref" | "range">): void {
  player.goTo(ref);
  wantedPassage.set({ ref, range });
  navigation.openPlayer();
}

export function HighlightSection() {
  const all = useSyncExternalStore(highlights.subscribe, highlights.get);
  if (all.length === 0) return null;
  return (
    <Section title="Versets surlignés">
      <ul className={styles.list}>
        {highlightedPassages(all).map((passage) => (
          <li key={passage.id}>
            <button type="button" onClick={() => showPassage(passage)}>
              <span className={styles.text}>{passage.text}</span>
              <span className={styles.place}>{passage.label}</span>
            </button>
          </li>
        ))}
      </ul>
    </Section>
  );
}
