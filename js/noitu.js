/* Nối Từ: chơi với Bot + phòng chơi nhiều người (Supabase Realtime, chủ phòng điều khiển ván) */
(function () {
  'use strict';
  const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', TURN = 30;
  const COLORS = ['#48b89f', '#ff7a6b', '#ffd166', '#6cc4ff', '#a78bfa', '#f78fb3'];
  const norm = s => s.trim().toLowerCase().normalize('NFC').replace(/\s+/g, ' ');
  const first = w => w.split(' ')[0], last = w => w.split(' ').pop();
  const esc = s => { const d = document.createElement('div'); d.textContent = s; return d.innerHTML; };
  const colorOf = id => COLORS[[...id].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
  const $ = s => R.view && R.view.querySelector(s);
  let R = {}, dict = null, dictArr = [];

  function loadDict() {
    if (dict) return Promise.resolve();
    dict = new Set((window.WORDS_BASE || []).map(norm)); dictArr = [...dict];
    return fetch('/words.txt').then(r => r.ok ? r.text() : Promise.reject()).then(t => {
      const big = t.split('\n').map(norm).filter(w => w.split(' ').length === 2);
      if (big.length > 200) { dict = new Set(big); dictArr = [...dict]; }
    }).catch(() => {});
  }

  /* ---------- Menu ---------- */
  function mount(view, sb, user, name, code) {
    unmount(); R = { view, sb, user, name, G: null, pres: [] };
    if (code) join(code); else hub();
  }
  function unmount() {
    if (R.ch && R.sb) R.sb.removeChannel(R.ch);
    clearTimeout(R.to); clearTimeout(R.jt); clearInterval(R.tick); R = {};
  }
  function leave(msg) {
    const { view, sb, user, name } = R; unmount();
    R = { view, sb, user, name, G: null, pres: [] }; hub(msg);
  }
  function hub(msg) {
    R.view.innerHTML = `<h2>${ICON.noitu} Nối Từ</h2><p class="muted">Chọn cách chơi.</p>
      <div class="grid">
        <button class="tile" id="hBot"><div class="ic">${ICON.bot}</div><b>Chơi với Bot</b><small>Một mình, 30 giây mỗi lượt</small></button>
        <button class="tile" id="hNew"><div class="ic">${ICON.room}</div><b>Tạo phòng</b><small>Lấy mã rồi gửi cho bạn bè</small></button>
        <div class="tile"><div class="ic">${ICON.key}</div><b>Vào bằng mã</b>
          <div class="joinrow"><input id="hCode" maxlength="5" placeholder="MÃ PHÒNG"><button class="btn" id="hGo">Vào</button></div></div>
      </div><div class="err" id="hErr">${esc(msg || '')}</div>`;
    $('#hBot').onclick = () => {
      R.view.innerHTML = `<button class="back" id="bk">← Quay lại</button><iframe class="frame" src="games/noi-tu/index.html" title="Nối Từ"></iframe>`;
      $('#bk').onclick = () => hub();
    };
    $('#hNew').onclick = () => enter(Array.from({ length: 5 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join(''), true);
    const go = () => join($('#hCode').value);
    $('#hGo').onclick = go; $('#hCode').onkeydown = e => { if (e.key === 'Enter') go(); };
  }
  function join(code) {
    code = (code || '').trim().toUpperCase();
    if (code.length !== 5) return hub('Mã phòng gồm 5 ký tự.');
    enter(code, false);
  }

  /* ---------- Vào phòng ---------- */
  async function enter(code, host) {
    R.view.innerHTML = '<p class="muted">Đang vào phòng…</p>';
    await loadDict();
    Object.assign(R, { code, host, G: host ? { st: 'lobby' } : null, sawHost: host });
    const ch = R.sb.channel('noitu-' + code, { config: { broadcast: { self: true }, presence: { key: R.user.id } } });
    R.ch = ch;
    ch.on('presence', { event: 'sync' }, onSync)
      .on('broadcast', { event: 'state' }, ({ payload }) => {
        if (R.host) return render();
        R.G = payload.G; R.recv = Date.now(); R.err = ''; render();
      })
      .on('broadcast', { event: 'reject' }, ({ payload }) => {
        if (payload.id !== R.user.id) return;
        R.err = payload.msg; const e = $('#wErr'); if (e) e.textContent = R.err;
      })
      .on('broadcast', { event: 'submit' }, ({ payload }) => { if (R.host) hostSubmit(payload); })
      .subscribe(async status => {
        if (status === 'SUBSCRIBED') await ch.track({ id: R.user.id, name: R.name, host, t: Date.now() });
        else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') leave('Không kết nối được. Kiểm tra mạng hoặc cài đặt Realtime của Supabase.');
      });
    if (!host) R.jt = setTimeout(() => { if (!R.sawHost) leave('Không tìm thấy phòng ' + code + '.'); }, 3500);
    R.tick = setInterval(tick, 250);
    render();
  }
  function onSync() {
    R.pres = Object.values(R.ch.presenceState()).map(a => a[0]).sort((a, b) => a.t - b.t);
    const hostHere = R.pres.some(p => p.host);
    if (hostHere) R.sawHost = true;
    if (!R.host && R.sawHost && !hostHere) return leave('Chủ phòng đã rời nên phòng đã đóng.');
    if (R.host && R.G && R.G.st === 'play') {
      const ids = new Set(R.pres.map(p => p.id));
      R.G.order.forEach(id => { if (R.G.alive[id] && !ids.has(id)) eliminate(id, 'đã rời phòng'); });
    }
    if (R.host && R.G) pub();
    render();
  }

  /* ---------- Chủ phòng điều khiển ván ---------- */
  function pub() {
    if (R.G.st === 'play') R.G.ms = Math.max(0, R.dl - Date.now());
    R.ch.send({ type: 'broadcast', event: 'state', payload: { G: R.G } });
  }
  function arm() {
    clearTimeout(R.to); R.dl = Date.now() + TURN * 1000;
    R.to = setTimeout(() => { const G = R.G; if (G && G.st === 'play') eliminate(G.order[G.turn], 'hết giờ'); }, TURN * 1000 + 400);
  }
  function start() {
    if (R.pres.length < 2) return;
    const names = {}, alive = {};
    R.pres.forEach(p => { names[p.id] = p.name; alive[p.id] = true; });
    const cur = dictArr[Math.floor(Math.random() * dictArr.length)];
    R.G = { st: 'play', order: R.pres.map(p => p.id), names, alive, turn: 0, cur, used: [cur], log: [{ sys: 1, t: 'Từ khởi đầu: ' + cur }], win: null };
    arm(); pub(); render();
  }
  function advance() {
    const G = R.G, n = G.order.length; let t = G.turn;
    do { t = (t + 1) % n; } while (!G.alive[G.order[t]]);
    G.turn = t; arm(); pub();
  }
  function eliminate(id, why) {
    const G = R.G; if (!G.alive[id]) return;
    const wasTurn = G.order[G.turn] === id;
    G.alive[id] = false; G.log.push({ sys: 1, t: G.names[id] + ' bị loại (' + why + ')' });
    const left = G.order.filter(x => G.alive[x]);
    if (left.length <= 1) { G.st = 'over'; G.win = left[0] || null; clearTimeout(R.to); return pub(); }
    if (wasTurn) advance(); else pub();
  }
  function hostSubmit({ id, word }) {
    const G = R.G; if (!G || G.st !== 'play') return;
    const rej = m => R.ch.send({ type: 'broadcast', event: 'reject', payload: { id, msg: m } });
    if (G.order[G.turn] !== id) return rej('Chưa tới lượt bạn.');
    const w = norm(word || '');
    if (w.split(' ').length !== 2) return rej('Từ phải gồm đúng 2 tiếng.');
    if (first(w) !== last(G.cur)) return rej('Tiếng đầu phải là "' + last(G.cur) + '".');
    if (G.used.includes(w)) return rej('Từ này đã được dùng rồi.');
    if (!dict.has(w)) return rej('Từ này chưa có trong từ điển.');
    G.used.push(w); G.log.push({ id, who: G.names[id], w }); G.cur = w; advance(); render();
  }

  /* ---------- Hiển thị ---------- */
  function tick() {
    const G = R.G; if (!G || G.st !== 'play') return;
    const ms = R.host ? R.dl - Date.now() : G.ms - (Date.now() - R.recv), s = Math.max(0, Math.ceil(ms / 1000));
    const l = $('#wLeft'), b = $('#wBar');
    if (l) l.textContent = s + 's';
    if (b) { b.style.width = Math.max(0, Math.min(100, ms / (TURN * 10))) + '%'; b.style.background = s <= 8 ? 'var(--coral)' : s <= 15 ? 'var(--yellow)' : 'var(--mint)'; }
  }
  function render() {
    if (!R.view || !R.code) return;
    const G = R.G || { st: 'lobby' }, me = R.user.id;
    const inp = $('#wIn'), val = inp ? inp.value : '', foc = inp && document.activeElement === inp;
    const hostId = (R.pres.find(p => p.host) || {}).id;
    const list = G.st === 'lobby' ? R.pres.map(p => ({ id: p.id, name: p.name, alive: true }))
      : G.order.map(id => ({ id, name: G.names[id], alive: G.alive[id] }));
    const chips = list.map(p => {
      const turn = G.st === 'play' && p.alive && G.order[G.turn] === p.id;
      return `<div class="chip ${turn ? 'turn' : ''} ${p.alive ? '' : 'dead'}"><span class="av" style="background:${colorOf(p.id)}">${esc((p.name || '?').charAt(0).toUpperCase())}</span>${esc(p.name || '')}${p.id === hostId ? ' 👑' : ''}</div>`;
    }).join('');
    let main = '';
    if (G.st === 'lobby') {
      main = `<div class="card center"><p>${R.pres.length} người trong phòng. Gửi mã <b>${R.code}</b> cho bạn bè để cùng vào.</p>
        ${R.host ? `<button class="btn" id="wStart" ${R.pres.length < 2 ? 'disabled' : ''}>Bắt đầu (cần ít nhất 2 người)</button>` : '<p class="muted">Đang chờ chủ phòng bắt đầu…</p>'}</div>`;
    } else if (G.st === 'play') {
      const playing = G.alive[me], myTurn = playing && G.order[G.turn] === me;
      const log = G.log.map(x => x.sys ? `<div class="msg sys">${esc(x.t)}</div>`
        : `<div class="msg ${x.id === me ? 'me' : 'bot'}"><span class="who">${esc(x.who)}</span>${esc(x.w)}</div>`).join('');
      main = `<div class="card"><div class="tinfo"><span>Lượt của: <b>${esc(G.names[G.order[G.turn]])}</b></span><span id="wLeft"></span></div>
        <div class="bar"><i id="wBar"></i></div><div id="wLog">${log}</div>
        <div class="hint">Nối bằng tiếng: <b>${esc(last(G.cur))}</b></div>
        <form id="wF" autocomplete="off"><input id="wIn" ${myTurn ? '' : 'disabled'} placeholder="${myTurn ? 'Đến lượt bạn, nhập từ…' : playing ? 'Đang chờ người khác…' : 'Bạn đang xem'}"><button class="btn" ${myTurn ? '' : 'disabled'}>Gửi</button></form>
        <div class="err" id="wErr">${esc(R.err || '')}</div></div>`;
    } else {
      main = `<div class="card center"><div class="big">🏆</div><h3>${G.win ? esc(G.names[G.win]) + ' chiến thắng!' : 'Ván đấu kết thúc'}</h3>
        ${R.host ? '<button class="btn" id="wAgain">Chơi lại</button>' : '<p class="muted">Chờ chủ phòng bắt đầu ván mới…</p>'}</div>`;
    }
    R.view.innerHTML = `<div class="room-top"><button class="back" id="wLeave">← Rời phòng</button>
      <div class="code">Mã phòng <b>${R.code}</b> <button class="back" id="wCopy">Chép link mời</button></div></div><div class="players">${chips}</div>${main}`;
    $('#wLeave').onclick = () => leave();
    $('#wCopy').onclick = e => { navigator.clipboard.writeText(location.origin + '/?room=' + R.code).then(() => { e.target.textContent = 'Đã chép ✓'; }).catch(() => { e.target.textContent = 'Mã: ' + R.code; }); };
    if ($('#wStart')) $('#wStart').onclick = start;
    if ($('#wAgain')) $('#wAgain').onclick = () => { R.G = { st: 'lobby' }; pub(); render(); };
    const f = $('#wF');
    if (f) f.onsubmit = e => {
      e.preventDefault(); const v = $('#wIn').value; if (!v.trim()) return;
      R.err = ''; $('#wIn').value = '';
      R.ch.send({ type: 'broadcast', event: 'submit', payload: { id: me, word: v } });
    };
    const ni = $('#wIn');
    if (ni && !ni.disabled) { ni.value = val; if (foc || !val) ni.focus(); }
    const lg = $('#wLog'); if (lg) lg.scrollTop = 1e6;
    tick();
  }
  window.NoiTu = { mount, unmount };
})();
