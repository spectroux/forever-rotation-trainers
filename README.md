# Rotation trainers

Practice a raid rotation in your browser, on a target that never dies. Every cast is checked against the priority list from [WoWSims Forever](https://github.com/wowsims/forever), and each fight ends with what cost you damage.

**[Open the trainers](https://spectroux.com/)**

They're for World of Warcraft: Forever, free, and there's nothing to install. Use a computer with a keyboard, or a phone: phone mode turns the fight sideways and puts big buttons under your thumbs. If something looks wrong, tell me [on Discord](https://discord.gg/4pSBaJEktU) or [open an issue](https://github.com/spectroux/forever-rotation-trainers/issues).

![The front page: a propeller hat with a class on each panel, and the mage specs beside it.](docs/trainers.png)

## The sim charts

Trinkets, trinket pairs and races for the same specs and for the tanks, ranked by the simulator: [open the charts](https://spectroux.com/charts/). The tab at the top of every page swaps between them, and stays on the spec you're looking at. The figures are from sim version f93a490, 25 December 2026, in the sim's best gear. Tanks are ranked by damage or by threat, and the trinkets that keep you alive are listed without a rank.

## The trainers

These five came first.

| Trainer | Class and build | Built from |
|---|---|---|
| [Arcane Fire](https://spectroux.com/trainers/arcane-fire.html) | Mage, 32/16/3 | Sim versions 1.0.45 to 1.0.74, 13 to 16 December 2026 |
| [Fire](https://spectroux.com/trainers/fire.html) | Mage, 16/32/3 | Sim version 1.0.125, 22 December 2026 |
| [Frost](https://spectroux.com/trainers/frost.html) | Mage, 18/0/33 | Sim version 1.0.92, 18 December 2026 |
| [Affliction](https://spectroux.com/trainers/affliction.html) | Warlock, 35/11/5 with Wrack | Sim version 1.0.92, 18 December 2026 |
| [Fury](https://spectroux.com/trainers/fury.html) | Warrior, two weapons | Sim version 1.0.115, 21 December 2026 |

Fire and Arcane Fire use the damage figures from the mage changes of 23 December 2026. Those changes left Frost's spells alone.

The rest are new, and need trying out by people who play the class. They play the sim itself in the page, all from sim version 461de2d, 22 December 2026.

| Class | Builds |
|---|---|
| Druid | [Balance](https://spectroux.com/trainers/balance.html), [Feral cat](https://spectroux.com/trainers/cat.html) |
| Hunter | [Beast mastery](https://spectroux.com/trainers/bm.html), [Marksmanship](https://spectroux.com/trainers/mm.html), [Survival (ranged)](https://spectroux.com/trainers/sv.html), [Survival (weaving)](https://spectroux.com/trainers/sv-weave.html), [Survival (melee)](https://spectroux.com/trainers/sv-melee.html) |
| Mage | [Arcane](https://spectroux.com/trainers/arcane.html), [Frostfire bolt](https://spectroux.com/trainers/frostfire.html) |
| Paladin | [Retribution (unsealed wrath)](https://spectroux.com/trainers/ret-wrath.html), [Retribution (holy shock)](https://spectroux.com/trainers/ret-shock.html) |
| Priest | [Shadow](https://spectroux.com/trainers/shadow.html) |
| Rogue | [Assassination (mutilate)](https://spectroux.com/trainers/mutilate.html), [Combat (venom)](https://spectroux.com/trainers/combat-venom.html), [Combat (adrenaline rush)](https://spectroux.com/trainers/combat.html), [Combat (backstab)](https://spectroux.com/trainers/combat-daggers.html), [Subtlety (death mark)](https://spectroux.com/trainers/hemo-deathmark.html), [Subtlety (slice and dice)](https://spectroux.com/trainers/hemo.html) |
| Shaman | [Elemental](https://spectroux.com/trainers/elemental.html), [Enhancement](https://spectroux.com/trainers/enhancement.html) |
| Warlock | [Demonology (fire brand)](https://spectroux.com/trainers/demo-fire.html), [Demonology (shadow brand)](https://spectroux.com/trainers/demo-shadow.html), [Destruction](https://spectroux.com/trainers/destruction.html) |
| Warrior | [Arms](https://spectroux.com/trainers/arms.html), [Fury (two-hander)](https://spectroux.com/trainers/fury-2h.html) |

## What they do

- Play a fight of the length you pick, with procs, cooldowns, spell queueing and mana or rage.
- Compare each press with the sim's list and say why the list wanted something else.
- Accept either choice where the sim finds next to no difference.
- Pause on a mistake and explain it, if you switch that on.
- Keep a log of your attempts, so you can see whether a habit is improving.
- Use your own keybinds.

## What the numbers mean

Read your score against the trainer's own target, since it won't match a real combat log. In the five older trainers the damage is a simple model tuned to land near the sim, and movement and trinkets are left out. The new ones run the sim, and weigh a press by playing the fight on from there. All of them leave out target swaps.

## Running a copy

Download the repository and open `index.html` in a browser. It works offline, with letters in place of the icons. The five older trainers' HTML files also play by themselves, in a plainer look.

`npm test` runs the checks with Node 22 and has nothing to install first. [CONTRIBUTING.md](CONTRIBUTING.md) has the rest.

## Privacy

Settings and attempts stay in your browser. There are no analytics. The icons, fonts and scripts all come from the site itself, which is hosted by GitHub Pages.

## Credits and licence

The rotations, rules and figures come from [WoWSims Forever](https://github.com/wowsims/forever), under the MIT licence. You can run the full sims at [wowsims.com/forever](https://wowsims.com/forever).

This code is MIT too: see [LICENSE](LICENSE), and [NOTICES.md](NOTICES.md) for WoWSims' notice, the icons, the fonts and the mage.

An unofficial fan project, with no connection to Blizzard Entertainment or WoWSims. World of Warcraft and its names and icons belong to Blizzard Entertainment.

Made by [Spectroux](https://www.twitch.tv/spectroux), who also makes [Culinarian](https://github.com/spectroux/culinarian), a cooking view for Obsidian.
