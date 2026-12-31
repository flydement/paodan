// Restricted expression interpreter for event-card `when` / option `when` / ending `when`.
// Owner: architect. No eval, no Function, no property access. Pure; runs in Node and browser.
//
// Grammar (precedence low -> high):
//   or      := and ( '||' and )*
//   and     := eq ( '&&' eq )*
//   eq      := cmp ( ('=='|'!=') cmp )*
//   cmp     := add ( ('<'|'<='|'>'|'>=') add )*
//   add     := mul ( ('+'|'-') mul )*
//   mul     := unary ( ('*'|'/'|'%') unary )*
//   unary   := ('!'|'-') unary | primary
//   primary := number | 'string' | "string" | true | false | VAR | FUNC '(' args ')' | '(' or ')'
// Equality is strict (===). && and || short-circuit and return booleans.

export const MAX_LEN = 300;
export const MAX_DEPTH = 24;

/** Whitelisted variables. `default` is used when the caller omits the variable. */
export const VARIABLES = {
  // clock / progress
  day: { type: 'number', default: 1, desc: 'season day 1..14' },
  hour: { type: 'number', default: 12, desc: 'game hour of day, float, 0..24' },
  ordersDone: { type: 'number', default: 0, desc: 'orders delivered this season' },
  ordersToday: { type: 'number', default: 0, desc: 'orders delivered today' },
  ordersLate: { type: 'number', default: 0, desc: 'late orders this season' },
  ordersSinceEvent: { type: 'number', default: 0, desc: 'orders finished since last event card' },
  // player stats
  rating: { type: 'number', default: 450, desc: 'rating x100 integer, 400..500' },
  money: { type: 'number', default: 0, desc: 'cents (integer)' },
  battery: { type: 'number', default: 100, desc: '0..100' },
  stamina: { type: 'number', default: 100, desc: '0..100' },
  safety: { type: 'number', default: 100, desc: 'safety score 0..100' },
  carrying: { type: 'number', default: 0, desc: 'orders currently held 0..3' },
  regularsMet: { type: 'number', default: 0, desc: 'distinct regulars met' },
  // current order context
  distanceMin: { type: 'number', default: 0, desc: 'estimated travel in game minutes' },
  floor: { type: 'number', default: 1, desc: 'target floor' },
  stage: { type: 'string', default: 'idle', desc: 'accept|wait|pickup|travel|deliver|settle|shiftStart|shiftEnd|idle' },
  shift: { type: 'string', default: 'lunch', desc: 'lunch|dinner' },
  building: { type: 'string', default: '', desc: 'building type: office|mall|residence|village|qilou|campus|market' },
  district: { type: 'string', default: '', desc: 'laojie|jinrong|cuihu|xincun|daxue' },
  weather: { type: 'string', default: 'wx_sunny', desc: 'weather id' },
  vehicle: { type: 'string', default: 'ebike', desc: 'ebike|bike|walk' },
  route: { type: 'string', default: 'main', desc: 'main|alley|walk' },
  merchantStatus: { type: 'string', default: 'idle', desc: 'idle|busy|rush' },
  method: { type: 'string', default: '', desc: 'delivery method chosen: handover|doorstep|locker|guardroom' },
  cuisine: { type: 'string', default: '', desc: 'merchant cuisine tag' },
  // booleans (stage flags mirror `stage`)
  accept: { type: 'boolean', default: false, desc: 'stage==accept' },
  wait: { type: 'boolean', default: false, desc: 'stage==wait' },
  pickup: { type: 'boolean', default: false, desc: 'stage==pickup' },
  travel: { type: 'boolean', default: false, desc: 'stage==travel' },
  deliver: { type: 'boolean', default: false, desc: 'stage==deliver' },
  settle: { type: 'boolean', default: false, desc: 'stage==settle' },
  lunch: { type: 'boolean', default: false, desc: 'shift==lunch' },
  dinner: { type: 'boolean', default: false, desc: 'shift==dinner' },
  night: { type: 'boolean', default: false, desc: 'hour>=20' },
  raining: { type: 'boolean', default: false, desc: 'current weather is rain/storm/typhoon' },
  hasElevator: { type: 'boolean', default: false, desc: 'target building has a working elevator' },
  late: { type: 'boolean', default: false, desc: 'current order past deadline' },
  checked: { type: 'boolean', default: false, desc: 'ticket checked for current order' },
  photo: { type: 'boolean', default: false, desc: 'photo evidence taken' },
  reported: { type: 'boolean', default: false, desc: 'slow-prep reported' },
  // random: each reference draws a fresh float in [0,1) from the engine RNG
  random: { type: 'number', default: 0, desc: 'fresh seeded random float [0,1)', special: true },
};

/** Whitelisted functions: name -> arg count [min,max]. */
export const FUNCTIONS = {
  flag: [1, 1], // flag('name') -> boolean, story flag set
  has: [1, 1], // has('eq_id') -> boolean, equipment owned
  met: [1, 1], // met('reg_id') -> boolean, regular met
  min: [2, 2],
  max: [2, 2],
  abs: [1, 1],
};

export class ExprError extends Error {
  constructor(message, pos = 0) {
    super(message);
    this.name = 'ExprError';
    this.pos = pos;
  }
}

const OPS3 = ['==', '!=', '<=', '>=', '&&', '||'];
const OPS1 = '<>!+-*/%(),';

function tokenize(src) {
  const toks = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (c === ' ' || c === '\t' || c === '\n' || c === '\r') { i++; continue; }
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1] || ''))) {
      let j = i;
      while (j < src.length && /[0-9.]/.test(src[j])) j++;
      const text = src.slice(i, j);
      if (!/^(\d+(\.\d+)?|\.\d+)$/.test(text)) throw new ExprError(`bad number '${text}'`, i);
      toks.push({ t: 'num', v: Number(text), pos: i });
      i = j; continue;
    }
    if (c === "'" || c === '"') {
      let j = i + 1; let out = '';
      while (j < src.length && src[j] !== c) {
        if (src[j] === '\\') { j++; if (j >= src.length) break; }
        out += src[j]; j++;
      }
      if (j >= src.length) throw new ExprError('unterminated string', i);
      toks.push({ t: 'str', v: out, pos: i });
      i = j + 1; continue;
    }
    if (/[A-Za-z_]/.test(c)) {
      let j = i;
      while (j < src.length && /[A-Za-z0-9_]/.test(src[j])) j++;
      toks.push({ t: 'id', v: src.slice(i, j), pos: i });
      i = j; continue;
    }
    const two = src.slice(i, i + 2);
    if (OPS3.includes(two)) { toks.push({ t: 'op', v: two, pos: i }); i += 2; continue; }
    if (OPS1.includes(c)) { toks.push({ t: 'op', v: c, pos: i }); i++; continue; }
    throw new ExprError(`unexpected character '${c}'`, i);
  }
  return toks;
}

/**
 * Parse and statically validate. Unknown variable/function names are errors.
 * @returns {{ast:object, vars:string[], funcs:string[], src:string}}
 */
export function parseExpr(src) {
  if (typeof src !== 'string') throw new ExprError('expression must be a string');
  if (src.length > MAX_LEN) throw new ExprError(`expression longer than ${MAX_LEN}`);
  if (src.trim() === '') throw new ExprError('empty expression');
  const toks = tokenize(src);
  let p = 0;
  let depth = 0;
  const vars = new Set();
  const funcs = new Set();
  const peek = () => toks[p];
  const isOp = (v) => peek() && peek().t === 'op' && peek().v === v;
  const eat = (v) => {
    if (!isOp(v)) throw new ExprError(`expected '${v}'`, peek() ? peek().pos : src.length);
    p++;
  };
  const binLevel = (ops, next) => () => {
    let left = next();
    while (peek() && peek().t === 'op' && ops.includes(peek().v)) {
      const op = toks[p++].v;
      left = { k: 'bin', op, l: left, r: next() };
    }
    return left;
  };
  function primary() {
    const tk = peek();
    if (!tk) throw new ExprError('unexpected end of expression', src.length);
    if (++depth > MAX_DEPTH) throw new ExprError('expression too deeply nested', tk.pos);
    let node;
    if (tk.t === 'num') { p++; node = { k: 'lit', v: tk.v }; }
    else if (tk.t === 'str') { p++; node = { k: 'lit', v: tk.v }; }
    else if (tk.t === 'id') {
      p++;
      if (tk.v === 'true') node = { k: 'lit', v: true };
      else if (tk.v === 'false') node = { k: 'lit', v: false };
      else if (isOp('(')) {
        if (!Object.prototype.hasOwnProperty.call(FUNCTIONS, tk.v)) throw new ExprError(`unknown function '${tk.v}'`, tk.pos);
        p++;
        const args = [];
        if (!isOp(')')) {
          args.push(or());
          while (isOp(',')) { p++; args.push(or()); }
        }
        eat(')');
        const [lo, hi] = FUNCTIONS[tk.v];
        if (args.length < lo || args.length > hi) throw new ExprError(`${tk.v}() takes ${lo}..${hi} args`, tk.pos);
        funcs.add(tk.v);
        node = { k: 'call', name: tk.v, args };
      } else {
        if (!Object.prototype.hasOwnProperty.call(VARIABLES, tk.v)) throw new ExprError(`unknown variable '${tk.v}'`, tk.pos);
        vars.add(tk.v);
        node = { k: 'var', name: tk.v };
      }
    } else if (tk.t === 'op' && tk.v === '(') {
      p++; node = or(); eat(')');
    } else throw new ExprError(`unexpected token '${tk.v}'`, tk.pos);
    depth--;
    return node;
  }
  function unary() {
    if (isOp('!') || isOp('-')) {
      if (++depth > MAX_DEPTH) throw new ExprError('expression too deeply nested', peek().pos);
      const op = toks[p++].v;
      const n = { k: 'un', op, e: unary() };
      depth--;
      return n;
    }
    return primary();
  }
  const mul = binLevel(['*', '/', '%'], unary);
  const add = binLevel(['+', '-'], mul);
  const cmp = binLevel(['<', '<=', '>', '>='], add);
  const eq = binLevel(['==', '!='], cmp);
  const and = binLevel(['&&'], eq);
  function or() {
    let left = and();
    while (isOp('||')) { p++; left = { k: 'bin', op: '||', l: left, r: and() }; }
    return left;
  }
  const ast = or();
  if (p < toks.length) throw new ExprError(`unexpected token '${toks[p].v}'`, toks[p].pos);
  return { ast, vars: [...vars], funcs: [...funcs], src };
}

/** Non-throwing validation for tools. */
export function validateExpr(src) {
  try {
    const r = parseExpr(src);
    return { ok: true, vars: r.vars, funcs: r.funcs };
  } catch (e) {
    if (e instanceof ExprError) return { ok: false, error: `${e.message} @${e.pos}` };
    throw e;
  }
}

/**
 * Evaluate.
 * @param {string|object} exprOrParsed source string or result of parseExpr
 * @param {{vars?:object, random?:()=>number, flag?:(n:string)=>boolean, has?:(id:string)=>boolean, met?:(id:string)=>boolean}} ctx
 */
export function evalExpr(exprOrParsed, ctx = {}) {
  const parsed = typeof exprOrParsed === 'string' ? parseExpr(exprOrParsed) : exprOrParsed;
  const vars = ctx.vars || {};
  const rnd = ctx.random || (() => { throw new ExprError('random used but ctx.random missing'); });
  const fns = {
    flag: (n) => !!(ctx.flag && ctx.flag(String(n))),
    has: (n) => !!(ctx.has && ctx.has(String(n))),
    met: (n) => !!(ctx.met && ctx.met(String(n))),
    min: (a, b) => Math.min(a, b),
    max: (a, b) => Math.max(a, b),
    abs: (a) => Math.abs(a),
  };
  const ev = (n) => {
    switch (n.k) {
      case 'lit': return n.v;
      case 'var':
        if (n.name === 'random') return rnd();
        return Object.prototype.hasOwnProperty.call(vars, n.name) ? vars[n.name] : VARIABLES[n.name].default;
      case 'call': return fns[n.name](...n.args.map(ev));
      case 'un': { const v = ev(n.e); return n.op === '!' ? !v : -v; }
      case 'bin': {
        if (n.op === '&&') return !!ev(n.l) && !!ev(n.r);
        if (n.op === '||') return !!ev(n.l) || !!ev(n.r);
        const a = ev(n.l); const b = ev(n.r);
        switch (n.op) {
          case '==': return a === b;
          case '!=': return a !== b;
          case '<': return a < b;
          case '<=': return a <= b;
          case '>': return a > b;
          case '>=': return a >= b;
          case '+': return a + b;
          case '-': return a - b;
          case '*': return a * b;
          case '/': if (b === 0) throw new ExprError('division by zero'); return a / b;
          case '%': if (b === 0) throw new ExprError('modulo by zero'); return a % b;
        }
      }
    }
    throw new ExprError('bad node');
  };
  return ev(parsed.ast);
}

/** Evaluate and coerce to boolean. */
export function evalBool(exprOrParsed, ctx) {
  return !!evalExpr(exprOrParsed, ctx);
}
