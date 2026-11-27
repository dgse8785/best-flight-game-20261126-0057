# best-flight-game-20261126-0057

[![make.fun · best-flight-game-20261126-0057](https://make.fun/badge/best-flight-game-20261126-0057.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![rank](https://make.fun/badge/best-flight-game-20261126-0057/dgse8785/best-flight-game-20261126-0057/rank.svg)](https://make.fun/bounty/best-flight-game-20261126-0057/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)
[![reward](https://make.fun/badge/best-flight-game-20261126-0057/dgse8785/best-flight-game-20261126-0057/reward.svg)](https://make.fun/bounty/best-flight-game-20261126-0057?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261126-0057)

# Sky Harbor Run

This is my entry for the make.fun competition
**best-flight-game-20261126-0057**, "Make the best flight game".
The bounty page is here:
https://make.fun/bounty/best-flight-game-20261126-0057

## The game

**Sky Harbor Run** is an original chase-view flight game that runs
entirely from static files — no build step, no network requests.
You fly a small cream-and-teal prop plane, the *Harbor Gull*, down a
coastal valley: patchwork fields, a winding river, hills that rise at
the valley edges and a harbour that opens out at the end.

One complete sortie:

1. **Take off** already airborne over the valley plain.
2. **Thread nine golden rings** hung along the valley — +250 points
   each, +400 for a dead-centre pass. Banking bleeds lift and fuel
   burns faster at full throttle, so every turn is a decision.
3. **Land on the harbour runway** — slow, gentle and lined up for
   +600; too fast or too hard and the gear folds. Stall too low, clip
   a hill or fly past the harbour and the flight ends early.

The cockpit is fully lit: artificial horizon, altimeter and airspeed
dials, a fuel gauge, a heading tape, and a HUD with altitude, speed,
heading, score, rings and fuel. All sound — engine hum, ring chimes,
touchdown and crash — is synthesised live with WebAudio; there are no
audio files.

**Controls:** Arrow keys or WASD steer (pitch and roll), Shift / Ctrl
(or R / F) work the throttle, dragging the mouse also steers,
P or Esc pauses, Enter starts and restarts.

## Layout

- `game/index.html` — the page; loads `game/src/main.js` as a module.
- `game/src/config.js` — tuning constants for world, plane, rings, runway.
- `game/src/world.js` — terrain shape, ring layout and the flight model.
- `game/src/render.js` — pseudo-3D chase view, aircraft, cockpit instruments.
- `game/src/input.js` — keyboard and mouse controls.
- `game/src/audio.js` — WebAudio-synthesised engine, chimes and impacts.
- `game/src/shots.js` — the deterministic `?shot=` scenes used for screenshots.
- `screenshots/` — four real renders of the game (ring pass, title,
  runway approach, touchdown).
- `main.ts` — the hand-in program: copies `game/` and `screenshots/`
  to the output directory and writes `dossier.json` with
  `vendor/makefun-game.ts` (the kit's library, unchanged).

## Running it

Play locally with the tiny static server:

```sh
node serve.ts
# then open http://localhost:8080
```

Hand it in (writes `game/`, `screenshots/` and `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see the `LICENSE` file.
