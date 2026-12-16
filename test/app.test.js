import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import '../portrait.js';

// Exercise the real event handler and rendered HTML without a browser dependency.
test('tutorial, alternate manifest, progress, verdict and per-case replay', async () => {
  const nodes = {}, data = new Map(), handlers = {};
  const node = key => nodes[key] ??= {
    addEventListener(){}, showModal(){ this.open = true; }, close(){ this.open = false; }, querySelector: node
  };
  const game = JSON.parse(readFileSync('cases/case-001.json'));
  game.id = '042';
  game.title = 'Another investigation';
  game.reveal.door = '731';
  const fixtures = {
    'cases/manifest.json': {tutorial:'case-000.json', cases:['other.json','case-001.json'],setting:'Test'},
    'cases/other.json':game
  };
  const on = (name, cb) => { handlers[name] = cb; };
  Object.assign(globalThis, {
    document:{querySelector:node, addEventListener:on}, location:{hash:''}, addEventListener:on,
    localStorage:{getItem:k=>data.get(k), setItem:(k,v)=>data.set(k,v), removeItem:k=>data.delete(k)},
    scrollY:0, scrollTo(){},
    fetch:async path => ({ok:true,json:async()=>fixtures[path] ?? JSON.parse(readFileSync(path))})
  });
  const click = dataset => handlers.click({target:{closest:()=>({dataset})}});
  const text = () => node('#app').innerHTML;
  const confirm = () => node('#askOk').onclick();
  async function boot() {
    await import('../app.js?run=' + data.size);
    await new Promise(resolve => setImmediate(resolve));
  }
  await boot();
  assert.match(text(), /Another investigation/);
  click({go:'#tutorial'});
  for (const [t,v] of [['next'],['story','false'],['hide','affair'],['open'],['hide','else'],['next'],
    ['pin','story'],['pin','C1'],['next'],['second','true']]) {
    assert.ok(text().includes('data-t="' + t + '"'), t);
    click({t,v});
  }
  assert.match(text(), /Play Case 042/);
  click({go:'#case-042'});
  click({act:'start'});
  click({tab:'leads'});
  for (const lead of ['L1','L5']) {
    click({lead}); confirm();
    await new Promise(resolve => setTimeout(resolve,480));
    assert.ok(node('#ev').open);
    click({act:'close'});
  }
  await boot();
  assert.match(text(), /0 left/);
  click({tab:'board'});
  for (const [board, fields] of Object.entries(game.solution.cards))
    for (const [field,value] of Object.entries(fields)) click({board,field,v:String(value)});
  click({where:game.solution.where});
  for (const pin of game.solution.partnerProofs[0]) click({pin});
  click({act:'submit'}); confirm();
  assert.match(text(), />731<\/span>/);
  assert.match(text(), /Verdict 100\/100/);
  click({go:'#home'});
  assert.match(text(), /Solved · 100 points/);
  assert.match(text(), /Not started/);
  click({go:'#case-042'});
  click({act:'resetcase'}); confirm();
  assert.match(text(), /Open the case file/);
});
