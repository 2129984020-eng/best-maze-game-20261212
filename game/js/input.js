// Keyboard, mouse, touch-swipe and on-screen D-pad input.
// Callbacks: onDirection(name, isDown), onTileClick(offsetX, offsetY),
// onPause(), onAnyGesture() (used to unlock audio).
const KEY_TO_DIRECTION = {
  ArrowUp: 'north', KeyW: 'north',
  ArrowRight: 'east', KeyD: 'east',
  ArrowDown: 'south', KeyS: 'south',
  ArrowLeft: 'west', KeyA: 'west',
};

export function bindInput(canvas, callbacks) {
  window.addEventListener('keydown', (event) => {
    callbacks.onAnyGesture();
    if (event.code === 'KeyP' || event.code === 'Escape') {
      callbacks.onPause();
      return;
    }
    const dir = KEY_TO_DIRECTION[event.code];
    if (dir) {
      event.preventDefault();
      if (!event.repeat) callbacks.onDirection(dir, true);
    }
  });
  window.addEventListener('keyup', (event) => {
    const dir = KEY_TO_DIRECTION[event.code];
    if (dir) callbacks.onDirection(dir, false);
  });

  canvas.addEventListener('pointerdown', (event) => {
    callbacks.onAnyGesture();
    const rect = canvas.getBoundingClientRect();
    callbacks.onTileClick(event.clientX - rect.left, event.clientY - rect.top);
  });

  let touchStart = null;
  canvas.addEventListener('touchstart', (event) => {
    callbacks.onAnyGesture();
    const t = event.changedTouches[0];
    touchStart = { x: t.clientX, y: t.clientY };
  }, { passive: true });
  canvas.addEventListener('touchend', (event) => {
    if (!touchStart) return;
    const t = event.changedTouches[0];
    const dx = t.clientX - touchStart.x;
    const dy = t.clientY - touchStart.y;
    touchStart = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'east' : 'west') : (dy > 0 ? 'south' : 'north');
    callbacks.onDirection(dir, true);
    setTimeout(() => callbacks.onDirection(dir, false), 180);
  }, { passive: true });

  document.querySelectorAll('[data-dir]').forEach((button) => {
    const dir = button.getAttribute('data-dir');
    const press = (event) => {
      event.preventDefault();
      callbacks.onAnyGesture();
      callbacks.onDirection(dir, true);
    };
    const release = () => callbacks.onDirection(dir, false);
    button.addEventListener('pointerdown', press);
    button.addEventListener('pointerup', release);
    button.addEventListener('pointerleave', release);
    button.addEventListener('pointercancel', release);
  });
}
