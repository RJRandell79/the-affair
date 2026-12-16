import {score, investigation, points} from './scoring.js';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let CAST = {}, C = {}, TUT = {}, manifest, cases;
const KEY = 'affair-p02-';
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(KEY + k)) ?? d; } catch (e) { return d; } };
const keep = (k, v) => { try { localStorage.setItem(KEY + k, JSON.stringify(v)); } catch (e) {} };

// ---- portraits: real art when cast.json has an image, otherwise the placeholder drawing ----
const EXPR = { neutral: 'neutral', happy: 'happy', suspicious: 'smug', embarrassed: 'nervous', angry: 'shock' };
function face(id, expr = 'neutral') {
  const p = CAST[id];
  if (!p) return '';
  const img = p.img && (p.img[expr] || p.img.neutral);
  if (img) return `<span class="face"><img src="${esc(img)}" alt="${esc(p.name)}"></span>`;
  return `<span class="face" role="img" aria-label="${esc(p.name)}">${Portrait.draw(p.look, EXPR[expr] || 'neutral')}</span>`;
}

// ---- evidence renderers: every word is HTML, never baked into art ----
function texts(it) {
  const t = it.thread, nm = w => w === t.me ? '' : (CAST[w]?.first || t.name);
  return `<div class="phone"><div class="pscreen"><div class="phead"><span class="av">${esc((t.name || '?').replace(/[^A-Za-z]/g, '')[0] || '?')}</span><div><b>${esc(t.name)}</b>${t.number ? `<small>${esc(t.number)}</small>` : ''}</div></div>
    <ul class="bubbles">${t.msgs.map(m => `<li class="${m.who === t.me ? 'me' : ''}"><small>${esc(m.time)}</small>${esc(m.text)}</li>`).join('')}</ul></div></div>${it.caption ? `<p class="caption">${esc(it.caption)}</p>` : ''}`;
}
const R = {
  texts,
  calendar: it => `<div class="fridge">${it.rows.map(r => `<div><b>${esc(r[0])}</b><span>${esc(r[1])}</span></div>`).join('')}</div><p class="caption">${esc(it.caption)}</p>`,
  notification: it => `<div class="phone"><div class="lock"><div class="clock">${esc(it.time)}</div><div class="day">${esc(it.date)}</div><div class="notif"><small><span>${esc(it.app)}</span><span>now</span></small><b>${esc(it.sender)}</b><br>${esc(it.body)}</div></div></div>`,
  register: it => `<div class="paper"><h5>${esc(it.heading)}</h5><table><thead><tr>${it.cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${it.rows.map(r => `<tr>${r.map((x, i) => `<td data-l="${esc(it.cols[i])}">${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`,
  statement: it => `<div class="stmt">${face(it.speaker)}<div><p class="who">${esc(CAST[it.speaker]?.name)} · ${esc(CAST[it.speaker]?.job)}</p><blockquote>${it.lines.map(l => `<p>“${esc(l)}”</p>`).join('')}</blockquote></div></div>`,
  receipt: it => `<div class="receipt"><div class="rh"><b>${esc(it.header[0])}</b>${esc(it.header[1])}</div><dl>${it.rows.map(r => `<div><dt>${esc(r[0])}</dt><dd>${esc(r[1])}</dd></div>`).join('')}<div class="tot"><dt>${esc(it.total[0])}</dt><dd>${esc(it.total[1])}</dd></div></dl></div><div class="back"><small>On the back, in pen:</small>${esc(it.back)}</div>`,
  photo: it => `<figure class="photo"><div class="pi"><img src="${esc(it.art)}" alt="${esc(it.artAlt)}"><span class="sign" aria-hidden="true">${esc(it.sign)}</span></div><figcaption class="meta">${esc(it.meta)}<br>${esc(it.caption)}</figcaption></figure>`
};
const KIND = { texts: 'Messages', calendar: 'Calendar', notification: 'Lock screen', register: 'Register', statement: 'Statement', receipt: 'Receipt', photo: 'Photo' };
const evItem = it => `<div class="evitem"><h4>${esc(it.id)} · ${esc(it.title)}</h4>${R[it.kind](it)}</div>`;

function showEvidence(idLabel, title, items) {
  $('#evId').textContent = idLabel; $('#evTitle').textContent = title;
  $('#evBody').innerHTML = items.map(evItem).join('');
  const d = $('#ev'); d.showModal(); d.querySelector('.evwrap').scrollTop = 0;
}
let onAsk = null;
function ask(q, ok, fn) { $('#askQ').textContent = q; $('#askOk').textContent = ok; onAsk = fn; $('#ask').showModal(); }
$('#askOk').onclick = () => { $('#ask').close(); const f = onAsk; onAsk = null; f && f(); };

// ---- case state ----
const fresh = () => ({ v: 1, started: false, opened: [], board: {}, where: null, pins: [], tab: 'file', result: null, justOpened: null });
let S = null;
const caseState = id => (S && S.id === id) ? S : (S = Object.assign(fresh(), load('case-' + id, {}), { id }));
const save = () => keep('case-' + S.id, S);
const allItems = c => [...c.opening, ...c.leads.flatMap(l => l.items)];
const itemById = (c, id) => allItems(c).find(i => i.id === id);
const spent = c => investigation(c, S.opened).cost;
const openedItems = c => investigation(c, S.opened).have;

// ---- routing ----
function route() {
  const h = location.hash.replace(/^#\/?/, '');
  const d = $('#ev'); if (d.open) d.close();
  if (h === 'tutorial') return renderTutorial();
  const m = h.match(/^case-(\d{3})$/);
  if (m && C[m[1]]) return renderCase(C[m[1]]);
  renderHome();
}
addEventListener('hashchange', route);

function homeCard(c, tutDone) {
  const st = caseState(c.id);
  const status = st.result ? `${st.result.complete ? 'Solved' : 'Finished'} · ${st.result.total} points` : st.started ? `In progress · ${c.budget - spent(c)} of ${c.budget} points left` : 'Not started';
  return `<article class="story"><p class="kick">Case ${esc(c.id)} · ${esc(c.difficulty)}</p><h3>${esc(c.title)}</h3><p>${esc(c.cover.standfirst)} ${esc(c.cover.briefing)}</p><p class="mut small">${esc(status)}</p><button type="button" class="${tutDone ? 'go' : ''}" data-go="#case-${esc(c.id)}">${st.result ? 'See the reveal' : st.started ? 'Continue' : 'Open the case'}</button></article>`;
}

function renderHome() {
  document.title = 'The Affair';
  const tutDone = load('tut-done', false);
  $('#app').innerHTML = `<div class="wrap"><header class="mast"><p class="kick">0.2.0 · Preview</p><h1>The Affair</h1><div class="strap"><span>${esc(manifest.setting)}</span><span>Four people · one affair</span><span>Daily</span></div></header>
  <article class="story"><p class="kick">Start here · one minute</p><h3>${esc(TUT.title)}</h3><p>${esc(TUT.briefing)}</p><button type="button" class="${tutDone ? '' : 'go'}" data-go="#tutorial">${tutDone ? 'Play the tutorial again' : 'Play the tutorial'}</button></article>
  ${cases.map(c => homeCard(c, tutDone)).join('')}
  <p class="foot">Placeholder art: portraits and scenes will be replaced by the final illustrations.<br><button type="button" class="ghost" data-act="resetall">Reset all progress</button></p></div>`;
  scrollTo(0, 0);
}

// ---- the case ----
function renderCase(c) {
  caseState(c.id);
  document.title = `${c.title} · The Affair`;
  if (S.result) return renderReveal(c);
  if (!S.started) return renderCover(c);
  const left = c.budget - spent(c), set = c.board.reduce((t, b) => t + (S.board[b.id]?.story != null) + (S.board[b.id]?.hiding != null), 0) + (S.where ? 1 : 0);
  const pips = Array.from({ length: c.budget }, (_, i) => `<i class="pip ${i < left ? 'on' : ''}"></i>`).join('');
  const tab = S.tab;
  $('#app').innerHTML = `<div class="top"><div class="wrap"><a href="#home">← The Affair</a><b>Case ${esc(c.id)}</b><span class="budget" aria-label="${left} of ${c.budget} points left"><span class="pips">${pips}</span>${left} left</span></div></div>
  <main><div class="wrap">${tab === 'file' ? paneFile(c) : tab === 'leads' ? paneLeads(c) : paneBoard(c)}</div></main>
  <nav class="nav" aria-label="Case sections"><div class="wrap">
    <button type="button" data-tab="file" ${tab === 'file' ? 'aria-current="page"' : ''}>Case file<small>${openedItems(c).size} items</small></button>
    <button type="button" data-tab="leads" ${tab === 'leads' ? 'aria-current="page"' : ''}>Leads<small>${S.opened.length} opened</small></button>
    <button type="button" data-tab="board" ${tab === 'board' ? 'aria-current="page"' : ''}>The board<small>${set} of ${2 * c.board.length + 1} set</small></button>
  </div></nav>`;
}
function renderCover(c) {
  $('#app').innerHTML = `<div class="wrap"><header class="mast" style="padding-top:10px"><div class="strap" style="margin-top:0"><a href="#home" style="color:inherit;text-decoration:none">← The Affair</a><span>${esc(c.cover.kicker)} · ${esc(c.difficulty)}</span></div></header>
  <div class="hero"><img src="${esc(c.cover.art)}" alt="${esc(c.cover.artAlt)}"></div>
  <p class="dateline" style="margin-top:14px">${esc(c.cover.dateline)}</p><h1 class="headline">${esc(c.title)}</h1><p class="standfirst">${esc(c.cover.standfirst)}</p><p>${esc(c.cover.briefing)}</p>
  <div class="lineup">${c.board.map(b => `<figure>${face(b.id)}<figcaption>${esc(CAST[b.id].first)}</figcaption></figure>`).join('')}</div>
  <p class="mut small">You have ${c.budget} points to spend on leads. Judge each person's story, say where the affair happened, and pin the proof.</p>
  <button type="button" class="go" data-act="start" style="width:100%;margin:8px 0 30px">Open the case file</button></div>`;
  scrollTo(0, 0);
}
function paneFile(c) {
  const opened = S.opened.flatMap(l => c.leads.find(x => x.id === l).items);
  return `<section class="pane"><p class="kick">The four</p>${c.board.map(b => `<div class="person">${face(b.id)}<div><h3>${esc(CAST[b.id].name)}, ${CAST[b.id].age}</h3><p class="meta">${esc(CAST[b.id].job)}. ${esc(b.rel)}</p><p class="quote">“${esc(b.story)}”</p></div></div>`).join('')}</section>
  <hr class="rule"><section class="pane"><p class="kick">Opening evidence</p>${c.opening.map(i => clipBtn(i)).join('')}</section>
  <section class="pane"><p class="kick">From your leads</p>${opened.length ? opened.map(i => clipBtn(i, S.justOpened && S.justOpened.includes(i.id))).join('') : `<p class="mut">Nothing yet. Spend points in Leads to dig further.</p>`}</section>`;
}
const clipBtn = (i, isNew) => `<button type="button" class="clip ${isNew ? 'new' : ''}" data-item="${esc(i.id)}"><span class="id">${esc(i.id)}</span><span class="t">${esc(i.title)}</span><span class="k">${esc(KIND[i.kind])}</span></button>`;
function paneLeads(c) {
  const left = c.budget - spent(c);
  return `<section class="pane"><p class="kick">Leads</p><h2>Where will you dig?</h2><p>You have <b>${left} of ${c.budget} points</b>. Open as many leads as you can afford. Prove every answer and pin the lovers to earn ${points.saved} extra per unused point (up to ${points.limit}).</p>
  ${c.leads.map(l => { const done = S.opened.includes(l.id); return `<article class="lead ${done ? 'done' : ''} ${S.justLead === l.id ? 'just' : ''}">${done ? '<span class="stamp">Opened</span>' : ''}<p class="kick" style="color:var(--mut)">${esc(l.id)}</p><h3>${esc(l.title)}</h3>
    <div class="row"><span class="cost">${'<i></i>'.repeat(l.cost)} ${l.cost} points</span>${done ? `<button type="button" data-lead-read="${esc(l.id)}">Read again</button>` : `<button type="button" class="go" data-lead="${esc(l.id)}" ${l.cost > left ? 'disabled' : ''}>${l.cost > left ? 'Not enough points' : 'Investigate'}</button>`}</div></article>`; }).join('')}</section>`;
}
function boardExpr(a) {
  if (a.hiding === 'affair') return 'embarrassed';
  if (a.hiding === 'else') return 'suspicious';
  if (a.hiding === 'none') return 'happy';
  if (a.story === false) return 'angry';
  return 'neutral';
}
function paneBoard(c) {
  const have = openedItems(c), avail = allItems(c).filter(i => have.has(i.id));
  const affairs = c.board.filter(b => S.board[b.id]?.hiding === 'affair').length;
  const missing = c.board.reduce((t, b) => t + (S.board[b.id]?.story == null) + (S.board[b.id]?.hiding == null), 0) + (S.where ? 0 : 1);
  const seg = (id, field, opts, red) => `<div class="seg ${red ? 'red' : ''}" role="group">${opts.map(([v, label]) => `<button type="button" data-board="${id}" data-field="${field}" data-v="${String(v)}" aria-pressed="${S.board[id]?.[field] === v}">${label}</button>`).join('')}</div>`;
  const slot = i => { const it = S.pins[i] && itemById(c, S.pins[i]); return `<div class="slot ${it ? 'full' : ''}">${it ? `<span><b style="font-family:'Courier Prime',monospace">${esc(it.id)}</b><br>${esc(it.title)}</span>` : 'Pick evidence'}</div>`; };
  return `<section class="pane"><p class="kick">The Alibi Board</p><h2>Who's lying about what?</h2><p class="mut small">A story is false only if the evidence proves it. Exactly one affair: it involves two people at most.</p>
  ${c.board.map(b => `<article class="bcard"><div class="bhead">${face(b.id, boardExpr(S.board[b.id] || {}))}<div><h3>${esc(CAST[b.id].first)}</h3><p class="quote" style="margin:4px 0 0">“${esc(b.story)}”</p></div></div>
    <p class="q">Is this story true?</p>${seg(b.id, 'story', [[true, 'True'], [false, 'False']])}
    <p class="q">What are they hiding?</p>${seg(b.id, 'hiding', [['affair', 'The affair'], ['else', 'Something else'], ['none', 'Nothing']], true)}</article>`).join('')}
  ${affairs > 2 ? '<p class="warn">There’s only one affair: no more than two people can be in it.</p>' : ''}
  <article class="bcard"><p class="q" style="margin-top:0">Where did the affair happen?</p><div class="seg" role="group">${c.places.map(p => `<button type="button" data-where="${esc(p.id)}" aria-pressed="${S.where === p.id}">${esc(p.name)}</button>`).join('')}</div></article>
  <div class="pinboard"><p class="q" style="margin-top:0">Pin the proof</p><p class="small" style="margin:0 0 8px">Pick two pieces of evidence that, together, show who the lovers are.</p>
    <div class="pinpair">${slot(0)}<div class="thread ${S.pins.length === 2 ? '' : 'off'}"></div>${slot(1)}</div>
    <div class="pins">${avail.map(i => `<button type="button" data-pin="${esc(i.id)}" aria-pressed="${S.pins.includes(i.id)}"><b>${esc(i.id)}</b>&nbsp;${esc(i.title)}</button>`).join('')}</div></div>
  <div class="submit"><button type="button" class="go" data-act="submit" style="width:100%" ${missing || affairs > 2 ? 'disabled' : ''}>${missing ? `${missing} answer${missing > 1 ? 's' : ''} to go` : 'Make your accusation'}</button></div></section>`;
}

// ---- the reveal ----
function renderReveal(c) {
  const r = S.result, rv = c.reveal, have = openedItems(c);
  const L = { p: 'Proved', n: 'Named', x: 'Wrong' };
  const lv = x => `<span class="lv ${x}">${L[x]}</span>`;
  const ans = { true: 'True', false: 'False', affair: 'The affair', else: 'Something else', none: 'Nothing' };
  const truth = c.solution.cards;
  $('#app').innerHTML = `<div class="extra">${esc(rv.kicker)}</div><div class="wrap">
  <div class="rhero"><img src="${esc(rv.art)}" alt="${esc(rv.artAlt)}">${rv.door ? `<span class="door" aria-hidden="true">${esc(rv.door)}</span>` : ''}</div>
  <p class="dateline" style="margin-top:14px">Case ${esc(c.id)} · ${esc(c.title)}</p><h1 class="headline">${esc(rv.headline)}</h1><p class="standfirst">${esc(rv.standfirst)}</p>
  <div class="row2" style="justify-content:space-between;align-items:center"><p class="kick" style="margin:0">What really happened</p><button type="button" class="ghost" data-act="skip">Show all</button></div>
  <ol class="beats" id="beats">${rv.beats.map((b, i) => `<li style="animation-delay:${(i * .9).toFixed(1)}s"><time>${esc(b.time)}</time>${esc(b.text)}<div class="evs">${b.ev.map(e => `<span class="${have.has(e) ? 'seen' : ''}" title="${have.has(e) ? 'You saw this' : 'You didn’t open this'}">${esc(e)}</span>`).join('')}</div></li>`).join('')}</ol>
  <p class="small mut">Filled tags are evidence you saw; outlined ones you didn't open.</p>
  <hr class="rule"><p class="kick">The red herrings</p>${rv.herrings.map(h => `<p><b style="font-family:'Courier Prime',monospace">${esc(h.ev)}</b> ${esc(h.text)}</p>`).join('')}
  <p class="sting">${esc(rv.sting)}</p>
  <p class="kick">Your verdict</p>
  <table class="verdict"><thead><tr><th>Who</th><th>Story</th><th>Hiding</th></tr></thead><tbody>
  ${r.cards.map(x => `<tr><td><b>${esc(CAST[x.id].first)}</b></td><td>${ans[truth[x.id].story]}<br>${lv(x.story)}</td><td>${ans[truth[x.id].hiding]}<br>${lv(x.hiding)}</td></tr>`).join('')}
  <tr><td><b>Where</b></td><td colspan="2">${esc(c.places.find(p => p.id === c.solution.where).name)} ${lv(r.where)}</td></tr>
  <tr><td><b>Partner</b></td><td colspan="2">${r.partner ? `${esc(rv.partner.names)}, linked by your pin <span class="lv p">Proved</span>` : `${r.pinCorrect ? "Right pin, wrong lovers." : "Missed proof."} Try ${esc(rv.partner.hint)} <span class="lv x">Missed</span>`}</td></tr>
  <tr><td><b>Budget</b></td><td colspan="2">${c.budget - r.left} of ${c.budget} spent${r.complete ? ` · ${r.left} left = +${r.bonus}` : r.left ? ` · ${r.left} left, bonus requires a fully proved verdict` : ''}</td></tr></tbody></table>
  <p class="small mut" style="margin-top:8px">Named: right, but you hadn't opened the evidence that proves it. Proved: right, and you had.</p>
  <div class="score"><b>${r.total}</b><span>points</span></div><p class="small mut">Verdict ${r.base}/100 · Efficiency +${r.bonus}</p>
  <p class="kick">Share</p><div class="share" id="shareText">${esc(shareText(c, r))}</div>
  <div class="row2"><button type="button" class="go" data-act="copy">Copy result</button><button type="button" data-go="#home">Back to cases</button><button type="button" class="ghost" data-act="resetcase">Play again</button></div>
  <p class="foot">Placeholder art. 0.2.0 · Preview.</p></div>`;
  scrollTo(0, 0);
}
function shareText(c, r) {
  const sq = { p: '🟩', n: '🟨', x: '🟥' };
  const card = x => sq[x.story === 'x' || x.hiding === 'x' ? 'x' : x.story === 'p' && x.hiding === 'p' ? 'p' : 'n'];
  return `THE AFFAIR · Case ${c.id}\n${r.cards.map(card).join('')}   the board\n📍${sq[r.where]}  🔗${r.partner ? sq.p : sq.x}   where · partner\n💷 ${c.budget - r.left} of ${c.budget} points spent\n${r.total}`;
}

// ---- tutorial: guided case ----
let T = null;
function renderTutorial() {
  const t = TUT; if (!T) T = { step: 0, story: null, hide: null, opened: false, pins: [], second: null, nudge: '' };
  document.title = 'Tutorial · The Affair';
  const total = 7, [first, second] = t.cards;
  const prog = `<div class="prog">${Array.from({ length: total }, (_, i) => `<i class="${i <= T.step ? 'on' : ''}"></i>`).join('')}</div>`;
  const nudge = T.nudge ? `<p class="nudge">${esc(T.nudge)}</p>` : '';
  const firstCard = (expr = 'neutral') => `<div class="person">${face(first.id, expr)}<div><h3>${esc(CAST[first.id].first)}, ${CAST[first.id].age}</h3><p class="meta">${esc(CAST[first.id].job)}</p><p class="quote">“${esc(first.story)}”</p></div></div>`;
  const clue = id => { const c = t.clues.find(x => x.id === id); return `<div class="evitem" style="margin:14px 0"><h4>${esc(c.title)}</h4>${R[c.kind](c)}</div>`; };
  const opt = (name, v, label, cur, ok) => `<button type="button" data-t="${name}" data-v="${v}" aria-pressed="${cur === v}" class="${ok && cur === v ? 'locked' : ''}">${label}</button>`;
  let body = '';
  const anim = T.shown !== T.step; T.shown = T.step;
  switch (T.step) {
    case 0: body = `<h1 class="headline" style="font-size:44px">${esc(t.title)}</h1><p class="standfirst">${esc(t.briefing)}</p>
      <div class="lineup" style="grid-template-columns:1fr 1fr;max-width:300px">${t.cards.map(c => `<figure>${face(c.id)}<figcaption>${esc(CAST[c.id].first)}</figcaption></figure>`).join('')}</div>
      <p>Everyone in The Affair tells a <b>story</b> about where they were. Your job is to work out whose story is true, and what each person is hiding.</p>${firstCard()}
      <button type="button" class="go" data-t="next" style="width:100%">Show me the clues</button>`; break;
    case 1: body = `${firstCard()}${clue(t.clues[0].id)}${clue(t.clues[1].id)}<div class="choice"><p class="q">Is ${esc(CAST[first.id].first)}’s story true?</p><div class="pick">${opt('story', 'true', esc(t.trueLabel), T.story)}${opt('story', 'false', esc(t.falseLabel), T.story)}</div></div>${nudge}`; break;
    case 2: body = `${firstCard('suspicious')}<p>${esc(t.explanation)}</p><div class="choice"><p class="q">What is ${esc(CAST[first.id].first)} hiding?</p><div class="pick">${opt('hide', 'affair', 'An affair', T.hide)}${opt('hide', 'else', 'Something else', T.hide)}${opt('hide', 'none', 'Nothing', T.hide)}</div></div>`; break;
    case 3: body = `${firstCard(T.hide === 'affair' ? 'embarrassed' : 'suspicious')}<p>You can dig further with a <b>lead</b>.</p>
      <article class="lead ${T.opened ? 'done just' : ''}">${T.opened ? '<span class="stamp">Opened</span>' : ''}<p class="kick" style="color:var(--mut)">Lead</p><h3>${esc(t.lead.title)}</h3><div class="row"><span class="cost">Free</span>${T.opened ? '' : `<button type="button" class="go" data-t="open">Investigate</button>`}</div><p class="small mut" style="margin:8px 0 0">${esc(t.lead.note)}</p></article>
      ${T.opened ? `${clue(t.clues[2].id)}<div class="choice"><p class="q">Want to change your answer? What is ${esc(CAST[first.id].first)} hiding?</p><div class="pick">${opt('hide', 'affair', 'An affair', T.hide)}${opt('hide', 'else', 'Something else', T.hide, true)}${opt('hide', 'none', 'Nothing', T.hide)}</div></div>${nudge}${T.hide === t.answer.hide ? `<p><b>Right.</b> The photo was real. It just wasn't what it looked like.</p><button type="button" class="go" data-t="next" style="width:100%">Next</button>` : ''}` : ''}`; break;
    case 4: body = `<p class="q">Pin the proof</p><p>Here, look for a contradiction. Pick the two that break ${esc(CAST[first.id].first)}’s story.</p>
      <div class="pick">${[['story', first.story], ...t.clues.map(x => [x.id, x.id + ' · ' + x.title])].map(([v, l]) => `<button type="button" data-t="pin" data-v="${v}" aria-pressed="${T.pins.includes(v)}" class="${T.pinned && T.pins.includes(v) ? 'locked' : ''}">${esc(l)}</button>`).join('')}</div>
      ${nudge}${T.pinned ? `<div class="pinboard" style="margin-top:14px"><div class="pinpair"><div class="slot full">${esc(first.story)}</div><div class="thread"></div><div class="slot full">${esc(t.clues.find(x => t.proof.includes(x.id)).meta)}</div></div><p class="small" style="margin:0">Pinned. Those two accounts conflict.</p></div><button type="button" class="go" data-t="next" style="width:100%">Next</button>` : ''}`; break;
    case 5: body = `<div class="person">${face(second.id)}<div><h3>${esc(CAST[second.id].first)}, ${CAST[second.id].age}</h3><p class="meta">${esc(CAST[second.id].job)}</p><p class="quote">“${esc(second.story)}”</p></div></div>${clue(t.clues[1].id)}<div class="choice"><p class="q">Is ${esc(CAST[second.id].first)}’s story true?</p><div class="pick">${opt('second', 'true', 'True', T.second)}${opt('second', 'false', 'False', T.second)}</div></div>${nudge}`; break;
    case 6: body = `<div class="lineup" style="grid-template-columns:1fr 1fr;max-width:300px">${face(first.id, 'happy')}${face(second.id, 'happy')}</div><p class="sting">${esc(t.ending)}</p>
      <ul>${t.lessons.map(l => `<li>${esc(l)}</li>`).join('')}</ul>
      ${T.bridgeHidden ? '' : `<div class="story" style="border-left:4px solid var(--red)"><p style="margin:0 0 8px">${esc(t.bridge)}</p><button type="button" class="ghost" data-t="hidebridge" style="padding:0;min-height:32px">Got it</button></div>`}
      <button type="button" class="go" data-go="#case-${cases[0].id}" style="width:100%">Play Case ${cases[0].id}</button>`; break;
  }
  $('#app').innerHTML = `<div class="top"><div class="wrap"><a href="#home">← The Affair</a><b>Tutorial · ${esc(t.title)}</b><span></span></div></div><main class="tut"><div class="wrap">${prog}<div class="${anim ? 'step' : ''}">${body}</div></div></main>`;
}
function tut(act, v) {
  T.nudge = '';
  const go = () => { T.step++; T.nudge = ''; renderTutorial(); scrollTo(0, 0); };
  if (act === 'next') return go();
  if (act === 'story') { T.story = v; if (v !== TUT.answer.story) { T.nudge = TUT.storyHint; return renderTutorial(); } return go(); }
  if (act === 'hide') {
    T.hide = v;
    if (T.step === 2) return go();
    if (v !== TUT.answer.hide) T.nudge = TUT.hideHint;
    return renderTutorial();
  }
  if (act === 'open') { T.opened = true; return renderTutorial(); }
  if (act === 'pin') {
    if (T.pinned) return;
    T.pins = T.pins.includes(v) ? T.pins.filter(x => x !== v) : [...T.pins, v].slice(-2);
    if (T.pins.length === 2) {
      if (TUT.proof.every(id => T.pins.includes(id))) T.pinned = true;
      else T.nudge = TUT.pinHint;
    }
    return renderTutorial();
  }
  if (act === 'second') { T.second = v; if (v !== TUT.answer.second) { T.nudge = 'Nothing in the file contradicts her. No proof, so the story stands.'; return renderTutorial(); } keep('tut-done', true); return go(); }
  if (act === 'hidebridge') { T.bridgeHidden = true; return renderTutorial(); }
}

// ---- events ----
document.addEventListener('click', e => {
  const b = e.target.closest('button,[data-go]'); if (!b) return;
  const d = b.dataset;
  if (d.go) { if (d.go === '#tutorial') T = null; location.hash = d.go; if (location.hash === d.go) route(); return; }
  if (d.t) return tut(d.t, d.v);
  const c = S && C[S.id];
  if (d.act === 'close') return $('#ev').close();
  if (d.act === 'askno') return $('#ask').close();
  if (d.act === 'resetall') return ask('Reset all progress, including the case?', 'Reset', () => { try { Object.keys(localStorage).filter(k => k.startsWith(KEY)).forEach(k => localStorage.removeItem(k)); } catch (e) {} S = null; T = null; route(); });
  if (d.act === 'start') { S.started = true; save(); return renderCase(c); }
  if (d.tab) { S.tab = d.tab; S.justOpened = null; S.justLead = null; save(); renderCase(c); return scrollTo(0, 0); }
  if (d.item) { const it = itemById(c, d.item); return showEvidence(it.id, it.title, [it]); }
  if (d.leadRead) { const l = c.leads.find(x => x.id === d.leadRead); return showEvidence(l.id, l.title, l.items); }
  if (d.lead) {
    const l = c.leads.find(x => x.id === d.lead), left = c.budget - spent(c);
    return ask(`Spend ${l.cost} point${l.cost > 1 ? 's' : ''} on “${l.title}”? You'll have ${left - l.cost} left.`, `Spend ${l.cost}`, () => {
      S.opened.push(l.id); S.justLead = l.id; S.justOpened = l.items.map(i => i.id); save(); renderCase(c);
      setTimeout(() => showEvidence(l.id, l.title, l.items), 450);
    });
  }
  if (d.board) { const v = d.v === 'true' ? true : d.v === 'false' ? false : d.v; S.board[d.board] = { ...(S.board[d.board] || {}), [d.field]: v }; save(); return keepScroll(() => renderCase(c)); }
  if (d.where) { S.where = d.where; save(); return keepScroll(() => renderCase(c)); }
  if (d.pin) { S.pins = S.pins.includes(d.pin) ? S.pins.filter(x => x !== d.pin) : [...S.pins, d.pin].slice(-2); save(); return keepScroll(() => renderCase(c)); }
  if (d.act === 'submit') return ask(S.pins.length === 2 ? 'This is final. Make your accusation?' : 'You haven’t pinned a proof, so the partner won’t count as proved and unspent points won’t score. Accuse anyway?', 'Accuse', () => { S.result = score(c, S); save(); renderCase(c); });
  if (d.act === 'skip') return $('#beats').classList.add('instant');
  if (d.act === 'copy') { const t = $('#shareText').textContent; const done = () => { b.textContent = 'Copied'; }; try { navigator.clipboard.writeText(t).then(done, () => selectShare()); } catch (err) { selectShare(); } return; }
  if (d.act === 'resetcase') return ask(`Start Case ${c.id} again from scratch?`, 'Start again', () => { const id = S.id; try { localStorage.removeItem(KEY + 'case-' + id); } catch (e) {} S = null; caseState(id); route(); });
});
function selectShare() { const r = document.createRange(); r.selectNodeContents($('#shareText')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
function keepScroll(fn) { const y = scrollY; fn(); scrollTo(0, y); }
$('#ev').addEventListener('click', e => { if (e.target === $('#ev')) $('#ev').close(); });

async function boot() {
  try {
    const get = p => fetch(p).then(r => { if (!r.ok) throw new Error(p); return r.json(); });
    manifest = await get('cases/manifest.json');
    [CAST, TUT, ...cases] = await Promise.all(['cast.json', manifest.tutorial, ...manifest.cases].map(file => get('cases/' + file)));
    C = Object.fromEntries(cases.map(c => [c.id, c]));
    route();
  } catch (e) { $('#app').innerHTML = `<div class="wrap"><p style="padding:40px 0">The case files didn't load. Refresh to try again.</p></div>`; }
}
boot();
