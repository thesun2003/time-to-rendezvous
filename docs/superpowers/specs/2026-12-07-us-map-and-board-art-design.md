# US Test Map and Flat Board Art — Design

Date: 2026-12-07
Status: approved 2026-12-07

## Intent

The rules engine is finished, but the screen still shows a two-route prototype drawn over a map picture (`full-map-us.jpeg`) that is not in the repo. Nothing larger can be built or tested on screen: choosing tickets, claiming routes, scores and the end screen all need a full-size board.

This work delivers two things:

1. **A drawing system for maps, cards and routes**, in a clean, flat, modern style with light and dark modes. This is the part that lasts: the real game will offer a list of maps (Brisbane, Sydney, possibly a US map), and each new map must need only data, never new drawing code.
2. **A full-size US test map** built on that system. Its purpose is testing and debugging the rest of the game at realistic scale. It is not the final product map.

## Goals

1. A US map pack (`src/maps/us/`) with our own route network: about 35 real US cities, about 100 routes, 30 tickets, standard rule numbers, balanced for 2–5 players.
2. A map pack format for visuals: board size, land outline, city positions, optional route bend points. Double routes are laid out automatically.
3. Phaser draws the whole board from that data in two separate layers (board layer and play layer, see below).
4. Train cards and route slots redesigned in the same flat style, with one colour-blind symbol per colour, used on both.
5. Light and dark modes. Default follows the device setting; an in-game toggle cycles Auto / Light / Dark.
6. Desktop and landscape tablets now. Nothing in the design blocks phones (zoom and pan) later.
7. The screen plays on the US map: drawing cards and finishing turns work as today, and claimed routes show in the claiming player's colour.

## Non-goals (this work)

- Screens for choosing tickets, claiming routes (picking which cards to pay with), scores, or the start screen. These are the next steps.
- Zoom and pan; phones.
- A designer-made or picture-based map (approach B below).
- Any engine change. The engine's `MapPack` type already holds everything the rules need.
- Brisbane, Sydney or any other map.

## Anti-goals (failure even if it "works")

- **Copying the original Ticket to Ride US board.** The network (which cities, which connections, lengths, colours) and the ticket list are our own design, made from US geography, not a copy or near-copy of the original's route list or tickets. The original board's art is not used or traced.
- Drawing code that names a specific map, city or route. A second map must need only a new folder under `src/maps/`.
- Board layer and play layer mixed together (for example labels drawn in the same code as cars, or route clicks depending on board pixels). That would block a later switch to picture-based boards.
- Hard-coded colours scattered through Phaser objects. All colours come from the theme module.
- A meaning tied only to colour: every route and card colour is also told apart by its symbol.
- Anything fetched from the network at runtime (geography data, fonts).

## Constraints

- Stack as today: Phaser 4, TypeScript 6.0, Vite 8, Vitest, MobX on the client side only. npm.
- Engine rules from CLAUDE.md stand: the engine never reads visuals; map visuals sit beside the map pack.
- Game canvas stays 1920×1080 with `Scale.FIT`.
- `npm test`, `npm run typecheck`, `npm run lint` pass; `src/engine/randomPlay.test.ts` keeps passing.
- Geography data must be public domain (Natural Earth or US Census cartographic boundary files). It is processed once by a script and the simplified result is committed in the pack.

## Approaches considered

**A. Draw everything in Phaser from map data — chosen.** Phaser draws land, cities, labels and car slots from the pack's data; cards are drawn into textures at start-up for each mode; switching mode redraws. One drawing system, a new map is only data, sharp at any size, zoom later is a camera change. The look is limited to what code can draw, which suits flat and modern; a pack may later add an optional background picture under the board layer.

**B. Pre-made picture files for the board, live drawing only for routes.** Tools make an SVG per map per mode for land, borders and labels; Phaser draws only route slots and claims. Lets a designer edit maps in Figma or Inkscape and gives nicer text layout, but means two drawing systems, a build step per map per mode, and blurry boards when zoomed unless re-made. Rejected for now; its benefit only matters once a designer is involved.

**Owner's decision:** A. The owner asked how hard a later switch to B would be. Answer recorded as a requirement: keep the board layer and the play layer separate, so B only replaces the board layer's drawing code (or a board can export its own board layer as SVG as a designer's starting file). Switching can then happen map by map.

## Decided by the owner

- Style: clean, flat, modern (not an illustrated vintage map).
- Platforms: desktop and landscape tablets now; phones later.
- Cards and routes both redesigned, with colour-blind symbols.
- Light and dark modes, auto by default, with a toggle.
- US map is for testing and debugging; the real game will have a list of maps. City choice left to me.
- Approach A, with the two-layer split.

## Design

### 1. Map visuals format

A map pack folder holds `index.ts` (the engine `MapPack`, unchanged type) and `visuals.ts` (screen data only). The visuals type lives on the client side (proposed `src/board/types.ts`, see Code layout):

```ts
type XY = [number, number];

interface MapVisuals {
  /** Fixed board size in board units; everything below is in these units. */
  board: { width: number; height: number };
  /** The playable land (outer rings), drawn filled. */
  land: XY[][];
  /** Neighbouring land shown for context only (e.g. Canada, Mexico), drawn dimmed under `land`. */
  nearbyLand?: XY[][];
  /** Lakes and inland seas (e.g. the Great Lakes), drawn in sea colour on top of all land. */
  water?: XY[][];
  /** Optional thin lines on land (e.g. state borders). */
  borders?: XY[][];
  cities: Record<string, { at: XY; label?: { dx: number; dy: number; align?: 'left' | 'right' | 'center' } }>;
  /** Only routes that must curve are listed; others are straight lines between cities. */
  routes?: Record<string, { bend: XY[] }>;
}
```

Rules:

- Every city and route id in the pack's `MapPack` must have what it needs here (every city a position); visuals naming unknown ids is an error. A test checks this for every pack.
- The engine never imports `visuals.ts`.

### 2. Board geometry (pure TypeScript, unit-tested without Phaser)

- Board units for the US map: **2400 × 1500**. (The Albers projection of the lower 48 has roughly this shape.)
- A route's path runs from its first city to its second, through its bend points if any, as a smooth curve (Catmull-Rom through the points; straight line when there are none).
- **Cars have a fixed size on every map of this board scale:** car length 56, width 18, minimum gap 6 (board units). Cars are spread evenly along the path between a clearance of 22 from each city's centre. If the path is longer than needed, the gap grows; a test fails if the gap would exceed 30 (move the city or add a bend), or if the path is too short to fit.
- Each car is placed at its point on the path, turned to the path's direction.
- **Double routes:** the two tracks are offset to either side of the shared path by `width/2 + 3`. Which track is on which side is fixed by sorting their ids, so the drawing never jumps.
- **Hit areas:** each track gets a polygon around its path at least 1.6× car width; for a double route the two areas meet down the middle and never overlap. These come from geometry only, not from board pixels.
- Layout tests for every pack (these are what catch a messy layout early):
  - every city position lies inside the board;
  - no two route paths cross except where they meet at a shared city;
  - no car overlaps any city circle (radius 14) other than the route's own ends' clearance;
  - car gaps are within limits (above).

### 3. Two layers

- **Board layer** (`BoardLayer`): sea background, nearby land, land, water, borders, city dots, city labels. Depends only on `MapVisuals` and the theme. Redrawn on theme change.
- **Play layer** (`PlayLayer`): one object per track with its cars, symbols and hit area. Depends on the map pack, `MapVisuals`, the theme and game state (claims, highlights). Redrawn on theme or state change.
- Both live in one map container under the map camera. The play layer never reads anything the board layer drew.
- The map camera fits the board into the map viewport (below). Zoom and pan later only change this camera.

### 4. Screen layout (1920×1080)

- Map viewport: left part of the screen, about **x 0–1520, y 0–840**. The board is scaled to fit and centred in it.
- Right column (x 1520–1920): deck, face-up row, discard, Finish turn, theme toggle.
- Bottom strip (y 840–1080): the active player's hand.
- Existing HUD objects (`ResourceDeck`, `OpenResourceDeck`, `DiscardResourceDeck`, `PlayerResourceDeck`, `Button`) are moved and restyled to fit; the moves they send to the engine do not change.
- No hover-only actions; everything works by click or tap. *My call:* the existing drag-a-card-over-a-route highlight stays as it is (it is a hint, not an action). A tap-friendly way to see payable routes comes with the claim screen.
- *My call:* the hand is shown as one stack per colour with a count (only colours the player holds), so 30 cards still fit the bottom strip. Dragging a stack drags one card of that colour; the route highlight works as before. The face-up row uses smaller landscape cards so five fit the right column.

### 5. Colours and themes (`src/board/theme.ts`, single source of every colour)

**Constant in both modes**, so players learn them once:

| Colour | Fill | Symbol |
|---|---|---|
| red | `#E5484D` | circle |
| orange | `#F2883A` | triangle |
| yellow | `#F5C842` | star |
| green | `#3FA66B` | diamond |
| blue | `#3E7BDB` | wave |
| pink | `#E46BB0` | heart |
| white | `#F4F4F0` | square |
| black | `#2B2B30` | hexagon |
| grey (routes only) | `#A3A7AE` | none |
| locomotive (rainbow card) | five-colour gradient | ring with engine |

Symbols are drawn in dark ink on light fills (white, yellow, grey) and light ink on the rest.

**Player colours** (seat order, client-side only; the engine has no colours): violet `#7C5CFF`, teal `#14B8A6`, coral `#FF7A59`, slate `#475569`, lime `#A3E635`. A claimed track fills with the player colour, loses its symbols, and shows a light stripe along each car.

**Mode-dependent tokens:** scene background, sea, nearby land, land, land outline, water, borders, city dot fill and ring, label text and label halo, UI text, UI muted text, card outline, track outline. Starting values from the approved mockup:

| Token | Light | Dark |
|---|---|---|
| sea | `#DCEBF5` | `#0E1A3A` |
| land | `#FAF6EE` | `#18294F` |
| land outline | `#E3DBC9` | `#2B3F6E` |
| labels / city ring | `#2A2A33` | `#E8ECF6` |

White cards and tracks get a thin outline in light mode, black ones in dark mode.

**Mode choice:** `uiState.themePreference: 'auto' | 'light' | 'dark'`, saved in `localStorage`; `auto` follows `matchMedia('(prefers-color-scheme: dark)')` and reacts to its change. A resolved `uiState.theme` drives redraws through MobX.

**Text:** a system sans-serif stack (no web font download). Labels use a halo in the land colour so they read over routes. Text resolution follows `devicePixelRatio` so tablets stay sharp.

### 6. Cards

- Card faces, the card back and the locomotive are drawn with Phaser Graphics into textures at start-up, one set per mode (`card-<colour>-<mode>`, `card-back-<mode>`), and swapped on mode change.
- Look as in the approved mockup: rounded flat card in the colour's fill, large symbol in the middle, small symbol in the top-left corner.
- The photo card images in `public/assets/*.jpeg` and the missing `resource-card-back.png` are no longer used and are deleted; the `full-map-us.jpeg` load is removed. CLAUDE.md's note about expected missing-image errors is updated.

### 7. The US network

Our own design from geography. *My call (after the builder check):* how different it must be from the original board:

- At least 15 of the cities are not cities on the original board (for example Minneapolis, Detroit, Cincinnati, St. Louis, Memphis, Albuquerque, Boise, Spokane, Charlotte, Jacksonville, Tampa, San Diego, Sacramento, Reno, Tulsa, Austin, Indianapolis, Buffalo, Richmond, Bismarck — pick from geography, not from this list mechanically).
- No Canadian cities.
- Connections come from neighbouring cities on our own city set, not from the original's links. Where a city pair happens to match, its length and colour must differ.
- No ticket uses the same city pair as an original ticket.
- The original's route or ticket list is **not** put in the repo, not even as test data; the builder checks this by hand while designing, and the reviewer checks it at review.
- The routes in the brainstorming mockup were placeholders to show the style; they are not a starting point.

Targets:

- **Cities:** 35–38 real cities across the lower 48 only, spread over the whole country (no region empty), each at least 90 board units from any other. Positions start from real latitude/longitude through the same projection as the land outline, then are nudged by hand where routes would crowd.
- **Routes:** 95–105, joining geographic neighbours. Every city has 2–7 routes. The graph is connected. 18–24 double routes, mostly in the denser east.
- **Lengths:** 1–6 cars, mostly 2–4, about 10 of length 6. Total cars on the board about 280–320 (5 players × 45 trains = 225, so the board fills up but never runs out).
- **Colours:** each of the 8 colours' total cars within ±10% of the others; grey about a quarter of all cars.
- **Tickets:** 30, each a distinct city pair. Points equal the length in cars of the shortest path between the two cities, ±2. Range 4–22; at least 4 coast-to-coast tickets of 18 or more; most between 6 and 13.
- `validateMap` reports no errors or warnings for 2–5 players.

Pack tests (`src/maps/us/us.test.ts`) check every target above that can be counted, plus 50 seeded random full games on this map with the engine (reusing the random-play approach) for 2–5 players.

### 8. Land outline

- Source: Natural Earth (public domain): countries for the contiguous US (`land`) and for Canada and Mexico clipped to the board (`nearbyLand`), lakes for the Great Lakes (`water`). Optional state borders. *My call:* neighbours shown dimmed so the US doesn't float like an island.
- A one-off Node script in `scripts/` projects (Albers equal-area conic for the lower 48), fits to the board with a margin, simplifies to a few hundred points, and writes `src/maps/us/geography.ts`. The raw download is not committed; the script says where it came from.

### 9. Playing on the US map for now

- `client/session.ts` switches from the prototype pack to the US pack.
- Ticket choice has no screen yet, so the session temporarily overrides `initialTicketsDealt: 0` (marked as temporary, removed when the ticket screen arrives).
- Route claiming has no screen yet. To see claims drawn, a **development-only autoplay helper** (`import.meta.env.DEV`) plays N random legal moves through `legalCommands` and `session.dispatch`. It is exposed for debugging (for example on `window`) and never in a production build.
- The prototype pack and its visuals are deleted once nothing uses them; `CurvePolygon` is replaced by the new geometry module.

### 10. Code layout (proposed)

- `src/board/` — client-side, Phaser-free: `types.ts` (MapVisuals), `geometry.ts` (paths, car placement, offsets, hit polygons, layout checks), `theme.ts` (all colours, symbols, mode tokens). Unit-tested with Vitest.
- `src/GameObjects/` — Phaser: `BoardLayer`, `PlayLayer`, `MapTrack` (replaces `MapRoute`), `MapContainer` (map camera, both layers), card texture factory, restyled HUD objects, theme toggle button.
- `src/maps/us/` — `index.ts`, `visuals.ts`, `geography.ts`, `us.test.ts`.
- `scripts/` — the geography script.
- A shared check, run in tests for every pack under `src/maps/`, that visuals cover the pack and pass the layout tests.

## Left to the builder

- Exact city list, connections, lengths, colours and tickets, within the targets in section 7.
- Exact label offsets, bend points and hand nudges.
- Exact mode-dependent token values beyond the starting table, as long as text contrast stays readable (aim for WCAG AA on labels).
- How the theme toggle looks, and exact HUD positions within the layout in section 4.
- Whether to show state borders.
- How the dev autoplay helper is triggered.
- Symbol drawing details, as long as each is recognisable at car size on a tablet.

## Verification

- `npm test`, `npm run typecheck`, `npm run lint` pass.
- Browser check at 1920×1080 and at an iPad landscape size: whole US board visible and readable, in light and dark, mode toggle and auto both work; cards show the new faces; drawing cards and Finish turn still work; after dev autoplay, claimed routes show in player colours; the console shows no missing-asset errors.
