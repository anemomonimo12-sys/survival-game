// The clearing itself: what grows in it, what gets built on it, and how a new day
// restores it. No drawing and no browser in here — just the state other modules read.

import { FIELD, RESOURCE, RESOURCE_COUNT, SPIKE_HITS, Vitals } from './tuning.js';
import { rollRange } from './rng.js';

/** The margin inside the field where resources may grow. */
const MARGIN = 64;
/** Resources keep this far from the clearing's centre, where the keeper wakes. */
const CENTRE_CLEAR = 90;

function clearOfCentre(x, y) {
  const dx = x - FIELD.width / 2;
  const dy = y - FIELD.height / 2;
  return dx * dx + dy * dy > CENTRE_CLEAR * CENTRE_CLEAR;
}

function scatterSpot(rng) {
  for (let tries = 0; tries < 40; tries += 1) {
    const x = rollRange(rng, MARGIN, FIELD.width - MARGIN);
    const y = rollRange(rng, FIELD.groundTop + 30, FIELD.height - MARGIN);
    if (clearOfCentre(x, y)) return { x, y };
  }
  return { x: FIELD.width / 2 + 160, y: FIELD.height / 2 };
}

function makeResource(rng, kind) {
  const spot = scatterSpot(rng);
  const spec = RESOURCE[kind];
  return {
    kind,
    x: spot.x,
    y: spot.y,
    hits: spec.hits,
    maxHits: spec.hits,
    sway: rng() * Math.PI * 2,
  };
}

/** A fresh world: day one, morning, the keeper at the centre with empty hands. */
export function createWorld(rng) {
  const world = {
    rng,
    day: 1,
    /** Seconds into the current day. */
    clock: 0,
    health: Vitals.maxHealth,
    hunger: Vitals.maxHunger,
    inv: { wood: 0, stone: 0, berry: 0 },
    keeper: {
      x: FIELD.width / 2,
      y: FIELD.height / 2,
      facing: 1,
      moving: false,
      swingTimer: 0,
      hurtTimer: 0,
      gatherTimer: 0,
      target: null,
    },
    resources: [],
    structures: [],
    wolves: [],
    embers: [],
    rainDrops: [],
    fireflies: [],
    stats: { gathered: 0, built: 0, repelled: 0 },
    /** One-line messages the HUD shows for a few seconds. */
    toasts: [],
    over: false,
    wonDay: 0,
    /** Which days rain: every third day, decided when the day starts. */
    rain: false,
    wolfTimer: 0,
    elapsed: 0,
  };
  for (const kind of Object.keys(RESOURCE_COUNT)) {
    for (let i = 0; i < RESOURCE_COUNT[kind]; i += 1) {
      world.resources.push(makeResource(rng, kind));
    }
  }
  return world;
}

/** Put the world back to a fresh morning, keeping the same seed sequence. */
export function resetWorld(world) {
  const fresh = createWorld(world.rng);
  for (const key of Object.keys(fresh)) world[key] = fresh[key];
}

/** The nearest resource of any kind within `reach` of (x, y), or null. */
export function nearestResource(world, x, y, reach) {
  let best = null;
  let bestDist = reach;
  for (const resource of world.resources) {
    if (resource.hits <= 0) continue;
    const dx = resource.x - x;
    const dy = resource.y - y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < bestDist) {
      bestDist = dist;
      best = resource;
    }
  }
  return best;
}

/** The nearest lit campfire to (x, y), or null when none is lit. */
export function nearestFire(world, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const structure of world.structures) {
    if (structure.kind !== 'campfire') continue;
    const dx = structure.x - x;
    const dy = structure.y - y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < bestDist) {
      bestDist = dist;
      best = structure;
    }
  }
  return best;
}

/** Add a built thing to the clearing. */
export function addStructure(world, kind, x, y) {
  const structure = { kind, x, y, hp: kind === 'spikes' ? SPIKE_HITS : Infinity, lit: kind === 'campfire' };
  world.structures.push(structure);
  return structure;
}

/** Dawn: spent resources grow back, the rain is decided, the day counter moves on. */
export function beginDay(world) {
  world.day += 1;
  world.clock = 0;
  world.rain = world.day % 3 === 2;
  world.wolfTimer = 0;
  for (const resource of world.resources) {
    if (resource.hits <= 0) {
      const spot = scatterSpot(world.rng);
      resource.x = spot.x;
      resource.y = spot.y;
      resource.hits = resource.maxHits;
    }
  }
  pushToast(world, `Day ${world.day} — ${world.rain ? 'rain moves in' : 'clear skies'}`);
}

/** A short-lived HUD message. */
export function pushToast(world, text) {
  world.toasts.push({ text, left: 3.2 });
  if (world.toasts.length > 3) world.toasts.shift();
}

/** Tick the toasts and the drifting particles that need no owner. */
export function tickAmbience(world, dt) {
  for (let i = world.toasts.length - 1; i >= 0; i -= 1) {
    world.toasts[i].left -= dt;
    if (world.toasts[i].left <= 0) world.toasts.splice(i, 1);
  }
}

/** The run's score: days lived, things gathered and built, wolves driven off. */
export function scoreOf(world) {
  return (
    (world.day - 1) * 100 +
    world.stats.gathered * 2 +
    world.stats.built * 10 +
    world.stats.repelled * 15
  );
}
