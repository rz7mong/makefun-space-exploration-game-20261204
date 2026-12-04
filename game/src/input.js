/**
 * input.js — Keyboard + mouse untuk "Lumen Drift".
 *
 * Keyboard: WASD/panah = thrust & rotasi, E = dock, M = peta besar,
 * R = restart, Esc = pause, Enter = mulai dari title.
 * Mouse: scan — hover planet/stasiun/relik menampilkan nama dan jarak.
 */

export const KEY_BINDINGS = {
  thrust: ['KeyW', 'ArrowUp'],
  rotateLeft: ['KeyA', 'ArrowLeft'],
  rotateRight: ['KeyD', 'ArrowRight'],
  brake: ['KeyS', 'ArrowDown'],
  dock: ['KeyE'],
  map: ['KeyM'],
  restart: ['KeyR'],
  pause: ['Escape'],
  start: ['Enter'],
};

/** Keadaan input kosong: tombol yang ditekan + posisi mouse. */
export function createInputState() {
  return {
    keysDown: new Set(),
    thrust: false,
    rotateLeft: false,
    rotateRight: false,
    brake: false,
    mouseX: 0,
    mouseY: 0,
    mouseInside: false,
    hoveredBody: null,
    hoveredDistance: 0,
    // Edge-triggered (sekali per penekanan): dibaca lalu dibersihkan tiap frame.
    dockPressed: false,
    mapPressed: false,
    restartPressed: false,
    pausePressed: false,
    startPressed: false,
  };
}

function keyInGroup(code, group) {
  return KEY_BINDINGS[group].includes(code);
}

/**
 * Memasang listener keyboard + mouse pada jendela dan canvas.
 * Mengembalikan fungsi detach untuk melepas semua listener.
 */
export function attachKeyboardAndMouseControls(input, canvas) {
  function onKeyDown(event) {
    if (event.repeat) return;
    input.keysDown.add(event.code);
    if (keyInGroup(event.code, 'thrust')) input.thrust = true;
    if (keyInGroup(event.code, 'rotateLeft')) input.rotateLeft = true;
    if (keyInGroup(event.code, 'rotateRight')) input.rotateRight = true;
    if (keyInGroup(event.code, 'brake')) input.brake = true;
    if (keyInGroup(event.code, 'dock')) input.dockPressed = true;
    if (keyInGroup(event.code, 'map')) input.mapPressed = true;
    if (keyInGroup(event.code, 'restart')) input.restartPressed = true;
    if (keyInGroup(event.code, 'pause')) input.pausePressed = true;
    if (keyInGroup(event.code, 'start')) input.startPressed = true;
    // Mencegah panah/space menggulir halaman saat bermain.
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
  }

  function onKeyUp(event) {
    input.keysDown.delete(event.code);
    if (keyInGroup(event.code, 'thrust')) input.thrust = false;
    if (keyInGroup(event.code, 'rotateLeft')) input.rotateLeft = false;
    if (keyInGroup(event.code, 'rotateRight')) input.rotateRight = false;
    if (keyInGroup(event.code, 'brake')) input.brake = false;
  }

  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = event.clientX - rect.left;
    input.mouseY = event.clientY - rect.top;
    input.mouseInside = true;
  }

  function onMouseLeave() {
    input.mouseInside = false;
    input.hoveredBody = null;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mouseleave', onMouseLeave);

  return function detachKeyboardAndMouseControls() {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    canvas.removeEventListener('mousemove', onMouseMove);
    canvas.removeEventListener('mouseleave', onMouseLeave);
  };
}

/**
 * Memperbarui hasil scan mouse: benda langit apa yang sedang di-hover.
 * `camera` berisi { x, y, scale } — offset dunia ke layar.
 * Mengisi input.hoveredBody (planet/stasiun/relik/derelict) + jaraknya.
 */
export function updateMouseScan(input, world, camera, canvasWidth, canvasHeight) {
  input.hoveredBody = null;
  input.hoveredDistance = 0;
  if (!input.mouseInside) return;

  const scaleX = canvasWidth / 1280;
  const scaleY = canvasHeight / 720;
  const scale = Math.min(scaleX, scaleY);
  const worldX = (input.mouseX - canvasWidth / 2) / scale + camera.x;
  const worldY = (input.mouseY - canvasHeight / 2) / scale + camera.y;

  let best = null;
  let bestScore = Infinity;
  const consider = (body, hoverRadius) => {
    const distance = Math.hypot(body.x - worldX, body.y - worldY);
    const score = distance - hoverRadius;
    if (distance <= hoverRadius + 60 && score < bestScore) {
      bestScore = score;
      best = { body, distance };
    }
  };

  for (const planet of world.planets) consider(planet, planet.radius);
  for (const station of world.stations) consider(station, station.radius + 20);
  for (const relic of world.relics) {
    if (!relic.collected) consider(relic, relic.radius + 24);
  }
  for (const derelict of world.derelicts) {
    if (!derelict.scanned) consider(derelict, derelict.radius + 20);
  }

  if (best !== null) {
    input.hoveredBody = best.body;
    input.hoveredDistance = best.distance;
  }
}

/** Membersihkan semua event sekali-tekan setelah dibaca satu frame. */
export function clearEdgeTriggeredInput(input) {
  input.dockPressed = false;
  input.mapPressed = false;
  input.restartPressed = false;
  input.pausePressed = false;
  input.startPressed = false;
}
