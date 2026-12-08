# Route Building and Trains Left Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The active player claims routes by dragging a hand stack onto a route and confirming; every player's trains left is shown (exact for yourself, rough for others); a "Final round" banner appears.

**Architecture:** Payment is picked from the engine's own legal claims for one route (approach A), by a Phaser-free function in `src/board/claim.ts`. Rough train counts are made in `viewFor`. The screen keeps drag state, the hovered route and the pending claim in `uiState`; a confirmation box in the HUD scene sends the claim through `act()`.

**Tech Stack:** TypeScript 6.0, Phaser 4, MobX (client only), Vitest.

**Spec:** `docs/superpowers/specs/2026-12-08-route-building-design.md` (rules authority: `docs/superpowers/specs/2026-12-07-rules-engine-design.md`).

## Global Constraints

- `src/engine/` stays pure: no Phaser, MobX, DOM, `Math.random`, `Date`.
- Every rule number is a `GameSettings` field with a default; new: `roughTrainsStep: 10`.
- Anything shown to a player comes from `viewFor` / `redactEvent`, never raw state (legality checks through `decide` on the session state are allowed, as `session.can` already does).
- Every colour from `src/board/theme.ts`; no colour literals in Phaser code (`src/board/noColourLiterals.test.ts` enforces).
- Screen positions in `src/UI/layout.ts`. Drawing code never names a map, city or route.
- New rules get a failing test first. `npm test`, `npm run typecheck`, `npm run lint` pass before each commit. No AI attribution lines in commits.

## Review Focus

1. A card already drawn this turn, or not the viewer's turn → no highlight, refused message on drop, no box. (Test in Task 3 on `choosePayment` with empty options; Task 4 session test.)
2. A double route in a 2–3 player game after its twin is taken → the free twin does not highlight. (Test in Task 2.)
3. Cancel, then drag again → hand, route and turn unchanged; a second drop works. (Test in Task 4 on `uiState`.)
4. Finish turn after a claim → the player list's exact count and highlight move to the next player. (Test in Task 1: viewer's own entry exact, others rough; browser check in Task 6.)
5. Theme switched while the box is open → box recolours, stays usable. (Browser check in Task 5.)

## Rulings made while planning

- `legalClaims(state, playerId, routeId)` is added to `src/engine/legal.ts` so hovering checks one route (about 60 `decide` calls) rather than the whole board (about 5,000). Same candidates and the same `decide` filter as `legalCommands`, so approach A holds.
- `choosePayment` also takes the player's hand (spec signature lacked it) for the locomotive-stack tie-break.
- Refused-drop text: ``You can't claim ${A}–${B} with ${colour}`` (`locomotives` for the rainbow stack).

---

### Task 1: Rough train counts in the player view

**Files:**
- Modify: `src/engine/types.ts` (GameSettings), `src/engine/settings.ts` (default), `src/engine/map.ts` (validation), `src/engine/view.ts`
- Modify docs: `docs/superpowers/specs/2026-12-07-rules-engine-design.md` (owner decisions list + "Public" line 206), `CLAUDE.md` (owner decisions sentence)
- Test: `src/engine/view.test.ts`, `src/engine/map.test.ts`

**Interfaces:**
- Produces: `GameSettings.roughTrainsStep: number`; `roughTrains(trains: number, step: number): string` exported from `src/engine/view.ts` and `src/engine/index.ts`; `PublicPlayer.trains: number | null`, `PublicPlayer.trainsRough: string`.

- [ ] **Step 1: Write the failing tests** in `view.test.ts`:

```ts
test('rough train counts round down to the step', () => {
    expect([45, 40, 39, 30, 20, 10, 9, 1, 0].map((n) => roughTrains(n, 10)))
        .toEqual(['40+', '40+', '30+', '30+', '20+', '10+', '1+', '1+', '0']);
    expect(roughTrains(7, 5)).toBe('5+');
});

test('a player sees their own trains exactly and everyone else roughly', () => {
    const s = playing();
    const withTrains = { ...s, players: s.players.map((p, i) => ({ ...p, trains: i === 0 ? 37 : 23 })) };
    const v = viewFor(withTrains, 'p1');
    expect(v.players[0]).toMatchObject({ trains: 37, trainsRough: '30+' });
    expect(v.players[1]).toMatchObject({ trains: null, trainsRough: '20+' });
    expect(JSON.stringify(viewFor(withTrains, 'p2').players[0])).not.toContain('37');
    expect(viewFor(withTrains, 'spectator').players.every((p) => p.trains === null)).toBe(true);
});
```

Update the existing expectation on line 15 to `{ id: 'p2', handSize: 4, ticketCount: 0, pendingTicketCount: 3, trains: null, trainsRough: '40+', score: 0 }`.

In `map.test.ts`: a map with `settings: { roughTrainsStep: 0 }` gives the error `settings: roughTrainsStep must be at least 1`.

- [ ] **Step 2: Run** `npx vitest run src/engine/view.test.ts src/engine/map.test.ts` — Expected: FAIL (`roughTrains` not exported; error missing).
- [ ] **Step 3: Implement.** Add `roughTrainsStep` (doc comment: "Other players see trains left rounded down to a multiple of this (owner decision).") with default `10`; `validateMap` pushes the error above when `settings.roughTrainsStep < 1`; `roughTrains` returns `"0"` for 0, `"1+"` below one step, else `` `${Math.floor(n / step) * step}+` ``; `viewFor` sets `trains` only on the viewer's own entry. Docs: add "other players' train counts are shown only roughly (`roughTrainsStep`)" to the owner decisions in the rules spec and CLAUDE.md; change the spec's Public line "trains left" to "rough trains left (exact for yourself)".
- [ ] **Step 4: Run** `npm test && npm run typecheck && npm run lint` — Expected: all pass (`randomPlay.test.ts` reads raw state, unaffected).
- [ ] **Step 5: Commit** `git commit -m "Other players' trains are shown only roughly in the player view"`

### Task 2: Legal claims for one route

**Files:**
- Modify: `src/engine/legal.ts`, `src/engine/types.ts`, `src/engine/index.ts`
- Test: `src/engine/legal.test.ts`

**Interfaces:**
- Produces: `type ClaimRouteCommand = Extract<Command, { type: 'ClaimRoute' }>` (exported from types/index; `routes.ts` switches to it); `legalClaims(state: GameState, playerId: PlayerId, routeId: string): ClaimRouteCommand[]`.

- [ ] **Step 1: Write the failing tests:**

```ts
test('legal claims for one route match the full legal list for that route', () => {
    const s = withHand(playing(), 'p1', { red: 2, rainbow: 2, blue: 1 });
    for (const route of s.map.routes) {
        const all = legalCommands(s, 'p1').filter((c) => c.type === 'ClaimRoute' && c.routeId === route.id);
        expect(legalClaims(s, 'p1', route.id)).toEqual(all);
    }
});

test('in a two-player game the twin of a taken double route has no legal claims', () => {
    let s = withHand(playing(), 'p1', { red: 2 });
    s = play(play(s, claim('p1', 'ab1', { colour: 'red', colourCount: 2, rainbowCount: 0 })), endTurn('p1'));
    s = withHand(s, 'p2', { blue: 2 });
    expect(legalClaims(s, 'p2', 'ab2')).toEqual([]);
});

test('no legal claims for an unknown route or after drawing a card', () => {
    const s = withHand(playing(), 'p1', { red: 2 });
    expect(legalClaims(s, 'p1', 'nope')).toEqual([]);
    expect(legalClaims(play(s, drawDeck('p1')), 'p1', 'ab1')).toEqual([]);
});
```

- [ ] **Step 2: Run** `npx vitest run src/engine/legal.test.ts` — Expected: FAIL (`legalClaims` not exported).
- [ ] **Step 3: Implement** by moving the per-route loop of `candidates` into `claimCandidates(playerId, route)` and reusing it in both functions; `legalClaims` returns `[]` when the game is over or the route is unknown.
- [ ] **Step 4: Run** `npm test && npm run typecheck && npm run lint` — Expected: pass.
- [ ] **Step 5: Commit** `git commit -m "Add legalClaims for a single route"`

### Task 3: Payment choice and claim wording (Phaser-free)

**Files:**
- Create: `src/board/claim.ts`
- Test: `src/board/claim.test.ts`

**Interfaces:**
- Consumes: `ClaimRouteCommand` (Task 2), `PublicPlayer` (Task 1).
- Produces:
  - `choosePayment(options: ClaimRouteCommand[], dropped: CardColour, hand: Hand): ClaimRouteCommand | null`
  - `describeClaim(claim: ClaimRouteCommand, pack: MapPack): string`
  - `refusalText(routeId: string, dropped: CardColour, pack: MapPack): string`
  - `trainsLabel(player: PublicPlayer): string`

- [ ] **Step 1: Write the failing tests** (build options by hand as `ClaimRouteCommand` literals; a helper `opt(colour, colourCount, rainbowCount, routeId = 'r')`):

```ts
test('a colour stack pays with that colour first, locomotives only for the shortfall', () => {
    const options = [opt('red', 4, 0), opt('red', 3, 1), opt('red', 2, 2)];
    expect(choosePayment(options, 'red', hand({ red: 5, rainbow: 2 }))).toEqual(opt('red', 4, 0));
    expect(choosePayment([opt('red', 3, 1), opt('red', 2, 2)], 'red', hand({ red: 3, rainbow: 2 }))).toEqual(opt('red', 3, 1));
});

test('on a grey route the dropped colour sets the colour', () => {
    const options = [opt('blue', 3, 0), opt('green', 3, 0), opt('green', 2, 1)];
    expect(choosePayment(options, 'green', hand({ green: 3, blue: 3 }))).toEqual(opt('green', 3, 0));
});

test('the locomotive stack pays with as many locomotives as possible, then the colour held most', () => {
    const options = [opt('blue', 1, 2), opt('green', 1, 2), opt('green', 2, 1), opt('blue', 2, 1)];
    expect(choosePayment(options, 'rainbow', hand({ blue: 1, green: 4, rainbow: 2 }))).toEqual(opt('green', 1, 2));
    expect(choosePayment([opt('rainbow', 0, 3), opt('red', 1, 2)], 'rainbow', hand({ red: 1, rainbow: 3 }))).toEqual(opt('rainbow', 0, 3));
});

test('no payment when nothing fits the dropped colour', () => {
    expect(choosePayment([], 'red', hand({ red: 9 }))).toBeNull();
    expect(choosePayment([opt('blue', 2, 0)], 'red', hand({ red: 2, blue: 2 }))).toBeNull();
});

test('claims and refusals read in plain words with city names', () => {
    // tinyMap: ab1 joins A and B
    expect(describeClaim(opt('red', 3, 1, 'ab1'), tinyMap)).toBe('Claim A–B: 3 red + 1 locomotive?');
    expect(describeClaim(opt('red', 2, 0, 'ab1'), tinyMap)).toBe('Claim A–B: 2 red?');
    expect(describeClaim(opt('rainbow', 0, 2, 'ab1'), tinyMap)).toBe('Claim A–B: 2 locomotives?');
    expect(refusalText('ab1', 'blue', tinyMap)).toBe("You can't claim A–B with blue");
    expect(refusalText('ab1', 'rainbow', tinyMap)).toBe("You can't claim A–B with locomotives");
});

test('trains read exact for yourself and rough for others', () => {
    expect(trainsLabel(player({ trains: 37, trainsRough: '30+' }))).toBe('37 trains');
    expect(trainsLabel(player({ trains: 1, trainsRough: '1+' }))).toBe('1 train');
    expect(trainsLabel(player({ trains: null, trainsRough: '20+' }))).toBe('20+ trains');
});
```

- [ ] **Step 2: Run** `npx vitest run src/board/claim.test.ts` — Expected: FAIL (module missing).
- [ ] **Step 3: Implement** in `src/board/claim.ts`. Colour drop: options with `colour === dropped`, minimum `rainbowCount`. Rainbow drop: maximum `rainbowCount`; ties by `hand[colour]` descending, then `CARD_COLOURS` order. City names from `pack.cities`.
- [ ] **Step 4: Run** `npm test && npm run typecheck && npm run lint` — Expected: pass.
- [ ] **Step 5: Commit** `git commit -m "Pick a route payment from legal claims; claim and trains wording"`

### Task 4: Claim state on the client side

**Files:**
- Modify: `src/client/GameSession.ts`, `src/client/session.ts`, `src/client/uiState.ts`
- Test: `src/client/GameSession.test.ts`, `src/client/uiState.test.ts`

**Interfaces:**
- Consumes: `legalClaims` (Task 2), `choosePayment` (Task 3).
- Produces:
  - `GameSession.claimOptions(routeId: string): ClaimRouteCommand[]` — `legalClaims` for the active player.
  - `claimFor(routeId: string, dropped: CardColour): ClaimRouteCommand | null` in `session.ts` (uses `session.view(activePlayerId).me.hand`).
  - `uiState.hoveredRouteId: string | null`, `setHoveredRoute(id: string | null)`.
  - `uiState.pendingClaim: { claim: ClaimRouteCommand; at: { x: number; y: number } } | null`, `openClaim(claim, at)`, `closeClaim()`.

- [ ] **Step 1: Write the failing tests:**

```ts
// GameSession.test.ts (US map session from newSession())
test('claim options come only for the active player, and none after a card is drawn', () => {
    const session = newSession();
    const route = session.state.map.routes.find((r) => session.claimOptions(r.id).length > 0);
    expect(route).toBeDefined(); // opening hand of 4 can pay for some short route
    expect(session.claimOptions(route!.id).every((c) => c.playerId === 'p1')).toBe(true);
    session.dispatch({ type: 'DrawDeckCard', playerId: 'p1' });
    expect(session.claimOptions(route!.id)).toEqual([]);
});

// uiState.test.ts
test('opening then cancelling a claim leaves nothing pending, and a new claim can open', () => {
    const claim = { type: 'ClaimRoute', playerId: 'p1', routeId: 'r', colour: 'red', colourCount: 2, rainbowCount: 0 } as const;
    uiState.openClaim(claim, { x: 10, y: 20 });
    expect(uiState.pendingClaim).toEqual({ claim, at: { x: 10, y: 20 } });
    uiState.closeClaim();
    expect(uiState.pendingClaim).toBeNull();
    uiState.openClaim(claim, { x: 1, y: 2 });
    expect(uiState.pendingClaim?.at).toEqual({ x: 1, y: 2 });
    uiState.closeClaim();
});
```

If no US route is payable from seed 1's opening hand, pick a seed that has one and note it in the test.

- [ ] **Step 2: Run** `npx vitest run src/client` — Expected: FAIL (methods missing).
- [ ] **Step 3: Implement** as in Interfaces; `claimOptions` and `claimFor` read the state observably so MobX views re-run.
- [ ] **Step 4: Run** `npm test && npm run typecheck && npm run lint` — Expected: pass.
- [ ] **Step 5: Commit** `git commit -m "Client claim state: options per route, hovered route, pending claim"`

### Task 5: Drag, drop and confirm on screen

**Files:**
- Create: `src/UI/ClaimConfirm.ts`
- Modify: `src/GameObjects/MapTrack.ts`, `src/GameObjects/PlayerResourceDeck.ts`, `src/resourceDeckScene.ts`, `src/board/theme.ts` (only if a token is missing)

**Interfaces:**
- Consumes: `claimFor`, `uiState.hoveredRouteId / pendingClaim / openClaim / closeClaim` (Task 4); `describeClaim`, `refusalText` (Task 3); `act`, `currentMap` (`session.ts`); `Button`, `hudText`.
- Produces: `ClaimConfirm` (Phaser container, added once in `ResourceDeckScene.create`, shows itself from `uiState.pendingClaim`).

- [ ] **Step 1: MapTrack.** On `pointerover` while a card is dragged: `setHoveredRoute(route.id)`; highlight and `copy` cursor only when `claimFor(route.id, colour)` is not null, else `no-drop`. On `pointerout`: clear the hover (only if it is still this route) and the highlight. Ignore pointer events while `uiState.pendingClaim` is set.
- [ ] **Step 2: PlayerResourceDeck.** On `dragend`, after snapping the card back: if `uiState.hoveredRouteId` is set, compute `claimFor`; when a claim comes back call `uiState.openClaim(claim, { x: pointer.x, y: pointer.y })`, otherwise `uiState.showMessage(refusalText(...))`. Then clear the hover. No drag starts while a claim is pending.
- [ ] **Step 3: ClaimConfirm.** A rounded panel (`theme.background` fill, `theme.uiText` 2 px outline, 16 px radius), the `describeClaim` text (`hudText`, 26 px), and buttons **Claim** and **Cancel**. Placed above-right of `at`, clamped inside 1920×1080 with 16 px margin. Under the panel, a full-screen invisible interactive rectangle absorbs HUD clicks; while open, `MapScene`'s input is disabled (`this.scene.get('MapScene').input.enabled = false`) and re-enabled on close. **Claim** → `closeClaim()` then `act(claim)`. **Cancel** or `Esc` → `closeClaim()`. Recolours via autorun on `uiState.theme`; autoruns disposed on destroy.
- [ ] **Step 4: Run** `npm test && npm run typecheck && npm run lint` — Expected: pass (colour guard included).
- [ ] **Step 5: Browser check** (`http://localhost:8086/`, 1920×1080, `window.__ttr` for setup): drop a payable stack → box with correct wording → Claim → route in player colour, hand and train count drop, Finish turn enabled; Cancel → nothing changes, a second drag works; drop on an unpayable route → red refusal, no box; draw a card first → no highlight; grey route; locomotive-only claim; switch theme with the box open; console clean.
- [ ] **Step 6: Commit** `git commit -m "Claim routes by dropping a hand stack and confirming"`

### Task 6: Player list and final round banner

**Files:**
- Create: `src/GameObjects/PlayerList.ts`
- Modify: `src/UI/layout.ts`, `src/resourceDeckScene.ts`

**Interfaces:**
- Consumes: `trainsLabel` (Task 3), `PublicPlayer.trains/trainsRough` (Task 1), `playerColour`, `hudText`.
- Produces: `LAYOUT.players: { x: 1340, y: 890, rowHeight: 36 }`; `PlayerList` container.

- [ ] **Step 1: PlayerList.** One row per player of `session.view(session.activePlayerId).players`, in seat order: 10 px dot in `playerColour(seat)`, the player id, `trainsLabel(player)` right-aligned at x + 340; the active row has a `theme.uiMuted` 0.25-alpha rounded background. Rebuilt in one autorun on the view and theme; disposed on destroy. Five rows fit (890 + 5 × 36 = 1070).
- [ ] **Step 2: Final round banner.** `hudText` 30 px, bold, "Final round", centred at `(LAYOUT.map.width / 2, 64)` with a `theme.background` 0.85-alpha pill behind it; visible when `view.finalTurnsLeft !== null && view.result === null`.
- [ ] **Step 3: Run** `npm test && npm run typecheck && npm run lint` — Expected: pass.
- [ ] **Step 4: Browser check:** four rows, the active player's count exact and others in bands; after Finish turn the highlight and exact count move; `__ttr.autoplay(n)` until the final round → banner shows, and hides at game over; nine-colour hand still clears the list (hand ends ≈ x 1280); light and dark.
- [ ] **Step 5: Commit** `git commit -m "Player list with trains left and a final round banner"`
