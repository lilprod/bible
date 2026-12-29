import { useState, type CSSProperties } from "react";
import { coverUrl, type Cover, type CoverSize } from "../data";
import { cx } from "./cx";
import styles from "./CoverArt.module.css";

const PIXELS: Readonly<Record<CoverSize, number>> = { s: 168, m: 480, l: 960 };

interface CoverArtProps {
  cover: Cover;
  size: CoverSize;
  /** Visible dès l'ouverture : chargée sans attendre. */
  eager?: boolean;
  className?: string | undefined;
}

/**
 * Image d'un livre ou d'un chapitre. Décorative : son nom est toujours écrit à côté.
 * En grand, la taille moyenne, gardée sur l'appareil, reste dessous si la grande ne vient pas.
 */
export function CoverArt({ cover, size, eager = false, className }: CoverArtProps) {
  const [missing, setMissing] = useState<string | null>(null);
  const base = size === "l" ? "m" : size;
  const image = (of: CoverSize) => (
    <img
      key={`${cover.key}-${of}`}
      src={coverUrl(cover.key, of)}
      width={PIXELS[of]}
      height={PIXELS[of]}
      alt=""
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      draggable={false}
      onError={() => setMissing(`${cover.key}-${of}`)}
    />
  );
  return (
    <span className={cx(styles.art, styles[size], className)} style={{ "--tint": cover.tint } as CSSProperties}>
      {missing !== `${cover.key}-${base}` && image(base)}
      {size === "l" && missing !== `${cover.key}-l` && image("l")}
    </span>
  );
}
