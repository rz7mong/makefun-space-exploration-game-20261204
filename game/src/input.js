// Lumen Drift — input keyboard + mouse + scan.
// WASD/panah = thrust & rotasi, E = dock/salvage, M = peta besar,
// R = restart, Esc = pause/menu. Mouse = scan (hover benda langit).

export const GAME_KEYS = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'KeyE',
  'KeyM',
  'KeyR',
  'Escape',
  'Enter',
  'Space',
]);

export function createInput(canvas) {
  const input = {
    heldKeys: new Set(),
    // Tombol yang baru ditekan sejak frame terakhir (edge-triggered).
    pressedKeys: new Set(),
    mouseX: 0,
    mouseY: 0,
    mouseInside: false,

    get thrust() {
      return this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp');
    },
    get brake() {
      return this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown');
    },
    get turnLeft() {
      return this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft');
    },
    get turnRight() {
      return this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight');
    },
  };

  window.addEventListener('keydown', (event) => {
    if (GAME_KEYS.has(event.code)) event.preventDefault();
    if (!event.repeat) input.pressedKeys.add(event.code);
    input.heldKeys.add(event.code);
  });
  window.addEventListener('keyup', (event) => {
    input.heldKeys.delete(event.code);
  });
  window.addEventListener('blur', () => {
    input.heldKeys.clear();
  });

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    // Skala ke koordinat internal canvas 1280x720.
    input.mouseX = ((event.clientX - rect.left) / rect.width) * canvas.width;
    input.mouseY = ((event.clientY - rect.top) / rect.height) * canvas.height;
    input.mouseInside = true;
  });
  canvas.addEventListener('mouseleave', () => {
    input.mouseInside = false;
  });

  return input;
}

/** true bila tombol ditekan sejak pemanggilan terakhir (sekali pakai). */
export function consumePressedKey(input, code) {
  if (input.pressedKeys.has(code)) {
    input.pressedKeys.delete(code);
    return true;
  }
  return false;
}

/** Bersihkan semua tombol edge-triggered di akhir frame. */
export function clearPressedKeys(input) {
  input.pressedKeys.clear();
}
