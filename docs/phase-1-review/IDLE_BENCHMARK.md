# Living Chess idle FPS follow-up

The original Phase 1 comparison recorded 58.3 FPS at the checkpoint and 35.9 FPS after the final change in one headless run. Four new paired runs did not reproduce a consistent regression.

| Pair | Checkpoint FPS | Phase 1 FPS | Checkpoint p95 frame | Phase 1 p95 frame |
|---|---:|---:|---:|---:|
| 1 | 11.1 | 14.9 | 150.6 ms | 83.7 ms |
| 2 | 15.7 | 11.3 | 116.8 ms | 167.0 ms |
| 3 | 9.8 | 12.1 | 133.6 ms | 100.3 ms |
| 4 | 9.3 | 9.3 | 199.8 ms | 150.6 ms |
| Median | 10.45 | 11.70 | 142.1 ms | 125.5 ms |

The samples used separately built production bundles from checkpoint `b4d73e5` and the synchronized Phase 1 branch. The benchmark used headless Edge 159.0.4402.78 with AMD Radeon 660M through ANGLE/D3D11 at 1440 × 900. It opened a fresh context for each sample, parked the pointer away from the board, warmed up for 6.5 seconds, and collected five seconds of requestAnimationFrame intervals. It alternated checkpoint-first and Phase-1-first pairs. In all runs, adaptive resolution changed the buffer from 1440 × 900 to 1296 × 810. Both builds recorded long tasks and substantial run-to-run variation.

Capture-specific effects are absent from idle rendering in both builds. The inspected idle rendering changes include the matte board material and lighting reduction. Shadow caching remains in place. The crossover results do not isolate a Phase 1 performance fault, so this branch keeps the reviewed visuals and makes no further rendering changes. The absolute measurements describe this headless environment. A headed browser or a physical phone may behave differently.

Reproduce after building both revisions with the same dependencies:

```bash
node scripts/benchmark-idle.mjs <checkpoint-dist> <phase-1-dist> 4
```

See [all eight samples](idle-comparison.json) and the [original Phase 1 comparison](VERIFICATION.md#browser-benchmark).
For a GitHub-only reproduction, repository commit `e05a8ab` is identical to `b4d73e5` for src/, server/, public/, the package files and Vite configuration. Build it as the checkpoint input.
