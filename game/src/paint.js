// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 clearing is scaled to fit the window and centred. Flat shapes and canvas
// text, one art style for the world and the HUD alike. Nothing here changes the world,
// except the drifting particles it owns.

import { BUILD, FIELD, FONT, KEEPER, PALETTE, Vitals, WOLF } from './tuning.js';
import { blendHex, darkness, isNight, phaseName, skyArc } from './clock.js';
import { createRng, rollRange } from './rng.js';
import { scoreOf } from './field.js';

/** The wolf's tail is a shade darker than its body. */
const WOLF_TAIL = '#3f4654';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const HUD_TOP = 12;
const BAR_WIDTH = 210;
const BAR_HEIGHT = 16;

export function createPainter(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0, dpr: 1 };
  const decorRng = createRng(20261130);
  const grass = [];
  for (let i = 0; i < 90; i += 1) {
    grass.push({ x: rollRange(decorRng, 20, FIELD.width - 20), y: rollRange(decorRng, FIELD.groundTop + 24, FIELD.height - 16) });
  }
  const stars = [];
  for (let i = 0; i < 70; i += 1) {
    stars.push({ x: rollRange(decorRng, 0, FIELD.width), y: rollRange(decorRng, 0, FIELD.groundTop - 8), r: rollRange(decorRng, 0.6, 1.8) });
  }
  const fonts = new Map();

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * dpr);
    const height = Math.round(window.innerHeight * dpr);
    canvas.width = width;
    canvas.height = height;
    view.dpr = dpr;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }
  window.addEventListener('resize', resize);
  resize();

  function text(value, x, y, size, color, align = 'left') {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    ctx.font = fonts.get(size);
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(value, x, y);
  }

  function bar(x, y, width, height, fraction, fill, label) {
    ctx.fillStyle = PALETTE.barBack;
    ctx.fillRect(x, y, width, height);
    ctx.fillStyle = fill;
    ctx.fillRect(x + 1, y + 1, Math.max(0, (width - 2) * Math.min(1, Math.max(0, fraction))), height - 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, width, height);
    text(label, x + width / 2, y + height - 4, 11, '#fff', 'center');
  }

  function drawSky(world, time) {
    const dark = darkness(world);
    const dusk = world.clock >= 46 && world.clock < 56 ? 1 : 0;
    const top = blendHex(blendHex(PALETTE.daySkyTop, PALETTE.duskSkyTop, dusk), PALETTE.nightSkyTop, dark);
    const bottom = blendHex(blendHex(PALETTE.daySkyBottom, PALETTE.duskSkyBottom, dusk), PALETTE.nightSkyBottom, dark);
    const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, top);
    grad.addColorStop(1, bottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);

    // Sun by day, moon by night, riding the same arc.
    const arc = skyArc(world);
    const sx = 90 + arc * (FIELD.width - 180);
    const sy = 120 - Math.sin(arc * Math.PI) * 70;
    if (dark < 0.9) {
      ctx.fillStyle = '#ffd94d';
      ctx.beginPath();
      ctx.arc(sx, sy, 30, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 217, 77, 0.25)';
      ctx.beginPath();
      ctx.arc(sx, sy, 44, 0, Math.PI * 2);
      ctx.fill();
    }
    if (dark > 0.25) {
      ctx.globalAlpha = Math.min(1, (dark - 0.25) * 2);
      ctx.fillStyle = '#e8ecf4';
      ctx.beginPath();
      ctx.arc(sx, sy, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#b9c2d4';
      ctx.beginPath();
      ctx.arc(sx - 7, sy - 4, 5, 0, Math.PI * 2);
      ctx.arc(sx + 6, sy + 7, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      for (const star of stars) {
        ctx.globalAlpha = 0.35 + 0.65 * Math.abs(Math.sin(time * 0.7 + star.x));
        ctx.beginPath();
        ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    // Ground, from the horizon down.
    const ground = blendHex(blendHex(PALETTE.groundDay, PALETTE.groundDusk, dusk), PALETTE.groundNight, dark);
    ctx.fillStyle = ground;
    ctx.fillRect(0, FIELD.groundTop, FIELD.width, FIELD.height - FIELD.groundTop);
    ctx.fillStyle = blendHex(ground, '#000000', 0.12);
    ctx.fillRect(0, FIELD.groundTop, FIELD.width, 6);
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 2;
    for (const tuft of grass) {
      ctx.beginPath();
      ctx.moveTo(tuft.x - 4, tuft.y);
      ctx.lineTo(tuft.x, tuft.y - 7);
      ctx.lineTo(tuft.x + 4, tuft.y);
      ctx.stroke();
    }
  }

  function drawResource(resource, time) {
    const sway = Math.sin(time * 1.3 + resource.sway) * 2;
    const spent = resource.hits <= 0;
    if (resource.kind === 'pine') {
      ctx.fillStyle = PALETTE.trunk;
      ctx.fillRect(resource.x - 5, resource.y - 14, 10, 16);
      if (spent) {
        ctx.fillStyle = '#7a5c3e';
        ctx.fillRect(resource.x - 8, resource.y - 6, 16, 8);
        return;
      }
      ctx.fillStyle = PALETTE.pineDark;
      ctx.beginPath();
      ctx.moveTo(resource.x + sway - 26, resource.y - 12);
      ctx.lineTo(resource.x + sway, resource.y - 62);
      ctx.lineTo(resource.x + sway + 26, resource.y - 12);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = PALETTE.pine;
      ctx.beginPath();
      ctx.moveTo(resource.x + sway - 20, resource.y - 26);
      ctx.lineTo(resource.x + sway, resource.y - 66);
      ctx.lineTo(resource.x + sway + 20, resource.y - 26);
      ctx.closePath();
      ctx.fill();
    } else if (resource.kind === 'boulder') {
      ctx.fillStyle = PALETTE.rockDark;
      ctx.beginPath();
      ctx.moveTo(resource.x - 24, resource.y + 2);
      ctx.lineTo(resource.x - 12, resource.y - 22);
      ctx.lineTo(resource.x + 10, resource.y - 24);
      ctx.lineTo(resource.x + 24, resource.y + 2);
      ctx.closePath();
      ctx.fill();
      if (!spent) {
        ctx.fillStyle = PALETTE.rock;
        ctx.beginPath();
        ctx.moveTo(resource.x - 18, resource.y);
        ctx.lineTo(resource.x - 9, resource.y - 16);
        ctx.lineTo(resource.x + 8, resource.y - 18);
        ctx.lineTo(resource.x + 18, resource.y);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      // Bramble bush: low and round, red berries while it still bears.
      ctx.fillStyle = PALETTE.berryBush;
      ctx.beginPath();
      ctx.arc(resource.x - 12, resource.y - 6, 13, 0, Math.PI * 2);
      ctx.arc(resource.x + 10, resource.y - 8, 14, 0, Math.PI * 2);
      ctx.arc(resource.x, resource.y - 16, 12, 0, Math.PI * 2);
      ctx.fill();
      if (!spent) {
        ctx.fillStyle = PALETTE.berry;
        for (const [ox, oy] of [[-14, -8], [8, -14], [2, -4], [14, -4], [-4, -18]]) {
          ctx.beginPath();
          ctx.arc(resource.x + ox, resource.y + oy, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    // Hits left, as small notches under the resource.
    if (!spent) {
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      for (let i = 0; i < resource.hits; i += 1) {
        ctx.fillRect(resource.x - 12 + i * 9, resource.y + 8, 6, 3);
      }
    }
  }

  function drawCampfire(structure, time) {
    const flick = Math.sin(time * 9 + structure.x) * 3 + Math.sin(time * 23) * 2;
    // Warm light pool on the ground.
    const glow = ctx.createRadialGradient(structure.x, structure.y, 8, structure.x, structure.y, BUILD.campfire.light);
    glow.addColorStop(0, 'rgba(255, 190, 80, 0.30)');
    glow.addColorStop(1, 'rgba(255, 190, 80, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(structure.x, structure.y, BUILD.campfire.light, 0, Math.PI * 2);
    ctx.fill();
    // Stone ring.
    ctx.fillStyle = PALETTE.rockDark;
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(structure.x + Math.cos(a) * 17, structure.y + Math.sin(a) * 9, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Logs.
    ctx.strokeStyle = '#5d3a22';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(structure.x - 12, structure.y + 2);
    ctx.lineTo(structure.x + 12, structure.y - 2);
    ctx.moveTo(structure.x - 12, structure.y - 2);
    ctx.lineTo(structure.x + 12, structure.y + 2);
    ctx.stroke();
    // Flame.
    ctx.fillStyle = PALETTE.fireEdge;
    ctx.beginPath();
    ctx.moveTo(structure.x - 9, structure.y - 2);
    ctx.quadraticCurveTo(structure.x + flick, structure.y - 30, structure.x + 9, structure.y - 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.fireCore;
    ctx.beginPath();
    ctx.moveTo(structure.x - 5, structure.y - 2);
    ctx.quadraticCurveTo(structure.x + flick * 0.6, structure.y - 19, structure.x + 5, structure.y - 2);
    ctx.closePath();
    ctx.fill();
  }

  function drawSpikes(structure) {
    ctx.fillStyle = '#8a6f4d';
    ctx.fillRect(structure.x - 20, structure.y - 2, 40, 5);
    ctx.fillStyle = PALETTE.spike;
    for (let i = 0; i < 5; i += 1) {
      const x = structure.x - 18 + i * 9;
      ctx.beginPath();
      ctx.moveTo(x - 4, structure.y - 2);
      ctx.lineTo(x, structure.y - 20 - (i % 2) * 4);
      ctx.lineTo(x + 4, structure.y - 2);
      ctx.closePath();
      ctx.fill();
    }
    // Hits left.
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    for (let i = 0; i < structure.hp; i += 1) {
      ctx.fillRect(structure.x - 12 + i * 9, structure.y + 6, 6, 3);
    }
  }

  function drawKeeper(world, time) {
    const keeper = world.keeper;
    const bob = keeper.moving ? Math.sin(time * 11) * 2 : Math.sin(time * 2) * 1;
    const hurt = keeper.hurtTimer > 0 && Math.floor(time * 14) % 2 === 0;
    ctx.save();
    ctx.translate(keeper.x, keeper.y + bob * 0.4);
    if (hurt) ctx.globalAlpha = 0.45;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 4, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Cloak.
    ctx.fillStyle = PALETTE.keeperCloak;
    ctx.beginPath();
    ctx.moveTo(-11, 4);
    ctx.quadraticCurveTo(-13, -16, 0, -18);
    ctx.quadraticCurveTo(13, -16, 11, 4);
    ctx.closePath();
    ctx.fill();
    // Hood.
    ctx.fillStyle = PALETTE.keeperHood;
    ctx.beginPath();
    ctx.arc(0, -20, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f4ead8';
    ctx.beginPath();
    ctx.arc(keeper.facing * 3, -21, 4.5, 0, Math.PI * 2);
    ctx.fill();
    // Lantern, held out on the facing side.
    const lx = keeper.facing * 18;
    ctx.strokeStyle = '#5d3a22';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(keeper.facing * 8, -8);
    ctx.lineTo(lx, -10);
    ctx.stroke();
    ctx.fillStyle = PALETTE.lantern;
    ctx.beginPath();
    ctx.arc(lx, -6, 5, 0, Math.PI * 2);
    ctx.fill();
    const lampGlow = ctx.createRadialGradient(lx, -6, 2, lx, -6, 34);
    lampGlow.addColorStop(0, 'rgba(255, 217, 122, 0.35)');
    lampGlow.addColorStop(1, 'rgba(255, 217, 122, 0)');
    ctx.fillStyle = lampGlow;
    ctx.beginPath();
    ctx.arc(lx, -6, 34, 0, Math.PI * 2);
    ctx.fill();
    // Lantern swing arc.
    if (keeper.swingTimer > 0) {
      const progress = 1 - keeper.swingTimer / KEEPER.swingTime;
      ctx.strokeStyle = 'rgba(255, 217, 122, 0.85)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, -8, KEEPER.swingReach * 0.7, -0.9 + progress * 1.8, 0.2 + progress * 1.8);
      ctx.stroke();
    }
    // Gather chop flash.
    if (keeper.gatherTimer > 0.2) {
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(keeper.facing * 14, -24);
      ctx.lineTo(keeper.facing * 26, -34);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawWolf(world, wolf, time) {
    const bob = Math.sin(time * 8 + wolf.phase) * 1.5;
    ctx.save();
    ctx.translate(wolf.x, wolf.y + bob * 0.3);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 4, 15, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    // Tail.
    ctx.strokeStyle = WOLF_TAIL;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-14, -8);
    ctx.quadraticCurveTo(-24, -14 + bob, -20, -4);
    ctx.stroke();
    // Body.
    ctx.fillStyle = PALETTE.wolf;
    ctx.beginPath();
    ctx.ellipse(0, -8, 17, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    // Head, facing the keeper.
    const facing = world.keeper.x >= wolf.x ? 1 : -1;
    ctx.beginPath();
    ctx.arc(facing * 15, -14, 8, 0, Math.PI * 2);
    ctx.fill();
    // Ears.
    ctx.beginPath();
    ctx.moveTo(facing * 10, -20);
    ctx.lineTo(facing * 12, -28);
    ctx.lineTo(facing * 16, -20);
    ctx.closePath();
    ctx.fill();
    // Eyes.
    ctx.fillStyle = PALETTE.wolfEye;
    ctx.beginPath();
    ctx.arc(facing * 18, -15, 1.8, 0, Math.PI * 2);
    ctx.fill();
    // Hurt flash.
    if (wolf.hp < WOLF.hp) {
      ctx.fillStyle = 'rgba(229, 83, 75, 0.55)';
      ctx.fillRect(-18, -30, 36 * (wolf.hp / WOLF.hp), 3);
    }
    ctx.restore();
  }

  function drawParticles(world, time) {
    const dark = darkness(world);
    // Embers rising from each campfire.
    for (const structure of world.structures) {
      if (structure.kind !== 'campfire') continue;
      for (let i = 0; i < 6; i += 1) {
        const cycle = (time * 0.7 + i / 6 + structure.x * 0.01) % 1;
        const ex = structure.x + Math.sin(i * 7 + time * 2) * 8;
        const ey = structure.y - 6 - cycle * 46;
        ctx.globalAlpha = 0.9 * (1 - cycle);
        ctx.fillStyle = '#ffcf5c';
        ctx.beginPath();
        ctx.arc(ex, ey, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    // Rain.
    if (world.rain) {
      ctx.strokeStyle = 'rgba(180, 200, 230, 0.5)';
      ctx.lineWidth = 1;
      for (const drop of world.rainDrops) {
        ctx.beginPath();
        ctx.moveTo(drop.x, drop.y);
        ctx.lineTo(drop.x - 4, drop.y + 14);
        ctx.stroke();
      }
    }
    // Fireflies after dark.
    if (dark > 0.5) {
      for (const fly of world.fireflies) {
        const glow = 0.4 + 0.6 * Math.abs(Math.sin(time * 1.5 + fly.phase));
        ctx.globalAlpha = glow * dark;
        ctx.fillStyle = '#d8ff9a';
        ctx.beginPath();
        ctx.arc(fly.x, fly.y, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  // The night shade is painted on a scratch canvas first: the lantern and the
  // campfires punch holes in the dark there, so the world underneath is never erased.
  const shade = document.createElement('canvas');
  shade.width = FIELD.width;
  shade.height = FIELD.height;
  const shadeCtx = shade.getContext('2d');

  function drawNightShade(world) {
    const dark = darkness(world);
    if (dark <= 0) return;
    shadeCtx.clearRect(0, 0, FIELD.width, FIELD.height);
    shadeCtx.fillStyle = `rgba(6, 8, 20, ${0.62 * dark})`;
    shadeCtx.fillRect(0, 0, FIELD.width, FIELD.height);
    shadeCtx.globalCompositeOperation = 'destination-out';
    const keeper = world.keeper;
    const lamp = shadeCtx.createRadialGradient(keeper.x, keeper.y - 8, 10, keeper.x, keeper.y - 8, 120);
    lamp.addColorStop(0, 'rgba(0,0,0,1)');
    lamp.addColorStop(1, 'rgba(0,0,0,0)');
    shadeCtx.fillStyle = lamp;
    shadeCtx.beginPath();
    shadeCtx.arc(keeper.x, keeper.y - 8, 120, 0, Math.PI * 2);
    shadeCtx.fill();
    for (const structure of world.structures) {
      if (structure.kind !== 'campfire') continue;
      const glow = shadeCtx.createRadialGradient(structure.x, structure.y, 10, structure.x, structure.y, BUILD.campfire.light);
      glow.addColorStop(0, 'rgba(0,0,0,1)');
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      shadeCtx.fillStyle = glow;
      shadeCtx.beginPath();
      shadeCtx.arc(structure.x, structure.y, BUILD.campfire.light, 0, Math.PI * 2);
      shadeCtx.fill();
    }
    shadeCtx.globalCompositeOperation = 'source-over';
    ctx.drawImage(shade, 0, 0);
  }

  function drawHud(world, best) {
    // Top panel.
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 0, FIELD.width, 64);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 64.5);
    ctx.lineTo(FIELD.width, 64.5);
    ctx.stroke();

    // Day, phase and the sun/moon dial.
    text(`Day ${world.day}`, 16, 28, 20, PALETTE.text);
    text(phaseName(world), 16, 50, 13, PALETTE.muted);
    const dialX = 150;
    const dialY = 32;
    ctx.strokeStyle = PALETTE.muted;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(dialX, dialY, 18, Math.PI, 0);
    ctx.stroke();
    const arc = skyArc(world);
    const ox = dialX + Math.cos(Math.PI + arc * Math.PI) * 18;
    const oy = dialY - Math.sin(arc * Math.PI) * 18;
    ctx.fillStyle = isNight(world) ? '#e8ecf4' : '#ffd94d';
    ctx.beginPath();
    ctx.arc(ox, oy, 7, 0, Math.PI * 2);
    ctx.fill();
    if (world.rain) text('Rain', dialX + 30, 36, 13, '#aebfe0');

    // Health and hunger bars.
    bar(240, 14, BAR_WIDTH, BAR_HEIGHT, world.health / Vitals.maxHealth, PALETTE.health, `Health ${Math.ceil(world.health)}`);
    bar(240, 38, BAR_WIDTH, BAR_HEIGHT, world.hunger / Vitals.maxHunger, PALETTE.hunger, `Hunger ${Math.ceil(world.hunger)}`);

    // Inventory slots, top right.
    const slots = [
      ['Wood', world.inv.wood, '#a9743f'],
      ['Stone', world.inv.stone, '#8d9299'],
      ['Berry', world.inv.berry, '#c0392b'],
    ];
    let sx = FIELD.width - 16 - slots.length * 92;
    for (const [name, count, color] of slots) {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.fillRect(sx, 12, 84, 40);
      ctx.strokeStyle = PALETTE.panelEdge;
      ctx.strokeRect(sx + 0.5, 12.5, 84, 40);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(sx + 16, 32, 8, 0, Math.PI * 2);
      ctx.fill();
      text(name, sx + 30, 28, 12, PALETTE.muted);
      text(String(count), sx + 30, 46, 17, PALETTE.text);
      sx += 92;
    }

    // Build hints, under the bars when affordable.
    const hints = [];
    if (world.inv.wood >= BUILD.campfire.wood && world.inv.stone >= BUILD.campfire.stone) {
      hints.push('[B] Campfire (5 wood, 3 stone)');
    }
    if (world.inv.wood >= BUILD.spikes.wood) hints.push('[V] Spikes (4 wood)');
    if (world.inv.berry > 0) hints.push('[Q] Eat berry');
    if (hints.length > 0) text(hints.join('   '), 240, 62, 12, '#ffd97a');

    // Toasts, centre top under the panel, dark-backed so they read on any sky.
    let ty = 92;
    for (const toast of world.toasts) {
      ctx.globalAlpha = Math.min(1, toast.left);
      text(toast.text, FIELD.width / 2 + 1, ty + 1, 14, 'rgba(10, 12, 18, 0.85)', 'center');
      text(toast.text, FIELD.width / 2, ty, 14, PALETTE.text, 'center');
      ctx.globalAlpha = 1;
      ty += 22;
    }

    // Bottom help line.
    text(
      'WASD / arrows move · click to walk · E gather · Space swing lantern · B campfire · V spikes · Q eat · P pause',
      FIELD.width / 2,
      FIELD.height - 10,
      12,
      'rgba(244, 234, 216, 0.75)',
      'center',
    );
    if (best > 0) text(`Best: ${best} day${best === 1 ? '' : 's'}`, FIELD.width - 16, FIELD.height - 10, 12, PALETTE.muted, 'right');
  }

  function drawPanel(lines, prompt) {
    const width = 640;
    const height = 150 + lines.length * 30;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    ctx.fillStyle = 'rgba(8, 10, 16, 0.82)';
    ctx.fillRect(x, y, width, height);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, width - 2, height - 2);
    let ly = y + 52;
    for (const line of lines) {
      text(line.text, FIELD.width / 2, ly, line.size, line.color, 'center');
      ly += line.size + 12;
    }
    text(prompt, FIELD.width / 2, y + height - 26, 15, '#ffd97a', 'center');
  }

  function draw(screen, world, best, time) {
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.fillStyle = '#0b1026';
    ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);
    ctx.setTransform(view.dpr * view.scale, 0, 0, view.dpr * view.scale, view.dpr * view.x, view.dpr * view.y);
    drawSky(world, time);
    for (const resource of world.resources) drawResource(resource, time);
    for (const structure of world.structures) {
      if (structure.kind === 'campfire') drawCampfire(structure, time);
      else drawSpikes(structure);
    }
    // Sort walkers by height so nearer ones overlap farther ones.
    const walkers = [
      ...world.wolves.map((wolf) => ({ y: wolf.y, draw: () => drawWolf(world, wolf, time) })),
      { y: world.keeper.y, draw: () => drawKeeper(world, time) },
    ].sort((a, b) => a.y - b.y);
    for (const walker of walkers) walker.draw();
    drawParticles(world, time);
    drawNightShade(world);
    if (screen === SCREEN_TITLE) {
      ctx.fillStyle = 'rgba(6, 8, 20, 0.45)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      drawPanel(
        [
          { text: 'EMBERHOLD', size: 44, color: '#ffd97a' },
          { text: 'A small survival game in a clearing that forgets the sun', size: 16, color: PALETTE.text },
          { text: 'Gather wood, stone and berries by day. Build a campfire before dark.', size: 14, color: PALETTE.muted },
          { text: 'Wolves hunt at night — the firelight is the only safe ground.', size: 14, color: PALETTE.muted },
        ],
        'Press Space or click to begin',
      );
    } else if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(6, 8, 20, 0.5)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      drawPanel([{ text: 'Paused', size: 34, color: PALETTE.text }], 'Press P or Space to keep going');
    } else if (screen === SCREEN_OVER) {
      ctx.fillStyle = 'rgba(6, 8, 20, 0.55)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      const lived = world.day - 1;
      const livedText = lived === 0 ? 'You fell on the first night' : `You lived ${lived} day${lived === 1 ? '' : 's'}`;
      drawPanel(
        [
          { text: 'The hollow claims another keeper', size: 28, color: PALETTE.text },
          { text: `${livedText} · gathered ${world.stats.gathered} · built ${world.stats.built} · drove off ${world.stats.repelled} wolves`, size: 15, color: PALETTE.muted },
          { text: `Score ${scoreOf(world)}   ·   Best ${best} day${best === 1 ? '' : 's'}`, size: 16, color: '#ffd97a' },
        ],
        'Press Space or click to try again',
      );
    }
    if (screen !== SCREEN_TITLE) drawHud(world, best);
  }

  /** Turn a click in CSS pixels relative to the canvas into field coordinates. */
  function toField(cssX, cssY) {
    return {
      x: (cssX * view.dpr - view.x) / view.scale,
      y: (cssY * view.dpr - view.y) / view.scale,
    };
  }

  return { draw, resize, toField };
}
