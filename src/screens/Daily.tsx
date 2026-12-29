import { usePlayer, useToday } from "../app/hooks";
import { commandFor } from "../app/selectors";
import { playChapter } from "../app/services";
import { catalog, chapterCover, chapterOfDay, storyAt } from "../data";
import { Button, Feature, formatDuration, PauseIcon, PlayIcon, Section } from "../ui";

export function Daily() {
  const ref = chapterOfDay(new Date(useToday()));
  const active = usePlayer((s) => commandFor(s, ref) === "pause");
  const label = catalog.label(ref);
  const story = storyAt(ref)?.title;
  return (
    <Section title="Le chapitre du jour">
      <Feature cover={chapterCover(ref)} title={story ?? label} detail={`${story === undefined ? "" : `${label}, `}${formatDuration(catalog.durationOf(ref))}`}>
        <Button variant="primary" icon={active ? <PauseIcon /> : <PlayIcon />} onClick={() => playChapter(ref)}>
          {active ? "Pause" : `Écouter ${label}`}
        </Button>
      </Feature>
    </Section>
  );
}
