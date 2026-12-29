# War of Kings 1.0 release readiness

## Repository and deployment baseline

The active checkout is `D:\Projects\New folder\war-of-kings-github`. It has the expected GitHub remote and a usable installed dependency tree. The launcher resolves its directory at runtime. The tracked source and config have no reference to the old OneDrive path. Git still lists two inaccessible legacy linked-worktree records for the old paths. The relocated checkout is healthy. The backup directories and archive were left alone.

Baseline main is `4e6d113`, which contains the infantry redesign from [PR #13](https://github.com/anantjain31725-lang/war-of-kings/pull/13) and graphics help from [PR #14](https://github.com/anantjain31725-lang/war-of-kings/pull/14). The deployed HTML loads the same application bundle as a local build of that commit. The deployed graphics help and 31 other runtime assets returned HTTP 200, including 12 GLBs, four shared armor maps, scene textures, audio headers, and both Stockfish files. See [asset responses](pages-assets.json). The no-WebGL browser test opened the help URL and continued the current match in 2D.

The [local production build baseline](desktop-local-baseline.json) ran in focused hardware-accelerated Edge at 1440 × 900 on Ryzen 5 7535HS / Radeon 660M. Pointer movement rendered 58.5 FPS, a normal pawn move 59.9 FPS, and a pawn capture 59.9 FPS, all with p95 of 17.1 ms. The idle board issued zero draws. The first public profiling attempt reached the renderer but timed out waiting for the normal move sample, so it produced no FPS result. The existing [Phase 2 evidence](../phase-2-pawn/README.md#performance-results) also shows substantial variation across sessions.

### Follow-up desktop runs

Headed production replay used the same opening pointer sweep, e2–e4 and exd5 fixture on each build. Data show rendered FPS with capture p95 where shown.

| Build | Pointer FPS | Normal FPS | Pawn capture FPS | Capture p95 |
|---|---:|---:|---:|---:|
| [Phase 1.1 production preview](desktop-phase-1-1.json) | 58.3 | 59.9 | 59.9 | 17.1 ms |
| [Current main, local repeat](desktop-local-repeat.json) | 57.7 | 59.8 | 59.9 | 16.8 ms |
| [Current public Pages, retry](desktop-public-baseline.json) | 58.1 | 59.9 | 59.9 | 17.1 ms |
| [2D change, desktop production preview](desktop-candidate.json) | 59.1 | 59.9 | 59.9 | 17.0 ms |


The current pawn matched the Phase 1.1 capture frame rate in these runs and submitted 217,028 versus 244,548 triangles per median capture frame. Earlier slow Phase 2 runs remain in the record. These short runs measure a specific move and do not establish every class or extended-match frame rate. [Public desktop gameplay recording](desktop-public-gameplay.webm).

## 2D gameplay review

The board now positions its animation in square coordinates. Normal moves translate the glyph between squares, castling also slides the rook, and a capture fades the defender at its actual square, including en passant. Promotion preserves the moving pawn appearance until landing. Portrait and compact landscape default to 2D. The 3D renderer is available from the view switch, and 3D recovery offers a 2D continuation of the active match. The match store owns the result and timing across both renderers.

[Mobile gameplay recording](mobile-2d-gameplay.webm) shows e4, d5 and exd5 in headed Edge under 390 × 844 touch emulation. The unrecorded pass sampled 59.9 animation callbacks per second with a 17.1 ms p95 between callbacks around capture input and playback. The run requested zero warrior assets or 3D bundles and displayed no WebGL canvas. The [raw profile](mobile-profile.json) describes an emulated mobile viewport running on desktop hardware. Physical Android and iOS frame pacing remains to be measured.

Verification on this branch passed 74 Vitest tests, 12 desktop and emulated mobile browser tests, ESLint, TypeScript and the production Pages build. The browser suite includes local and AI play, two-seat online play against the local room server, reconnect, en passant, underpromotion, capture on 2D and 3D boards, surrender, graphics recovery and portrait and landscape layouts.

## Release items still open

- Redesign and validate the five remaining classes, including weapon contact and grounded movement. Infantry is the sole approved Phase 2 character update in main.
- Verify extended matches and performance on physical mobile devices.
- Provision an HTTPS backend for public private rooms and test it from the deployed frontend. The current production preview is a static Pages build. The tested local room server uses in-memory state, so an instance restart ends its rooms.
- Compare like-for-like full builds on candidate static hosting before changing the public address. Asset response timings alone cover part of the loading chain.

The 844 × 390 landscape touch run also replayed a complete 33-ply match, including captures, queenside castling and checkmate. The game showed Silver Kingdom wins with 33 moves and displayed zero WebGL canvases throughout 2D play. [Final position and run result](mobile-complete-match.json) · [Result screenshot](mobile-landscape-checkmate.jpg).
