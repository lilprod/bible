import { useState } from "react";
import { catalog } from "../data";
import { downloads, run } from "../app/services";
import { removalText } from "../app/texts";
import type { Book } from "../types";
import { ConfirmDialog, summarizeBook } from "../ui";

/** Suppression d'un livre, toujours confirmée, avec la place libérée. */
export function useRemoval() {
  const [target, setTarget] = useState<{ book: Book; bytes: number; open: boolean } | null>(null);
  const ask = (book: Book) =>
    setTarget({ book, bytes: summarizeBook(book, downloads.getSnapshot().chapters).receivedBytes, open: true });
  const close = () => setTarget((old) => old && { ...old, open: false });
  const text = removalText(target?.book.name ?? "ce livre", target?.bytes ?? 0);
  const dialog = (
    <ConfirmDialog
      open={target?.open ?? false}
      title={text.title}
      text={text.text}
      confirmLabel="Supprimer"
      onCancel={close}
      onConfirm={() => {
        close();
        if (target) void run("remove", () => downloads.remove(catalog.chaptersOf(target.book.id)));
      }}
    />
  );
  return { ask, dialog };
}
