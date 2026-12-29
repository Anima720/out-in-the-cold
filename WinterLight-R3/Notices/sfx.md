# Recorded gunshots and reload foley

Cut from **The Free Firearm Sound Library** by Still North Media (Ben Jaszczak, Kickstarter 2014), released under
**CC0 1.0** (no rights reserved). Mirror used: https://github.com/buddingmonkey/FreeFirearmsSFXLibrary.

| Files | Source recording | Used for |
|---|---|---|
| `m4_c*` | AR-15, Prepared SFX D_32P (near) | M4A1 |
| `ak_c*` | AK-47, C_28P (near) | AK-74M, AK-12 |
| `smg_c*` / `smg_f*` | PPSh, P_30P (near) / P_16P (mid) | АКС-74У |
| `pistol_c*` / `pistol_f*` | 1911, A_42P / A_34P | M1911, enemy pistols |
| `shot_c*` / `shot_f*` | Benelli Nova, O_21P / O_17P | Сайга-12, M26 |
| `heavy_c*` / `heavy_f*` | Mosin Nagant, M_21P / M_26P | СВД, PKM, layered under the DShK |
| `rifle_f*`, `rifle_f2*` | AR-15 D_24P, AK-47 C_31P (mid) | distant rifle fire |
| `magin_ar*`, `magout_ar*`, `bolt_ar*` | AR-15 Master Tracks D_4, D_5, D_13 | M4 magazine change, bolt release |
| `magin_ak*`, `magout_ak*`, `bolt_ak*`, `rack_ak*` | AK-47 Master Tracks C_10, C_11, C_13, C_12 | AK family magazine change, charging handle |
| `magin_pistol*`, `magout_pistol*`, `bolt_pistol*` | 1911 Master Tracks A_4, A_5, A_17 | M1911 magazine change, slide release |

Regenerate with `python3 tools/slice_sfx.py "<clone>/Prepared SFX" "<clone>/Master Tracks"` (needs ffmpeg and numpy).
Mechanism clicks during firing and the room/valley reflections are still synthesised in `src/audio.js`.

# Recorded crashes, explosions and wind (`tools/make_impacts.py`)

The old synthesised crash rang four sine partials for about a second, which sounded like a struck bell on the bridge
collapse and the helicopter crash. These files replace it (and the synthesised explosion and the field wind) with
composites cut from CC0 recordings, plus procedural layers made by the same script: scrap-metal grains (2-60 ms noise
bursts through moderate-Q band-passes), low thuds (low-passed noise) and a brown-noise rumble. None of the composites
contains a sustained tone (`tools/audit_sfx.py` measures this). Mono MP3, about 0.6 MB in total.

| Files | Built from | Used for |
|---|---|---|
| `crash_h0`, `crash_h1` (4.6 s) | mechanical explosion / BlastImpact_01, dull explosion, low-frequency explosion, crush, explosion_crunch, break stone, rock impact + grains, thuds, rumble | helicopter crash, a train car or the bridge span landing on the ice |
| `crash_m0`..`crash_m2` (2.2 s) | crush, Break_01/02, BlastImpact_01/03, rock impact + grains, thuds, rumble | car crash, snowmobile rollover |
| `tear0` (3.8 s) | explosion_crunch_004/001, crush, break stone + 160 grains, thuds, swelling rumble | the bridge span shearing off its piers |
| `expl0`..`expl2` (3.4 s) | mechanical explosion, dull explosion, low-frequency explosion, crush, explosion_crunch_001, BlastImpact_03 + rumble | grenades, rockets, vehicle and breach explosions |
| `wind_rec0` (24.6 s) | windy ambient noise, 24 s window cross-faded into a seamless loop (0.3 s wrap-around padding either side), 527 Hz whistle notched out | field wind loop (`loop('wind')`, swapped in once decoded) |

Sources, all released under CC0 1.0 and taken from the OpenGameArt mirrors at https://github.com/zuujis-cc0
(`opengameart-sound-effect`, `-3`, `-6`, `-8`):

- **Various Sound Effects** by Spring Spring - `dull_explosion`, `crush`, `break_stone`, `small_rock_impact` - https://opengameart.org/content/various-sound-effects-0
- **Mechanical Explosion** by Spring Spring - https://opengameart.org/content/mechanical-explosion
- **150 Combat Sound Effects** by untamedpixels - `BlastImpact_01/03`, `Break_01/02`, `explosion_crunch_001/004`, `low_frequency_explosion_000` - https://opengameart.org/content/150-combat-sound-effects
- **windy ambient noise** by Some Weirdo - https://opengameart.org/content/windy-ambient-noise

Regenerate with `python3 tools/make_impacts.py <dir holding partial clones of those four mirrors>` (needs ffmpeg, numpy, scipy).
Bullet strikes by material (`imp_*`), the metal clank and steel gate (`metal`, `clang`), `clink`, the door kick, the ricochet
whine and the glass are still synthesised in `src/audio.js`, built from noise bursts and short inharmonic strikes.

# Recorded footsteps (`tools/make_steps.py`)

The synthesised steps (grain clusters and resonant knocks) never sounded like a boot meeting a surface. `st_<surface><n>`
replace them in `A.steps` once decoded (the synthesised banks stay as the fallback). Each variant is mono, 40-240 ms,
brought to the energy of the old synthetic step through a look-ahead limiter (so every `vol` tuned in `src/player.js`
still holds). About 0.15 MB in total.

| Files | Built from | Used for |
|---|---|---|
| `st_snow0`..`11` | Kenney `footstep_snow_000`-`004` + 7 heel/toe splices (one step's crunch joined to another's tail at the quietest point) | snow ground (most of the game) |
| `st_concrete0`..`10` | 7 hard-soled takes from "Metal footsteps on concrete" (the duller ones; heel + toe) + Kenney `footstep_concrete_000/001/003/004` | bunkers, platforms, concrete slabs |
| `st_metal0`..`9` | the brighter hard-soled takes over a recorded sheet-metal body (Kenney `impact_plate_light`), a < 50 ms low "tonk" (damped modes) and a few loose-grating ticks | catwalks, train roofs and floors, steel decks |
| `st_wood0`..`9` | Kenney `footstep_wood` (hollow board thump, with harmonics added so small speakers carry it) + Kenney `impact_wood_light` tok + a heel click from the hard-soled takes | planks, crates, cabin floors |
| `st_gravel0`..`9` | no recording of boots on gravel exists in the CC0 pools, so: a soft heel thump (Kenney concrete), a crunchy step pitched down (`snd_fox_footstep`) and 14-32 tiny stone clicks (`small_rock_impact`) per step | the mine surface, ore and rock |

Sources, all CC0 1.0:

- **Impact Sounds** by Kenney - `footstep_snow/concrete/wood_000-004`, `impact_plate_light_000-004`, `impact_wood_light_000-004` - https://kenney.nl/assets/impact-sounds (copy used: https://github.com/Boyquotes/kenney-impact-sounds-for-godot)
- **Metal footsteps on concrete** by Thimras - https://opengameart.org/content/metal-footsteps-on-concrete
- **Various Sound Effects** by Spring Spring - `snd_fox_footstep`, `small_rock_impact` - https://opengameart.org/content/various-sound-effects-0

Regenerate with `python3 -I tools/make_steps.py <dir holding partial clones of opengameart-sound-effect-6, -8 and a clone of the Kenney copy named kenney-impact>`
(needs ffmpeg, numpy, scipy). `python3 tools/audit_sfx.py` lists the step banks as `step:<surface>`; none rings longer than 0.15 s.

## Winter sound design

The four new effects `railbed0`, `rotorcraft0`, `windowpane0` and `knockcode0` were generated with OpenAI Sound.
Their sources and loop preparation are documented in [signal-audio.md](../signal-audio.md).

## Dawn defense and campaign interactions

The new mechanical and contact effects were generated with OpenAI Sound. [mix_foley.py](../../tools/mix_foley.py) cuts 31 effects including the lift gate, travel bell, tension, brake, roller impacts and five padded loops. [foley.js](../../src/foley.js) defines playback windows and fallbacks. The cage motor and passing roller sounds track lift motion.

[mix_front.py](../../tools/mix_front.py) cuts the engine stall and two flypast effects, plus four separate orchestral accents in the music directory. Both scripts take the corresponding dry WAV source directory and use FFmpeg and NumPy. Published builds use the MP3 files in the repository directly. The original masters are kept outside the release.
