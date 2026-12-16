// Shared by the browser, route validator and tests. No storage or DOM access.
export const points = {
  story: { x: 0, n: 2, p: 5 },
  hiding: { x: 0, n: 4, p: 10 },
  where: { x: 0, n: 6, p: 15 },
  partner: 25, saved: 5, limit: 15
};

export function investigation(c, opened) {
  const selected = c.leads.filter(l => opened.includes(l.id));
  const cost = selected.reduce((sum, l) => sum + l.cost, 0);
  if (selected.length !== opened.length || cost > c.budget)
    throw new RangeError('Unknown, repeated or unaffordable lead');
  const have = new Set([...c.opening, ...selected.flatMap(l => l.items)].map(i => i.id));
  return { have, cost };
}

export const supported = (sets, have) =>
  sets.some(set => set.length > 0 && set.every(id => have.has(id)));

export function score(c, {opened, board, where: location, pins}) {
  const {have, cost} = investigation(c, opened);
  const sol = c.solution;
  const level = (correct, key) => !correct ? 'x' : supported(c.proves[key], have) ? 'p' : 'n';
  const cards = c.board.map(({id}) => {
    const truth = sol.cards[id], answer = board[id] || {};
    const story = level(answer.story === truth.story, id + '.story');
    const hiding = level(answer.hiding === truth.hiding, id + '.hiding');
    return {id, story, hiding, pts: points.story[story] + points.hiding[hiding]};
  });
  const where = level(location === sol.where, 'where');
  const pairCorrect = cards.every(({id}) =>
    (board[id]?.hiding === 'affair') === (sol.cards[id].hiding === 'affair'));
  const pinCorrect = pins.length === 2 && new Set(pins).size === 2 &&
    pins.every(id => have.has(id)) &&
    sol.partnerProofs.some(pair => pair.length === 2 && pair.every(id => pins.includes(id)));
  const partner = pairCorrect && pinCorrect;
  const complete = partner && where === 'p' && cards.every(x => x.story === 'p' && x.hiding === 'p');
  const left = c.budget - cost;
  const bonus = complete ? Math.min(points.limit, left * points.saved) : 0;
  const base = cards.reduce((sum, x) => sum + x.pts, 0) + points.where[where] + (partner ? points.partner : 0);
  return {cards, where, partner, pinCorrect, complete, left, bonus, base, total: base + bonus};
}
