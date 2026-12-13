// input.js — mouse + keyboard translation. Converts screen pixels to the
// 1280x800 logical frame, board tiles, panel buttons and campaign nodes,
// then calls the action callbacks main.js provides. No game rules here.
import { BOARD, BUTTON_RECTS } from './render.js';
import { GRID_W, GRID_H } from './maps.js';

export function attachInput(canvas, getView, actions) {
  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    const view = getView();
    return {
      x: (event.clientX - rect.left - view.ox) / view.scale,
      y: (event.clientY - rect.top - view.oy) / view.scale,
    };
  }
  function tileAt(p) {
    const x = Math.floor((p.x - BOARD.x) / BOARD.tile);
    const y = Math.floor((p.y - BOARD.y) / BOARD.tile);
    return x >= 0 && y >= 0 && x < GRID_W && y < GRID_H ? { x, y } : null;
  }
  canvas.addEventListener('mousemove', (event) => {
    const p = toLogical(event);
    actions.hover(tileAt(p), p);
  });
  canvas.addEventListener('click', (event) => {
    const p = toLogical(event);
    const button = BUTTON_RECTS.find((b) => p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
    if (button && actions.screen() === 'battle') { actions.button(button.id); return; }
    const tile = tileAt(p);
    if (tile && actions.screen() === 'battle') { actions.tile(tile); return; }
    actions.click(p);
  });
  window.addEventListener('keydown', (event) => {
    const k = event.key;
    if (['Tab', ' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k)) event.preventDefault();
    actions.key(k);
  });
}

// Campaign node geometry, matching render.drawMap.
export function mapNodeAt(p) {
  for (let chapter = 0; chapter < 6; chapter++) {
    const y = 118 + chapter * 104;
    for (let slot = 0; slot < 4; slot++) {
      const x = 40 + slot * 238;
      if (p.x >= x && p.x <= x + 224 && p.y >= y + 24 && p.y <= y + 104) return chapter * 4 + slot;
    }
  }
  return null;
}
export const inRect = (p, x, y, w, h) => p.x >= x && p.x <= x + w && p.y >= y && p.y <= y + h;
