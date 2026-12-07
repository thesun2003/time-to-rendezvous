import { describe, expect, test } from 'vitest';
import { canPayRouteColour, routeById } from './routes';
import { isActionComplete } from './turn';
import { claim, drawDeck, handOf, play, playing, reject } from './test/helpers';
import { tinyMap } from './test/maps';
import { CARD_COLOURS, type GameState, type Hand, type PlayerId } from './types';

/** Replaces a player's hand with exactly the given cards. */
function withHand(state: GameState, playerId: PlayerId, cards: Partial<Hand>): GameState {
    const hand = { ...(Object.fromEntries(CARD_COLOURS.map((c) => [c, 0])) as Hand), ...cards };
    return { ...state, players: state.players.map((p) => (p.id === playerId ? { ...p, hand } : p)) };
}

const fourPlayers = () => playing({ playerIds: ['p1', 'p2', 'p3', 'p4'] });

describe('claiming', () => {
    test('claim pays cards, uses trains, scores immediately', () => {
        const s = play(withHand(playing(), 'p1', { red: 2 }), claim('p1', 'ab1', { colour: 'red', colourCount: 2, rainbowCount: 0 }));
        expect(handOf(s, 'p1').red).toBe(0);
        expect(s.players[0].trains).toBe(43);
        expect(s.players[0].score).toBe(2);
        expect(s.discard.slice(-2)).toEqual(['red', 'red']);
        expect(s.claims.ab1).toBe('p1');
        expect(isActionComplete(s)).toBe(true);
    });

    test('grey route accepts any single colour, with rainbows as wild', () => {
        const s = play(withHand(playing(), 'p1', { green: 2, rainbow: 1 }), claim('p1', 'bc', { colour: 'green', colourCount: 2, rainbowCount: 1 }));
        expect(s.claims.bc).toBe('p1');
        expect(s.players[0].score).toBe(4);
        expect(s.discard.slice(-3)).toEqual(['green', 'green', 'rainbow']);
    });

    test('an all-rainbow payment is allowed', () => {
        const s = play(withHand(playing(), 'p1', { rainbow: 2 }), claim('p1', 'cd', { colour: 'rainbow', colourCount: 0, rainbowCount: 2 }));
        expect(s.claims.cd).toBe('p1');
        expect(handOf(s, 'p1').rainbow).toBe(0);
    });

    test('cannot draw after claiming', () => {
        const s = play(withHand(playing(), 'p1', { red: 2 }), claim('p1', 'ab1', { colour: 'red', colourCount: 2, rainbowCount: 0 }));
        expect(reject(s, drawDeck('p1'))).toBe('actionAlreadyTaken');
    });

    test('cannot claim after drawing a card', () => {
        const s = play(withHand(playing(), 'p1', { red: 2 }), drawDeck('p1'));
        expect(reject(s, claim('p1', 'ab1', { colour: 'red', colourCount: 2, rainbowCount: 0 }))).toBe('actionAlreadyTaken');
    });
});

describe('double routes', () => {
    test('both tracks usable by different players with 4 players', () => {
        let s: GameState = { ...withHand(fourPlayers(), 'p1', { blue: 2 }), claims: { ab1: 'p2' } };
        s = play(s, claim('p1', 'ab2', { colour: 'blue', colourCount: 2, rainbowCount: 0 }));
        expect(s.claims).toEqual({ ab1: 'p2', ab2: 'p1' });
    });

    test('the same player cannot claim both tracks', () => {
        const s: GameState = { ...withHand(fourPlayers(), 'p1', { blue: 2 }), claims: { ab1: 'p1' } };
        expect(reject(s, claim('p1', 'ab2', { colour: 'blue', colourCount: 2, rainbowCount: 0 }))).toBe('doubleRouteSameOwner');
    });

    test('twin is closed with 2 players', () => {
        const s: GameState = { ...withHand(playing(), 'p1', { blue: 2 }), claims: { ab1: 'p2' } };
        expect(reject(s, claim('p1', 'ab2', { colour: 'blue', colourCount: 2, rainbowCount: 0 }))).toBe('routeClosed');
    });
});

describe('rejections', () => {
    const s = withHand(playing(), 'p1', { red: 2, blue: 1, rainbow: 1 });

    test('unknown route', () => {
        expect(reject(s, claim('p1', 'zz', { colour: 'red', colourCount: 2, rainbowCount: 0 }))).toBe('unknownRoute');
    });

    test('route already claimed', () => {
        const claimed: GameState = { ...s, claims: { bd: 'p2' } };
        expect(reject(claimed, claim('p1', 'bd', { colour: 'yellow', colourCount: 0, rainbowCount: 1 }))).toBe('routeClaimed');
    });

    test('wrong colour', () => {
        expect(reject(s, claim('p1', 'ab1', { colour: 'blue', colourCount: 1, rainbowCount: 1 }))).toBe('wrongColour');
    });

    test('not enough cards', () => {
        const poor = withHand(playing(), 'p1', { red: 1 });
        expect(reject(poor, claim('p1', 'ab1', { colour: 'red', colourCount: 2, rainbowCount: 0 }))).toBe('notEnoughCards');
    });

    test('not enough trains', () => {
        const tired: GameState = { ...s, players: s.players.map((p) => (p.id === 'p1' ? { ...p, trains: 1 } : p)) };
        expect(reject(tired, claim('p1', 'ab1', { colour: 'red', colourCount: 2, rainbowCount: 0 }))).toBe('notEnoughTrains');
    });

    test.each([
        { colour: 'red' as const, colourCount: -1, rainbowCount: 3 },
        { colour: 'red' as const, colourCount: 1.5, rainbowCount: 0.5 },
        { colour: 'red' as const, colourCount: 1, rainbowCount: 0 },
        { colour: 'rainbow' as const, colourCount: 1, rainbowCount: 1 },
        { colour: 'red' as const, colourCount: 0, rainbowCount: 2 },
    ])('invalid payment %o', (payment) => {
        expect(reject(s, claim('p1', 'ab1', payment))).toBe('invalidPayment');
    });
});

describe('helpers', () => {
    test('canPayRouteColour', () => {
        const red = routeById(tinyMap, 'ab1')!;
        const grey = routeById(tinyMap, 'bc')!;
        expect(canPayRouteColour(red, 'red')).toBe(true);
        expect(canPayRouteColour(red, 'rainbow')).toBe(true);
        expect(canPayRouteColour(red, 'blue')).toBe(false);
        expect(canPayRouteColour(grey, 'blue')).toBe(true);
    });
});
