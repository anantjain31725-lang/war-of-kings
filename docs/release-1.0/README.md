# War of Kings 1.0 release readiness

## Repository and deployment baseline

The active checkout is `D:\Projects\New folder\war-of-kings-github`. It has the expected GitHub remote and a usable installed dependency tree. The launcher resolves its directory at runtime. The tracked source and config have no reference to the old OneDrive path. Git still lists two inaccessible legacy linked-worktree records for the old paths. The relocated checkout is healthy. The backup directories and archive were left alone.

Baseline main is `4e6d113`, which contains the infantry redesign from [PR #13](https://github.com/anantjain31725-lang/war-of-kings/pull/13) and graphics help from [PR #14](https://github.com/anantjain31725-lang/war-of-kings/pull/14). The deployed HTML loads the same application bundle as a local build of that commit. The deployed graphics help and 31 other runtime assets returned HTTP 200, including 12 GLBs, four shared armor maps, scene textures, audio headers, and both Stockfish files. See [asset responses](pages-assets.json). The no-WebGL browser test opened the help URL and continued the current match in 2D.

The [local production build baseline](desktop-local-baseline.json) ran in focused hardware-accelerated Edge at 1440 × 900 on Ryzen 5 7535HS / Radeon 660M. Pointer movement rendered 58.5 FPS, a normal pawn move 59.9 FPS, and a pawn capture 59.9 FPS, all with p95 of 17.1 ms. The idle board issued zero draws. The first public profiling attempt reached the renderer but timed out waiting for the normal move sample, so it produced no FPS result. The existing [Phase 2 evidence](../phase-2-pawn/README.md#performance-results) also shows substantial variation across sessions.

## 2D gameplay review

The board now positions its animation in square coordinates. Normal moves translate the glyph between squares, castling also slides the rook, and a capture fades the defender at its actual square, including en passant. Promotion preserves the moving pawn appearance until landing. Portrait and compact landscape default to 2D. The 3D renderer is available from the view switch, and 3D recovery offers a 2D continuation of the active match. The match store owns the result and timing across both renderers.

[Mobile gameplay recording](mobile-2d-gameplay.webm) shows e4, d5 and exd5 in headed Edge under 390 × 844 touch emulation. The unrecorded pass sampled 59.9 animation callbacks per second with a 17.1 ms p95 between callbacks around capture input and playback. The run requested zero warrior assets or 3D bundles and displayed no WebGL canvas. The [raw profile](mobile-profile.json) describes an emulated mobile viewport running on desktop hardware. Physical Android and iOS frame pacing remains to be measured.

Verification on this branch passed 74 Vitest tests, 12 desktop and emulated mobile browser tests, ESLint, TypeScript and the production Pages build. The browser suite includes local and AI play, two-seat online play against the local room server, reconnect, en passant, underpromotion, capture on 2D and 3D boards, surrender, graphics recovery and portrait and landscape layouts.

## Release items still open

- Repeat the headed pawn performance baseline against the deployed production build and with a comparable Phase 1.1 build before extending the art changes.
- Redesign and validate the five remaining classes, including weapon contact and grounded movement. Infantry is the sole approved Phase 2 character update in main.
- Verify extended matches and performance on physical mobile devices.
- Provision an HTTPS backend for public private rooms and test it from the deployed frontend. The current production preview is a static Pages build. The tested local room server uses in-memory state, so an instance restart ends its rooms.
- Compare like-for-like full builds on candidate static hosting before changing the public address. Asset response timings alone cover part of the loading chain.
