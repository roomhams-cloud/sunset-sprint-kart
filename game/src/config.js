// Sunset Sprint Kart — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.
export const FIELD = { width: 1280, height: 720 };
export const STEP = 1 / 60;
export const LAPS_TO_WIN = 3;
export const ROAD_HALF = 58;

/** The circuit's centreline, as control points on a closed loop (Catmull-Rom). */
export const TRACK_POINTS = [
  [640, 600], [380, 600], [190, 540], [120, 400], [170, 250],
  [330, 170], [520, 210], [640, 300], [760, 180], [980, 140],
  [1140, 240], [1160, 420], [1030, 540], [830, 580],
];

/** The four karts on the grid: the player first, then three rivals. */
export const RACERS = [
  { name: 'You', color: '#ff5a3c', dark: '#b32d16', isPlayer: true, skill: 1.0 },
  { name: 'Mira', color: '#38b6ff', dark: '#146a9e', isPlayer: false, skill: 0.94 },
  { name: 'Biko', color: '#ffd23c', dark: '#a67c00', isPlayer: false, skill: 0.9 },
  { name: 'Luna', color: '#b06bff', dark: '#6b2fb0', isPlayer: false, skill: 0.86 },
];

export const KART = {
  accel: 320, brake: 620, reverseAccel: 220, maxSpeed: 310, maxReverse: 140,
  drag: 0.55, offRoadMax: 120, steer: 2.6, driftSteer: 3.6,
  boostSpeed: 500, boostTime: 1.1, spinTime: 1.4, width: 34, length: 48,
};

export const ITEM_KINDS = ['boost', 'bolt', 'peel', 'shield'];
export const ITEM_NAMES = { boost: 'Turbo Pepper', bolt: 'Spark Bolt', peel: 'Slip Peel', shield: 'Ember Shield' };

export const PALETTE = {
  grass: '#3f7d3a', grassDark: '#356b31', sand: '#c9a86a', road: '#4a4a55',
  roadEdge: '#f2f2f2', roadLine: '#ffd23c', startLine: '#ffffff',
  water: '#2e7fa8', sky: '#ff9a5c', hud: '#14161d', panel: '#1e212b',
  text: '#f5f1e8', muted: '#a8a294', gold: '#ffd23c',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export const BEST_KEY = 'sunset-sprint-kart.best';
