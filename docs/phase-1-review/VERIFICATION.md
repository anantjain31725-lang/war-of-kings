# War of Kings V1 — Phase 1 verification

The original refinement checkpoint is `b4d73e5`. This evidence records the original Phase 1 verification. See the [consolidation audit](WORKSPACE_AUDIT.md) and [repeatable idle follow-up](IDLE_BENCHMARK.md) for verification of the GitHub review branch.
Original V1 `main` is at `f5ac269`. V2 `main` is at `d6e0085`. Both backup working trees were clean before and after the work.

## Gameplay and visual comparison

| Transition | Checkpoint | Quick Battle at 1x |
|---|---:|---:|
| Living Chess capture | 5,400 ms | 2,200 ms |
| Warriors capture | 4,200 ms | 1,800 ms |
| Checkmate finale | 2,700 ms | 2,700 ms |
| Normal move | 320 ms | 250 ms |

Quick Battle allocates its own clock bands to reveal, approach, strike, defeat and recovery. Capture cue times drive both visual and acoustic contact. A 1.5% maximum radial zoom retains the tactical composition. Extended Cinematic retains the old capture durations, close camera and dissolve effect. Traditional Capture keeps a short piece-only animation.

- 3D board: [Before](before/traditional-3d.jpg) · [After](after/traditional-3d.jpg). Fine marble contrast is lower, with a warmer light tile and a legible slate tile. Torch and reflection intensity are lower. Player names, selected clocks and move columns are more distinct.
- Nxe5 capture: [Before](before/living-capture.jpg) · [After](after/living-capture.jpg). The two frames show close cinematic and tactical angles on the same move. The after frame retains the surrounding pieces and move history.
- Warriors: [Before](before/warriors.jpg) · [After](after/warriors.jpg). The same six character rigs and marker system are visible.
- Mobile portrait: [Before](before/mobile-portrait.jpg) · [After](after/mobile-portrait.jpg). Board sizing now responds to the actual available board-stage height. Landscape reserves a centered board column.
- Settings: [Before](before/settings.jpg) · [After](after/settings.jpg). Capture presets are grouped under a single setting.
- [Gameplay recording](capture-gameplay.webm). Actual browser input plays e4, d5 and exd5 in both Living Chess and Warriors. The Playwright video is silent.

## Browser benchmark

Headless Edge 159.0.4402.78 on the Radeon 660M via ANGLE/D3D11 at 1440 × 900. Separate runs against production previews used the same scenario, default settings and fresh browser contexts. Idle and pointer use approximately three-second requestAnimationFrame windows. Quiet movement and capture each sample one legal move per mode from the first rendered non-idle phase to idle. These are frame callbacks and observed visual-sequence windows, not an input-to-display or GPU profiler measurement.

| Mode and sample | Before FPS | After FPS | Before p95 frame (ms) | After p95 frame (ms) | Before window (ms) | After window (ms) |
|---|---:|---:|---:|---:|---:|---:|
| Living Chess idle | 58.3 | 35.9 | 17.1 | 33.7 | 3021 | 3004 |
| Living Chess normal | 32.9 | 30 | 133.4 | 66.7 | 334 | 267 |
| Living Chess capture | 24.9 | 22.4 | 83.3 | 66.8 | 5391 | 2187 |
| Warriors idle | 19.4 | 26.3 | 83.5 | 66.8 | 3038 | 3038 |
| Warriors pointer | 13.6 | 29.1 | 83.8 | 66.7 | 3021 | 3021 |
| Warriors normal | 15 | 19.1 | 100.3 | 116.5 | 334 | 367 |
| Warriors capture | 19 | 35.2 | 116.9 | 50.3 | 4208 | 1820 |

Board readiness from Start battle was 4,510 ms before and 4,327 ms after. Raw output: [before.json](before.json), [after.json](after.json).

Frame rates varied materially between runs. Living Chess idle throughput was lower in the final sample. Its quick capture finished faster, while average FPS was slightly lower and p95 was better. Warriors pointer and capture samples improved. A run before removing the Quick Battle dissolve shader saw a 1.25 s frame. The final sample did not reproduce that stall. This comparison cannot isolate shader work from host load. Very short quiet-move samples contain few frames; a frame stall can lengthen the observed window beyond the configured 250 ms. Browser benchmarks do not establish real-device performance.

## Changed files

- **Timeline, actor motion, effects and audio**. `src/game/combat/timeline.ts`, `src/game/board/Army.tsx`, `src/game/combat/Effects.tsx`, `src/game/audio/sound.ts`.
- **Camera, board and courtyard lighting**. `src/game/camera/Rig.tsx`, `src/game/Battlefield.tsx`, `src/game/environment/Board.tsx`, `src/game/environment/Fire.tsx`, `src/game/environment/index.tsx`.
- **Match, settings and responsive styles**. `src/screens/Game.tsx`, `src/screens/Settings.tsx`, `src/store/settings.ts`, `src/styles.css`.
- **Benchmark and tests**. `scripts/benchmark.mjs`, `tests/combat.test.ts`, `tests/game.spec.ts`, `tests/living.spec.ts`, `tests/match.test.ts`.

## Remaining limitations

- A 2D match still opens a 3D layer for Living Chess or Warriors combat. Its first capture is sensitive to graphics initialization on slower devices.
- Class-specific animation poses still use the existing procedural rigs and keyframes. Every attacker/defender pairing, slow-phone frame pacing, and physical touch hardware were not independently profiled.
- Extended Cinematic intentionally retains the original effects and low camera. Quick Battle prioritizes whole-board readability over a close character view.

## Final verification

- Production build and ESLint passed. Vitest passed all 72 tests across seven files.
- Playwright Edge passed all 11 final desktop and mobile checks in approximately two minutes. Coverage includes normal and special moves, capture phases and recovery, extended mode, AI, online reconnect/draw, save/resume, checkmate/rematch, and portrait and landscape layouts.
- The final gameplay recording runs for 16.96 seconds at 1152 × 720. Edge loaded and decoded the file and successfully sought to four points.
- The visible game is available at http://localhost:5173/. Phase 1 work remains on refine/v1 for review.
