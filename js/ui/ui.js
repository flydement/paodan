// UI layer, drawn on the SAME 480x270 canvas through js/render/font.js (no DOM text: DOM text would be antialiased). Owner: ui.
// Talks to the engine ONLY via game.getState() / game.dispatch() / game.on().
// Pointer input: main.js maps CSS pixels to logical coords (integer) and calls ui.pointer().
import { drawText } from '../render/font.js';
import { t } from '../i18n/i18n.js';
/**
 * @param {object} game engine instance
 * @param {{palettes:object, data:object}} assets
 * @returns {{draw(ctx:CanvasRenderingContext2D, state:object, pal:string[]):void, pointer(x:number,y:number,kind:'down'|'up'|'move'):void, key(code:string):void}}
 */
export function createUI(game, assets) {
  // TODO(ui): title, HUD, order cards, phone, event dialog (pause), day-end shop, ending, language switch, save/load (localStorage SAVE_KEY).
  return {
    draw(ctx, state, pal) { drawText(ctx, `${t('app.title')}  D${state.clock.day}`, 8, 8, { color: pal[21] }); },
    pointer(_x, _y, _kind) {},
    key(_code) {},
  };
}
