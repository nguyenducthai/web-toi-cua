/* Game Cờ Caro (15x15, 5 quân liên tiếp) */
(function () {
  const N = 15, DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]];
  const at = (b, r, c) => (r < 0 || c < 0 || r >= N || c >= N) ? -1 : b[r * N + c];
  function line(b, r, c, p) {                       // dãy quân p đi qua ô (r,c) dài nhất
    for (const [dr, dc] of DIRS) {
      const cells = [r * N + c];
      for (const s of [1, -1]) { let i = 1; while (at(b, r + dr * i * s, c + dc * i * s) === p) { cells.push((r + dr * i * s) * N + c + dc * i * s); i++; } }
      if (cells.length >= 5) return cells;
    }
    return null;
  }
  function pat(b, r, c, p) {                        // điểm thế cờ nếu đặt p vào (r,c)
    let sc = 0;
    for (const [dr, dc] of DIRS) {
      let n = 1, open = 0;
      for (const s of [1, -1]) { let i = 1; while (at(b, r + dr * i * s, c + dc * i * s) === p) { n++; i++; } if (at(b, r + dr * i * s, c + dc * i * s) === 0) open++; }
      if (n >= 5) sc += 100000;
      else if (n === 4) sc += open === 2 ? 10000 : open === 1 ? 1000 : 0;
      else if (n === 3) sc += open === 2 ? 1000 : open === 1 ? 100 : 0;
      else if (n === 2) sc += open === 2 ? 100 : open === 1 ? 10 : 0;
      else sc += open === 2 ? 10 : 1;
    }
    return sc;
  }
  GameKit.register({
    id: 'caro', name: 'Cờ Caro', emoji: '❌', tag: 'Xếp đủ 5 quân liên tiếp theo hàng, cột hoặc đường chéo để chiến thắng!',
    botTag: 'Đấu một mình với máy', botName: 'Máy 🤖', min: 2, max: 2, botDelay: 600,
    rules: ['Bàn cờ 15 x 15, hai người lần lượt đặt quân (X đi trước).', 'Ai xếp được 5 quân liên tiếp theo hàng ngang, dọc hoặc chéo trước thì thắng.', 'Bàn đầy mà chưa ai thắng là hòa.'],
    newGame(players) {
      return { players: [{ id: players[0].id, name: players[0].name, out: false, tag: '❌' }, { id: players[1].id, name: players[1].name, out: false, tag: '⭕' }],
        turn: players[0].id, board: Array(N * N).fill(0), last: null, line: null, over: false, win: null, msg: '' };
    },
    apply(G, pid, a) {
      const k = G.players.findIndex(p => p.id === pid);
      if (k < 0 || G.over) return 'Bạn không ở trong ván này.';
      if (a.type === 'giveup') { G.over = true; G.win = G.players[1 - k].id; G.players[k].out = true; G.msg = G.players[k].name + ' ' + (a.why || 'đầu hàng') + '.'; return null; }
      if (G.turn !== pid) return 'Chưa tới lượt bạn.';
      if (!(a.i >= 0 && a.i < N * N) || G.board[a.i]) return 'Ô này đã có quân.';
      G.board[a.i] = k + 1; G.last = a.i;
      const ln = line(G.board, Math.floor(a.i / N), a.i % N, k + 1);
      if (ln) { G.over = true; G.win = pid; G.line = ln; G.msg = 'Đã xếp đủ 5 quân liên tiếp!'; }
      else if (G.board.every(x => x)) { G.over = true; G.msg = 'Bàn cờ đã đầy.'; }
      else G.turn = G.players[1 - k].id;
      return null;
    },
    bot(G, pid) {
      const me = G.players.findIndex(p => p.id === pid) + 1, foe = 3 - me, b = G.board;
      if (!b.some(x => x)) return { type: 'place', i: 7 * N + 7 };
      let best = -1, picks = [];
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        if (b[r * N + c]) continue;
        let near = false;
        for (let dr = -2; dr <= 2 && !near; dr++) for (let dc = -2; dc <= 2; dc++) if (at(b, r + dr, c + dc) > 0) { near = true; break; }
        if (!near) continue;
        const s = pat(b, r, c, me) * 1.1 + pat(b, r, c, foe);
        if (s > best) { best = s; picks = [r * N + c]; } else if (s === best) picks.push(r * N + c);
      }
      return picks.length ? { type: 'place', i: picks[Math.floor(Math.random() * picks.length)] } : null;
    },
    render(el, G, ctx) {
      const win = new Set(G.line || []);
      let h = '';
      for (let i = 0; i < N * N; i++) {
        const v = G.board[i];
        h += `<button class="cc ${v === 1 ? 'x' : v === 2 ? 'o' : ''} ${G.last === i ? 'last' : ''} ${win.has(i) ? 'win' : ''}" data-i="${i}" ${v || !ctx.mine ? 'disabled' : ''}>${v === 1 ? '✕' : v === 2 ? '◯' : ''}</button>`;
      }
      el.innerHTML = `<div class="caro">${h}</div>`;
      el.querySelector('.caro').onclick = e => { const b = e.target.closest('.cc'); if (b && !b.disabled) ctx.act({ type: 'place', i: +b.dataset.i }); };
    }
  });
})();
