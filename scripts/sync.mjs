// Refract sync for the Supernatural achievement board.
//
//   node scripts/sync.mjs fetch   Needs PERSON (for example ANDI) and REFRACT_KEY.
//                                 Writes out/<id>.json.
//   node scripts/sync.mjs build   Builds the site in _site/: index.html, and in
//                                 _site/progress/ one file per person and index.json.
//
// Privacy: the files hold no dates or times, only episodes and counts
// (such as how often an episode was watched again), and the logs show no counts.
// So nobody can see from the site or the repository when someone watched.
import { copyFile, mkdir, readFile, readdir, writeFile } from "node:fs/promises";

const API = "https://getrefract.app/v1/history/episodes";
const TMDB = 1622; // Supernatural
const RUNTIME = 42; // minutes, when Refract has no runtime for an episode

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

async function fetchProgress(key) {
  const seen = new Map();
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
        seen.set(`${w.episode.season}-${w.episode.number}`, {
          runtime: w.runtime_minutes || RUNTIME,
          rewatches: w.rewatch_count || 0,
        });
      }
    }
    cursor = page.has_more ? page.next_cursor : null;
  } while (cursor);

  let minutes = 0, rewatches = 0, rewatchMinutes = 0;
  const again = {}; // episode -> how often it was watched again
  for (const [ep, { runtime, rewatches: r }] of seen) {
    minutes += runtime;
    rewatches += r;
    rewatchMinutes += runtime * r;
    if (r > 0) again[ep] = r;
  }
  return { episodes: [...seen.keys()].sort(byEpisode), minutes, rewatches, rewatchMinutes, again };
}

async function fetchOne() {
  const person = (process.env.PERSON || "").trim();
  const key = (process.env.REFRACT_KEY || "").trim();
  if (!person) throw new Error("PERSON is missing.");
  if (!key) throw new Error(`The secret REFRACT_KEY_${person} is missing.`);
  if (!key.startsWith("rfk_")) throw new Error(`The secret REFRACT_KEY_${person} does not start with rfk_.`);
  const progress = await fetchProgress(key);
  await mkdir("out", { recursive: true });
  await writeFile(`out/${toId(person)}.json`, JSON.stringify(progress) + "\n");
  console.log(`${toName(person)}: done.`);
}

// The state that is live now, for a person whose fetch failed.
async function liveState(id) {
  const base = process.env.SITE_URL;
  if (!base) return null;
  try {
    const res = await fetch(new URL(`progress/${id}.json`, base), { cache: "no-store" });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

async function build() {
  const people = await readJson("people.json", []);
  await mkdir("_site/progress", { recursive: true });
  await copyFile("index.html", "_site/index.html");
  let fetched = [];
  try {
    fetched = await readdir("out");
  } catch {}
  const index = [];
  for (const raw of people) {
    const id = toId(raw);
    let state = fetched.includes(`${id}.json`) ? await readJson(`out/${id}.json`, null) : null;
    if (!state) {
      state = await liveState(id);
      console.log(`${toName(raw)}: no new data, ${state ? "keeping the live state" : "no live state"}.`);
    }
    if (!state) continue;
    await writeFile(`_site/progress/${id}.json`, JSON.stringify(state) + "\n");
    index.push({ id, name: toName(raw), episodes: state.episodes.length });
  }
  await writeFile("_site/progress/index.json", JSON.stringify({ people: index }) + "\n");
}

const mode = process.argv[2];
try {
  if (mode === "fetch") await fetchOne();
  else if (mode === "build") await build();
  else throw new Error("Use: node scripts/sync.mjs fetch|build");
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
