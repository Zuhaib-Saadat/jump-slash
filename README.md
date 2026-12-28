# Jump Slash

**Play it: https://zuhaib-saadat.github.io/jump-slash/**

A samurai auto-runner: 2D pixel sprites over a 3D world rendered at pixel-art resolution.
Plain JavaScript and three.js, with no build step.

| Action | Phone | Keyboard |
|---|---|---|
| Jump, again in the air, kick off roofs | swipe up | Space / Up |
| Slash (also returns bullets and kunai) | tap | X / Right / click |
| Cut above, or sweep low | tap high, tap low | I, K (or click high, low) |
| Dive in the air, roll on the ground | swipe down | Down / S |
| Pause / mute | top right | P / M |

Ninjas show a bubble with the move that beats them: tap a RUSH, swipe down under a LEAP, swipe up over a LOW DIVE.
Every 3 enemies beaten in a row raise the score multiplier, up to x10. Letting one past or getting hit resets it.
The streak also sets the heat (calm to demon): the run gets up to 37% faster, with harder pieces, and calms down when the streak breaks.
Each new heat level and every 10th enemy in a row put a gem on the next stretch, worth its points times the multiplier.

Beating enemies fills the power bar, up to twice as fast on a high multiplier. A full bar puts a power food on the track:
dragon fruit (wings), cloud candy (endless air jumps), fire ramen (every slash shoots a wave) or a smoke dumpling (nothing sees or hits him).
Enemies let past during a power do not end the streak; getting hit does. Numbers are in `POWERS` and `METER` in `src/sim.js`.

Five maps, picked in the main menu, each with its own light, scenery, weather, tune and favourite level pieces: see `src/maps.js`.

Score comes only from kills, returned shots, coins and hearts, not from distance. Hitting spikes, beams, rockets or falling shells
costs 150 points and a pit costs 200, and the score can go below zero. Enemies and their shots cost a heart but no points.
Food turns up now and then and gives a green heart for 15 seconds (up to 3), which is lost before a red one.

The main menu has Start, Settings (volumes, swipe length, shake, flash, vibration, tips, shadows) and Design (face, clothes, dyes,
slash trail, enemy hit effect). Choices are kept in the browser. Options are listed in `src/looks.js` and drawn in `src/hero.js`;
`src/ui.js` builds the menus. With every piece of clothing off he keeps his underwear.

High scores: `scores.mjs` keeps each player's best in `data/scores.json` (not in git) and serves the top 5 under `/api/`. The copy on
GitHub Pages talks to the game's own server for this (`public/src/net.js`). Players are told apart by a random id made on their device.
To remove an entry, stop the server, edit the file and start it again.

- `npm start` serves `public/` on 127.0.0.1:8090 (`PORT` changes it).
- `npm test` checks the outfits, the scoring and food rules and the ninja cues, then runs a bot that proves every level piece can be finished unhurt, at the slowest and fastest speed.
- Practise one piece: add `?chunk=ceilingPit` to the address (names are in `public/src/chunks.js`); `&speed=235` sets the speed, `?power=wings` starts with a power, `?map=neon` picks a map. Practice runs send no score, except when only the map is set.

`src/sim.js` holds the rules, `chunks.js` the level pieces, `sprites.js` the characters, `world3d.js` the 3D world,
`audio.js` the sound, and `main.js` controls, effects and menus.

Hosting: every push to `main` publishes `public/` to GitHub Pages (`.github/workflows/pages.yml`).
`tools/stamp.mjs` gives each published version its own file addresses, and an open game moves to the newest version by itself at the main menu.
