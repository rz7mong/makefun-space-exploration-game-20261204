// input.js — keyboard + mouse + scan for Lumen Drift.
// WASD/arrows: thrust & rotate. E: dock/interact. M: big map. R: restart.
// Esc: pause/menu. Enter: start. Mouse hover: scan a body.

const KEYMAP = {
  KeyW: 'thrust', ArrowUp: 'thrust',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  KeyS: 'brake', ArrowDown: 'brake',
};

export class Input {
  constructor() {
    this.keys = new Set();
    this.pressed = new Set();
    this.mouse = { x: 0, y: 0, inside: false };
    this._onKeyDown = (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (!e.repeat) this.pressed.add(e.code);
      this.keys.add(e.code);
    };
    this._onKeyUp = (e) => this.keys.delete(e.code);
    this._onMouseMove = (e) => {
      this.mouse.x = e.clientX;
      this.mouse.y = e.clientY;
      this.mouse.inside = true;
    };
    this._onMouseLeave = () => { this.mouse.inside = false; };
    this._onBlur = () => { this.keys.clear(); };
  }

  attach(target) {
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    target.addEventListener('mousemove', this._onMouseMove);
    target.addEventListener('mouseleave', this._onMouseLeave);
  }

  /** Held-state snapshot the ship physics reads every frame. */
  get thrust() { return this.keys.has('KeyW') || this.keys.has('ArrowUp'); }
  get left() { return this.keys.has('KeyA') || this.keys.has('ArrowLeft'); }
  get right() { return this.keys.has('KeyD') || this.keys.has('ArrowRight'); }
  get brake() { return this.keys.has('KeyS') || this.keys.has('ArrowDown'); }

  /** Edge-triggered: true once per physical key press, then consumed. */
  wasPressed(code) {
    if (this.pressed.has(code)) {
      this.pressed.delete(code);
      return true;
    }
    return false;
  }

  /** Clear edge presses at the end of each frame so none linger. */
  endFrame() {
    this.pressed.clear();
  }
}

/**
 * scanHoveredBody finds the nearest scannable body under the mouse cursor
 * (planet, station, relic, derelict) in world coordinates.
 * Returns { body, distance } or null.
 */
export function scanHoveredBody(world, mouseWorldX, mouseWorldY, maxDist = 70) {
  const bodies = [
    ...world.planets, ...world.stations,
    ...world.relics.filter((r) => !r.collected),
    ...world.derelicts.filter((d) => !d.salvaged),
  ];
  let best = null;
  let bestDist = Infinity;
  for (const body of bodies) {
    const dx = body.x - mouseWorldX;
    const dy = body.y - mouseWorldY;
    const d = Math.sqrt(dx * dx + dy * dy) - (body.radius || 0);
    if (d < bestDist) {
      bestDist = d;
      best = body;
    }
  }
  if (best && bestDist < maxDist) {
    const dist = Math.sqrt(
      (best.x - mouseWorldX) ** 2 + (best.y - mouseWorldY) ** 2,
    );
    return { body: best, distance: Math.round(dist) };
  }
  return null;
}
