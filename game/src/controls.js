// Keyboard and pointer input. Held keys give a steering direction; one-shot presses
// (gather, swing, build, eat, pause) are queued as flags and taken once by the loop,
// so a press between two frames is never lost and never counted twice.

export const PRESS_GATHER = 1;
export const PRESS_SWING = 2;
export const PRESS_FIRE = 4;
export const PRESS_SPIKES = 8;
export const PRESS_EAT = 16;
export const PRESS_CONFIRM = 32;
export const PRESS_PAUSE = 64;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const GATHER = new Set(['KeyE']);
const SWING = new Set(['Space']);
const FIRE = new Set(['KeyB']);
const SPIKES = new Set(['KeyV']);
const EAT = new Set(['KeyQ']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createControls(canvas) {
  let up = false;
  let down = false;
  let left = false;
  let right = false;
  let presses = 0;
  let click = null;

  function keyDown(event) {
    if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (GATHER.has(event.code)) {
      if (!event.repeat) presses |= PRESS_GATHER;
    } else if (SWING.has(event.code)) {
      if (!event.repeat) presses |= PRESS_SWING;
    } else if (FIRE.has(event.code)) {
      if (!event.repeat) presses |= PRESS_FIRE;
    } else if (SPIKES.has(event.code)) {
      if (!event.repeat) presses |= PRESS_SPIKES;
    } else if (EAT.has(event.code)) {
      if (!event.repeat) presses |= PRESS_EAT;
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) presses |= PRESS_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) presses |= PRESS_PAUSE;
    } else return;
    event.preventDefault();
  }

  function keyUp(event) {
    if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
  }

  function loseKeys() {
    up = false;
    down = false;
    left = false;
    right = false;
  }

  // A click is a walk order: the keeper heads for the point under the pointer.
  // Stored in CSS pixels relative to the canvas; the loop turns it into field
  // coordinates with the painter's scale, since the field is letterboxed.
  function pointerDown(event) {
    const rect = canvas.getBoundingClientRect();
    click = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    presses |= PRESS_CONFIRM;
  }

  window.addEventListener('keydown', keyDown);
  window.addEventListener('keyup', keyUp);
  // A key released while the tab is hidden never sends keyup: let go of everything.
  window.addEventListener('blur', loseKeys);
  canvas.addEventListener('pointerdown', pointerDown);

  return {
    /** The steering direction from held keys, as (x, y). */
    axis() {
      return { x: (right ? 1 : 0) - (left ? 1 : 0), y: (down ? 1 : 0) - (up ? 1 : 0) };
    },
    /** The one-shot presses since the last call, as PRESS_* flags. */
    takePresses() {
      const taken = presses;
      presses = 0;
      return taken;
    },
    /** The latest click point in CSS pixels relative to the canvas, or null; taking it clears it. */
    takeClick() {
      const taken = click;
      click = null;
      return taken;
    },
  };
}
