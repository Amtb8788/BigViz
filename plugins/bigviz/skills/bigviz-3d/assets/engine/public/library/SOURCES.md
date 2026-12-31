# Asset library: sources and licences

Everything in this folder is a converted copy of third-party work under a permissive licence.
The rest of the repository is MIT. Keep this file and `licenses/` next to the assets whenever
you redistribute them, including inside a built site (`vite build` copies the whole folder).

| Files | Source | Licence |
|---|---|---|
| `textures/*` | [Poly Haven](https://polyhaven.com) textures (table below) | CC0 1.0 |
| `sky/*` | [Poly Haven](https://polyhaven.com) skies (table below) | CC0 1.0 |
| `people/*` | [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) avatar library, commit `0943055db6ec570bcef9f2c8b41c9e5467c808f9` | MIT, [full text](licenses/microsoft-rocketbox-MIT.txt) |
| `robot-dog.glb` | Unitree Go2 model from [MuJoCo Menagerie](https://github.com/google-deepmind/mujoco_menagerie), commit `6da8b971844845de6ab27315aacc3a3fea4ddb8e` | BSD-3-Clause, [full text](licenses/unitree-go2-BSD-3-Clause.txt) |

## Poly Haven ids

CC0 asks for no credit; the ids are listed so the files can be traced and rebuilt.
Asset page: `https://polyhaven.com/a/<id>`.

| Engine name | Id | Engine name | Id |
|---|---|---|---|
| asphalt | `asphalt_02` | granite | `granite_tile` |
| paving | `rectangular_paving` | plaster | `grey_plaster` |
| pavement | `concrete_pavement_02` | rock | `rock_face_03` |
| concrete | `concrete_wall_008` | epoxy | `hangar_concrete_floor` |
| slab | `concrete_floor_worn_001` | corrugated | `corrugated_iron_02` |
| soil | `brown_mud_dry` | plate | `metal_plate` |
| grass | `leafy_grass` | sky/day | `autumn_field_puresky` |
| gravel | `gravel_floor_02` | sky/night | `qwantani_night_puresky` |

## Rocketbox avatars

| File | Avatar |
|---|---|
| `worker-a` | `Construction_Male_01` |
| `worker-b` | `Construction_Male_04` |
| `guard` | `Security_Male_01` |
| `office-m` | `Business_Male_01` |
| `office-f` | `Business_Female_01` |
| `motion.json` | clips `m_walk_neutral`, `m_idle_neutral_01` |

Changes: simplified, re-posed onto the engine rig, textures packed into one atlas per person,
reflective vests added to the two workers.

## Robot dog

Changes: parts merged into one skinned mesh and simplified, recoloured, maker's logo, sticker and
lettering removed. The licence does not let you use the maker's name to endorse or promote your
product: describe it as "robot dog", do not present it as an official or endorsed model.

## Rebuilding

The converters are in `tools/library/`. They read a local folder with the original downloads
(`texture/`, `sky/`, `people/`, `robot-dog/`), which is not part of the repository.

```bash
npm i --no-save meshoptimizer@1.3.0
node tools/library/people.mjs <assets>/people public/library/people
python -I tools/library/people.py <assets>/people public/library/people
node tools/library/dog.mjs <assets>/robot-dog public/library
python -I tools/library/surfaces.py <assets> public/library   # needs pillow, numpy
```
