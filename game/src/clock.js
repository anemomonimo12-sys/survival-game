// The day itself: one clock that runs from dawn to dawn, and the light that follows
// it. Pure functions of the world's clock — the painter asks these, never the raw time.

import { DAWN_AT, DAY_SECONDS, DUSK_AT, NIGHT_AT } from './tuning.js';
import { beginDay } from './field.js';

/** Advance the clock by dt; returns true when a new day just broke. */
export function advanceClock(world, dt) {
  world.clock += dt;
  if (world.clock >= DAY_SECONDS) {
    beginDay(world);
    return true;
  }
  return false;
}

/** 0 at high noon, 1 at the blackest hour: how dark the world is right now. */
export function darkness(world) {
  const t = world.clock;
  if (t < DUSK_AT) return 0;
  if (t < NIGHT_AT) return (t - DUSK_AT) / (NIGHT_AT - DUSK_AT);
  if (t < DAWN_AT) return 1;
  return 1 - (t - DAWN_AT) / (DAY_SECONDS - DAWN_AT);
}

/** True while the sun is down enough for wolves to hunt. */
export function isNight(world) {
  return world.clock >= NIGHT_AT && world.clock < DAWN_AT;
}

/** True while the light is turning — dusk or dawn. */
export function isTwilight(world) {
  return (world.clock >= DUSK_AT && world.clock < NIGHT_AT) || world.clock >= DAWN_AT;
}

/** The phase name the HUD prints. */
export function phaseName(world) {
  if (world.clock < DUSK_AT) return 'Day';
  if (world.clock < NIGHT_AT) return 'Dusk';
  if (world.clock < DAWN_AT) return 'Night';
  return 'Dawn';
}

/** Where the sun (or moon) sits on its arc across the sky, 0 at rise, 1 at set. */
export function skyArc(world) {
  if (world.clock < NIGHT_AT) return world.clock / NIGHT_AT;
  return (world.clock - NIGHT_AT) / (DAY_SECONDS - NIGHT_AT);
}

/** Parse a colour the game uses: `#rrggbb` or `rgb(r,g,b)` (what blendHex returns). */
function parseColor(color) {
  if (color.startsWith('#')) {
    const n = parseInt(color.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const m = /rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)/.exec(color);
  if (m) return [Number(m[1]), Number(m[2]), Number(m[3])];
  return [0, 0, 0];
}

/** Blend two colours by `mix` (0 = first, 1 = second). Either may be `#rrggbb` or `rgb()`. */
export function blendHex(first, second, mix) {
  const a = parseColor(first);
  const b = parseColor(second);
  const r = Math.round(a[0] + (b[0] - a[0]) * mix);
  const g = Math.round(a[1] + (b[1] - a[1]) * mix);
  const bl = Math.round(a[2] + (b[2] - a[2]) * mix);
  return `rgb(${r},${g},${bl})`;
}
