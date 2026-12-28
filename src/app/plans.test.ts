import { beforeEach, describe, expect, it, vi } from "vitest";
import { catalog } from "../data";
import type { ChapterRef, PlayerSnapshot } from "../types";
import { canMark, describeRefs, parsePlan, planDays, PLANS, planStatus, secondsOf, splitIntoDays, type PlanId } from "./plans";
import { createListenTracker, markListened, parseProgress, progress, type Progress } from "./progress";

const plan = (id: PlanId) => PLANS.find((item) => item.id === id) ?? PLANS[0];
const heard = (refs: readonly ChapterRef[], at: number): Progress =>
  Object.fromEntries(refs.map((ref) => [catalog.toKey(ref), at]));

describe("découpage en jours", () => {
  it("garde l'ordre, sans jour vide ni chapitre oublié", () => {
    expect(splitIntoDays([5, 5, 5, 5], 2)).toEqual([[0, 2], [2, 4]]);
    expect(splitIntoDays([100, 1, 1], 3)).toEqual([[0, 1], [1, 2], [2, 3]]);
    expect(splitIntoDays([1, 1], 5)).toHaveLength(2);
  });

  it.each(PLANS)("$name : tous les chapitres, dans l'ordre, en portions équilibrées", (item) => {
    const days = planDays(item);
    expect(days).toHaveLength(item.days);
    const all = catalog.books.filter(({ id }) => id >= item.from && id <= item.to).flatMap(({ id }) => catalog.chaptersOf(id));
    expect(days.flat()).toEqual(all);
    const average = secondsOf(all) / item.days;
    const longest = Math.max(...all.map((ref) => catalog.durationOf(ref)));
    for (const day of days) {
      expect(day.length).toBeGreaterThan(0);
      expect(secondsOf(day)).toBeLessThanOrEqual(Math.max(longest, average * 2));
    }
  });
});

describe("avancement d'un plan", () => {
  const now = new Date(2026, 11, 28, 20);
  const seconds = Math.floor(now.getTime() / 1000);
  const choice = { id: "evangiles", startedAt: seconds - 5 * 86_400 } as const;
  const days = planDays(plan("evangiles"));
  const [first = [], second = []] = days;

  it("commence au jour 1 et ignore ce qui a été écouté avant", () => {
    const status = planStatus(choice, heard(first, choice.startedAt - 1), now);
    expect(status).toMatchObject({ day: 1, heard: 0, doneToday: false, next: { book: 40, chapter: 1 } });
    expect(status?.finish.toDateString()).toBe(new Date(2026, 11, 28 + 29).toDateString());
  });

  it("passe au jour suivant et sait si la portion du jour est faite", () => {
    expect(planStatus(choice, heard(first, seconds), now)).toMatchObject({ day: 2, doneToday: true, next: second[0] });
    const yesterday = planStatus(choice, heard(first, seconds - 86_400), now);
    expect(yesterday).toMatchObject({ day: 2, doneToday: false });
    expect(yesterday?.finish.toDateString()).toBe(new Date(2026, 11, 28 + 28).toDateString());
  });

  it("compte une portion finie dans le désordre", () => {
    const status = planStatus(choice, heard(second, seconds), now);
    expect(status).toMatchObject({ day: 1, doneToday: true });
    expect(status?.finish.toDateString()).toBe(new Date(2026, 11, 28 + 29).toDateString());
  });

  it("propose de marquer un chapitre écouté avant le plan, pas après", () => {
    const old = heard(first, choice.startedAt - 1);
    expect(canMark(first, old, null)).toBe(false);
    expect(canMark(first, old, choice)).toBe(true);
    expect(canMark(first, heard(first, seconds), choice)).toBe(false);
    expect(canMark([{ book: 1, chapter: 1 }], { "1/1": 5 }, choice)).toBe(false);
  });

  it("réécouter pendant le plan garde la date, marquer rattrape l'ancien", () => {
    markListened([{ book: 1, chapter: 1 }], 100_000);
    markListened([{ book: 1, chapter: 1 }], 900_000, 50);
    expect(progress.get()["1/1"]).toBe(100);
    markListened([{ book: 1, chapter: 1 }], 900_000, 500);
    expect(progress.get()["1/1"]).toBe(900);
  });

  it("reconnaît un plan terminé", () => {
    expect(planStatus(choice, heard(days.flat(), seconds), now)).toMatchObject({ day: 30, portion: [], next: null, week: [] });
  });

  it("ignore un plan enregistré invalide", () => {
    for (const data of [null, 3, {}, { id: "x", startedAt: 1 }, { id: "bible" }]) expect(parsePlan(data)).toBeNull();
  });

  it("décrit une portion", () => {
    expect(describeRefs([{ book: 1, chapter: 49 }, { book: 1, chapter: 50 }, { book: 2, chapter: 1 }])).toBe("Genèse 49 à 50, Exode 1");
  });
});

describe("chapitres écoutés", () => {
  const onListened = vi.fn();
  let observe: ReturnType<typeof createListenTracker>;
  const at = (positionSeconds: number, change: Partial<PlayerSnapshot> = {}): PlayerSnapshot => ({
    current: { book: 43, chapter: 3 },
    status: "playing",
    error: null,
    positionSeconds,
    durationSeconds: 270,
    rate: 1,
    autoAdvance: true,
    sleepTimer: null,
    sleepAt: null,
    ...change,
  });
  beforeEach(() => {
    onListened.mockClear();
    observe = createListenTracker(onListened);
  });

  it("compte une seule fois un chapitre écouté jusqu'au bout", () => {
    observe(at(258), 0);
    observe(at(261), 3000);
    observe(at(265), 7000);
    observe(at(270, { status: "paused" }), 12_000);
    expect(onListened.mock.calls).toEqual([[{ book: 43, chapter: 3 }]]);
  });

  it("ne compte ni un saut vers la fin, ni une pause", () => {
    observe(at(20), 0);
    observe(at(265), 250);
    observe(at(265, { status: "paused" }), 500);
    observe(at(268, { status: "paused" }), 700);
    expect(onListened).not.toHaveBeenCalled();
  });

  it.each(["playing", "loading"] as const)("ne compte pas les dernières secondes jouées après un saut (%s)", (status) => {
    observe(at(20), 0);
    observe(at(262, { status }), 250);
    observe(at(262.5), 750);
    observe(at(269), 7250);
    observe(at(0, { current: { book: 43, chapter: 4 }, status: "loading" }), 8250);
    expect(onListened).not.toHaveBeenCalled();
  });

  it("compte à nouveau si on revient en arrière pour écouter la fin", () => {
    observe(at(20), 0);
    observe(at(265), 250);
    observe(at(25), 500);
    observe(at(259), 234_500);
    observe(at(261), 236_500);
    expect(onListened).toHaveBeenCalledTimes(1);
  });

  it("cumule les sauts : avancer par « +15 s » n'est pas écouter", () => {
    for (let i = 0; i <= 17; i += 1) observe(at(i * 15), i * 300);
    observe(at(262), 12_100);
    expect(onListened).not.toHaveBeenCalled();
  });

  it("suit la vitesse 2×", () => {
    for (let i = 0; i <= 27; i += 1) observe(at(i * 10, { rate: 2 }), i * 5000);
    expect(onListened).toHaveBeenCalledTimes(1);
  });

  it("tolère « +15 s » près de la fin", () => {
    observe(at(250), 0);
    observe(at(265), 100);
    observe(at(265.5), 600);
    expect(onListened).toHaveBeenCalledTimes(1);
  });

  it("ne compte pas un chapitre passé avec « suivant »", () => {
    observe(at(100), 0);
    observe(at(0, { current: { book: 43, chapter: 4 }, status: "loading" }), 250);
    expect(onListened).not.toHaveBeenCalled();
  });

  it("compte l'enchaînement même si l'écran verrouillé a tu les positions", () => {
    observe(at(100), 0);
    observe(at(0, { current: { book: 43, chapter: 4 }, status: "loading" }), 170_000);
    expect(onListened).toHaveBeenCalledWith({ book: 43, chapter: 3 });
  });

  it("ignore les données invalides", () => {
    expect(parseProgress({ "43/3": 5, "43/99": 5, x: 5, "1/1": "5" })).toEqual({ "43/3": 5 });
    expect(parseProgress([1])).toEqual({});
  });
});
