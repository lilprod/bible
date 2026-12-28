/** Plans d'écoute : des chapitres à la suite, coupés en jours de durée proche. */
import { catalog } from "../data";
import type { BookId, ChapterRef } from "../types";
import { createPersisted } from "./persisted";
import { markListened, toSeconds, type Progress } from "./progress";

export const PLANS = [
  { id: "bible", name: "La Bible en un an", from: 1, to: 66, days: 365 },
  { id: "nouveau", name: "Le Nouveau Testament en 90 jours", from: 40, to: 66, days: 90 },
  { id: "evangiles", name: "Les Évangiles en 30 jours", from: 40, to: 43, days: 30 },
  { id: "psaumes", name: "Les Psaumes en 30 jours", from: 19, to: 19, days: 30 },
] as const satisfies readonly { id: string; name: string; from: BookId; to: BookId; days: number }[];

export type Plan = (typeof PLANS)[number];
export type PlanId = Plan["id"];

export interface PlanChoice {
  readonly id: PlanId;
  /** En secondes. Ce qui a été écouté avant ne compte pas dans le plan. */
  readonly startedAt: number;
}

export function parsePlan(data: unknown): PlanChoice | null {
  if (typeof data !== "object" || data === null) return null;
  const { id, startedAt } = data as Record<string, unknown>;
  const plan = PLANS.find((item) => item.id === id);
  return plan && typeof startedAt === "number" && startedAt > 0 ? { id: plan.id, startedAt } : null;
}

export const planChoice = createPersisted<PlanChoice | null>("bible-audio-plan", parsePlan);

export function startPlan(id: PlanId, now = Date.now()): void {
  planChoice.update(() => ({ id, startedAt: toSeconds(now) }));
}

export function stopPlan(): void {
  planChoice.update(() => null);
}

/** Note des chapitres comme écoutés, en tenant compte du plan en cours. */
export function markHeard(refs: readonly ChapterRef[], now = Date.now()): void {
  markListened(refs, now, planChoice.get()?.startedAt);
}

/** Vrai s'il reste un chapitre jamais écouté, ou écouté avant le début du plan qui le contient. */
export function canMark(refs: readonly ChapterRef[], progress: Progress, choice: PlanChoice | null): boolean {
  const plan = PLANS.find(({ id }) => id === choice?.id);
  return refs.some((ref) => {
    const inPlan = plan !== undefined && ref.book >= plan.from && ref.book <= plan.to;
    return (progress[catalog.toKey(ref)] ?? 0) < (inPlan ? (choice?.startedAt ?? 1) : 1);
  });
}

/**
 * Coupe une suite en `days` parts non vides, dans l'ordre. Chaque part vise la moyenne de ce qui
 * reste : un long chapitre est rattrapé les jours suivants.
 */
export function splitIntoDays(weights: readonly number[], days: number): [start: number, end: number][] {
  const parts: [number, number][] = [];
  let left = weights.reduce((sum, weight) => sum + weight, 0);
  let start = 0;
  for (let remaining = Math.min(days, weights.length); remaining > 0; remaining -= 1) {
    const target = left / remaining;
    const last = weights.length - (remaining - 1);
    let end = start + 1;
    let sum = weights[start] ?? 0;
    while (end < last) {
      const next = weights[end] ?? 0;
      if (remaining > 1 && sum + next - target > target - sum) break;
      sum += next;
      end += 1;
    }
    parts.push([start, end]);
    left -= sum;
    start = end;
  }
  return parts;
}

const cache = new Map<PlanId, readonly (readonly ChapterRef[])[]>();

export function planDays(plan: Plan): readonly (readonly ChapterRef[])[] {
  let days = cache.get(plan.id);
  if (!days) {
    const refs = catalog.books.filter(({ id }) => id >= plan.from && id <= plan.to).flatMap(({ id }) => catalog.chaptersOf(id));
    days = splitIntoDays(refs.map((ref) => catalog.durationOf(ref)), plan.days).map(([start, end]) => refs.slice(start, end));
    cache.set(plan.id, days);
  }
  return days;
}

export const secondsOf = (refs: readonly ChapterRef[]): number => refs.reduce((sum, ref) => sum + catalog.durationOf(ref), 0);

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();

export interface PlanStatus {
  readonly plan: Plan;
  /** À partir de 1. Premier jour pas encore fini : un jour manqué ne crée pas de retard. */
  readonly day: number;
  /** Vide quand le plan est terminé. */
  readonly portion: readonly ChapterRef[];
  readonly heard: number;
  /** Prochain chapitre à écouter. */
  readonly next: ChapterRef | null;
  /** Une portion a été finie aujourd'hui. */
  readonly doneToday: boolean;
  /** À raison d'une portion par jour. */
  readonly finish: Date;
  /** Chapitres des 7 prochains jours, celui-ci compris. */
  readonly week: readonly ChapterRef[];
}

export function planStatus(choice: PlanChoice, progress: Progress, now: Date): PlanStatus | null {
  const plan = PLANS.find(({ id }) => id === choice.id);
  if (!plan) return null;
  const days = planDays(plan);
  const at = (ref: ChapterRef) => {
    const time = progress[catalog.toKey(ref)] ?? 0;
    return time >= choice.startedAt ? time : 0;
  };
  const found = days.findIndex((refs) => refs.some((ref) => at(ref) === 0));
  const index = found === -1 ? days.length : found;
  const portion = days[index] ?? [];
  const finished = days.filter((refs) => refs.every((ref) => at(ref) > 0));
  const doneToday = finished.some((refs) => sameDay(new Date(Math.max(...refs.map(at)) * 1000), now));
  const finish = new Date(now);
  finish.setDate(finish.getDate() + Math.max(0, days.length - finished.length - (doneToday ? 0 : 1)));
  return {
    plan,
    day: Math.min(index + 1, days.length),
    portion,
    heard: portion.filter((ref) => at(ref) > 0).length,
    next: portion.find((ref) => at(ref) === 0) ?? null,
    doneToday,
    finish,
    week: days.slice(index, index + 7).flat(),
  };
}

/** « Genèse 49 à 50, Exode 1 ». Les chapitres d'une portion se suivent toujours. */
export function describeRefs(refs: readonly ChapterRef[]): string {
  const groups: { book: BookId; first: number; last: number }[] = [];
  for (const { book, chapter } of refs) {
    const group = groups.at(-1);
    if (group?.book === book) group.last = chapter;
    else groups.push({ book, first: chapter, last: chapter });
  }
  return groups
    .map(({ book, first, last }) => `${catalog.book(book)?.name ?? ""} ${first}${last > first ? ` à ${last}` : ""}`)
    .join(", ");
}
