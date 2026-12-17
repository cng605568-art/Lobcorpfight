# Unclaimed

Twelve things nobody came back for, fighting it out on platform zero. Pick two, or let them all go at once.

A battle simulator that runs entirely in the browser: Vite, React, TypeScript and Tailwind, with no server. The characters, animation, sound effects and music are original and were made for this project.

## Run it

```sh
npm install
npm run dev
```

## Put it on Vercel

Import this repository at vercel.com/new and press Deploy. The Vite preset is picked up from `vercel.json`, and there are no environment variables. Everything in `/public` comes to about 9 MB.

## Controls

| Key | Does |
| --- | --- |
| Space | Start, or fight again |
| R | Replay the same fight, hit for hit |
| C | Cinema mode on or off |
| 1, 2, 4 | Speed |

**Cinema mode** hides everything except the fight and goes full screen. Its buttons fade out after two seconds. It reframes for tall windows too, so 9:16 clips work. Turn off "Damage numbers" for a cleaner plate.

**Replay** reuses the random seed along with the mitten and alarm settings the fight began with. If you flip those switches part-way through, the replay will not match.

## Where things are

| Path | What |
| --- | --- |
| `src/engine/fighters.ts` | The 12 fighters: health, speed, resistances, moves |
| `src/engine/battle.ts` | The fight itself. No DOM, fixed 60 steps a second, seeded |
| `src/game/stageView.ts` | Draws the fight with positioned `<img>` elements and CSS transforms. No canvas |
| `src/game/sprites.ts` | Restarts one-shot WebPs and speeds them up for 2x and 4x |
| `src/data/clips.json` | Clip lengths and hit times, shared by the art and the engine |
| `tools/art`, `tools/audio` | Source for every sprite, the backdrop, the sounds and the music |
| `scripts/prep-assets.py` | Compresses your own files to fit the limits |

## Scripts

```sh
npm test                  # engine rules, missing files, size limits
npm run build             # type-check and build
npm run balance -- 40     # win rate for every pairing, 40 fights each
npm run balance -- 40 mittens
npm run art               # redraw every sprite
npm run art -- clasp      # redraw one
npm run art:stage         # redraw the platform
npm run audio             # re-render sound and music (needs numpy, scipy, ffmpeg)
```

## Use your own art or sound

`scripts/prep-assets.py` works on a local folder of files you made or have permission to use. It never downloads anything.

```
raw/
  sprites/my-fighter/idle.gif
  sprites/my-fighter/walk.gif
  sprites/my-fighter/attack.gif
  sprites/my-fighter/dead.gif
  audio/thud.wav
```

```sh
pip install pillow
python scripts/prep-assets.py raw
```

GIFs become animated WebP at 320 px tall or less and under 300 KB. Audio becomes mp3 at 96 or 128 kbps. It fails if `/public` would go over 15 MB.

To add a fighter:

1. Keep every clip the same size, facing right, with the feet 22 px above the bottom edge.
2. Add the printed size to `src/data/sprites.json`.
3. Add the attack's length and hit times to `src/data/clips.json`.
4. Add an entry to `src/engine/fighters.ts`, plus a `still.webp` for the menu.

`npm test` tells you if anything is missing.

## Fonts

Big Shoulders Display and Overpass, both under the SIL Open Font License.
