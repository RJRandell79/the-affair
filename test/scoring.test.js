import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, existsSync} from 'node:fs';
import {score, investigation} from '../scoring.js';
import {validateCase} from '../tools/validate.js';

const read = file => JSON.parse(readFileSync('cases/' + file));
const c = read('case-001.json');
const answer = (opened, pins = c.solution.partnerProofs[1]) =>
  ({opened, pins, board: structuredClone(c.solution.cards), where: c.solution.where});

test('manifest entries resolve, have unique routes and validate', () => {
  const manifest = read('manifest.json'), cast = read('cast.json');
  const ids = new Set([read(manifest.tutorial).id]);
  assert.ok(manifest.cases.length);
  for (const file of manifest.cases) {
    const game = read(file);
    assert.match(game.id, /^\d{3}$/);
    assert.ok(!ids.has(game.id));
    ids.add(game.id);
    assert.ok(game.board.every(b => cast[b.id]));
    for (const scene of [game.cover, game.reveal]) assert.ok(existsSync(scene.art));
    assert.deepEqual(validateCase(game).errors, []);
  }
});

test('all affordable routes agree with validator, partial solutions stay below 100', () => {
  const {profile, warnings} = validateCase(c);
  assert.deepEqual(warnings, []);
  assert.equal(profile.affordable, 31);
  const wins = [];
  for (let mask = 0; mask < 2 ** c.leads.length; mask++) {
    const leads = c.leads.filter((_, i) => mask & (1 << i));
    if (leads.reduce((n,l) => n + l.cost, 0) > c.budget) continue;
    const opened = leads.map(l => l.id);
    const results = c.solution.partnerProofs.map(pin => score(c, answer(opened, pin)));
    const best = results.sort((a,b) => b.total-a.total)[0];
    if (best.complete) wins.push([opened.join('+'), best.total]);
    else { assert.ok(best.total < 100); assert.equal(best.bonus, 0); }
  }
  assert.deepEqual(wins, [['L1+L5',100],['L2+L3+L5',100],['L3+L4+L5',100],['L2+L3+L6',105]]);
  assert.deepEqual(wins.map(w => w[0]), profile.full.map(f => f.leads.join('+')));
});

test('cheap pin cannot outscore proof, guesses earn named points only', () => {
  assert.equal(score(c, answer([])).total, 30);
  const r = score(c, answer(['L3']));
  assert.ok(r.partner && r.total < 100);
  assert.equal(r.bonus, 0);
  assert.equal(score(c, answer(['L2'])).where, 'n');
});

test('pin must be accessible, distinct, match both lovers and work in either order', () => {
  const state = answer(['L2','L3','L6']);
  state.pins = [...state.pins].reverse();
  assert.equal(score(c,state).total, 105);
  for (const pins of [[], ['E4','E4'], ['E4','L1-M01'], ['E4','E3']])
    assert.equal(score(c,{...state,pins}).total, 75);
  state.board.mark.hiding = 'none';
  assert.equal(score(c,state).partner, false);
  assert.equal(score(c,state).total, 65);
});

test('invalid spend rejected and missing proofs reported', () => {
  for (const ids of [['L1','L1'],['L7'],['L1','L2','L3']])
    assert.throws(() => investigation(c,ids), RangeError);
  const bad = structuredClone(c);
  delete bad.proves.where;
  assert.ok(validateCase(bad).errors.length);
});
