// Gets the watched episodes and films from Refract and builds the site.
//
//   node scripts/sync.mjs fetch   Needs PERSON (for example KANTI) and REFRACT_KEY.
//                                 Writes out/<id>.json.
//   node scripts/sync.mjs build   Writes the site to _site/, with one progress file
//                                 for each person and progress/index.json.
//
// The progress files are public. They hold only what was watched and how often.
// They hold no dates and no times, and the log shows no counts.
import { createHash } from "node:crypto";
import { cp, mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { SERIES } from "../data/catalog.js";
import { EPISODE_IDS, FILM_IDS } from "../assets/progress.js";

const API = "https://getrefract.app/v1/history/";
const SITE_FILES = ["index.html", "assets", "data"];

export const toId = (raw) => raw.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const toName = (raw) =>
  raw.split(/[_\s]+/).filter(Boolean).map((word) => word[0].toUpperCase() + word.slice(1).toLowerCase()).join(" ");

const sleep = (seconds) => new Promise((resolve) => setTimeout(resolve, seconds * 1000));

async function* readHistory(path, key) {
  let cursor = null;
  let waits = 0;
  while (true) {
    const url = new URL(path, API);
    url.searchParams.set("limit", "200");
    if (cursor) url.searchParams.set("cursor", cursor);
    const response = await fetch(url, {
      headers: { Authorization: `Bearer ${key}`, Accept: "application/json" },
    });
    if (response.status === 429 && waits < 10) {
      waits++;
      await sleep(Number(response.headers.get("Retry-After") ?? 10));
      continue;
    }
    if (!response.ok) {
      throw new Error(`Refract answered ${response.status} for ${path}: ${(await response.text()).slice(0, 300)}`);
    }
    const page = await response.json();
    yield* page.data ?? [];
    if (!page.has_more || !page.next_cursor) return;
    cursor = page.next_cursor;
  }
}

export async function fetchProgress(key) {
  const seriesByTmdb = new Map(SERIES.map((series) => [series.tmdb, series.id]));
  const plays = new Map(); // id -> how often it was watched

  for await (const watch of readHistory("episodes", key)) {
    const series = watch.show?.type === "show" && seriesByTmdb.get(Number(watch.show.ids?.tmdb));
    if (!series || !(watch.episode?.season > 0)) continue;
    plays.set(`${series}-${watch.episode.season}-${watch.episode.number}`, 1 + (watch.rewatch_count || 0));
  }
  const films = new Set(FILM_IDS);
  for await (const play of readHistory("movies", key)) {
    const id = `F-${play.movie?.ids?.tmdb}`;
    if (films.has(id)) plays.set(id, (plays.get(id) || 0) + 1);
  }

  const order = new Map([...EPISODE_IDS, ...FILM_IDS].map((id, index) => [id, index]));
  const seen = [...plays.keys()].filter((id) => order.has(id)).sort((a, b) => order.get(a) - order.get(b));
  // Refract can know a new season before the catalog does. The board shows a hint for these.
  const unknown = [...plays.keys()].filter((id) => !order.has(id)).sort();
  const again = Object.fromEntries(seen.filter((id) => plays.get(id) > 1).map((id) => [id, plays.get(id) - 1]));
  return { seen, again, unknown };
}

async function fetchPerson() {
  const person = (process.env.PERSON || "").trim();
  const key = (process.env.REFRACT_KEY || "").trim();
  if (!person) throw new Error("PERSON is missing.");
  if (!key) {
    // Without a key the board still works: visitors can mark episodes by hand.
    console.log(`::warning::The secret REFRACT_KEY_${person} is missing. The board has no progress for ${toName(person)}.`);
    return;
  }
  if (!key.startsWith("rfk_")) throw new Error(`The secret REFRACT_KEY_${person} does not start with rfk_.`);
  const progress = await fetchProgress(key);
  await mkdir("out", { recursive: true });
  await writeFile(`out/${toId(person)}.json`, JSON.stringify(progress) + "\n");
  console.log(`${toName(person)}: done.`);
}

// GitHub Pages lets browsers keep each file for 10 minutes. A version in the address of
// each script and style makes sure that a new site never uses old files.
export const addVersion = (text, version) =>
  text.replace(/((?:from|import) "\.{1,2}\/[^"]+\.js|(?:src|href)="assets\/[^"]+\.(?:js|css))"/g, `$1?v=${version}"`);

async function versionSite() {
  const files = [];
  for (const folder of ["assets", "data"]) {
    for (const name of (await readdir(`_site/${folder}`)).sort()) {
      if (/\.(js|css)$/.test(name)) files.push(`_site/${folder}/${name}`);
    }
  }
  const texts = await Promise.all(["_site/index.html", ...files].map((file) => readFile(file, "utf8")));
  const version = createHash("sha256").update(texts.join("\n")).digest("hex").slice(0, 10);
  await Promise.all(["_site/index.html", ...files].map((file, i) => writeFile(file, addVersion(texts[i], version))));
}

// If the fetch of a person fails, the site keeps the progress that is live now.
async function readLive(id) {
  if (!process.env.SITE_URL) return null;
  try {
    const response = await fetch(new URL(`progress/${id}.json`, process.env.SITE_URL), { cache: "no-store" });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

async function build() {
  await rm("_site", { recursive: true, force: true });
  await mkdir("_site/progress", { recursive: true });
  for (const file of SITE_FILES) await cp(file, `_site/${file}`, { recursive: true });
  await versionSite();

  const fetched = await readdir("out").catch(() => []);
  const people = [];
  for (const raw of JSON.parse(await readFile("people.json", "utf8"))) {
    const id = toId(raw);
    let progress = null;
    if (fetched.includes(`${id}.json`)) {
      progress = JSON.parse(await readFile(`out/${id}.json`, "utf8"));
    } else {
      progress = await readLive(id);
      console.log(`${toName(raw)}: no new progress, ${progress ? "the live progress stays" : "and no live progress"}.`);
    }
    if (progress) await writeFile(`_site/progress/${id}.json`, JSON.stringify(progress) + "\n");
    people.push({ id, name: toName(raw), seen: progress ? progress.seen.length : null });
  }
  await writeFile("_site/progress/index.json", JSON.stringify({ people }) + "\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    if (process.argv[2] === "fetch") await fetchPerson();
    else if (process.argv[2] === "build") await build();
    else throw new Error("Use: node scripts/sync.mjs fetch|build");
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
