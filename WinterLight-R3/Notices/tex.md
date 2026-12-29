# Photo-scanned surface textures

All source textures are CC0 1.0 (public domain), so no attribution is required; credited here anyway.

| key | source |
|---|---|
| concrete | Poly Haven — concrete_slab_wall |
| steel | ambientCG — Metal063 |
| wood | Poly Haven — weathered_planks |
| crate | Poly Haven — old_planks_02 |
| gravel | Poly Haven — gray_rocks |
| rock | Poly Haven — rock_face |
| mfloor | Poly Haven — brown_mud_rocks_01 |
| pGreen, pOlive | Poly Haven — green_metal_rust |
| pRed | Poly Haven — rusty_metal_03 |
| pRust | Poly Haven — rust_coarse_01 |
| pGrey | Poly Haven — blue_metal_plate |
| pWhite | Poly Haven — rusty_metal_02 |
| pBridge | Poly Haven — rusty_metal_sheet |
| bark | Poly Haven — pine_bark |

Poly Haven sets were taken at 1k from the CC0 mirror repositories of github.com/zuujis-cc0 (polyhaven-textures-*), ambientCG
Metal063 from github.com/petroulacl/fps-buildings-env-kit. `tools/make_textures.py` resizes them, folds ambient occlusion into the
albedo, pulls each colour to the mean of the procedural texture it replaces (so lighting and tints stay as tuned), re-paints the
painted metals while keeping the rust, and packs roughness/metalness. `?proc=1` in the URL switches back to the procedural set.
