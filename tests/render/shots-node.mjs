// Node screenshots (pure pipeline, no browser): 5 districts, section, rainy night. Output handover/shots/node_*.png (2x)
import { createScene } from '../../js/render/scene.js';
import { writePix, ROOT } from './lib/png.mjs';
import { fakeState, maps, palettes, data } from './lib/fake-state.mjs';
const scene = createScene({ maps, palettes, data });
const shot = (name, state, t = 1000, scale = 2) => { const { pix, slot } = scene.draw(state, t); writePix(`${ROOT}/handover/shots/node_${name}.png`, pix, palettes[slot].colors, scale); console.log(name, slot); };
const at = (d, node, min, extra = {}) => fakeState({ clock: { minute: min }, rider: { location: { kind: 'world', node }, ...(extra.rider || {}) }, ...extra.top });
shot('laojie_noon', at('laojie', 'n_laojie_b02', 700));
shot('jinrong_noon', at('jinrong', 'n_jinrong_b03', 720));
shot('cuihu_dusk', at('cuihu', 'n_cuihu_b02', 1000));
shot('xincun_dawn', at('xincun', 'n_xincun_b02', 520));
shot('daxue_night', at('daxue', 'n_daxue_b02', 1200));
shot('laojie_rainnight', at('laojie', 'n_laojie_m02', 1200, { top: { weather: 'wx_rain_heavy' } }));
shot('section_office', fakeState({ rider: { location: { kind: 'building', id: 'bld_jinrong_01', floor: 12 } } }));
