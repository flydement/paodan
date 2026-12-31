import test from 'node:test';
import assert from 'node:assert/strict';
import { parseExpr, evalExpr, evalBool, validateExpr, ExprError, VARIABLES } from '../js/engine/expr.js';

const E = (s, vars = {}, extra = {}) => evalExpr(s, { vars, random: () => 0.1, ...extra });

test('plan example parses and evaluates', () => {
  const s = "deliver && building=='residence' && random<0.15";
  assert.equal(E(s, { deliver: true, building: 'residence' }), true);
  assert.equal(E(s, { deliver: true, building: 'office' }), false);
  assert.equal(evalExpr(s, { vars: { deliver: true, building: 'residence' }, random: () => 0.9 }), false);
});

test('arithmetic, precedence, unary', () => {
  assert.equal(E('1 + 2 * 3'), 7);
  assert.equal(E('(1 + 2) * 3'), 9);
  assert.equal(E('-2 + 5'), 3);
  assert.equal(E('10 % 4'), 2);
  assert.equal(E('!false && true'), true);
  assert.equal(E('1 < 2 == true'), true);
});

test('defaults fill missing vars; vars override', () => {
  assert.equal(E('rating >= 450'), true);
  assert.equal(E('rating >= 450', { rating: 410 }), false);
});

test('functions', () => {
  assert.equal(E("flag('seen_dog')", {}, { flag: (n) => n === 'seen_dog' }), true);
  assert.equal(E("has('eq_helmet') || met('reg_a')", {}, { has: () => false, met: () => true }), true);
  assert.equal(E('max(1, abs(-3))'), 3);
});

test('short-circuit avoids evaluating right side', () => {
  let calls = 0;
  const r = () => { calls++; return 0; };
  evalExpr('false && random < 1', { random: r });
  assert.equal(calls, 0);
});

test('random draws per reference', () => {
  let n = 0;
  evalExpr('random < 1 && random < 1', { random: () => (n++, 0) });
  assert.equal(n, 2);
});

test('rejects unknown variable / function / syntax', () => {
  for (const bad of ['foo > 1', 'eval(1)', 'constructor', '__proto__', 'a.b', 'day >', '1 +', '(1', "'x", '1 2', '', 'rating = 4', 'x => 1', '[1]', 'toString']) {
    assert.throws(() => parseExpr(bad), ExprError, bad);
  }
  assert.equal(validateExpr('nope').ok, false);
  assert.equal(validateExpr('day > 3').ok, true);
});

test('arity, division by zero, length and depth limits', () => {
  assert.throws(() => parseExpr('max(1)'), ExprError);
  assert.throws(() => E('1 / 0'), ExprError);
  assert.throws(() => parseExpr('1' + ' + 1'.repeat(200)), ExprError);
  assert.throws(() => parseExpr('('.repeat(40) + '1' + ')'.repeat(40)), ExprError);
});

test('collects vars and funcs', () => {
  const p = parseExpr("deliver && flag('x') && day > 2");
  assert.deepEqual(p.vars.sort(), ['day', 'deliver']);
  assert.deepEqual(p.funcs, ['flag']);
});

test('evalBool coerces', () => {
  assert.equal(evalBool('day'), true);
  assert.equal(evalBool('0'), false);
});

test('every variable has a type and default of that type', () => {
  for (const [k, v] of Object.entries(VARIABLES)) assert.equal(typeof v.default, v.type, k);
});
