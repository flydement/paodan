// Action handlers. Owner: engine. Each handler: (ctx, params) => {ok:true, ...} | {ok:false, error:{code,message}}
// ctx = { state, data, rng, emit(evt,payload), now() }
// The architect implemented only startShift/pause as wiring examples. Everything else: TODO(engine).
export const ERR = {
  UNKNOWN_ACTION: 'UNKNOWN_ACTION', BAD_PARAMS: 'BAD_PARAMS', BAD_PHASE: 'BAD_PHASE',
  NOT_FOUND: 'NOT_FOUND', NOT_ALLOWED: 'NOT_ALLOWED', NOT_IMPLEMENTED: 'NOT_IMPLEMENTED', INSUFFICIENT: 'INSUFFICIENT',
};
export const fail = (code, message) => ({ ok: false, error: { code, message } });
const todo = (name) => () => fail(ERR.NOT_IMPLEMENTED, `${name} not implemented yet`);

export const ACTIONS = {
  startShift(ctx) {
    if (ctx.state.phase !== 'idle') return fail(ERR.BAD_PHASE, 'startShift requires phase idle');
    ctx.state.phase = 'shift';
    ctx.emit('shift:start', { day: ctx.state.clock.day, shift: ctx.state.clock.shift });
    return { ok: true };
  },
  endShift: todo('endShift'),
  pause(ctx, p) {
    if (typeof p.paused !== 'boolean') return fail(ERR.BAD_PARAMS, 'paused:boolean required');
    ctx.state.paused = p.paused; return { ok: true };
  },
  acceptOrder: todo('acceptOrder'),       // TODO(engine): {orderId}
  skipOrder: todo('skipOrder'),           // TODO(engine): {orderId}
  moveTo: todo('moveTo'),                 // TODO(engine): {target:{kind,id}}
  urge: todo('urge'),                     // TODO(engine): {orderId}
  report: todo('report'),                 // TODO(engine): {orderId}
  checkTicket: todo('checkTicket'),       // TODO(engine): {orderId}
  pickup: todo('pickup'),                 // TODO(engine): {orderId}
  leaveMerchant: todo('leaveMerchant'),   // TODO(engine): {orderId}
  chooseRoute: todo('chooseRoute'),       // TODO(engine): {orderId, route}
  chooseVehicle: todo('chooseVehicle'),   // TODO(engine): {vehicle}
  parkSwap: todo('parkSwap'),             // TODO(engine): {mode}
  swapBattery: todo('swapBattery'),       // TODO(engine): {stationId}
  deliver: todo('deliver'),               // TODO(engine): {orderId, method, contact}
  chooseEventOption: todo('chooseEventOption'), // TODO(engine): {instanceId, optionId}
  appeal: todo('appeal'),                 // TODO(engine): {reviewId}
  buyEquipment: todo('buyEquipment'),     // TODO(engine): {equipmentId}
  nextDay: todo('nextDay'),               // TODO(engine): {} leave dayEnd -> next day idle (or ended)
};
