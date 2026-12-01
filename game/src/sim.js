// One step of the whole simulation, shared by the live game and the screenshot
// stager: the clock, the keeper's walk, hunger and warmth, the wolves, and the
// drifting rain and fireflies. Pure rules — no drawing, no input.

import { FIELD, STEP } from './tuning.js';
import { advanceClock, isNight } from './clock.js';
import { tickAmbience } from './field.js';
import { tickVitals, walkKeeper, walkToTarget } from './keeper.js';
import { spawnWolves, updateWolves } from './wolves.js';

/** Keep the rain falling and the fireflies wandering. */
function updateDrift(world, dt) {
  if (world.rain) {
    while (world.rainDrops.length < 70) {
      world.rainDrops.push({
        x: world.rng() * FIELD.width,
        y: world.rng() * -60,
      });
    }
    for (const drop of world.rainDrops) {
      drop.y += 430 * dt;
      drop.x -= 46 * dt;
      if (drop.y > FIELD.height) {
        drop.y = -20;
        drop.x = world.rng() * (FIELD.width + 80);
      }
    }
  } else {
    world.rainDrops.length = 0;
  }

  if (isNight(world)) {
    while (world.fireflies.length < 14) {
      world.fireflies.push({
        x: world.rng() * FIELD.width,
        y: 380 + world.rng() * 260,
        phase: world.rng() * Math.PI * 2,
      });
    }
    for (const fly of world.fireflies) {
      fly.x += Math.sin(world.elapsed * 0.6 + fly.phase) * 14 * dt;
      fly.y += Math.cos(world.elapsed * 0.45 + fly.phase * 2) * 9 * dt;
    }
  } else {
    world.fireflies.length = 0;
  }
}

/**
 * Advance the world one fixed step. `move` is the steering direction {x, y} from
 * held keys, or null to follow the keeper's click target instead.
 */
export function stepWorld(world, dt, move) {
  world.elapsed += dt;
  advanceClock(world, dt);
  if (move && (move.x !== 0 || move.y !== 0)) {
    // Held keys steer: they cancel any click target and take over.
    world.keeper.target = null;
    walkKeeper(world, move.x, move.y, dt);
  } else walkToTarget(world, dt);
  tickVitals(world, dt);
  spawnWolves(world, dt);
  updateWolves(world, dt);
  updateDrift(world, dt);
  tickAmbience(world, dt);
}

export { STEP };
