import { beforeEach, describe, expect, it } from "vitest";
import { catalog } from "../data";
import type { PlayerSnapshot } from "../types";
import { clearHistory, createHistoryKeeper, dayKey, groupRecents, listeningDays, listeningStats, parseDays, parseRecents, recents, remember } from "./history";
import { finishedBooks, RELEASES } from "./news";

const START = new Date(2026, 11, 29, 10).getTime();
const today = dayKey(new Date(START));
const snap = (chapter: number, positionSeconds: number, change: Partial<PlayerSnapshot> = {}): PlayerSnapshot => ({
  current: { book: 8, chapter },
  status: "playing",
  error: null,
  positionSeconds,
  durationSeconds: catalog.durationOf({ book: 8, chapter }),
  rate: 1,
  autoAdvance: true,
  sleepTimer: null,
  sleepAt: null,
  ...change,
});

beforeEach(clearHistory);

describe("temps d'écoute", () => {
  it("compte le temps où le son avance, et l'écrit à la pause", () => {
    const keeper = createHistoryKeeper();
    keeper.observe(snap(1, 0), START);
    for (let s = 1; s <= 12; s += 1) keeper.observe(snap(1, s), START + s * 1000);
    expect(listeningDays.get()).toEqual({});
    keeper.observe(snap(1, 12, { status: "paused" }), START + 12_000);
    expect(listeningDays.get()).toEqual({ [today]: 12 });
    keeper.observe(snap(1, 12, { status: "paused" }), START + 900_000);
    expect(listeningDays.get()).toEqual({ [today]: 12 });
  });

  it("ne compte ni les sauts ni l'attente du réseau, et tient compte de la vitesse", () => {
    const keeper = createHistoryKeeper();
    keeper.observe(snap(1, 0, { rate: 2 }), START);
    keeper.observe(snap(1, 20, { rate: 2 }), START + 10_000); // 10 s à vitesse 2
    keeper.observe(snap(1, 80, { rate: 2 }), START + 10_000); // saut
    keeper.observe(snap(1, 80, { rate: 2 }), START + 40_000); // attente
    keeper.observe(snap(1, 80, { status: "paused", rate: 2 }), START + 40_000);
    expect(listeningDays.get()).toEqual({ [today]: 10 });
  });

  it("retient la place du chapitre quitté, et repart du début s'il est fini", () => {
    const keeper = createHistoryKeeper();
    keeper.observe(snap(1, 40), START);
    keeper.observe(snap(2, 0), START + 1000);
    expect(recents.get()).toMatchObject([{ ref: { chapter: 2 }, seconds: 0 }, { ref: { chapter: 1 }, seconds: 41 }]);
    keeper.observe(snap(2, catalog.durationOf({ book: 8, chapter: 2 }) - 1), START + 1000);
    keeper.observe(snap(3, 0), START + 2000);
    expect(recents.get().map(({ ref, seconds }) => [ref.chapter, seconds])).toEqual([[3, 0], [2, 0], [1, 41]]);
  });

  it("ignore ce qui est abîmé dans le stockage", () => {
    expect(parseRecents([{ ref: { book: 99, chapter: 1 }, at: 1, seconds: 0 }, null, { ref: { book: 8, chapter: 1 }, at: 1, seconds: 3 }])).toHaveLength(1);
    expect(parseRecents("x")).toEqual([]);
    expect(parseDays({ "2026-12-29": 5, autre: 3, "2026-12-28": "x" })).toEqual({ "2026-12-29": 5 });
  });
});

describe("statistiques", () => {
  const now = new Date(2027, 0, 2, 9);
  it("suit les 7 derniers jours à travers un changement d'année, et compte les jours d'au moins une minute", () => {
    const stats = listeningStats({ "2026-12-30": 600, "2026-12-31": 600, "2027-01-01": 600, "2026-12-01": 30 }, now);
    expect(stats).toMatchObject({ activeDays: 3, weekSeconds: 1800, totalSeconds: 1830, since: new Date(2026, 11, 1) });
    expect(stats.week.map((day) => day.seconds)).toEqual([0, 0, 0, 600, 600, 600, 0]);
    expect(listeningStats({}, now)).toMatchObject({ activeDays: 0, since: null });
  });
});

describe("listes du menu", () => {
  it("groupe les écoutes par jour", () => {
    for (const [chapter, days] of [[1, 30], [2, 3], [3, 1], [4, 0]] as const) remember({ book: 8, chapter }, 0, START - days * 86_400_000);
    expect(groupRecents(recents.get(), new Date(START)).map(({ title }) => title)).toEqual(["Aujourd’hui", "Hier", "Ces 7 derniers jours", "Plus tôt"]);
  });

  it("date un livre fini de son dernier chapitre", () => {
    expect(finishedBooks({ "8/1": 1, "8/2": 2, "8/3": 9 })).toEqual([]);
    expect(finishedBooks({ "8/1": 1, "8/2": 2, "8/3": 9, "8/4": 5 })).toMatchObject([{ title: "Ruth écouté en entier", date: new Date(9000) }]);
  });

  it("classe les nouveautés de la plus récente à la plus ancienne", () => {
    const dates = RELEASES.map(({ date }) => date.getTime());
    expect(dates).toEqual([...dates].sort((a, b) => b - a));
    expect(new Set(RELEASES.map(({ id }) => id)).size).toBe(RELEASES.length);
  });
});
