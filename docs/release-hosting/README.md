# War of Kings hosting verification

The [public preview](https://anantjain31725-lang.github.io/war-of-kings/) uses GitHub Pages for the frontend. It has AI and same-device multiplayer. Internet rooms require a separate Node process and public HTTPS origin. The Pages job now takes its room endpoint from the repository variable `WAR_OF_KINGS_SERVER_URL`. With the variable unset, the preview keeps its current behavior and shows the local/AI options.

## Asset CDN test

On the release workstation, three rounds of curl GETs fetched the published infantry rig, tactical mesh and Silver armor map from GitHub Pages and a pinned jsDelivr copy of the same repository objects. Request order alternated. Both endpoints returned HTTP 200 and the same sizes each time. Median total times across these three requests per asset were:

| Asset | GitHub Pages | jsDelivr |
|---|---:|---:|
| Combat pawn GLB | 664 ms | 1,698 ms |
| Tactical pawn GLB | 294 ms | 598 ms |
| Silver armor map | 1,236 ms | 935 ms |

This is a one-location comparison of selected asset transfers, including connection setup and edge cache effects. It covers neither complete page load nor availability from other regions. [Raw request timings](asset-cdn.csv).

GitHub Pages can continue hosting the frontend. Cloudflare Pages is a candidate for testing an identical static build at an independent preview URL. jsDelivr was evaluated as an asset origin. Neither is a provisioned room server. [GitHub Pages documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages), [Cloudflare Pages limits](https://developers.cloudflare.com/pages/platform/limits/).

## Room server configuration

Use a Node host that supports Socket.IO over HTTPS and a long-lived process. Install with `npm ci --omit=dev`, run `npm run server`, and allow `https://anantjain31725-lang.github.io` as an exact origin via `ALLOWED_ORIGINS`. The process respects the platform’s `PORT` and exposes `GET /health`. Once the HTTPS server has passed staging tests, set its origin in the GitHub repository variable and run the Pages workflow. The origin is public client configuration.

Render's no-cost Node service supports WebSockets and can be used to trial the deployment. Its free service can spin down and restart, and the current room state is in memory. A live-instance reconnect restores a seat. A process restart ends active rooms. Test idle wake-up and choose a persistence or availability strategy before calling public rooms production-ready. [Render free service limits](https://render.com/docs/free), [WebSocket support](https://render.com/docs/websocket).

For staging, test two independent browser sessions against one backend, then disconnect a client, reconnect using its tab session, play a move from each side, and finish the same room. Confirm the original public frontend continues serving the existing release until the staging test is complete.

A Pages-mode production build with `VITE_SERVER_URL=http://localhost:4210` passed the two-browser private-room check against the existing Node backend. The check created and joined a room, synchronized legal moves, disconnected and rejoined a seat, and finished by agreed draw. This verifies the production client configuration path. No replacement public frontend or backend endpoint has been deployed.
