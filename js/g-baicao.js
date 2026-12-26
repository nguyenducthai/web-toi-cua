/* Bài Cào (3 cây): 2–6 người, mỗi người 3 lá, tính điểm hàng đơn vị, lật bài so điểm. */
(function () {
  const C = window.Cards;
  const face = c => (c >> 2) >= 8 && (c >> 2) <= 10;                          // J, Q, K
  const pts = c => { const v = C.val(c); return v >= 10 ? 0 : v; };
  function score(h) {
    const tay = h.every(face), p = h.reduce((s, c) => s + pts(c), 0) % 10;
    return { tay, p, top: Math.max(...h), v: tay ? 100 : p, name: tay ? 'Ba tây (3 hình)' : p === 0 ? '0 điểm (bù)' : p + ' điểm' };
  }
  function cmp(a, b) { return a.v - b.v || a.top - b.top; }
  function flip(G, p) {
    p.shown = true; const rest = G.players.filter(x => !x.out && !x.shown);
    if (rest.length) { G.turn = rest[0].id; return; }
    const alive = G.players.filter(x => !x.out); alive.forEach(x => { x.sc = score(x.hand); });
    const w = alive.reduce((a, b) => (cmp(b.sc, a.sc) > 0 ? b : a)); G.over = true; G.win = w.id;
    G.msg = alive.map(x => x.name + ': ' + x.sc.name).join(' · ') + '.';
  }
  GameKit.register({
    id: 'baicao', name: 'Bài Cào (3 cây)', emoji: '🎴', tag: 'Lật 3 lá, cộng điểm lấy hàng đơn vị. Ba tây là cao nhất!', botTag: 'Bạn và 3 Bot', botCount: 3, botDelay: 900, bots: true, min: 2, max: 6, turnSec: 20,
    rules: ['Mỗi người được chia 3 lá. A = 1 điểm, 2 đến 9 tính đúng số, 10, J, Q, K = 0 điểm.', 'Điểm là hàng đơn vị của tổng 3 lá (ví dụ 7 + 8 + 4 = 19 → 9 điểm). 0 điểm gọi là "bù".', 'Ba tây (3 lá J, Q, K) lớn nhất, sau đó 9, 8, …, 0 điểm.', 'Bằng điểm thì so lá lớn nhất (2 > A > K > … > 3, chất ♥ > ♦ > ♣ > ♠).', 'Lần lượt từng người bấm “Lật bài”; khi tất cả đã lật sẽ so điểm.'],
    newGame(players) {
      const d = C.shuffle(C.deck()), P = players.map((p, i) => ({ id: p.id, name: p.name, out: false, shown: false, hand: d.slice(i * 3, i * 3 + 3).sort((a, b) => a - b) }));
      return { players: P, turn: P[0].id, over: false, win: null, msg: '' };
    },
    apply(G, id, a) {
      const p = G.players.find(x => x.id === id); if (!p || p.out || G.over) return 'Bạn không ở trong ván này.';
      if (a.type === 'giveup') {
        if (a.why === 'hết giờ' && G.turn === id) { flip(G, p); return null; }
        p.out = true; const alive = G.players.filter(x => !x.out);
        if (alive.length === 1) { G.over = true; G.win = alive[0].id; G.msg = p.name + ' ' + (a.why || 'đã rời ván') + '.'; } else if (G.turn === id) { const r = alive.filter(x => !x.shown); if (r.length) G.turn = r[0].id; else flip(G, alive[0]); }
        return null;
      }
      if (G.turn !== id) return 'Chưa tới lượt bạn.';
      if (a.type === 'flip') { flip(G, p); return null; }
      return 'Hành động không hợp lệ.';
    },
    botFail: { type: 'giveup', why: 'hết giờ' },
    bot: () => ({ type: 'flip' }),
    render(el, G, ctx) {
      const cards = (p, open) => `<div class="hand sm2">${p.hand.map(c => open ? C.html(c, { dis: true }) : '<span class="pc back"></span>').join('')}</div>`;
      const row = p => { const mineP = p.id === ctx.me, open = G.over || p.shown || mineP; return `<div class="opp ${G.turn === p.id && !G.over ? 'turn' : ''} ${p.out ? 'dead' : ''} ${G.win === p.id && G.over ? 'win' : ''}"><b>${GameKit.esc(p.name)}</b>${cards(p, open)}<small>${G.over && !p.out ? p.sc.name : p.shown ? 'đã lật' : ''}</small></div>`; };
      const ctl = ctx.mine ? '<div class="gm-foot"><button class="btn-play" id="bFlip">Lật bài</button></div>' : '';
      el.innerHTML = `<div class="cardtable"><div class="opps wrap">${G.players.map(row).join('')}</div>${ctl}</div>`;
      const b = el.querySelector('#bFlip'); if (b) b.onclick = () => ctx.act({ type: 'flip' });
    }
  });
})();
