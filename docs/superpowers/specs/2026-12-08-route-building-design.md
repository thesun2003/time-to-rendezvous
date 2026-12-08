# Route building and trains left — design

**Status:** short design (small project). Builds on the rules engine spec (`2026-12-07-rules-engine-design.md`) and the board art spec (`2026-12-07-us-map-and-board-art-design.md`).

## Intent

Claiming a route does not work from the screen today: dragging a card stack over a route highlights it, but dropping does nothing (only the dev `autoplay` claims routes). Trains left are tracked by the engine but shown nowhere. The owner wants route building to work and trains left to be visible, so the game can be played for real.

## Goals

- The active player claims a route by dragging a card stack from their hand onto it, confirms the payment, and the route shows in their player colour.
- Payment follows the owner's rule: **a locomotive stands in for any one card you are short of.**
- Every player's trains left is on screen: **exact for yourself, rough for everyone else** (owner decision, new house rule).
- A "Final round" banner shows once the final round starts.

## Non-goals

- Tickets UI, hot-seat handover screen, end-of-game screen, AI players, zoom/pan. (Later work.)
- Choosing an unusual payment by hand (e.g. spending locomotives while holding enough of the colour). Not offered.
- Undo after a claim.

## Anti-goals

- A highlight that says yes when the engine would say no, or the other way round.
- Rules logic in Phaser code.
- Exact opponent train counts reaching a client (the online game will send `viewFor` output, so the rough count must be made there, not hidden on screen).

## Approaches considered

- **A. Pick the payment from the engine's legal moves (chosen by the owner).** `legalCommands` already lists every accepted `ClaimRoute` with every payment split. The screen filters them for the route and dropped colour and picks one. Rules stay in one place; highlight and engine cannot disagree.
- B. A new "cheapest payment" function in the engine — explicit, but repeats checks that `decide` already makes.
- C. Work the payment out on screen from the hand — rules in Phaser code; ruled out by the project rules.

## How it works

### Paying (Phaser-free, in `src/board/`, unit-tested)

`choosePayment(legal: Command[], routeId, dropped: CardColour)` returns the `ClaimRoute` command to send, or `null`:

- Consider only legal `ClaimRoute` commands for `routeId`.
- **Colour stack dropped:** those whose `colour` is the dropped colour; pick the fewest locomotives (`rainbowCount`). On a grey route the dropped colour sets the colour.
- **Locomotive stack dropped:** pick the most locomotives; ties go to the colour the player holds most of, then to card colour order. (A claim paid only with locomotives has `colour: 'rainbow'`.)
- `null` means no highlight; dropping then shows a short message (e.g. "You can't claim this route with red").

The highlight uses the same function, so it accounts for whose turn it is, a card already drawn this turn, the route (or its twin) being taken, cards in hand and trains left.

### Claiming (screen)

1. Drag a stack over a route: it highlights only if `choosePayment` returns a command.
2. Drop: a small confirmation box near the drop point: "Claim Denver–Omaha: 3 red + 1 locomotive?" with **Claim** and **Cancel**. While it is open, the rest of the board ignores input.
3. **Claim** sends the command through `act()`. Cards go to the discard pile, trains go down, the route takes the player colour, score updates (all engine). The turn's action is complete, so **Finish turn** becomes enabled (owner decision from the rules spec: turns end with an explicit `EndTurn`). **Cancel** changes nothing.
4. If the engine still rejects (should not happen), the existing red message shows.

### Trains left (engine, test-first)

New house rule, added to the rules spec's owner decisions and to CLAUDE.md: *other players' train counts are visible only roughly.*

- New setting `roughTrainsStep` (default 10).
- `PublicPlayer` changes: `trains: number | null` — exact for the viewer's own entry, `null` for others and for spectators; new `trainsRough: string` for every player: `"N+"` where N is the count rounded down to a multiple of the step when the count is at least one step (40+, 30+, 20+, 10+), `"1+"` for 1 to step−1, `"0"` for none.
- Rules spec "Public" list: "trains left" becomes "rough trains left (exact for yourself)".
- Events: no event carries a train count (checked: `RouteClaimed` has the route and payment only; trains follow from the public route length), so `redactEvent` needs no change.

Note for the record: a player can still work out exact counts by adding up the lengths of someone's claimed routes. This is fine; the house rule is about what is shown, not about hiding the routes.

### Player list (screen)

In the empty right-hand part of the bottom strip, beside the hand: one row per player in seat order, each with a dot in the player colour, the player id, and trains (exact for the active player, rough for others). The active player's row is highlighted. Colours from `theme.ts`, positions in `src/UI/layout.ts`.

Hot-seat note: "yourself" is the active player, the same viewer the hand already uses (`session.view(session.activePlayerId)`).

### Final round banner

When `finalTurnsLeft` is not null and the game is not over: a "Final round" banner at the top of the map area, under the message line. Public in the official rules too.

## Left to the builder

- Exact look and position of the confirmation box and banner (follow the board art spec's flat style and theme tokens).
- Whether the confirmation box is a separate small class in `src/UI/`.
- How the dropped stack's target route is found (the pointer's track hit area, which already drives the highlight).
- Checking with the browser: claim in light and dark, cancel, a grey route, a locomotive-only claim, a refused drop, rough counts change band as trains go down, final round banner via `autoplay`.
