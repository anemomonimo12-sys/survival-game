// The keeper: walking, gathering, building, eating and swinging the lantern.
// Every action reads and writes the world; nothing here draws anything.

import { BUILD, FIELD, KEEPER, RESOURCE, Vitals } from './tuning.js';
import { addStructure, nearestFire, nearestResource, pushToast } from './field.js';

/** Clamp a point inside the clearing, below the horizon. */
function clampToField(x, y) {
  return {
    x: Math.min(FIELD.width - KEEPER.radius, Math.max(KEEPER.radius, x)),
    y: Math.min(FIELD.height - KEEPER.radius, Math.max(FIELD.groundTop + KEEPER.radius, y)),
  };
}

/** Walk the keeper by (dx, dy) for one step; returns true while actually moving. */
export function walkKeeper(world, dx, dy, dt) {
  const keeper = world.keeper;
  const len = Math.hypot(dx, dy);
  if (len < 0.001) {
    keeper.moving = false;
    return false;
  }
  const nx = keeper.x + (dx / len) * KEEPER.speed * dt;
  const ny = keeper.y + (dy / len) * KEEPER.speed * dt;
  const clamped = clampToField(nx, ny);
  keeper.x = clamped.x;
  keeper.y = clamped.y;
  keeper.facing = dx < -0.01 ? -1 : dx > 0.01 ? 1 : keeper.facing;
  keeper.moving = true;
  return true;
}

/** Walk toward the keeper's click target, if one is set; true while moving. */
export function walkToTarget(world, dt) {
  const keeper = world.keeper;
  if (!keeper.target) return false;
  const dx = keeper.target.x - keeper.x;
  const dy = keeper.target.y - keeper.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 8) {
    keeper.target = null;
    keeper.moving = false;
    return false;
  }
  return walkKeeper(world, dx, dy, dt);
}

/** Take one swing at the nearest resource in reach. Returns what was gathered, if anything. */
export function gather(world) {
  const keeper = world.keeper;
  if (keeper.gatherTimer > 0) return null;
  const resource = nearestResource(world, keeper.x, keeper.y, KEEPER.gatherReach);
  if (!resource) return null;
  keeper.gatherTimer = 0.45;
  resource.hits -= 1;
  const spec = RESOURCE[resource.kind];
  for (const [item, amount] of Object.entries(spec.yield)) {
    world.inv[item] += amount;
  }
  world.stats.gathered += 1;
  if (resource.hits <= 0) {
    pushToast(world, `The ${spec.label} is spent — it will grow back at dawn`);
  }
  return { kind: resource.kind, x: resource.x, y: resource.y };
}

/** Swing the lantern: wolves in front of the keeper take damage and are shoved back. */
export function swingLantern(world) {
  const keeper = world.keeper;
  if (keeper.swingTimer > 0) return 0;
  keeper.swingTimer = KEEPER.swingTime;
  let hits = 0;
  for (const wolf of world.wolves) {
    const dx = wolf.x - keeper.x;
    const dy = wolf.y - keeper.y;
    const dist = Math.hypot(dx, dy);
    if (dist > KEEPER.swingReach) continue;
    const facing = Math.sign(dx) || keeper.facing;
    if (facing !== keeper.facing && dist > 34) continue;
    wolf.hp -= KEEPER.swingDamage;
    const push = 190;
    wolf.x += (dx / Math.max(dist, 1)) * push * 0.12;
    wolf.y += (dy / Math.max(dist, 1)) * push * 0.12;
    wolf.fleeing = 1.4;
    hits += 1;
  }
  return hits;
}

/** The inventory items a cost is charged in. */
const COST_ITEMS = ['wood', 'stone', 'berry'];

/** Can the keeper afford `kind` right now? */
export function canBuild(world, kind) {
  const cost = BUILD[kind];
  return COST_ITEMS.every((item) => (cost[item] ?? 0) <= (world.inv[item] ?? 0));
}

/** Build `kind` beside the keeper. Returns the structure, or null when unaffordable. */
export function build(world, kind) {
  if (!canBuild(world, kind)) return null;
  const cost = BUILD[kind];
  for (const item of COST_ITEMS) {
    world.inv[item] -= cost[item] ?? 0;
  }
  const keeper = world.keeper;
  const ahead = keeper.facing * 46;
  const spot = clampToField(keeper.x + ahead, keeper.y + 26);
  const structure = addStructure(world, kind, spot.x, spot.y);
  world.stats.built += 1;
  pushToast(world, kind === 'campfire' ? 'Campfire lit — its light keeps the wolves back' : 'Spike fence raised');
  return structure;
}

/** Eat one berry, if any are carried. Returns true when one was eaten. */
export function eatBerry(world) {
  if (world.inv.berry <= 0) return false;
  world.inv.berry -= 1;
  world.hunger = Math.min(Vitals.maxHunger, world.hunger + Vitals.berryHunger);
  world.health = Math.min(Vitals.maxHealth, world.health + Vitals.berryHealth);
  pushToast(world, 'Ate a berry — sweet, and a little strength');
  return true;
}

/** Hunger, warmth and starvation, ticked once a step. */
export function tickVitals(world, dt) {
  const keeper = world.keeper;
  if (keeper.gatherTimer > 0) keeper.gatherTimer -= dt;
  if (keeper.swingTimer > 0) keeper.swingTimer -= dt;
  if (keeper.hurtTimer > 0) keeper.hurtTimer -= dt;

  let drain = Vitals.hungerDrain + (world.rain ? Vitals.rainDrain : 0);
  world.hunger = Math.max(0, world.hunger - drain * dt);

  const fire = nearestFire(world, keeper.x, keeper.y);
  const warm = fire !== null && Math.hypot(fire.x - keeper.x, fire.y - keeper.y) < BUILD.campfire.light;
  if (world.hunger <= 0) {
    world.health -= Vitals.starveRate * dt;
  } else if (warm && world.health < Vitals.maxHealth) {
    world.health = Math.min(Vitals.maxHealth, world.health + Vitals.firesideRegen * dt);
  }
  if (world.health <= 0) {
    world.health = 0;
    world.over = true;
  }
}
