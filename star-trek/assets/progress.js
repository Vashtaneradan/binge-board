// The rules of the board: what exists, what counts, and what is open.
// This file has no access to the page, so the tests can use it in Node.
import { SERIES, FILMS } from "../data/catalog.js";
import { ACHIEVEMENTS, MISSIONS } from "../data/achievements.js";
import { TAGS } from "../data/tags.js";
import { ERAS, FILM_YEARS, SEASON_YEARS, SECRET_YEARS } from "../data/years.js";

// "1,3-5" becomes [1, 3, 4, 5].
export const expand = (ranges) =>
  ranges.split(",").flatMap((range) => {
    const [from, to = from] = range.split("-").map(Number);
    return Array.from({ length: to - from + 1 }, (_, i) => from + i);
  });

export const FILM_IDS = FILMS.map((film) => `F-${film.tmdb}`);

// One entry for each season, with the ids of its episodes.
export const SEASONS = SERIES.flatMap((series) =>
  series.seasons.map((season) => ({
    id: `S-${series.id}-${season.number}`,
    series: series.id,
    number: season.number,
    episodes: expand(season.episodes).map((number) => `${series.id}-${season.number}-${number}`),
    minutes: season.minutes,
  })),
);

export const episodesOf = (seriesId) =>
  SEASONS.filter((season) => season.series === seriesId).flatMap((season) => season.episodes);

export const EPISODE_IDS = SEASONS.flatMap((season) => season.episodes);

// The runtime in minutes of each episode and film.
export const MINUTES = new Map([
  ...SEASONS.flatMap((s) => s.episodes.map((id) => [id, s.minutes / s.episodes.length])),
  ...FILMS.map((film) => [`F-${film.tmdb}`, film.minutes]),
]);

// Every achievement, with the list of the episodes and films that it needs.
export const ALL = [
  ...ACHIEVEMENTS.map(([id, category, icon, name]) => ({
    id, category, icon, name, needs: [id],
    kind: id.startsWith("F-") ? "film" : "episode",
    group: id.startsWith("F-") ? "FILM" : id.split("-")[0],
  })),
  ...SEASONS.map((season) => ({
    id: season.id, category: "Staffel", name: `Staffel ${season.number} komplett`,
    needs: season.episodes, kind: "season", group: season.series,
  })),
  ...SERIES.map((series) => ({
    id: `C-${series.id}`, category: "Serie", icon: "medal", name: `${series.name} komplett`,
    needs: episodesOf(series.id), kind: "series", group: series.id, running: Boolean(series.running),
  })),
  ...MISSIONS.map((mission) => ({
    ...mission, category: "Mission", kind: "mission", group: "MISSION",
  })),
];

// The extra marks of an episode or a film, for example time travel.
const TAGS_OF = new Map([...MINUTES.keys()].map((id) => [id, TAGS.filter((tag) => tag.ids.includes(id))]));
export const tagsOf = (id) => TAGS_OF.get(id) ?? [];
// Some marks are spoilers. They stay hidden until the story was seen.
export const marksOf = (id, seen) => tagsOf(id).filter((tag) => seen.has(id) || !tag.secret?.includes(id));

export const countSeen = (needs, seen) => needs.reduce((sum, id) => sum + (seen.has(id) ? 1 : 0), 0);

// How many of the needed stories open the achievement. Without "count", it is all of them.
export const goalOf = (achievement) => achievement.count ?? achievement.needs.length;
export const isOpen = (achievement, seen) => countSeen(achievement.needs, seen) >= goalOf(achievement);

// How often an achievement was reached again in a rewatch.
export const againOf = (achievement, again) =>
  achievement.needs.map((id) => again[id] || 0).sort((a, b) => b - a)[goalOf(achievement) - 1];

// The timeline: the parts, with their years, and in each year the stories of each season.
const YEAR_OF = new Map([
  ...Object.entries(SEASON_YEARS).flatMap(([season, years]) =>
    Object.entries(years).flatMap(([year, numbers]) => expand(numbers).map((number) => [`${season}-${number}`, Number(year)]))),
  ...Object.entries(FILM_YEARS).map(([tmdb, year]) => [`F-${tmdb}`, year]),
]);
export const yearOf = (id) => YEAR_OF.get(id);

const ELSEWHERE = new Set(ERAS.flatMap((era) => era.ids ?? []));
export const TIMELINE = ERAS.map((era) => {
  const years = new Map();
  for (const id of MINUTES.keys()) {
    const year = yearOf(id);
    if (era.ids ? !era.ids.includes(id) : ELSEWHERE.has(id) || year < era.from || year > era.to) continue;
    if (!years.has(year)) years.set(year, new Map());
    const parts = years.get(year);
    const key = id.startsWith("F-") ? id : id.split("-").slice(0, 2).join("-");
    if (!parts.has(key)) parts.set(key, []);
    parts.get(key).push(id);
  }
  return {
    name: era.name,
    years: [...years].sort(([a], [b]) => a - b).map(([year, parts]) => ({
      year, key: `${era.name} ${year}`, ids: [...parts.values()].flat(),
      parts: [...parts].map(([part, ids]) => ({ id: part, ids })),
    })),
  };
});

// The same timeline with a part of the stories. Years without a story are left out.
export const filterTimeline = (only) => TIMELINE.map((era) => ({
  ...era,
  years: era.years.map((year) => {
    const parts = year.parts.map((part) => ({ ...part, ids: part.ids.filter(only) })).filter((part) => part.ids.length);
    return { ...year, parts, ids: parts.flatMap((part) => part.ids) };
  }).filter((year) => year.parts.length),
})).filter((era) => era.years.length);

// The year of some stories is a spoiler. It stays secret until one episode of the same season is seen.
export const isSecret = (part, seen) => {
  const start = SECRET_YEARS.find((text) => part.ids[0].startsWith(text));
  return Boolean(start) && ![...seen].some((id) => id.startsWith(start));
};

export const minutesOf = (ids) => {
  let sum = 0;
  for (const id of ids) sum += MINUTES.get(id) || 0;
  return sum;
};

export const TOTAL = EPISODE_IDS.length + FILM_IDS.length;

// Share of the catalog that a rank needs, its name, and its pips (1 is full, 0 is hollow).
export const RANKS = [
  { share: 0, name: "Anwärter", pips: [] },
  { share: 0.001, name: "Kadett", pips: [0] },
  { share: 0.03, name: "Fähnrich", pips: [1] },
  { share: 0.1, name: "Lieutenant Junior Grade", pips: [1, 0] },
  { share: 0.2, name: "Lieutenant", pips: [1, 1] },
  { share: 0.35, name: "Lieutenant Commander", pips: [1, 1, 0] },
  { share: 0.5, name: "Commander", pips: [1, 1, 1] },
  { share: 0.75, name: "Captain", pips: [1, 1, 1, 1] },
  { share: 1, name: "Admiral", pips: [1, 1, 1, 1, 1] },
].map((rank) => ({ ...rank, from: Math.ceil(rank.share * TOTAL) }));

export const rankOf = (count) => RANKS.findLastIndex((rank) => count >= rank.from);

// The next achievements: the first locked one of each series that is in progress.
// If no series is in progress, it is the first locked one of the board.
export function nextUp(seen, limit = 3) {
  const single = ALL.filter((a) => a.kind === "episode" || a.kind === "film");
  const locked = (group) => single.find((a) => a.group === group && !isOpen(a, seen));
  const active = SERIES.map((series) => {
    const ids = episodesOf(series.id);
    return { id: series.id, share: countSeen(ids, seen) / ids.length };
  })
    .filter((series) => series.share > 0 && series.share < 1)
    .sort((a, b) => b.share - a.share)
    .map((series) => locked(series.id))
    .filter(Boolean);
  if (active.length) return active.slice(0, limit);
  const first = single.find((a) => !isOpen(a, seen));
  return first ? [first] : [];
}
