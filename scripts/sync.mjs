// Refract sync for the Supernatural achievement board.
//
//   node scripts/sync.mjs fetch   Needs PERSON (for example ANDI) and REFRACT_KEY.
//                                 Writes out/<id>.json with the watched episodes.
//   node scripts/sync.mjs merge   Copies changed files from out/ to progress/
//                                 and writes progress/index.json for all people in people.json.
import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";

const API = "https://getrefract.app/v1/history/episodes";
const TMDB = 1622; // Supernatural

const toId = (raw) => raw.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const toName = (raw) =>
  raw.split(/[_\s]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1).toLowerCase()).join(" ");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const readJson = async (path, fallback) => {
  try {
    return JSON.parse(await readFile(path, "utf8"));
  } catch {
    return fallback;
  }
};
const byEpisode = (a, b) => {
  const [as, ae] = a.split("-").map(Number);
  const [bs, be] = b.split("-").map(Number);
  return as - bs || ae - be;
};

async function fetchEpisodes(key) {
  const seen = new Set();
  let cursor = null;
  do {
    const url = new URL(API);
    url.searchParams.set("limit", "200");
    if (cursor) url.searchParams.set("cursor", cursor);
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${key}`, Accept: "application/json" },
    });
    if (res.status === 429) {
      await sleep((Number(res.headers.get("Retry-After")) || 10) * 1000);
      continue;
    }
    if (!res.ok) throw new Error(`Refract answered ${res.status}: ${(await res.text()).slice(0, 300)}`);
    const page = await res.json();
    for (const w of page.data ?? []) {
      if (w.show?.type === "show" && Number(w.show?.ids?.tmdb) === TMDB && w.episode?.season > 0) {
        seen.add(`${w.episode.season}-${w.episode.number}`);
      }
    }
    cursor = page.has_more ? page.next_cursor : null;
  } while (cursor);
  return [...seen].sort(byEpisode);
}

async function fetchOne() {
  const person = (process.env.PERSON || "").trim();
  const key = (process.env.REFRACT_KEY || "").trim();
  if (!person) throw new Error("PERSON is missing.");
  if (!key) throw new Error(`The secret REFRACT_KEY_${person} is missing.`);
  if (!key.startsWith("rfk_")) throw new Error(`The secret REFRACT_KEY_${person} does not start with rfk_.`);
  const episodes = await fetchEpisodes(key);
  await mkdir("out", { recursive: true });
  await writeFile(`out/${toId(person)}.json`, JSON.stringify({ episodes }) + "\n");
  console.log(`${toName(person)}: ${episodes.length} episodes.`);
}

async function merge() {
  const people = await readJson("people.json", []);
  await mkdir("progress", { recursive: true });
  let fetched = [];
  try {
    fetched = await readdir("out");
  } catch {}
  const index = [];
  for (const raw of people) {
    const id = toId(raw);
    const file = `progress/${id}.json`;
    const old = await readJson(file, null);
    let episodes = old?.episodes ?? null;
    if (fetched.includes(`${id}.json`)) {
      const now = (await readJson(`out/${id}.json`, { episodes: [] })).episodes;
      if (JSON.stringify(now) !== JSON.stringify(episodes)) {
        await writeFile(file, JSON.stringify({ updated: new Date().toISOString(), episodes: now }, null, 1) + "\n");
        console.log(`${toName(raw)}: updated to ${now.length} episodes.`);
      }
      episodes = now;
    } else {
      console.log(`${toName(raw)}: no new data, keeping the last known state.`);
    }
    if (episodes) index.push({ id, name: toName(raw), episodes: episodes.length });
  }
  const oldIndex = await readJson("progress/index.json", { people: [] });
  if (JSON.stringify(oldIndex.people) !== JSON.stringify(index)) {
    await writeFile("progress/index.json", JSON.stringify({ people: index }, null, 1) + "\n");
  }
}

const mode = process.argv[2];
try {
  if (mode === "fetch") await fetchOne();
  else if (mode === "merge") await merge();
  else throw new Error("Use: node scripts/sync.mjs fetch|merge");
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
