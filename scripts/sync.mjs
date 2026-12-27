// Fetches the watched Supernatural episodes from Refract for each person
// and writes progress/<id>.json and progress/index.json.
// Each person is a repository secret REFRACT_KEY_<NAME>, holding a personal
// Refract key with the history:read scope. <NAME> becomes the person's id and name.
import { mkdir, readFile, writeFile } from "node:fs/promises";

const API = "https://getrefract.app/v1/history/episodes";
const TMDB = 1622; // Supernatural
const DIR = "progress";
const PREFIX = "REFRACT_KEY_";

let secrets = {};
try {
  secrets = JSON.parse(process.env.ALL_SECRETS || "{}");
} catch {
  console.error("ALL_SECRETS is not valid JSON.");
  process.exit(1);
}

const people = Object.keys(secrets)
  .filter((k) => k.startsWith(PREFIX) && k.length > PREFIX.length)
  .sort()
  .map((k) => {
    const raw = k.slice(PREFIX.length);
    const id = raw.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const name = raw
      .split("_")
      .filter(Boolean)
      .map((w) => w[0] + w.slice(1).toLowerCase())
      .join(" ");
    return { id, name, key: String(secrets[k]).trim() };
  });

if (!people.length) {
  console.error(`No secret named ${PREFIX}<NAME> found.`);
  process.exit(1);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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
  return [...seen].sort((a, b) => {
    const [as, ae] = a.split("-").map(Number);
    const [bs, be] = b.split("-").map(Number);
    return as - bs || ae - be;
  });
}

async function readJson(path, fallback) {
  try {
    return JSON.parse(await readFile(path, "utf8"));
  } catch {
    return fallback;
  }
}

await mkdir(DIR, { recursive: true });
const oldIndex = await readJson(`${DIR}/index.json`, { people: [] });
const index = [];
let failed = 0;

for (const p of people) {
  if (!p.key.startsWith("rfk_")) {
    console.error(`${p.name}: the key does not start with rfk_.`);
    failed++;
    continue;
  }
  try {
    const episodes = await fetchEpisodes(p.key);
    const file = `${DIR}/${p.id}.json`;
    const old = await readJson(file, { episodes: [] });
    if (JSON.stringify(old.episodes) !== JSON.stringify(episodes)) {
      await writeFile(file, JSON.stringify({ updated: new Date().toISOString(), episodes }, null, 1) + "\n");
      console.log(`${p.name}: ${episodes.length} episodes (before: ${old.episodes?.length ?? 0}).`);
    } else {
      console.log(`${p.name}: no change, ${episodes.length} episodes.`);
    }
    index.push({ id: p.id, name: p.name, episodes: episodes.length });
  } catch (e) {
    console.error(`${p.name}: ${e.message}`);
    failed++;
    // Keep the last known entry, so a person does not disappear from the board.
    const prev = oldIndex.people?.find((x) => x.id === p.id);
    if (prev) index.push(prev);
  }
}

if (JSON.stringify(oldIndex.people) !== JSON.stringify(index)) {
  await writeFile(`${DIR}/index.json`, JSON.stringify({ people: index }, null, 1) + "\n");
}
if (failed === people.length) process.exit(1);
