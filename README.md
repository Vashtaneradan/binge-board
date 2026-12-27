# Supernatural Achievements

A spoiler-free achievement board for a first watch of Supernatural. The progress comes from Refract.

## How it works

- `index.html` is the board. GitHub Pages serves it.
- Every 3 hours, the workflow `Refract sync` gets the watched episodes of each person from the Refract API and writes them to `progress/<name>.json`. `progress/index.json` lists the people.
- The board reads these files. With one person, it shows that person. With more people, it shows a ranking, and each person has a link such as `#andi`.
- The Refract keys are never in the page or in the repository: only the workflow uses them, as secrets.

## Setup

1. Settings → Secrets and variables → Actions → New repository secret, one for each person: name `REFRACT_KEY_<NAME>` (for example `REFRACT_KEY_ANDI`), value a personal Refract key with only the `history:read` scope. The name after `REFRACT_KEY_` is shown on the board.
2. Settings → Pages → Source "Deploy from a branch", branch `main`, folder `/ (root)`.
3. Actions → Refract sync → Run workflow, for the first sync.

## Notes

- The files in `progress` are public. They hold the names and the season and episode numbers that were watched.
- GitHub can pause scheduled workflows in a repository without activity for 60 days. Then start the workflow again in the Actions tab.
