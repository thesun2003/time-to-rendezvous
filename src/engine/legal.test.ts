import { expect, test } from 'vitest';
import { decide } from './decide';
import { legalClaims, legalCommands } from './legal';
import { claim, drawDeck, drawTickets, endTurn, newGame, play, playing, withHand } from './testing/helpers';
import type { GameState } from './types';

function sampleStates(): GameState[] {
    const start = playing();
    const rich = withHand(start, 'p1', { red: 3, green: 2, rainbow: 2 });
    return [
        newGame(),
        start,
        rich,
        play(start, drawDeck('p1')),
        play(play(start, drawDeck('p1')), drawDeck('p1')),
        play(start, drawTickets('p1')),
    ];
}

test('every legal command is accepted by decide', () => {
    for (const s of sampleStates()) {
        for (const p of s.players) {
            for (const c of legalCommands(s, p.id)) expect(decide(s, c).ok, JSON.stringify(c)).toBe(true);
        }
    }
});

test('legal commands cover the expected options', () => {
    const s = withHand(playing(), 'p1', {});
    const types = new Set(legalCommands(s, 'p1').map((c) => c.type));
    expect(types).toEqual(new Set(['DrawDeckCard', 'DrawFaceUpCard', 'DrawTickets']));
    expect(legalCommands(s, 'p2')).toEqual([]);
});

test('claim options include every valid payment split', () => {
    const s = withHand(playing(), 'p1', { red: 2, rainbow: 2 });
    const claims = legalCommands(s, 'p1').filter((c) => c.type === 'ClaimRoute' && c.routeId === 'ab1');
    expect(claims).toHaveLength(3); // red+red, red+rainbow, rainbow+rainbow
});

test('after the action is complete only EndTurn remains', () => {
    const s = play(play(playing(), drawDeck('p1')), drawDeck('p1'));
    expect(legalCommands(s, 'p1')).toEqual([{ type: 'EndTurn', playerId: 'p1' }]);
});

test('initial ticket choice offers every allowed subset to every player', () => {
    const s = newGame();
    expect(legalCommands(s, 'p1')).toHaveLength(4); // 3 pairs + all three
    expect(legalCommands(s, 'p2')).toHaveLength(4);
});

test('legal claims for one route match the full legal list for that route', () => {
    const s = withHand(playing(), 'p1', { red: 2, rainbow: 2, blue: 1 });
    const all = legalCommands(s, 'p1');
    expect(all.some((c) => c.type === 'ClaimRoute')).toBe(true);
    for (const route of s.map.routes) {
        expect(legalClaims(s, 'p1', route.id)).toEqual(all.filter((c) => c.type === 'ClaimRoute' && c.routeId === route.id));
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
