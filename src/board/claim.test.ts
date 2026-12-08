import { expect, test } from 'vitest';
import { CARD_COLOURS, type CardColour, type ClaimRouteCommand, type Hand, type PublicPlayer } from '@app/engine';
import { tinyMap } from '@app/engine/testing/maps';
import { choosePayment, describeClaim, refusalText, trainsLabel } from './claim';

const opt = (colour: CardColour, colourCount: number, rainbowCount: number, routeId = 'r'): ClaimRouteCommand =>
    ({ type: 'ClaimRoute', playerId: 'p1', routeId, colour, colourCount, rainbowCount });
const hand = (cards: Partial<Hand>): Hand => ({ ...(Object.fromEntries(CARD_COLOURS.map((c) => [c, 0])) as Hand), ...cards });
const player = (trains: Pick<PublicPlayer, 'trains' | 'trainsRough'>): PublicPlayer =>
    ({ id: 'p1', handSize: 0, ticketCount: 0, pendingTicketCount: 0, score: 0, ...trains });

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
    expect(refusalText('ab1', 'red', tinyMap, 'you have already taken your action this turn'))
        .toBe("You can't claim A–B: you have already taken your action this turn");
});

test('trains read exact for yourself and rough for others', () => {
    expect(trainsLabel(player({ trains: 37, trainsRough: '30+' }))).toBe('37 trains');
    expect(trainsLabel(player({ trains: 1, trainsRough: '1+' }))).toBe('1 train');
    expect(trainsLabel(player({ trains: null, trainsRough: '20+' }))).toBe('20+ trains');
});
