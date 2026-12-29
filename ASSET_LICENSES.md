# War of Kings asset manifest

Local paths are relative to this repository. Runtime assets load from the game origin. The installed npm versions are locked in package-lock.json. The build collects dependency notices into dist/third-party-licenses.md.

| Asset | Creator and source | License and attribution | Local location | Changes |
|---|---|---|---|---|
| Marble Rock 01 | Amal Kumar, [Poly Haven](https://polyhaven.com/a/marble_rock_01) | CC0, none required | public/assets/textures/marble_rock_01_{diff,nor_gl,rough}_1k.jpg | Unmodified 1K diffuse, OpenGL normal and roughness maps, tinted and tiled in shader |
| Castle Wall Slates | Rob Tuytel, [Poly Haven](https://polyhaven.com/a/castle_wall_slates) | CC0, none required | public/assets/textures/castle_wall_slates_{diff,nor_gl,rough}_1k.jpg | Unmodified 1K diffuse, OpenGL normal and roughness maps, vertex-tinted across courtyard walls |
| Monastery Stone Floor | Amal Kumar, [Poly Haven](https://polyhaven.com/a/monastery_stone_floor) | CC0, none required | public/assets/textures/monastery_stone_floor_{diff,nor_gl,rough}_1k.jpg | Unmodified 1K diffuse, OpenGL normal and roughness maps, repeated across courtyard floor |
| Qwantani Dusk 2 (Pure Sky) HDRI | Greg Zaal & Jarod Guest, [Poly Haven](https://polyhaven.com/a/qwantani_dusk_2_puresky) | CC0, none required | public/assets/textures/dusk_sky_1k.hdr | Unmodified 1K HDRI used via `HDRLoader` + `PMREMGenerator` for metallic armor reflections |
| Six original warrior rigs | War of Kings project, [generator](src/game/pieces/generate.mjs) | Project GPL v3 or later, keep license and source | public/assets/models/{p,n,b,r,q,k}.glb | High-tessellation procedural geometry, dual-bone capes, embedded skin and baked grayscale vertex AO |
| Six tactical warrior meshes | War of Kings project, same procedural character definitions | Project GPL v3 or later | public/assets/models/board/{p,n,b,r,q,k}.glb | Lower-tessellation idle geometry with baked occlusion. Regenerate with node --import tsx src/game/pieces/generate.mjs --board |
| Procedural PBR armor atlas | War of Kings project, [materials source](src/game/pieces/materials.ts) | Project GPL v3 or later | Generated in memory at runtime | 1024×1024 albedo, OpenGL normal and roughness/metalness atlas (chainmail, steel, twill damask, leather, wood, gold) |
| Classic Staunton pieces & chess glyphs | War of Kings project, [classic.ts](src/game/pieces/classic.ts), [ChessIcons.tsx](src/components/ChessIcons.tsx), [badges.ts](src/game/pieces/badges.ts) | Project GPL v3 or later | Bundled source | Procedural LatheGeometry Staunton chessmen and vector SVG/Canvas medallions |
| Motion library | War of Kings project, [motion source](src/game/pieces/motion.ts) | Project GPL v3 or later | src/game/pieces/motion.ts | Original class-differentiated keyframes, blended at runtime |
| Courtyard, flags, tiles, torch flames, sky, markings | War of Kings project, [environment source](src/game/environment) | Project GPL v3 or later | src/game/environment/ | Generated geometry, canvas textures and shader effects |
| Silver king menu art | Generated for this project using [OpenAI ImageGen](https://openai.com/), [prompt](docs/ARTWORK.md) | Original generated output, no third-party attribution supplied | public/assets/king.png | Original PNG, CSS crop and shading |
| Instrumental theme | Generated for this project using [OpenAI Sound](https://openai.com/) | Original generated output, no third-party attribution supplied | public/assets/audio/score.mp3 | 55 s WAV encoded to MP3 |
| Courtyard ambience | Generated for this project using OpenAI Sound | Original generated output, no third-party attribution supplied | public/assets/audio/wind.mp3 | 20 s WAV encoded to MP3 |
| Combat and notification cues | Generated for this project using OpenAI Sound | Original generated output, no third-party attribution supplied | public/assets/audio/foley.mp3 | 20 s WAV encoded to MP3, timed clips in src/game/audio/sound.ts |
| Cinzel, Source Sans 3 | [Cinzel Project Authors](https://github.com/NDISCOVER/Cinzel), [Source Sans team](https://github.com/adobe-fonts/source-sans) | SIL OFL 1.1, retain notices | node_modules/@fontsource/{cinzel,source-sans-3} | Latin subsets from Fontsource. License copies included with build |
| Interface icons | [Lucide contributors and Cole Bemis](https://lucide.dev/license) | ISC and MIT, retain notices | node_modules/lucide-react | Bundled React components with custom color and size |
| Stockfish.js 19 Lite single-thread | Nathan Rugg and Stockfish contributors, [source for v19.0.2](https://github.com/nmrugg/stockfish.js/tree/v19.0.2) | GPL v3. Preserve notices, license and corresponding source access when distributing | public/engine/stockfish.{js,wasm} and COPYING.txt | Copied without binary changes from stockfish@19.0.2 with shorter filenames |
| Chess rules | [Jeff Hlywa and chess.js contributors](https://github.com/jhlywa/chess.js) | BSD-2-Clause, retain notices | node_modules/chess.js | Used as installed |

[Poly Haven's license](https://polyhaven.com/license) covers all downloaded texture and HDRI assets. The previously used `rock_wall_09` and `stone_floor` textures were replaced and removed.

Free external character packs evaluated during takeover (Quaternius, KayKit, and CodeLove's `models.codelove.in` catalog) were rejected because the available rigged medieval humanoid models were low-poly/stylized/chibi and would reduce visual seriousness rather than improve it. All six shipped models use the project's upgraded procedural mesh generator. No film, commercial game, or copyrighted soundtrack assets are used.

The project license applies to custom source and original project assets to the extent rights exist. Third-party material retains its own license. Before distributing binaries, supply the corresponding source including the engine source and preserve all notices.

## V1 refinement addition
The four prebuilt armor atlas PNGs in public/assets/models/materials/ are derived from the original project procedural PBR material system and share the project GPL-3.0-or-later license. The runtime retains procedural fallback.

## Phase 2 pawn
The two pawn GLBs are original War of Kings procedural models under GPL-3.0-or-later. Their armor, face, cloth, sword and shield ship as part of the indexed mesh. Both factions use the existing project-owned atlas, with no new textures, recordings, or external model dependencies. The [pawn source](src/game/pieces/pawn.ts) and [asset specification](docs/phase-2-pawn/asset-specification.md) document regeneration and compatibility.

## Mounted knight refinement
The revised cavalry armet, saddle cloth, horse barding, lance and shield are original procedural geometry under GPL-3.0-or-later. The combat and tactical knight use project-owned textures and the existing skeleton. See the [cavalry review](docs/release-cavalry/README.md) for provenance and export instructions.
