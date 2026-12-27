# War of Kings V1 — Phase 1.1 performance review

Branch `phase-1-1-performance` starts at remote main `8858171`. The active checkout is `war-of-kings-github`. The earlier V1, V2, refinement and Pages backups stay outside the change.

## Headed GPU results

Visible, focused Microsoft Edge 159.0.4402.78 at 1440 × 900 with Ryzen 5 7535HS and Radeon 660M. WebGL identified ANGLE / Radeon 660M / D3D11. GPU acceleration was active. The live and local baseline had the same production entry bundle. The candidate ran as a local Pages production build at `/war-of-kings/`. The public site is the baseline pending review.

The profile selects Warriors, waits for scene startup, and plays legal moves with the mouse. It profiles stationary idle, pointer travel across the opening board, e2–e4, and Nxe5 in a full-board setup. Idle and pointer use five-second windows. Move samples begin on the first observed non-idle phase and end on return to idle. Rendered FPS counts browser callbacks that included WebGL draw submissions. Frame times are inter-render intervals, rather than GPU timer queries. Draw and triangle statistics include submitted shadow passes and instances.

| Build / scenario | Rendered FPS | Display rAF FPS | Frame p50 / p95 / max (ms) | Median draws / triangles |
|---|---:|---:|---:|---:|
| Deployed before · idle | 12.0 | 12.0 | 83.2 / 150.3 / 367.1 | 127 / 374,804 |
| Deployed before · pointer | 19.8 | 19.8 | 50.1 / 66.7 / 67.4 | 129 / 374,820 |
| Deployed before · normal | 20.0 | 20.0 | 50.3 / 74.9 / 74.9 | 159 / 663,796 |
| Deployed before · capture | 19.2 | 19.2 | 50.0 / 133.2 / 233.7 | 153 / 647,868 |
| Local production before · idle | 19.5 | 19.5 | 50.0 / 83.5 / 166.9 | 127 / 374,804 |
| Local production before · pointer | 20.8 | 20.8 | 50.1 / 66.8 / 233.5 | 129 / 374,820 |
| Local production before · normal | 15.0 | 15.0 | 33.7 / 133.6 / 133.6 | 159 / 663,796 |
| Local production before · capture | 32.7 | 32.7 | 33.3 / 66.9 / 100.1 | 153 / 647,868 |
| Local candidate · idle | 0.0 | 59.9 | — | 0 / 0 |
| Local candidate · pointer | 58.9 | 59.1 | 16.7 / 17.2 / 83.5 | 46 / 228,644 |
| Local candidate · normal | 48.6 | 48.6 | 16.7 / 50.3 / 50.3 | 45 / 236,588 |
| Local candidate · capture | 59.4 | 59.4 | 16.7 / 17.2 / 33.2 | 46 / 246,646 |

An unchanged idle board reuses its last frame, so zero draws is the intended result. The display callback rate remains independent. A real normal-move or capture window is short and can be shifted by input and sampling boundaries. One run per environment is a comparison, not a thermal, mobile or hardware-wide guarantee.

### CPU and GPU memory

CPU is the Chromium browser, renderer and GPU process CPU time combined, expressed as a percentage of one logical core. It can exceed 100% across processes. Dedicated and shared counters are Windows GPU-process allocation snapshots at the end of each window. On the integrated GPU they are allocation estimates for that process. They are neither per-texture VRAM accounting nor peak memory.

| Build / scenario | Browser CPU (one core %) | GPU dedicated / shared (MiB) | End drawing buffer |
|---|---:|---:|---:|
| Deployed before · idle | 46.0% | 238.5 / 58.2 | 1440 × 900 |
| Deployed before · pointer | 53.7% | 384.8 / 59.3 | 1036 × 648 |
| Deployed before · normal | 97.3% | 392.0 / 59.3 | 1296 × 810 |
| Deployed before · capture | 63.2% | 396.0 / 59.3 | 1036 × 648 |
| Local production before · idle | 30.9% | 238.7 / 55.7 | 1440 × 900 |
| Local production before · pointer | 76.2% | 259.6 / 57.0 | 1036 × 648 |
| Local production before · normal | 108.7% | 421.6 / 56.8 | 1296 × 810 |
| Local production before · capture | 64.7% | 421.7 / 57.0 | 1036 × 648 |
| Local candidate · idle | 5.6% | 268.8 / 52.0 | 1238 × 774 |
| Local candidate · pointer | 85.0% | 340.1 / 55.0 | 1238 × 774 |
| Local candidate · normal | 136.7% | 403.8 / 52.0 | 1238 × 774 |
| Local candidate · capture | 69.5% | 381.7 / 55.0 | 1065 × 666 |

See [deployed raw results](deployed-before.json), [local baseline](local-before.json), and [local candidate](batched.json). Repeat with `node scripts/profile-gameplay.mjs <production URL> <output directory> --record` in a visible session. The optional recording runs separately so video encoding does not affect the frame samples.

## Changes and trade-offs

- Warriors is the fresh default. Saved display preferences and the 2D tactical view are respected.
- The normal 3D board uses demand rendering. Camera damping, flips and active sequences invalidate continuously. High retains breathing and ambient motion while idle.
- Six lower-tessellation tactical meshes use the original model definitions, materials and named classes. Far stationary figures are instanced by class and army. The selected or moving pieces use the original skinned rig and time-based animation clips. Close views restore the full geometry. Missing optional tactical meshes fall back to the original geometry.
- Contact shadows and class badges each use one instanced pass. Adaptive Medium uses contact shadows, less expensive courtyard lighting, smaller filtered reflections, and an adaptive render buffer. Its scenery simplifies on sustained pressure. High and Custom can retain projected shadows. Projected shadow maps stay cached at rest and update at a capped rate in motion.
- The performance mode authors six additional baked meshes totaling approximately 1.7 MB. Their preload runs alongside the original rigs. The original GLBs, armor maps, audio and capture choreography are reused.
- Idle spectators and full High graphics cost more. Repeat on physical phones and through longer sessions before generalizing the desktop result.

## Visual evidence

- [Deployed gameplay before (WebM)](before-gameplay.webm)
- [Local candidate gameplay (WebM)](after-gameplay.webm)
- [Candidate Warriors board](after-warriors.jpg)

Both videos use the same position and play a normal move, reply and capture through browser input. The recordings are silent.

## Production and verification

Both the normal and GitHub Pages production builds passed. The Pages output contains all six original skinned GLBs and all six tactical meshes, each matching its source SHA-256. The candidate record shows the full Warriors board, two quiet moves, and a completed capture. Both videos are VP9 WebM and can be downloaded from GitHub.

The candidate reached about 60 FPS in the pointer and capture samples. The quiet-move sample reached 48.6 FPS with a 16.7 ms median and a 50.3 ms long frame. The target was reached in the sustained interactive samples, with more work remaining on short frame spikes. The idle browser CPU sample fell from 46.0% to 5.6% of one core against the public baseline. Active aggregate CPU can rise with the higher frame rate. Capture draw submissions fell from 153 to 46 per frame, and submitted triangles from 647,868 to 246,646.
