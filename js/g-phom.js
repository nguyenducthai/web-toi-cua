/* Phỏm (Tá Lả): 2–4 người, 9 lá (người đi đầu 10 lá). Bốc hoặc ăn bài, đánh 1 lá; mỗi người đánh 4 lá thì hạ bài, ít điểm nhất thắng. Ù là thắng ngay. */
(function () {
  const C = window.Cards, V = C.val;
  function meldsWith(c, cards) {                              // các phỏm (bộ hoặc sảnh) chứa lá c
    const out = [], v = V(c), s = c & 3, same = cards.filter(x => V(x) === v && x !== c);
    for (let i = 0; i < same.length; i++) for (let j = i + 1; j < same.length; j++) out.push([c, same[i], same[j]]);
    if (same.length >= 3) out.push([c, ...same.slice(0, 3)]);
    const have = {}; cards.filter(x => (x & 3) === s).forEach(x => { have[V(x)] = x; });
    for (let lo = v; lo >= 1 && have[lo]; lo--) for (let hi = v; hi <= 13 && have[hi]; hi++) if (hi - lo >= 2) out.push(Array.from({ length: hi - lo + 1 }, (_, k) => have[lo + k]));
    return out;
  }
  const memo = new Map();
  function best(cards) {                                      // cách chia ít điểm rác nhất: { s: điểm, m: các phỏm, l: lá rác }
    if (!cards.length) return { s: 0, m: [], l: [] };
    const key = cards.slice().sort((a, b) => a - b).join(','); if (memo.has(key)) return memo.get(key);
    const c = cards[0], rest = cards.slice(1), r0 = best(rest);
    let b = { s: V(c) + r0.s, m: r0.m, l: [c, ...r0.l] };
    for (const m of meldsWith(c, cards)) { const r = best(cards.filter(x => !m.includes(x))); if (r.s < b.s) b = { s: r.s, m: [m, ...r.m], l: r.l }; }
    if (memo.size > 6000) memo.clear(); memo.set(key, b); return b;
  }
  function canEat(G, p) {
    if (G.phase !== 'draw' || !G.lastDisc) return null;
    const x = G.lastDisc.card; let pick = null, bs = 99;
    meldsWith(x, p.hand.concat([x])).forEach(m => { const rest = p.hand.filter(c => !m.includes(c)), s = best(rest).s; if (s < bs) { bs = s; pick = m; } });
    return pick;
  }
  function next(G) {
    const P = G.players, i = P.findIndex(x => x.id === G.turn);
    for (let s = 1; s <= P.length; s++) { const q = P[(i + s) % P.length]; if (!q.out) { G.turn = q.id; G.phase = 'draw'; return; } }
  }
  function finish(G, why) {
    G.over = true; const alive = G.players.filter(p => !p.out);
    alive.forEach(p => { p.pts = best(p.hand).s; });
    const w = alive.reduce((a, b) => (b.pts < a.pts ? b : a)); G.win = w.id;
    G.msg = why + ' Điểm: ' + alive.map(p => p.name + ' ' + p.pts).join(' · ') + '.';
  }
  function discard(G, p, card) {
    p.hand = p.hand.filter(c => c !== card); p.disc.push(card); G.lastDisc = { by: p.id, card };
    if (!p.hand.length || (best(p.hand).s === 0)) { G.over = true; G.win = p.id; G.msg = '🎉 ' + p.name + ' Ù rồi! Tất cả bài đã thành phỏm.'; return; }
    const alive = G.players.filter(x => !x.out);
    if (alive.every(x => x.disc.length >= 4)) return finish(G, 'Đã đánh đủ 4 vòng, hạ bài!');
    next(G);
  }
  function worst(p, extra) {                                  // lá nên đánh: bỏ đi sẽ còn ít điểm rác nhất
    const h = extra ? p.hand.concat(extra) : p.hand; let bc = h[0], bs = 999;
    h.forEach(c => { const s = best(h.filter(x => x !== c)).s - V(c) * 0.01; if (s < bs) { bs = s; bc = c; } }); return bc;
  }
  function draw(G, p) { if (!G.deck.length) { finish(G, 'Hết bài trong lô.'); return false; } p.hand.push(G.deck.pop()); G.phase = 'discard'; return true; }
  function eat(G, p, m) {
    const x = G.lastDisc.card, from = G.players.find(q => q.id === G.lastDisc.by);
    if (from) from.disc = from.disc.filter(c => c !== x);
    p.hand = p.hand.filter(c => !m.includes(c)); p.melds.push(m.slice().sort((a, b) => a - b)); G.lastDisc = null; G.phase = 'discard';
  }
  GameKit.register({
    id: 'phom', name: 'Phỏm (Tá Lả)', emoji: '🂡', tag: 'Bốc, ăn, đánh bài. Ít điểm rác nhất thắng, ù là thắng luôn!', botTag: 'Bạn và 3 Bot', botCount: 3, botDelay: 1100, bots: true, min: 2, max: 4, turnSec: 45,
    rules: ['2 đến 4 người. Mỗi người 9 lá, người đi đầu 10 lá và đánh trước. Quân A nhỏ nhất (A = 1), K = 13.', 'Phỏm là 3 lá trở lên cùng số (bộ) hoặc cùng chất liên tiếp (sảnh, A chỉ đứng đầu: A-2-3).', 'Đến lượt: bốc 1 lá từ lô, hoặc ĂN lá người trước vừa đánh nếu tạo được phỏm (phỏm ăn được hạ ra bàn). Sau đó đánh 1 lá.', 'Ù: nếu sau khi đánh, toàn bộ bài còn lại đều thành phỏm thì thắng ngay.', 'Mỗi người đánh đủ 4 lá (hoặc hết bài lô) thì hạ bài: tính điểm các lá rác sau khi chia phỏm tốt nhất; ít điểm nhất thắng.', 'Hết giờ sẽ tự bốc bài và đánh lá bất lợi nhất.'],
    newGame(players) {
      const d = C.shuffle(C.deck()); let k = 0;
      const P = players.map((p, i) => { const n = i === 0 ? 10 : 9, hand = d.slice(k, k + n).sort((a, b) => a - b); k += n; return { id: p.id, name: p.name, out: false, hand, melds: [], disc: [] }; });
      return { players: P, deck: d.slice(k), turn: P[0].id, phase: 'discard', lastDisc: null, over: false, win: null, msg: '' };
    },
    apply(G, id, a) {
      const p = G.players.find(x => x.id === id); if (!p || p.out || G.over) return 'Bạn không ở trong ván này.';
      if (a.type === 'giveup') {
        if (a.why === 'hết giờ' && G.turn === id) { if (G.phase === 'draw' && !draw(G, p)) return null; discard(G, p, worst(p)); return null; }
        p.out = true; p.hand = []; const alive = G.players.filter(x => !x.out);
        if (alive.length === 1) { G.over = true; G.win = alive[0].id; G.msg = p.name + ' ' + (a.why || 'đã rời ván') + '.'; } else if (G.turn === id) next(G);
        return null;
      }
      if (G.turn !== id) return 'Chưa tới lượt bạn.';
      if (a.type === 'draw') { if (G.phase !== 'draw') return 'Bạn cần đánh một lá.'; draw(G, p); return null; }
      if (a.type === 'eat') {
        if (G.phase !== 'draw') return 'Bạn cần đánh một lá.'; const m = canEat(G, p); if (!m) return 'Không ăn được: lá này không tạo thành phỏm với bài của bạn.';
        eat(G, p, m); if (!p.hand.length) { G.over = true; G.win = p.id; G.msg = '🎉 ' + p.name + ' ăn xong và hết bài: Ù!'; } return null;
      }
      if (a.type === 'discard') { if (G.phase !== 'discard') return 'Hãy bốc hoặc ăn bài trước.'; if (!p.hand.includes(a.card)) return 'Chọn một lá trong tay để đánh.'; discard(G, p, a.card); return null; }
      return 'Hành động không hợp lệ.';
    },
    botFail: { type: 'giveup', why: 'hết giờ' },
    bot(G, id) {
      const p = G.players.find(x => x.id === id);
      if (G.phase === 'draw') return canEat(G, p) && Math.random() < .85 ? { type: 'eat' } : { type: 'draw' };
      return { type: 'discard', card: worst(p) };
    },
    render(el, G, ctx) {
      const me = G.players.find(p => p.id === ctx.me), sel = ctx.keep.sel || (ctx.keep.sel = { c: null });
      if (me && !me.hand.includes(sel.c)) sel.c = null;
      const mini = cs => cs.map(c => C.html(c, { sm: true, dis: true })).join('');
      const opp = G.players.filter(p => p.id !== ctx.me).map(p => `<div class="opp ${G.turn === p.id && !G.over ? 'turn' : ''} ${p.out ? 'dead' : ''}"><b>${GameKit.esc(p.name)}</b>${C.back(p.hand.length, 10)}
        ${p.melds.length ? `<div class="mm">Phỏm ăn: ${p.melds.map(m => `<span class="hand sm">${mini(m)}</span>`).join('')}</div>` : ''}<div class="mm">Đã đánh: <span class="hand sm">${mini(p.disc)}</span></div>${G.over && !p.out ? `<div class="mm">Bài: <span class="hand sm">${mini(p.hand)}</span> (${p.pts == null ? '' : p.pts + ' điểm'})</div>` : ''}</div>`).join('');
      const eatM = ctx.mine && me ? canEat(G, me) : null, top = G.lastDisc ? G.lastDisc.card : null;
      const mid = `<div class="tbl"><div class="mm">Lô bài còn <b>${G.deck.length}</b> lá</div>${top != null ? `<div class="mm">Lá vừa đánh: ${C.html(top, { sm: false, dis: true, hl: !!eatM })}</div>` : ''}<small>${G.over ? '' : G.phase === 'draw' ? 'Bốc bài hoặc ăn lá vừa đánh' : 'Chọn một lá rồi bấm Đánh'}</small></div>`;
      const mine = me ? `${me.melds.length ? `<div class="mm center">Phỏm đã ăn: ${me.melds.map(m => `<span class="hand sm">${mini(m)}</span>`).join('')}</div>` : ''}
        <div class="hand">${me.hand.map(c => C.html(c, { sel: sel.c === c, dis: !ctx.inGame || G.over })).join('')}</div>${G.over ? `<p class="center">Điểm rác của bạn: <b>${me.pts == null ? best(me.hand).s : me.pts}</b></p>` : ''}` : '';
      const ctl = ctx.mine ? `<div class="gm-foot">${G.phase === 'draw' ? `<button class="btn-play" id="pDraw">Bốc bài</button> <button class="pill" id="pEat" ${eatM ? '' : 'disabled'}>Ăn ${top != null ? C.label(top) : ''}</button>` : `<button class="btn-play" id="pDis" ${sel.c == null ? 'disabled' : ''}>Đánh lá đã chọn</button>`} <button class="pill" id="pHint">💡 Gợi ý</button></div>` : '';
      el.innerHTML = `<div class="cardtable"><div class="opps">${opp}</div>${mid}${mine}${ctl}</div>`;
      const q = s => el.querySelector(s), h = el.querySelector('.hand:not(.sm)');
      if (h && !G.over) h.onclick = e => { const b = e.target.closest('.pc'); if (!b || b.disabled) return; const c = +b.dataset.c; sel.c = sel.c === c ? null : c; ctx.redraw(); };
      if (q('#pDraw')) q('#pDraw').onclick = () => ctx.act({ type: 'draw' });
      if (q('#pEat')) q('#pEat').onclick = () => ctx.act({ type: 'eat' });
      if (q('#pDis')) q('#pDis').onclick = () => { const e = ctx.act({ type: 'discard', card: sel.c }); if (!e) sel.c = null; };
      if (q('#pHint')) q('#pHint').onclick = () => { if (G.phase === 'draw') ctx.say(eatM ? 'Gợi ý: nên ĂN lá này để tạo phỏm.' : 'Gợi ý: hãy bốc bài.'); else { sel.c = worst(me); ctx.redraw(); } };
    }
  });
})();
