# Rules Engine Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move all Ticket to Ride US rules into a pure, tested, map-agnostic TypeScript engine (decide/evolve), and rewire the existing Phaser card-drawing screen onto it.

**Architecture:** `decide(state, command)` returns a rejection or events; `evolve(state, event)` applies one event. All randomness happens in `decide`/`setupGame` and its outcome is written into events, so `evolve` is deterministic and events replay to the same state. Phaser talks to the engine only through `src/client/GameSession.ts`.

**Tech Stack:** TypeScript 6.0, Vite 8, Vitest 5, Phaser 4, MobX 7 (client side only), ESLint 10.

**Spec:** `docs/superpowers/specs/2026-12-07-rules-engine-design.md` — read it first; rule wording there is authoritative.

## Global Constraints

- Nothing under `src/engine/` imports `phaser`, `mobx`, DOM APIs, or files outside `src/engine/`. Enforced by ESLint (Task 1).
- No `Math.random`, `Date`, or other non-determinism under `src/engine/`.
- Game state and every event are plain JSON-serializable data: no classes, `Map`, `Set`, functions, or `undefined`-vs-missing distinctions that matter.
- Rejections are returned values `{ ok: false, code, message }`; throw only for programmer errors (corrupt state, invalid map at setup).
- Default settings exactly: minPlayers 2, maxPlayers 5, trainsPerPlayer 45, deck 12 of each of `pink, white, blue, yellow, orange, black, red, green` + 14 `rainbow` (110), initialHandSize 4, faceUpCount 5, faceUpRainbowLimit 3, routePoints `{1:1,2:2,3:4,4:7,5:10,6:15}`, doubleRoutesMinPlayers 4, initialTicketsDealt 3, initialTicketsKeepMin 2, ticketsDrawn 3, ticketsKeepMin 1, endTriggerTrains 2, longestRouteBonus 10.
- Effective settings = defaults ← map pack `settings` ← game config `settings`.
- Arrays used as piles: index 0 is the **top** (next card dealt). Returned tickets are appended (bottom).
- Commit after each task with a message ending in `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- `npm run lint`, `npm run typecheck` and `npm test` pass at the end of every task.

## Review Focus

1. **Commands after the game has ended** (stale clicks, a late hotseat tap) — every command is rejected with `gameOver`, state unchanged. Test in Task 8.
2. **Malformed `KeepTickets`** (duplicate ids, ids not in the pending draw, keeping zero) — rejected with `invalidTicketSelection` / `tooFewTicketsKept`. Tests in Tasks 3 and 6.
3. **Malformed `ClaimRoute` payment** (negative or fractional counts, total ≠ length, `colour: 'rainbow'` with `colourCount > 0`, non-rainbow colour with `colourCount: 0`) — rejected with `invalidPayment`. Test in Task 5.
4. **Bad face-up slot** (index out of range, non-integer, slot empty because cards ran out) — rejected with `invalidSlot` / `emptySlot`. Test in Task 4.
5. **Invalid map pack handed to `setupGame`** (e.g. a route length with no points entry) — `setupGame` throws an `Error` listing every validation error, before any events are produced. Test in Task 3.

---

## File Structure

```
src/engine/
  types.ts          all shared types (colours, settings, map pack, state, commands, events, rejection)
  settings.ts       DEFAULT_SETTINGS, resolveSettings
  rng.ts            seeded PRNG + shuffle (pure, state in/out)
  map.ts            validateMap
  emitter.ts        Emitter: applies events to a working state while decide builds them
  evolve.ts         evolve, foldEvents
  setup.ts          setupGame
  cards.ts          train-card helpers + DrawDeckCard / DrawFaceUpCard deciders, refill/reset/reshuffle
  routes.ts         ClaimRoute decider, route helpers (canPayRouteColour, isRouteOpenFor)
  tickets.ts        DrawTickets / KeepTickets deciders
  turn.ts           EndTurn decider, isActionComplete, settle (skips, stalemate, final round)
  legal.ts          legalCommands
  scoring.ts        ticketCompleted, longestTrail, finalBreakdown
  decide.ts         decide: dispatch by command type, phase/turn guards
  view.ts           viewFor, redactEvent, PlayerView, VisibleEvent
  index.ts          public API re-exports
  test/maps.ts      tinyMap, branchMap (test map packs)
  test/helpers.ts   newGame, play (apply command or fail), handOf
  *.test.ts         beside each module
src/maps/prototype/
  index.ts          prototypeMap: MapPack
  visuals.ts        route curve points for Phaser
src/client/
  GameSession.ts    engine state holder for Phaser (MobX)
  GameSession.test.ts
  uiState.ts        drag state for the screen
```

Deleted by the end: `src/Stores/GameStore.ts`, `src/EventsCenter.ts`, `src/classes/Player.ts`.

---

### Task 1: Tooling, core types, settings, PRNG

**Files:**
- Modify: `package.json` (devDependency `vitest@^5.1.2`, script `"test": "vitest run"`, `"test:watch": "vitest"`), `vite.config.ts` (add `/// <reference types="vitest/config" />` and `test: { include: ['src/**/*.test.ts'] }`), `eslint.config.js` (boundary rule)
- Create: `src/engine/types.ts`, `src/engine/settings.ts`, `src/engine/rng.ts`
- Test: `src/engine/settings.test.ts`, `src/engine/rng.test.ts`

**Interfaces — Produces** (`types.ts`; later tasks use these names exactly):

```ts
export type CardColour = 'pink'|'white'|'blue'|'yellow'|'orange'|'black'|'red'|'green'|'rainbow';
export type BasicColour = Exclude<CardColour, 'rainbow'>;
export const BASIC_COLOURS: BasicColour[];           // order above
export const CARD_COLOURS: CardColour[];             // BASIC_COLOURS + 'rainbow'
export type PlayerId = string;
export type Hand = Record<CardColour, number>;

export interface GameSettings { /* fields exactly as in the spec "Settings" section */ }
export interface MapCity { id: string; name: string }
export interface MapRoute { id: string; cities: [string, string]; length: number; colour: BasicColour | 'grey'; doubleOf?: string }
export interface MapTicket { id: string; cities: [string, string]; points: number }
export interface MapPack { id: string; name: string; cities: MapCity[]; routes: MapRoute[]; tickets: MapTicket[]; settings?: Partial<GameSettings> }

export interface GameConfig {
  map: MapPack; playerIds: PlayerId[]; seed: number; settings?: Partial<GameSettings>;
  presetDeck?: CardColour[];    // test-only: full train deck order (index 0 = top), used instead of shuffling
  presetTickets?: string[];     // test-only: full ticket deck order, used instead of shuffling
}

export interface PlayerState { id: PlayerId; hand: Hand; tickets: string[]; pendingTickets: string[] | null; trains: number; score: number }
export type Phase = 'initialTickets' | 'playing' | 'gameOver';
export interface TurnState { kind: 'none' | 'drawing' | 'claimed' | 'tickets'; draws: number; rainbowTaken: boolean }
export interface GameState {
  map: MapPack; settings: GameSettings; players: PlayerState[];   // players in turn order
  deck: CardColour[]; faceUp: (CardColour | null)[]; discard: CardColour[]; ticketDeck: string[];
  claims: Record<string, PlayerId>;      // routeId → owner
  rng: number; phase: Phase; active: number; turn: TurnState;
  finalTurnsLeft: number | null; finalTriggeredBy: PlayerId | null; consecutiveSkips: number;
  result: GameEndedEvent | null;
}

export type Command =
  | { type: 'DrawFaceUpCard'; playerId: PlayerId; slot: number }
  | { type: 'DrawDeckCard'; playerId: PlayerId }
  | { type: 'ClaimRoute'; playerId: PlayerId; routeId: string; colour: CardColour; colourCount: number; rainbowCount: number }
  | { type: 'DrawTickets'; playerId: PlayerId }
  | { type: 'KeepTickets'; playerId: PlayerId; ticketIds: string[] }
  | { type: 'EndTurn'; playerId: PlayerId };

export interface PlayerScore { playerId: PlayerId; routePoints: number; tickets: { ticketId: string; points: number; completed: boolean }[]; longestRoute: number; longestRouteBonus: number; total: number }
export interface GameEndedEvent { type: 'GameEnded'; reason: 'finalRound' | 'stalemate'; breakdown: PlayerScore[] }

export type GameEvent =
  | { type: 'GameStarted'; map: MapPack; settings: GameSettings; playerIds: PlayerId[]; deck: CardColour[]; ticketDeck: string[]; rng: number }
  | { type: 'HandDealt'; playerId: PlayerId; cards: CardColour[] }
  | { type: 'FaceUpSlotFilled'; slot: number; colour: CardColour }
  | { type: 'FaceUpRowReset'; discarded: CardColour[] }
  | { type: 'DeckReshuffled'; deck: CardColour[]; rng: number }       // new deck replaces deck; discard becomes []
  | { type: 'DeckCardDrawn'; playerId: PlayerId; colour: CardColour }
  | { type: 'FaceUpCardTaken'; playerId: PlayerId; slot: number; colour: CardColour }
  | { type: 'RouteClaimed'; playerId: PlayerId; routeId: string; colour: CardColour; colourCount: number; rainbowCount: number; points: number }
  | { type: 'TicketsDrawn'; playerId: PlayerId; ticketIds: string[] }
  | { type: 'TicketsKept'; playerId: PlayerId; kept: string[]; returned: string[] }
  | { type: 'PlayStarted'; firstPlayerId: PlayerId }
  | { type: 'TurnEnded'; playerId: PlayerId; nextPlayerId: PlayerId }
  | { type: 'TurnSkipped'; playerId: PlayerId; nextPlayerId: PlayerId }
  | { type: 'FinalRoundStarted'; triggeredBy: PlayerId; turnsLeft: number }
  | GameEndedEvent;

export type RejectionCode = 'gameOver'|'notYourTurn'|'invalidPhase'|'actionIncomplete'|'actionAlreadyTaken'
  |'invalidSlot'|'emptySlot'|'rainbowNotAllowed'|'nothingToDraw'
  |'unknownRoute'|'routeClaimed'|'routeClosed'|'doubleRouteSameOwner'|'wrongColour'|'invalidPayment'|'notEnoughCards'|'notEnoughTrains'
  |'ticketDeckEmpty'|'noPendingTickets'|'invalidTicketSelection'|'tooFewTicketsKept';
export interface Rejection { ok: false; code: RejectionCode; message: string }
export type DecideResult = { ok: true; events: GameEvent[] } | Rejection;
```

`settings.ts`: `DEFAULT_SETTINGS: GameSettings`; `resolveSettings(map: MapPack, overrides?: Partial<GameSettings>): GameSettings` (shallow merge; `deck` and `routePoints` replaced wholesale when overridden).

`rng.ts`: `nextRandom(rng: number): [value: number, rng: number]` (value in [0,1)); `shuffle<T>(items: readonly T[], rng: number): [T[], number]` (Fisher–Yates, returns a new array). Algorithm: mulberry32, state is the 32-bit integer.

- [ ] **Step 1: Install Vitest, add scripts and the `test` block to `vite.config.ts`.** Run `npm test` — expected: "No test files found" (exit code 1 is fine at this step).
- [ ] **Step 2: Add the ESLint boundary** — two config entries with `no-restricted-imports` patterns: for `files: ['src/engine/*.ts']` ban `['phaser', 'phaser/*', 'mobx', 'mobx/*', '@app/*', '../*']`; for `files: ['src/engine/test/**/*.ts']` ban the same list with `'../../*'` in place of `'../*'` (engine code imports siblings with `./`; the `@app` alias is for code outside the engine). Run `npm run lint` — expected: passes.
- [ ] **Step 3: Write failing tests**

```ts
// settings.test.ts
test('defaults total 110 cards', () => expect(Object.values(DEFAULT_SETTINGS.deck).reduce((a, b) => a + b)).toBe(110));
test('config overrides beat map overrides beat defaults', () => {
  const map = { ...emptyMap, settings: { trainsPerPlayer: 30, initialHandSize: 2 } };
  const s = resolveSettings(map, { trainsPerPlayer: 6 });
  expect([s.trainsPerPlayer, s.initialHandSize, s.faceUpCount]).toEqual([6, 2, 5]);
});
// rng.test.ts
test('same seed, same sequence', () => expect(nextRandom(42)).toEqual(nextRandom(42)));
test('shuffle is a deterministic permutation and does not mutate input', () => {
  const input = [1, 2, 3, 4, 5, 6, 7, 8];
  const [a, r1] = shuffle(input, 7); const [b] = shuffle(input, 7);
  expect(a).toEqual(b); expect([...a].sort()).toEqual(input); expect(input).toEqual([1,2,3,4,5,6,7,8]); expect(r1).not.toBe(7);
});
```
- [ ] **Step 4: Run `npm test`** — expected: FAIL, modules not found.
- [ ] **Step 5: Implement `types.ts`, `settings.ts`, `rng.ts`.**
- [ ] **Step 6: Run `npm test && npm run lint && npm run typecheck`** — expected: all pass.
- [ ] **Step 7: Commit** — `git commit -m "feat(engine): add Vitest, engine types, settings and seeded RNG"`

---

### Task 2: Map validation and test maps

**Files:**
- Create: `src/engine/map.ts`, `src/engine/test/maps.ts`
- Test: `src/engine/map.test.ts`

**Interfaces:**
- Consumes: `MapPack`, `GameSettings`, `BASIC_COLOURS` (Task 1).
- Produces: `validateMap(map: MapPack, settings: GameSettings, playerCount: number): { errors: string[]; warnings: string[] }`; `tinyMap: MapPack`, `branchMap: MapPack`.

`tinyMap` (cities `a b c d e f`), must contain at least: a double route `a–b` (`ab1` red, `ab2` blue, length 2, `doubleOf` each other); a grey route `b–c` length 3; coloured routes so that `a`→`d` is reachable in 2+ hops; city `f` connected only by a length-6 route `e–f` (pink) so a ticket to `f` is realistic to fail; tickets `t-ad` (a–d, 5 pts), `t-af` (a–f, 9 pts), `t-bc` (b–c, 3 pts), `t-ce` (c–e, 4 pts) and enough others for 2 players × 3 initial tickets plus a mid-game draw (≥ 9 tickets total). `branchMap`: a "Y" plus a loop, for longest-trail cases (Task 7 defines the expected lengths; pick lengths that make the longest trail ≠ the sum of all routes).

- [ ] **Step 1: Write failing tests** — one test per rule, each mutating a copy of `tinyMap`:

```ts
test('tiny and branch maps are valid', () => {
  expect(validateMap(tinyMap, DEFAULT_SETTINGS, 2).errors).toEqual([]);
  expect(validateMap(branchMap, DEFAULT_SETTINGS, 2).errors).toEqual([]);
});
test.each([
  ['route names a missing city', (m) => { m.routes[0].cities[1] = 'zz'; }, /missing city zz/],
  ['ticket names a missing city', (m) => { m.tickets[0].cities[0] = 'zz'; }, /missing city zz/],
  ['duplicate route id', (m) => { m.routes[1].id = m.routes[0].id; }, /duplicate/],
  ['doubleOf not mutual', (m) => { delete m.routes.find(r => r.id === 'ab2')!.doubleOf; }, /doubleOf/],
  ['length without points', (m) => { m.routes[0].length = 9; }, /no points for length 9/],
  ['not enough tickets', (m) => { m.tickets = m.tickets.slice(0, 2); }, /tickets/],
])('%s', (_, mutate, message) => { const m = structuredClone(tinyMap); mutate(m); expect(validateMap(m, DEFAULT_SETTINGS, 2).errors.join('\n')).toMatch(message); });
test('unreachable ticket is a warning, not an error', () => { /* add isolated city g + ticket a–g */ });
```
"Not enough tickets" means fewer than `playerCount × initialTicketsDealt`.
- [ ] **Step 2: Run `npm test -- map`** — expected: FAIL.
- [ ] **Step 3: Implement `validateMap` and the two maps.** Error strings must contain the phrases matched above.
- [ ] **Step 4: Run `npm test -- map`** — expected: PASS.
- [ ] **Step 5: Commit** — `feat(engine): validate map packs; add test maps`

---

### Task 3: Emitter, evolve, setup and the initial ticket choice

**Files:**
- Create: `src/engine/emitter.ts`, `src/engine/evolve.ts`, `src/engine/setup.ts`, `src/engine/tickets.ts` (KeepTickets part), `src/engine/decide.ts` (skeleton), `src/engine/cards.ts` (dealing/refill helpers only), `src/engine/test/helpers.ts`
- Test: `src/engine/setup.test.ts`

**Interfaces:**
- Consumes: Tasks 1–2.
- Produces:
  - `class Emitter { constructor(state: GameState | null); readonly state: GameState; readonly events: GameEvent[]; emit(e: GameEvent): void }` — `emit` runs `evolve` and records the event. Deciders build events only through an `Emitter`, so later logic sees the updated state.
  - `evolve(state: GameState | null, event: GameEvent): GameState` (pure; never mutates its input; `null` only for `GameStarted`). `foldEvents(events: GameEvent[]): GameState`.
  - `setupGame(config: GameConfig): GameEvent[]`.
  - `decide(state: GameState, command: Command): DecideResult`.
  - `cards.ts`: `drawFromDeck(em: Emitter): CardColour | null` (reshuffles the discard into a new deck when the deck is empty, via `DeckReshuffled`; returns null when both are empty) and `refillFaceUp(em: Emitter): void` (fills empty slots in slot order, then applies the reset rule — full reset logic lands in Task 4; here, fill only).
  - `test/helpers.ts`: `newGame(opts?: Partial<GameConfig>): GameState` (defaults: `tinyMap`, players `['p1','p2']`, seed 1); `playing(opts?: Partial<GameConfig>): GameState` (`newGame` with `initialTicketsDealt: 0, initialTicketsKeepMin: 0` merged into settings, so play has started); `play(state, command): GameState` (applies the command's events; throws with the rejection message if rejected); `reject(state, command): RejectionCode`; `handOf(state, playerId): Hand`; `sumHand(hand: Hand): number`; `deckOf(...colours: CardColour[]): CardColour[]`; command builders `drawDeck(p)`, `faceUp(p, slot)`, `endTurn(p)`, `claim(p, routeId, { colour, colourCount, rainbowCount })`, `drawTickets(p)`, `keep(p, ticketIds)`.

Setup event order: `GameStarted` (shuffled deck and ticket deck, rng after shuffling) → `HandDealt` per player in turn order (cards taken from the top) → `FaceUpSlotFilled` × faceUpCount (with the reset rule from Task 4 once it exists) → `TicketsDrawn` per player when `initialTicketsDealt > 0`, else `PlayStarted { firstPlayerId: playerIds[0] }`. Phase is `initialTickets` until every player has kept, then `PlayStarted` sets `playing`, active 0. `setupGame` throws if `playerIds.length` is outside min/max, ids repeat, or `validateMap` returns errors (message lists them).

During `initialTickets`, `KeepTickets` is accepted from any player with pending tickets; min kept = `min(initialTicketsKeepMin, pending.length)`. Mid-game min is `ticketsKeepMin` (Task 6).

- [ ] **Step 1: Write failing tests**

```ts
test('setup deals hands, face-up row and tickets', () => {
  const s = newGame();
  expect(s.phase).toBe('initialTickets');
  expect(s.players.map(p => sumHand(p.hand))).toEqual([4, 4]);
  expect(s.faceUp.filter(Boolean)).toHaveLength(5);
  expect(s.deck.length).toBe(110 - 8 - 5);
  expect(s.players.map(p => p.pendingTickets!.length)).toEqual([3, 3]);
  expect(s.players.map(p => p.trains)).toEqual([45, 45]);
});
test('presetDeck deals from the top', () => {
  const s = newGame({ presetDeck: ['red','red','red','red','blue','blue','blue','blue', 'green', ...rest] });
  expect(handOf(s, 'p1').red).toBe(4); expect(handOf(s, 'p2').blue).toBe(4); expect(s.faceUp[0]).toBe('green');
});
test('same config gives identical events; replay reproduces state', () => {
  const cfg = { map: tinyMap, playerIds: ['p1','p2'], seed: 9 };
  expect(setupGame(cfg)).toEqual(setupGame(cfg));
  expect(foldEvents(setupGame(cfg))).toEqual(newGame({ seed: 9 }));
});
test('play starts once everyone keeps; returned tickets go to the bottom', () => {
  let s = newGame(); const [t1, t2, t3] = s.players[0].pendingTickets!;
  s = play(s, { type: 'KeepTickets', playerId: 'p1', ticketIds: [t1, t2] });
  expect(s.ticketDeck.at(-1)).toBe(t3); expect(s.phase).toBe('initialTickets');
  s = play(s, { type: 'KeepTickets', playerId: 'p2', ticketIds: s.players[1].pendingTickets! });
  expect(s.phase).toBe('playing'); expect(s.active).toBe(0);
});
test('initialTicketsDealt 0 skips the choice', () => expect(newGame({ settings: { initialTicketsDealt: 0, initialTicketsKeepMin: 0 } }).phase).toBe('playing'));
test('keep-tickets validation', () => {
  const s = newGame(); const [t1, , t3] = s.players[0].pendingTickets!;
  expect(reject(s, { type: 'KeepTickets', playerId: 'p1', ticketIds: [t1] })).toBe('tooFewTicketsKept');
  expect(reject(s, { type: 'KeepTickets', playerId: 'p1', ticketIds: [t1, t1] })).toBe('invalidTicketSelection');
  expect(reject(s, { type: 'KeepTickets', playerId: 'p1', ticketIds: [t1, 'nope'] })).toBe('invalidTicketSelection');
  expect(reject(s, { type: 'DrawDeckCard', playerId: 'p1' })).toBe('invalidPhase');
});
test('invalid map throws before any events', () => {
  const bad = structuredClone(tinyMap); bad.routes[0].length = 9;
  expect(() => setupGame({ map: bad, playerIds: ['p1','p2'], seed: 1 })).toThrow(/no points for length 9/);
});
test('player count outside settings throws', () => expect(() => setupGame({ map: tinyMap, playerIds: ['p1'], seed: 1 })).toThrow());
```
- [ ] **Step 2: Run `npm test -- setup`** — expected: FAIL.
- [ ] **Step 3: Implement** emitter, evolve (cases for every event used so far; unknown types throw), setup, `decide` skeleton (guards: `gameOver` → `gameOver`; `initialTickets` accepts only `KeepTickets`, else `invalidPhase`), KeepTickets for the initial phase, test helpers.
- [ ] **Step 4: Run `npm test`** — expected: PASS.
- [ ] **Step 5: Commit** — `feat(engine): setup, evolve and initial ticket choice`

---

### Task 4: Drawing train cards, face-up refill/reset, ending a turn

**Files:**
- Modify: `src/engine/cards.ts`, `src/engine/decide.ts`, `src/engine/evolve.ts`
- Create: `src/engine/turn.ts` (EndTurn decider, `isActionComplete`; skip/final-round logic arrives in Task 8)
- Test: `src/engine/cards.test.ts`, `src/engine/turn.test.ts`

**Interfaces:**
- Consumes: `Emitter`, `drawFromDeck`, `refillFaceUp`, helpers (Task 3).
- Produces: `decideDrawDeckCard(state, cmd): DecideResult`, `decideDrawFaceUpCard(state, cmd): DecideResult` (cards.ts); `canDrawAnyCard(state): boolean`; `canDrawSecondCard(state): boolean` (some face-up non-rainbow or a card in deck/discard); `isActionComplete(state): boolean`; `decideEndTurn(state, cmd): DecideResult` (turn.ts). Common turn guards in `decide.ts`: not active → `notYourTurn`; an action already complete and the command is an action → `actionAlreadyTaken`; a different action kind already started → `actionAlreadyTaken`.

Rules to implement exactly (spec "Draw train cards"): first draw sets `turn.kind = 'drawing'`; face-up rainbow only when `draws === 0` (else `rainbowNotAllowed`) and sets `rainbowTaken`; taken slot refilled immediately; `isActionComplete` for drawing = `draws >= 2 || rainbowTaken || !canDrawSecondCard(state)`. `DrawDeckCard` with deck and discard empty → `nothingToDraw`. `EndTurn` before completion → `actionIncomplete`; on success emits `TurnEnded` (evolve: active → next, turn reset, `consecutiveSkips = 0`).

Reset algorithm (in `refillFaceUp`, after filling empty slots):

```
resets = 0
while rainbows(faceUp) >= faceUpRainbowLimit and resets < 3:
    nonRainbowAvailable = nonRainbows(deck) + nonRainbows(discard) + nonRainbows(faceUp)
    if nonRainbowAvailable < faceUpCount - faceUpRainbowLimit + 1: break      # guard
    emit FaceUpRowReset{discarded: current face-up cards}                       # slots → null, cards → discard
    if deck.length < faceUpCount:                                              # owner's short-deck rule
        emit DeckReshuffled{deck: shuffle(deck + discard), rng}
    fill every slot from the deck (drawFromDeck), emitting FaceUpSlotFilled
    resets += 1
```

- [ ] **Step 1: Write failing tests** (use `presetDeck` and `settings: { initialTicketsDealt: 0, initialTicketsKeepMin: 0 }` to start in `playing`; build decks with a helper `deckOf(...colours)` padded with filler so totals are consistent with a small `deck` setting):

```ts
test('two deck draws complete the action; EndTurn passes play', () => {
  let s = playing(); s = play(s, drawDeck('p1')); expect(isActionComplete(s)).toBe(false);
  expect(reject(s, endTurn('p1'))).toBe('actionIncomplete');
  s = play(s, drawDeck('p1')); expect(reject(s, drawDeck('p1'))).toBe('actionAlreadyTaken');
  s = play(s, endTurn('p1')); expect(s.players[s.active].id).toBe('p2');
});
test('face-up rainbow as first draw ends the draw', () => { /* faceUp[0] = rainbow; take it; isActionComplete true; hand.rainbow +1 */ });
test('face-up rainbow as second draw is rejected; blind rainbow as second draw is fine', () => { /* rainbowNotAllowed; then deck top rainbow → ok */ });
test('taken slot is refilled from the deck top', () => { /* faceUp[2] after take === previous deck[0] */ });
test('three face-up rainbows reset the row', () => { /* events include FaceUpRowReset with the 5 old cards; discard grows by 5; new row has < 3 rainbows */ });
test('short deck at reset: deck and discard reshuffled together', () => { /* deck of 3 at reset → DeckReshuffled emitted before refill; discard empty after */ });
test('guard: no reset when remaining cards cannot form a valid row', () => { /* all non-hand cards rainbows → row keeps ≥3 rainbows, no FaceUpRowReset */ });
test('at most 3 resets per refill', () => { /* preset so every new row has ≥3 rainbows; count FaceUpRowReset === 3 */ });
test('empty deck draws reshuffle the discard', () => { /* deck empty, discard [red, blue] → DeckReshuffled then DeckCardDrawn */ });
test('one-card turn when no second draw exists', () => { /* only face-up rainbows left and deck/discard empty → complete after one draw */ });
test('nothingToDraw when deck, discard empty and no takeable face-up card', () => {});
test('bad slots', () => { expect(reject(s, faceUp('p1', 7))).toBe('invalidSlot'); expect(reject(s, faceUp('p1', 1.5))).toBe('invalidSlot'); /* null slot */ expect(reject(s2, faceUp('p1', 0))).toBe('emptySlot'); });
test('not your turn', () => expect(reject(playing(), drawDeck('p2'))).toBe('notYourTurn'));
```
- [ ] **Step 2: Run `npm test -- cards turn`** — expected: FAIL.
- [ ] **Step 3: Implement** the deciders, reset algorithm, guards, evolve cases.
- [ ] **Step 4: Run `npm test`** — expected: PASS.
- [ ] **Step 5: Commit** — `feat(engine): draw train cards, face-up reset rules, EndTurn`

---

### Task 5: Claiming routes

**Files:**
- Create: `src/engine/routes.ts`
- Modify: `src/engine/decide.ts`, `src/engine/evolve.ts`
- Test: `src/engine/routes.test.ts`

**Interfaces:**
- Produces: `decideClaimRoute(state, cmd): DecideResult`; `canPayRouteColour(route: MapRoute, colour: CardColour): boolean` (true for rainbow, for grey routes, or exact match — used by the screen in Task 11); `isRouteOpenFor(state, routeId, playerId): RejectionCode | null`; `routeById(map, id): MapRoute | undefined`.

Validation order: route exists (`unknownRoute`) → unclaimed (`routeClaimed`) → double-route rules (`doubleRouteSameOwner` if the player owns the twin; `routeClosed` if the twin is claimed and players < `doubleRoutesMinPlayers`) → payment shape (`invalidPayment`: integers ≥ 0, sum = length, `colour === 'rainbow'` iff `colourCount === 0`) → colour (`wrongColour`: non-grey route and colour ≠ route colour, when `colourCount > 0`) → cards held (`notEnoughCards`) → trains (`notEnoughTrains`). Effects (evolve of `RouteClaimed`): cards to discard (colour cards then rainbows), trains −length, score + points, claim recorded, `turn.kind = 'claimed'`.

- [ ] **Step 1: Write failing tests** — one test per rejection code above, plus:

```ts
test('claim pays cards, uses trains, scores immediately', () => {
  // p1 holds red×2; claim ab1 (red, 2)
  expect(handOf(s, 'p1').red).toBe(0); expect(s.players[0].trains).toBe(43); expect(s.players[0].score).toBe(2);
  expect(s.discard.slice(-2)).toEqual(['red', 'red']); expect(isActionComplete(s)).toBe(true);
});
test('grey route accepts any single colour; rainbows are wild; all-rainbow allowed', () => {});
test('double route: both tracks usable by different players with 4 players', () => {});
test('double route: twin closed with 2 players', () => {});
test('invalidPayment cases', () => { for (const p of [{colourCount:-1,rainbowCount:3},{colourCount:1.5,rainbowCount:0.5},{colourCount:1,rainbowCount:0},{colour:'rainbow',colourCount:1,rainbowCount:1},{colour:'red',colourCount:0,rainbowCount:2}]) expect(reject(s, claim('p1','ab1',p))).toBe('invalidPayment'); });
test('cannot claim after drawing a card', () => expect(reject(afterOneDraw, claim(...))).toBe('actionAlreadyTaken'));
```
- [ ] **Step 2: Run `npm test -- routes`** — expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run `npm test`** — expected: PASS.
- [ ] **Step 5: Commit** — `feat(engine): claim routes`

---

### Task 6: Destination tickets mid-game

**Files:**
- Modify: `src/engine/tickets.ts`, `src/engine/decide.ts`, `src/engine/evolve.ts`
- Test: `src/engine/tickets.test.ts`

**Interfaces:**
- Produces: `decideDrawTickets(state, cmd): DecideResult`; `decideKeepTickets` extended to the `playing` phase.

Rules: `DrawTickets` draws `min(ticketsDrawn, ticketDeck.length)` from the top (`ticketDeckEmpty` if 0), sets `turn.kind = 'tickets'` and `pendingTickets`. While any player has pending tickets in `playing`, every command except that player's `KeepTickets` is rejected (`invalidPhase` for others' commands, `actionAlreadyTaken` for the drawer's other actions, `actionIncomplete` for the drawer's `EndTurn`). Min kept = `min(ticketsKeepMin, pending.length)`. `KeepTickets` with no pending → `noPendingTickets`.

- [ ] **Step 1: Write failing tests**: draw 3 / keep 1 → kept added to `tickets`, others appended to the ticket deck, action complete; deck with 2 tickets → draws 2; empty deck → `ticketDeckEmpty`; keep 0 → `tooFewTicketsKept`; duplicates / foreign ids → `invalidTicketSelection`; other player's command while pending → `invalidPhase`; `EndTurn` while pending → `actionIncomplete`.
- [ ] **Step 2: Run `npm test -- tickets`** — expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run `npm test`** — expected: PASS.
- [ ] **Step 5: Commit** — `feat(engine): destination tickets`

---

### Task 7: Scoring helpers

**Files:**
- Create: `src/engine/scoring.ts`
- Test: `src/engine/scoring.test.ts`

**Interfaces:**
- Produces: `ticketCompleted(state: GameState, playerId: PlayerId, ticket: MapTicket): boolean` (BFS over the player's claimed routes); `longestTrail(routes: MapRoute[]): number` (longest trail: each route used at most once, cities may repeat, measured by route length; DFS from every city over unused edges); `finalBreakdown(state: GameState): PlayerScore[]` (in turn order; `routePoints` = sum of claimed routes' points; tickets ± points; every player tied at the max longest trail (> 0) gets `longestRouteBonus`; `total` = routePoints + ticket sum + bonus).

- [ ] **Step 1: Write failing tests** — on `branchMap` with claims assigned directly in state (build via `structuredClone` of a `newGame` state and set `claims`):

```ts
test('trail may revisit a city but not a route', () => expect(longestTrail(loopPlusTail)).toBe(/* value you designed in Task 2 */));
test('longest trail is not the sum of a branching network', () => expect(longestTrail(yShape)).toBeLessThan(sum(yShape)));
test('ticket completed through own routes only', () => { /* opponent route in the middle → false */ });
test('failed tickets subtract; tied longest routes both get the bonus', () => {
  expect(finalBreakdown(s)).toEqual([
    { playerId: 'p1', routePoints: 6, tickets: [{ ticketId: 't-ad', points: 5, completed: true }, { ticketId: 't-af', points: -9, completed: false }], longestRoute: 4, longestRouteBonus: 10, total: 12 },
    { playerId: 'p2', routePoints: 7, tickets: [], longestRoute: 4, longestRouteBonus: 10, total: 17 },
  ]);
});
test('no routes, no bonus', () => {});
```
(Adjust the literal numbers to the routes you assign; keep the shape: a completed ticket, a failed ticket shown with negative `points`, and a two-way tie on the bonus.)
- [ ] **Step 2: Run `npm test -- scoring`** — expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run `npm test`** — expected: PASS.
- [ ] **Step 5: Commit** — `feat(engine): scoring, ticket completion, longest trail`

---

### Task 8: Legal commands, skipped turns, final round, game end

**Files:**
- Create: `src/engine/legal.ts`
- Modify: `src/engine/turn.ts`, `src/engine/decide.ts`, `src/engine/evolve.ts`, `src/engine/setup.ts`, `src/engine/tickets.ts`
- Test: `src/engine/legal.test.ts`, `src/engine/endgame.test.ts`

**Interfaces:**
- Produces: `legalCommands(state: GameState, playerId: PlayerId): Command[]` — every command `decide` would accept from that player right now (draws per takeable slot and deck; every valid `ClaimRoute` payment split; `DrawTickets`; every valid `KeepTickets` subset; `EndTurn` when complete). Must agree with `decide` exactly — implement it by generating candidate commands and keeping those where `decide(state, c).ok`, so the two cannot drift. `settle(em: Emitter): void` (turn.ts). The `legal → decide → turn → legal` import cycle is fine in ESM because nothing calls across it at import time.

`settle` runs after `TurnEnded`, after the last initial `KeepTickets` (`PlayStarted`), and at the end of `setupGame` when tickets are skipped:

```
loop:
    if phase == 'gameOver': return
    if finalTurnsLeft == 0: emit GameEnded{reason:'finalRound', breakdown: finalBreakdown}; return
    if legalCommands(state, activePlayer) is not empty: return
    emit TurnSkipped{playerId, nextPlayerId}           # evolve: active → next, consecutiveSkips += 1, finalTurnsLeft −= 1 if not null
    if consecutiveSkips == players.length: emit GameEnded{reason:'stalemate', breakdown}; return
```

On `EndTurn`, before `settle`: emit `TurnEnded` (evolve decrements `finalTurnsLeft` if not null); then, if `finalTurnsLeft === null` and the ending player's trains ≤ `endTriggerTrains`, emit `FinalRoundStarted{triggeredBy, turnsLeft: players.length}`. `GameEnded` sets phase `gameOver` and `result`.

- [ ] **Step 1: Write failing tests**

```ts
test('legalCommands agrees with decide', () => {
  for (const s of sampleStates()) for (const p of s.players) for (const c of legalCommands(s, p.id)) expect(decide(s, c).ok).toBe(true);
  // and a handful of hand-picked illegal commands are absent
});
test('final round: everyone including the trigger gets one more turn', () => {
  // settings { trainsPerPlayer: 4, endTriggerTrains: 2 }; p1 claims a length-2 route → 2 trains → EndTurn
  // expect FinalRoundStarted{triggeredBy:'p1', turnsLeft:2}; p2 turn, p1 turn, then GameEnded{reason:'finalRound'}
});
test('a skipped turn counts as a final-round turn', () => {});
test('stuck player is skipped automatically', () => { /* p2 has no legal command at turn start → TurnSkipped, p1 active again */ });
test('everyone stuck → stalemate GameEnded with scores', () => {});
test('commands after the game ends are rejected', () => { for (const c of [drawDeck('p1'), endTurn('p2'), claim('p1','ab1',{colour:'red',colourCount:2,rainbowCount:0})]) expect(reject(over, c)).toBe('gameOver'); });
```
- [ ] **Step 2: Run `npm test -- legal endgame`** — expected: FAIL.
- [ ] **Step 3: Implement** `legalCommands`, `settle`, final round, `GameEnded`; call `settle` from the three places above.
- [ ] **Step 4: Run `npm test`** — expected: PASS.
- [ ] **Step 5: Commit** — `feat(engine): legal commands, skipped turns, final round and game end`

---

### Task 9: Hidden information

**Files:**
- Create: `src/engine/view.ts`, `src/engine/index.ts`
- Test: `src/engine/view.test.ts`

**Interfaces:**
- Produces:

```ts
export type Viewer = PlayerId | 'spectator';
export interface PublicPlayer { id: PlayerId; handSize: number; ticketCount: number; pendingTicketCount: number; trains: number; score: number }
export interface PlayerView {
  viewer: Viewer; phase: Phase; mapId: string; players: PublicPlayer[]; activePlayerId: PlayerId;
  me: { hand: Hand; tickets: string[]; pendingTickets: string[] | null } | null;    // null for spectators
  faceUp: (CardColour | null)[]; deckSize: number; discardSize: number; ticketDeckSize: number;
  claims: Record<string, PlayerId>; turn: TurnState; finalTurnsLeft: number | null; result: GameEndedEvent | null;
}
export type VisibleEvent = /* GameEvent with secret fields replaced as below */;
export function viewFor(state: GameState, viewer: Viewer): PlayerView;
export function redactEvent(event: GameEvent, viewer: Viewer): VisibleEvent;
```

Redaction (spec "Hidden information"): `GameStarted` → `deck`, `ticketDeck`, `rng` removed, replaced by `deckSize`, `ticketDeckSize`; `HandDealt` / `DeckCardDrawn` for others → `cards: null, count` / `colour: null`; `TicketsDrawn` for others → `ticketIds: null, count`; `TicketsKept` for others → `kept: null, keptCount, returned: null, returnedCount`; `DeckReshuffled` → `deck: null, deckSize`, no `rng`. Everything else passes through (face-up cards, route payments, row resets and `GameEnded` are public). `index.ts` re-exports the public API: types, `setupGame`, `decide`, `evolve`, `foldEvents`, `legalCommands`, `viewFor`, `redactEvent`, `validateMap`, `canPayRouteColour`, `resolveSettings`, `DEFAULT_SETTINGS`.

- [ ] **Step 1: Write failing tests**: viewer sees own hand and tickets, not others'; spectator `me` is null; view has no `deck`, `discard`, `ticketDeck` or `rng` keys (`expect(JSON.stringify(view)).not.toMatch(/"deck"|"rng"|"discard"\b/)`); `discardSize` correct; each redaction rule above; the drawer sees their own `DeckCardDrawn` colour.
- [ ] **Step 2: Run `npm test -- view`** — expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run `npm test`** — expected: PASS.
- [ ] **Step 5: Commit** — `feat(engine): per-player views and event redaction`

---

### Task 10: Random-play invariants

**Files:**
- Test: `src/engine/randomPlay.test.ts`

**Interfaces:** Consumes `setupGame`, `decide`, `evolve`, `foldEvents`, `legalCommands`, `viewFor`, `redactEvent`.

- [ ] **Step 1: Write the test**: for seeds 1..200, on `tinyMap` with `{ trainsPerPlayer: 6, endTriggerTrains: 2, deck: small (e.g. 4 per colour + 6 rainbow) }` and 2–4 players: pick the acting player (anyone with pending initial tickets, else the active player), pick a command from `legalCommands` using a test-local PRNG seeded per game, apply it, and after every event batch assert:
  - total cards (deck + discard + face-up + all hands) equals the deck setting total;
  - trains ≥ 0; each route claimed at most once; no player owns both tracks of a double route;
  - `foldEvents(allEvents)` deep-equals the current state;
  - for every player P, `JSON.stringify(viewFor(state, Q))` and the redacted events for Q ≠ P contain none of P's ticket ids (unless the game is over);
  - `legalCommands` for the active player is non-empty while `phase === 'playing'`.
  The game must reach `gameOver` within 2,000 commands (fail otherwise).
- [ ] **Step 2: Run `npm test -- randomPlay`** — expected: PASS (if it fails, fix the engine, not the test, and add a focused unit test for the bug in the owning module).
- [ ] **Step 3: Commit** — `test(engine): random-play invariants`

---

### Task 11: Prototype map pack and GameSession

**Files:**
- Create: `src/maps/prototype/index.ts`, `src/maps/prototype/visuals.ts`, `src/client/GameSession.ts`, `src/client/uiState.ts`
- Test: `src/client/GameSession.test.ts`

**Interfaces:**
- Consumes: the engine public API from `@app/engine` (`src/engine/index.ts`).
- Produces:
  - `prototypeMap: MapPack` — cities `portland` (Portland), `helena` (Helena), `salt-lake-city` (Salt Lake City); routes `portland-slc` (blue, length 6), `helena-slc` (pink, length 3); `tickets: []`; `settings: { initialTicketsDealt: 0, initialTicketsKeepMin: 0 }`.
  - `prototypeVisuals: Record<string, [number, number][]>` — route id → curve points, copied from `MapContainer.loadRoutes` today.
  - `class GameSession { constructor(config: GameConfig); readonly state: GameState /* observable.ref */; get activePlayerId(): PlayerId; view(viewer: Viewer): PlayerView; can(command: Command): boolean; dispatch(command: Command): Rejection | null; subscribe(listener: (events: GameEvent[]) => void): () => void }` — `dispatch` runs `decide`, folds events into `state` with `evolve` in one MobX action, then notifies listeners. Hotseat: the screen always views `activePlayerId`.
  - `uiState` (MobX observable): `{ draggedCardColour: CardColour | null; setDraggedCardColour(c: CardColour | null): void }`.

- [ ] **Step 1: Write failing tests**: a session on `prototypeMap` with players `['p1','p2']` starts in `playing`; `dispatch(DrawDeckCard p2)` returns a rejection with code `notYourTurn` and leaves `state` unchanged; two draws + `EndTurn` makes `activePlayerId` `'p2'`; a subscriber receives the events of each successful dispatch; `can(EndTurn)` is false before the draws and true after; `validateMap(prototypeMap, …)` has no errors.
- [ ] **Step 2: Run `npm test -- GameSession`** — expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run `npm test && npm run lint && npm run typecheck`** — expected: PASS.
- [ ] **Step 5: Commit** — `feat(client): prototype map pack and GameSession`

---

### Task 12: Rewire the Phaser screens and delete the old rules code

**Files:**
- Modify: `src/resourceDeckScene.ts`, `src/mapScene.ts`, `src/GameObjects/ResourceDeck.ts`, `OpenResourceDeck.ts`, `PlayerResourceDeck.ts`, `DiscardResourceDeck.ts`, `ResourceCard.ts`, `MapContainer.ts`, `MapRoute.ts`, `src/UI/Button.ts`
- Delete: `src/Stores/GameStore.ts`, `src/EventsCenter.ts`, `src/classes/Player.ts`
- Create: `src/client/session.ts` exporting the single `session` instance (`new GameSession({ map: prototypeMap, playerIds: ['p1','p2'], seed: Date.now() })`) used by both scenes.

**Interfaces:** Consumes `session`, `uiState`, `prototypeMap`, `prototypeVisuals`, `canPayRouteColour`, `routeById`.

Behaviour (no new visuals; keep today's positions and sizes):
- Each deck GameObject re-renders from `session.view(session.activePlayerId)` inside a MobX `autorun` (dispose it on the GameObject's `destroy`):
  - `ResourceDeck`: shows `Cards: {deckSize}`; click dispatches `DrawDeckCard`.
  - `OpenResourceDeck`: renders `faceUp` slots (empty slot → nothing drawn); click dispatches `DrawFaceUpCard { slot }`.
  - `PlayerResourceDeck`: one instance; renders the active player's `me.hand` expanded into card images (colour order `CARD_COLOURS`); keeps today's drag behaviour, writing the dragged card's colour to `uiState`.
  - `DiscardResourceDeck`: text `Discarded\nResource\nCards: {discardSize}`.
- `ResourceCard` loses its `id` and game-rule helpers; it is just an image for a colour.
- "Finish turn" button dispatches `EndTurn`; alpha 1 when `session.can(EndTurn)` else 0.4 (reactive).
- When `phase === 'gameOver'`, show a centred text `Game over — {reason}` with each player's total.
- `MapContainer` builds routes from `prototypeMap.routes` + `prototypeVisuals`; `MapRoute` takes a `MapRoute` record and highlights on hover when `uiState.draggedCardColour` is set and `canPayRouteColour(route, colour)`; the debug `console.log`s go.
- Remove the `request-card` / `receive-card` chain, `turnState`, `gameState`, and the `Player` class.

- [ ] **Step 1: Implement the rewiring and deletions.**
- [ ] **Step 2: Verify no old rules code remains** — run `grep -rn "eventsCenter\|turnState\|gameState\|Phaser.Utils.Array.Shuffle\|maxRainbowAmount" src` — expected: no output.
- [ ] **Step 3: Run `npm test && npm run lint && npm run typecheck && npm run build`** — expected: all pass.
- [ ] **Step 4: Verify in the browser** (`npm run dev`, port 8086): draw two cards (one face-up, one from the deck) → deck count drops by the cards dealt, face-up row refills, "Finish turn" becomes active only after the second draw; press it → the other player's hand shows; a face-up rainbow as first draw makes "Finish turn" active immediately; console shows no errors other than the two missing images (`map-us`, `resource-card-back`).
- [ ] **Step 5: Commit** — `refactor: drive the Phaser screens from the rules engine`
