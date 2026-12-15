/* Khung game chung: menu chế độ, chơi với máy, phòng nhiều người (Supabase Realtime).
   Mỗi game là một "def" trong window.GAMEDEFS (xem js/games/*.js). Chủ phòng là người xác nhận nước đi. */
(function () {
  'use strict';
  const CODE = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', COLORS = ['#48b89f', '#ff7a6b', '#ffd166', '#6cc4ff', '#a78bfa', '#f78fb3'];
  const esc = s => { const d = document.createElement('div'); d.textContent = s == null ? '' : s; return d.innerHTML; };
  const colorOf = id => COLORS[[...String(id)].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
  const clone = o => JSON.parse(JSON.stringify(o));
  const $ = s => R.view && R.view.querySelector(s);
  let R = {};

  function unmount() {
    if (R.ch && R.sb) R.sb.removeChannel(R.ch);
    clearTimeout(R.to); clearTimeout(R.jt); clearTimeout(R.bt); clearInterval(R.tick); R = {};
  }
  function fresh(def, view, sb, user, name, level) { return { def, view, sb, user, name, level: level || 0, ui: {}, pres: [], S: null, screen: 'hub' }; }
  function mount(def, view, sb, user, name, code) { unmount(); R = fresh(def, view, sb, user, name); code ? join(code) : hub(); }
  function leave(msg) { const { def, view, sb, user, name, level } = R; unmount(); R = fresh(def, view, sb, user, name, level); hub(msg); }

  /* ---------- Menu chế độ ---------- */
  function hub(msg) {
    const d = R.def; R.screen = 'hub';
    R.view.innerHTML = `<div class="gk"><div class="gk-top"><h2>${ICON[d.icon]} ${d.name}</h2></div><p class="muted">${d.desc}</p>
      <div class="gk-modes">
        ${d.ai ? `<div class="mode"><div class="ic">${ICON.bot}</div><b>Chơi với máy</b><small>Một mình, không cần chờ ai</small>
          <div class="seg2" id="lv">${d.levels.map((l, i) => `<button type="button" data-l="${i}" class="${i === R.level ? 'on' : ''}">${l}</button>`).join('')}</div>
          <button class="btn" id="mBot">Bắt đầu</button></div>` : ''}
        <div class="mode"><div class="ic">${ICON.room}</div><b>Tạo phòng</b><small>Lấy mã rồi gửi cho bạn bè</small><button class="btn" id="mNew">Tạo phòng</button></div>
        <div class="mode"><div class="ic">${ICON.key}</div><b>Vào bằng mã</b><small>Nhập mã phòng 5 ký tự</small>
          <div class="joinrow"><input id="mCode" maxlength="5" placeholder="MÃ PHÒNG"><button class="btn" id="mGo">Vào</button></div></div>
      </div><div class="err" id="hErr">${esc(msg || '')}</div>
      ${d.rules ? `<div class="card rules"><b>Luật chơi</b><ul>${d.rules.map(r => `<li>${r}</li>`).join('')}</ul></div>` : ''}</div>`;
    if (d.ai) {
      $('#lv').onclick = e => { const l = e.target.dataset && e.target.dataset.l; if (l == null) return; R.level = +l; [...$('#lv').children].forEach(b => b.classList.toggle('on', b.dataset.l === l)); };
      $('#mBot').onclick = startBot;
    }
    $('#mNew').onclick = () => enter(Array.from({ length: 5 }, () => CODE[Math.floor(Math.random() * CODE.length)]).join(''), true);
    const go = () => join($('#mCode').value);
    $('#mGo').onclick = go; $('#mCode').onkeydown = e => { if (e.key === 'Enter') go(); };
  }
  function join(code) {
    code = (code || '').trim().toUpperCase();
    if (code.length !== 5) return hub('Mã phòng gồm 5 ký tự.');
    enter(code, false);
  }

  /* ---------- Điều khiển ván (chạy ở máy chủ phòng / máy người chơi khi đấu với máy) ---------- */
  async function startBot() {
    if (R.def.prepare) await R.def.prepare();
    R.mode = 'bot'; R.host = true; R.screen = 'game'; R.err = ''; R.ui = {};
    setState(R.def.init([{ id: R.user.id, name: R.name }, { id: 'bot', name: 'Máy', bot: 1 }]));
  }
  function setState(S) {
    R.S = S; clearTimeout(R.to); clearTimeout(R.bt); R.err = ''; R.dl = 0;
    const d = R.def;
    if (S && !S.over) {
      if (d.turnMs) { R.dl = Date.now() + d.turnMs; R.to = setTimeout(() => { if (R.S === S && !S.over) setState(d.timeout(clone(S))); }, d.turnMs + 300); }
      const tid = d.turnOf(S), pl = S.players.find(p => p.id === tid);
      if (pl && pl.bot) R.bt = setTimeout(() => {
        if (R.S !== S) return;
        const r = d.apply(clone(S), tid, d.ai(clone(S), tid, R.level) || { resign: 1 });
        if (!r.err) setState(r.S);
      }, 600 + Math.random() * 600);
    }
    if (R.mode === 'room' && R.host) pub();
    render();
  }
  function hostMove(id, mv) {
    const S = R.S; if (!S || S.over) return;
    const r = R.def.apply(clone(S), id, mv);
    if (r.err) return reject(id, r.err);
    setState(r.S);
  }
  function pub() { R.ch.send({ type: 'broadcast', event: 'state', payload: { S: R.S, ms: R.dl ? Math.max(0, R.dl - Date.now()) : 0 } }); }
  function setErr(m) { R.err = m; const e = $('#gkErr'); if (e) e.textContent = m; }
  function reject(id, msg) { if (id === R.user.id) setErr(msg); else R.ch.send({ type: 'broadcast', event: 'reject', payload: { id, msg } }); }
  function send(mv) {
    R.err = '';
    if (R.mode === 'bot') return hostMove(R.user.id, mv);
    R.ch.send({ type: 'broadcast', event: 'move', payload: { id: R.user.id, mv } });
  }

  /* ---------- Phòng nhiều người ---------- */
  async function enter(code, host) {
    R.view.innerHTML = '<p class="muted">Đang vào phòng…</p>';
    if (R.def.prepare) await R.def.prepare();
    Object.assign(R, { code, host, mode: 'room', screen: 'game', S: null, sawHost: host, err: '' });
    const ch = R.sb.channel(R.def.id + '-' + code, { config: { broadcast: { self: true }, presence: { key: R.user.id } } });
    R.ch = ch;
    ch.on('presence', { event: 'sync' }, onSync)
      .on('broadcast', { event: 'state' }, ({ payload }) => { if (R.host) return render(); R.S = payload.S; R.rms = payload.ms; R.recv = Date.now(); R.err = ''; render(); })
      .on('broadcast', { event: 'reject' }, ({ payload }) => { if (payload.id === R.user.id) setErr(payload.msg); })
      .on('broadcast', { event: 'move' }, ({ payload }) => { if (R.host) hostMove(payload.id, payload.mv); })
      .subscribe(async st => {
        if (st === 'SUBSCRIBED') await ch.track({ id: R.user.id, name: R.name, host, t: Date.now() });
        else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') leave('Không kết nối được. Kiểm tra mạng hoặc cài đặt Realtime của Supabase.');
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
    if (R.host && R.S && !R.S.over) {
      const ids = new Set(R.pres.map(p => p.id));
      const gone = R.S.players.filter(p => !p.bot && !ids.has(p.id) && p.alive !== false);
      if (gone.length) { let S = clone(R.S); gone.forEach(p => { if (!S.over) S = R.def.leave(S, p.id); }); return setState(S); }
    }
    if (R.host) pub();
    render();
  }
  function startRoom() {
    const d = R.def; if (R.pres.length < d.minP) return;
    setState(d.init(R.pres.slice(0, d.maxP).map(p => ({ id: p.id, name: p.name }))));
  }
  function again() { if (R.mode === 'bot') startBot(); else if (R.host) setState(null); }

  /* ---------- Hiển thị ---------- */
  function msLeft() { return R.mode === 'room' && !R.host ? R.rms - (Date.now() - R.recv) : R.dl - Date.now(); }
  function tick() {
    const S = R.S; if (!S || S.over || !R.def.turnMs) return;
    const ms = msLeft(), s = Math.max(0, Math.ceil(ms / 1000)), l = $('#gkLeft'), b = $('#gkBar');
    if (l) l.textContent = s + 's';
    if (b) { b.style.width = Math.max(0, Math.min(100, ms / (R.def.turnMs / 100))) + '%'; b.style.background = s <= 8 ? 'var(--coral)' : s <= 15 ? 'var(--yellow)' : 'var(--mint)'; }
  }
  function render() {
    if (!R.view || R.screen !== 'game') return;
    const d = R.def, S = R.S, me = R.user.id, room = R.mode === 'room';
    const hostId = (R.pres.find(p => p.host) || {}).id;
    const list = S ? S.players : R.pres.map(p => ({ id: p.id, name: p.name }));
    const turn = S && !S.over ? d.turnOf(S) : null;
    const nameOf = id => (list.find(p => p.id === id) || {}).name || '';
    const chips = list.map(p => `<div class="chip ${turn === p.id ? 'turn' : ''} ${p.alive === false ? 'dead' : ''}"><span class="av" style="background:${colorOf(p.id)}">${esc((p.name || '?').charAt(0).toUpperCase())}</span>${esc(p.name)}${p.id === hostId ? ' 👑' : ''}${S && d.tag ? ' <span class="tag2">' + d.tag(S, p.id) + '</span>' : ''}</div>`).join('');
    const inGame = S && S.players.some(p => p.id === me && p.alive !== false);
    let side = `<div class="players">${chips}</div>`;
    if (S && !S.over) side += `<div class="tinfo"><span>Lượt: <b>${esc(nameOf(turn))}</b></span><span id="gkLeft"></span></div>${d.turnMs ? '<div class="bar"><i id="gkBar"></i></div>' : ''}`;
    if (S && S.over) side += `<div class="card center"><div class="big">${S.over.win ? '🏆' : '🤝'}</div><b>${S.over.win ? esc(nameOf(S.over.win)) + ' chiến thắng!' : 'Hòa'}</b><p class="muted">${esc(S.over.why || '')}</p>${R.mode === 'bot' || R.host ? '<button class="btn" id="gkAgain">Chơi lại</button>' : '<p class="muted">Chờ chủ phòng…</p>'}</div>`;
    if (inGame && !S.over) side += '<button class="btn ghost" id="gkResign">Đầu hàng</button>';
    R.view.innerHTML = `<div class="gk"><div class="gk-top"><button class="back" id="gkBack">← Thoát</button><h2>${ICON[d.icon]} ${d.name}</h2>
      ${room ? `<div class="code">Mã phòng <b>${R.code}</b><button class="back" id="gkCopy">Chép link mời</button></div>` : ''}</div>
      <div class="gk-body"><div class="gk-mainwrap"><div id="gkMain"></div><div class="err" id="gkErr">${esc(R.err || '')}</div></div><aside class="gk-side">${side}</aside></div></div>`;
    $('#gkBack').onclick = () => leave();
    if ($('#gkCopy')) $('#gkCopy').onclick = e => { navigator.clipboard.writeText(location.origin + '/?game=' + d.id + '&room=' + R.code).then(() => { e.target.textContent = 'Đã chép ✓'; }).catch(() => { e.target.textContent = 'Mã: ' + R.code; }); };
    if ($('#gkAgain')) $('#gkAgain').onclick = again;
    if ($('#gkResign')) $('#gkResign').onclick = () => send({ resign: 1 });
    const main = $('#gkMain');
    if (S) d.render(main, S, { me, send, ui: R.ui, rerender: render, err: R.err, spectator: !S.players.some(p => p.id === me) });
    else main.innerHTML = `<div class="card center"><p>${R.pres.length} người trong phòng. Gửi mã <b>${R.code}</b> cho bạn bè để cùng vào.</p>
      ${R.host ? `<button class="btn" id="gkStart" ${R.pres.length < d.minP ? 'disabled' : ''}>Bắt đầu (cần ${d.minP} người)</button>` : '<p class="muted">Đang chờ chủ phòng bắt đầu…</p>'}</div>`;
    if ($('#gkStart')) $('#gkStart').onclick = startRoom;
    tick();
  }
  window.GameKit = { mount, unmount };
  window.GAMEDEFS = window.GAMEDEFS || {};
})();
