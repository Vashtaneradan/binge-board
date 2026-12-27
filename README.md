# Supernatural Achievements

A spoiler-free achievement board for a first watch of Supernatural. The progress comes from Refract.

## How it works

- `index.html` is the board. GitHub Pages serves it.
- Every 3 hours, the workflow `Refract sync` gets the watched episodes from the Refract API and writes them to `progress.json`.
- The board reads `progress.json`. The Refract key is never in the page or in the repository: only the workflow uses it, as a secret.

## Setup

1. Settings → Secrets and variables → Actions → New repository secret: name `REFRACT_KEY`, value a personal Refract key with only the `history:read` scope.
2. Settings → Pages → Source "Deploy from a branch", branch `main`, folder `/ (root)`.
3. Actions → Refract sync → Run workflow, for the first sync.

## Notes

- `progress.json` is public. It holds only the season and episode numbers that were watched.
- GitHub can pause scheduled workflows in a repository without activity for 60 days. Then start the workflow again in the Actions tab.
