import { prototypeMap } from '@app/maps/prototype';
import { GameSession } from './GameSession';

/** The single game the screens show (hotseat, two players on the prototype map). */
export const session = new GameSession({ map: prototypeMap, playerIds: ['p1', 'p2'], seed: Date.now() });
