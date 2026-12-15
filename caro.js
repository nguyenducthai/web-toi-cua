/* Game Cờ Caro: bàn 15x15, xếp 5 quân liên tiếp để thắng */
(function () {
  const N = 15, D = [[0, 1], [1, 0], [1, 1], [1, -1]];
  const inb = (r, c) => r >= 0 && r < N && c >= 0 && c < N;
  function five(b, i, p) {
    const r0 = (i / N) | 0, c0 = i % N;
    for (const [dr, dc] of D) {
      const line = [i];
      for (const sg of [1, -1]) { let r = r0 + dr * sg, c = c0 + dc * sg; while (inb(r, c) && b[r * N + c] === p) { line.push(r * N + c); r += dr * sg; c += dc * sg; } }
      if (line.length >= 5) return line;
    }
    return null;
  }
  function pat(b, i, p) {
    const r0 = (i / N) | 0, c0 = i % N; let s = 0;
    for (const [dr, dc] of D) {
      let n = 1, o = 0;
      for (const sg of [1, -1]) { let r = r0 + dr * sg, c = c0 + dc * sg; while (inb(r, c) && b[r * N + c] === p) { n++; r += dr * sg; c += dc * sg; } if (inb(r, c) && !b[r * N + c]) o++; }
      s += n >= 5 ? 1e5 : n === 4 ? (o === 2 ? 1e4 : o ? 1e3 : 0) : n === 3 ? (o === 2 ? 1e3 : o ? 100 : 0) : n === 2 ? (o === 2 ? 100 : o ? 10 : 0) : o;
    }
    return s;
  }
  GAMEDEFS.caro = {
    id: 'caro', name: 'Cờ Caro', icon: 'caro', desc: 'Xếp 5 quân liên tiếp theo hàng, cột hoặc đường chéo. X đi trước.', minP: 2, maxP: 2,
    levels: ['Dễ', 'Vừa', 'Khó'],
    rules: ['Bấm vào ô trống để đặt quân của bạn.', 'Ai xếp được 5 quân liên tiếp (ngang, dọc, chéo) trước sẽ thắng.', 'Hãy chặn đối thủ khi họ sắp có 4 quân liền nhau!'],
    init(players) { return { players, b: Array(N * N).fill(0), turn: 0, last: -1, win: null, over: null }; },
    turnOf: S => S.players[S.turn].id,
    tag: (S, id) => S.players[0].id === id ? '✕' : '◯',
    apply(S, id, mv) {
      if (S.over) return { err: 'Ván đã kết thúc.' };
      const k = S.players.findIndex(p => p.id === id);
      if (mv.resign) { if (k < 0) return { err: 'Bạn không chơi ván này.' }; S.over = { win: S.players[1 - k].id, why: 'Đối thủ đầu hàng' }; return { S }; }
      if (k !== S.turn) return { err: 'Chưa tới lượt bạn.' };
      const i = mv.i; if (!(i >= 0 && i < N * N) || S.b[i]) return { err: 'Ô này đã có quân.' };
      const p = S.turn + 1; S.b[i] = p; S.last = i;
      const line = five(S.b, i, p);
      if (line) { S.win = line; S.over = { win: id, why: 'Xếp được 5 quân liên tiếp' }; }
      else if (S.b.every(x => x)) S.over = { win: null, why: 'Bàn cờ đã đầy' };
      else S.turn = 1 - S.turn;
      return { S };
    },
    leave(S, id) { const k = S.players.findIndex(p => p.id === id); if (k >= 0 && !S.over) S.over = { win: S.players[1 - k].id, why: 'Đối thủ đã rời phòng' }; return S; },
    ai(S, id, level) {
      const b = S.b, me = S.turn + 1, op = 3 - me;
      if (!b.some(x => x)) return { i: 112 };
      let best = -1, bs = -1;
      for (let i = 0; i < N * N; i++) {
        if (b[i]) continue; const r = (i / N) | 0, c = i % N; let near = false;
        for (let dr = -2; dr <= 2 && !near; dr++) for (let dc = -2; dc <= 2; dc++) if (inb(r + dr, c + dc) && b[(r + dr) * N + c + dc]) { near = true; break; }
        if (!near) continue;
        const sc = pat(b, i, me) + pat(b, i, op) * (level ? 1.1 : 0.8) - (Math.abs(r - 7) + Math.abs(c - 7)) + Math.random() * (level === 0 ? 400 : 4);
        if (sc > bs) { bs = sc; best = i; }
      }
      return { i: best };
    },
    render(el, S, c) {
      const k = S.players.findIndex(p => p.id === c.me), myTurn = !S.over && k === S.turn, win = new Set(S.win || []);
      let h = '';
      for (let i = 0; i < N * N; i++) {
        const v = S.b[i];
        h += `<div class="cc ${v ? '' : 'e'} ${i === S.last ? 'last' : ''} ${win.has(i) ? 'win' : ''}" data-i="${i}">${v === 1 ? '<span class="x">✕</span>' : v === 2 ? '<span class="o">◯</span>' : ''}</div>`;
      }
      el.innerHTML = `<div class="cnote">${S.over ? '' : myTurn ? 'Đến lượt bạn (' + (k === 0 ? '✕' : '◯') + ')' : k >= 0 ? 'Đang chờ đối thủ…' : 'Bạn đang xem'}</div><div class="cg">${h}</div>`;
      el.querySelector('.cg').onclick = e => { const q = e.target.closest('.cc'); if (!q || !myTurn) return; c.send({ i: +q.dataset.i }); };
    }
  };
})();
