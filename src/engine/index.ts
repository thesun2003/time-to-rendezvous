// Public API of the rules engine.
export * from './types';
export { DEFAULT_SETTINGS, resolveSettings } from './settings';
export { validateMap } from './map';
export { setupGame } from './setup';
export { decide } from './decide';
export { evolve, foldEvents } from './evolve';
export { legalClaims, legalCommands } from './legal';
export { isActionComplete } from './turn';
export { canPayRouteColour, routeById } from './routes';
export { viewFor, redactEvent, roughTrains } from './view';
export type { PlayerView, PublicPlayer, Viewer, VisibleEvent } from './view';
