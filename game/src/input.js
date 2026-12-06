// input.js — keyboard + mouse state. One object, read by main.js each tick.
// Mouse click fires the mining laser toward the cursor; keys steer and scan.

import { KEYS, VIEW } from './config.js';

export function makeInput() {
  return {
    thrust: false,
    brake: false,
    left: false,
    right: false,
    scanHeld: false,
    fireQueued: false,
    fireMouse: false,
    mouseX: 0,
    mouseY: 0,
    mouseDown: false,
    // edge-triggered keys, consumed by main.js (true for one tick)
    pressed: new Set(),
  };
}

function codeIn(list, code) {
  return list.includes(code);
}

export function attachInput(input, canvas, onKey) {
  const down = (e) => {
    if (codeIn(KEYS.thrust, e.code)) input.thrust = true;
    if (codeIn(KEYS.brake, e.code)) input.brake = true;
    if (codeIn(KEYS.left, e.code)) input.left = true;
    if (codeIn(KEYS.right, e.code)) input.right = true;
    if (codeIn(KEYS.scan, e.code)) input.scanHeld = true;
    if (codeIn(KEYS.fire, e.code)) {
      input.fireQueued = true;
      input.fireMouse = false;
      e.preventDefault();
    }
    if (!e.repeat) {
      input.pressed.add(e.code);
      if (onKey) onKey(e.code);
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
  };
  const up = (e) => {
    if (codeIn(KEYS.thrust, e.code)) input.thrust = false;
    if (codeIn(KEYS.brake, e.code)) input.brake = false;
    if (codeIn(KEYS.left, e.code)) input.left = false;
    if (codeIn(KEYS.right, e.code)) input.right = false;
    if (codeIn(KEYS.scan, e.code)) input.scanHeld = false;
  };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseX = e.clientX - r.left;
    input.mouseY = e.clientY - r.top;
  });
  canvas.addEventListener('mousedown', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseX = e.clientX - r.left;
    input.mouseY = e.clientY - r.top;
    input.mouseDown = true;
    input.fireQueued = true;
    input.fireMouse = true;
  });
  window.addEventListener('mouseup', () => { input.mouseDown = false; });
  return () => {
    window.removeEventListener('keydown', down);
    window.removeEventListener('keyup', up);
  };
}

// Edge-triggered keys are consumed by main.js once per tick. They must be
// cleared on EVERY update — including the early-return path when the map or
// a panel is open — or a key pressed while the map is open fires stale the
// moment the map closes (e.g. R triggering a rescue a minute later).
export function clearPressed(input) {
  input.pressed.clear();
}

// Convert a mouse event to canvas-logical coordinates (1280x720 space),
// the one place the canvas-rect math lives instead of being duplicated in
// every click / mousemove handler.
export function logicalPoint(canvas, e) {
  const r = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - r.left) * (VIEW.width / r.width),
    y: (e.clientY - r.top) * (VIEW.height / r.height),
  };
}

// Convert a screen point to world coordinates through the camera.
export function screenToWorld(camera, sx, sy) {
  return { x: camera.x + sx, y: camera.y + sy };
}
