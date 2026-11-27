// Every tuning number and colour in one place. The world is a 1200x1200 alpine valley;
// the runway runs along z from 180 to 460 at x = 0, and the ring course heads north (-z).
// Speeds are units per second, angles radians, altitudes in world units (1 unit ~ 1 m).

export const STEP = 1 / 60;

export const WORLD = { size: 1200, half: 600 };

export const RUNWAY = { x: 0, zMin: 180, zMax: 460, halfWidth: 14, heading: 0 };

export const RINGS = [
  { x: 120, y: 95, z: -80, radius: 15 },
  { x: -170, y: 115, z: -250, radius: 15 },
  { x: 50, y: 85, z: -430, radius: 15 },
];

export const PLANE = {
  maxSpeed: 95,
  minSpeed: 0,
  cruiseSpeed: 62,
  stallSpeed: 26,
  takeoffSpeed: 30,
  landingMaxSpeed: 52,
  landingMaxSink: 11,
  maxPitch: 0.55,
  maxRoll: 0.95,
  pitchRate: 2.2,
  rollRate: 3.0,
  turnRate: 0.55,
  throttleRate: 0.55,
  fuel: 100,
  fuelBurn: 0.55,
  fuelBurnThrottle: 0.75,
  ringPoints: 100,
  landingPoints: 250,
};

export const SEED_DEFAULT = 20261126;

export const PALETTE = {
  skyTop: '#2f5d8f',
  skyMid: '#e8935c',
  skyHorizon: '#ffb37a',
  fog: '#f0a266',
  sun: '#ffd9a0',
  grass: '#5d8a4a',
  grassDark: '#476b38',
  meadow: '#7fae56',
  sand: '#c2a878',
  rock: '#8a7f72',
  snow: '#eef2f5',
  water: '#2f6da3',
  cloud: '#ffffff',
  planeRed: '#e84c3d',
  planeCream: '#f7f3ea',
  planeDark: '#33302e',
  glass: '#bfe3f0',
  ring: '#ffb020',
  ringDone: '#37c978',
  runway: '#3a3f4a',
  runwayLine: '#f2f2f2',
  hudText: '#ffffff',
  hudPanel: 'rgba(12, 18, 32, 0.55)',
  hudAccent: '#ffb020',
  hudGood: '#37c978',
  hudBad: '#ff5a4e',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const FONT_MONO = '"SF Mono", "Cascadia Code", Consolas, monospace';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'sky-ring-rally.best';
