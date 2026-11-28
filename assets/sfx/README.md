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
