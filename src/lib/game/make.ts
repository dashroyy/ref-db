// How the motor is made: the route of the case, what is inspected and how, and the proof test.

export type RouteKey = 'weld' | 'flow' | 'bar' | 'wound';
export type Look = 'none' | 'pt' | 'rt' | 'ut' | 'both';
export type ChargeLook = 'none' | 'bore' | 'xray' | 'both';
/** `proof` is the proof pressure ÷ the hottest predicted peak; 0 is no proof test. */
export interface Make { route: RouteKey; look: Look; proof: number; charge: ChargeLook }
