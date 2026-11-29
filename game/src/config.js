// Every tuning number and colour in one place. The arena is a fixed 1280x720
// logical area; the renderer scales it to the window, so no rule below depends
// on the screen size. All art is drawn with canvas shapes — no image files.
export const FIELD = { width: 1280, height: 720, groundY: 600 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Seconds in a round, and rounds needed to take the match. */
export const ROUND = { seconds: 60, winsToTake: 2 };

export const FIGHTER = {
  width: 64,
  height: 148,
  walkSpeed: 300,
  jumpSpeed: 640,
  gravity: 1700,
  maxHealth: 100,
  maxMeter: 100,
  meterPerHit: 14,
  meterPerTaken: 8,
  specialCost: 50,
  blockFactor: 0.5,
  hitStun: 0.32,
  blockStun: 0.16,
  koSlowmo: 1.4,
};

/** The three moves: reach in pixels from the fighter's front edge, damage,
// wind-up and recovery in seconds, and how long the hit stays active. */
export const MOVES = {
  jab: { reach: 78, damage: 6, startup: 0.07, active: 0.08, recover: 0.14, lunge: 60 },
  kick: { reach: 112, damage: 10, startup: 0.14, active: 0.1, recover: 0.26, lunge: 90 },
  burst: { reach: 190, damage: 16, startup: 0.22, active: 0.12, recover: 0.4, lunge: 40 },
};

export const PALETTE = {
  backdrop: '#171019',
  skyTop: '#2b1a33',
  skyBottom: '#120d16',
  ground: '#241a20',
  groundLine: '#4a2f3a',
  torch: '#ff9a3c',
  ember: '#ff5a2a',
  rook: '#e8442e',
  rookDark: '#8f1f14',
  vale: '#2ec4b6',
  valeDark: '#14685f',
  panel: '#241c26',
  text: '#f5efe6',
  muted: '#b09aa4',
  healthFull: '#7ee081',
  healthLow: '#ff5a4e',
  meter: '#ffc53c',
  ko: '#ffcf3c',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the match record is kept between visits (this browser only). */
export const RECORD_KEY = 'ember-clash.record';
