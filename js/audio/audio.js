// WebAudio synth: SFX + chiptune BGM. Owner: ui+audio+i18n. Must not throw if AudioContext is unavailable.
// Reacts to engine events via game.on(); never calls dispatch.
export const SFX = ['bell', 'ding', 'horn', 'dog', 'rain', 'cash', 'click', 'ebike'];
/** @returns {{unlock():void, play(name:string):void, setBgm(track:'peak'|'night'|'rest'|null):void, setVolume(v:number):void, destroy():void}} */
export function createAudio(game) {
  // TODO(audio): synthesize SFX (oscillator/noise), 3 BGM loops; unlock() must be called from a user gesture.
  return { unlock() {}, play(_name) {}, setBgm(_track) {}, setVolume(_v) {}, destroy() {} };
}
