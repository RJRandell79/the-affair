#!/usr/bin/env node
// The Affair: case validator. Usage: node tools/validate.js cases/case-001.json
import { readFileSync } from 'node:fs';

import {supported} from '../scoring.js';

export function validateCase(c) {
  const errors = [], warnings = [];
  const items = new Map();
  for (const e of c.opening) {
    if (items.has(e.id)) errors.push(`duplicate item id ${e.id}`);
    items.set(e.id, { lead: null, ...e });
  }
  if (new Set(c.leads.map(l => l.id)).size !== c.leads.length) errors.push('duplicate lead');
  if (!Number.isInteger(c.budget) || c.budget < 1) errors.push('invalid budget');
  if (c.board.length !== 4 || new Set(c.board.map(b => b.id)).size !== 4 ||
      c.board.some(b => !c.solution.cards[b.id])) errors.push('board and solution mismatch');
  if (!c.places.some(p => p.id === c.solution.where)) errors.push('unknown solution location');
  if (Object.values(c.solution.cards).filter(x => x.hiding === 'affair').length !== 2)
    errors.push('expected two lovers');
  for (const l of c.leads) {
    if (!Number.isInteger(l.cost) || l.cost < 2 || l.cost > 4) errors.push(`${l.id} costs ${l.cost}; leads cost 2-4`);
    for (const it of l.items) {
      if (items.has(it.id)) errors.push(`duplicate item id ${it.id}`);
      items.set(it.id, { lead: l.id, ...it });
    }
  }
  const openingIds = c.opening.map(e => e.id);
  const leadOf = id => items.get(id)?.lead;

  // every answer has a proves entry, and every referenced item exists
  const answers = [...Object.keys(c.solution.cards).flatMap(k => [`${k}.story`, `${k}.hiding`]), 'where'];
  for (const a of answers) {
    const sets = c.proves[a];
    if (!sets || !sets.length) { errors.push(`no proves entry for ${a}`); continue; }
    if (sets.some(s => !s.length)) errors.push('empty proof');
    for (const s of sets) for (const id of s) if (!items.has(id)) errors.push(`${a} cites unknown item ${id}`);
    // at least two routes that share no lead
    const leadSets = sets.map(s => new Set(s.map(leadOf).filter(Boolean)));
    let twoDoors = false;
    for (let i = 0; i < leadSets.length; i++) for (let j = i + 1; j < leadSets.length; j++)
      if (![...leadSets[i]].some(x => leadSets[j].has(x))) twoDoors = true;
    if (!twoDoors) errors.push(`${a} has no two independent routes (must-pick lead)`);
  }
  for (const pair of c.solution.partnerProofs)
    if (pair.length !== 2 || new Set(pair).size !== 2) errors.push('invalid proof pair');
  for (const beat of c.reveal.beats) for (const id of beat.ev)
    if (!items.has(id)) errors.push(`unknown reveal evidence ${id}`);
  for (const p of c.solution.partnerProofs) for (const id of p) if (!items.has(id)) errors.push(`partner proof cites unknown item ${id}`);
  for (const m of c.misleading || []) {
    if (!items.has(m.item)) errors.push(`misleading item ${m.item} unknown`);
    if (!m.releasedBy?.length) errors.push(`misleading item ${m.item} has no release`);
  }
  if ((c.misleading || []).length < 2) errors.push('fewer than two red herrings');

  // phone numbers must sit in Ofcom's drama range
  const text = JSON.stringify(c);
  for (const n of text.match(/07\d{3} ?\d{6}/g) || []) if (!/^07700 ?900\d{3}$/.test(n)) errors.push(`real-looking phone number ${n}`);

  // enumerate every affordable set of leads
  const L = c.leads;
  let affordable = 0, full = [], partialMisses = {};
  const proved = (opened, a) => supported(c.proves[a] || [], opened);
  for (let mask = 1; mask < (1 << L.length); mask++) {
    const chosen = L.filter((_, i) => mask & (1 << i));
    const cost = chosen.reduce((t, l) => t + l.cost, 0);
    if (cost > c.budget) continue;
    affordable++;
    const opened = new Set([...openingIds, ...chosen.flatMap(l => l.items.map(i => i.id))]);
    const miss = answers.filter(a => !proved(opened, a));
    const partner = c.solution.partnerProofs.some(p => p.every(id => opened.has(id)));
    if (!partner) miss.push('partner');
    if (!miss.length) full.push({ leads: chosen.map(l => l.id), cost });
    for (const m of miss) partialMisses[m] = (partialMisses[m] || 0) + 1;
  }
  // no dead leads, and no lead that proves more than half the answers on its own
  for (const l of L) {
    const opened = new Set([...openingIds, ...l.items.map(i => i.id)]);
    const alone = answers.filter(a => proved(opened, a)).length;
    const used = answers.some(a => (c.proves[a] || []).some(s => s.some(id => leadOf(id) === l.id)))
      || c.solution.partnerProofs.some(p => p.some(id => leadOf(id) === l.id));
    if (!used) errors.push(`${l.id} is a dead lead: it proves nothing`);
    if (alone > answers.length / 2) warnings.push(`${l.id} alone proves ${alone} of ${answers.length} answers`);
  }
  if (!full.length) errors.push('no affordable set of leads proves every answer');
  const cheapest = full.length ? Math.min(...full.map(f => f.cost)) : null;
  return { errors, warnings, profile: { affordable, full, cheapest } };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  let bad = 0;
  const files = process.argv.slice(2);
  if (!files.length) files.push(...JSON.parse(readFileSync('cases/manifest.json', 'utf8')).cases.map(f => 'cases/' + f));
  for (const f of files) {
    const c = JSON.parse(readFileSync(f, 'utf8'));
    const r = validateCase(c);
    const p = r.profile;
    console.log(`${c.id} ${c.difficulty} · budget ${c.budget} · ${p.full.length}/${p.affordable} affordable sets solve · cheapest ${p.cheapest} · ${r.errors.length ? 'FAIL' : 'OK'}`);
    for (const f of p.full) console.log(`   full solve: ${f.leads.join(' + ')} (${f.cost})`);
    for (const w of r.warnings) console.log('   warning: ' + w);
    for (const e of r.errors) console.log('   error: ' + e);
    if (r.errors.length) bad++;
  }
  process.exit(bad ? 1 : 0);
}
