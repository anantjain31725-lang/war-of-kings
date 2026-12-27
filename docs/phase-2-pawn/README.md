# Phase 2 pawn review

This slice replaces the infantry pawn in Warriors with an original late-medieval-inspired design. Use the close-up to review the open sallet, face, mail and fitted plate, and the tactical view to judge the compact silhouette, shield and faction colors. Both army variants use the same geometry and compatible rigs. The retained capture clips drive the sword hand, shield arm and cloth bones.

| Representation | Phase 1.1 | Phase 2 | Change |
|---|---:|---:|---:|
| Tactical pawn triangles | 4,434 | 2,830 | −36.2% |
| Combat pawn triangles | 7,960 | 7,032 | −11.7% |
| Tactical pawn GLB | 249,980 B | 153,352 B | −38.7% |
| Combat pawn GLB | 576,392 B | 476,576 B | −17.3% |

## Visual review

![Before and after for the Silver Kingdom and Crimson Dominion, with matching camera and lighting](pawn-closeups.jpg)

The studio comparison renders the exported combat GLBs with the game’s faction materials under a fixed light and camera setup. The in-game views use the opening position and the default tactical camera.

- [Phase 1.1 tactical view](tactical-before.jpg)
- [Phase 2 tactical view](tactical-after.jpg)
- [Gameplay recording](pawn-gameplay.webm) shows the legal opening e4, d5, exd5 and the pawn capture resolving on the board. The silent Playwright recording is 12.4 seconds at 1152 × 720 and 25 FPS. Use the benchmark for runtime frame rates.
- [Warrior asset specification](asset-specification.md) and [asset licensing](../../ASSET_LICENSES.md)

The face is a procedural sculpt and the body uses the current skeleton. Creative review should assess facial depth, the sallet and shield profile at game scale, and whether the overall approach is suitable for the remaining classes.

## Performance method

Production builds from accepted main at `4d76f71` and the pawn branch were served locally using the GitHub Pages base path. The measurement ran in visible, focused Microsoft Edge 159 at a 1440 × 900 viewport. WebGL reported hardware Direct3D 11 on Radeon 660M. The CPU was a Ryzen 5 7535HS. Each fresh browser context warmed a default Warriors match, then sampled settled idle, e2–e4, a capture from a fixed FEN, and five seconds of opening-board pointer sweeps. The legacy capture was Nxe5, with a pawn defender. The pawn-specific capture was exd5, with both updated rigs active. Pawn-specific runs alternate build order across the two pairs.

The [headed profiler](../../scripts/profile-gameplay.mjs) reports rendered FPS from WebGL draw activity and frame interval percentiles from requestAnimationFrame. CPU is summed Edge process use in one-core units over a sample. GPU memory is Windows GPU-process allocation, including unrelated allocations in the browser GPU process and shared system memory. These values describe process load, rather than asset-only memory or isolated GPU execution time. Short moves provide few frames and are particularly sensitive to first-use shader work, frame scheduling and adaptive resolution. Raw profiles record the drawing-buffer sizes and runtime renderer.

To reproduce with a production preview running on the local machine:

```sh
node scripts/profile-gameplay.mjs http://127.0.0.1:4199/war-of-kings/ ./profile --pawn-capture
```

## Gameplay and distribution verification

- 74 of 74 Vitest tests passed. The two new pawn tests load the shipped GLBs and check grounding, geometry budgets, the tactical mesh layout, combat bones, and a running attack clip.
- 11 of 11 Edge Playwright checks passed. They covered local and online play, reconnect, Stockfish, capture and skip, surrender, castling, en passant, promotion, saves and game records, plus mobile portrait and landscape.
- ESLint, TypeScript, standard production build, and Pages production build passed. All 12 shipped warrior GLBs matched their source files by hash in the Pages build. Only the two pawn binaries changed.
- The filmed Warriors capture completed in a visible hardware-accelerated browser. The move ledger recorded exd5 after the match returned to idle.

## Performance results

The raw [headed profiles](profiles/) include CPU, GPU-process memory, draw calls, triangles, canvas size and p50/p95/max frame intervals. Every idle sample submitted zero draws. In the opening-board pointer sweep the median remained 46 draws per rendered frame, with submitted triangles reduced from 228,644 to 202,980 (11.2%). The pawn capture went from 244,548 to 217,028 median submitted triangles at 46 median draws.

| Capture fixture | Build | Run | Pointer FPS / p95 | Move FPS / p95 | Capture FPS / p95 |
|---|---|---:|---:|---:|---:|
| Nxe5 | Phase 1.1 | 1 | 56.3 / 17.1 ms | 51.9 / 50.1 ms | 57.7 / 17 ms |
| Nxe5 | Phase 1.1 | 2 | 54.3 / 33.4 ms | 52.4 / 50.1 ms | 58.3 / 17.1 ms |
| Nxe5 | Phase 2 | 1 | 56.9 / 17.4 ms | 26.6 / 66.8 ms | 42.2 / 49.9 ms |
| Nxe5 | Phase 2 | 2 | 40.7 / 33.6 ms | 26.6 / 50 ms | 29.7 / 83.6 ms |
| exd5 | Phase 1.1 | 1 | 35.1 / 33.6 ms | 23.3 / 66.6 ms | 33.5 / 66.6 ms |
| exd5 | Phase 1.1 | 2 | 38 / 33.6 ms | 21.1 / 67 ms | 30.5 / 66.9 ms |
| exd5 | Phase 2 | 1 | 38.1 / 33.6 ms | 26.2 / 50.3 ms | 35.2 / 50.4 ms |
| exd5 | Phase 2 | 2 | 44.9 / 33.5 ms | 22.1 / 66.7 ms | 36.1 / 50.1 ms |

The paired pawn-capture series was faster in both Phase 2 runs, with capture p95 down from about 67 ms to about 50 ms. The earlier, separately collected Nxe5 series showed slower movement and combat in both candidate runs. The baseline itself also ran substantially slower during the paired session at the same opening-board pointer workload, so the results do not isolate the cause of the Nxe5 difference. The 55–60 FPS combat target and the broader no-regression target remain unverified. The measured reductions in geometry and unchanged draw counts are repeatable. Keep the slice at the creative review checkpoint.
