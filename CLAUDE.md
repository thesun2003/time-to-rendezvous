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
- Authority on rules: `docs/superpowers/specs/2026-12-07-rules-engine-design.md`. Owner decisions that differ from or add to the official rules: explicit `EndTurn` ("Finish turn" button), face-down discard pile (only its size is visible), a short deck at reset is reshuffled together with the discard pile, stuck players are skipped, and the game ends if everyone is stuck.
- Maps are data packs in `src/maps/<id>/`. Engine code never names a specific city or route; a map's visuals (art, route shapes) sit beside it and are never read by the engine.
- Every rule number is a `GameSettings` field with standard defaults; map packs may override, tests shrink them.
- Piles (deck, ticket deck): index 0 is the top.

## Tooling

- Use npm, not yarn.
- TypeScript stays on 6.0 until TS 7.1 is stable and typescript-eslint supports it.
- `npm test`, `npm run typecheck` and `npm run lint` must pass before committing.
- New rules get a failing test first. `src/engine/randomPlay.test.ts` (random full games with invariant checks) must keep passing.
- Static assets are in `public/assets/`. `full-map-us.jpeg` and `resource-card-back.png` are not in the repo, so their load errors in the console are expected.
