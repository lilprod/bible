import { useState, useSyncExternalStore } from "react";
import { useDatabase, useOnline, usePaused, usePlayer, useStatuses, useToday } from "../app/hooks";
import { describeRefs, planChoice, planDays, PLANS, planStatus, secondsOf, startPlan, stopPlan, type PlanId, type PlanStatus } from "../app/plans";
import { progress } from "../app/progress";
import { commandFor } from "../app/selectors";
import { downloads, playChapter, run } from "../app/services";
import { catalog } from "../data";
import { Button, ChoiceDialog, ConfirmDialog, formatBytes, formatDuration, ProgressBar, Section, StatusLabel } from "../ui";
import styles from "./PlanSection.module.css";

const OPTIONS = PLANS.map((plan) => ({
  value: plan.id as PlanId | "stop",
  label: plan.name,
  note: `${formatDuration(secondsOf(planDays(plan).flat()) / plan.days)} par jour`,
}));

function WeekDownload({ status }: { status: PlanStatus }) {
  const chapters = useStatuses();
  const online = useOnline();
  const database = useDatabase();
  const paused = usePaused();
  const state = (ref: PlanStatus["week"][number]) => chapters.get(catalog.toKey(ref))?.status;
  const missing = status.week.filter((ref) => state(ref) === undefined || state(ref) === "failed");
  if (database === "unavailable" || status.week.length === 0) return null;
  if (missing.length === 0) {
    const ready = status.week.every((ref) => state(ref) === "ready");
    return (
      <p className={styles.note}>
        <StatusLabel status={ready ? "ready" : paused ? "queued" : "downloading"} progress={0.4}>
          {ready ? "Les 7 prochains jours sont disponibles hors ligne" : `Téléchargement des 7 prochains jours${paused ? " en pause" : ""}`}
        </StatusLabel>
      </p>
    );
  }
  const bytes = missing.reduce((sum, ref) => sum + catalog.sizeOf(ref), 0);
  return (
    <Button variant="quiet" className={styles.week} disabled={!online} onClick={() => void run("download", () => downloads.enqueue(missing))}>
      Télécharger les 7 prochains jours, {formatBytes(bytes)}
    </Button>
  );
}

function Today({ status }: { status: PlanStatus }) {
  const { plan, day, portion, heard, next, doneToday, finish } = status;
  const command = usePlayer((s) => (next ? commandFor(s, next) : "open"));
  if (!next) return <p className={styles.lead}>{plan.name} : c’est terminé. Vous pouvez choisir un autre plan.</p>;
  const label =
    command === "pause" ? "Pause" : doneToday && heard === 0 ? `Continuer avec le jour ${day}` : heard > 0 || command === "play" ? "Reprendre la portion" : "Écouter la portion du jour";
  return (
    <>
      <p className={styles.note}>
        {plan.name}, jour {day} sur {plan.days}
      </p>
      <ProgressBar value={(day - 1 + heard / portion.length) / plan.days} label={`Avancement du plan : ${plan.name}`} />
      {doneToday && heard === 0 && <p className={styles.lead}>C’est fait pour aujourd’hui.</p>}
      <p className={doneToday && heard === 0 ? styles.note : styles.lead}>
        {doneToday && heard === 0 && "Ensuite : "}
        {describeRefs(portion)}
      </p>
      <p className={styles.note}>
        {formatDuration(secondsOf(portion))}
        {heard > 0 && `, ${heard} sur ${portion.length} déjà écouté${heard > 1 ? "s" : ""}`}. Fin du plan le{" "}
        {finish.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}, à une portion par jour.
      </p>
      <div className={styles.actions}>
        {/* Directement dans le geste, pour que Safari accepte le son. */}
        <Button wide onClick={() => playChapter(next)}>
          {label}
        </Button>
        <WeekDownload status={status} />
      </div>
    </>
  );
}

export function PlanSection() {
  const choice = useSyncExternalStore(planChoice.subscribe, planChoice.get);
  const heard = useSyncExternalStore(progress.subscribe, progress.get);
  useToday();
  const [open, setOpen] = useState(false);
  const [asked, setAsked] = useState<{ value: PlanId | "stop"; open: boolean } | null>(null);
  const status = choice && planStatus(choice, heard, new Date());
  const running = status !== null && status.next !== null;

  const apply = (value: PlanId | "stop") => (value === "stop" ? stopPlan() : startPlan(value));
  const choose = (value: PlanId | "stop") => {
    if (value === choice?.id && running) return;
    // Rien à perdre avant d'avoir commencé : pas de question inutile.
    if (running && (status.day > 1 || status.heard > 0)) setAsked({ value, open: true });
    else apply(value);
  };
  const close = () => setAsked((old) => old && { ...old, open: false });

  return (
    <>
      <Section
        title="Plan d’écoute"
        aside={
          <Button variant="quiet" onClick={() => setOpen(true)}>
            {status ? "Changer" : "Choisir"}
            <span className="sr-only">{status ? " de plan d’écoute" : " un plan d’écoute"}</span>
          </Button>
        }
      >
        {status ? <Today status={status} /> : <p className={styles.note}>Une portion par jour, à votre rythme.</p>}
      </Section>
      <ChoiceDialog
        open={open}
        title="Plan d’écoute"
        intro="Chaque jour, une portion de durée semblable. Un jour manqué ne crée pas de retard."
        options={choice ? [...OPTIONS, { value: "stop" as const, label: "Arrêter le plan" }] : OPTIONS}
        stacked
        value={choice?.id ?? null}
        onChoose={choose}
        onClose={() => setOpen(false)}
      />
      <ConfirmDialog
        open={asked?.open ?? false}
        title={asked?.value === "stop" ? "Arrêter ce plan ?" : "Changer de plan ?"}
        text={`${asked?.value === "stop" ? "Votre avancement dans le plan sera perdu." : "Le nouveau plan commence au jour 1."} Vos chapitres écoutés restent notés.`}
        confirmLabel={asked?.value === "stop" ? "Arrêter" : "Changer"}
        onCancel={close}
        onConfirm={() => {
          close();
          if (asked) apply(asked.value);
        }}
      />
    </>
  );
}
