/* Game Nối Từ */
(function () {
  const norm = s => s.trim().toLowerCase().normalize('NFC').replace(/\s+/g, ' ');
  const first = w => w.split(' ')[0], last = w => w.split(' ').pop();
  const esc = s => { const d = document.createElement('div'); d.textContent = s; return d.innerHTML; };
  let dict = null, arr = [];
  function nextAlive(S, t) { const n = S.players.length; do { t = (t + 1) % n; } while (S.players[t].alive === false); return t; }
  function elim(S, id, why) {
    const p = S.players.find(x => x.id === id); if (!p || p.alive === false || S.over) return S;
    const wasTurn = S.players[S.turn].id === id; p.alive = false; S.log.push({ sys: 1, t: p.name + ' bị loại (' + why + ')' });
    const left = S.players.filter(x => x.alive !== false);
    if (left.length <= 1) S.over = { win: left[0] ? left[0].id : null, why: 'Người cuối cùng còn lại' };
    else if (wasTurn) S.turn = nextAlive(S, S.turn);
    return S;
  }
  const cont = (S, w) => (arr.filter(x => first(x) === last(w) && !S.used.includes(x))).length;
  GAMEDEFS.noitu = {
    id: 'noitu', name: 'Nối Từ', icon: 'noitu', desc: 'Lấy tiếng cuối của từ trước để nối thành từ mới.', minP: 2, maxP: 8, turnMs: 30000,
    levels: ['Dễ', 'Khó'],
    rules: ['Từ phải có nghĩa, gồm 2 tiếng, viết đúng chính tả và dấu.', 'Tiếng đầu của từ bạn nhập phải trùng tiếng cuối của từ trước.', 'Mỗi từ chỉ dùng một lần. Hết 30 giây hoặc bí từ là bị loại.', 'Người cuối cùng còn lại chiến thắng.'],
    prepare() {
      if (dict) return Promise.resolve();
      dict = new Set((window.WORDS_BASE || []).map(norm)); arr = [...dict];
      return fetch('/words.txt').then(r => r.ok ? r.text() : Promise.reject()).then(t => {
        const big = t.split('\n').map(norm).filter(w => w.split(' ').length === 2);
        if (big.length > 200) { dict = new Set(big); arr = [...dict]; }
      }).catch(() => {});
    },
    init(players) {
      const cur = arr[Math.floor(Math.random() * arr.length)];
      return { players: players.map(p => ({ ...p, alive: true })), turn: 0, cur, used: [cur], log: [{ sys: 1, t: 'Từ khởi đầu: ' + cur }], over: null };
    },
    turnOf: S => S.players[S.turn].id,
    apply(S, id, mv) {
      if (S.over) return { err: 'Ván đã kết thúc.' };
      if (mv.resign) return { S: elim(S, id, 'đầu hàng') };
      if (S.players[S.turn].id !== id) return { err: 'Chưa tới lượt bạn.' };
      const w = norm(mv.word || '');
      if (w.split(' ').length !== 2) return { err: 'Từ phải gồm đúng 2 tiếng.' };
      if (first(w) !== last(S.cur)) return { err: 'Tiếng đầu phải là "' + last(S.cur) + '".' };
      if (S.used.includes(w)) return { err: 'Từ này đã được dùng rồi.' };
      if (!dict.has(w)) return { err: 'Từ này chưa có trong từ điển.' };
      S.used.push(w); S.log.push({ id, who: S.players[S.turn].name, w }); S.cur = w; S.turn = nextAlive(S, S.turn);
      return { S };
    },
    timeout: S => elim(S, S.players[S.turn].id, 'hết giờ'),
    leave: (S, id) => elim(S, id, 'đã rời phòng'),
    ai(S, id, level) {
      const opts = arr.filter(w => first(w) === last(S.cur) && !S.used.includes(w));
      if (!opts.length) return null;
      if (level && Math.random() < 0.85) { opts.sort((a, b) => cont(S, a) - cont(S, b)); return { word: opts[0] }; }
      return { word: opts[Math.floor(Math.random() * opts.length)] };
    },
    render(el, S, c) {
      const myTurn = !S.over && !c.spectator && S.players[S.turn].id === c.me;
      el.innerHTML = `<div class="nt"><div id="wLog">${S.log.map(x => x.sys ? `<div class="msg sys">${esc(x.t)}</div>` : `<div class="msg ${x.id === c.me ? 'me' : 'bot'}"><span class="who">${esc(x.who)}</span>${esc(x.w)}</div>`).join('')}</div>
        <div class="hint">Nối bằng tiếng: <b>${esc(last(S.cur))}</b></div>
        <form id="wF" autocomplete="off"><input id="wIn" ${myTurn ? '' : 'disabled'} placeholder="${myTurn ? 'Đến lượt bạn, nhập từ…' : c.spectator ? 'Bạn đang xem' : 'Đang chờ…'}"><button class="btn" ${myTurn ? '' : 'disabled'}>Gửi</button></form></div>`;
      const inp = el.querySelector('#wIn'), lg = el.querySelector('#wLog');
      lg.scrollTop = 1e6;
      if (myTurn) { inp.value = c.ui.val || ''; inp.focus(); }
      inp.oninput = () => { c.ui.val = inp.value; };
      el.querySelector('#wF').onsubmit = e => { e.preventDefault(); const v = inp.value.trim(); if (!v) return; c.ui.val = ''; inp.value = ''; c.send({ word: v }); };
    }
  };
})();
