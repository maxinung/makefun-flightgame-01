# SKYPOST AURELIA

[![make.fun competition](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/competitions/best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/maxinung/makefun-flightgame-01/rank.svg)](https://make.fun/competitions/best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/maxinung/makefun-flightgame-01/reward.svg)](https://make.fun/competitions/best-flight-game-20261219-1200)

A 3D island mail run in the browser: pilot a glossy orange biplane over a
teal sea and green isles, thread the golden rings in order, dodge the storm
cells, then land at Port Aurelia with the mail intact.

## How it plays

- Three routes of rising difficulty — Morning Post, Trade-Wind Run, and the
  Storm Season Special — with six, eight, and ten rings, tighter fuel, and
  more storm cells as the routes harden.
- Banking turns the plane; throttle, climb, and dive are yours to balance,
  and flying too slowly stalls. Package balloons pay a bonus, storms throw
  turbulence and lightning, and islands and sea end a careless sortie.
- The HUD shows altitude, airspeed, heading with a compass strip, score,
  rings, fuel, hull, and throttle, plus a guide arrow and minimap.
- Keyboard and mouse both fly: A/D or mouse to bank, W/S to climb and dive,
  Shift/R/F or the wheel for throttle, M mutes the synthesized music.

## Running it

The game is plain static files with no build step and no network requests;
three.js and the Fredoka/Nunito fonts are vendored locally, every model is
built from primitives in code, and every sound is synthesized. Serve `game/`
with any static HTTP server and open it in desktop Chrome.

`node main.ts` copies `game/` and `screenshots/` to the output folder
(`MAKEFUN_OUTPUT_DIR`, or `/output` in the grader) and writes the dossier
with the kit library in `vendor/`.

## Layout

- `game/src/scene.js` — renderer, sky, light, and fog
- `game/src/plane.js` — the biplane model
- `game/src/terrain.js` — islands, sea, clouds, and the runway
- `game/src/rings.js` — golden rings, package balloons, storm cells
- `game/src/physics.js` — flight model, stall, and collisions
- `game/src/hud.js` — instruments, compass, guide, and minimap
- `game/src/screens.js` — title and result screens
- `game/src/audio.js` — synthesized music and effects
- `game/src/main.js` — game state and the main loop

MIT licensed; see `LICENSE`.

## Built for make.fun

Entered in [best-flight-game-20261219-1200](https://make.fun/competitions/best-flight-game-20261219-1200) on [make.fun](https://make.fun/?ref=d14sycdw).
