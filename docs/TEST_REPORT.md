# Test report · 2026-11-29

Cloudflare 0.3.0 (2026-11-30): `npm run build:cloudflare` succeeds; `npm test` passes 24 tests including a simulated Durable Object storage and two clients. Wrangler deployment and the real Cloudflare runtime have not yet been verified because this environment has no write access to the target GitHub repository or connected Cloudflare deployment.

Online 0.2.0: `node --test tests/rooms.test.cjs` passes. It creates a room, joins a second seat, verifies unauthorized/stale/illegal actions are rejected and a legal move/build advances turn. Browser interaction across two devices has not been verified here.

`node --test tests/rules.test.cjs`: 22 passed, 0 failed.

Covered: canonical 144 edges, movement and BFS detours, zero movement, wall placement and automatic wall skip, all four skills and their invalid/atomic operations, temporary expiration, permanent-only scoring, multiplayer components, ties, seeded replay and legal AI moves.

Browser UI flow and mobile visual checks: **not verified**. Local preview loopback timed out on ports 8099 and 8100 in this environment. User acceptance testing pending.

After 0.1.1 interaction edits: `node --check js/app.js`, `node --check js/i18n.js`, and all 22 Node rule tests passed. The new UI click flow has not been browser verified.

Known limitation: tutorial consists of interactive practice boards with guided copy, but it does not yet enforce each lesson's intended action. No mass balance simulation has been completed. A stalled game shows a test-state notice without inventing a winner.
