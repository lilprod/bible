import { useEffect, useId, useState } from "react";
import { drawCard, type CardContent, type CardStyle } from "../app/verseCard";
import { Button, Dialog, Pills } from "../ui";
import styles from "./ChapterText.module.css";

const STYLES = [
  { value: "painting", label: "Tableau" },
  { value: "plain", label: "Couleur" },
] as const satisfies readonly { value: CardStyle; label: string }[];

interface Card {
  readonly of: string;
  readonly file: File | null;
  readonly url: string;
}

/** Dessinée dès l'ouverture : le téléphone n'ouvre son panneau de partage que directement dans un geste. */
function useCard(content: CardContent | null, style: CardStyle): Card | null {
  const [card, setCard] = useState<Card | null>(null);
  const of = content && `${content.label} ${style}`;
  const { label, text, cover } = content ?? {};
  useEffect(() => {
    if (of === null || !label || !text || !cover) return;
    let active = true;
    let url = "";
    drawCard({ label, text, cover }, style).then(
      (blob) => {
        if (!active) return;
        url = URL.createObjectURL(blob);
        setCard({ of, url, file: new File([blob], `${label.replace(/[ :]+/g, "-")}.png`, { type: "image/png" }) });
      },
      () => active && setCard({ of, url, file: null }),
    );
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [of, label, text, cover, style]);
  return card?.of === of ? card : null;
}

const canShare = (file: File): boolean => typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });

interface ShareCardProps {
  /** `null` : fermé. */
  content: CardContent | null;
  onClose: () => void;
}

export function ShareCard({ content, onClose }: ShareCardProps) {
  const id = useId();
  const [style, setStyle] = useState<CardStyle>("painting");
  const [message, setMessage] = useState("");
  const [refused, setRefused] = useState(false);
  if (content === null && (message !== "" || refused)) {
    setMessage("");
    setRefused(false);
  }
  const card = useCard(content, style);
  const file = card?.file ?? null;
  const shareable = file !== null && !refused && canShare(file);

  const share = async () => {
    if (!file) return;
    try {
      await navigator.share({ files: [file] });
      onClose();
    } catch (reason) {
      // Panneau refermé sans choisir : ce n'est pas un échec.
      if ((reason as { name?: unknown } | null)?.name === "AbortError") return;
      setRefused(true);
      setMessage("Le partage ne s’est pas ouvert. Enregistrez l’image, puis envoyez-la.");
    }
  };
  const save = () => {
    if (!card || !file) return;
    const link = document.createElement("a");
    link.href = card.url;
    link.download = file.name;
    link.click();
    setMessage("Image enregistrée.");
  };
  const copy = async () => {
    if (!content) return;
    try {
      await navigator.clipboard.writeText(`${content.text}\n${content.label}, Louis Segond 1910`);
      setMessage("Texte copié.");
    } catch {
      setMessage("Cet appareil refuse la copie.");
    }
  };

  return (
    <Dialog open={content !== null} onClose={onClose} labelledBy={id}>
      <h2 id={id} className={styles.shareTitle} tabIndex={-1}>
        Partager {content?.label}
      </h2>
      <div className={styles.preview}>
        {card?.file && <img src={card.url} alt={`Image avec le texte de ${content?.label ?? ""}`} />}
        {card && !card.file && <p>L’image n’a pas pu être créée. Vous pouvez copier le texte.</p>}
      </div>
      <div className={styles.cardStyles}>
        <Pills label="Style de l’image" options={STYLES} value={style} onChange={setStyle} />
      </div>
      <div className={styles.shareActions}>
        <Button variant="primary" disabled={!file} onClick={shareable ? () => void share() : save}>
          {shareable || !file ? "Partager l’image" : "Enregistrer l’image"}
        </Button>
        <Button onClick={() => void copy()}>Copier le texte</Button>
      </div>
      <p className={styles.message} role="status">
        {message}
      </p>
    </Dialog>
  );
}
