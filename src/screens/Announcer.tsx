import { useEffect, useState } from "react";
import { announcements, listedBooks } from "../app/selectors";
import { downloads } from "../app/services";

/** Annonce polie des fins, échecs et suppressions, sur tous les écrans. */
export function Announcer() {
  const [message, setMessage] = useState("");
  useEffect(() => {
    let chapters = downloads.getSnapshot().chapters;
    let before = listedBooks(chapters);
    return downloads.subscribe(() => {
      const next = downloads.getSnapshot().chapters;
      if (next === chapters) return;
      chapters = next;
      const after = listedBooks(next);
      const messages = announcements(before, after);
      before = after;
      if (messages.length > 0) setMessage(messages.join(" "));
    });
  }, []);
  return (
    <p className="sr-only" role="status" data-annonce="">
      {message}
    </p>
  );
}
