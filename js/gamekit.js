/* Bộ khung game dùng chung: menu, chơi với Bot, phòng chơi nhiều người (Supabase Realtime).
   Mỗi game chỉ cần khai báo: newGame, apply, bot, render (xem g-noitu.js / g-chess.js / g-caro.js). */
(function () {
  'use strict';
  const GAMES = {}, CODE = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const COLORS = ['#7df5c8', '#ff6b6b', '#ff6fc0', '#ffd93d', '#6cc4ff', '#b79cff'];
  const esc = s => { const d = document.createElement('div'); d.textContent = s == null ? '' : s; return d.innerHTML; };
  const colorOf = id => COLORS[[...String(id)].reduce((a, c) => a + c.charCodeAt(0), 0) % COLORS.length];
  const LI = {
    game: '<rect x="2" y="7" width="20" height="11" rx="5"/><path d="M7 10v4M5 12h4"/><circle cx="16" cy="11" r=".8"/><circle cx="18.5" cy="13.5" r=".8"/>',
    users: '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.2c3 .3 5 2.4 5 5.3"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3M14 9l2 2"/>',
    book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5M9 7h6"/>'
  };
  const ico = k => `<svg viewBox="0 0 24 24">${LI[k]}</svg>`;
  const bg = () => '<div class="bgl" aria-hidden="true"><span style="top:8%;left:6%;font-size:6rem">Á</span><span style="top:30%;left:82%;font-size:5rem">Ư</span><span style="top:62%;left:4%;font-size:5rem">?</span><span style="top:78%;left:70%;font-size:6rem">Ă</span><span style="top:14%;left:60%;font-size:4rem">✿</span><span style="top:48%;left:90%;font-size:4rem">!</span></div>';
  let R = {};
  const $ = s => R.view && R.view.querySelector(s);
  const register = d => { GAMES[d.id] = d; };

  /* ---------- Khởi tạo / dọn dẹp ---------- */
  function mount(view, sb, user, name, gameId, code) {
    unmount(); R = { view, sb, user, name, def: GAMES[gameId], G: null, pres: [], keep: {} };
    if (code) enter(code, false); else hub();
  }
  function stop() {
    if (R.ch && R.sb) R.sb.removeChannel(R.ch);
    clearTimeout(R.to); clearTimeout(R.bt); clearTimeout(R.jt); clearInterval(R.tick);
    R.ch = null; R.code = null; R.mode = null; R.G = null; R.keep = {}; R.pres = [];
  }
  function unmount() {
    stop(); R = {}; document.body.classList.remove('fs');
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }
  function toHub(msg) { stop(); hub(msg); }
  function toggleFs() {
    const on = document.body.classList.toggle('fs');
    if (on) { if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {}); }
    else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) document.body.classList.remove('fs'); });
  const bar = (left, mid) => `<div class="gm-bar">${left}<div class="gm-title">${mid}</div><button class="round" id="gFs" title="Toàn màn hình">⛶</button></div>`;

  /* ---------- Menu ---------- */
  function hub(msg) {
    const d = R.def;
    R.view.innerHTML = `<div class="gm">${bg()}${bar('<button class="pill" id="gBack">← Quay lại</button>', esc(d.name))}
      <div class="gm-banner"><div class="logo-b">${d.emoji}</div><h1>${esc(d.name)}</h1><p>${esc(d.tag)}</p></div>
      <div class="gm-user"><span class="av" style="background:${colorOf(R.user.id)}">${esc(R.name.charAt(0).toUpperCase())}</span>${esc(R.name)}</div>
      <div class="gm-cards">
        <button class="gcard c-mint" id="hBot"><span class="bd">${ico('game')}</span><b>Chơi với Bot</b><p>${esc(d.botTag || 'Một mình, thử sức với máy')}</p><i class="dot"></i></button>
        <button class="gcard c-pink" id="hNew"><span class="bd">${ico('users')}</span><b>Tạo phòng</b><p>Lấy mã hoặc link rồi mời bạn bè cùng chơi</p><i class="dot"></i></button>
        <div class="gcard c-coral"><span class="bd">${ico('key')}</span><b>Vào bằng mã</b>
          <div class="joinrow"><input id="hCode" maxlength="5" placeholder="MÃ PHÒNG" autocomplete="off"><button class="pill" id="hGo">Vào</button></div><i class="dot"></i></div>
        <button class="gcard c-yellow" id="hRules"><span class="bd">${ico('book')}</span><b>Luật chơi</b><p>Xem cách chơi và các quy tắc</p><i class="dot"></i></button>
      </div>
      <div class="gm-err" id="hErr">${esc(msg || '')}</div>
      <div class="gm-rules hidden" id="hRulesBox"><b>Luật chơi ${esc(d.name)}</b><ul>${d.rules.map(r => '<li>' + esc(r) + '</li>').join('')}</ul></div></div>`;
    $('#gBack').onclick = () => { location.hash = '#fun'; };
    $('#gFs').onclick = toggleFs;
    $('#hBot').onclick = startSolo;
    $('#hNew').onclick = () => enter(Array.from({ length: 5 }, () => CODE[Math.floor(Math.random() * CODE.length)]).join(''), true);
    const go = () => { const c = $('#hCode').value.trim().toUpperCase(); if (c.length !== 5) return hub('Mã phòng gồm 5 ký tự.'); enter(c, false); };
    $('#hGo').onclick = go; $('#hCode').onkeydown = e => { if (e.key === 'Enter') go(); };
    $('#hRules').onclick = () => $('#hRulesBox').classList.toggle('hidden');
  }

  /* ---------- Chơi với Bot ---------- */
  async function startSolo() {
    R.view.innerHTML = '<div class="gm"><p class="gm-wait">Đang chuẩn bị…</p></div>';
    if (R.def.load) await Progress.wait('Đang nạp từ điển', R.def.load());
    R.mode = 'solo'; R.keep = {};
    R.G = R.def.newGame(soloPlayers());
    R.tick = setInterval(tick, 250);
    arm(); draw(); maybeBot();
  }
  const isBot = id => /^bot/.test(String(id));
  function soloPlayers() {                              // người chơi + 1 hoặc nhiều bot (def.botCount)
    const n = R.def.botCount || 1;
    return [{ id: R.user.id, name: R.name }].concat(Array.from({ length: n }, (_, k) => ({ id: n === 1 ? 'bot' : 'bot' + (k + 1), name: n === 1 ? (R.def.botName || 'Bot 🤖') : 'Bot ' + (k + 1) + ' 🤖' })));
  }
  function maybeBot() {
    const G = R.G; if (!G || G.over || !isBot(G.turn) || (R.mode === 'room' && !R.host)) return;
    clearTimeout(R.bt);
    R.bt = setTimeout(() => {
      if (R.G !== G || G.over) return;
      const id = G.turn, a = R.def.bot(G, id) || { type: 'giveup', why: 'hết cách rồi' };
      if (R.def.apply(G, id, a)) R.def.apply(G, id, R.def.botFail || { type: 'giveup', why: 'bí quá' });
      after();
    }, R.def.botDelay || 800);
  }

  /* ---------- Phòng nhiều người ---------- */
  async function enter(code, host) {
    R.view.innerHTML = '<div class="gm"><p class="gm-wait">Đang vào phòng…</p></div>';
    if (R.def.load) await Progress.wait('Đang nạp từ điển', R.def.load());
    Object.assign(R, { mode: 'room', code, host, G: null, sawHost: host, keep: {}, bots: [] });
    const ch = R.sb.channel(R.def.id + '-' + code, { config: { broadcast: { self: true }, presence: { key: R.user.id } } });
    R.ch = ch;
    ch.on('presence', { event: 'sync' }, onSync)
      .on('broadcast', { event: 'state' }, ({ payload }) => { if (R.host) return; R.G = payload.G; R.bots = payload.bots || []; R.recv = Date.now(); draw(); })
      .on('broadcast', { event: 'reject' }, ({ payload }) => { if (payload.id === R.user.id) say(payload.msg); })
      .on('broadcast', { event: 'act' }, ({ payload }) => { if (R.host) hostApply(payload.id, payload.a); })
      .subscribe(async st => {
        if (st === 'SUBSCRIBED') await ch.track({ id: R.user.id, name: R.name, host, t: Date.now() });
        else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') toHub('Không kết nối được. Kiểm tra mạng hoặc cài đặt Realtime của Supabase.');
      });
    if (!host) R.jt = setTimeout(() => { if (!R.sawHost) toHub('Không tìm thấy phòng ' + code + '.'); }, 3500);
    R.tick = setInterval(tick, 250);
    draw();
  }
  function onSync() {
    R.pres = Object.values(R.ch.presenceState()).map(a => a[0]).sort((a, b) => a.t - b.t);
    const hostHere = R.pres.some(p => p.host);
    if (hostHere) R.sawHost = true;
    if (!R.host && R.sawHost && !hostHere) return toHub('Chủ phòng đã rời nên phòng đã đóng.');
    if (R.host && R.G && !R.G.over) {
      const ids = new Set(R.pres.map(p => p.id)); let changed = false;
      R.G.players.forEach(p => { if (!R.G.over && !p.out && !isBot(p.id) && !ids.has(p.id)) { R.def.apply(R.G, p.id, { type: 'giveup', why: 'đã rời phòng' }); changed = true; } });
      if (changed) return after();
    }
    if (R.host) pub();
    draw();
  }
  function pub() {
    if (R.G && !R.G.over && R.def.turnSec) R.G.ms = Math.max(0, R.dl - Date.now());
    R.ch.send({ type: 'broadcast', event: 'state', payload: { G: R.G, bots: R.bots || [] } });
  }
  function hostApply(id, a) {
    if (!R.G || R.G.over) return 'Ván đã kết thúc.';
    const e = R.def.apply(R.G, id, a);
    if (e) { if (id === R.user.id) say(e); else R.ch.send({ type: 'broadcast', event: 'reject', payload: { id, msg: e } }); return e; }
    after(); return null;
  }

  /* ---------- Điều khiển ván ---------- */
  function after() {
    if (R.G.over) clearTimeout(R.to); else arm();
    if (R.mode === 'room') pub();
    draw(); maybeBot();
  }
  function arm() {
    const s = R.def.turnSec; if (!s || !R.G || R.G.over) return;
    clearTimeout(R.to); R.dl = Date.now() + s * 1000;
    R.to = setTimeout(() => { const G = R.G; if (G && !G.over) { R.def.apply(G, G.turn, { type: 'giveup', why: 'hết giờ' }); after(); } }, s * 1000 + 300);
  }
  function doAct(a) {
    const me = R.user.id;
    if (R.mode === 'solo') { const e = R.def.apply(R.G, me, a); if (e) { say(e); return e; } after(); return null; }
    if (R.host) return hostApply(me, a);
    R.ch.send({ type: 'broadcast', event: 'act', payload: { id: me, a } }); return null;
  }
  function say(t) {
    const m = $('#gMsg'); if (m) m.textContent = t;
    clearTimeout(R.mt); R.mt = setTimeout(() => { const x = $('#gMsg'); if (x) x.textContent = ''; }, 3000);
  }
  function tick() {
    const G = R.G, d = R.def; if (!G || G.over || !d.turnSec) return;
    const ms = R.mode === 'room' && !R.host ? G.ms - (Date.now() - R.recv) : R.dl - Date.now();
    const s = Math.max(0, Math.ceil(ms / 1000)), l = $('#gLeft'), b = $('#gBar');
    if (l) l.textContent = s + 's';
    if (b) { b.style.width = Math.max(0, Math.min(100, ms / (d.turnSec * 10))) + '%'; b.style.background = s <= 8 ? '#ff6b6b' : s <= 15 ? '#ffd93d' : '#7df5c8'; }
  }

  /* ---------- Vẽ màn hình ---------- */
  function draw() {
    if (!R.view || !R.mode) return;
    const d = R.def, G = R.G, me = R.user.id, room = R.mode === 'room';
    const hostId = (R.pres.find(p => p.host) || {}).id;
    const left = `<button class="pill" id="gExit">← Thoát</button>`;
    const mid = esc(d.name) + (room ? ` <span class="rcode">Phòng ${R.code}</span><button class="pill sm" id="gCopy">Chép link mời</button>` : '');
    let body;
    if (room && !G) {                                   // phòng chờ
      const bots = R.bots || [], total = R.pres.length + bots.length;
      const chips = R.pres.map(p => chip({ id: p.id, name: p.name }, false, p.id === hostId)).join('') + bots.map((b, k) => chip({ id: b, name: 'Bot ' + (k + 1) + ' 🤖' }, false, false)).join('');
      body = `<div class="gm-players">${chips}</div><div class="panel center"><p>${total} người trong phòng. Gửi mã <b class="bigcode">${R.code}</b> cho bạn bè để cùng vào.</p>
        ${R.host && d.bots ? `<p><button class="pill" id="gAddBot" ${total >= d.max ? 'disabled' : ''}>＋ Thêm Bot</button> <button class="pill" id="gDelBot" ${bots.length ? '' : 'disabled'}>− Bớt Bot</button></p>` : ''}${R.host ? `<button class="btn-play" id="gStart" ${total < d.min ? 'disabled' : ''}>Bắt đầu${d.min > 1 ? ' (cần ít nhất ' + d.min + ' người)' : ''}</button>` : '<p class="muted">Đang chờ chủ phòng bắt đầu…</p>'}</div>`;
    } else {
      const inGame = G.players.some(p => p.id === me && !p.out), mine = inGame && !G.over && G.turn === me;
      const chips = G.players.map(p => chip(p, !G.over && G.turn === p.id, p.id === hostId)).join('');
      let over = '';
      if (G.over) {
        const w = G.players.find(p => p.id === G.win), amIn = G.players.some(p => p.id === me);
        const t = !w ? '🤝 Hòa nhau!' : w.id === me ? '🎉 Bạn thắng!' : amIn ? '😢 Bạn thua rồi' : '🏆 ' + esc(w.name) + ' thắng!';
        over = `<div class="panel center over"><h2>${t}</h2><p>${esc(G.msg || '')}</p>${!room || R.host ? '<button class="btn-play" id="gAgain">Chơi lại</button>' : '<p class="muted">Chờ chủ phòng bắt đầu ván mới…</p>'}</div>`;
      }
      body = `<div class="gm-players">${chips}</div>
        ${d.turnSec && !G.over ? '<div class="gm-timer"><i id="gBar"></i><span id="gLeft"></span></div>' : ''}
        <div id="gBoard"></div><div class="gm-msg" id="gMsg"></div>${over}
        ${inGame && !G.over ? '<div class="gm-foot"><button class="pill" id="gGive">🏳 Đầu hàng</button></div>' : ''}`;
      R._ctx = { me, mine, inGame, keep: R.keep, redraw: draw, act: doAct, say };
    }
    R.view.innerHTML = `<div class="gm">${bg()}${bar(left, mid)}<div class="gm-main">${body}</div></div>`;
    $('#gExit').onclick = () => { if (R.mode === 'room' || confirm('Thoát ván đang chơi?')) toHub(); };
    $('#gFs').onclick = toggleFs;
    if ($('#gCopy')) $('#gCopy').onclick = e => navigator.clipboard.writeText(location.origin + '/?game=' + d.id + '&room=' + R.code).then(() => { e.target.textContent = 'Đã chép ✓'; }).catch(() => { e.target.textContent = 'Mã: ' + R.code; });
    if ($('#gStart')) $('#gStart').onclick = () => {
      const roster = R.pres.map(p => ({ id: p.id, name: p.name })).concat((R.bots || []).map((b, k) => ({ id: b, name: 'Bot ' + (k + 1) + ' 🤖' }))).slice(0, d.max);
      R.G = d.newGame(roster); R.keep = {}; arm(); pub(); draw(); maybeBot();
    };
    if ($('#gAddBot')) $('#gAddBot').onclick = () => { R.bots.push('bot' + (R.bots.length + 1)); pub(); draw(); };
    if ($('#gDelBot')) $('#gDelBot').onclick = () => { R.bots.pop(); pub(); draw(); };
    if ($('#gAgain')) $('#gAgain').onclick = () => {
      R.keep = {};
      if (R.mode === 'solo') { clearTimeout(R.to); R.G = d.newGame(soloPlayers()); arm(); draw(); maybeBot(); }
      else { R.G = null; pub(); draw(); }
    };
    if ($('#gGive')) $('#gGive').onclick = () => { if (confirm('Bạn chắc chắn muốn đầu hàng?')) doAct({ type: 'giveup', why: 'đã đầu hàng' }); };
    if ($('#gBoard')) d.render($('#gBoard'), G, R._ctx);
    tick();
  }
  function chip(p, turn, isHost) {
    return `<div class="gchip ${turn ? 'turn' : ''} ${p.out ? 'dead' : ''}"><span class="av" style="background:${colorOf(p.id)}">${esc((p.name || '?').charAt(0).toUpperCase())}</span>${p.tag ? esc(p.tag) + ' ' : ''}${esc(p.name || '')}${isHost ? ' 👑' : ''}</div>`;
  }

  window.GameKit = { register, mount, unmount, esc };
})();
