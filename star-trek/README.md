# Star Trek Achievements

An achievement board without spoilers for all Star Trek series and films. The progress comes from [Refract](https://getrefract.app).

The board has 959 episodes, 14 films and 222 achievements:

- 120 achievements for special episodes
- 52 achievements for complete seasons
- 13 achievements for complete series
- 14 achievements for films
- 23 missions that connect episodes and films from more than one series, some of them in stages

A locked card shows only a name. The title and the text come after you watched the episode.

## Extra marks

The board marks six types of stories, also before you watched them. A line at the top shows the type of story. A line at the bottom shows who appears.

| Mark | Line | Stories | Rule |
| --- | --- | --- | --- |
| Time travel | top | 97 | A person, a ship or a message gets into a different time, time runs in a loop, or somebody changes the past. Visions, holodeck programs and parallel universes do not count. |
| Mirror universe | top | 17 | The story plays there, or somebody or something from there arrives. |
| Holodeck | top | 78 | An important part of the plot plays in a holodeck, a holosuite or a simulation. |
| Crossover | bottom | 136 | A known character from a different series is a guest, or the plot continues a story of a different series. Photos, archive footage and the regular crew do not count. |
| Borg | bottom | 44 | Borg are part of the plot. Former drones in the regular crew do not count. |
| Q | bottom | 23 | Q or a different member of the Q Continuum appears. |

- After you watched a story, the board shows the target year of a time travel and the guests of a crossover.
- Some marks are spoilers. The board shows these marks only after you watched the story.
- Click a mark to see only its stories in the timeline and in the list. "Nur ungesehene" shows only what you did not watch.

The list is in `data/tags.js`. The first version came from the pages [Time travel](https://memory-alpha.fandom.com/wiki/Time_travel) and [Character crossover appearances](https://memory-alpha.fandom.com/wiki/Character_crossover_appearances) on Memory Alpha.

## Timeline

The timeline shows in which year each episode and each film plays, from 2151 to the far future. The height of a column is the number of episodes and films. The bright part is what you watched. Click a year to see its series and films.

A story with time travel is in the year in which the crew lives. If the year of a season is a spoiler, the timeline shows it in gray until you watched one of its episodes.

## How it works

- The board is a static page. It has no build step and no dependencies.
- The workflow `Refract sync` runs every 3 hours and after each push to `main`.
- The workflow gets the watched episodes and films of each person from the Refract API. Then it publishes the site to GitHub Pages.
- Without a Refract key, visitors can mark episodes by hand. The browser stores these marks.
- If `people.json` has one person, the board shows this person. If it has more, the board shows a ranking, and each person has a link such as `#kanti`.

## Setup

1. Make sure that `main` is the default branch.
2. Open Settings → Pages. Select the source "GitHub Actions".
3. In the Refract app, open "Access and connected apps" from the Integrations screen.
4. Create a personal key with only the scope `history:read`. Refract shows the key only one time.
5. In the repository, open Settings → Secrets and variables → Actions.
6. Add a repository secret with the name `REFRACT_KEY_KANTI`. The value is the key.
7. Open Actions → Refract sync. Click "Run workflow".

If the key has an expiry date, replace the secret before that date.

To add a person, add the name in capital letters to `people.json`. Then add the secret `REFRACT_KEY_<NAME>`.

## Development

The page uses JavaScript modules, so it needs a web server:

```sh
npm test
python3 -m http.server
```

| File | Content |
| --- | --- |
| `data/catalog.js` | Series, seasons and films, with the TMDB numbering |
| `data/achievements.js` | Achievements and missions, without spoilers |
| `data/tags.js` | Extra marks, for example for time travel and crossovers |
| `data/years.js` | The year of each season and film, for the timeline |
| `data/reveals.js` | Titles and texts of the open cards, target years and guests, encoded |
| `assets/progress.js` | Rules: what is open, ranks, next achievement, timeline |
| `assets/app.js` | The page |
| `scripts/sync.mjs` | Gets the progress and builds the site |

### Add a season

1. Find the season on [themoviedb.org](https://www.themoviedb.org). Refract uses the same numbers.
2. Add one line to the series in `data/catalog.js`.
3. Add the year to `data/years.js`.
4. Add the episodes with a mark to `data/tags.js`.
5. For each time travel story and each crossover, add the target year (`time`) or the guests (`cross`). The section "Change a text" tells you how.
6. Run `npm test`.

If Refract reports an episode that the catalog does not have, the board shows a hint.

### Change a text

Warning: `reveals.local.json` contains spoilers.

1. Run `node scripts/reveals.mjs decode`. This writes `reveals.local.json`. Git ignores this file.
2. Edit the file.
3. Run `node scripts/reveals.mjs encode`.

## Privacy

The progress files on the site are public. They contain the names from `people.json`, the watched episodes and films, and the number of rewatches. They contain no dates and no times.

The Refract keys are not in the repository and not on the site. Only the workflow uses them.

GitHub can stop scheduled workflows after 60 days without activity in the repository. If this occurs, start the workflow again in the Actions tab.

## Credits

- The idea comes from [Supernatural Achievements](https://github.com/VashtaNeradan/supernatural-achievements).
- The fonts are [Antonio](https://github.com/googlefonts/antonioFont) and [Barlow](https://github.com/jpt/barlow), under the SIL Open Font License.

This is an unofficial fan project. It has no connection to CBS Studios or Paramount. Star Trek and all related names are trademarks of their owners.
