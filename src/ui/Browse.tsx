import type { CSSProperties, ReactNode } from "react";
import type { Cover } from "../data";
import styles from "./Browse.module.css";
import { CoverArt } from "./CoverArt";
import { PlayIcon } from "./icons";

export interface CardItem {
  readonly key: string;
  readonly cover: Cover;
  readonly title: string;
  readonly detail: string;
  /** La carte lance un chapitre au lieu d'ouvrir un livre : elle porte le signe de lecture. */
  readonly plays?: boolean;
  readonly onSelect: () => void;
}

/** Rangée de grandes images qui défile de côté. */
export function Carousel({ items }: { items: readonly CardItem[] }) {
  return (
    <ul className={styles.carousel}>
      {items.map((item) => (
        <li key={item.key}>
          <Card item={item} />
        </li>
      ))}
    </ul>
  );
}

/** Les mêmes images, en grille. */
export function CardGrid({ items }: { items: readonly CardItem[] }) {
  return (
    <ul className={styles.grid}>
      {items.map((item) => (
        <li key={item.key}>
          <Card item={item} />
        </li>
      ))}
    </ul>
  );
}

function Card({ item }: { item: CardItem }) {
  return (
    <button type="button" className={styles.card} onClick={item.onSelect}>
      <span className={styles.picture}>
        <CoverArt cover={item.cover} size="m" />
        {item.plays && (
          <span className={styles.badge}>
            <PlayIcon size={18} />
          </span>
        )}
      </span>
      <span className={styles.title}>{item.title}</span>
      <span className={styles.detail}>{item.detail}</span>
      {item.plays && <span className="sr-only">. Écouter</span>}
    </button>
  );
}

export interface TileItem {
  readonly key: string;
  readonly cover: Cover;
  readonly title: string;
  readonly onSelect: () => void;
}

/** Accès rapides : petites cases, deux par ligne sur téléphone. */
export function Tiles({ items }: { items: readonly TileItem[] }) {
  return (
    <ul className={styles.tiles}>
      {items.map((item) => (
        <li key={item.key}>
          <button type="button" className={styles.tile} onClick={item.onSelect}>
            <CoverArt cover={item.cover} size="s" eager className={styles.tileArt} />
            <span>{item.title}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

export interface CategoryItem {
  readonly key: number;
  readonly name: string;
  readonly color: string;
  readonly cover: Cover;
  readonly onSelect: () => void;
}

/** Groupes de livres : cartes de couleur, image penchée dans l'angle. */
export function Categories({ items }: { items: readonly CategoryItem[] }) {
  return (
    <ul className={styles.categories}>
      {items.map((item) => (
        <li key={item.key}>
          <button type="button" className={styles.category} style={{ "--tint": item.color } as CSSProperties} onClick={item.onSelect}>
            <span>{item.name}</span>
            <CoverArt cover={item.cover} size="m" className={styles.tilted} />
          </button>
        </li>
      ))}
    </ul>
  );
}

interface FeatureProps {
  cover: Cover;
  title: string;
  detail: string;
  /** Bouton de lecture. */
  children: ReactNode;
}

/** Proposition mise en avant : une image large, un titre, un bouton. */
export function Feature({ cover, title, detail, children }: FeatureProps) {
  return (
    <div className={styles.feature} data-theme="dark" style={{ "--tint": cover.tint } as CSSProperties}>
      <CoverArt cover={cover} size="l" className={styles.featureArt} />
      <div className={styles.featureText}>
        <h3>{title}</h3>
        <p>{detail}</p>
        {children}
      </div>
    </div>
  );
}
