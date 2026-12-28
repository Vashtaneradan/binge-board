import test from "node:test";
import assert from "node:assert/strict";
import { addVersion, fetchProgress, toId, toName } from "../scripts/sync.mjs";

const reply = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers });
const page = (data, next = null) => ({ data, next_cursor: next, has_more: Boolean(next) });
const episode = (tmdb, season, number, rewatches = 0) => ({
  show: { type: "show", ids: { tmdb } }, episode: { season, number }, rewatch_count: rewatches,
});
const film = (tmdb, kind = "first_watch") => ({ movie: { type: "movie", ids: { tmdb } }, kind });

// Answers each request with the next reply for its path.
function mockFetch(t, replies) {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, options) => {
    const path = url.pathname.split("/").pop();
    calls.push({ path, cursor: url.searchParams.get("cursor"), key: options.headers.Authorization });
    const next = replies[path].shift();
    if (!next) throw new Error(`Unexpected request for ${url}`);
    return next;
  });
  return calls;
}

test("the progress has only Star Trek, in the order of the catalog", async (t) => {
  const calls = mockFetch(t, {
    episodes: [
      reply(page([episode(1622, 1, 1), episode(1855, 1, 2, 1), episode(253, 0, 1)], "p2")),
      reply(page([episode(655, 3, 15), episode(103516, 9, 1)])),
    ],
    movies: [reply(page([film(199), film(27205), film(199, "rewatch"), film(152)]))],
  });
  assert.deepEqual(await fetchProgress("rfk_test"), {
    seen: ["TNG-3-15", "VOY-1-2", "F-152", "F-199"],
    again: { "VOY-1-2": 1, "F-199": 1 },
    unknown: ["SNW-9-1"],
  });
  assert.deepEqual(calls.map((c) => c.cursor), [null, "p2", null]);
  assert.equal(calls[0].key, "Bearer rfk_test");
});

test("a rate limit on the first request does not give an empty result", async (t) => {
  mockFetch(t, {
    episodes: [reply({}, 429, { "Retry-After": "0" }), reply(page([episode(253, 1, 1)]))],
    movies: [reply(page([]))],
  });
  assert.deepEqual((await fetchProgress("rfk_test")).seen, ["TOS-1-1"]);
});

test("an error from Refract stops the fetch", async (t) => {
  mockFetch(t, { episodes: [reply({ code: "INVALID_TOKEN" }, 401)] });
  await assert.rejects(fetchProgress("rfk_test"), /Refract answered 401 for episodes/);
});

test("names from people.json become ids and labels", () => {
  assert.equal(toId("ANNA_LENA"), "anna-lena");
  assert.equal(toName("ANNA_LENA"), "Anna Lena");
});

test("each script and style gets a version in its address", () => {
  assert.equal(addVersion('import { A } from "../data/a.js";', "1"), 'import { A } from "../data/a.js?v=1";');
  assert.equal(addVersion('<script type="module" src="assets/app.js">', "1"), '<script type="module" src="assets/app.js?v=1">');
  assert.equal(addVersion('<link rel="stylesheet" href="assets/style.css">', "1"), '<link rel="stylesheet" href="assets/style.css?v=1">');
  assert.equal(addVersion('href="assets/fonts/a.woff2" import x from "node:fs"', "1"), 'href="assets/fonts/a.woff2" import x from "node:fs"');
});
