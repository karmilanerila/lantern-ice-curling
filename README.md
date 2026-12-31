# Lantern Ice — Championship Curling

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/karmilanerila/lantern-ice-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/karmilanerila/lantern-ice-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

A complete curling game in the browser: a night rink lit by paper lanterns,
seen from above, with the house, both teams' stones, sweeping brush trails,
and the end, hammer and score always on screen.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` statically).
No network, no dependencies.

- **Match**: 4 ends, 4 stones per team per end. The hammer team throws last.
  Closest stone to the button scores; the hammer passes to the team scored on.
  A tie after 4 ends goes to an extra end.
- **Throw**: drag back from the stone and release, or ←/→ aim, ↑/↓ weight,
  Enter throws. The dotted guide bends with your handle.
- **Handle**: Q/E sets the curl direction; the stone curls more as it slows.
- **Shot calls**: 1 Draw, 2 Guard, 3 Takeout — the skip's broom marks the
  target and the weight meter marks the called weight.
- **Sweep**: hold SPACE or the mouse while your stone slides. Sweeping leaves
  a glowing brush trail, carries the stone farther and straightens its line.
- **Rival skip**: reads the house and calls draws, guards and takeouts, with
  its own sweepers. Hog-line and back-line rules remove dead stones.
- P pause · M mute · R rematch. Sound is synthesised with WebAudio.

## Structure

- `game/index.html` — page shell
- `game/src/config.js` — sheet geometry, teams, tuning
- `game/src/physics.js` — friction, curl, sweeping, collisions, scoring
- `game/src/ai.js` — the rival skip's shot planning and sweeping
- `game/src/render.js` — lantern rink, ice, house, stones, HUD
- `game/src/audio.js` — synthesised rink audio
- `game/src/main.js` — match flow, input, ends and hammer
- `main.ts` + `vendor/makefun-game.ts` — make.fun dossier hand-in
- `screenshots/` — real renders of the game

MIT licensed. Original art, names and code.
