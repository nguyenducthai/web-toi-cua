/* Giải trí: 4 game cổ điển viết riêng, chạy hoàn toàn trong trình duyệt (bàn phím, vuốt, chạm). */
(function () {
  let el, off = [];
  const $ = s => el.querySelector(s), rnd = n => Math.floor(Math.random() * n);
  const on = (t, e, f, o) => { t.addEventListener(e, f, o); off.push(() => t.removeEventListener(e, f, o)); };
  const best = id => +localStorage.getItem('arc-' + id) || 0;
  const setBest = (id, v) => { try { localStorage.setItem('arc-' + id, v); } catch (e) { /* bỏ qua */ } };
  const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down', A: 'left', D: 'right', W: 'up', S: 'down' };
  const keys = cb => on(document, 'keydown', e => { if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; const d = KEYS[e.key]; if (d) { e.preventDefault(); cb(d); } else { if (e.key === ' ') e.preventDefault(); cb(e.key === ' ' ? 'space' : e.key, e); } });
  const swipe = (node, cb) => {
    let s = null; on(node, 'pointerdown', e => { s = [e.clientX, e.clientY]; });
    on(node, 'pointerup', e => { if (!s) return; const dx = e.clientX - s[0], dy = e.clientY - s[1]; s = null; if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return; cb(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up')); });
  };
  const shell = (title, stats, body, help) => { el.innerHTML = `<div class="arc"><div class="arc-bar"><a class="back" href="#fun">‹ Giải trí</a><b>${title}</b></div><div class="arc-stats">${stats}</div>${body}<p class="arc-help">${help}</p></div>`; };
  const stat = (id, label) => `<span>${label} <b id="${id}">0</b></span>`;

  /* ---------- hàm thuần (dễ kiểm thử) ---------- */
  function slide(row) { const a = row.filter(Boolean); let gain = 0; for (let i = 0; i < a.length - 1; i++) if (a[i] === a[i + 1]) { a[i] *= 2; gain += a[i]; a.splice(i + 1, 1); } while (a.length < row.length) a.push(0); return [a, gain]; }
  const rot = m => m[0].map((_, x) => m.map(r => r[x]).reverse());
  function layout(R, C, M, sy, sx) {                                  // đặt mìn, chừa ô bấm đầu tiên và các ô quanh nó
    const mine = Array.from({ length: R }, () => Array(C).fill(false)); let n = 0;
    while (n < M) { const y = rnd(R), x = rnd(C); if (mine[y][x] || (Math.abs(y - sy) <= 1 && Math.abs(x - sx) <= 1)) continue; mine[y][x] = true; n++; }
    return mine;
  }

  /* ---------- 1. GỘP SỐ ---------- */
  function g2048() {
    let g, score, prev, won, over; const B = () => best('2048');
    shell('Gộp Số', stat('sc', 'Điểm') + stat('bs', 'Kỷ lục') + '<button class="back" id="und">↶ Hoàn tác</button><button class="back" id="new">Ván mới</button>', '<div class="g48" id="bd"></div><p class="arc-msg" id="msg"></p>', 'Vuốt hoặc dùng phím mũi tên / WASD để dồn các ô. Hai ô cùng số sẽ gộp lại. Chạm tới 2048 là thắng!');
    const add = () => { const e = []; g.forEach((r, y) => r.forEach((v, x) => { if (!v) e.push([y, x]); })); if (!e.length) return null; const [y, x] = e[rnd(e.length)]; g[y][x] = Math.random() < .9 ? 2 : 4; return y + ',' + x; };
    const dead = () => g.every((r, y) => r.every((v, x) => v && (x === 3 || v !== r[x + 1]) && (y === 3 || v !== g[y + 1][x])));
    const draw = fresh => {
      $('#bd').innerHTML = g.map((r, y) => r.map((v, x) => `<i class="v${v > 2048 ? 'big' : v}${fresh === y + ',' + x ? ' new' : ''}">${v || ''}</i>`).join('')).join('');
      $('#sc').textContent = score; $('#bs').textContent = Math.max(B(), score);
      $('#msg').textContent = over ? '💀 Hết nước đi! Bấm “Ván mới” để chơi lại.' : won === 1 ? '🎉 Bạn đã chạm 2048! Cứ tiếp tục nếu muốn.' : '';
      if (won === 1) won = 2;
    };
    const start = () => { g = Array.from({ length: 4 }, () => Array(4).fill(0)); score = 0; prev = null; won = 0; over = false; add(); draw(add()); };
    const move = d => {
      if (over) return;
      const snap = { g: g.map(r => r.slice()), score }, line = i => d === 'left' ? g[i].slice() : d === 'right' ? g[i].slice().reverse() : d === 'up' ? g.map(r => r[i]) : g.map(r => r[i]).reverse();
      let moved = false;
      for (let i = 0; i < 4; i++) {
        const [a, gain] = slide(line(i)); score += gain; const out = d === 'right' || d === 'down' ? a.slice().reverse() : a;
        for (let k = 0; k < 4; k++) { const [y, x] = d === 'left' || d === 'right' ? [i, k] : [k, i]; if (g[y][x] !== out[k]) { g[y][x] = out[k]; moved = true; } }
      }
      if (!moved) return;
      prev = snap; if (!won && g.some(r => r.includes(2048))) won = 1;
      const f = add(); if (dead()) over = true; if (score > B()) setBest('2048', score); draw(f);
    };
    const mv = d => { if (d === 'left' || d === 'right' || d === 'up' || d === 'down') move(d); };
    keys(mv); swipe($('#bd'), mv);
    $('#new').onclick = start; $('#und').onclick = () => { if (prev) { g = prev.g; score = prev.score; prev = null; over = false; draw(); } };
    start();
  }

  /* ---------- 2. RẮN SĂN MỒI ---------- */
  function snake() {
    const N = 20, S = 20; let sn, dir, q, food, score, alive, timer, wait;
    shell('Rắn Săn Mồi', stat('sc', 'Điểm') + stat('bs', 'Kỷ lục') + '<button class="back" id="new">Chơi lại</button>', '<canvas id="cv" width="400" height="400" class="arc-cv"></canvas><p class="arc-msg" id="msg"></p>', 'Vuốt hoặc dùng phím mũi tên / WASD để điều khiển. Ăn mồi để dài ra, đừng đâm vào tường hay chính mình.');
    const ctx = $('#cv').getContext('2d');
    const place = () => { let p; do { p = [rnd(N), rnd(N)]; } while (sn.some(s => s[0] === p[0] && s[1] === p[1])); return p; };
    const rr = (x, y, w, h, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); };
    function draw() {
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { ctx.fillStyle = (x + y) % 2 ? '#1c3a2a' : '#1f4230'; ctx.fillRect(x * S, y * S, S, S); }
      ctx.fillStyle = '#ff5d5d'; ctx.beginPath(); ctx.arc(food[0] * S + S / 2, food[1] * S + S / 2 + 1, S / 2 - 3, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffffff88'; ctx.beginPath(); ctx.arc(food[0] * S + S / 2 - 3, food[1] * S + S / 2 - 3, 2.5, 0, 7); ctx.fill();
      sn.forEach((s, i) => rr(s[0] * S + 1, s[1] * S + 1, S - 2, S - 2, i ? 6 : 9, `hsl(${140 - Math.min(i, 30) * 2} 65% ${58 - Math.min(i, 20)}%)`));
      const h = sn[0], ex = dir[0], ey = dir[1];
      ctx.fillStyle = '#fff'; [[-1, 1], [1, 1]].forEach(([a]) => { const px = h[0] * S + S / 2 + (ey ? a * 4 : ex * 3), py = h[1] * S + S / 2 + (ex ? a * 4 : ey * 3); ctx.beginPath(); ctx.arc(px, py, 2.6, 0, 7); ctx.fill(); });
    }
    function reset() { clearTimeout(timer); sn = [[10, 10], [9, 10], [8, 10]]; dir = [1, 0]; q = []; score = 0; alive = true; wait = true; food = place(); $('#sc').textContent = 0; $('#bs').textContent = best('snake'); $('#msg').textContent = 'Bấm phím mũi tên hoặc vuốt để bắt đầu'; draw(); }
    function tick() {
      if (!alive || document.hidden) { timer = setTimeout(tick, 200); return; }
      if (q.length) dir = q.shift();
      const h = [sn[0][0] + dir[0], sn[0][1] + dir[1]], eat = h[0] === food[0] && h[1] === food[1];
      if (h[0] < 0 || h[1] < 0 || h[0] >= N || h[1] >= N || sn.slice(0, eat ? undefined : -1).some(s => s[0] === h[0] && s[1] === h[1])) { alive = false; if (score > best('snake')) setBest('snake', score); $('#bs').textContent = best('snake'); $('#msg').textContent = '💀 Hết game! Điểm: ' + score + '. Bấm Space hoặc “Chơi lại”.'; return; }
      sn.unshift(h); if (eat) { score++; $('#sc').textContent = score; food = place(); } else sn.pop();
      draw(); timer = setTimeout(tick, Math.max(65, 140 - score * 3));
    }
    const turn = d => {
      const v = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[d]; if (!v || !alive) return;
      const last = q.length ? q[q.length - 1] : dir; if (v[0] === -last[0] && v[1] === -last[1] || (v[0] === last[0] && v[1] === last[1])) return;
      if (q.length < 2) q.push(v); if (wait) { wait = false; $('#msg').textContent = ''; timer = setTimeout(tick, 120); }
    };
    keys((d, e) => { if (d === 'space') { if (!alive) reset(); } else turn(d); }); swipe($('#cv'), turn);
    $('#new').onclick = reset; off.push(() => clearTimeout(timer)); reset();
  }

  /* ---------- 3. XẾP HÌNH ---------- */
  function blocks() {
    const W = 10, H = 20, C = 30, SH = { I: [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]], O: [[1, 1], [1, 1]], T: [[0, 1, 0], [1, 1, 1], [0, 0, 0]], S: [[0, 1, 1], [1, 1, 0], [0, 0, 0]], Z: [[1, 1, 0], [0, 1, 1], [0, 0, 0]], J: [[1, 0, 0], [1, 1, 1], [0, 0, 0]], L: [[0, 0, 1], [1, 1, 1], [0, 0, 0]] };
    const COL = { I: '#4cc9f0', O: '#ffd93d', T: '#b388ff', S: '#4ade80', Z: '#ff6b6b', J: '#5b8def', L: '#ff9f43' };
    let bd, p, nx, bag, score, lines, level, over, paused, timer;
    shell('Xếp Hình', stat('sc', 'Điểm') + stat('lv', 'Cấp') + stat('ln', 'Hàng') + stat('bs', 'Kỷ lục') + '<button class="back" id="new">Ván mới</button><button class="back" id="pz">⏸ Dừng</button>',
      '<div class="arc-row"><canvas id="cv" width="300" height="600" class="arc-cv tall"></canvas><div class="arc-side"><small>Tiếp theo</small><canvas id="nx" width="96" height="96"></canvas></div></div><p class="arc-msg" id="msg"></p>' +
      '<div class="arc-pad"><button data-k="left">◀</button><button data-k="up">⟳</button><button data-k="right">▶</button><button data-k="down">▼</button><button data-k="space">⤓</button></div>',
      '← → di chuyển · ↑ xoay · ↓ rơi nhanh · Space thả thẳng · P tạm dừng. Trên điện thoại dùng các nút bên dưới.');
    const ctx = $('#cv').getContext('2d'), nctx = $('#nx').getContext('2d');
    const take = () => { if (!bag || !bag.length) { bag = Object.keys(SH); for (let i = bag.length - 1; i > 0; i--) { const j = rnd(i + 1); [bag[i], bag[j]] = [bag[j], bag[i]]; } } return bag.pop(); };
    const hit = (m, x, y) => m.some((r, j) => r.some((v, i) => v && (x + i < 0 || x + i >= W || y + j >= H || (y + j >= 0 && bd[y + j][x + i]))));
    const spawn = () => { const k = nx || take(); nx = take(); const m = SH[k].map(r => r.slice()); p = { k, m, x: Math.floor((W - m[0].length) / 2), y: 0 }; if (hit(p.m, p.x, p.y)) end(); };
    const end = () => { over = true; clearTimeout(timer); if (score > best('blocks')) setBest('blocks', score); $('#bs').textContent = best('blocks'); $('#msg').textContent = '💀 Hết chỗ! Điểm: ' + score + '. Bấm “Ván mới”.'; };
    const cell = (c, x, y, s, col, a = 1) => { c.globalAlpha = a; c.fillStyle = col; c.beginPath(); c.roundRect(x * s + 1, y * s + 1, s - 2, s - 2, 6); c.fill(); c.fillStyle = '#ffffff40'; c.fillRect(x * s + 4, y * s + 4, s - 8, 4); c.globalAlpha = 1; };
    const drop = () => { let y = p.y; while (!hit(p.m, p.x, y + 1)) y++; return y; };
    function draw() {
      ctx.fillStyle = '#12162b'; ctx.fillRect(0, 0, 300, 600); ctx.strokeStyle = '#ffffff10'; for (let i = 1; i < W; i++) { ctx.beginPath(); ctx.moveTo(i * C, 0); ctx.lineTo(i * C, 600); ctx.stroke(); } for (let j = 1; j < H; j++) { ctx.beginPath(); ctx.moveTo(0, j * C); ctx.lineTo(300, j * C); ctx.stroke(); }
      bd.forEach((r, y) => r.forEach((k, x) => k && cell(ctx, x, y, C, COL[k])));
      if (p && !over) { const gy = drop(); p.m.forEach((r, j) => r.forEach((v, i) => v && cell(ctx, p.x + i, gy + j, C, COL[p.k], .25))); p.m.forEach((r, j) => r.forEach((v, i) => v && cell(ctx, p.x + i, p.y + j, C, COL[p.k]))); }
      nctx.clearRect(0, 0, 96, 96); const m = SH[nx], s = 24, ox = (96 - m[0].length * s) / 2, oy = (96 - m.length * s) / 2;
      m.forEach((r, j) => r.forEach((v, i) => { if (v) { nctx.fillStyle = COL[nx]; nctx.beginPath(); nctx.roundRect(ox + i * s + 1, oy + j * s + 1, s - 2, s - 2, 5); nctx.fill(); } }));
      $('#sc').textContent = score; $('#lv').textContent = level; $('#ln').textContent = lines; $('#bs').textContent = Math.max(best('blocks'), score);
    }
    function lock() {
      p.m.forEach((r, j) => r.forEach((v, i) => { if (v && p.y + j >= 0) bd[p.y + j][p.x + i] = p.k; }));
      const full = bd.filter(r => r.every(Boolean)).length;
      if (full) { bd = bd.filter(r => !r.every(Boolean)); while (bd.length < H) bd.unshift(Array(W).fill(0)); score += [0, 100, 300, 500, 800][full] * level; lines += full; level = 1 + Math.floor(lines / 10); }
      spawn();
    }
    const step = () => { if (over || paused) return; if (!hit(p.m, p.x, p.y + 1)) p.y++; else lock(); draw(); };
    const loop = () => { step(); clearTimeout(timer); if (!over) timer = setTimeout(loop, Math.max(90, 800 - (level - 1) * 70)); };
    const act = k => {
      if (k === 'p' || k === 'P') return pause();
      if (over || paused || !p) return;
      if (k === 'left' && !hit(p.m, p.x - 1, p.y)) p.x--;
      else if (k === 'right' && !hit(p.m, p.x + 1, p.y)) p.x++;
      else if (k === 'down') { if (!hit(p.m, p.x, p.y + 1)) { p.y++; score++; } else { lock(); clearTimeout(timer); timer = setTimeout(loop, Math.max(90, 800 - (level - 1) * 70)); } }
      else if (k === 'up') { const r = rot(p.m); for (const dx of [0, -1, 1, -2, 2]) if (!hit(r, p.x + dx, p.y)) { p.m = r; p.x += dx; break; } }
      else if (k === 'space') { score += 2 * (drop() - p.y); p.y = drop(); lock(); clearTimeout(timer); if (!over) timer = setTimeout(loop, Math.max(90, 800 - (level - 1) * 70)); }
      draw();
    };
    function pause() { if (over) return; paused = !paused; $('#pz').textContent = paused ? '▶ Tiếp tục' : '⏸ Dừng'; $('#msg').textContent = paused ? '⏸ Đang tạm dừng' : ''; }
    function start() { clearTimeout(timer); bd = Array.from({ length: H }, () => Array(W).fill(0)); score = 0; lines = 0; level = 1; over = false; paused = false; bag = null; nx = null; $('#msg').textContent = ''; $('#pz').textContent = '⏸ Dừng'; spawn(); draw(); timer = setTimeout(loop, 800); }
    keys(act); $('#new').onclick = start; $('#pz').onclick = pause;
    let hold = null; const pad = $('.arc-pad');
    on(pad, 'pointerdown', e => { const b = e.target.closest('button'); if (!b) return; e.preventDefault(); const k = b.dataset.k; act(k); if (k === 'left' || k === 'right' || k === 'down') hold = setInterval(() => act(k), 110); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => on(pad, t, () => { clearInterval(hold); hold = null; }));
    off.push(() => { clearTimeout(timer); clearInterval(hold); }); start();
  }

  /* ---------- 4. DÒ MÌN ---------- */
  function mines() {
    const LV = { easy: ['Dễ 9×9', 9, 9, 10], mid: ['Vừa 16×16', 16, 16, 40] }; let lv = 'easy', R, C, M, cells, first, done, flags, opened, secs, tm, flagMode = false;
    shell('Dò Mìn', '<span>💣 <b id="mc">0</b></span><span>⏱ <b id="tm">0</b>s</span><span>Kỷ lục <b id="bs">—</b></span>',
      `<div class="arc-lv">${Object.entries(LV).map(([k, v]) => `<button data-lv="${k}">${v[0]}</button>`).join('')}<button id="fm" class="back">⛏️ Đào</button><button id="new" class="back">Ván mới</button></div><div class="mines" id="bd"></div><p class="arc-msg" id="msg"></p>`,
      'Bấm để mở ô, bấm chuột phải hoặc nhấn giữ để cắm cờ 🚩 (trên điện thoại có thể đổi chế độ bằng nút ⛏️/🚩). Bấm vào ô số đã đủ cờ để mở nhanh các ô xung quanh. Ô đầu tiên luôn an toàn.');
    const nb = (y, x) => { const o = []; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if ((j || i) && cells[y + j] && cells[y + j][x + i]) o.push([y + j, x + i]); return o; };
    function reset() { clearInterval(tm); [, R, C, M] = LV[lv]; cells = Array.from({ length: R }, () => Array.from({ length: C }, () => ({ m: false, n: 0, o: false, f: false }))); first = true; done = false; flags = 0; opened = 0; secs = 0; $('#tm').textContent = 0; $('#msg').textContent = ''; const b = +localStorage.getItem('arc-mines-' + lv); $('#bs').textContent = b ? b + 's' : '—'; el.querySelectorAll('[data-lv]').forEach(x => x.classList.toggle('on', x.dataset.lv === lv)); draw(); }
    function draw(show) {
      const bd = $('#bd'); bd.style.setProperty('--n', C);
      bd.innerHTML = cells.map((r, y) => r.map((c, x) => `<button data-y="${y}" data-x="${x}" class="mc${c.o ? ' o n' + c.n : ''}${show && c.m && !c.f ? ' bomb' : ''}">${c.o ? (c.n || '') : c.f ? '🚩' : show && c.m ? '💣' : ''}</button>`).join('')).join('');
      $('#mc').textContent = M - flags;
    }
    function open(y, x) {
      const c = cells[y][x]; if (c.o || c.f || done) return;
      if (first) { first = false; const L = layout(R, C, M, y, x); cells.forEach((r, j) => r.forEach((q, i) => { q.m = L[j][i]; })); cells.forEach((r, j) => r.forEach((q, i) => { q.n = nb(j, i).filter(([a, b]) => cells[a][b].m).length; })); tm = setInterval(() => { secs++; $('#tm').textContent = secs; }, 1000); }
      if (c.m) { done = true; clearInterval(tm); draw(true); $('#msg').textContent = '💥 Nổ mìn! Bấm “Ván mới” để thử lại.'; return; }
      const st = [[y, x]]; while (st.length) { const [a, b] = st.pop(), q = cells[a][b]; if (q.o || q.f) continue; q.o = true; opened++; if (!q.n) nb(a, b).forEach(p => st.push(p)); }
      if (opened === R * C - M) { done = true; clearInterval(tm); cells.forEach(r => r.forEach(q => { if (q.m) q.f = true; })); flags = M; draw(); const k = 'arc-mines-' + lv, b = +localStorage.getItem(k); if (!b || secs < b) { setBest('mines-' + lv, secs); $('#bs').textContent = secs + 's'; } $('#msg').textContent = '🎉 Thắng rồi! Thời gian ' + secs + ' giây.'; return; }
      draw();
    }
    const flag = (y, x) => { const c = cells[y][x]; if (c.o || done || first) return; c.f = !c.f; flags += c.f ? 1 : -1; draw(); };
    const chord = (y, x) => { const c = cells[y][x]; if (!c.o || !c.n || nb(y, x).filter(([a, b]) => cells[a][b].f).length !== c.n) return; nb(y, x).forEach(([a, b]) => open(a, b)); };
    const bd = $('#bd'); let lp = null, longed = false;
    const at = e => { const b = e.target.closest('.mc'); return b ? [+b.dataset.y, +b.dataset.x] : null; };
    on(bd, 'click', e => { const p = at(e); if (!p) return; if (longed) { longed = false; return; } const c = cells[p[0]][p[1]]; if (c.o) chord(...p); else if (flagMode) flag(...p); else open(...p); });
    on(bd, 'contextmenu', e => { e.preventDefault(); const p = at(e); if (p) flag(...p); });
    on(bd, 'pointerdown', e => { const p = at(e); if (!p || e.pointerType === 'mouse') return; lp = setTimeout(() => { longed = true; flag(...p); navigator.vibrate && navigator.vibrate(20); }, 450); });
    ['pointerup', 'pointermove', 'pointercancel'].forEach(t => on(bd, t, () => clearTimeout(lp)));
    el.querySelectorAll('[data-lv]').forEach(b => { b.onclick = () => { lv = b.dataset.lv; reset(); }; });
    $('#fm').onclick = e => { flagMode = !flagMode; e.target.textContent = flagMode ? '🚩 Cắm cờ' : '⛏️ Đào'; };
    $('#new').onclick = reset; off.push(() => clearInterval(tm)); reset();
  }

  const GAMES = { g2048, snake, blocks, mines };
  window.Arcade = {
    unmount() { off.forEach(f => f()); off = []; },
    mount(view, id) { this.unmount(); el = view; view.className = 'view'; (GAMES[id] || g2048)(); }
  };
})();
