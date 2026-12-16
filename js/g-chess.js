/* Game Cờ Vua: luật đầy đủ (chiếu, chiếu hết, nhập thành, bắt tốt qua đường, phong hậu tự động) */
(function () {
  const KN = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
  const KG = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
  const BD = [[-1, -1], [-1, 1], [1, -1], [1, 1]], RD = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  const opp = c => c === 'w' ? 'b' : 'w';
  const ok = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;

  function attacked(b, sq, by) {
    const r = sq >> 3, c = sq & 7, pr = by === 'w' ? r + 1 : r - 1;
    for (const dc of [-1, 1]) if (ok(pr, c + dc) && b[pr * 8 + c + dc] === by + 'P') return true;
    for (const [dr, dc] of KN) if (ok(r + dr, c + dc) && b[(r + dr) * 8 + c + dc] === by + 'N') return true;
    for (const [dr, dc] of KG) if (ok(r + dr, c + dc) && b[(r + dr) * 8 + c + dc] === by + 'K') return true;
    for (const [ds, t] of [[BD, 'B'], [RD, 'R']]) for (const [dr, dc] of ds) {
      let rr = r + dr, cc = c + dc;
      while (ok(rr, cc)) { const p = b[rr * 8 + cc]; if (p) { if (p[0] === by && (p[1] === t || p[1] === 'Q')) return true; break; } rr += dr; cc += dc; }
    }
    return false;
  }
  const kingSq = (b, col) => b.indexOf(col + 'K');
  function pseudo(s) {
    const { b, side, cas, ep } = s, out = [];
    for (let f = 0; f < 64; f++) {
      const p = b[f]; if (!p || p[0] !== side) continue;
      const r = f >> 3, c = f & 7, t = p[1];
      if (t === 'P') {
        const d = side === 'w' ? -1 : 1, start = side === 'w' ? 6 : 1, last = side === 'w' ? 0 : 7;
        const push = (to, x) => out.push({ f, t: to, p: (to >> 3) === last ? 'Q' : undefined, ...x });
        if (ok(r + d, c) && !b[(r + d) * 8 + c]) {
          push((r + d) * 8 + c);
          if (r === start && !b[(r + 2 * d) * 8 + c]) out.push({ f, t: (r + 2 * d) * 8 + c, dp: true });
        }
        for (const dc of [-1, 1]) if (ok(r + d, c + dc)) {
          const to = (r + d) * 8 + c + dc;
          if (b[to] && b[to][0] !== side) push(to);
          else if (to === ep) out.push({ f, t: to, ep: true });
        }
      } else if (t === 'N' || t === 'K') {
        for (const [dr, dc] of (t === 'N' ? KN : KG)) if (ok(r + dr, c + dc)) { const to = (r + dr) * 8 + c + dc; if (!b[to] || b[to][0] !== side) out.push({ f, t: to }); }
        if (t === 'K' && f === (side === 'w' ? 60 : 4)) {
          const e = opp(side), base = side === 'w' ? 56 : 0;
          if (cas[side + 'K'] && b[base + 7] === side + 'R' && !b[base + 5] && !b[base + 6] && ![base + 4, base + 5, base + 6].some(q => attacked(b, q, e))) out.push({ f, t: base + 6, cs: 'K' });
          if (cas[side + 'Q'] && b[base] === side + 'R' && !b[base + 1] && !b[base + 2] && !b[base + 3] && ![base + 4, base + 3, base + 2].some(q => attacked(b, q, e))) out.push({ f, t: base + 2, cs: 'Q' });
        }
      } else {
        const ds = t === 'B' ? BD : t === 'R' ? RD : BD.concat(RD);
        for (const [dr, dc] of ds) {
          let rr = r + dr, cc = c + dc;
          while (ok(rr, cc)) { const to = rr * 8 + cc, q = b[to]; if (!q) out.push({ f, t: to }); else { if (q[0] !== side) out.push({ f, t: to }); break; } rr += dr; cc += dc; }
        }
      }
    }
    return out;
  }
  function make(s, m) {
    const b = s.b.slice(), side = s.side, cas = { ...s.cas }, piece = b[m.f];
    b[m.t] = m.p ? side + m.p : piece; b[m.f] = null;
    if (m.ep) b[m.t + (side === 'w' ? 8 : -8)] = null;
    if (m.cs === 'K') { b[m.f + 1] = b[m.f + 3]; b[m.f + 3] = null; }
    if (m.cs === 'Q') { b[m.f - 1] = b[m.f - 4]; b[m.f - 4] = null; }
    if (piece[1] === 'K') { cas[side + 'K'] = false; cas[side + 'Q'] = false; }
    for (const q of [m.f, m.t]) { if (q === 0) cas.bQ = false; if (q === 7) cas.bK = false; if (q === 56) cas.wQ = false; if (q === 63) cas.wK = false; }
    return { b, side: opp(side), cas, ep: m.dp ? (m.f + m.t) / 2 : null };
  }
  function legal(s) {
    return pseudo(s).filter(m => { const n = make(s, m); return !attacked(n.b, kingSq(n.b, s.side), n.side); });
  }
  const inCheck = s => attacked(s.b, kingSq(s.b, s.side), opp(s.side));
  function start() {
    const b = Array(64).fill(null), back = ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'];
    for (let c = 0; c < 8; c++) { b[c] = 'b' + back[c]; b[8 + c] = 'bP'; b[48 + c] = 'wP'; b[56 + c] = 'w' + back[c]; }
    return { b, side: 'w', cas: { wK: true, wQ: true, bK: true, bQ: true }, ep: null };
  }

  /* ---- Bot: negamax alpha-beta độ sâu 3 ---- */
  const VAL = { P: 100, N: 320, B: 330, R: 500, Q: 900, K: 0 };
  function evalS(s) {
    let v = 0;
    for (let i = 0; i < 64; i++) {
      const p = s.b[i]; if (!p) continue;
      const r = i >> 3, c = i & 7, cen = 3.5 - Math.max(Math.abs(r - 3.5), Math.abs(c - 3.5)) + 0.5;
      let x = VAL[p[1]] + (p[1] === 'N' || p[1] === 'B' ? cen * 8 : p[1] === 'P' ? (p[0] === 'w' ? 6 - r : r - 1) * 6 + cen * 2 : 0);
      v += p[0] === 'w' ? x : -x;
    }
    return s.side === 'w' ? v : -v;
  }
  function search(s, d, al, be) {
    const ms = legal(s);
    if (!ms.length) return inCheck(s) ? -99000 - d : 0;
    if (d === 0) return evalS(s);
    ms.sort((x, y) => (s.b[y.t] ? VAL[s.b[y.t][1]] : 0) - (s.b[x.t] ? VAL[s.b[x.t][1]] : 0));
    for (const m of ms) {
      const v = -search(make(s, m), d - 1, -be, -al);
      if (v >= be) return be; if (v > al) al = v;
    }
    return al;
  }
  function bestMove(s, depth) {
    const ms = legal(s); let best = -Infinity, pick = [];
    ms.sort(() => Math.random() - .5);
    for (const m of ms) {
      const v = -search(make(s, m), depth - 1, -Infinity, Infinity);
      if (v > best) { best = v; pick = [m]; } else if (v === best) pick.push(m);
    }
    return pick[Math.floor(Math.random() * pick.length)];
  }

  const GL = { K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞', P: '♟' };
  function insufficient(b) {
    const ps = b.filter(Boolean).filter(p => p[1] !== 'K');
    return ps.length === 0 || (ps.length === 1 && (ps[0][1] === 'B' || ps[0][1] === 'N'));
  }
  const def = {
    id: 'chess', name: 'Cờ Vua', emoji: '♟️', tag: 'Chiếu hết vua đối phương để chiến thắng. Trắng đi trước!',
    botTag: 'Đấu một mình với máy', botName: 'Máy 🤖', min: 2, max: 2, botDelay: 500,
    rules: ['Hai người lần lượt đi, quân Trắng đi trước. Bấm vào quân cờ rồi bấm ô muốn đến (chấm tròn là ô đi được).', 'Chiếu hết vua đối phương là thắng. Vua hết nước đi mà không bị chiếu là hòa.', 'Có đủ nhập thành, bắt tốt qua đường. Tốt đến cuối bàn tự phong Hậu.', 'Chưa có luật hòa do lặp nước hoặc 50 nước.'],
    newGame(players) {
      return { players: [{ id: players[0].id, name: players[0].name, out: false, tag: '⚪' }, { id: players[1].id, name: players[1].name, out: false, tag: '⚫' }],
        turn: players[0].id, white: players[0].id, black: players[1].id, s: start(), last: null, check: false, over: false, win: null, msg: '' };
    },
    apply(G, pid, a) {
      const k = G.players.findIndex(p => p.id === pid);
      if (k < 0 || G.over) return 'Bạn không ở trong ván này.';
      if (a.type === 'giveup') { G.over = true; G.win = G.players[1 - k].id; G.players[k].out = true; G.msg = G.players[k].name + ' ' + (a.why || 'đầu hàng') + '.'; return null; }
      if (G.turn !== pid) return 'Chưa tới lượt bạn.';
      const m = legal(G.s).find(x => x.f === a.f && x.t === a.t);
      if (!m) return 'Nước đi không hợp lệ.';
      G.s = make(G.s, m); G.last = [m.f, m.t]; G.turn = G.players[1 - k].id;
      const ms = legal(G.s); G.check = inCheck(G.s);
      if (!ms.length) { G.over = true; if (G.check) { G.win = pid; G.msg = 'Chiếu hết!'; } else G.msg = 'Hết nước đi (hòa cờ).'; }
      else if (insufficient(G.s.b)) { G.over = true; G.msg = 'Không đủ quân để chiếu hết.'; }
      return null;
    },
    bot(G) { const m = bestMove(G.s, 3); return m ? { type: 'move', f: m.f, t: m.t } : null; },
    render(el, G, ctx) {
      const mc = G.white === ctx.me ? 'w' : G.black === ctx.me ? 'b' : null, flip = mc === 'b';
      const sel = ctx.keep.sel, ms = ctx.mine ? legal(G.s) : [];
      const dests = new Set(ms.filter(m => m.f === sel).map(m => m.t));
      const ksq = G.check ? kingSq(G.s.b, G.s.side) : -1;
      let h = '';
      for (let dr = 0; dr < 8; dr++) for (let dc = 0; dc < 8; dc++) {
        const r = flip ? 7 - dr : dr, c = flip ? 7 - dc : dc, i = r * 8 + c, p = G.s.b[i];
        const cls = ['sq', (r + c) % 2 ? 'dk' : 'lt', sel === i ? 'sel' : '', G.last && G.last.includes(i) ? 'lm' : '', ksq === i ? 'chk' : '', dests.has(i) ? (p ? 'dest cap' : 'dest') : ''].join(' ');
        h += `<div class="${cls}" data-i="${i}">${p ? `<span class="pc ${p[0]}">${GL[p[1]]}\uFE0E</span>` : ''}</div>`;
      }
      el.innerHTML = `<div class="chess">${h}</div>`;
      el.querySelector('.chess').onclick = e => {
        const q = e.target.closest('.sq'); if (!q || !ctx.mine) return;
        const i = +q.dataset.i, p = G.s.b[i];
        if (sel != null && dests.has(i)) { ctx.keep.sel = null; ctx.act({ type: 'move', f: sel, t: i }); }
        else { ctx.keep.sel = p && p[0] === G.s.side && ms.some(m => m.f === i) ? i : null; ctx.redraw(); }
      };
    },
    _t: { legal, start, make }
  };
  GameKit.register(def);
  window.__chess = def._t;
})();
