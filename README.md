# Rotation trainers

Practice a raid rotation in your browser, on a target that never dies. Every cast is checked against the priority list from [WoWSims Forever](https://github.com/wowsims/forever), and each fight ends with what cost you damage.

**[Open the trainers](https://spectroux.github.io/forever-rotation-trainers/)**

They're for World of Warcraft: Forever, free, and there's nothing to install. You'll need a computer with a keyboard. If something looks wrong, please [open an issue](https://github.com/spectroux/forever-rotation-trainers/issues).

![The front page: a propeller hat with a class on each panel, and the mage specs beside it.](docs/front-page.png)

## The trainers

| Trainer | Class and build | Built from |
|---|---|---|
| [Arcane Fire](https://spectroux.github.io/forever-rotation-trainers/arcane-fire.html) | Mage, 32/16/3 | Sim versions 1.0.45 to 1.0.74, 13 to 16 December 2026 |
| [Fire](https://spectroux.github.io/forever-rotation-trainers/fire.html) | Mage, 16/32/3 | Sim version 1.0.125, 22 December 2026 |
| [Frost](https://spectroux.github.io/forever-rotation-trainers/frost.html) | Mage, 18/0/33 | Sim version 1.0.92, 18 December 2026 |
| [Affliction](https://spectroux.github.io/forever-rotation-trainers/affliction.html) | Warlock, 35/11/5 with Wrack | Sim version 1.0.92, 18 December 2026 |
| [Fury](https://spectroux.github.io/forever-rotation-trainers/fury.html) | Warrior, two weapons | Sim version 1.0.115, 21 December 2026 |

More classes are being built. The front page marks those as work in progress.

Fire and Arcane Fire use the damage figures from the mage changes of 23 December 2026. Those changes left Frost's spells alone.

## What they do

- Play a fight of the length you pick, with procs, cooldowns, spell queueing and mana or rage.
- Compare each press with the sim's list and say why the list wanted something else.
- Accept either choice where the sim finds next to no difference.
- Pause on a mistake and explain it, if you switch that on.
- Keep a log of your attempts, so you can see whether a habit is improving.
- Use your own keybinds.

## What the numbers mean

The damage is a simple model tuned to land near the sim. Read your score against the trainer's own target, since it won't match a real combat log. The trainers leave out movement, target swaps and trinkets.

## Running a copy

Download the repository and open `index.html` in a browser. It works offline, with letters in place of the icons. A trainer's HTML file also plays by itself, in a plainer look.

`npm test` runs the checks with Node 22 and has nothing to install first. [CONTRIBUTING.md](CONTRIBUTING.md) has the rest.

## Privacy

Settings and attempts stay in your browser. There are no analytics. Spell icons load from Wowhead's image server, and the site is hosted by GitHub Pages.

## Credits and licence

The rotations, rules and figures come from [WoWSims Forever](https://github.com/wowsims/forever), under the MIT licence. You can run the full sims at [wowsims.com/forever](https://wowsims.com/forever).

This code is MIT too: see [LICENSE](LICENSE), and [NOTICES.md](NOTICES.md) for WoWSims' notice, the icons, the fonts and the mage.

An unofficial fan project, with no connection to Blizzard Entertainment, WoWSims or Wowhead. World of Warcraft and its names and icons belong to Blizzard Entertainment.

Made by [Spectroux](https://www.twitch.tv/spectroux), who also makes [Culinarian](https://github.com/spectroux/culinarian), a cooking view for Obsidian.
