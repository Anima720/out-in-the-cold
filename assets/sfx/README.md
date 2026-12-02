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
