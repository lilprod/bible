import { Button } from "../ui";
import { chapterCell } from "../ui/ChapterGrid";
import styles from "./screens.module.css";

/** En dessous, la grille se parcourt d'un ou deux gestes. */
const LONG = 60;
const STEP = 50;

function jump(chapter: number): void {
  const target = document.getElementById(chapterCell(chapter));
  target?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  target?.focus({ preventScroll: true });
}

/** Accès direct dans un livre long : tranches de 50 chapitres, et le chapitre en cours. */
export function ChapterJump({ count, current }: { count: number; current: number | null }) {
  if (count <= LONG) return null;
  const starts = Array.from({ length: Math.ceil(count / STEP) - 1 }, (_, index) => (index + 1) * STEP + 1);
  return (
    <div className={styles.jump} role="group" aria-label="Aller directement à un chapitre">
      <span aria-hidden="true">Aller à</span>
      {starts.map((start) => {
        const end = Math.min(start + STEP - 1, count);
        return (
          <Button key={start} aria-label={`Chapitres ${start} à ${end}`} onClick={() => jump(start)}>
            {`${start} à ${end}`}
          </Button>
        );
      })}
      {current !== null && current > STEP / 2 && (
        <Button onClick={() => jump(current)}>
          {`En cours, ${current}`}
        </Button>
      )}
    </div>
  );
}
