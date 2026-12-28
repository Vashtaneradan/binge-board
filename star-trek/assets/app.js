import { SERIES, FILMS } from "../data/catalog.js";
import { REVEALS } from "../data/reveals.js";
import { TAGS } from "../data/tags.js";
import { ICONS } from "./icons.js";
import {
  ALL, EPISODE_IDS, FILM_IDS, MINUTES, RANKS, SEASONS, TIMELINE, TOTAL,
  againOf, countSeen, episodesOf, goalOf, filterTimeline, isOpen, isSecret, marksOf, minutesOf, nextUp, rankOf,
} from "./progress.js";

const $ = (id) => document.getElementById(id);
const esc = (value) => String(value).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const num = (value) => Math.round(value).toLocaleString("de-DE");
const reveal = (id) => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(REVEALS[id]), (c) => c.charCodeAt(0))));
// The year of a time travel or the guests of a crossover. Only for stories that were seen.
const noteOf = (id, tag) => (REVEALS[id] && reveal(id)[tag.id]) || "";
const icon = (name) => `<svg viewBox="0 0 48 48" aria-hidden="true">${ICONS[name]}</svg>`;
const LOCK = '<svg class="lock" viewBox="0 0 48 48" aria-hidden="true"><rect x="8" y="21" width="32" height="22" rx="3"/><path d="M15 21v-6a9 9 0 0 1 18 0v6"/></svg>';
const plural = (count, one, many) => `${num(count)} ${count === 1 ? one : many}`;

// The groups of the board: each series, then the films, then the missions.
const GROUPS = [
  ...SERIES.map((series) => ({
    id: series.id, code: series.id, name: series.name, color: series.color,
    info: [series.subtitle, series.years].filter(Boolean).join(" · "),
    ids: episodesOf(series.id), unit: ["Folge", "Folgen"],
  })),
  { id: "FILM", code: "KINO", name: "Filme", info: "1979–2025", color: "#e4dcf5", ids: FILM_IDS, unit: ["Film", "Filme"] },
  { id: "MISSION", code: "MSN", name: "Missionen", info: "quer durch alle Serien und Filme", color: "#b79aff", ids: null, unit: ["Mission", "Missionen"] },
];
const COLOR = Object.fromEntries(GROUPS.map((group) => [group.id, group.color]));
const FILM_BY_ID = new Map(FILMS.map((film) => [`F-${film.tmdb}`, film]));
const CARD_EPISODES = new Set(ALL.filter((a) => a.kind === "episode").map((a) => a.id));

// Storage can be blocked. Then the board works without memory.
const store = {
  get(key, fallback) {
    try { return JSON.parse(localStorage.getItem(`trek.${key}`)) ?? fallback; } catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(`trek.${key}`, JSON.stringify(value)); } catch { /* see above */ }
  },
};

let person = "local";
let synced = new Set();
let manual = new Set();
let again = {};
let fold = {};
let fresh = new Set();
let manualMode = false;
// The filter: one mark, and only what is not seen.
let filter = { tag: null, unseen: false };
let filterFold = {};
let shownYear = null;

const filtering = () => Boolean(filter.tag || filter.unseen);
const isShown = (id, seen) => (!filter.tag || marksOf(id, seen).includes(filter.tag)) && !(filter.unseen && seen.has(id));

const seenNow = () => new Set([...synced, ...manual].filter((id) => MINUTES.has(id)));
const label = (id) => {
  if (FILM_BY_ID.has(id)) return String(FILM_BY_ID.get(id).year);
  const [, season, episode] = id.split("-");
  return `S${season} · E${episode}`;
};
// "only" selects a part of the episodes. Without it, the filter has no effect.
const groupCount = (group, seen, only) => {
  if (group.ids) {
    const ids = only ? group.ids.filter(only) : group.ids;
    return [countSeen(ids, seen), ids.length];
  }
  const missions = ALL.filter((a) => a.kind === "mission" && (!only || !filter.tag || a.tag === filter.tag.id));
  return [missions.filter((a) => isOpen(a, seen)).length, missions.length];
};

function renderHead(seen) {
  const open = ALL.filter((a) => isOpen(a, seen)).length;
  const episodes = countSeen(EPISODE_IDS, seen);
  const films = seen.size - episodes;
  const rewatches = Object.values(again).reduce((sum, count) => sum + count, 0);
  const stats = [
    [open, `von ${ALL.length} Achievements`],
    [episodes, `von ${EPISODE_IDS.length} Folgen`],
    [films, `von ${FILM_IDS.length} Filmen`],
    [minutesOf(seen) / 60, "Stunden an Bord"],
    [minutesOf([...MINUTES.keys()].filter((id) => !seen.has(id))) / 60, "Stunden vor dir"],
  ];
  if (rewatches) stats.push([rewatches, "mal wiedergesehen"]);
  $("stats").innerHTML = stats.map(([value, text]) => `<div><dt>${text}</dt><dd>${num(value)}</dd></div>`).join("");

  const index = rankOf(seen.size);
  const next = RANKS[index + 1];
  $("rank").textContent = RANKS[index].name;
  $("pips").innerHTML = RANKS[index].pips.map((full) => `<i${full ? "" : ' class="hollow"'}></i>`).join("");
  $("rankNext").textContent = next
    ? `noch ${plural(next.from - seen.size, "Folge oder Film", "Folgen oder Filme")} bis ${next.name}`
    : "Höchster Rang erreicht";

  const share = seen.size / TOTAL;
  $("flight").style.setProperty("--p", share);
  $("course").textContent = `Kurs durch ${SERIES.length} Serien und ${FILMS.length} Filme`;
  $("journey").innerHTML = GROUPS.filter((group) => group.ids).map((group) => {
    const [count, total] = groupCount(group, seen);
    return `<button type="button" data-go="${group.id}" style="--c:${group.color};flex:${total} 1 0" aria-label="${esc(group.name)}: ${count} von ${total} gesehen" title="${esc(group.name)}: ${count} von ${total}"><i style="width:${(count / total) * 100}%"></i></button>`;
  }).join("");
  $("rail").innerHTML = GROUPS.map((group) => {
    const [count, total] = groupCount(group, seen);
    const percent = Math.floor((count / total) * 100);
    return `<button type="button" data-go="${group.id}" style="--c:${group.color};--p:${count / total};--w:${Math.sqrt(total).toFixed(1)}" aria-label="${esc(group.name)}, ${percent} Prozent"><span>${group.code}</span></button>`;
  }).join("");
  renderShip(seen, share);
}

// The ship from above. Each segment of the saucer is one series, the last one is the films.
function renderShip(seen, share) {
  const groups = GROUPS.filter((group) => group.ids);
  const [cx, cy, inner, outer] = [165, 165, 56, 146];
  const step = (Math.PI * 2) / groups.length;
  const point = (r, a) => `${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)}`;
  const wedge = (from, to, r) => {
    const pad = 2 / r, padIn = 2 / inner;
    return `M${point(inner, from + padIn)}L${point(r, from + pad)}A${r} ${r} 0 0 1 ${point(r, to - pad)}L${point(inner, to - padIn)}A${inner} ${inner} 0 0 0 ${point(inner, from + padIn)}Z`;
  };
  const wedges = groups.map((group, i) => {
    const [count, total] = groupCount(group, seen);
    const from = i * step - Math.PI / 2, to = from + step;
    // The area of the segment shows the share, not the radius.
    const r = Math.sqrt(inner ** 2 + (count / total) * (outer ** 2 - inner ** 2));
    const middle = (from + to) / 2;
    return `<path class="off" fill="${group.color}" d="${wedge(from, to, outer)}"/>`
      + (count ? `<path fill="${group.color}" d="${wedge(from, to, r)}"/>` : "")
      + `<text class="code" x="${(cx + 124 * Math.cos(middle)).toFixed(1)}" y="${(cy + 124 * Math.sin(middle) + 5).toFixed(1)}" font-size="14" fill="${group.color}">${group.code}</text>`;
  }).join("");
  $("ship").innerHTML = `
    <path class="hull" d="M306 128C360 122 410 132 470 146l20 19-20 19c-60 14-110 24-164 18"/>
    <path class="hull fine" d="M330 165h140M400 137v56M440 143v44"/>
    <path class="hull" d="M390 131l22-66M432 138l14-73M390 199l22 66M432 192l14 73"/>
    <path class="hull" d="M352 37h170l26 14-26 14H352c-22 0-22-28 0-28zM352 265h170l26 14-26 14H352c-22 0-22-28 0-28z"/>
    <path class="hull fine" d="M372 51h130M372 279h130"/>
    <circle class="hull" cx="${cx}" cy="${cy}" r="154"/>
    ${wedges}
    <circle class="hull" cx="${cx}" cy="${cy}" r="48"/>
    <text x="${cx}" y="${cy + 11}" font-size="30" fill="#f3ecff">${Math.floor(share * 100)} %</text>`;
}

function renderNext(seen) {
  const next = nextUp(seen);
  $("next").innerHTML = next.length
    ? `<h2>${next.length === 1 ? "Nächster Auftrag" : "Nächste Aufträge"}</h2><ul>${next.map((a) => {
        const text = a.kind === "film" ? FILM_BY_ID.get(a.id).name : a.name;
        const code = a.kind === "film" ? "KINO" : `${a.group} ${a.id.split("-").slice(1).join("×")}`;
        return `<li style="--c:${COLOR[a.group]}"><button type="button" data-card="${a.id}"><span>${code}</span><b>${esc(text)}</b></button></li>`;
      }).join("")}</ul>`
    : '<p class="all">Alles gesehen. Lebe lang und in Frieden!</p>';
}

function renderCard(a, seen) {
  const open = isOpen(a, seen);
  const film = FILM_BY_ID.get(a.id);
  const goal = goalOf(a);
  const count = countSeen(a.needs, seen);
  const times = open ? againOf(a, again) + 1 : 0;
  const single = a.kind === "episode" || a.kind === "film";
  let body = "";
  let left = single ? label(a.id) : a.category;
  let right = single ? a.category : "";
  if (film) right = "";
  const tags = single ? marksOf(a.id, seen) : TAGS.filter((tag) => tag.id === a.tag);
  // The mark replaces a category with the same name.
  if (tags.some((tag) => tag.name === right)) right = "";
  if (open && fresh.has(a.id)) right = '<span class="new">Neu</span>';

  if (film) body += `<h3>${esc(film.name)}</h3><p class="title">${esc(a.name)}</p>`;
  else body += `<h3>${esc(a.name)}</h3>`;
  if (a.kind === "series" && open) {
    body += `<p class="title">${a.running ? "Alle bisherigen" : "Alle"} ${a.needs.length} Folgen gesehen</p>`;
  }
  if (a.kind === "mission" && open) body += `<p class="title">${count < a.needs.length ? `${count} von` : "Alle"} ${a.needs.length} gesehen</p>`;
  if (open) {
    const { title, german, text } = reveal(a.id);
    if (title) body += `<p class="title">${esc(title)}${german ? `<span>${esc(german)}</span>` : ""}</p>`;
    body += `<p class="text">${esc(text)}</p>`;
  }
  if (!single && !open) {
    body += `<p class="count">${count} von ${goal} gesehen<i style="--p:${count / goal}"></i></p>`;
  }
  if (tags.length) {
    body += `<ul class="tags">${tags.map((tag) => {
      const note = open && single ? noteOf(a.id, tag) : "";
      return `<li><b class="${tag.id}">${tag.name}</b>${note ? ` ${esc(note)}` : ""}</li>`;
    }).join("")}</ul>`;
  }
  if (manualMode && single) {
    if (!open) body += `<button type="button" data-mark="${a.id}">Gesehen</button>`;
    else if (!synced.has(a.id)) body += `<button type="button" data-mark="${a.id}">Rückgängig</button>`;
  }
  return `<article class="card ${open ? "open" : "locked"}${fresh.has(a.id) ? " fresh" : ""}" id="card-${a.id}">
    <div class="cap">${open ? icon(a.icon) : LOCK}${times > 1 ? `<span class="again" title="${times} Mal gesehen">${times}×</span>` : ""}</div>
    <div class="pane"><p class="meta"><span>${esc(left)}</span><span>${right}</span></p>${body}</div></article>`;
}

// With more than one mark on the same line, each mark gets a part of the line.
const lines = (tags) => ["top", "low"].map((line) => {
  const own = tags.filter((tag) => tag.line === line);
  if (!own.length) return "";
  const end = (i) => `${Math.round((i / own.length) * 100)}%`;
  const stops = own.map((tag, i) => `${i ? `#000 0 calc(${end(i)} + 1px),` : ""}var(--${tag.id}) 0 calc(${end(i + 1)} - 1px)`);
  return `--${line}:linear-gradient(90deg,${stops.join(",")},var(--${own.at(-1).id}) 0);--${line}gap:#000;`;
}).join("");

// With a filter, a season shows only the matching episodes, with their numbers.
function renderMatches(season, ids, seen) {
  const count = countSeen(ids, seen);
  const cells = ids.map((id) => {
    const number = id.split("-")[2];
    const on = seen.has(id);
    const tags = marksOf(id, seen);
    const note = on && filter.tag ? noteOf(id, filter.tag) : "";
    const text = `<b>${number}</b>${note ? `<span>${esc(note)}</span>` : ""}`;
    const attributes = `class="cell${on ? " on" : ""}" style="${lines(tags)}"`;
    const spoken = `Folge ${number}, ${[on ? "gesehen" : "noch nicht gesehen", note].filter(Boolean).join(", ")}`;
    if (!manualMode) return `<li><span class="sr">${esc(spoken)}</span><span ${attributes} aria-hidden="true">${text}</span></li>`;
    return `<li><button type="button" ${attributes} data-mark="${id}" aria-pressed="${on}" aria-label="Staffel ${season.number}, ${esc(spoken)}"${synced.has(id) ? " disabled" : ""}>${text}</button></li>`;
  }).join("");
  return `<div class="strip match"><span class="no">S${season.number}</span><ul class="matches">${cells}</ul>
    <span class="cnt">${filter.unseen ? ids.length : `${count}/${ids.length}`}</span></div>`;
}

function renderStrip(season, seen) {
  const count = countSeen(season.episodes, seen);
  const total = season.episodes.length;
  const done = count === total;
  const cells = season.episodes.map((id) => {
    const tags = marksOf(id, seen);
    const names = tags.map((tag) => [tag.name, seen.has(id) && noteOf(id, tag)].filter(Boolean).join(": "));
    const cls = [seen.has(id) && "on", CARD_EPISODES.has(id) && "mark"].filter(Boolean).join(" ");
    const attributes = `${cls ? ` class="${cls}"` : ""}${tags.length ? ` style="${lines(tags)}"` : ""} title="${esc([label(id), ...names].join(" · "))}"`;
    if (!manualMode) return `<i${attributes}></i>`;
    const number = id.split("-")[2];
    return `<button type="button"${attributes} data-mark="${id}" aria-pressed="${seen.has(id)}" aria-label="${esc([`Staffel ${season.number}`, `Folge ${number}`, ...names].join(", "))}"${synced.has(id) ? " disabled" : ""}>${number}</button>`;
  }).join("");
  const marks = TAGS.map((tag) => [tag, season.episodes.filter((id) => tag.ids.includes(id)).length])
    .filter(([, amount]) => amount)
    .map(([tag, amount]) => `, ${plural(amount, tag.name, tag.plural)}`).join("");
  const own = season.episodes.filter((id) => !synced.has(id));
  const whole = manualMode && own.length
    ? `<button type="button" class="whole" data-season="${season.id}">${done ? "Keine" : "Alle"}</button>` : "";
  return `<div class="strip${done ? " done" : ""}"><span class="no">S${season.number}</span>
    <div class="cells" style="--n:${total}"${manualMode ? "" : ` role="img" aria-label="Staffel ${season.number}: ${count} von ${total} Folgen gesehen${marks}"`}>${cells}</div>
    <span class="cnt">${count}/${total}</span><span class="pip" title="${done ? `Staffel ${season.number} komplett` : ""}"></span>${whole}</div>`;
}

const isClosed = (group, seen) => {
  if (filtering()) return Boolean(filterFold[group.id]);
  if (group.id in fold) return fold[group.id];
  const [count, total] = groupCount(group, seen);
  if (group.id === "MISSION" || group.id === "FILM") return false;
  if (!seen.size) return group.id !== GROUPS[0].id;
  return count === 0 || count === total;
};

// The marks as filters.
function renderFilters(seen) {
  $("filters").innerHTML = `${TAGS.map((tag) =>
    `<button type="button" data-filter="${tag.id}" aria-pressed="${filter.tag === tag}"><i style="${lines([tag])}" aria-hidden="true"></i>${tag.name} <small>${countSeen(tag.ids, seen)}/${tag.ids.length}</small></button>`).join("")}
    <button type="button" data-filter="unseen" aria-pressed="${filter.unseen}">Nur ungesehene</button>`;
  const ids = [...MINUTES.keys()].filter((id) => isShown(id, seen));
  const count = countSeen(ids, seen);
  const sentences = [];
  if (filter.unseen) sentences.push(`${filter.tag ? `${filter.tag.name}: ` : ""}${plural(ids.length, "Folge oder Film", "Folgen und Filme")} noch vor dir.`);
  else if (filter.tag) sentences.push(`${filter.tag.name}: ${count} von ${filter.tag.ids.length} Folgen und Filmen gesehen.`);
  if (filter.tag?.noted && !filter.unseen && count) sentences.push(`Bei gesehenen Folgen steht, ${filter.tag.noted}.`);
  const secret = filter.tag?.secret?.filter((id) => !seen.has(id)).length;
  if (secret) sentences.push(`${secret} ${filter.unseen ? "weitere" : "davon"} ${secret === 1 ? "bleibt" : "bleiben"} geheim, weil schon die Markierung zu viel verrät.`);
  $("result").hidden = !filtering();
  $("result").textContent = sentences.join(" ");
}

function renderBoard(seen) {
  $("folds").innerHTML = '<p class="legend"><i aria-hidden="true"></i>Eigenes Achievement</p><button type="button" data-all="open">Alle aufklappen</button><button type="button" data-all="close">Alle zuklappen</button>';
  const sections = GROUPS.map((group) => {
    const only = (id) => isShown(id, seen);
    const [count, total] = groupCount(group, seen, only);
    const closed = isClosed(group, seen);
    const strips = SEASONS.filter((season) => season.series === group.id && season.episodes.some(only));
    const widest = Math.max(...strips.map((season) => season.episodes.length));
    const cards = ALL.filter((a) => a.group === group.id && a.kind !== "season").filter((a) => {
      if (!filtering()) return true;
      if (a.kind === "episode" || a.kind === "film") return only(a.id);
      return (!filter.tag || a.tag === filter.tag.id) && !(filter.unseen && isOpen(a, seen));
    });
    if (!strips.length && !cards.length) return "";
    const sum = filter.unseen ? `noch ${plural(group.ids ? total : cards.length, ...group.unit)}` : `${count} von ${plural(total, ...group.unit)}`;
    return `<section class="series${closed ? " closed" : ""}" id="group-${group.id}" style="--c:${group.color}">
      <h2><button type="button" class="fold" data-fold="${group.id}" aria-expanded="${!closed}" aria-controls="body-${group.id}">
        <span class="code">${group.code}</span><span class="name">${esc(group.name)} <small>${esc(group.info)}</small></span>
        <span class="sum">${sum}</span><span class="chev" aria-hidden="true"></span></button></h2>
      ${filter.unseen ? "" : `<div class="meter"><i style="width:${(count / total) * 100}%"></i></div>`}
      <div class="body" id="body-${group.id}">
        ${strips.length ? `<div class="strips">${strips.map((s) => filtering()
          ? renderMatches(s, s.episodes.filter(only), seen)
          : renderStrip(s, seen).replace(/--n:\d+/, `--n:${widest}`)).join("")}</div>` : ""}
        ${cards.length ? `<div class="cards">${cards.map((a) => renderCard(a, seen)).join("")}</div>` : ""}
      </div></section>`;
  }).join("");
  $("board").className = manualMode ? "manual" : "";
  $("board").innerHTML = sections || '<p class="empty">Alles gesehen. Hier ist nichts mehr offen.</p>';
}

const partName = (part) => {
  if (FILM_BY_ID.has(part.id)) return FILM_BY_ID.get(part.id).name;
  const [series, number] = part.id.split("-");
  return `${SERIES.find((entry) => entry.id === series).name}, Staffel ${number}`;
};
const partGroup = (part) => (FILM_BY_ID.has(part.id) ? "FILM" : part.id.split("-")[0]);

// The years of the stories. The height of a column is the number of episodes and films.
function renderTimeline(seen) {
  const shown = filtering() ? filterTimeline((id) => isShown(id, seen)) : TIMELINE;
  const years = shown.flatMap((era) => era.years);
  $("timeline").hidden = !years.length;
  // With a filter, the columns can be low. The minimum keeps one episode from a full column.
  const highest = Math.max(6, ...years.map((year) => year.ids.length));
  const visited = years.filter((year) => countSeen(year.ids, seen)).length;
  const tally = (ids) => (filter.unseen ? `noch ${ids.length}` : `${countSeen(ids, seen)} von ${ids.length}`);
  const texts = (year) => year.parts.map((part) =>
    isSecret(part, seen) ? plural(part.ids.length, "geheime Folge", "geheime Folgen") : `${partName(part)}: ${tally(part.ids)}`);
  const eras = shown.map((era) => `<div class="era" style="--years:${era.years.length}"><p><span>${era.name}</span></p><div class="cols">${era.years.map((year) => {
    const bars = year.parts.map((part) => {
      const color = isSecret(part, seen) ? "#8a849c" : COLOR[partGroup(part)];
      const share = countSeen(part.ids, seen) / part.ids.length;
      return `<i style="--c:${color};--p:${share};height:${((part.ids.length / highest) * 100).toFixed(1)}%"></i>`;
    }).join("");
    const secret = year.parts.every((part) => isSecret(part, seen)) && era.years.length === 1;
    const name = secret ? "Geheimes Jahr" : year.year;
    return `<button type="button" data-year="${year.key}" aria-pressed="${shownYear === year.key}" aria-label="${name}: ${tally(year.ids)} ${filter.unseen ? "offen" : "gesehen"}" title="${esc([name, ...texts(year)].join("\n"))}"><span class="col">${bars}</span><b>${secret ? "?" : String(year.year).slice(2)}</b></button>`;
  }).join("")}</div></div>`).join("");
  const year = years.find((entry) => entry.key === shownYear);
  const detail = year
    ? `<b>${year.parts.every((part) => isSecret(part, seen)) ? "Geheim" : year.year}</b><ul>${year.parts.map((part) => {
        const group = partGroup(part);
        if (isSecret(part, seen)) return `<li style="--c:#8a849c">${plural(part.ids.length, "geheime Folge", "geheime Folgen")}</li>`;
        const target = group === "FILM" ? `data-card="${part.id}"` : `data-go="${group}"`;
        const count = group === "FILM" ? (seen.has(part.id) ? "gesehen" : "noch nicht gesehen") : tally(part.ids);
        return `<li style="--c:${COLOR[group]}"><button type="button" ${target}>${esc(partName(part))}</button> ${count}</li>`;
      }).join("")}</ul>`
    : `${filter.tag?.id === "time" ? "Eine Zeitreise steht in dem Jahr, in dem sie beginnt." : "Je höher die Säule, desto mehr Folgen und Filme spielen in dem Jahr."}${filter.unseen ? "" : " Hell ist gesehen."} Wähle ein Jahr, um zu sehen, was dort spielt.`;
  const summary = filter.unseen
    ? `In ${plural(years.length, "Jahr", "Jahren")} der Handlung wartet noch etwas auf dich.`
    : `Du warst schon in ${visited} von ${plural(years.length, "Jahr", "Jahren")}${filter.tag ? "" : " der Handlung"}.`;
  // The scroll position must stay when the page is built again.
  const left = $("timeline").querySelector(".eras")?.scrollLeft ?? 0;
  $("timeline").innerHTML = `<h2 id="timelineTitle">Zeitachse${filter.tag ? `: ${filter.tag.name}` : ""} <small>${summary}</small></h2>
    <div class="eras">${eras}</div><div class="year">${detail}</div>`;
  $("timeline").querySelector(".eras").scrollLeft = left;
}

function render() {
  const seen = seenNow();
  // The board is built again, so the focus must go back to the same control.
  const active = document.activeElement?.dataset ?? {};
  const [key] = Object.keys(active);
  const selector = key && `[data-${key}="${CSS.escape(active[key])}"]`;
  const inCard = Boolean(document.activeElement?.closest?.(".card"));
  renderHead(seen);
  renderNext(seen);
  renderFilters(seen);
  renderTimeline(seen);
  renderBoard(seen);
  if (selector) (inCard && document.querySelector(`.card ${selector}`) || document.querySelector(selector))?.focus({ preventScroll: true });
}

// Finds what is new since the last visit, then shows it.
function settle() {
  const seen = seenNow();
  const open = ALL.filter((a) => isOpen(a, seen)).map((a) => a.id);
  const known = store.get(`${person}.open`, null);
  const added = open.filter((id) => !known?.includes(id));
  store.set(`${person}.open`, open);
  const rank = rankOf(seen.size);
  const oldRank = store.get(`${person}.rank`, null);
  store.set(`${person}.rank`, rank);

  fresh = new Set(known ? added : []);
  render();
  const messages = [];
  if (added.length) messages.push(added.length === 1 ? "1 neues Achievement!" : `${added.length} neue Achievements!`);
  if (oldRank !== null && rank > oldRank) messages.push(`Befördert: ${RANKS[rank].name}.`);
  if (messages.length) toast(messages.join(" "));
}

let toastTimer;
function toast(message) {
  $("toast").textContent = message;
  $("toast").hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $("toast").hidden = true; }, 6000);
}
function status(message, error = false) {
  $("status").textContent = message;
  $("status").className = error ? "err" : "";
}

const behavior = () => (matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");
function setFold(id, closed) {
  if (filtering()) filterFold[id] = closed;
  else {
    fold[id] = closed;
    store.set(`${person}.fold`, fold);
  }
  const section = $(`group-${id}`);
  section?.classList.toggle("closed", closed);
  section?.querySelector(".fold").setAttribute("aria-expanded", String(!closed));
}
function setFilter(next) {
  filter = next;
  filterFold = {};
  // Different years are shown, so the timeline starts at the left again.
  $("timeline").querySelector(".eras")?.scrollTo(0, 0);
  render();
}
function toggleMarks(ids) {
  const own = ids.filter((id) => !synced.has(id));
  const add = own.some((id) => !manual.has(id));
  for (const id of own) add ? manual.add(id) : manual.delete(id);
  store.set(`${person}.manual`, [...manual]);
  settle();
}

document.addEventListener("click", (event) => {
  // The hash holds the person, so the skip link must not change it.
  if (event.target.closest(".skip")) {
    event.preventDefault();
    $("list").focus();
    return;
  }
  const button = event.target.closest("button");
  if (!button) return;
  const { go, fold: section, card, all, mark, season, filter: mode, year } = button.dataset;
  // The filter can hide the target of a link.
  if (filtering() && ((go && !$(`group-${go}`)) || (card && !$(`card-${card}`)))) setFilter({ tag: null, unseen: false });
  if (mode === "unseen") setFilter({ ...filter, unseen: !filter.unseen });
  else if (mode) {
    const tag = TAGS.find((entry) => entry.id === mode);
    setFilter({ ...filter, tag: filter.tag === tag ? null : tag });
  } else if (year) {
    shownYear = shownYear === year ? null : year;
    render();
  } else if (go && $(`group-${go}`)) {
    setFold(go, false);
    $(`group-${go}`).scrollIntoView({ behavior: behavior() });
  } else if (section) setFold(section, !$(`group-${section}`).classList.contains("closed"));
  else if (card) {
    setFold(ALL.find((a) => a.id === card).group, false);
    $(`card-${card}`).scrollIntoView({ behavior: behavior(), block: "center" });
  } else if (all) for (const group of GROUPS) setFold(group.id, all === "close");
  else if (mark) toggleMarks([mark]);
  else if (season) toggleMarks(SEASONS.find((s) => s.id === season).episodes);
});

addEventListener("scroll", () => { $("totop").hidden = scrollY < 1200; }, { passive: true });
$("totop").addEventListener("click", () => scrollTo({ top: 0, behavior: behavior() }));

async function load(path) {
  const response = await fetch(`progress/${path}.json?t=${Date.now()}`, { cache: "no-store" });
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response.text();
}

function addManualButton(main) {
  const button = document.createElement("button");
  button.type = "button";
  if (main) button.className = "main";
  const update = () => {
    button.textContent = manualMode ? "Abhaken beenden" : "Selbst abhaken";
    button.setAttribute("aria-pressed", String(manualMode));
    $("hint").textContent = "Klicke auf Folgen, Staffeln oder Karten. Deine Häkchen bleiben nur in diesem Browser gespeichert.";
    $("hint").hidden = !manualMode;
  };
  button.addEventListener("click", () => {
    manualMode = !manualMode;
    store.set("manualMode", manualMode);
    fresh = new Set();
    update();
    render();
  });
  update();
  $("actions").append(button);
}

// On GitHub Pages, the button opens the workflow that gets the progress.
function addSyncButton(id, before) {
  const [owner, ...domain] = location.hostname.split(".");
  const repository = location.pathname.split("/")[1];
  if (domain.join(".") !== "github.io" || !repository) return;
  const link = document.createElement("a");
  link.className = "button main";
  link.href = `https://github.com/${owner}/${repository}/actions/workflows/sync.yml`;
  link.target = "_blank";
  link.rel = "noopener";
  link.textContent = "Jetzt abgleichen";
  let timer;
  link.addEventListener("click", () => {
    let tries = 0;
    clearInterval(timer);
    status("Klicke auf GitHub auf „Run workflow“. Diese Seite lädt neu, sobald neue Daten da sind.");
    timer = setInterval(async () => {
      const text = await load(id).catch(() => before);
      if (text !== before) location.reload();
      else if (++tries >= 24) {
        clearInterval(timer);
        status("Kein neuer Stand gefunden. Entweder gibt es nichts Neues, oder der Abgleich läuft noch.");
      }
    }, 15000);
  });
  $("actions").append(link);
}

function renderPeople(people) {
  document.querySelector(".console").hidden = true;
  $("rail").innerHTML = "";
  const ranking = [...people].sort((a, b) => (b.seen ?? 0) - (a.seen ?? 0) || a.name.localeCompare(b.name));
  $("board").innerHTML = `<section class="series"><h2 style="font-size:28px">Wessen Logbuch willst du öffnen?</h2><div class="people">${ranking.map((entry, i) => {
    const count = entry.seen ?? 0;
    return `<a class="card open" style="--c:${GROUPS[i % GROUPS.length].color}" href="#${encodeURIComponent(entry.id)}"><div class="cap">${icon("medal")}</div>
      <div class="pane"><p class="meta"><span>Platz ${i + 1}</span><span>${esc(RANKS[rankOf(count)].name)}</span></p><h3>${esc(entry.name)}</h3>
      <p class="text">${count} von ${TOTAL} Folgen und Filmen gesehen</p></div></a>`;
  }).join("")}</div></section>`;
}

async function boot() {
  $("footnote").textContent = `Folgen zählen nach TMDB: ${EPISODE_IDS.length} Folgen und ${FILMS.length} Filme, zusammen ${num(minutesOf(MINUTES.keys()) / 60)} Stunden.`;
  manualMode = store.get("manualMode", false);
  let people = [];
  try { people = JSON.parse(await load("index")).people ?? []; } catch { /* the site has no progress yet */ }
  const wanted = decodeURIComponent(location.hash.slice(1)).toLowerCase();
  const me = people.find((entry) => entry.id === wanted) ?? (people.length === 1 ? people[0] : null);

  if (!me && people.length) {
    renderHead(new Set());
    $("stats").hidden = true;
    document.querySelector(".rank").hidden = true;
    $("rail").innerHTML = "";
    renderPeople(people);
    return;
  }
  if (me) {
    person = me.id;
    $("kicker").textContent = `Persönliches Logbuch von ${me.name}`;
    document.title = `Star Trek Achievements · ${me.name}`;
  }
  manual = new Set(store.get(`${person}.manual`, []));
  fold = store.get(`${person}.fold`, {});

  let text = "";
  let message = "Noch keine Daten aus Refract. Du kannst Folgen und Filme selbst abhaken.";
  let error = false;
  if (me && me.seen !== null) {
    try {
      text = await load(me.id);
      const progress = JSON.parse(text);
      synced = new Set(progress.seen);
      again = progress.again ?? {};
      const seen = [...synced].filter((id) => MINUTES.has(id));
      const films = countSeen(FILM_IDS, synced);
      message = `Mit Refract abgeglichen: ${plural(seen.length - films, "Folge", "Folgen")} und ${plural(films, "Film", "Filme")}.`;
      if (progress.unknown?.length) {
        message += ` ${plural(progress.unknown.length, "Folge kennt", "Folgen kennt")} das Board noch nicht. Der Katalog braucht ein Update.`;
      }
    } catch {
      message = "Der Fortschritt lässt sich gerade nicht laden. Versuche es später noch einmal.";
      error = true;
    }
  }
  status(message, error);
  if (me) addSyncButton(me.id, text);
  addManualButton(!synced.size);
  if (people.length > 1) {
    const link = document.createElement("a");
    link.className = "button";
    link.href = "#";
    link.textContent = "Alle Logbücher";
    $("actions").append(link);
  }
  // After an error the progress is not known, so it must not replace the stored state.
  if (error) render();
  else settle();
}

addEventListener("hashchange", () => location.reload());
boot();
