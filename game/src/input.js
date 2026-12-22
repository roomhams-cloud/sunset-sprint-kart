// Keyboard and pointer input for Sunset Sprint Kart.
// Held keys: steer (arrows / A D), gas (up / W), brake (down / S), drift (Shift).
// One-shot presses: use item (E or F), start/restart (Space or Enter), pause (P or Esc).
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_USE = 4;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const GAS = new Set(['ArrowUp', 'KeyW']);
const BRAKE = new Set(['ArrowDown', 'KeyS']);
const DRIFT = new Set(['ShiftLeft', 'ShiftRight']);
const USE = new Set(['KeyE', 'KeyF']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(target) {
  let left = false, right = false, gas = false, brake = false, drift = false;
  let actions = 0;
  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (GAS.has(event.code)) gas = true;
    else if (BRAKE.has(event.code)) brake = true;
    else if (DRIFT.has(event.code)) drift = true;
    else if (USE.has(event.code)) { if (!event.repeat) actions |= ACTION_USE; }
    else if (CONFIRM.has(event.code)) { if (!event.repeat) actions |= ACTION_CONFIRM; }
    else if (PAUSE.has(event.code)) { if (!event.repeat) actions |= ACTION_PAUSE; }
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (GAS.has(event.code)) gas = false;
    else if (BRAKE.has(event.code)) brake = false;
    else if (DRIFT.has(event.code)) drift = false;
  });
  window.addEventListener('blur', () => { left = right = gas = brake = drift = false; });
  target.addEventListener('pointerdown', () => { actions |= ACTION_CONFIRM; });
  return {
    direction() { return (right ? 1 : 0) - (left ? 1 : 0); },
    drive() { return { steer: (right ? 1 : 0) - (left ? 1 : 0), gas, brake, drift, use: false }; },
    takeActions() { const taken = actions; actions = 0; return taken; },
  };
}
