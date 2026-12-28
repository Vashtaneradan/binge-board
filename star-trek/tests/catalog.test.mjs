import test from "node:test";
import assert from "node:assert/strict";
import { SERIES } from "../data/catalog.js";
import { REVEALS } from "../data/reveals.js";
import { TAGS } from "../data/tags.js";
import { ICONS } from "../assets/icons.js";
import { SECRET_YEARS } from "../data/years.js";
import {
  ALL, EPISODE_IDS, MINUTES, RANKS, SEASONS, TIMELINE, TOTAL,
  againOf, expand, filterTimeline, goalOf, isOpen, isSecret, marksOf, nextUp, rankOf, tagsOf, yearOf,
} from "../assets/progress.js";
import { decode } from "../scripts/reveals.mjs";

test("expand reads ranges with gaps", () => {
  assert.deepEqual(expand("1,3-5"), [1, 3, 4, 5]);
  assert.deepEqual(expand("7"), [7]);
});

test("all ids are unique", () => {
  assert.equal(new Set(EPISODE_IDS).size, EPISODE_IDS.length);
  assert.equal(new Set(ALL.map((a) => a.id)).size, ALL.length);
  assert.equal(new Set(SERIES.map((s) => s.tmdb)).size, SERIES.length);
});

test("each achievement needs only episodes and films that exist", () => {
  for (const achievement of ALL) {
    assert.ok(achievement.needs.length > 0, achievement.id);
    assert.equal(new Set(achievement.needs).size, achievement.needs.length, achievement.id);
    for (const id of achievement.needs) assert.ok(MINUTES.has(id), `${achievement.id} needs ${id}`);
  }
});

test("each season has a plausible runtime", () => {
  for (const season of SEASONS) {
    const average = season.minutes / season.episodes.length;
    assert.ok(average > 5 && average < 75, `${season.id}: ${average}`);
  }
});

test("each card has an icon and a readable reveal", () => {
  for (const { id, icon, kind } of ALL) {
    if (kind === "season") continue;
    assert.ok(ICONS[icon], `${id} has the unknown icon ${icon}`);
    const reveal = decode(REVEALS[id]);
    assert.ok(reveal.text, id);
    if (kind === "episode") assert.ok(reveal.title, id);
  }
  const ids = new Set([...ALL, ...TAGS.flatMap((tag) => tag.ids.map((id) => ({ id })))].map(({ id }) => id));
  for (const id of Object.keys(REVEALS)) assert.ok(ids.has(id), `${id} has no achievement and no mark`);
});

test("a season with a gap in its numbers opens when all its episodes are seen", () => {
  const season = ALL.find((a) => a.id === "S-ENT-1");
  assert.ok(!season.needs.includes("ENT-1-2"));
  assert.equal(isOpen(season, new Set(season.needs)), true);
  assert.equal(isOpen(season, new Set(season.needs.slice(1))), false);
});

test("a rewatch counts only when all parts were watched again", () => {
  const mission = ALL.find((a) => a.id === "M-06");
  const [first, ...rest] = mission.needs;
  const again = Object.fromEntries(rest.map((id) => [id, 2]));
  assert.equal(againOf(mission, again), 0);
  assert.equal(againOf(mission, { ...again, [first]: 1 }), 1);
});

test("a mission with a count opens before all its stories are seen", () => {
  const mission = ALL.find((a) => a.id === "M-13");
  assert.equal(goalOf(mission), 10);
  assert.equal(isOpen(mission, new Set(mission.needs.slice(0, 9))), false);
  assert.equal(isOpen(mission, new Set(mission.needs.slice(-10))), true);
  const again = Object.fromEntries(mission.needs.slice(0, 10).map((id, i) => [id, i + 1]));
  assert.equal(againOf(mission, again), 1);
  assert.equal(againOf(mission, { ...again, [mission.needs[0]]: 0 }), 0);
  for (const { id, needs, count } of ALL) assert.ok(count === undefined || count < needs.length, id);
});

test("the extra marks use only episodes and films that exist", () => {
  for (const tag of TAGS) {
    assert.equal(new Set(tag.ids).size, tag.ids.length, tag.id);
    for (const id of tag.ids) assert.ok(MINUTES.has(id), `${tag.id}: ${id}`);
  }
  assert.deepEqual(tagsOf("DS9-5-6").map((tag) => tag.id), ["time", "cross"]);
  assert.deepEqual(tagsOf("TOS-1-1"), []);
});

test("each time travel has a year and each crossover has guests", () => {
  for (const tag of TAGS.filter((entry) => entry.noted)) {
    for (const id of tag.ids) assert.ok(decode(REVEALS[id] ?? "e30=")[tag.id], `${tag.id}: ${id} has no note`);
  }
  for (const [id, text] of Object.entries(REVEALS)) {
    for (const tag of TAGS) if (decode(text)[tag.id]) assert.ok(tag.ids.includes(id), `${id} is not marked as ${tag.id}`);
  }
});

test("a mark that is a spoiler stays hidden until the story was seen", () => {
  for (const tag of TAGS) for (const id of tag.secret ?? []) assert.ok(tag.ids.includes(id), `${tag.id}: ${id}`);
  assert.deepEqual(marksOf("DIS-1-10", new Set()), []);
  assert.deepEqual(marksOf("DIS-1-10", new Set(["DIS-1-10"])).map((tag) => tag.id), ["mirror"]);
});

test("the timeline has each episode and each film one time", () => {
  for (const id of MINUTES.keys()) assert.ok(yearOf(id), `${id} has no year`);
  const ids = TIMELINE.flatMap((era) => era.years.flatMap((year) => year.ids));
  assert.equal(ids.length, TOTAL);
  assert.equal(new Set(ids).size, TOTAL);
});

test("a filtered timeline has only the matching stories and no empty years", () => {
  const ids = new Set(["VOY-3-8", "VOY-3-9", "DS9-5-6", "F-13475"]);
  const eras = filterTimeline((id) => ids.has(id));
  assert.deepEqual(eras.map((era) => era.name), ["24. Jahrhundert", "Kelvin"]);
  assert.deepEqual(eras.map((era) => era.years.map((year) => [year.year, year.ids.length])), [[[2373, 3]], [[2258, 1]]]);
  assert.deepEqual(filterTimeline(() => false), []);
  assert.equal(TIMELINE.flatMap((era) => era.years.flatMap((year) => year.ids)).length, TOTAL);
});

test("the year of a season can stay secret", () => {
  for (const start of SECRET_YEARS) assert.ok(EPISODE_IDS.some((id) => id.startsWith(start)), start);
  const part = { id: "DIS-3", ids: ["DIS-3-2"] };
  assert.equal(isSecret(part, new Set(["DIS-2-14"])), true);
  assert.equal(isSecret(part, new Set(["DIS-3-1"])), false);
  assert.equal(isSecret({ id: "TOS-1", ids: ["TOS-1-1"] }, new Set()), false);
});

test("a card with the category of a mark also has the mark", () => {
  for (const { id, category } of ALL) {
    const tag = TAGS.find((entry) => entry.name === category);
    if (tag) assert.ok(tag.ids.includes(id), `${id} is not marked as ${category}`);
  }
});

test("ranks go from nothing seen to everything seen", () => {
  assert.equal(rankOf(0), 0);
  assert.equal(RANKS[rankOf(1)].name, "Kadett");
  assert.equal(RANKS[rankOf(TOTAL - 1)].name, "Captain");
  assert.equal(RANKS[rankOf(TOTAL)].name, "Admiral");
});

test("the next achievement comes from a series in progress", () => {
  assert.deepEqual(nextUp(new Set()).map((a) => a.id), ["TOS-1-1"]);
  assert.deepEqual(nextUp(new Set(["VOY-1-1"])).map((a) => a.id), ["VOY-2-15"]);
  assert.deepEqual(nextUp(new Set(MINUTES.keys())), []);
});
