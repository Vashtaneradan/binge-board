// Fetches the watched Supernatural episodes from Refract and writes progress.json.
// Needs the repository secret REFRACT_KEY (a personal Refract key with the history:read scope).
import { readFile, writeFile } from "node:fs/promises";

const KEY = process.env.REFRACT_KEY;
const API = "https://getrefract.app/v1/history/episodes";
const TMDB = 1622; // Supernatural
const OUT = "progress.json";

if (!KEY || !KEY.startsWith("rfk_")) {
  console.error("REFRACT_KEY is missing or does not start with rfk_.");
  process.exit(1);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const seen = new Set();
let cursor = null;

do {
  const url = new URL(API);
  url.searchParams.set("limit", "200");
  if (cursor) url.searchParams.set("cursor", cursor);
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${KEY}`, Accept: "application/json" },
  });
  if (res.status === 429) {
    await sleep((Number(res.headers.get("Retry-After")) || 10) * 1000);
    continue;
  }
  if (!res.ok) {
    console.error(`Refract answered ${res.status}: ${await res.text()}`);
    process.exit(1);
  }
  const page = await res.json();
  for (const w of page.data ?? []) {
    if (w.show?.type === "show" && Number(w.show?.ids?.tmdb) === TMDB && w.episode?.season > 0) {
      seen.add(`${w.episode.season}-${w.episode.number}`);
    }
  }
  cursor = page.has_more ? page.next_cursor : null;
} while (cursor);

const episodes = [...seen].sort((a, b) => {
  const [as, ae] = a.split("-").map(Number);
  const [bs, be] = b.split("-").map(Number);
  return as - bs || ae - be;
});

// Write only when the list changed, so the repository gets no empty commits.
let old = [];
try {
  old = JSON.parse(await readFile(OUT, "utf8")).episodes ?? [];
} catch {}
if (JSON.stringify(old) === JSON.stringify(episodes)) {
  console.log(`No change: ${episodes.length} episodes.`);
} else {
  await writeFile(OUT, JSON.stringify({ updated: new Date().toISOString(), episodes }, null, 1) + "\n");
  console.log(`Updated: ${episodes.length} episodes (before: ${old.length}).`);
}
