// The bar at the very top of every page: the series and the person.
// Each page loads this file in <head>, before its own scripts, so that the
// person chosen here is in the address (#name) before the board starts.
(() => {
  const root = new URL("../", document.currentScript.src);
  const BOARDS = [
    { id: "supernatural", name: "Supernatural" },
    { id: "star-trek", name: "Star Trek" },
  ];
  const KEY = "hub.person"; // "" means: all people (the ranking)
  const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
  const save = (v) => { try { localStorage.setItem(KEY, v); } catch { /* private mode */ } };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const here = BOARDS.find((b) => location.pathname.includes(`/${b.id}/`));
  const hash = decodeURIComponent(location.hash.slice(1)).toLowerCase();

  // On a board: a person from the address wins, else the person chosen last.
  if (here) {
    if (hash) save(hash);
    else if (read()) history.replaceState(null, "", "#" + encodeURIComponent(read()));
  }
  // A link on the board itself, such as "all people", changes the address: remember that.
  // This runs before the board's own listener, which loads the page again.
  if (here) addEventListener("hashchange", () => save(decodeURIComponent(location.hash.slice(1)).toLowerCase()));
  const current = () => (here ? decodeURIComponent(location.hash.slice(1)).toLowerCase() : read() || "");

  const style = document.createElement("style");
  style.textContent = `
.hub{position:relative;z-index:50;display:flex;align-items:center;gap:6px 14px;flex-wrap:wrap;padding:8px max(16px,env(safe-area-inset-left));background:#050505;border-bottom:1px solid #2a2a2a;font:15px/1.2 system-ui,-apple-system,"Segoe UI",sans-serif;color:#e8e4da}
.hub a{color:inherit;text-decoration:none}
.hub .home{font-weight:700;letter-spacing:.02em;margin-right:4px}
.hub nav{display:flex;gap:4px;flex-wrap:wrap}
.hub nav a{display:inline-flex;align-items:center;min-height:36px;padding:0 12px;border-radius:18px;color:#b9b4a8}
.hub nav a:hover{color:#fff;background:#1b1b1b}
.hub nav a[aria-current=page]{color:#050505;background:#e8e4da}
.hub label{margin-left:auto;display:flex;align-items:center;gap:8px;color:#b9b4a8}
.hub select{min-height:36px;padding:0 30px 0 12px;border-radius:18px;border:1px solid #3a3a3a;background:#141414 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 6'%3E%3Cpath d='M1 1l4 4 4-4' fill='none' stroke='%23b9b4a8' stroke-width='1.5'/%3E%3C/svg%3E") no-repeat right 12px center/10px 6px;color:#e8e4da;font:inherit;font-size:16px;appearance:none}
.hub a:focus-visible,.hub select:focus-visible{outline:2px solid #e8e4da;outline-offset:2px}
@media(max-width:600px){.hub{font-size:14px;gap:6px 8px}.hub .home{display:none}.hub nav a{padding:0 10px}.hub label span{display:none}}`;
  document.head.append(style);

  async function people() {
    const lists = await Promise.all(BOARDS.map(async (b) => {
      try {
        const r = await fetch(new URL(`${b.id}/progress/index.json?t=${Date.now()}`, root), { cache: "no-store" });
        return r.ok ? (await r.json()).people ?? [] : [];
      } catch { return []; }
    }));
    const byId = new Map();
    lists.flat().forEach((p) => byId.has(p.id) || byId.set(p.id, p.name));
    return [...byId].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
  }

  function link(b) {
    const who = current();
    return new URL(`${b.id}/${who ? "#" + encodeURIComponent(who) : ""}`, root).href;
  }

  async function render() {
    const bar = document.createElement("header");
    bar.className = "hub";
    bar.innerHTML = `<a class="home" href="${esc(root.href)}">Achievements</a>
<nav aria-label="Serien"><a href="${esc(root.href)}"${here ? "" : ' aria-current="page"'}>Start</a>${BOARDS.map((b) =>
      `<a data-board="${b.id}" href="${esc(link(b))}"${here === b ? ' aria-current="page"' : ""}>${esc(b.name)}</a>`).join("")}</nav>
<label><span>Person</span><select id="hubPerson" aria-label="Person"><option value="">Alle</option></select></label>`;
    document.body.prepend(bar);

    const sel = bar.querySelector("select");
    const list = await people();
    sel.insertAdjacentHTML("beforeend", list.map((p) => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join(""));
    sel.value = list.some((p) => p.id === current()) ? current() : "";

    sel.addEventListener("change", () => {
      save(sel.value);
      bar.querySelectorAll("[data-board]").forEach((a) => { a.href = link(BOARDS.find((b) => b.id === a.dataset.board)); });
      if (here) location.hash = sel.value; // the boards load again on a new hash
      dispatchEvent(new CustomEvent("hub:person", { detail: sel.value }));
    });
  }

  if (document.body) render();
  else addEventListener("DOMContentLoaded", render);
})();
