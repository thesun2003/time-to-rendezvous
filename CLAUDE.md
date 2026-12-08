# Time To Rendezvous

Browser board game on the rules of Ticket to Ride (US). Phaser 4 + TypeScript + Vite.

## Architecture

- All game rules live in `src/engine/` — pure TypeScript. No Phaser, MobX, DOM, `Math.random` or `Date` there (imports are enforced by ESLint).
- Decide/evolve: `decide(state, command)` returns a rejection or events; `evolve(state, event)` applies one event. State changes only through events.
- Randomness happens only in `decide`/`setupGame`, using the seeded RNG stored in game state; its outcome (card drawn, new deck order) is written into the event. Events must always replay to an identical state.
- Rule violations are returned rejections `{ ok: false, code, message }`. Throw only for engine bugs or an invalid map at setup.
- Phaser is a view only. It talks to the engine through `src/client/GameSession.ts`; MobX is used only on that side.
- Built for future online multiplayer: anything shown to a player goes through `viewFor` / `redactEvent`, never raw state.

## Rules and maps

- Rules are Ticket to Ride US, unchanged for now; rule changes come once the game works.
- Authority on rules: `docs/superpowers/specs/2026-12-07-rules-engine-design.md`. Owner decisions that differ from or add to the official rules: explicit `EndTurn` ("Finish turn" button), face-down discard pile (only its size is visible), a short deck at reset is reshuffled together with the discard pile, stuck players are skipped, the game ends if everyone is stuck, and other players' train counts are shown only roughly (`roughTrainsStep`; exact for yourself).
- Maps are data packs in `src/maps/<id>/`. Engine code never names a specific city or route; a map's visuals (art, route shapes) sit beside it and are never read by the engine.
- Every rule number is a `GameSettings` field with standard defaults; map packs may override, tests shrink them.
- Piles (deck, ticket deck): index 0 is the top.
- `src/maps/us/` is a full-size **test** map (our own network, not the original board) for testing at realistic scale; the real game will offer a list of maps. Never copy the original board's routes or tickets into a map, not even as test data.
- Register a map in `src/maps/index.ts`; `src/maps/maps.test.ts` runs the layout checks (`src/board/layout.ts`) on every registered map.

## Board drawing

- Everything is drawn from data in a flat style; no picture assets. Design: `docs/superpowers/specs/2026-12-07-us-map-and-board-art-design.md`.
- A map's look lives in `src/maps/<id>/visuals.ts` (`MapVisuals`: board size, land, cities, bends). Drawing code never names a specific map, city or route.
- Every colour comes from `src/board/theme.ts` (light and dark modes; card/route/player colours are the same in both). No colour literals in Phaser code.
- Two layers: the board layer (land, cities, names) depends only on visuals + theme; the play layer (tracks, cars, tap areas) never reads what the board layer drew. City names are drawn above the play layer.
- Route geometry, layout checks and hand grouping are Phaser-free in `src/board/` and unit-tested.
- Dev builds expose `window.__ttr` (`autoplay(n)` plays random legal moves; `game` is the Phaser game).

## Tooling

- Use npm, not yarn.
- TypeScript stays on 6.0 until TS 7.1 is stable and typescript-eslint supports it.
- `npm test`, `npm run typecheck` and `npm run lint` must pass before committing.
- New rules get a failing test first. `src/engine/randomPlay.test.ts` (random full games with invariant checks) must keep passing.
- `scripts/build-us-geography.ts` regenerates `src/maps/us/geography.ts` from Natural Earth data (download instructions in the script).
