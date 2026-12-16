// The Scandal: character portraits.
// Portrait.draw(look, expression) returns an SVG string of an anime-style bust.
// look comes from cases/cast.json, optionally merged with a per-case override.
// Expressions: neutral, happy, smug, nervous, shock.
(function (root) {
  const INK = '#2b1d22';

  const hex = h => { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(x => x + x).join(''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); };
  const toHex = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => toHex(hex(a).map((v, i) => v + (hex(b)[i] - v) * t));
  const dark = (c, t) => mix(c, '#1a0f14', t);
  const light = (c, t) => mix(c, '#ffffff', t);
  const mirror = d => d.replace(/(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)/g, (m, x, y) => `${200 - +x} ${y}`);
  const P = (d, attrs) => `<path d="${d}" ${attrs}/>`;

  function merge(base, over) {
    if (!over) return base;
    const out = { ...base, ...over };
    for (const k of ['hair', 'eyes', 'outfit']) if (base[k] || over[k]) out[k] = { ...(base[k] || {}), ...(over[k] || {}) };
    if (over.acc) out.acc = [...new Set([...(base.acc || []), ...over.acc])];
    return out;
  }

  // ---- hair pieces ----------------------------------------------------------------
  const BACK = {
    bob: 'M50 102 Q46 40 100 36 Q154 40 150 102 L152 158 Q140 166 128 158 L72 158 Q60 166 48 158Z',
    long: 'M48 102 Q44 36 100 34 Q156 36 152 102 L160 220 L40 220Z',
    waves: 'M48 102 Q44 36 100 34 Q156 36 152 102 Q160 140 150 162 Q168 192 158 220 L42 220 Q32 192 50 162 Q40 140 48 102Z',
    bun: 'M54 102 Q50 44 100 42 Q150 44 146 102Z',
    mullet: 'M56 104 Q52 46 100 44 Q148 46 144 104 L150 178 Q100 194 50 178Z',
    short: 'M56 104 Q52 46 100 44 Q148 46 144 104 L142 124 L58 124Z'
  };
  const LOCK = {
    bob: 'M56 96 Q46 146 66 160 L76 158 Q64 130 66 98Z',
    long: 'M58 96 Q46 170 56 220 L78 220 Q66 160 68 100Z',
    waves: 'M58 96 Q44 130 58 158 Q46 188 58 220 L80 220 Q68 188 76 160 Q64 130 68 100Z'
  };
  const CAP = {
    smooth: 'M58 100 Q52 44 100 40 Q148 44 142 100 Q138 70 100 64 Q62 70 58 100Z',
    spiky: 'M58 100 L46 72 L63 74 L58 44 L80 56 L88 26 L104 50 L120 28 L125 56 L146 44 L139 74 L155 72 L142 100 Q138 70 100 64 Q62 70 58 100Z',
    buzz: 'M62 94 Q60 52 100 48 Q140 52 138 94 Q134 66 100 60 Q66 66 62 94Z'
  };
  const FRINGE = {
    straight: 'M62 98 Q60 62 100 58 Q140 62 138 98 L132 86 L126 96 L120 82 L112 94 L106 80 L100 92 L94 80 L88 94 L80 82 L74 96 L68 86Z',
    side: 'M62 100 Q58 60 100 56 Q142 60 138 96 Q128 76 104 76 Q86 80 74 96 Q68 92 62 100Z',
    swoop: 'M62 96 Q62 60 100 56 Q138 60 138 94 L130 78 L122 90 L114 70 L106 86 L96 68 L90 84 L80 70 L74 88Z',
    parted: 'M100 58 Q66 60 62 100 Q72 76 98 66Z M100 58 Q134 60 138 100 Q128 76 102 66Z'
  };

  function curls(points, r, fill, stroke) {
    return points.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`).join('');
  }

  // ---- outfits ------------------------------------------------------------------------
  function outfit(o, skin) {
    const c = o.color || '#555', d = dark(c, .3), base = 'M14 220 Q18 178 64 168 Q100 186 136 168 Q182 178 186 220Z';
    const body = fill => P(base, `fill="${fill}" stroke="${INK}" stroke-width="2.5"`);
    const fold = P('M44 220 Q48 196 60 186 M156 220 Q152 196 140 186', `fill="none" stroke="${d}" stroke-width="2" opacity=".6"`);
    switch (o.type) {
      case 'suit': return body(c) + P('M82 170 L100 206 L118 170 Q100 184 82 170Z', 'fill="#f6f4ef"')
        + P('M96 180 L104 180 L108 210 L100 220 L92 210Z', `fill="${o.tie || '#b22'}" stroke="${INK}" stroke-width="1.5"`)
        + P('M82 170 L94 220 M118 170 L106 220', `fill="none" stroke="${d}" stroke-width="3"`)
        + (o.flower ? `<circle cx="132" cy="190" r="6" fill="#fff" stroke="${INK}" stroke-width="1.5"/><circle cx="132" cy="190" r="2.2" fill="#f2c14e"/>` : '') + fold;
      case 'blazer': return body(c) + P('M82 170 L100 204 L118 170 Q100 184 82 170Z', `fill="${o.inner || '#f4f1ea'}"`)
        + P('M82 170 L94 220 M118 170 L106 220', `fill="none" stroke="${d}" stroke-width="3"`) + fold;
      case 'jumper': return body(c) + P('M80 171 Q100 190 120 171', `fill="none" stroke="${d}" stroke-width="7" stroke-linecap="round"`) + fold;
      case 'cardigan': return body(c) + P('M84 170 L99 214 L101 214 L116 170 Q100 182 84 170Z', `fill="${o.inner || light(c, .7)}"`)
        + P('M84 170 L98 220 M116 170 L102 220', `fill="none" stroke="${d}" stroke-width="3"`)
        + `<circle cx="96" cy="198" r="2.6" fill="${d}"/><circle cx="97" cy="210" r="2.6" fill="${d}"/>` + fold;
      case 'hoodie': return body(c) + P('M64 170 Q100 150 136 170 Q100 198 64 170Z', `fill="${d}" stroke="${INK}" stroke-width="2"`)
        + P('M92 180 v22 M108 180 v22', 'stroke="#fff" stroke-width="2.5" stroke-linecap="round"') + fold;
      case 'blouse': return body(c) + P('M84 168 L96 186 L100 172Z M116 168 L104 186 L100 172Z', `fill="${light(c, .55)}" stroke="${INK}" stroke-width="1.5"`) + fold;
      case 'tshirt': case 'blacks': return body(c) + P('M84 169 Q100 184 116 169', `fill="none" stroke="${d}" stroke-width="4"`) + fold;
      case 'tabard': return body('#efe9df') + P('M58 220 L66 172 Q100 192 134 172 L142 220Z', `fill="${c}" stroke="${INK}" stroke-width="2"`)
        + `<circle cx="100" cy="204" r="6" fill="#fff" stroke="${INK}" stroke-width="1.2"/>`;
      case 'dress': return body(skin) + P('M28 220 Q40 196 70 190 Q100 202 130 190 Q160 196 172 220Z', `fill="${c}" stroke="${INK}" stroke-width="2"`)
        + P('M70 191 L74 170 M130 191 L126 170', `stroke="${c}" stroke-width="4"`);
      case 'robe': return body('#f6f6f2') + P('M80 168 L112 220 M120 168 L104 196', 'fill="none" stroke="#d6d6cf" stroke-width="6"');
      case 'fairy': {
        const ruff = Array.from({ length: 9 }, (_, i) => { const t = i / 8, x = 68 + 64 * t, y = 172 + 8 * Math.sin(Math.PI * t); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="7" fill="#fff" stroke="${INK}" stroke-width="1.5"/>`; }).join('');
        const star = (x, y) => P(`M${x} ${y - 6} L${x + 1.6} ${y - 1.6} L${x + 6} ${y} L${x + 1.6} ${y + 1.6} L${x} ${y + 6} L${x - 1.6} ${y + 1.6} L${x - 6} ${y} L${x - 1.6} ${y - 1.6}Z`, 'fill="#fff6a8"');
        return body(c) + ruff + star(50, 202) + star(150, 196) + star(128, 212);
      }
      case 'buttons': {
        const btn = [186, 200, 214].map(y => `<circle cx="88" cy="${y}" r="3.4" fill="#f2c14e" stroke="${INK}" stroke-width="1"/><circle cx="112" cy="${y}" r="3.4" fill="#f2c14e" stroke="${INK}" stroke-width="1"/>`).join('');
        return body(c) + P('M78 171 Q100 184 122 171', 'fill="none" stroke="#f2c14e" stroke-width="6"') + btn;
      }
      case 'horse': return body(c) + `<circle cx="56" cy="200" r="12" fill="${dark(c, .35)}"/><circle cx="146" cy="204" r="10" fill="${dark(c, .35)}"/><circle cx="114" cy="214" r="8" fill="${dark(c, .35)}"/>`
        + P('M70 170 L76 160 L82 172 L88 160 L94 174', `fill="none" stroke="#6b3a1a" stroke-width="5" stroke-linejoin="round"`);
      default: return body(c) + fold;
    }
  }

  // ---- face parts ----------------------------------------------------------------------
  function eye(cx, side, expr, color, age, acc) {
    const cy = 108;
    if (expr === 'happy') return P(`M${cx - 10} ${cy + 3} Q${cx} ${cy - 8} ${cx + 10} ${cy + 3}`, `fill="none" stroke="${INK}" stroke-width="3.6" stroke-linecap="round"`);
    const ry = age === 'old' ? 6.5 : age === 'mid' ? 9 : 11, rx = age === 'old' ? 8.5 : 10;
    let s = `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#fff"/>`;
    if (expr === 'shock') s += `<circle cx="${cx}" cy="${cy + 1}" r="2.8" fill="${INK}"/>`;
    else {
      const ir = Math.min(7, rx - 2), iry = ry - 1;
      s += `<ellipse cx="${cx}" cy="${cy}" rx="${ir}" ry="${iry}" fill="${color}"/>`
        + `<ellipse cx="${cx}" cy="${cy - iry * .38}" rx="${ir}" ry="${iry * .55}" fill="${dark(color, .4)}"/>`
        + `<ellipse cx="${cx}" cy="${cy + 1}" rx="${expr === 'nervous' ? 2.2 : 3.2}" ry="${iry * .45}" fill="#140c12"/>`
        + `<circle cx="${cx - 3}" cy="${cy - iry * .42}" r="${age === 'old' ? 1.8 : 2.8}" fill="#fff"/>`
        + (age === 'old' ? '' : `<circle cx="${cx + 3.2}" cy="${cy + iry * .35}" r="1.4" fill="#fff"/>`);
    }
    const outer = cx + side * 11;
    if (expr === 'smug') {
      s += P(`M${cx - 13} ${cy - ry - 3} L${cx + 13} ${cy - ry - 3} L${cx + 13} ${cy - 1} Q${cx} ${cy - 4} ${cx - 13} ${cy - 1}Z`, 'fill="var(--skin)"')
        + P(`M${cx - 11} ${cy - 1} Q${cx} ${cy - 4.5} ${cx + 11} ${cy - 1}`, `fill="none" stroke="${INK}" stroke-width="3.4" stroke-linecap="round"`);
    } else {
      const top = expr === 'shock' ? cy - ry - 5 : cy - ry - 3.5;
      s += P(`M${cx - 11} ${cy - ry * .5} Q${cx} ${top} ${cx + 11} ${cy - ry * .5}`, `fill="none" stroke="${INK}" stroke-width="3.6" stroke-linecap="round"`);
    }
    s += P(`M${outer} ${cy - ry * .5} l${side * 4} -2.5`, `stroke="${INK}" stroke-width="2.6" stroke-linecap="round"`);
    if (acc.includes('lashes')) s += P(`M${outer} ${cy - ry * .5} l${side * 5} 1 M${outer - side * 3} ${cy - ry * .8} l${side * 3} -4`, `stroke="${INK}" stroke-width="1.8" stroke-linecap="round"`);
    s += P(`M${cx - 7} ${cy + ry + .5} Q${cx} ${cy + ry + 2.2} ${cx + 7} ${cy + ry + .5}`, `fill="none" stroke="${INK}" stroke-width="1.3" opacity=".6"`);
    return s;
  }

  const BROWS = {
    neutral: 'M70 92 Q80 86 92 89', happy: 'M70 88 Q80 82 92 86', shock: 'M70 84 Q80 76 92 81',
    nervous: 'M70 90 Q80 89 92 84', smug: 'M70 91 Q80 87 92 90'
  };
  const MOUTH = {
    neutral: c => P('M94 141 Q100 143.5 106 141', `fill="none" stroke="${c}" stroke-width="2.4" stroke-linecap="round"`),
    happy: c => P('M88 136 Q100 154 112 136 Q100 141 88 136Z', `fill="#8a2a35" stroke="${INK}" stroke-width="2" stroke-linejoin="round"`) + P('M94 146 Q100 150 106 146', 'fill="none" stroke="#e8707e" stroke-width="3" stroke-linecap="round"'),
    smug: c => P('M91 141 Q102 145.5 111 136 M111 136 l3.5 -1', `fill="none" stroke="${c}" stroke-width="2.6" stroke-linecap="round"`),
    shock: () => `<ellipse cx="100" cy="144" rx="6" ry="8.5" fill="#5a1a24" stroke="${INK}" stroke-width="2"/>`,
    nervous: c => P('M88 142 q2.75 -3 5.5 0 t5.5 0 t5.5 0 t5.5 0', `fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round"`)
  };

  function blush() {
    const one = x => `<ellipse cx="${x}" cy="128" rx="10" ry="4.5" fill="#ff7d8f" opacity=".45"/>` + P(`M${x - 6} 131 l3 -5 M${x - 1} 131 l3 -5 M${x + 4} 131 l3 -5`, 'stroke="#e0506a" stroke-width="1.2" stroke-linecap="round"');
    return one(76) + one(124);
  }

  function draw(lookIn, expr) {
    const L = lookIn || {};
    expr = expr || 'neutral';
    const skin = L.skin || '#f3c6a8', sd = dark(skin, .22), h = L.hair || {}, hc = h.color || '#333', ho = dark(hc, .55);
    const acc = L.acc || [], age = L.age || 'young', o = L.outfit || {}, eyeC = (L.eyes && L.eyes.color) || '#4a3a2a';
    const hairAttr = `fill="${hc}" stroke="${ho}" stroke-width="2" stroke-linejoin="round"`;
    const old = age === 'old' || acc.includes('wrinkles');
    let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 220" preserveAspectRatio="xMidYMax meet" style="--skin:${skin}">`;

    // behind the head
    if (h.hijab) s += P('M46 106 Q42 32 100 28 Q158 32 154 106 Q158 154 136 182 L64 182 Q42 154 46 106Z', `fill="${h.hijab}" stroke="${INK}" stroke-width="2.5"`);
    else if (h.back === 'bun') s += `<circle cx="100" cy="36" r="22" ${hairAttr}/>` + P(BACK.bun, hairAttr);
    else if (BACK[h.back]) s += P(BACK[h.back], hairAttr);
    if (h.cap === 'perm') s += curls([[50, 104], [48, 82], [56, 60], [72, 44], [90, 36], [110, 36], [128, 44], [144, 60], [152, 82], [150, 104]], 16, hc, ho);

    // neck and body
    s += `<rect x="87" y="138" width="26" height="40" fill="${skin}" stroke="${INK}" stroke-width="2"/>`
      + P('M87 148 Q100 162 113 148 L113 160 Q100 170 87 160Z', `fill="${sd}"`);
    s += outfit(o, skin);
    if (h.hijab) s += P('M58 166 Q100 198 142 166 L152 204 Q100 226 48 204Z', `fill="${h.hijab}" stroke="${INK}" stroke-width="2"`);
    if (acc.includes('pearls')) s += Array.from({ length: 11 }, (_, i) => { const t = i / 10; return `<circle cx="${(80 + 40 * t).toFixed(1)}" cy="${(170 + 12 * Math.sin(Math.PI * t)).toFixed(1)}" r="3.2" fill="#fbf8f2" stroke="#bdb4a6" stroke-width="1"/>`; }).join('');

    // ears and face
    if (!h.hijab) {
      const big = acc.includes('big-ears');
      s += `<ellipse cx="${big ? 57 : 60}" cy="112" rx="${big ? 10 : 7}" ry="${big ? 15 : 11}" fill="${skin}" stroke="${INK}" stroke-width="2"/>`
        + `<ellipse cx="${big ? 143 : 140}" cy="112" rx="${big ? 10 : 7}" ry="${big ? 15 : 11}" fill="${skin}" stroke="${INK}" stroke-width="2"/>`;
    }
    s += P('M62 96 Q60 134 82 154 Q92 164 100 166 Q108 164 118 154 Q140 134 138 96 Q138 52 100 50 Q62 52 62 96Z', `fill="${skin}" stroke="${INK}" stroke-width="2.5"`);
    s += P('M138 96 Q138 132 118 154 Q108 164 100 166 Q114 150 124 128 Q132 110 130 92Z', `fill="${sd}" opacity=".55"`);
    if (h.fringe && h.fringe !== 'none') s += P('M64 94 Q100 76 136 94 L136 102 Q100 86 64 102Z', `fill="${sd}" opacity=".45"`);
    if (acc.includes('stubble')) s += P('M66 118 Q70 148 100 166 Q130 148 134 118 Q128 146 100 158 Q72 146 66 118Z', `fill="${hc}" opacity=".25"`);

    // features
    const browC = h.cap === 'bald' || ['#e8e8e8', '#f0f0f0', '#dcdcdc'].includes(hc) ? '#9a948c' : dark(hc, .35);
    const browD = BROWS[expr] || BROWS.neutral;
    s += P(browD + ' ' + mirror(browD).replace(/^M/, 'M'), `fill="none" stroke="${browC}" stroke-width="${old ? 5.5 : 4}" stroke-linecap="round"`);
    s += eye(82, -1, expr, eyeC, age, acc) + eye(118, 1, expr, eyeC, age, acc);
    if (old) s += P('M67 110 l-5 -2 M67 114 l-5 1 M133 110 l5 -2 M133 114 l5 1 M74 123 Q82 126 90 123 M110 123 Q118 126 126 123 M86 132 Q83 140 88 147 M114 132 Q117 140 112 147', `fill="none" stroke="${sd}" stroke-width="1.6" stroke-linecap="round" opacity=".9"`);
    s += P('M101 116 Q99 124 96 126 Q99 127.5 102 126', `fill="none" stroke="${dark(skin, .4)}" stroke-width="2" stroke-linecap="round"`);
    if (acc.includes('freckles')) s += [[78, 124], [84, 126], [81, 129], [116, 126], [122, 124], [119, 129]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.3" fill="${dark(skin, .35)}"/>`).join('');
    if (acc.includes('flush') || ['shock', 'nervous', 'happy'].includes(expr)) s += blush();
    if (acc.includes('moustache')) s += P('M80 134 Q90 125 100 132 Q110 125 120 134 Q110 142 100 136 Q90 142 80 134Z', `fill="${hc}" stroke="${ho}" stroke-width="1.5"`);
    else s += (MOUTH[expr] || MOUTH.neutral)(acc.includes('lips') ? '#b8325a' : '#6a2a2a');
    if (acc.includes('moustache') && (expr === 'shock' || expr === 'happy')) s += MOUTH[expr]('#6a2a2a').replace(/cy="144"/, 'cy="146"').replace(/M88 136/, 'M90 140');

    // front hair
    if (h.hijab) {
      s += P('M62 104 Q58 56 100 52 Q142 56 138 104 Q134 68 100 62 Q66 68 62 104Z', `fill="${h.hijab}" stroke="${INK}" stroke-width="2.2"`)
        + P('M70 152 Q100 180 130 152 L138 172 Q100 196 62 172Z', `fill="${h.hijab}" stroke="${INK}" stroke-width="2"`)
        + P('M72 64 Q100 54 128 64', `fill="none" stroke="${light(h.hijab, .35)}" stroke-width="4" stroke-linecap="round" opacity=".7"`);
    } else {
      if (LOCK[h.back]) s += P(LOCK[h.back], hairAttr) + P(mirror(LOCK[h.back]), hairAttr);
      if (h.cap === 'perm') s += P('M56 100 Q50 46 100 40 Q150 46 144 100 Q138 70 100 64 Q62 70 56 100Z', `fill="${hc}"`);
      else if (h.cap === 'curly') s += curls([[62, 88], [64, 68], [76, 52], [92, 44], [108, 44], [124, 52], [136, 68], [138, 88]], 12, hc, ho) + P('M60 98 Q54 50 100 46 Q146 50 140 98 Q136 70 100 64 Q64 70 60 98Z', `fill="${hc}"`);
      else if (CAP[h.cap]) s += P(CAP[h.cap], hairAttr + (h.cap === 'buzz' ? ' opacity=".9"' : ''));
      if (h.cap === 'bald') {
        s += P('M84 60 Q96 54 110 56', 'fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".55"');
        if (h.combover) s += P('M68 72 Q100 52 134 66 M70 79 Q100 62 132 73', `fill="none" stroke="${hc}" stroke-width="2.6" stroke-linecap="round"`);
      }
      if (h.tufts) { const t = 'M60 102 Q49 92 54 78 Q60 86 67 84 Q62 93 65 102Z'; s += P(t, hairAttr) + P(mirror(t), hairAttr); }
      if (h.fringe === 'curls') s += curls([[70, 70], [82, 64], [94, 61], [106, 61], [118, 64], [130, 70]], 8.5, hc, ho);
      else if (FRINGE[h.fringe]) s += P(FRINGE[h.fringe], hairAttr);
      if (h.cap && !['bald', 'buzz'].includes(h.cap)) s += P('M72 64 Q100 54 128 64 M80 72 Q90 68 96 69', `fill="none" stroke="${light(hc, .45)}" stroke-width="4" stroke-linecap="round" opacity=".7"`);
    }

    // accessories
    if (acc.includes('sunglasses-head')) s += `<rect x="72" y="56" width="24" height="12" rx="5" fill="#1b1b1b"/><rect x="104" y="56" width="24" height="12" rx="5" fill="#1b1b1b"/>` + P('M96 61 Q100 58 104 61', 'fill="none" stroke="#1b1b1b" stroke-width="2.5"');
    const gl = 'stroke="#3a2a2a" stroke-width="2.5" fill="#fff" fill-opacity=".1"';
    if (acc.includes('glasses-round')) s += `<circle cx="82" cy="108" r="13" ${gl}/><circle cx="118" cy="108" r="13" ${gl}/>` + P('M95 107 Q100 103 105 107 M69 105 L62 103 M131 105 L138 103', 'fill="none" stroke="#3a2a2a" stroke-width="2.5"');
    if (acc.includes('glasses-rect')) s += `<rect x="68" y="99" width="27" height="18" rx="5" ${gl}/><rect x="105" y="99" width="27" height="18" rx="5" ${gl}/>` + P('M95 106 Q100 103 105 106 M68 104 L62 102 M132 104 L138 102', 'fill="none" stroke="#3a2a2a" stroke-width="2.5"');
    if (acc.includes('earrings') && !h.hijab) s += `<circle cx="60" cy="127" r="3.6" fill="#e8b923" stroke="${INK}" stroke-width="1"/><circle cx="140" cy="127" r="3.6" fill="#e8b923" stroke="${INK}" stroke-width="1"/>`;
    if (acc.includes('headset')) s += P('M56 100 Q54 36 100 34 Q146 36 144 100', 'fill="none" stroke="#222" stroke-width="5"') + '<rect x="48" y="96" width="14" height="26" rx="6" fill="#222"/><rect x="138" y="96" width="14" height="26" rx="6" fill="#222"/>' + P('M56 120 Q66 148 90 148', 'fill="none" stroke="#222" stroke-width="3"') + '<circle cx="92" cy="148" r="4" fill="#222"/>';
    if (expr === 'nervous') s += P('M148 78 q7 11 0 15 q-7 -4 0 -15Z', 'fill="#cfe9ff" stroke="#5aa0d8" stroke-width="1.5"');
    if (expr === 'shock') s += P('M150 62 l10 -8 M154 74 l13 -2 M146 52 l4 -12', `stroke="${INK}" stroke-width="2.5" stroke-linecap="round"`);
    return s + '</svg>';
  }

  root.Portrait = { draw, merge };
  if (typeof module !== 'undefined') module.exports = root.Portrait;
})(typeof window !== 'undefined' ? window : globalThis);
