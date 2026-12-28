# Serien-Achievements

Spoiler-free achievement boards for TV series. The progress comes from [Refract](https://getrefract.app).

Site: https://vashtaneradan.github.io/supernatural-achievements/

| Path | Content |
| --- | --- |
| `index.html` | The start page: choose a series |
| `shared/topbar.js` | The bar at the top of each page: series and person |
| `supernatural/` | The Supernatural board |
| `star-trek/` | The Star Trek board, by Kanti. It moved here from his repository [Kanti/star-trek-achivments](https://github.com/Kanti/star-trek-achivments), which is archived. See `star-trek/README.md` |
| `people.json` | The people, for both boards |

## How it works

- Every 3 hours, and after each push to `main`, the workflow `Refract sync` gets the progress of each person from the Refract API, for both boards. Then it builds the site and publishes it to GitHub Pages.
- The progress files on the site are public. They hold the names, the watched episodes and films, minutes and the number of rewatches. They hold no dates and no times, and the repository history gets no commit for a sync.
- The Refract keys are not in the repository and not on the site. Each fetch job gets only the secret of its own person, and both boards use the same key.
- The person that you choose in the top bar stays for all pages. "Alle" shows the ranking.

## Setup

1. Settings → Pages → Source "GitHub Actions".
2. For each person, add the name in capital letters to `people.json`, for example `"ANDI"`.
3. For each person, Settings → Secrets and variables → Actions → New repository secret: name `REFRACT_KEY_<NAME>`, value a personal Refract key with only the scope `history:read`.
4. Actions → Refract sync → Run workflow, for the first sync.

GitHub can delay or skip scheduled runs. It can also stop them after 60 days without activity in the repository. Then start the workflow again in the Actions tab.

## Development

```sh
cd star-trek && npm test
python3 -m http.server   # in the repository folder, then open /index.html
```

The boards read their progress from `<board>/progress/`, which only the workflow builds.

This is an unofficial fan project. It has no connection to the owners of the series. All names are trademarks of their owners.
