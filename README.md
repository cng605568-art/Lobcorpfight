# Lobotomy Corporation: Abnormality Battle Simulator

A free, non-commercial fan-made battle simulator themed around the Abnormalities of **Lobotomy Corporation**. Select two Abnormalities for a duel or release three to twelve into a mass containment breach.

This project is an unofficial fan work and is not affiliated with Project Moon. All Lobotomy Corporation characters, Abnormalities, names, settings, and concepts belong to Project Moon. No commercial use is intended.

## Run locally

```sh
npm install
npm run dev
```

## Verify

```sh
npm test
npm run build
```

## Simulation controls

| Control | Purpose |
| --- | --- |
| Initiate containment | Starts the current duel or mass breach |
| Replay recorded simulation | Replays the same seeded fight with the same starting switches |
| Cinema mode | Hides the manager terminal and frames the fight for recording |
| Simulation speed | Runs at 1x, 2x, or 4x |
| Second / Third Trumpet | Escalates combat damage and pace |
| Spawn Clerks | Adds low-threat Clerk units to the arena |
| Damage readout | Toggles floating damage numbers |

Keyboard shortcuts: **Space** starts, **R** replays, **C** toggles Cinema mode, and **1 / 2 / 4** changes speed.

## Abnormality roster

| Slot | Abnormality | Risk |
| --- | --- | --- |
| 01 | Punishing Bird | ZAYIN |
| 02 | Scorched Girl | TETH |
| 03 | Der Freischütz | HE |
| 04 | Funeral of the Dead Butterflies | HE |
| 05 | Little Red Riding Hooded Mercenary | WAW |
| 06 | Big and Will be Bad Wolf | WAW |
| 07 | Queen of Hatred | WAW |
| 08 | Big Bird | WAW |
| 09 | Judgement Bird | WAW |
| 10 | Mountain of Smiling Bodies | WAW |
| 11 | Nothing There | ALEPH |
| 12 | Blue Star | ALEPH |

## Architecture and compatibility

| Path | Responsibility |
| --- | --- |
| `src/engine/fighters.ts` | Abnormality definitions, forms, resistances, and moves |
| `src/engine/battle.ts` | Seeded deterministic combat simulation at 60 steps per second |
| `src/game/stageView.ts` | Stage renderer and animation playback |
| `src/game/sprites.ts` | Sprite loading, replay-safe one-shot playback, and speed retiming |
| `src/data/sprites.json` | Existing sprite form dimensions and keys |
| `src/data/clips.json` | Animation clip timing and hit frames |
| `scripts/prep-assets.py` | Local asset compression utility |

The existing simulation loop, replay behavior, Cinema mode, sprite renderer, and asset compression script are preserved. Local sprite locations are documented in `src/data/sprites.json`; each form uses its own `/sprites/<form-id>/` folder with idle, walk, attack, dead, and still WebP files. Existing animation hit-frame timings remain in `src/data/clips.json`. The original fighter IDs, form sprite keys, clip keys, and the combat engine's internal damage channel IDs remain stable for compatibility with existing placeholder assets. RED / WHITE / BLACK / PALE are presentation labels layered over the same four internal damage channels. The facility ledger converts engine events into themed alert text at display time without modifying the seeded event stream.

The sprite path entries in `sprites.json` and `clips.json` document the local folder layout. Animated WebP files carry their own frame durations; `clips.json` keeps the simulation's action durations and hit-frame markers.

## Sprites

Every clip is Lobotomy Corporation art from the [Lobotomy Corporation Wiki](https://lobotomycorporation.wiki.gg). Each clip has its own entry under `clips` in `src/data/sprites.json`: its size on stage (`w`, `h`), the point inside it that stands on the unit's feet (`ax`, `ay`), and `flip` for art that faces left. The stage draws each clip at that size, so clips of different shapes never get stretched into one box. Attack and special clips are retimed to their `dur` in `clips.json`, so the visual hit lines up with the simulation.

Where the wiki only has a still picture (Punishing Bird, Scorched Girl, Nothing There) or no clip for a move, the importer animates the real art in code (breathing, walking, lunging, recoil, collapse). `wiki_import` in `sprites.json` records the source file of every clip and whether it was animated in code.

To change a sprite, edit the `IMPORT` map in `scripts/wiki-sprites.py` and run the **Wiki sprites** workflow from the Actions tab:

| Mode | What it does |
| --- | --- |
| `discover` | Commits numbered preview sheets of every wiki file for each Abnormality to `tools/wiki-preview/` |
| `categories` | Lists the wiki's two sprite-animation categories and previews files whose names match no known Abnormality |
| `import` | Rebuilds `public/sprites` and `sprites.json` from the `IMPORT` map, keeping each clip under 190 KB and `/public` under 15 MB |

It runs in GitHub Actions because it needs to reach the wiki.

### Spine renders from the game files

Some forms use renders of their real in-game Spine animations instead of wiki GIFs. `scripts/spine-render.py` renders a Spine 3.6 skeleton ripped from the game (the `.bytes` skeleton with its `.atlas.bytes` and the texture the atlas names, all in one folder) in headless Chrome. `A+B` chains animations into one clip and a trailing `~` plays one backwards:

```
python scripts/spine-render.py path/to/Butterfly.bytes tools/spine-renders/funeral default walk attack_side_2 dead
python scripts/spine-render.py path/to/matan.bytes tools/spine-renders/freischutz Default=default "Ready+Shoot=ready_shoot" Shoot=shoot
python scripts/spine-render.py "path/to/mouth monster.bytes" tools/spine-renders/mountain Level1_Default=l1_default Level1_Walk=l1_walk Level1_Attack=l1_attack Dead=l1_dead Level2_Change=l2_change Level2_Walk=l2_walk Level2_Attack=l2_attack "Level2_Change~+Dead=l2_dead" d=l3_still Level3_Walk=l3_walk Level3_Attack_01=l3_attack "Level3_Change~+Level2_Change~+Dead=l3_dead"
python scripts/spine-render.py path/to/employee.bytes tools/spine-renders/clerk Standing_1=standing Walk_Default_01=walk Attack_Knife_01=knife Dead_01=dead
python scripts/wiki-sprites.py import --only=no-such-address,ferrule,overpacked-1,overpacked-2,overpacked-3,stray-mitten
```

In an AssetRipper export these sit in `Assets/TextAsset` and `Assets/Texture2D`. The employee is `skeleton_3.bytes` with `skeleton.atlas_15.bytes` and `skeleton_13.png` (renamed to `employee.bytes`, `employee.atlas.bytes` and `skeleton.png`); the rip numbers skeletons, atlases and textures separately, so they are matched by the part names in the atlas.

### Unity renders from the game files

Punishing Bird, Scorched Girl and Nothing There aren't Spine skeletons in the game: they are Puppet2D rigs (sprites, meshes and skinned meshes on a bone hierarchy) played by Unity AnimationClips. AssetRipper only writes those clips with **Export → Export all files** (a Unity project), not with "Export primary content". `scripts/unity-render.py` reads the prefab and its clips from that export, poses the rig per frame (including Puppet2D's two-bone leg IK and the on/off, colour and sprite-swap keys) and draws it in headless Chrome:

```
A=path/to/ExportedProject/Assets; P=Resources/prefabs/unit/creatureanimator
python scripts/unity-render.py $A $P/SmallBird.prefab tools/unity-renders/punishing-bird smallbird_default_Baked=idle smallbird_fly_Baked=fly FlyAttack=peck "smallbird_attack_instantAttackPrev_Baked+smallbird_attack_instantAttackEnd_Baked=bite" --ppu 400
python scripts/unity-render.py $A $P/MatchGirl.prefab tools/unity-renders/scorched-girl MathcedGirl_Default=idle 걷기=walk MatchedGIrl_Special=special --ppu 200 --hide Shadow,Mark --opaque head,head2,head3,body,body2,body3,tail_B,tail_B-3,tai_B-2,tail_F,tail_F3,taolF-2,eye1,eye2,eye3,mouth1,mouth2
python scripts/unity-render.py $A $P/Nothing.prefab tools/unity-renders/nothing-there-1 변신1_default_Baked=idle 변신1_달림_Baked=run 변신1_공격1_Baked=attack 변신1_죽음_Baked=dead --animator Lv1 --hide Shadow --ppu 150
python scripts/unity-render.py $A $P/nothing/Lv2.prefab tools/unity-renders/nothing-there-3 아무것도없는_변신2_default_Baked=idle 아무것도없는_변신2_이동_Baked=move 아무것도없는_변신2_데드신_Baked=goodbye 아무것도없는_변신2_스킬1_Baked=hello --ppu 100
python scripts/wiki-sprites.py import --only=clasp,ten-past,second-chair,second-chair-open
```

The big Nothing There clips are 15–20 MB of YAML each, so its render takes a few minutes. These forms use `world_anchor`: every clip keeps the feet where the idle has them, as the game positions them, instead of standing each clip on its own lowest pixel.

The renders stay on your machine (`tools/spine-renders/` is ignored by git); only the finished sprites are committed. A `local` clip whose render isn't present, as in GitHub Actions, keeps the sprite already in the repo, and `--only=` rebuilds just the named forms without touching the rest. Pushing to a `sprites/*` branch with `[wiki:discover]` or `[wiki:import]` in the commit message runs it too.

## Stage and sound

The stage is Angela's control room behind the Sephirah monitor wall, with the desk and chair painted out of the floor so the fighters have room. It is built from the game's `AngelaBackground.png`:

```
python scripts/build-stage.py path/to/AngelaBackground.png
```

Every sound is Lobotomy Corporation's own: each Abnormality's moves use its in-game attack sounds, fights play the First Trumpet theme, the Third Trumpet plays its own theme, and the alarm is the game's alarm. `tools/audio/lobcorp.py` cuts them from the game's `.ogg` files (the table at its top says which file each sound comes from), and cuts the music loops a whole number of bars long with a crossfaded seam:

```
npm run audio -- path/to/Audio_SFX
```

## Copyright and fan-project notice

This is a free, non-commercial fan project made for entertainment. Lobotomy Corporation and all related characters, Abnormalities, names, artwork, music, worldbuilding, and concepts are the property of **Project Moon**. This project does not claim ownership of those properties and is not endorsed by or affiliated with Project Moon.
