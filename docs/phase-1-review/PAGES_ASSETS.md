# GitHub Pages asset investigation

The [public preview](https://anantjain31725-lang.github.io/war-of-kings/) already serves all six V1 warrior assets. A new browser context initially shows traditional pieces because **Living Chess** is the default. On narrow screens, Auto view opens the **2D** board, whose resting pieces are always chess symbols. For avatars throughout a match, switch to **3D view**, then select **Settings → Gameplay → Display mode → Warriors**. The README now makes this path explicit.

- Public preview: [default Living Chess](pages/deployed-living-default.jpg) and [Warriors](pages/deployed-warriors.jpg). Edge successfully loaded all six GLBs and rendered both armies in Warriors.
- Synchronized Phase 1 Pages build: [default Living Chess](pages/candidate-living-default.jpg) and [Warriors](pages/candidate-warriors.jpg), served locally at the exact `/war-of-kings/` subpath. The browser also completed a Stockfish AI reply, loaded the WASM with HTTP 200, and showed the existing Pages guidance for online rooms.
- Both builds passed checks for 28 public files. These include all six named skinned GLBs, four prebuilt armor atlases, ten environment textures, three audio assets, menu art, credits, and the Stockfish worker, WASM and license. Binaries matched the selected source assets byte for byte. Text notices were compared after line-ending normalization. The model check also verified the six rig nodes and presence of skeleton data.
- See [deployed asset sizes, hashes and runtime responses](pages/deployed.json) and [candidate build asset sizes, hashes and runtime responses](pages/candidate.json). The candidate was built with `npm run build -- --mode pages`.
- The existing Pages and CI workflows, the Vite base path, and base-relative model, worker, menu and texture routes remain in use. The new branch does not publish to the production site. The live screenshots show the deployment from main before Phase 1.

The observed startup display is explained by the saved board view and display mode. This investigation found no missing avatar data or asset path failure on the checked public deployment.
