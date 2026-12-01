// The screenshot scenes behind ?shot=dawn|build|night|over. Each one plays the real
// rules forward from a fresh world for a fixed stretch, steered by a simple
// autopilot (walk to the nearest thing worth gathering, build when it can, stand
// by the fire at night and swing at anything close), so the frame is what a short
// game really looks like — and the same seed always gives the same frame.

import { FIELD, KEEPER, STEP } from './tuning.js';
import { isNight } from './clock.js';
import { nearestFire, nearestResource, resetWorld } from './field.js';
import { build, canBuild, eatBerry, gather, swingLantern } from './keeper.js';
import { stepWorld } from './sim.js';
import { SCREEN_OVER, SCREEN_PLAY } from './paint.js';

const DAWN_SECONDS = 8;
const BUILD_SECONDS = 40;
const NIGHT_HOLD_SECONDS = 9;
const OVER_LIMIT_SECONDS = 120;

/** Steer the keeper for one step and use whatever is in reach. Returns the move. */
function autopilot(world) {
  const keeper = world.keeper;
  if (world.over) return { x: 0, y: 0 };

  // Eat before anything else when hungry and carrying berries.
  if (world.hunger < 45 && world.inv.berry > 0) eatBerry(world);

  if (isNight(world)) {
    const fire = nearestFire(world, keeper.x, keeper.y);
    const closeWolf = world.wolves.some(
      (wolf) => Math.hypot(wolf.x - keeper.x, wolf.y - keeper.y) < KEEPER.swingReach,
    );
    if (closeWolf) swingLantern(world);
    if (fire) {
      const dx = fire.x - keeper.x;
      const dy = fire.y + 42 - keeper.y;
      if (Math.hypot(dx, dy) > 46) return { x: dx, y: dy };
      return { x: 0, y: 0 };
    }
  }

  // By day: build the moment the keeper can afford to.
  if (!world.structures.some((s) => s.kind === 'campfire') && canBuild(world, 'campfire')) {
    build(world, 'campfire');
  } else if (
    world.structures.filter((s) => s.kind === 'spikes').length < 2 &&
    canBuild(world, 'spikes')
  ) {
    build(world, 'spikes');
  }

  // Otherwise walk to the nearest thing still standing and gather it.
  const resource = nearestResource(world, keeper.x, keeper.y, FIELD.width);
  if (!resource) return { x: 0, y: 0 };
  const dx = resource.x - keeper.x;
  const dy = resource.y - keeper.y;
  if (Math.hypot(dx, dy) < KEEPER.gatherReach * 0.8) {
    gather(world);
    return { x: 0, y: 0 };
  }
  return { x: dx, y: dy };
}

/** Run the autopilot for `seconds` of game time (or until the keeper dies). */
function playFor(world, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.over) break;
    stepWorld(world, STEP, autopilot(world));
  }
}

/**
 * Set `world` to the named scene (dawn, build, night or over; any other name is
 * dawn) and return the screen to draw over it and the best run to show.
 */
export function stageScene(name, world) {
  resetWorld(world);
  if (name !== 'build' && name !== 'night' && name !== 'over') {
    playFor(world, DAWN_SECONDS);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  playFor(world, BUILD_SECONDS);
  if (name === 'build') return { screen: SCREEN_PLAY, best: 0 };

  // Night: wait for dark (the build may already have run into a second day),
  // let the wolves come in, then hold by the fire.
  const waitSteps = Math.floor(120 / STEP);
  for (let i = 0; i < waitSteps && !isNight(world) && !world.over; i += 1) {
    stepWorld(world, STEP, autopilot(world));
  }
  playFor(world, NIGHT_HOLD_SECONDS);
  if (name === 'night') return { screen: SCREEN_PLAY, best: 2 };

  // Over: the keeper stands away from the fire, out of food, and does nothing
  // while the night ends it — no gathering, no eating, no running back to the fire.
  world.health = 14;
  world.hunger = 0;
  world.inv.berry = 0;
  world.keeper.x = FIELD.width / 2 + 260;
  world.keeper.y = FIELD.height / 2 + 120;
  const doomSteps = Math.floor(OVER_LIMIT_SECONDS / STEP);
  for (let i = 0; i < doomSteps && !world.over; i += 1) {
    stepWorld(world, STEP, { x: 0, y: 0 });
  }
  if (!world.over) {
    // The night was survivable after all: end it here rather than stage a lie.
    world.health = 0;
    world.over = true;
  }
  return { screen: SCREEN_OVER, best: 3 };
}
