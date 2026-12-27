# Warrior asset specification

## Runtime architecture

- [Asset loading](../../src/game/pieces/index.ts) resolves GLBs under the Vite base URL and applies the existing faction PBR material. Source generation is the fallback for the full rig.
- [Procedural generation](../../src/game/pieces/forge.ts) emits an indexed mesh with UVs, normals and vertex colors. The [exporter](../../src/game/pieces/generate.mjs) bakes occlusion and writes two representations.
- [Army rendering](../../src/game/board/Army.tsx) uses one stationary instance batch per class and faction. Moving and fighting pieces switch to a skinned actor. Contact shadows and role badges remain batched.
- [Animation clips](../../src/game/pieces/motion.ts) bind to named bones. Weapon trails use the right-hand position and grip calibration. Scene resolution and on-demand rendering remain managed by the battlefield.

## Replacement contract

| Item | Tactical | Combat |
|---|---|---|
| Files | public/assets/models/board/{p,n,b,r,q,k}.glb | public/assets/models/{p,n,b,r,q,k}.glb |
| Mesh | One indexed mesh and one triangle primitive, with no skin | One indexed skinned mesh and one triangle primitive |
| Scale and orientation | +Y up, +Z forward, origin centered on the board square and soles at Y=0 | Same silhouette, scale, axes and origin in bind pose |
| Materials | Shared faction atlas. Packed UVs and linear vertex colors including baked AO | Same UV and color contract. Keep a texture-free GLB for default loading |
| Animation | Rest pose only. Switch to the combat actor for movement | Use existing bone names and rest positions, or supply an adapter that preserves phase timing and hand anchors |

For infantry, preserve the hip root, chest, helm, split cape, both upper arm / elbow / hand chains and both thigh / shin chains. Exact joint names and bind locations are in the [pawn generator](../../src/game/pieces/pawn.ts). The blade follows the calibrated right-hand grip in [armory.ts](../../src/game/pieces/armory.ts). The shield follows the left hand. Both faction variants reference the same geometry and animate identically. Silver steel, blue cloth and restrained metallic trim identify Silver Kingdom. Blackened steel and crimson cloth identify Crimson Dominion.

Use the same on-board footprint when replacing the level of detail. Spend tactical geometry on class silhouette, shield and helmet. Reserve faces, hands, rivets and narrow straps for close views. Keep faction cues independent of fidelity, with no additional draw groups or per-piece textures. For any new rig, validate all referenced bones, sole alignment, gait, guard, attack/defense and the combat-to-tactical swap. Repeat the visible GPU benchmark and compare frames, calls and submitted triangles to the last approved build.

From the repository root, export only the pawn with:

```sh
node --import tsx src/game/pieces/generate.mjs p
node --import tsx src/game/pieces/generate.mjs --board p
```
