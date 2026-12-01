// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the painter paints
// what is there. The game moves between four screens: title, play, paused and game
// over. A few short blips, synthesised in code, mark pickups, builds and bites.
//
// ?seed=N fixes the clearing, the wolves and the rain. ?shot=dawn|build|night|over
// (with &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './tuning.js';
import { createRng } from './rng.js';
import { createWorld, resetWorld, scoreOf } from './field.js';
import { build, eatBerry, gather, swingLantern } from './keeper.js';
import { stepWorld } from './sim.js';
import {
  PRESS_CONFIRM,
  PRESS_EAT,
  PRESS_FIRE,
  PRESS_GATHER,
  PRESS_PAUSE,
  PRESS_SPIKES,
  PRESS_SWING,
  createControls,
} from './controls.js';
import { createPainter, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './paint.js';
import { stageScene } from './scenes.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRng(seed));
const painter = createPainter(canvas);

/** Short synthesised blips; silent until the first gesture creates the context. */
let audio = null;
function blip(freq, length, gain) {
  try {
    if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') void audio.resume();
    const osc = audio.createOscillator();
    const amp = audio.createGain();
    osc.frequency.value = freq;
    osc.type = 'sine';
    amp.gain.setValueAtTime(gain, audio.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + length);
    osc.connect(amp);
    amp.connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + length);
  } catch {
    // Sound is garnish: a browser without audio still plays.
  }
}

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best run then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageScene(name, world);
  let painted = 0;
  function paint() {
    painter.draw(scene.screen, world, scene.best, world.elapsed);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const controls = createControls(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    resetWorld(world);
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Gather by day, keep the fire lit, survive the night.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    const days = Math.max(world.day - 1, 0);
    if (days > best) {
      best = days;
      saveBest(best);
    }
    announce(`The hollow claims another keeper. You lived ${days} days. Score ${scoreOf(world)}.`);
  }

  function handlePresses() {
    const presses = controls.takePresses();
    const click = controls.takeClick();
    if (click && screen === SCREEN_PLAY) {
      const fieldPoint = painter.toField(click.x, click.y);
      world.keeper.target = {
        x: Math.min(1280, Math.max(0, fieldPoint.x)),
        y: Math.min(720, Math.max(0, fieldPoint.y)),
      };
    }
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
      if (presses & (PRESS_CONFIRM | PRESS_SWING)) startGame();
      return;
    }
    if (screen === SCREEN_PAUSED) {
      if (presses & (PRESS_CONFIRM | PRESS_PAUSE | PRESS_SWING)) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    // SCREEN_PLAY.
    if (presses & PRESS_PAUSE) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }
    if (presses & PRESS_GATHER && gather(world)) blip(660, 0.08, 0.08);
    if (presses & PRESS_SWING && swingLantern(world) > 0) blip(220, 0.14, 0.1);
    if (presses & PRESS_FIRE && build(world, 'campfire')) blip(392, 0.2, 0.1);
    if (presses & PRESS_SPIKES && build(world, 'spikes')) blip(330, 0.2, 0.1);
    if (presses & PRESS_EAT && eatBerry(world)) blip(520, 0.12, 0.08);
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      // The title screen's backdrop: the clearing lives, nothing can hurt the keeper.
      stepWorld(world, STEP, { x: 0, y: 0 });
      world.health = 100;
      world.hunger = 100;
      return;
    }
    const healthBefore = world.health;
    stepWorld(world, STEP, controls.axis());
    // A click target reached beside a resource gathers it without another press.
    if (world.keeper.target === null && !world.keeper.moving) gather(world);
    if (world.health < healthBefore) blip(140, 0.2, 0.12);
    if (world.over) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handlePresses();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    painter.draw(screen, world, best, world.elapsed);
  }

  // Leaving the tab pauses a running game rather than letting wolves hunt unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Emberhold. Press Space or click to begin.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
