/* Game Cờ vua: luật đầy đủ (nhập thành, bắt tốt qua đường, phong cấp tự động thành Hậu) + máy đấu */
(function () {
  const V = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
  const N = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
  const K = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
  const B = [[-1, -1], [-1, 1], [1, -1], [1, 1]], Rk = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  const isW = c => c >= 'A' && c <= 'Z', ok = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;
  const esc = s => { const d = document.createElement('div'); d.textContent = s; return d.innerHTML; };

  function start() {
    const b = Array(64).fill('');
    'rnbqkbnr'.split('').forEach((c, i) => { b[i] = c; b[56 + i] = c.toUpperCase(); b[8 + i] = 'p'; b[48 + i] = 'P'; });
    return { b, t: 'w', cast: { K: 1, Q: 1, k: 1, q: 1 }, ep: -1, half: 0 };
  }
  function ray(b, r, c, dr, dc) { r += dr; c += dc; while (ok(r, c)) { const x = b[r * 8 + c]; if (x) return x; r += dr; c += dc; } return ''; }
  function att(b, sq, byW) {
    const r = sq >> 3, c = sq & 7, pr = byW ? r + 1 : r - 1;
    for (const dc of [-1, 1]) if (ok(pr, c + dc) && b[pr * 8 + c + dc] === (byW ? 'P' : 'p')) return true;
    for (const [dr, dc] of N) if (ok(r + dr, c + dc) && b[(r + dr) * 8 + c + dc] === (byW ? 'N' : 'n')) return true;
    for (const [dr, dc] of K) if (ok(r + dr, c + dc) && b[(r + dr) * 8 + c + dc] === (byW ? 'K' : 'k')) return true;
    for (const [dr, dc] of B) { const x = ray(b, r, c, dr, dc); if (x === (byW ? 'B' : 'b') || x === (byW ? 'Q' : 'q')) return true; }
    for (const [dr, dc] of Rk) { const x = ray(b, r, c, dr, dc); if (x === (byW ? 'R' : 'r') || x === (byW ? 'Q' : 'q')) return true; }
    return false;
  }
  function gen(p) {
    const { b, t, cast, ep } = p, w = t === 'w', out = [];
    const add = (f, to, x) => out.push(x ? { f, t: to, p: x } : { f, t: to });
    for (let f = 0; f < 64; f++) {
      const c = b[f]; if (!c || isW(c) !== w) continue;
      const r = f >> 3, col = f & 7, l = c.toLowerCase();
      if (l === 'p') {
        const d = w ? -1 : 1, r1 = r + d; if (r1 < 0 || r1 > 7) continue;
        const promo = r1 === (w ? 0 : 7), push = to => { if (promo) for (const x of 'qrbn') add(f, to, x); else add(f, to); };
        if (!b[r1 * 8 + col]) { push(r1 * 8 + col); if (r === (w ? 6 : 1) && !b[(r1 + d) * 8 + col]) add(f, (r1 + d) * 8 + col); }
        for (const dc of [-1, 1]) { const cc = col + dc; if (cc < 0 || cc > 7) continue; const to = r1 * 8 + cc, tc = b[to]; if ((tc && isW(tc) !== w) || to === ep) push(to); }
      } else if (l === 'n' || l === 'k') {
        for (const [dr, dc] of l === 'n' ? N : K) { if (!ok(r + dr, col + dc)) continue; const to = (r + dr) * 8 + col + dc, tc = b[to]; if (!tc || isW(tc) !== w) add(f, to); }
        if (l === 'k' && f === (w ? 60 : 4) && !att(b, f, !w)) {
          const base = w ? 56 : 0, rk = w ? 'R' : 'r';
          if (cast[w ? 'K' : 'k'] && b[base + 7] === rk && !b[base + 5] && !b[base + 6] && !att(b, base + 5, !w) && !att(b, base + 6, !w)) add(f, base + 6);
          if (cast[w ? 'Q' : 'q'] && b[base] === rk && !b[base + 1] && !b[base + 2] && !b[base + 3] && !att(b, base + 3, !w) && !att(b, base + 2, !w)) add(f, base + 2);
        }
      } else {
        for (const [dr, dc] of l === 'b' ? B : l === 'r' ? Rk : B.concat(Rk)) {
          let rr = r + dr, cc = col + dc;
          while (ok(rr, cc)) { const tc = b[rr * 8 + cc]; if (tc && isW(tc) === w) break; add(f, rr * 8 + cc); if (tc) break; rr += dr; cc += dc; }
        }
      }
    }
    return out;
  }
  function make(p, m) {
    const b = p.b.slice(), c = b[m.f], w = isW(c), l = c.toLowerCase(), cast = { ...p.cast };
    let ep = -1, cap = b[m.t];
    b[m.t] = m.p ? (w ? m.p.toUpperCase() : m.p) : c; b[m.f] = '';
    if (l === 'p') { if (m.t === p.ep) { b[w ? m.t + 8 : m.t - 8] = ''; cap = 'x'; } if (Math.abs(m.t - m.f) === 16) ep = (m.f + m.t) / 2; }
    if (l === 'k') {
      if (Math.abs(m.t - m.f) === 2) { const base = w ? 56 : 0; if (m.t > m.f) { b[base + 5] = b[base + 7]; b[base + 7] = ''; } else { b[base + 3] = b[base]; b[base] = ''; } }
      if (w) { cast.K = 0; cast.Q = 0; } else { cast.k = 0; cast.q = 0; }
    }
    for (const [sq, k] of [[63, 'K'], [56, 'Q'], [7, 'k'], [0, 'q']]) if (m.f === sq || m.t === sq) cast[k] = 0;
    return { b, t: p.t === 'w' ? 'b' : 'w', cast, ep, half: (l === 'p' || cap) ? 0 : p.half + 1 };
  }
  const king = (p, w) => p.b.indexOf(w ? 'K' : 'k');
  const inCheck = p => att(p.b, king(p, p.t === 'w'), p.t !== 'w');
  function legal(p) { const w = p.t === 'w'; return gen(p).filter(m => { const q = make(p, m); return !att(q.b, king(q, w), !w); }); }
  function status(p, ms) {
    if (!ms.length) return inCheck(p) ? 'mate' : 'stalemate';
    if (p.half >= 100) return 'fifty';
    const pcs = p.b.filter(x => x && x.toLowerCase() !== 'k');
    if (!pcs.length || (pcs.length === 1 && 'nb'.includes(pcs[0].toLowerCase()))) return 'material';
    return null;
  }
  function ev(p) {
    let s = 0;
    for (let i = 0; i < 64; i++) {
      const c = p.b[i]; if (!c) continue;
      const w = isW(c), l = c.toLowerCase(), r = i >> 3, col = i & 7, cen = 7 - Math.abs(r - 3.5) - Math.abs(col - 3.5);
      let v = V[l];
      if (l === 'n' || l === 'b') v += cen * 4; else if (l === 'p') v += cen * 2 + (w ? 6 - r : r - 1) * 5; else if (l === 'k') v -= cen * 3;
      s += w ? v : -v;
    }
    return p.t === 'w' ? s : -s;
  }
  const ord = (p, m) => (p.b[m.t] ? V[p.b[m.t].toLowerCase()] * 10 - V[p.b[m.f].toLowerCase()] : 0) + (m.p ? 800 : 0);
  function nega(p, d, a, b) {
    const ms = legal(p); if (!ms.length) return inCheck(p) ? -99000 - d : 0;
    if (d === 0) return ev(p);
    ms.sort((x, y) => ord(p, y) - ord(p, x));
    let best = -1e9;
    for (const m of ms) { const s = -nega(make(p, m), d - 1, -b, -a); if (s > best) best = s; if (best > a) a = best; if (a >= b) break; }
    return best;
  }
  function pick(p, depth, rnd) {
    const ms = legal(p); if (!ms.length) return null;
    if (rnd && Math.random() < rnd) return ms[Math.floor(Math.random() * ms.length)];
    let best = null, bs = -1e9;
    for (const m of ms) { const s = -nega(make(p, m), depth - 1, -1e9, 1e9) + Math.random() * 6; if (s > bs) { bs = s; best = m; } }
    return best;
  }
  function perft(p, d) { if (!d) return 1; let n = 0; for (const m of legal(p)) n += perft(make(p, m), d - 1); return n; }
  window.ChessEngine = { start, legal, make, inCheck, status, pick, perft, att };

  const GL = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
  const WHY = { mate: 'Chiếu hết', stalemate: 'Hòa do hết nước đi (bí)', fifty: 'Hòa theo luật 50 nước', material: 'Hòa do không đủ quân chiếu hết' };
  GAMEDEFS.chess = {
    id: 'chess', name: 'Cờ vua', icon: 'chess', desc: 'Đấu trí trên bàn cờ 64 ô. Người cầm quân trắng đi trước.', minP: 2, maxP: 2,
    levels: ['Dễ', 'Vừa', 'Khó'],
    rules: ['Bấm vào quân của bạn rồi bấm ô muốn đi tới (ô có chấm tròn là nước đi hợp lệ).', 'Có đủ nhập thành, bắt tốt qua đường; tốt đi tới cuối bàn tự phong thành Hậu.', 'Chiếu hết vua đối phương để thắng.'],
    init(players) { return { players, pos: start(), last: null, over: null }; },
    turnOf: S => S.players[S.pos.t === 'w' ? 0 : 1].id,
    tag: (S, id) => S.players[0].id === id ? '⚪' : '⚫',
    apply(S, id, mv) {
      if (S.over) return { err: 'Ván đã kết thúc.' };
      const i = S.players.findIndex(p => p.id === id);
      if (mv.resign) { if (i < 0) return { err: 'Bạn không chơi ván này.' }; S.over = { win: S.players[1 - i].id, why: 'Đối thủ đầu hàng' }; return { S }; }
      if (i < 0 || S.players[S.pos.t === 'w' ? 0 : 1].id !== id) return { err: 'Chưa tới lượt bạn.' };
      const ms = legal(S.pos), m = ms.find(x => x.f === mv.f && x.t === mv.t && (!x.p || x.p === (mv.p || 'q')));
      if (!m) return { err: 'Nước đi không hợp lệ.' };
      S.pos = make(S.pos, m); S.last = { f: m.f, t: m.t };
      const nm = legal(S.pos), st = status(S.pos, nm);
      if (st) S.over = { win: st === 'mate' ? id : null, why: WHY[st] };
      return { S };
    },
    leave(S, id) { const i = S.players.findIndex(p => p.id === id); if (i >= 0 && !S.over) S.over = { win: S.players[1 - i].id, why: 'Đối thủ đã rời phòng' }; return S; },
    ai(S, id, level) { const m = pick(S.pos, [1, 2, 3][level] || 2, level === 0 ? 0.35 : 0); return m ? { f: m.f, t: m.t, p: 'q' } : null; },
    render(el, S, c) {
      const pos = S.pos, w0 = S.players[0].id === c.me, w1 = S.players[1].id === c.me, flip = w1;
      const col = w0 ? 'w' : w1 ? 'b' : null, myTurn = !S.over && col === pos.t;
      const ms = myTurn ? legal(pos) : [];
      if (!myTurn) c.ui.sel = null;
      const sel = c.ui.sel == null ? -1 : c.ui.sel, tg = ms.filter(m => m.f === sel).map(m => m.t);
      const chk = !S.over && inCheck(pos) ? king(pos, pos.t === 'w') : -1;
      let h = '';
      for (let k = 0; k < 64; k++) {
        const i = flip ? 63 - k : k, r = i >> 3, cc = i & 7, x = pos.b[i];
        h += `<div class="sq ${(r + cc) % 2 ? 'd' : 'l'} ${sel === i ? 'sel' : ''} ${S.last && (S.last.f === i || S.last.t === i) ? 'last' : ''} ${chk === i ? 'chk' : ''}" data-i="${i}">${x ? `<span class="pc ${isW(x) ? 'pw' : 'pb'}">${GL[x.toLowerCase()]}&#xFE0E;</span>` : ''}${tg.includes(i) ? '<i class="dot"></i>' : ''}</div>`;
      }
      const note = S.over ? '' : chk >= 0 ? 'Vua đang bị chiếu!' : myTurn ? 'Đến lượt bạn' : col ? 'Đang chờ đối thủ…' : 'Bạn đang xem';
      el.innerHTML = `<div class="cnote">${note}</div><div class="cb">${h}</div>`;
      el.querySelector('.cb').onclick = e => {
        const q = e.target.closest('.sq'); if (!q || !myTurn) return;
        const i = +q.dataset.i, x = pos.b[i], own = x && isW(x) === (col === 'w');
        if (sel >= 0 && tg.includes(i)) { c.ui.sel = null; c.send({ f: sel, t: i, p: 'q' }); }
        else { c.ui.sel = own ? i : null; c.rerender(); }
      };
    }
  };
})();
