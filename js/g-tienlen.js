/* Tiến Lên Miền Nam: 2–4 người, 13 lá, chặt heo. Ai hết bài trước thắng. */
(function () {
  const C = window.Cards;
  function analyze(cs) {                                     // nhận diện bộ bài
    const n = cs.length; if (!n) return null;
    const c = cs.slice().sort((a, b) => a - b), r = c.map(x => x >> 2);
    if (n === 1) return { t: 'single', n: 1, k: c[0] };
    if (r.every(x => x === r[0])) return n === 2 ? { t: 'pair', n: 2, k: c[1] } : n === 3 ? { t: 'triple', n: 3, k: c[2] } : n === 4 ? { t: 'quad', n: 4, k: c[3] } : null;
    if (n >= 3 && r[n - 1] < 12 && r.every((x, i) => !i || x === r[i - 1] + 1)) return { t: 'straight', n, k: c[n - 1] };
    if (n >= 6 && n % 2 === 0 && r[n - 1] < 12 && r.every((x, i) => i % 2 ? x === r[i - 1] : (!i || x === r[i - 1] + 1))) return { t: 'dthong', n: n / 2, k: c[n - 1] };
    return null;
  }
  function beats(p, q) {
    if (p.t === q.t && p.n === q.n) return q.k > p.k;
    const two = p.t === 'single' && (p.k >> 2) === 12, twos = p.t === 'pair' && (p.k >> 2) === 12;
    if (two) return q.t === 'quad' || (q.t === 'dthong' && q.n >= 3);        // chặt heo
    if (twos) return q.t === 'quad' || (q.t === 'dthong' && q.n >= 4);       // chặt đôi heo
    if (p.t === 'quad') return q.t === 'dthong' && q.n >= 4;
    if (p.t === 'dthong' && p.n === 3) return q.t === 'dthong' && q.n >= 4;
    return false;
  }
  function moves(hand) {                                      // mọi bộ bài có thể đánh từ tay bài
    const h = hand.slice().sort((a, b) => a - b), by = {}, out = [];
    h.forEach(c => (by[c >> 2] = by[c >> 2] || []).push(c));
    const push = cs => { const a = analyze(cs); if (a) out.push({ cards: cs, a }); };
    h.forEach(c => push([c]));
    Object.values(by).forEach(g => {
      for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) { push([g[i], g[j]]); for (let k = j + 1; k < g.length; k++) push([g[i], g[j], g[k]]); }
      if (g.length === 4) push(g.slice());
    });
    for (let s = 0; s <= 9; s++) {
      if (!by[s]) continue; const rs = [];
      for (let r = s; r <= 11 && by[r]; r++) { rs.push(r); if (rs.length >= 3) by[r].forEach(lc => push(rs.map((x, i) => i === rs.length - 1 ? lc : by[x][0]))); }
    }
    for (let s = 0; s <= 9; s++) {
      if (!(by[s] && by[s].length >= 2)) continue; const rs = [];
      for (let r = s; r <= 11 && by[r] && by[r].length >= 2; r++) {
        rs.push(r); if (rs.length >= 3) { const base = rs.slice(0, -1).flatMap(x => by[x].slice(0, 2)); push(base.concat(by[r].slice(0, 2))); push(base.concat(by[r].slice(-2))); }
      }
    }
    return out;
  }
  function check(G, p, cards) {
    if (!cards || !cards.length) return 'Hãy chọn bài để đánh.';
    if (new Set(cards).size !== cards.length || !cards.every(c => p.hand.includes(c))) return 'Bài không hợp lệ.';
    const a = analyze(cards); if (!a) return 'Bộ bài không hợp lệ (đơn, đôi, sám, tứ quý, sảnh, đôi thông).';
    if (G.first) { const mn = Math.min(...p.hand); if (!cards.includes(mn)) return 'Nước đầu tiên phải đánh kèm lá nhỏ nhất (' + C.label(mn) + ').'; }
    if (G.last && !beats(G.last.a, a)) return 'Bài này không chặn được bài trên bàn.';
    return null;
  }
  function advance(G) {
    const P = G.players, n = P.length, i = P.findIndex(x => x.id === G.turn);
    for (let s = 1; s <= n; s++) {
      const q = P[(i + s) % n]; if (q.out) continue;
      if (G.last && q.id === G.last.by) { G.last = null; G.passed = []; G.turn = q.id; return; }     // cả vòng không ai chặn
      if (G.passed.includes(q.id)) continue;
      G.turn = q.id; return;
    }
    G.last = null; G.passed = [];
  }
  function play(G, p, cards) {
    p.hand = p.hand.filter(c => !cards.includes(c)); const a = analyze(cards);
    G.last = { by: p.id, cards: cards.slice().sort((x, y) => x - y), a }; G.first = false;
    if (!p.hand.length) { G.over = true; G.win = p.id; G.msg = 'Hết bài đầu tiên! ' + G.players.filter(x => x.id !== p.id && !x.out).map(x => x.name + ' còn ' + x.hand.length + ' lá').join(', ') + '.'; return; }
    advance(G);
  }
  function eliminate(G, p, why) {
    p.out = true; p.hand = [];
    const alive = G.players.filter(x => !x.out);
    if (alive.length === 1) { G.over = true; G.win = alive[0].id; G.msg = p.name + ' ' + (why || 'đã rời ván') + '.'; return; }
    if (G.last && G.last.by === p.id) { G.last = null; G.passed = []; }
    if (G.turn === p.id) advance(G);
  }
  function auto(G, p) {                                       // hết giờ: bỏ lượt, hoặc đánh lá nhỏ nhất
    if (G.last) { G.passed.push(p.id); advance(G); } else play(G, p, [Math.min(...p.hand)]);
  }
  function suggest(G, id) {
    const p = G.players.find(x => x.id === id), ms = moves(p.hand).filter(m => !check(G, p, m.cards));
    const others = G.players.filter(x => x.id !== id && !x.out), minOpp = Math.min(...others.map(x => x.hand.length));
    if (!ms.length) return G.last ? { type: 'pass' } : { type: 'play', cards: [Math.min(...p.hand)] };
    const hasTwo = m => m.cards.some(c => (c >> 2) === 12), chop = m => m.a.t === 'quad' || m.a.t === 'dthong';
    if (!G.last) {
      const pool = ms.filter(m => !chop(m) && !hasTwo(m)); const use = pool.length ? pool : ms;
      use.sort((x, y) => Math.min(...x.cards) - Math.min(...y.cards) || y.a.n - x.a.n);
      return { type: 'play', cards: use[0].cards };
    }
    const plain = ms.filter(m => !chop(m)).sort((x, y) => x.a.k - y.a.k);
    const urgent = minOpp <= 3 || p.hand.length <= 5;
    if (plain.length) { const m = plain[0]; if (hasTwo(m) && !urgent) return { type: 'pass' }; return { type: 'play', cards: m.cards }; }
    const ch = ms.filter(chop).sort((x, y) => x.a.n - y.a.n || x.a.k - y.a.k);
    if (ch.length && (urgent || (G.last.a.t === 'single' && (G.last.a.k >> 2) === 12))) return { type: 'play', cards: ch[0].cards };
    return { type: 'pass' };
  }
  GameKit.register({
    id: 'tienlen', name: 'Tiến Lên Miền Nam', emoji: '🃏', tag: 'Đánh hết bài trước tiên! Chặt heo, đôi thông, tứ quý.', botTag: 'Bạn và 3 Bot', botCount: 3, botDelay: 1000, bots: true, min: 2, max: 4, turnSec: 40,
    rules: ['2 đến 4 người, mỗi người 13 lá. Thứ tự lá: 3 < 4 < … < K < A < 2; chất: ♠ < ♣ < ♦ < ♥.', 'Nước đầu tiên phải đánh kèm lá nhỏ nhất. Các bộ hợp lệ: đơn, đôi, sám (3 lá), tứ quý, sảnh (từ 3 lá liên tiếp, không có 2), đôi thông (từ 3 đôi liên tiếp).', 'Muốn chặn phải đánh cùng bộ, cùng số lá và lớn hơn. Bỏ lượt thì phải chờ đến vòng sau.', 'Chặt heo: tứ quý hoặc 3 đôi thông chặt 1 heo; tứ quý hoặc 4 đôi thông chặt đôi heo.', 'Ai hết bài đầu tiên thắng (ván này chưa tính hạng nhì, ba).', 'Hết giờ sẽ tự động bỏ lượt hoặc đánh lá nhỏ nhất.'],
    newGame(players) {
      const d = C.shuffle(C.deck()), P = players.map((p, i) => ({ id: p.id, name: p.name, out: false, hand: d.slice(i * 13, i * 13 + 13).sort((a, b) => a - b) }));
      let s = 0, mn = 99; P.forEach((p, i) => { const m = Math.min(...p.hand); if (m < mn) { mn = m; s = i; } });
      return { players: P, turn: P[s].id, last: null, passed: [], first: true, over: false, win: null, msg: '' };
    },
    apply(G, id, a) {
      const p = G.players.find(x => x.id === id); if (!p || p.out || G.over) return 'Bạn không ở trong ván này.';
      if (a.type === 'giveup') { if (a.why === 'hết giờ' && G.turn === id) { auto(G, p); return null; } eliminate(G, p, a.why || 'đã đầu hàng'); return null; }
      if (G.turn !== id) return 'Chưa tới lượt bạn.';
      if (a.type === 'pass') { if (!G.last) return 'Bạn đang mở vòng mới nên không thể bỏ lượt.'; G.passed.push(id); advance(G); return null; }
      if (a.type === 'play') { const e = check(G, p, a.cards); if (e) return e; play(G, p, a.cards); return null; }
      return 'Hành động không hợp lệ.';
    },
    botFail: { type: 'giveup', why: 'hết giờ' },
    bot: (G, id) => suggest(G, id),
    render(el, G, ctx) {
      const me = G.players.find(p => p.id === ctx.me), sel = ctx.keep.sel || (ctx.keep.sel = new Set());
      if (me) [...sel].forEach(c => { if (!me.hand.includes(c)) sel.delete(c); });
      const opp = G.players.filter(p => p.id !== ctx.me).map(p => `<div class="opp ${G.turn === p.id && !G.over ? 'turn' : ''} ${p.out ? 'dead' : ''}"><b>${GameKit.esc(p.name)}</b>${C.back(p.hand.length)}${G.passed.includes(p.id) ? '<small>bỏ lượt</small>' : ''}</div>`).join('');
      const who = G.last ? (G.players.find(p => p.id === G.last.by) || {}).name : '';
      const table = G.last ? `<small>${GameKit.esc(who)} đánh:</small><div class="hand sm">${G.last.cards.map(c => C.html(c, { sm: true, dis: true })).join('')}</div>` : `<small>${G.over ? '' : 'Bàn trống: người có lượt được đánh bất kỳ bộ nào hợp lệ.'}</small>`;
      const hand = me && me.hand.length ? `<div class="hand">${me.hand.map(c => C.html(c, { sel: sel.has(c), dis: !ctx.inGame || G.over })).join('')}</div>` : '';
      const ctl = ctx.mine ? `<div class="gm-foot"><button class="btn-play" id="tPlay">Đánh</button> <button class="pill" id="tPass" ${G.last ? '' : 'disabled'}>Bỏ lượt</button> <button class="pill" id="tHint">💡 Gợi ý</button> <button class="pill" id="tClr">Bỏ chọn</button></div>` : '';
      el.innerHTML = `<div class="cardtable"><div class="opps">${opp}</div><div class="tbl">${table}</div>${hand}${ctl}</div>`;
      el.querySelector('.hand:not(.sm)') && (el.querySelector('.hand:not(.sm)').onclick = e => { const b = e.target.closest('.pc'); if (!b || b.disabled) return; const c = +b.dataset.c; sel.has(c) ? sel.delete(c) : sel.add(c); ctx.redraw(); });
      const q = s => el.querySelector(s);
      if (q('#tPlay')) q('#tPlay').onclick = () => { const cs = [...sel]; const e = ctx.act({ type: 'play', cards: cs }); if (!e) sel.clear(); };
      if (q('#tPass')) q('#tPass').onclick = () => { ctx.act({ type: 'pass' }); sel.clear(); };
      if (q('#tClr')) q('#tClr').onclick = () => { sel.clear(); ctx.redraw(); };
      if (q('#tHint')) q('#tHint').onclick = () => { const h = suggest(G, ctx.me); sel.clear(); if (h.type === 'play') h.cards.forEach(c => sel.add(c)); else ctx.say('Gợi ý: bạn nên bỏ lượt.'); ctx.redraw(); };
    }
  });
})();
