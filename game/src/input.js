// Keyboard and mouse input for Sky Harbor Run.
// Arrows / WASD steer, Shift and Ctrl (or W/S style throttle keys R/F) work
// the throttle, the mouse can drag to steer, and Enter/Space confirms.

export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  let mouseSteer = null;
  let dragging = false;

  function onKeyDown(event) {
    if (!event.repeat) pressed.add(event.code);
    keys.add(event.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
  }
  function onKeyUp(event) {
    keys.delete(event.code);
  }
  function onPointerDown(event) {
    dragging = true;
    mouseSteer = { x: event.clientX, y: event.clientY };
    pressed.add('Pointer');
  }
  function onPointerMove(event) {
    if (dragging) mouseSteer = { x: event.clientX, y: event.clientY };
  }
  function onPointerUp() {
    dragging = false;
    mouseSteer = null;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);

  return {
    /** Continuous flight controls sampled by the simulation each step. */
    axes() {
      let pitch = 0;
      let roll = 0;
      let throttleDelta = 0;
      if (keys.has('ArrowUp') || keys.has('KeyW')) pitch += 1;
      if (keys.has('ArrowDown') || keys.has('KeyS')) pitch -= 1;
      if (keys.has('ArrowLeft') || keys.has('KeyA')) roll -= 1;
      if (keys.has('ArrowRight') || keys.has('KeyD')) roll += 1;
      if (keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('KeyR')) throttleDelta += 1;
      if (keys.has('ControlLeft') || keys.has('KeyF')) throttleDelta -= 1;
      if (dragging && mouseSteer) {
        const rect = canvas.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        roll += Math.max(-1, Math.min(1, (mouseSteer.x - cx) / (rect.width * 0.22)));
        pitch += Math.max(-1, Math.min(1, (cy - mouseSteer.y) / (rect.height * 0.22)));
      }
      return { pitch, roll, throttleDelta };
    },
    /** True once for a fresh press of the named action; consumes the press. */
    take(action) {
      const codes = action === ACTION_CONFIRM
        ? ['Enter', 'Space', 'Pointer']
        : ['KeyP', 'Escape'];
      for (const code of codes) {
        if (pressed.has(code)) {
          pressed.delete(code);
          return true;
        }
      }
      return false;
    },
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    },
  };
}
