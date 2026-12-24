// Keyboard and mouse, translated into intentions the game understands.
// Held keys live in a set; one-shot actions queue up for the next tick.
import { initAudio } from './audio.js';

export function createInput() {
  return {
    keys: new Set(), pressed: new Set(),
    mouse: { x: 640, y: 360, down: false, clicked: null },
    wheel: 0,
  };
}

const GAME_KEYS = new Set([
  'arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' ', 'w', 'a', 's', 'd',
]);

export function attachInput(G, canvas) {
  const input = G.input;
  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (GAME_KEYS.has(key)) event.preventDefault();
    if (!event.repeat) input.pressed.add(key);
    input.keys.add(key);
    initAudio(G);
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.key.toLowerCase());
  });
  window.addEventListener('blur', () => input.keys.clear());

  const toCanvas = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  };
  canvas.addEventListener('mousemove', (event) => {
    Object.assign(input.mouse, toCanvas(event));
  });
  canvas.addEventListener('mousedown', (event) => {
    const pos = toCanvas(event);
    input.mouse.down = true;
    input.mouse.clicked = pos;
    initAudio(G);
  });
  window.addEventListener('mouseup', () => { input.mouse.down = false; });
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    input.wheel += Math.sign(event.deltaY);
  }, { passive: false });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
}

export const held = (G, ...keys) => keys.some((k) => G.input.keys.has(k));
export const tapped = (G, ...keys) => keys.some((k) => G.input.pressed.has(k));
