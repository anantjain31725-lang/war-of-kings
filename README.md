# War of Kings — V1 Refinement
An original medieval chess game blending reliable tactical chess with animated warriors in a castle courtyard. This repository begins with the tested V1 refinement snapshot; historical V1 and V2 are preserved separately.

**[▶ Play Now — free public development preview](https://anantjain31725-lang.github.io/war-of-kings/)**

Play against Stockfish AI or a friend on the same device. Living Chess, Warriors, and Classic modes are available. Online multiplayer requires a separately hosted room server; GitHub Pages hosts only the frontend.

Warriors is the default display mode for new settings. Switch to **3D view** to see the avatars on the board. Living Chess starts with traditional pieces and reveals warriors during captures. The 2D board displays traditional chess symbols in every mode.

![Warriors board](docs/screenshots/04-warriors-board.jpg)

## Run locally
Requires Node.js 22.12+ and npm, a current Chromium-based browser with WebGL 2 for 3D.

    npm ci
    npm run dev

Open http://localhost:5173. Room server runs on port 3210. On Windows, the included Start War of Kings.cmd is an alternative launcher.

- Play against AI (five Stockfish levels), local multiplayer, or private-code rooms (local backend required).
- Chess rules, legal move hints, promotion, PGN/FEN, save/resume, clocks, draws and checkmate. Private rooms are untimed and in-memory.
- Living Chess uses classic Staunton pieces at rest and transforms the two capture participants. Warriors mode uses the six identifiable avatars with small chess glyphs; Classic uses traditional pieces. Choose display mode in Settings → Gameplay. Auto selects 2D on compact portrait and landscape screens. 3D is available from the view switch.
- The 2D board plays moves and captures in place without loading the 3D renderer. If the 3D battlefield fails, choose **Continue in 2D** to keep playing the same match.

## Verification
    npm run lint
    npm test
    npm run build
    npm run e2e

Browser tests use Microsoft Edge by default; install the appropriate supported browser before running them. Stockfish is prepared from the locked npm dependency. No installed dependencies, local secrets, or build output is tracked.

- [Delivery baseline and limitations](docs/DELIVERY.md)
- [Development roadmap](ROADMAP.md)
- [Contribution and review workflow](CONTRIBUTING.md)
- [Asset licenses and provenance](ASSET_LICENSES.md)

## Status
Public development preview (not a finished release). GitHub Actions deploys the tested Pages build from main automatically. Local/AI play works; a separate deployed backend is required for internet-accessible rooms. Original source and project assets are GPL-3.0-or-later; third-party assets retain their own licenses.
