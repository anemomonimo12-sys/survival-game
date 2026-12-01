// Emberhold — every tuning number and colour in one place.
// The clearing is a fixed 1280x720 logical field; the painter scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundTop: 130 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One full day, in seconds of play. Dawn breaks at 0, dusk starts at DUSK_AT. */
export const DAY_SECONDS = 80;
export const DUSK_AT = 46;
export const NIGHT_AT = 56;
export const DAWN_AT = 76;

export const KEEPER = {
  radius: 16,
  speed: 235,
  gatherReach: 78,
  swingReach: 82,
  swingArc: 1.9,
  swingTime: 0.32,
  swingDamage: 25,
  hurtTime: 0.6,
};

export const RESOURCE = {
  pine: { hits: 3, yield: { wood: 1 }, label: 'pine' },
  boulder: { hits: 3, yield: { stone: 1 }, label: 'boulder' },
  bramble: { hits: 2, yield: { berry: 2 }, label: 'bramble' },
};

/** How many of each resource the clearing holds at dawn. */
export const RESOURCE_COUNT = { pine: 7, boulder: 5, bramble: 6 };

/** What each thing you can build costs, in inventory items. */
export const BUILD = {
  campfire: { wood: 5, stone: 3, label: 'Campfire', light: 175, hint: 'B' },
  spikes: { wood: 4, label: 'Spike fence', hint: 'V' },
};

export const SPIKE_HITS = 3;
export const SPIKE_DAMAGE = 22;

export const WOLF = {
  radius: 15,
  speed: 118,
  speedPerDay: 7,
  maxSpeed: 165,
  hp: 40,
  bite: 12,
  biteCooldown: 1.25,
  /** Wolves keep this far from a lit campfire while they circle it. */
  fireStandoff: 195,
  /** A wolf that gets this close to the keeper while the keeper is out of the light bites. */
  biteRange: 30,
};

export const Vitals = {
  maxHealth: 100,
  maxHunger: 100,
  /** Hunger points lost per second. */
  hungerDrain: 0.62,
  /** Extra hunger drain while it rains. */
  rainDrain: 0.35,
  /** Health lost per second while starving. */
  starveRate: 2.2,
  /** Health regained per second while warm beside a lit campfire. */
  firesideRegen: 3.0,
  /** What one berry restores. */
  berryHunger: 24,
  berryHealth: 4,
};

/** Score weights, shown on the game-over screen. */
export const SCORE = { perDay: 100, perGather: 2, perRepel: 15, perBuild: 10 };

export const PALETTE = {
  daySkyTop: '#7ec8e3',
  daySkyBottom: '#cfeecf',
  duskSkyTop: '#e8833a',
  duskSkyBottom: '#f7c873',
  nightSkyTop: '#0b1026',
  nightSkyBottom: '#1d2b4d',
  groundDay: '#5d8a4a',
  groundDusk: '#6b6a3e',
  groundNight: '#2c3a2e',
  pine: '#2f6b33',
  pineDark: '#224d26',
  trunk: '#6b4a2f',
  rock: '#8d9299',
  rockDark: '#6e737a',
  berryBush: '#3e7a3a',
  berry: '#c0392b',
  keeperCloak: '#c96f2e',
  keeperHood: '#8a4b1d',
  lantern: '#ffd97a',
  fireCore: '#ffcf5c',
  fireEdge: '#e8641f',
  wolf: '#525a68',
  wolfEye: '#ff5d3a',
  spike: '#b09a7a',
  panel: 'rgba(12, 16, 24, 0.72)',
  panelEdge: 'rgba(255, 217, 122, 0.45)',
  text: '#f4ead8',
  muted: '#c9bd9f',
  health: '#e5534b',
  hunger: '#f2a93b',
  barBack: 'rgba(0, 0, 0, 0.45)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best run is kept between visits (this browser only). */
export const BEST_KEY = 'emberhold.best';
