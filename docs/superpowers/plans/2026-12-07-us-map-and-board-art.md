# US Test Map and Flat Board Art Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Draw any map pack, the train cards and route slots in a flat style with light/dark modes, and ship a full-size US test map on that system.

**Architecture:** Phaser-free modules in `src/board/` hold the colours (`theme.ts`), the map visuals type and route geometry (`types.ts`, `geometry.ts`, `layout.ts`); they are unit-tested. Phaser objects draw a board layer (land, cities, labels) and a separate play layer (tracks, cars, hit areas) from a map pack plus its `visuals.ts`. The US pack lives in `src/maps/us/` with geography generated once by a Node script.

**Tech Stack:** Phaser 4, TypeScript 6.0, Vite 8, Vitest, MobX (client only), Node 26 for the one-off script (runs `.ts` directly).

**Spec:** `docs/superpowers/specs/2026-12-07-us-map-and-board-art-design.md`

## Global Constraints

- No engine change. `src/engine/` is untouched except the new test helper `src/engine/testing/randomGame.ts` and the refactor of `randomPlay.test.ts` to use it (Task 4).
- The engine never imports anything from `src/maps/*/visuals.ts`, `src/board/` or Phaser.
- Drawing code never names a specific map, city or route.
- Every colour comes from `src/board/theme.ts`; no hex literals in `src/GameObjects/` or scenes.
- Board layer and play layer stay separate; the play layer never reads board-layer output.
- No network fetches at runtime; no web fonts. Text uses `UI_FONT` (system sans stack).
- Game canvas stays 1920×1080, `Scale.FIT`.
- US network is our own design: ≥15 cities not on the original Ticket to Ride US board, no Canadian cities, no city pair with the same length and colour as an original route, no ticket with an original ticket's city pair. The original's lists are never committed, not even as test data. The mockup's routes are not a starting point.
- Downloading the Natural Earth files needs the owner's OK first (Task 3).
- Commits: plain messages, no AI attribution lines. `npm test`, `npm run typecheck`, `npm run lint` pass before each commit.

## Review Focus

1. Stored theme preference is garbage or `localStorage` is unavailable → falls back to `auto`, no crash. (Test in Task 1.)
2. System theme flips while the game runs in `auto` → mode changes and the board/cards redraw. (Unit test on `uiState.mode` in Task 1; browser check in Task 5.)
3. A bend point equal to a city position, or two equal consecutive points → no `NaN` angles or positions. (Test in Task 2.)
4. Double route listed in either order in the pack → each track keeps the same side. (Test in Task 2.)
5. Empty hand, and a hand holding all nine colours → stacks render without overflow. (Test in Task 6 on `handStacks`; browser check.)

## Rulings made while planning (refining the spec)

- **Car spacing:** the spec's "gap ≤ 30" alone makes 1-car routes need an exact path length. Rule here: gaps grow from 6 up to 30, any further slack is split between the two ends, and each end may take at most 40 extra beyond the 22 clearance. Fits: 1 car 100–180, 2 cars 162–266, 3: 224–352, 4: 286–438, 5: 348–524, 6: 410–610 (path lengths in board units).
- **City degree (2–7)** counts distinct neighbouring cities; a double route counts once.
- **Hotseat players on the US map:** four (`p1`–`p4`), so double routes and four player colours are exercised.

---

### Task 1: Theme module and mode preference

**Files:**
- Create: `src/board/theme.ts`, `src/board/theme.test.ts`, `src/client/systemTheme.ts`
- Modify: `src/client/uiState.ts`, `src/client/GameSession.test.ts` (or new `src/client/uiState.test.ts`)
- Modify: `eslint.config.js` only if needed for new folders (it should not be)

**Interfaces:**
- Produces (`src/board/theme.ts`):
  - `type Mode = 'light' | 'dark'`, `type ThemePreference = 'auto' | 'light' | 'dark'`
  - `type TrackColour = BasicColour | 'grey'`
  - `type SymbolKind = 'circle' | 'triangle' | 'star' | 'diamond' | 'wave' | 'heart' | 'square' | 'hex' | 'locomotive'`
  - `COLOUR_STYLE: Record<TrackColour, { fill: number; symbol: SymbolKind | null }>`, values from the spec table (red `0xE5484D` circle, orange `0xF2883A` triangle, yellow `0xF5C842` star, green `0x3FA66B` diamond, blue `0x3E7BDB` wave, pink `0xE46BB0` heart, white `0xF4F4F0` square, black `0x2B2B30` hex, grey `0xA3A7AE` null)
  - `LOCOMOTIVE_GRADIENT: readonly number[]` (5 stops: red, yellow, green, blue, pink fills)
  - `inkFor(fill: number): number`: whichever of `INK_DARK = 0x1E1E24` / `INK_LIGHT = 0xFFFFFF` has higher contrast
  - `PLAYER_COLOURS: readonly number[]` = `[0x7C5CFF, 0x14B8A6, 0xFF7A59, 0x475569, 0xA3E635]`; `playerColour(seat: number): number`
  - `interface ThemeTokens { background; sea; nearbyLand; land; landOutline; water; border; cityFill; cityRing; label; labelHalo; uiText; uiMuted; cardOutline; trackOutline: number; outlined: TrackColour[] }`
  - `THEMES: Record<Mode, ThemeTokens>`; light: sea `0xDCEBF5`, land `0xFAF6EE`, landOutline `0xE3DBC9`, label/cityRing `0x2A2A33`, `outlined: ['white']`; dark: sea `0x0E1A3A`, land `0x18294F`, landOutline `0x2B3F6E`, label/cityRing `0xE8ECF6`, `outlined: ['black']`. Other tokens are the implementer's choice.
  - `resolveMode(pref: ThemePreference, systemDark: boolean): Mode`, `nextPreference(pref): ThemePreference` (auto → light → dark → auto), `parsePreference(raw: string | null): ThemePreference` (anything unknown → `'auto'`)
  - `contrastRatio(a: number, b: number): number` (WCAG relative luminance)
  - `UI_FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'`
- Produces (`uiState`): `themePreference: ThemePreference` (initial from `localStorage['ttr.theme']` via `parsePreference`, guarded when `localStorage` is undefined), `systemDark: boolean`, computed `mode: Mode`, computed `theme: ThemeTokens`, `setThemePreference(p)` (also saves), `setSystemDark(dark)`.
- Produces (`src/client/systemTheme.ts`): `watchSystemTheme(): () => void`; sets `uiState.systemDark` from `matchMedia('(prefers-color-scheme: dark)')` and on its `change` event; returns an unsubscribe.

- [ ] **Step 1: Write failing tests** in `src/board/theme.test.ts`:

```ts
test('each basic colour has its own symbol; grey has none', () => {
  const symbols = BASIC_COLOURS.map((c) => COLOUR_STYLE[c].symbol);
  expect(new Set(symbols).size).toBe(8);
  expect(symbols).not.toContain(null);
  expect(COLOUR_STYLE.grey.symbol).toBeNull();
});
test('symbol ink is readable on every fill', () => {
  for (const c of [...BASIC_COLOURS, 'grey'] as const) expect(contrastRatio(inkFor(COLOUR_STYLE[c].fill), COLOUR_STYLE[c].fill)).toBeGreaterThanOrEqual(3);
});
test('labels meet WCAG AA on land in both modes', () => {
  for (const m of ['light', 'dark'] as const) expect(contrastRatio(THEMES[m].label, THEMES[m].land)).toBeGreaterThanOrEqual(4.5);
});
test('player colours are five, distinct, and none equals a card fill', () => { /* size 5, Set size 5, no overlap with COLOUR_STYLE fills */ });
test('white is outlined in light mode, black in dark mode', () => {
  expect(THEMES.light.outlined).toContain('white');
  expect(THEMES.dark.outlined).toContain('black');
});
test('mode resolution and cycling', () => {
  expect(resolveMode('auto', true)).toBe('dark');
  expect(resolveMode('auto', false)).toBe('light');
  expect(resolveMode('light', true)).toBe('light');
  expect(nextPreference('auto')).toBe('light');
  expect(nextPreference('light')).toBe('dark');
  expect(nextPreference('dark')).toBe('auto');
});
test('unknown stored preference falls back to auto', () => {
  expect(parsePreference(null)).toBe('auto');
  expect(parsePreference('purple')).toBe('auto');
  expect(parsePreference('dark')).toBe('dark');
});
```

And in `src/client/uiState.test.ts`:

```ts
test('auto mode follows the system setting', () => {
  uiState.setThemePreference('auto');
  uiState.setSystemDark(true);
  expect(uiState.mode).toBe('dark');
  uiState.setSystemDark(false);
  expect(uiState.mode).toBe('light');
});
```

- [ ] **Step 2: Run** `npx vitest run src/board src/client/uiState.test.ts`. Expected: FAIL (modules missing).
- [ ] **Step 3: Implement** the interfaces above.
- [ ] **Step 4: Run** the same command. Expected: PASS. Then `npm test && npm run typecheck && npm run lint`.
- [ ] **Step 5: Commit** `Add flat colour theme with light and dark modes`.

### Task 2: Map visuals type, route geometry and layout checks

**Files:**
- Create: `src/board/types.ts`, `src/board/geometry.ts`, `src/board/geometry.test.ts`, `src/board/layout.ts`, `src/board/layout.test.ts`

**Interfaces:**
- Consumes: `MapPack`, `MapRoute` from `@app/engine`.
- Produces (`types.ts`): `type XY = [number, number]`; `interface MapVisuals` exactly as the spec section 1 (with `nearbyLand?`); `interface MapEntry { pack: MapPack; visuals: MapVisuals }`.
- Produces (`geometry.ts`):
  - `CAR = { length: 56, width: 18, minGap: 6, maxGap: 30, clearance: 22, maxExtraClearance: 40, cityRadius: 14, doubleOffset: 12 }`
  - `routePath(visuals: MapVisuals, route: MapRoute): XY[]`: polyline from `cities[0]` to `cities[1]` through `visuals.routes?.[id].bend`; straight = 2 points; with bends, centripetal Catmull-Rom sampled so no segment is longer than 4 units. Consecutive duplicate points are dropped first.
  - `pathLength(path: XY[]): number`, `pointAt(path, distance): { x: number; y: number; angle: number }` (angle in radians, from the segment's direction)
  - `trackOffset(pack: MapPack, route: MapRoute): number`: 0 for single; for a double, `-CAR.doubleOffset` for the id that sorts first, `+CAR.doubleOffset` for the other
  - `offsetPath(path: XY[], offset: number): XY[]` (perpendicular, left-hand positive)
  - `trackPath(entry: MapEntry, route: MapRoute): XY[]`
  - `carsThatFit(length: number): [min: number, max: number]` (from the car-spacing ruling; `[0, 0]`-style empty range allowed as min > max)
  - `placeCars(path: XY[], cars: number): { ok: true; cars: { x: number; y: number; angle: number }[] } | { ok: false; error: string }`; algorithm: `usable = L − 2·clearance`, `slack = usable − cars·length`; gap = `slack/(cars−1)` capped at `maxGap` (error if below `minGap`); leftover slack split to both ends (error if either end's extra exceeds `maxExtraClearance`); car centres along the path. Error text: `path ${Math.round(L)} fits ${min}–${max} cars, has ${cars}`.
  - `trackHitPolygon(entry: MapEntry, route: MapRoute): XY[]`: single track: band of half-width 14.4 around the path; double track: band from the shared centre line to `sign·(doubleOffset + width/2 + 10)` on its own side, so the pair meets down the middle.
- Produces (`layout.ts`): `checkLayout(entry: MapEntry): string[]` (empty = fine). Messages start `city <id>:` or `route <id>:`. Checks: every pack city has a position; visuals name no unknown city/route; positions inside the board; `placeCars` succeeds for every route on its track path; no two route centre paths cross (doubles of each other skipped; for routes sharing a city, crossings within `clearance` of that city ignored); no car centre closer than `cityRadius + length/2` to any city other than its route's ends.

- [ ] **Step 1: Write failing tests** (`geometry.test.ts`), using a small inline `MapEntry` fixture:

```ts
test('a straight 1-car route fits from 100 to 180 units', () => {
  expect(carsThatFit(100)[0]).toBe(1);
  expect(placeCars([[0, 0], [99, 0]], 1).ok).toBe(false);
  expect(placeCars([[0, 0], [140, 0]], 1)).toMatchObject({ ok: true, cars: [{ x: 70, y: 0, angle: 0 }] });
  expect(placeCars([[0, 0], [181, 0]], 1).ok).toBe(false);
});
test('fit ranges match the spacing rule', () => {
  expect(carsThatFit(200)).toEqual([2, 2]);  // too long for 1 (max 180), too short for 3 (min 224)
  expect(carsThatFit(500)).toEqual([5, 6]);
});
test('cars are evenly spaced with gaps between 6 and 30', () => { /* 3 cars on a 300-long path: centres 28+... equal spacing, gap within limits */ });
test('error names the path length and what fits', () => {
  expect(placeCars([[0, 0], [300, 0]], 6)).toEqual({ ok: false, error: 'path 300 fits 3–4 cars, has 6' });
});
test('double tracks keep their side whatever the order in the pack', () => { /* same pack with routes reversed: trackOffset of 'x1' is -12 both times */ });
test('duplicate points and a bend on a city give finite angles', () => { /* bend: [cityA position], every car x/y/angle Number.isFinite */ });
test('double hit areas meet but do not overlap', () => { /* sample points: a point at offset -5 is inside x1's polygon only, +5 inside x2 only */ });
```

`layout.test.ts`:

```ts
test('a clean fixture has no layout problems', () => expect(checkLayout(fixture)).toEqual([]));
test('missing city position is reported', () => expect(checkLayout(withoutCity('b'))).toContain('city b: no position'));
test('crossing routes are reported', () => { /* two routes forming an X: an entry starting with 'route ' and containing 'crosses' */ });
test('a car on top of another city is reported', () => { /* route a–c passing through b */ });
```

- [ ] **Step 2: Run** `npx vitest run src/board`. Expected: FAIL.
- [ ] **Step 3: Implement** the interfaces above.
- [ ] **Step 4: Run** `npx vitest run src/board`. Expected: PASS. Then the three checks.
- [ ] **Step 5: Commit** `Add map visuals type, route geometry and layout checks`.

### Task 3: US geography script and data

**Files:**
- Create: `scripts/build-us-geography.ts`, `src/maps/us/projection.ts`, `src/maps/us/geography.ts` (generated), `src/maps/us/geography.test.ts`
- Modify: `eslint.config.js` (Node globals for `scripts/**/*.ts`)

**Interfaces:**
- Produces (`projection.ts`): `US_BOARD = { width: 2400, height: 1500 }`; `projectUS(lon: number, lat: number): XY`: Albers equal-area conic (standard parallels 29.5° and 45.5°, origin 37.5°N 96°W), scaled and centred so the lower 48 (lon −124.8…−66.9, lat 24.4…49.4, sampled along the box edges) fit the board with a 60-unit margin. Pure maths, no data.
- Produces (`geography.ts`, generated, header comment names source and script): `usGeography: { land: XY[][]; nearbyLand: XY[][]; water: XY[][]; borders: XY[][] }`.

- [ ] **Step 1: Ask the owner** before downloading, naming the files: `ne_50m_admin_0_countries.geojson`, `ne_50m_lakes.geojson`, `ne_50m_admin_1_states_provinces_lines.geojson` from `github.com/nvkelso/natural-earth-vector/tree/master/geojson` (public domain; state the sizes). Download into the session scratchpad, never the repo.
- [ ] **Step 2: Write the failing test** `geography.test.ts`:

```ts
test('every point lies on the board', () => {
  for (const ring of [...usGeography.land, ...usGeography.nearbyLand, ...usGeography.water, ...usGeography.borders])
    for (const [x, y] of ring) { expect(x).toBeGreaterThanOrEqual(0); expect(x).toBeLessThanOrEqual(2400); expect(y).toBeGreaterThanOrEqual(0); expect(y).toBeLessThanOrEqual(1500); }
});
test('the lower 48 is there and simplified', () => {
  const points = usGeography.land.flat().length;
  expect(points).toBeGreaterThan(200);
  expect(points).toBeLessThan(3000);
  expect(usGeography.water.length).toBeGreaterThanOrEqual(5); // the Great Lakes
});
test('Denver projects near the middle of the board', () => {
  const [x, y] = projectUS(-104.99, 39.74);
  expect(x).toBeGreaterThan(800); expect(x).toBeLessThan(1300);
  expect(y).toBeGreaterThan(500); expect(y).toBeLessThan(900);
});
```

- [ ] **Step 3: Run** `npx vitest run src/maps/us`. Expected: FAIL.
- [ ] **Step 4: Implement** `projection.ts`, then the script: `node scripts/build-us-geography.ts <input-dir>`. It projects with `projectUS`; US land = USA polygons whose rings fall on the board (drops Alaska, Hawaii); Canada and Mexico clipped to the board rectangle (Sutherland–Hodgman) as `nearbyLand`; lakes named Superior, Michigan, Huron, Erie, Ontario as `water`; USA state lines as `borders`; Douglas–Peucker at 2 units; drop rings under 50 square units; round to 1 decimal; write `geography.ts`.
- [ ] **Step 5: Run** the script, then `npx vitest run src/maps/us`. Expected: PASS. Check `geography.ts` is under 100 KB. Then the three checks.
- [ ] **Step 6: Commit** `Add US land outline generated from Natural Earth`.

### Task 4: US network, tickets and visuals

**Files:**
- Create: `src/maps/us/index.ts` (`usMap: MapPack`), `src/maps/us/visuals.ts` (`usVisuals: MapVisuals`), `src/maps/us/us.test.ts`, `src/maps/index.ts`, `src/maps/maps.test.ts`, `src/engine/testing/randomGame.ts`
- Modify: `src/engine/randomPlay.test.ts` (use the helper; same seeds, same checks)

**Interfaces:**
- Consumes: `projectUS`, `US_BOARD`, `usGeography` (Task 3); `MapVisuals`, `MapEntry` (Task 2); `checkLayout`, `trackPath` (Task 2); engine `validateMap`, `resolveSettings`.
- Produces: `usMap: MapPack` (`id: 'us'`, `name: 'United States (test)'`, no `settings` override); `usVisuals: MapVisuals` (board `US_BOARD`, geography spread in, each city `at` = `projectUS(lon, lat)` plus hand nudge, labels and bends as needed).
- Produces (`src/maps/index.ts`): `MAPS: MapEntry[]` = `[{ pack: usMap, visuals: usVisuals }]`.
- Produces (`src/engine/testing/randomGame.ts`): `playRandomGame(config: GameConfig, pickSeed: number, options?: { maxCommands?: number; onStep?: (state: GameState, allEvents: GameEvent[], batch: GameEvent[]) => void }): GameState` (the loop now inside `randomPlay.test.ts`; throws if a legal command is rejected or the game does not finish).

- [ ] **Step 1: Write failing tests.** `maps.test.ts`: for every entry in `MAPS`, `expect(checkLayout(entry)).toEqual([])`. `us.test.ts`:

```ts
test('size', () => { cities 35–38; routes 95–105; tickets 30 });
test('validates cleanly for 2–5 players', () => { for p in 2..5: validateMap(usMap, resolveSettings(usMap), p) → errors [], warnings [] });
test('every city has 2–7 neighbours and the network is connected', ...);
test('18–24 double routes', ...);            // pairs, counted once
test('lengths 1–6, 8–12 of length 6, 280–320 cars in total', ...);
test('colours balanced: each basic colour within ±10% of their mean; grey 20–30% of cars', ...);
test('cities at least 90 units apart', ...);  // using usVisuals positions
test('tickets: distinct pairs, points = shortest path in cars ±2, 4–22, ≥4 of 18+, ≥15 between 6 and 13', ...);
test('50 random games finish for 2–5 players', () => {
  for (let seed = 1; seed <= 50; seed++) {
    const final = playRandomGame({ map: usMap, playerIds: ['p1','p2','p3','p4','p5'].slice(0, 2 + (seed % 4)), seed }, seed * 7919, { maxCommands: 5000 });
    expect(final.phase).toBe('gameOver');
  }
});
```

- [ ] **Step 2: Run** `npx vitest run src/maps src/engine/randomPlay.test.ts`. Expected: FAIL (US pack missing); randomPlay still passes after the helper refactor.
- [ ] **Step 3: Design and write the network.** Pick cities from geography under the Global Constraints rule; set positions from real lat/lon; join geographic neighbours; choose each route's car count from `carsThatFit` of its drawn path (add bends or nudge cities when nothing fits); spread colours to balance; place doubles mostly in the east; write tickets from the shortest paths. Iterate with the tests and `checkLayout` messages until green. Check by hand, against your knowledge of the original board, the not-copying rule, and note in the commit message that you did.
- [ ] **Step 4: Run** `npm test && npm run typecheck && npm run lint`. Expected: PASS. If the 50 random games take over 30 s, lower to 20 and note it.
- [ ] **Step 5: Commit** `Add US test map: our own network, tickets and layout`.

### Task 5: Draw the board (board layer and play layer) and play on the US map

**Files:**
- Create: `src/GameObjects/symbols.ts`, `src/GameObjects/BoardLayer.ts`, `src/GameObjects/MapTrack.ts`, `src/GameObjects/PlayLayer.ts`, `src/client/devTools.ts`
- Modify: `src/GameObjects/MapContainer.ts`, `src/mapScene.ts`, `src/app.ts`, `src/client/session.ts`
- Delete: `src/GameObjects/MapRoute.ts`

**Interfaces:**
- Consumes: Tasks 1, 2, 4.
- Produces:
  - `drawSymbol(g: Phaser.GameObjects.Graphics, kind: SymbolKind, x: number, y: number, size: number, colour: number): void` (outline strokes; `locomotive` = ring with engine shape).
  - `class BoardLayer extends Phaser.GameObjects.Container { constructor(scene, visuals: MapVisuals); draw(theme: ThemeTokens): void }`: sea rect over the board, nearby land, land with outline, water, borders, city dots (radius 14, ring), labels (`UI_FONT`, halo in land colour, `resolution: window.devicePixelRatio`).
  - `class MapTrack extends Phaser.GameObjects.Graphics { constructor(scene, entry: MapEntry, route: MapRoute); draw(theme: ThemeTokens, ownerColour: number | null, highlighted: boolean): void }`: cars from `placeCars(trackPath(...))`, symbol per car when unclaimed, outline when the colour is in `theme.outlined`, owner fill plus light stripe when claimed; hit area from `trackHitPolygon`; keeps today's drag highlight (`uiState.draggedCardColour` + `canPayRouteColour`), shown as a thick `uiText` outline.
  - `class PlayLayer extends Phaser.GameObjects.Container { constructor(scene, entry: MapEntry) }`: one `MapTrack` per route; an autorun redraws on `uiState.theme`, `session.view(...).claims` and the highlighted route; owner colour = `playerColour(index of owner in view.players)`.
  - `MapContainer(scene, entry: MapEntry)`: holds `BoardLayer` then `PlayLayer`; no `map-us` image.
  - `MapScene`: main camera full screen with background `uiState.theme.background`, ignoring the map container; `mapCamera = cameras.add(0, 0, 1520, 840)` fitting and centring the board (zoom = min(1520/2400, 840/1500)), ignoring nothing else drawn there. Remove the `full-map-us.jpeg` preload. An autorun redraws the board layer and camera background on mode change.
  - `session.ts`: `MAPS[0]` (US), `playerIds: ['p1','p2','p3','p4']`, `settings: { initialTicketsDealt: 0, initialTicketsKeepMin: 0 }` with a `// TEMPORARY until the ticket screen exists` comment; exports `currentMap: MapEntry`.
  - `devTools.ts`: `autoplay(moves: number): void`: each move picks the player with pending tickets, else the active player, and a random command from `legalCommands(session.state, id)` via `session.dispatch`; after `moves`, keeps going until nobody has pending tickets. `installDevTools()` puts `{ autoplay }` on `window.__ttr` only when `import.meta.env.DEV`. `app.ts` calls `installDevTools()` and `watchSystemTheme()`.

- [ ] **Step 1: Implement** the above. (Phaser drawing has no unit tests; the geometry under it is tested in Task 2.)
- [ ] **Step 2: Run** `npm test && npm run typecheck && npm run lint`. Expected: PASS.
- [ ] **Step 3: Browser check** (dev server `vite-dev`): whole US board inside the map area, labels readable, nearby land dimmed, Great Lakes visible. Run `window.__ttr.autoplay(80)`: claimed tracks show in player colours, doubles side by side. Switch the system/emulated colour scheme: the board redraws in the other mode. Dragging a card still highlights payable routes. `build` contains no `__ttr` (`npm run build && ! grep -r __ttr dist/bundle`).
- [ ] **Step 4: Commit** `Draw the board from map data in two layers; play on the US test map`.

### Task 6: Flat cards, HUD layout and theme toggle

**Files:**
- Create: `src/GameObjects/cardTextures.ts`, `src/board/hand.ts`, `src/board/hand.test.ts`, `src/UI/ThemeToggle.ts`
- Modify: `src/GameObjects/ResourceCard.ts`, `ResourceDeck.ts`, `OpenResourceDeck.ts`, `PlayerResourceDeck.ts`, `DiscardResourceDeck.ts`, `src/UI/Button.ts`, `src/resourceDeckScene.ts`
- Delete: `public/assets/*.jpeg`

**Interfaces:**
- Consumes: Task 1 (`THEMES`, `COLOUR_STYLE`, `inkFor`, `LOCOMOTIVE_GRADIENT`, `UI_FONT`, `nextPreference`), Task 5 (`drawSymbol`).
- Produces:
  - `handStacks(hand: Hand): { colour: CardColour; count: number }[]`: `CARD_COLOURS` order, counts > 0 only.
  - `cardTextureKey(face: CardColour | 'back', mode: Mode): string` → `card-<face>-<mode>`; `ensureCardTextures(scene: Phaser.Scene, mode: Mode): void` draws all ten 132×200 textures for that mode once (rounded rect in the fill, large symbol centred, small symbol top-left, `cardOutline` for outlined colours; back = flat pattern in `uiMuted`/`background`).
  - `ResourceCard` uses `cardTextureKey` and swaps texture on mode change; no `setDisplaySize` resizing of photos.
  - Layout (1920×1080): right column x 1520–1920 holds the deck (top), face-up row (five landscape cards at about 0.6 scale), discard count, Finish turn, theme toggle; bottom strip y 840–1080 holds the hand as stacks (one card per colour with a count badge) and the "p1's hand" label. All text in `UI_FONT`, colours from the theme, and redrawn on mode change.
  - `PlayerResourceDeck`: dragging a stack drags one card of that colour (same `uiState.setDraggedCardColour` flow).
  - `ThemeToggle extends Button`: label `Theme: Auto|Light|Dark`, click → `uiState.setThemePreference(nextPreference(...))`.
  - Scene preload no longer loads card images.

- [ ] **Step 1: Write failing tests** `hand.test.ts`:

```ts
test('empty hand has no stacks', () => expect(handStacks(emptyHand)).toEqual([]));
test('stacks follow card colour order and skip empty colours', () => {
  expect(handStacks({ ...emptyHand, red: 2, pink: 1, rainbow: 3 })).toEqual([{ colour: 'pink', count: 1 }, { colour: 'red', count: 2 }, { colour: 'rainbow', count: 3 }]);
});
test('a hand with all nine colours gives nine stacks', () => expect(handStacks(allColours)).toHaveLength(9));
```

- [ ] **Step 2: Run** `npx vitest run src/board/hand.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement** `handStacks`, then the textures, HUD restyle, layout and toggle.
- [ ] **Step 4: Run** `npm test && npm run typecheck && npm run lint`. Expected: PASS.
- [ ] **Step 5: Browser check:** new card faces in both modes; deck draw, face-up take and Finish turn behave as before; after `__ttr.autoplay(150)` a large hand fits as stacks; the toggle cycles Auto → Light → Dark and survives a reload; no console errors about missing images.
- [ ] **Step 6: Commit** `Flat card faces, HUD layout and theme toggle`.

### Task 7: Clean-up, docs and final check

**Files:**
- Delete: `src/maps/prototype/`, `src/classes/CurvePolygon.ts` (if unused), `public/assets/` if empty
- Modify: `CLAUDE.md` (remove the missing-images note; add: map visuals live in `src/maps/<id>/visuals.ts`, colours only in `src/board/theme.ts`, board and play layers stay separate, the US map is a test map)

- [ ] **Step 1: Delete** unused files; `grep -r "prototype\|CurvePolygon\|full-map-us\|Press Start" src` returns nothing.
- [ ] **Step 2: Run** `npm test && npm run typecheck && npm run lint && npm run build`. Expected: all PASS.
- [ ] **Step 3: Final browser check** at 1920×1080 and at iPad landscape (1180×820): whole board visible and readable, light and dark, auto follows the emulated scheme, toggle works, cards correct, drawing and Finish turn work, autoplay claims show in player colours, console clean.
- [ ] **Step 4: Commit** `Remove prototype map and old assets; update CLAUDE.md`.
