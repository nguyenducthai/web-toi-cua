/* Game Nối Từ */
(function () {
  const TONES = 'oà:òa oá:óa oả:ỏa oã:õa oạ:ọa oè:òe oé:óe oẻ:ỏe oẽ:õe oẹ:ọe uỳ:ùy uý:úy uỷ:ủy uỹ:ũy uỵ:ụy'.split(' ').map(p => p.split(':'));
  const norm = s => TONES.reduce((w, [a, b]) => w.replace(new RegExp('(?<!q)' + a + '(?= |$)', 'g'), b),
    s.trim().toLowerCase().normalize('NFC').replace(/\s+/g, ' '));   // "hoà" và "hòa" đều được chấp nhận
  const first = w => w.split(' ')[0], last = w => w.split(' ').pop();
  let dict = null, arr = [], byFirst = new Map(), loading = null;

  function index(words) {
    dict = new Set(words); arr = [...dict]; byFirst = new Map();
    arr.forEach(w => { const f = first(w); if (!byFirst.has(f)) byFirst.set(f, []); byFirst.get(f).push(w); });
  }
  function load() {
    if (loading) return loading;
    index((window.WORDS_BASE || []).map(norm));
    return (loading = fetch('words.txt').then(r => r.ok ? r.text() : Promise.reject()).then(t => {
      const big = t.split('\n').map(norm).filter(w => w.split(' ').length === 2);
      if (big.length > 200) index(big);
    }).catch(() => {}));
  }
  const alive = G => G.players.filter(p => !p.out);
  function out(G, pid, why) {
    const P = G.players.find(p => p.id === pid); if (!P || P.out) return;
    P.out = true; G.log.push({ sys: 1, t: P.name + ' bị loại (' + why + ')' });
    const al = alive(G);
    if (al.length <= 1) { G.over = true; G.win = al[0] ? al[0].id : null; G.msg = al[0] ? 'Người cuối cùng còn lại thắng.' : ''; return; }
    if (G.turn === pid) { const ids = G.players.map(p => p.id); let i = ids.indexOf(pid); do { i = (i + 1) % ids.length; } while (G.players[i].out); G.turn = ids[i]; }
  }
  function next(G) {
    const ids = G.players.map(p => p.id); let i = ids.indexOf(G.turn);
    do { i = (i + 1) % ids.length; } while (G.players[i].out); G.turn = ids[i];
  }

  GameKit.register({
    id: 'noitu', name: 'Nối Từ', emoji: '🔗', tag: 'Lấy tiếng cuối của từ trước để nối từ mới. Ai bí hoặc hết giờ thì bị loại!',
    botTag: 'Nối từ cổ điển, 30 giây mỗi lượt', botName: 'Bot 🤖',
    min: 2, max: 8, turnSec: 30, load,
    rules: ['Từ phải có nghĩa, gồm 2 tiếng, viết đúng chính tả và dấu.', 'Tiếng đầu của từ bạn nhập phải trùng tiếng cuối của từ trước.', 'Mỗi từ chỉ được dùng một lần trong ván.', 'Hết 30 giây hoặc không nối được là bị loại. Người cuối cùng còn lại thắng.'],
    newGame(players) {
      const good = arr.filter(w => (byFirst.get(last(w)) || []).length >= 5);   // từ mở đầu phải dễ nối
      const pool = good.length ? good : arr, cur = pool[Math.floor(Math.random() * pool.length)];
      return { players: players.map(p => ({ id: p.id, name: p.name, out: false })), turn: players[0].id, cur, used: [cur], over: false, win: null, msg: '', log: [{ sys: 1, t: 'Từ khởi đầu: ' + cur }] };
    },
    apply(G, pid, a) {
      const P = G.players.find(p => p.id === pid);
      if (!P || P.out || G.over) return 'Bạn không ở trong ván này.';
      if (a.type === 'giveup') { out(G, pid, a.why || 'đầu hàng'); return null; }
      if (G.turn !== pid) return 'Chưa tới lượt bạn.';
      const w = norm(a.w || '');
      if (w.split(' ').length !== 2) return 'Từ phải gồm đúng 2 tiếng.';
      if (first(w) !== last(G.cur)) return 'Tiếng đầu phải là "' + last(G.cur) + '".';
      if (G.used.includes(w)) return 'Từ này đã được dùng rồi.';
      if (!dict.has(w)) return 'Từ này chưa có trong từ điển.';
      G.used.push(w); G.log.push({ id: pid, who: P.name, w }); G.cur = w; next(G); return null;
    },
    bot(G) {
      const opts = (byFirst.get(last(G.cur)) || []).filter(w => !G.used.includes(w));
      if (!opts.length) return null;
      const cnt = w => (byFirst.get(last(w)) || []).filter(x => !G.used.includes(x)).length;
      let pick;
      if (Math.random() < 0.7) { const open = opts.filter(w => cnt(w) > 0).sort((x, y) => cnt(x) - cnt(y));   // bot không chặn đường ngay
        pick = open.length ? open[Math.floor(Math.random() * Math.min(10, open.length))] : opts[0]; } else pick = opts[Math.floor(Math.random() * opts.length)];
      return { type: 'word', w: pick };
    },
    render(el, G, ctx) {
      const log = G.log.map(x => x.sys ? `<div class="msg sys">${GameKit.esc(x.t)}</div>`
        : `<div class="msg ${x.id === ctx.me ? 'me' : 'other'}"><span class="who">${GameKit.esc(x.who)}</span>${GameKit.esc(x.w)}</div>`).join('');
      el.innerHTML = `<div class="panel nt"><div id="ntLog" class="nt-log">${log}</div>
        <div class="nt-hint">Nối bằng tiếng: <b>${GameKit.esc(last(G.cur))}</b></div>
        <form id="ntF" class="nt-form" autocomplete="off"><input id="ntIn" ${ctx.mine ? '' : 'disabled'} placeholder="${ctx.mine ? 'Đến lượt bạn, nhập từ…' : ctx.inGame ? 'Đang chờ người khác…' : 'Bạn đang xem'}"><button class="btn-play" ${ctx.mine ? '' : 'disabled'}>Gửi</button></form></div>`;
      const inp = el.querySelector('#ntIn'), lg = el.querySelector('#ntLog');
      lg.scrollTop = 1e6;
      if (ctx.mine) { inp.value = ctx.keep.val || ''; inp.oninput = () => { ctx.keep.val = inp.value; }; if (!G.over) inp.focus(); }
      el.querySelector('#ntF').onsubmit = e => {
        e.preventDefault(); const v = inp.value; if (!v.trim()) return;
        ctx.keep.val = ''; inp.value = ''; ctx.act({ type: 'word', w: v });
      };
    }
  });
})();
