import type { CSSProperties } from "react";
import styles from "./FitTitle.module.css";

interface FitTitleProps {
  children: string;
  as?: "h1" | "h2" | "p";
  /** `book` laisse de la place aux autres éléments, `hero` prend toute la largeur. */
  size?: "book" | "hero";
  id?: string;
}

/** Titre aussi grand que son texte le permet, sur une ligne : de « Job 1 » à « 1 Thessaloniciens 5 ». */
export function FitTitle({ children, as: Tag = "h1", size = "hero", id }: FitTitleProps) {
  return (
    <div className={styles.box}>
      <Tag id={id} className={styles[size]} style={{ "--letters": children.length } as CSSProperties}>
        {children}
      </Tag>
    </div>
  );
}
