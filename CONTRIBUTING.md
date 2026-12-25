# Contributing

Issues and pull requests are welcome. The most useful report is a cast the trainer called a mistake that you'd make again, with the reason. The [trainer form](https://github.com/spectroux/forever-rotation-trainers/issues/new?template=trainer.yml) asks for what's needed.

## Where things are

| File | What it is |
|---|---|
| `index.html` | The front page. |
| `trainers/` | One page for each build. |
| `arcane-fire`, `fire`, `frost`, `affliction` and `fury` in `trainers/` | The five older trainers. Each is one file with two script blocks: the engine, which has no page code in it, and the page. |
| `look/` | The look they share: the class and spec picker, the page layout, the fonts and the mage. The list of builds, and which are marked new, is at the top of `look/look.js`. |
| `shared/`, `specs/` | For the trainers that run the sim in the page: the engine, the page code they share, and one file for each spec. |
| `lab/` | Test pages, with the scripts only they use. Nothing on the site links to them. |
| `404.html` | Sends an old address on to where the page is now. The trainers were beside `index.html` until 25 December 2026. |
| `test/<trainer>.js` | Plays that trainer's engine and compares it with the sim. |
| `test/site.js` | Checks links, old addresses, credits and version lines on every page. |
| `tools/stamp.js` | Gives changed scripts and styles a new address. |

## Checks

After changing a `.js` or `.css` file, run `node tools/stamp.js`. It gives the changed file a new address on every page, so browsers don't mix it with an older copy.

`npm test` runs everything with Node 22. It also runs on every pull request.

## Changing a rotation

1. Take the priority list from the WoWSims Forever preset, and note the sim version and the date.
2. Change the engine, then compare its cast counts with the sim's. Aim for within 5% on every main spell.
3. Accept both choices where the sim puts them within about 0.3% of each other.
4. Update the version line on the page, the front page and the README, and add a line to `CHANGELOG.md`.

## Rules the trainers keep

- Free, with no adverts or paid extras.
- A visible link to WoWSims on every page.
- No game art or sound files in this repository.
- Nothing about the player leaves their browser.
