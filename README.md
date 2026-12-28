# Supernatural Achievements

A spoiler-free achievement board for a first watch of Supernatural. The progress comes from Refract.

## How it works

- `index.html` is the board.
- Every 3 hours, and after each push to `main`, the workflow `Refract sync` gets the watched episodes of each person from the Refract API. It builds the site with `progress/<name>.json` for each person and `progress/index.json`, and publishes it to GitHub Pages. The progress files are not stored in the repository.
- The board reads these files. With one person, it shows that person. With more people, it shows a ranking, and each person has a link such as `#andi`.
- The Refract keys are never in the page or in the repository: only the workflow uses them, as secrets. Each fetch job gets only the secret of its own person.

## Setup

1. For each person, add the name to `people.json`, in capital letters (for example `"ANDI"`).
1. For each person, Settings → Secrets and variables → Actions → New repository secret: name `REFRACT_KEY_<NAME>` (for example `REFRACT_KEY_ANDI`), value a personal Refract key with only the `history:read` scope. The board shows the name from `people.json`.
2. Settings → Pages → Source "GitHub Actions".
3. Actions → Refract sync → Run workflow, for the first sync.

## Notes

- The progress files on the site are public. They hold the names, the season and episode numbers that were watched, the watched minutes and the number of rewatches. They hold no dates or times, and the repository history gets no commit for a sync. So nobody can see when someone watched.
- GitHub can pause scheduled workflows in a repository without activity for 60 days. Then start the workflow again in the Actions tab.
