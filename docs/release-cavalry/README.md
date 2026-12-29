# Mounted knight creative review

The mounted knight now wears a close cavalry armet with a narrow sight slit, compact field-color tie, and restrained metal trim. The horse has a split saddle cloth, breastplate and chamfron, visible fetlocks and tapered lower legs. Silver Kingdom uses the existing silver and blue atlas variant. Crimson Dominion uses blackened steel and crimson from the same system. Both use one shared tactical mesh and one shared combat rig.

![Current and revised cavalry for both factions, shown with the same camera and lighting](knight-closeups.jpg)

| Model | Main triangles | Review triangles | Main size | Review size |
|---|---:|---:|---:|---:|
| Tactical | 7,436 | 6,516 | 414,248 B | 344,704 B |
| Combat | 14,496 | 12,840 | 1,009,712 B | 865,680 B |

The names, hierarchy and bind transforms of all 26 combat bones match the main-branch export. The tactical GLB has one indexed primitive with no skin. The hooves touch Y=0 in both bind poses. These exports contain no embedded textures.

The normal knight move keeps the horse at board height, with the existing gait animating its legs. The attack keys keep the hind leg height steady, lower the lance through impact and recover to the original hold. In the test fixture, the modeled tip reaches the defender height at the contact key. This is authored choreography rather than a collision simulation. The optional cinematic camera and presentation are separate from the default tactical path.

Model changes are original project geometry and share the [project asset license](../../ASSET_LICENSES.md). The knight uses the existing atlas, instanced tactical rendering and motion library. Regenerate the combat and tactical GLBs with:

```sh
node --import tsx src/game/pieces/generate.mjs n
node --import tsx src/game/pieces/generate.mjs --board n
```

Creative review should assess the horse and rider silhouette, the smaller shield and lance pennon, and the lance strike at the default tactical camera. The head and horse are still procedural sculpts and retain visible stylization at close range.
