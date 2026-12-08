# Rules Engine — Design

Date: 2026-12-07
Status: approved 2026-12-07

## Intent

Time To Rendezvous is a browser board game built on the rules of Ticket to Ride (US). Today the rules live inside Phaser display objects (`ResourceDeck`, `OpenResourceDeck`, `PlayerResourceDeck`, `DiscardResourceDeck`, `MapRoute`) and a MobX `turnState`. That makes the rules hard to test, impossible to run without a screen, and unfit for online multiplayer, where a server must own the game and players must not see each other's cards.

This work moves **all** game rules into a pure TypeScript engine that runs anywhere (browser, tests, a future server). The engine takes **commands** (what a player wants to do), checks them against the rules, and produces **events** (what happened). Phaser becomes a view: it turns clicks into commands and draws the state and events.

The engine must not know any specific map. Maps (cities, routes, tickets) are data packs chosen when a game is set up; the owner wants to make maps like Brisbane or Sydney later. Every rule number is a setting with Ticket to Ride defaults, which a map may override and tests can shrink.

## Goals

1. A complete, tested rules engine for Ticket to Ride US rules (listed in full below): setup, drawing train cards, claiming routes, destination tickets, final round, scoring including longest route.
2. Map-agnostic: the engine loads a map pack and validates it; no city names in engine code.
3. Every rule number is configurable via settings, with standard defaults.
4. Built for multiplayer from the start: deterministic, serializable state; hidden information filtered per player.
5. Rewire the existing Phaser screens (card drawing, turn passing, route colour highlight) onto the engine, and delete the old rules code from the Phaser objects.

## Non-goals (this work)

- Networking, server, lobby, accounts.
- Screens for claiming routes, choosing tickets, or showing scores (the engine supports them; UI comes later).
- Real map data (US, Brisbane, Sydney). Each is a later, separate piece of work: a map pack plus art.
- AI players, undo, save/load UI.
- Rule variants beyond what settings express.

## Anti-goals (failure even if it "works")

- The engine imports Phaser, MobX, the DOM, or anything browser-only.
- Any engine code refers to a specific city, route, or map.
- Non-determinism inside the engine (`Math.random`, `Date.now`, iteration over unordered structures that affects outcomes).
- A player's view, or an event sent to a player, reveals another player's hand, tickets, or the deck order.
- Two sources of truth for the rules (old Phaser logic left running alongside the engine).

## Constraints

- TypeScript 6.0 (pinned; see repo history), Vite 8, Phaser 4, ESLint 10 flat config. Strict mode.
- Engine code lives in `src/engine/` and must pass a lint rule forbidding imports of `phaser`, `mobx`, and anything outside `src/engine/` (except type-only imports of map pack types if placed elsewhere — builder may keep map types inside the engine).
- Tests with **Vitest** (fits Vite). Add `npm test`.
- Solo hobby project; code style should stay approachable — plain functions and plain data, no heavy frameworks.

## Approaches considered

1. **Decide / evolve — chosen.** `decide(state, command)` returns either a rejection (with a reason) or a list of events. `evolve(state, event)` applies one event and returns the new state. Every state change is an event, so what the screen animates and what a future server sends are exactly what happened. Costs a bit more code (an event type and handler per change).
2. **Single reducer returning new state plus a list of events.** Less code, but events are side notes that can disagree with the actual state change; multiplayer would send whole views instead of events.
3. **boardgame.io.** Has moves, turns, secret state and a server built in, but produces state diffs not events, ties the game logic to its API, and its development has slowed.

Dropped early: classic mutable classes (`Deck.draw()` etc.) — hard to serialize, redact, and send over a network.

The owner picked **decide/evolve**.

## Architecture

```
          ┌────────────── src/engine (pure TS) ──────────────┐
command → │ decide(state, cmd) → Rejection | Event[]          │
          │ evolve(state, event) → state                      │
          │ setupGame(config) → Event[]  (GameStarted, deals) │
          │ viewFor(state, viewer) → PlayerView               │
          │ redactEvent(event, viewer) → Event                │
          │ legalCommands(state, player) → Command[]          │
          │ validateMap(mapPack, settings) → errors           │
          └───────────────────────────────────────────────────┘
                     ▲ commands             │ events + view
          ┌──────────┴──────────────────────▼─────────────────┐
          │ src/client/GameSession (MobX lives here only)     │
          │ holds engine state, dispatch(cmd), emits events    │
          └──────────┬──────────────────────▲─────────────────┘
                     │ subscribe            │ dispatch
                Phaser scenes / GameObjects (view only)
```

- **State** is plain JSON-serializable data (no classes, no functions, no `Map`/`Set` — use arrays and records).
- **Randomness**: a seeded PRNG whose seed/state is stored in game state. Only `decide` and `setupGame` draw random numbers; the outcome (which card, the new deck order) is written into the event, so `evolve` is fully deterministic and never uses the PRNG. The PRNG state advance is part of the event (or a field evolve copies) so replaying events reproduces state exactly.
- **Rejection** is a value, not an exception: `{ ok: false, reason: RejectionCode, message }`. Engine code throws only on programmer errors (invalid state).
- **Replays**: `setupGame` events + all command events, folded with `evolve`, reproduce the final state. Tests rely on this.

## Map packs

A map pack is data, written in TypeScript for type checking, under `src/maps/<map-id>/`.

```ts
interface MapPack {
  id: string;
  name: string;
  cities: { id: string; name: string }[];
  routes: {
    id: string;
    cities: [string, string];       // city ids
    length: number;
    colour: CardColour | 'grey';
    doubleOf?: string;              // id of the parallel route, set on both
  }[];
  tickets: { id: string; cities: [string, string]; points: number }[];
  settings?: Partial<GameSettings>; // overrides
  // Visual data for Phaser lives beside the pack (e.g. visuals.ts), never read by the engine.
}
```

`validateMap(pack, settings)` rejects a pack where: a route or ticket names a missing city; ids repeat; `doubleOf` is not mutual or the two routes do not join the same cities; a route length has no entry in the route points table; a route colour is not in the deck's colours; the pack has fewer tickets than one game's initial deal needs. (Whether every ticket is reachable is a warning, not an error.)

Two test map packs ship with the engine tests: a tiny one (5–6 cities) covering double routes, grey routes, tickets that can and cannot be completed, and a branching network for longest-route cases. A **prototype** pack holds the two routes the screen shows today (Portland–Salt Lake City blue, Helena–Salt Lake City pink) plus their visuals, so the rewired screen still runs.

## Settings

```ts
interface GameSettings {
  minPlayers: number;              // 2
  maxPlayers: number;              // 5
  trainsPerPlayer: number;         // 45
  deck: Record<CardColour, number>;// 8 colours × 12, rainbow 14  (110 cards)
  initialHandSize: number;         // 4
  faceUpCount: number;             // 5
  faceUpRainbowLimit: number;      // 3  (this many face-up rainbows → reset row)
  routePoints: Record<number, number>; // {1:1, 2:2, 3:4, 4:7, 5:10, 6:15}
  doubleRoutesMinPlayers: number;  // 4  (below this, only one track of a double route is usable)
  initialTicketsDealt: number;     // 3
  initialTicketsKeepMin: number;   // 2
  ticketsDrawn: number;            // 3
  ticketsKeepMin: number;          // 1
  endTriggerTrains: number;        // 2  (≤ this at end of a turn starts the final round)
  longestRouteBonus: number;       // 10
  roughTrainsStep: number;         // 10 — other players' trains are shown rounded down to this (owner decision)
}
```

Colours: `pink, white, blue, yellow, orange, black, red, green` plus `rainbow` (names as in the current code). Effective settings = defaults ← map pack overrides ← game config overrides (tests).

## Rules (Ticket to Ride US, as the engine implements them)

### Setup (`setupGame`)
- Config: map pack, ordered list of player ids (2–5, per settings), seed, optional settings overrides. Turn order is the given order; the first player in the list goes first.
- Build and shuffle the train deck; deal `initialHandSize` cards to each player; deal `faceUpCount` face up (apply the rainbow-reset rule).
- Shuffle the ticket deck; deal `initialTicketsDealt` to each player.
- Each player has `trainsPerPlayer` trains and 0 score.
- **Initial ticket choice:** all players choose simultaneously; each must keep at least `initialTicketsKeepMin`. Returned tickets go to the bottom of the ticket deck. No turns start until every player has chosen. If `initialTicketsDealt` is 0, this phase is skipped.

### Turn
On their turn, the active player does exactly one of: draw train cards, claim a route, draw destination tickets. Commands from a player who is not active (outside the initial ticket choice) are rejected.

**Ending the turn (owner decision):** once the action is complete (both draws done or the draw ended early, route claimed, or tickets kept), the turn ends when the active player sends `EndTurn`. `EndTurn` is rejected before the action is complete, and no further action is accepted after it is complete. End-of-game checks run when the turn ends. This keeps the screen's "Finish turn" button meaningful; it may be removed later, at which point the client can send `EndTurn` automatically.

### Draw train cards
- Two draws, each either a face-up card (by slot) or the top of the deck.
- A face-up rainbow may be taken **only as the first draw**, and taking it ends the draw (counts as both). A rainbow drawn blind from the deck is an ordinary draw.
- After a face-up card is taken, the slot is refilled from the deck. Whenever the face-up row shows `faceUpRainbowLimit` or more rainbows, all face-up cards are discarded and a fresh row is dealt; repeat as needed.
- **Reset guard (builder's call, kept as a safety net alongside the owner's short-deck rule; not in the official rules):** checked before every reset, including repeats. Count the non-rainbow cards available to form the new row: deck + discard pile + the face-up cards about to be discarded. If that count is less than `faceUpCount − faceUpRainbowLimit + 1` (the non-rainbows a valid row needs), no reset happens and the row stays as it is. In addition, at most 3 resets happen in a row for a single refill; after the third, the row stays as dealt. Together these guarantee the refill always finishes.
- **Reset with a short deck (owner decision):** when a reset needs a fresh row and the deck holds fewer than `faceUpCount` cards, the remaining deck and the whole discard pile (including the row just discarded) are shuffled together to form the new deck (`DeckReshuffled`), and the new row is dealt from it.
- When the deck is empty and a card is needed, the discard pile is shuffled to form the new deck (`DeckReshuffled`).
- If neither deck nor discard has cards, face-up slots stay empty.
- A second draw is required if any legal second draw exists; if none exists (nothing left to draw, or only face-up rainbows remain and the deck/discard are empty), the turn ends after one card.
- "Draw cards" is not allowed as a turn action if there is no card the player could draw.

### Claim a route
- The player names the route and the exact payment: a count of one colour plus a count of rainbows, totalling the route length.
- Coloured route: payment colour must match. Grey route: any single colour. All-rainbow payment is allowed for any route.
- The player must hold those cards and have at least `length` trains.
- The route must be unclaimed. For a double route: the same player may not claim both tracks; with fewer players than `doubleRoutesMinPlayers`, once one track is claimed the other is closed.
- Effects: cards go to the discard pile; trains decrease by `length`; score increases by `routePoints[length]` immediately.

### Draw destination tickets
- Draw `ticketsDrawn` from the ticket deck (fewer if fewer remain). Not allowed if the ticket deck is empty.
- The player must then keep at least `ticketsKeepMin` of the drawn tickets (`KeepTickets`); the rest go to the bottom of the ticket deck. The action is complete when they choose. No other command is accepted from anyone in between.

### No legal move (owner decision; not in the official rules)
- When a turn begins (or the active player becomes active) and they have no legal command — nothing can be drawn, the ticket deck is empty, and no open route is affordable — the engine skips their turn automatically (`TurnSkipped`), then moves to the next player.
- A skipped turn counts as that player's turn, including for the final round (a skipped final turn is their last turn).
- If every player is skipped in one full round in a row, nobody can ever move again: the game ends and is scored normally (`GameEnded` with reason `stalemate`).
- So `legalCommands` for the active player is never empty once the engine has settled after an event batch.

### End of game
- At the end of any player's turn, if that player has `endTriggerTrains` or fewer trains and the final round has not started, the final round starts: every player, **including the one who triggered it**, gets exactly one more turn (play continues in order until the triggering player has taken their final turn).
- Then the game ends and final scoring runs.

### Final scoring
- Route points (already counted during play).
- Each kept ticket: + points if its two cities are connected by a chain of the player's own claimed routes, otherwise − points.
- Longest continuous route: for each player, the longest trail through their own routes (a route may be used once; cities may be revisited), measured in train-car length. Every player tied for the longest gets `longestRouteBonus`.
- The `GameEnded` event carries a full breakdown per player (route points, each ticket with result, longest route length, bonus, total).
- Ties in total score are reported as ties (no tiebreaker in this work).

## Commands and events

Commands (each carries `playerId`):
- `DrawFaceUpCard { slot }`
- `DrawDeckCard {}`
- `ClaimRoute { routeId, colour, colourCount, rainbowCount }`
- `DrawTickets {}`
- `KeepTickets { ticketIds }` — used for both the initial choice and a mid-game draw
- `EndTurn {}` — accepted only once the turn's action is complete

Events (indicative; builder may refine names and fields):
- `GameStarted` (settings, players, map id, initial PRNG state, initial deck order, hands, face-up row, ticket deals)
- `FaceUpCardTaken { playerId, slot, colour }`, `DeckCardDrawn { playerId, colour }`
- `FaceUpSlotFilled { slot, colour }`, `FaceUpRowReset { discarded, newRow }`
- `DeckReshuffled { newDeckOrder }`
- `RouteClaimed { playerId, routeId, colour, colourCount, rainbowCount, points }`
- `TicketsDrawn { playerId, ticketIds }`, `TicketsKept { playerId, kept, returned }`
- `TurnEnded { playerId, nextPlayerId }`, `TurnSkipped { playerId, nextPlayerId }`, `FinalRoundStarted { triggeredBy }`, `GameEnded { reason: 'finalRound' | 'stalemate', breakdown }`

## Hidden information

`viewFor(state, viewer)` where viewer is a player id or `'spectator'`:
- Public: map, claimed routes, scores during play, rough trains left (exact for yourself; owner decision, see below), face-up row, deck size, discard pile size (the discard pile is face down, owner decision), ticket deck size, each player's hand size and ticket count, whose turn it is, final-round status.
- Owner only: own hand (colours), own tickets, own pending ticket choice, own exact trains left.
- **Rough train counts (owner decision; not in the official rules):** each `PublicPlayer` has `trainsRough` — trains left rounded down to a multiple of `roughTrainsStep` ("40+", "30+", …, "10+"), "1+" below one step, "0" for none — and `trains`, the exact count, only in the viewer's own entry (null otherwise and for spectators). No event carries a train count. Exact counts can still be worked out from claimed route lengths; the rule is about what is shown.
- Nobody: deck order, discard pile contents, ticket deck order, PRNG state. (Cards that go to the discard are seen when they are played — route payments and a reset face-up row are public events — but the view only exposes the pile's size.)
- At game end, all tickets are revealed (in `GameEnded`).

`redactEvent(event, viewer)` applies the same rules to events: an opponent's `DeckCardDrawn` loses its colour, `TicketsDrawn` for others shows only a count, `DeckReshuffled` drops the order, `GameStarted` drops other hands, tickets, deck order and seed.

## Testing

- Vitest, tests beside the engine (`src/engine/**/*.test.ts`), run with `npm test`.
- A unit test for each rule above, including each rejection reason.
- Scripted full games on the tiny map with small settings (e.g. 6 trains each, small deck), forcing deck order through the seed, covering: deck reshuffle, rainbow reset and its guard, the final round including the triggering player's last turn, ticket success and failure, longest-route ties.
- A random-play test: many seeded games where each step picks a random command from `legalCommands`, run to `GameEnded`, checking invariants after every event — total cards conserved, trains never negative, no route claimed twice, replaying all events reproduces the state, and every redacted view contains no other player's secrets.

## Phaser rewiring (this work)

- `src/client/GameSession.ts`: creates a game with the prototype map pack, holds the engine state in a MobX observable, exposes `dispatch(command)` (returns the rejection or applies events) and an event subscription.
- **Hotseat**: the viewer is always the active player; the screen shows that player's hand.
- `ResourceDeck`, `OpenResourceDeck`, `PlayerResourceDeck`, `DiscardResourceDeck` become views: they render from the view state, play events, and dispatch `DrawDeckCard` / `DrawFaceUpCard`. All rules code inside them is deleted, as is `turnState`/`gameState` logic in `GameStore` and the `request-card`/`receive-card` event chain.
- The "Finish turn" button stays (owner decision). It dispatches `EndTurn` and is enabled only when `EndTurn` is legal. The discard pile view shows only its card count.
- The prototype map pack sets `initialTicketsDealt: 0` (builder's call) since there is no ticket-choice screen yet.
- `MapRoute`'s drag highlight asks an engine helper whether the dragged card's colour can pay for that route, instead of comparing colours itself.

## Left to the builder

- Exact file layout inside `src/engine/` and `src/client/`, event field names, PRNG algorithm.
- Longest-route algorithm (DFS over trails is fine at these sizes).
- Whether map pack types live in the engine or a shared types file (the lint boundary must still hold).
- Order of work, provided old Phaser rules code is removed by the end.
