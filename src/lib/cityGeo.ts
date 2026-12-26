/**
 * The sizes the city's drawings (city.ts, at build) and the ride (ride.ts, in the
 * browser) share, so the browser does not load the drawing code. 10 units to the metre.
 */
/** the row's height: 42 m of city, as tall as the mid blocks (24% of the stage) */
export const BAND = 420;
/** the elevated railway: one pier every 30 m */
export const SPAN = 300;
/** top of the parapet, 15.8 m up: the trains stand on it */
export const DECK_TOP = BAND - 158;
/** the launching gantry: its legs one span apart, to stand on two piers */
export const LAUNCHER = { w: 480, legs: [150, 450] } as const;
/** the first station: three spans, longer than a train */
export const STATION_W = 900;
/** a four-car train, as much of it as shows above the parapet */
export const TRAIN = { w: 812, h: 40 } as const;
