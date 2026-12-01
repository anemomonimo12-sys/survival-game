// The threat: grey wolves that come out of the dark and hunt the keeper.
// They circle a lit campfire rather than cross its light, and they run at dawn.

import { BUILD, FIELD, KEEPER, SPIKE_DAMAGE, WOLF } from './tuning.js';
import { isNight } from './clock.js';
import { nearestFire, pushToast } from './field.js';
import { rollRange } from './rng.js';

/** How many wolves the night may hold, by day. */
function nightQuota(day) {
  return Math.min(2 + day, 6);
}

/** Where a wolf steps out of the dark: a random point on the clearing's edge, on the ground. */
function edgeSpawn(rng) {
  const side = Math.floor(rng() * 4);
  const m = 24;
  const top = FIELD.groundTop + 20;
  if (side === 0) return { x: rollRange(rng, m, FIELD.width - m), y: top };
  if (side === 1) return { x: rollRange(rng, m, FIELD.width - m), y: FIELD.height - m };
  if (side === 2) return { x: m, y: rollRange(rng, top, FIELD.height - m) };
  return { x: FIELD.width - m, y: rollRange(rng, top, FIELD.height - m) };
}

/** Let new wolves in while the night is young and the quota is unfilled. */
export function spawnWolves(world, dt) {
  if (!isNight(world)) return;
  world.wolfTimer -= dt;
  const alive = world.wolves.length;
  if (world.wolfTimer > 0 || alive >= nightQuota(world.day)) return;
  world.wolfTimer = 4.5;
  const spot = edgeSpawn(world.rng);
  world.wolves.push({
    x: spot.x,
    y: spot.y,
    hp: WOLF.hp,
    biteTimer: 0,
    fleeing: 0,
    leaving: false,
    phase: world.rng() * Math.PI * 2,
  });
  if (alive === 0) pushToast(world, 'Something moves in the dark — stay near the fire');
}

/** One wolf, one step: circle the firelight, chase the keeper, or run home at dawn. */
function stepWolf(world, wolf, dt) {
  const keeper = world.keeper;
  if (wolf.fleeing > 0) wolf.fleeing -= dt;
  if (wolf.biteTimer > 0) wolf.biteTimer -= dt;
  wolf.phase += dt * 2.2;

  if (!isNight(world)) {
    // Dawn breaks: every wolf runs for the nearest edge and is gone.
    wolf.leaving = true;
  }
  const speed = Math.min(WOLF.speed + WOLF.speedPerDay * (world.day - 1), WOLF.maxSpeed);

  let tx;
  let ty;
  if (wolf.leaving) {
    tx = wolf.x < FIELD.width / 2 ? -40 : FIELD.width + 40;
    ty = wolf.y;
  } else if (wolf.fleeing > 0) {
    tx = wolf.x + (wolf.x - keeper.x);
    ty = wolf.y + (wolf.y - keeper.y);
  } else {
    const fire = nearestFire(world, keeper.x, keeper.y);
    const keeperLit =
      fire !== null && Math.hypot(fire.x - keeper.x, fire.y - keeper.y) < BUILD.campfire.light;
    const distToKeeper = Math.hypot(keeper.x - wolf.x, keeper.y - wolf.y);
    if (keeperLit && distToKeeper < WOLF.fireStandoff) {
      // Circle the light, looking for a way in.
      const angle = Math.atan2(wolf.y - keeper.y, wolf.x - keeper.x) + dt * 0.55;
      tx = keeper.x + Math.cos(angle) * WOLF.fireStandoff;
      ty = keeper.y + Math.sin(angle) * WOLF.fireStandoff * 0.8;
    } else {
      tx = keeper.x;
      ty = keeper.y;
    }
  }

  const dx = tx - wolf.x;
  const dy = ty - wolf.y;
  const dist = Math.hypot(dx, dy);
  if (dist > 0.01) {
    const step = speed * dt * (wolf.fleeing > 0 ? 1.6 : 1);
    wolf.x += (dx / dist) * Math.min(step, dist);
    wolf.y += (dy / dist) * Math.min(step, dist);
  }

  // Spikes bite back: a wolf that blunders onto a fence is hurt and shoved off it.
  for (const structure of world.structures) {
    if (structure.kind !== 'spikes') continue;
    const sx = structure.x - wolf.x;
    const sy = structure.y - wolf.y;
    const sdist = Math.hypot(sx, sy);
    if (sdist < 34 && structure.hp > 0) {
      structure.hp -= 1;
      wolf.hp -= SPIKE_DAMAGE;
      wolf.fleeing = 1.2;
      wolf.x -= (sx / Math.max(sdist, 1)) * 26;
      wolf.y -= (sy / Math.max(sdist, 1)) * 26;
    }
  }

  // The bite: close, cooldown spent, and the keeper out of the firelight.
  const fire = nearestFire(world, keeper.x, keeper.y);
  const keeperLit =
    fire !== null && Math.hypot(fire.x - keeper.x, fire.y - keeper.y) < BUILD.campfire.light;
  const biteDist = Math.hypot(keeper.x - wolf.x, keeper.y - wolf.y);
  if (
    !wolf.leaving &&
    wolf.fleeing <= 0 &&
    !keeperLit &&
    biteDist < WOLF.biteRange + KEEPER.radius &&
    wolf.biteTimer <= 0
  ) {
    wolf.biteTimer = WOLF.biteCooldown;
    world.health -= WOLF.bite;
    world.keeper.hurtTimer = KEEPER.hurtTime;
    pushToast(world, 'A wolf bites! Get to the firelight — or swing your lantern');
    if (world.health <= 0) {
      world.health = 0;
      world.over = true;
    }
  }
}

/** Move every wolf one step; drop the dead and the ones that ran away. */
export function updateWolves(world, dt) {
  for (let i = world.wolves.length - 1; i >= 0; i -= 1) {
    const wolf = world.wolves[i];
    stepWolf(world, wolf, dt);
    const gone =
      wolf.hp <= 0 ||
      wolf.x < -50 ||
      wolf.x > FIELD.width + 50 ||
      wolf.y < -50 ||
      wolf.y > FIELD.height + 50;
    if (gone) {
      if (wolf.hp <= 0) {
        world.stats.repelled += 1;
        pushToast(world, 'Driven off! The hollow is quiet — for now');
      }
      world.wolves.splice(i, 1);
    }
  }
  for (let i = world.structures.length - 1; i >= 0; i -= 1) {
    if (world.structures[i].kind === 'spikes' && world.structures[i].hp <= 0) {
      world.structures.splice(i, 1);
      pushToast(world, 'A spike fence broke under the wolves');
    }
  }
}
