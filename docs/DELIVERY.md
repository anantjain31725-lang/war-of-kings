# V1 Refinement baseline — 27 December 2026
This public snapshot contains the current V1 refinement source, all game runtime assets, dependency lockfile, launcher, unit and browser tests. Refinement started from V1 checkpoint f5ac269; original V1 and V2 are preserved outside this repository. Historic local paths and obsolete capture media are not published.

## Verified implementation
- Classic/Living/Warriors modes; six original medieval classes, foot glyphs and enhanced team distinction.
- Rules, local/AI/private-room matches, Stockfish WASM, save/resume, PGN/FEN, clocks and game results.
- Castling, en passant, capture promotion, capture transforms, skip and checkmate surrender.
- Responsive 2D board, optional 3D, mobile capture overlay and automatic return.
- Cached shadow maps, prebuilt 512 px armor atlases, lower-cost raycast geometry, narrower subscriptions and 320 ms quiet-move timeline.

## Evidence
- Independent strict TypeScript check passed; 59 source/test/script files matched the audit snapshot byte-for-byte.
- 72/72 Vitest checks passed across seven files in the recorded audit run.
- 11 browser scenarios passed across nine initial passes and two targeted successful retries (host timing affected the initial AI/checkmate checks).
- Short local Edge benchmark: Warrior pointer interaction approximately 20 to 59 FPS, cold board ready 8.1 to 6.5 s; configured quiet-move duration reduced from 620 to 320 ms. These are not sustained hardware benchmarks.
- Reviewed screenshots: [Warriors board](screenshots/04-warriors-board.jpg), [class lineup](screenshots/05-warrior-class-lineup.jpg), [capture duel](screenshots/07-capture-duel.jpg), [mobile portrait](screenshots/13-mobile-portrait.jpg).

## Open quality work
See the GitHub roadmap and prioritized issues. Real-device tests, all 36 class matchups and long sessions remain unverified. The older benchmark script must be adapted to current controls. Public playable hosting is not yet approved.
