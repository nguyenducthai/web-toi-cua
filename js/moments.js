/* Lưu Trữ: khoảnh khắc kiểu Locket (ảnh vuông + tiêu đề, chụp hoặc chọn ảnh, lịch sử theo ngày). */
(function () {
  const THEMES = [['🌸', '241 95 121', '55 135 255'], ['💙', '55 135 255', '255 176 0'], ['🍃', '34 197 94', '241 95 121'], ['🔮', '88 81 219', '255 176 0'], ['🍊', '255 176 0', '88 81 219']];
  const TABLE = 'locket_moments', BUCKET = 'locket', ICONS = ['❤️', '😂', '🥰', '✨', '🔥', '😴'];
  let el, sb, user, stream, face = 'environment', delay = 0, cd = null, shot = null, items = [], seq = 0, viewing = -1, style = 0;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const $ = s => el.querySelector(s);
  const q = async p => { const { data, error } = await p; if (error) throw error; return data; };
  const fail = e => alert('Không thực hiện được: ' + e.message);
  const day = s => { const d = new Date(s); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };
  const label = s => { const d = new Date(s), n = new Date(); if (day(s) === day(n)) return 'Hôm nay'; n.setDate(n.getDate() - 1); return day(s) === day(n) ? 'Hôm qua' : d.toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'numeric', year: 'numeric' }); };
  const when = s => new Date(s).toLocaleString('vi-VN', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const stop = () => { clearInterval(cd); cd = null; if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; };
  const crop = (src, w, h, size, mirror) => {
    const s = Math.min(w, h), c = document.createElement('canvas'); c.width = c.height = Math.min(size, s);
    const g = c.getContext('2d'); if (mirror) { g.translate(c.width, 0); g.scale(-1, 1); }
    g.drawImage(src, (w - s) / 2, (h - s) / 2, s, s, 0, 0, c.width, c.height); return c;
  };
  const toBlob = (c, k) => new Promise(r => c.toBlob(r, 'image/jpeg', k));
  function burst(from) {                                    // mưa tim khi lưu xong
    const b = from.getBoundingClientRect();
    for (let i = 0; i < 16; i++) {
      const h = document.createElement('span'); h.className = 'lk-heart'; h.textContent = ['❤️', '💛', '✨', '💖'][i % 4];
      h.style.cssText = `left:${b.left + b.width / 2}px;top:${b.top + b.height / 2}px;--dx:${(Math.random() - .5) * 420}px;--dy:${-80 - Math.random() * 320}px;--r:${(Math.random() - .5) * 90}deg`;
      document.body.append(h); setTimeout(() => h.remove(), 1000);
    }
  }
  const mode = m => { const k = $('.lk'); k.classList.remove('rev', 'view'); if (m) k.classList.add(m); };
  const setTheme = i => {
    const t = THEMES[i] || THEMES[0], app = document.getElementById('app');
    app.style.setProperty('--accent', t[1]); app.style.setProperty('--accent2', t[2]);
    try { localStorage.setItem('lk-theme', i); } catch (e) { /* bỏ qua */ }
  };
  const themeNow = () => { let i = 0; try { i = +localStorage.getItem('lk-theme') || 0; } catch (e) { /* bỏ qua */ } return Math.min(i, THEMES.length - 1); };
  function shell(tab) {
    const cur = themeNow();
    el.innerHTML = `<div class="lk"><div class="lk-float" aria-hidden="true">${['✨:6%:12%:0', '💙:90%:20%:1.5', '😘:4%:70%:3', '🌸:93%:72%:2', '⭐:48%:3%:4', '💛:14%:42%:5'].map(s => { const [e, x, y, d] = s.split(':'); return `<i style="left:${x};top:${y};animation-delay:-${d}s">${e}</i>`; }).join('')}</div>
      <div class="lk-head"><div class="lk-top"><a class="${tab === 'cam' ? 'on' : ''}" href="#moments">📷 Chụp</a><a class="${tab === 'his' ? 'on' : ''}" href="#moments/history">💞 Lịch sử</a></div>
      <div class="lk-theme" aria-label="Chọn tông màu">${THEMES.map((t, i) => `<button data-t="${i}" class="${i === cur ? 'on' : ''}" aria-label="Tông màu ${i + 1}">${t[0]}</button>`).join('')}</div></div><div id="lk"></div></div>`;
    el.querySelector('.lk-theme').onclick = e => { const b = e.target.closest('button'); if (!b) return; setTheme(+b.dataset.t); el.querySelectorAll('.lk-theme button').forEach(x => x.classList.toggle('on', x === b)); };
  }

  async function camera() {
    const my = ++seq; shell('cam');
    $('#lk').innerHTML = `<div class="lk-frame pop"><video playsinline muted autoplay></video><p class="lk-msg"></p><div class="lk-count"></div><div class="lk-flash"></div></div>
      <div class="lk-bar"><label class="lk-side" title="Chọn ảnh từ máy">🖼️<input id="pick" type="file" accept="image/*" hidden></label><button class="lk-shot" aria-label="Chụp"></button><button class="lk-side" id="flip" title="Đổi camera">🔄</button></div>
      <div class="lk-tools"><button id="tm">⏱ Hẹn giờ: ${delay ? delay + 's' : 'tắt'}</button></div>`;
    const video = $('video'), msg = $('.lk-msg');
    const start = async () => {
      stop(); msg.textContent = '';
      try {
        const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: face, width: { ideal: 1920 } }, audio: false });
        if (my !== seq) return s.getTracks().forEach(t => t.stop());
        stream = s; video.srcObject = s; video.classList.toggle('mirror', face === 'user');
      } catch (e) {
        const why = e.name === 'NotAllowedError' ? 'Trình duyệt đang chặn camera: bấm biểu tượng ổ khóa cạnh địa chỉ web, cho phép Camera rồi tải lại trang.' : e.name === 'NotFoundError' ? 'Máy này không có camera.' : 'Chưa mở được camera (' + e.name + ').';
        msg.textContent = why + ' Bạn vẫn có thể bấm 🖼️ để chọn ảnh.';
      }
    };
    const snap = () => {
      if (!video.videoWidth) return;
      $('.lk-flash').classList.add('go'); navigator.vibrate && navigator.vibrate(25);
      const c = crop(video, video.videoWidth, video.videoHeight, 1080, face === 'user');
      setTimeout(() => review(c), 180);
    };
    $('#flip').onclick = () => { face = face === 'user' ? 'environment' : 'user'; start(); };
    $('#tm').onclick = e => { delay = delay === 0 ? 3 : delay === 3 ? 10 : 0; e.target.textContent = `⏱ Hẹn giờ: ${delay ? delay + 's' : 'tắt'}`; };
    $('.lk-shot').onclick = () => {
      if (cd) { clearInterval(cd); cd = null; $('.lk-count').innerHTML = ''; return; }       // bấm lại để hủy
      if (!delay) return snap();
      let n = delay; const show = () => { $('.lk-count').innerHTML = `<b>${n}</b>`; }; show();
      cd = setInterval(() => { if (--n <= 0) { clearInterval(cd); cd = null; $('.lk-count').innerHTML = ''; snap(); } else show(); }, 1000);
    };
    $('#pick').onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      try { const b = await createImageBitmap(f, { imageOrientation: 'from-image' }); review(crop(b, b.width, b.height, 1080, false)); }
      catch (err) { fail(new Error('không đọc được ảnh này')); }
    };
    start();
  }

  async function review(canvas) {
    stop(); seq++; style = 0;
    const full = await toBlob(canvas, .85), thumb = await toBlob(crop(canvas, canvas.width, canvas.height, 360, false), .8);
    shot = { full, thumb, url: URL.createObjectURL(full) };
    $('#lk').innerHTML = `<div class="lk-frame pop"><img alt="Ảnh vừa chụp" src="${shot.url}"><input class="lk-cap" maxlength="60" placeholder="Thêm tiêu đề…" aria-label="Tiêu đề"></div>
      <div class="lk-tools" id="sty">${[0, 1, 2, 3, 4, 5].map(i => `<button class="dot s${i}${i ? '' : ' on'}" data-s="${i}" aria-label="Kiểu tiêu đề ${i + 1}"></button>`).join('')}</div>
      <div class="lk-tools" id="emo">${ICONS.map(i => `<button>${i}</button>`).join('')}</div>
      <div class="lk-bar"><button class="lk-side" id="no" aria-label="Chụp lại">✕</button><button class="lk-send" id="ok" aria-label="Lưu">➤</button><span class="lk-side" style="visibility:hidden"></span></div>`;
    mode('rev');
    const cap = $('.lk-cap');
    $('#sty').onclick = e => { const b = e.target.closest('button'); if (!b) return; style = +b.dataset.s; cap.className = `lk-cap s${style}`; $('#sty').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); };
    $('#emo').onclick = e => { const b = e.target.closest('button'); if (b && cap.value.length < 58) { cap.value += b.textContent; cap.focus(); } };
    $('#no').onclick = () => { URL.revokeObjectURL(shot.url); shot = null; camera(); };
    $('#ok').onclick = save;
  }

  async function save() {
    const s = shot, caption = $('.lk-cap').value.trim(), id = crypto.randomUUID(), base = `${user.id}/${id}`;
    $('#ok').disabled = true;
    const bar = Progress.show('Đang lưu khoảnh khắc');
    try {
      await Progress.upload(sb, BUCKET, base + '.jpg', s.full, 'image/jpeg', p => bar.set(p));
      await q(sb.storage.from(BUCKET).upload(base + '_t.jpg', s.thumb, { contentType: 'image/jpeg' }));
      const { error } = await sb.from(TABLE).insert({ id, path: base + '.jpg', thumb: base + '_t.jpg', caption, style });
      if (error) { await sb.storage.from(BUCKET).remove([base + '.jpg', base + '_t.jpg']); throw error; }
      URL.revokeObjectURL(s.url); shot = null; items = [];
      burst($('.lk-send')); await bar.done(); setTimeout(() => { location.hash = 'moments/history'; }, 500);
    } catch (e) { bar.close(); $('#ok').disabled = false; fail(e); }
  }

  async function load(more) {
    let qy = sb.from(TABLE).select('*').order('created_at', { ascending: false }).limit(60);
    if (more && items.length) qy = qy.lt('created_at', items[items.length - 1].created_at);
    const rows = await q(qy), hasMore = rows.length === 60;
    if (rows.length) {
      const urls = await q(sb.storage.from(BUCKET).createSignedUrls(rows.map(r => r.thumb), 3600));
      rows.forEach((r, i) => { r.turl = urls[i].signedUrl; });
    }
    items = more ? items.concat(rows) : rows; items.more = hasMore;
  }
  async function history() {
    const my = ++seq; shell('his');
    $('#lk').innerHTML = '<p class="muted">Đang tải…</p>';
    try { items.length || await Progress.wait('Đang mở kho khoảnh khắc', load(false)); }
    catch (e) { if (my === seq) $('#lk').innerHTML = `<div class="soon">Chưa tải được: ${esc(e.message)}<br>Nếu đây là lần đầu, hãy chạy file supabase/luu-tru.sql trong Supabase &gt; SQL Editor.</div>`; return; }
    if (my === seq) grid();
  }
  function streak() {
    const have = new Set(items.map(m => day(m.created_at))); let n = 0, d = new Date();
    if (!have.has(day(d))) d.setDate(d.getDate() - 1);
    while (have.has(day(d))) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  function grid() {
    viewing = -1; mode();
    if (!items.length) { $('#lk').innerHTML = '<div class="lk-hero"><h3>Best friends first ✨</h3><p class="muted">Chưa có khoảnh khắc nào. Bấm “Chụp” để lưu cái đầu tiên 💙</p></div>'; return; }
    const groups = []; items.forEach((m, i) => { const k = day(m.created_at), g = groups[groups.length - 1]; g && g.k === k ? g.l.push([m, i]) : groups.push({ k, t: label(m.created_at), l: [[m, i]] }); });
    const s = streak();
    $('#lk').innerHTML = `<div class="lk-stats"><span>📸 ${items.length}${items.more ? '+' : ''} khoảnh khắc</span>${s ? `<span>🔥 ${s} ngày liên tiếp</span>` : ''}</div>`
      + groups.map(g => `<h4 class="lk-day">${g.t}</h4><div class="lk-grid">${g.l.map(([m, i], n) => `<button data-i="${i}" style="--n:${n}"><img loading="lazy" alt="${esc(m.caption || 'Khoảnh khắc')}" src="${m.turl}"><span class="av">${esc((user.user_metadata && (user.user_metadata.full_name || user.user_metadata.name) || user.email || '?').trim()[0].toUpperCase())}</span>${m.caption ? `<small>${esc(m.caption)}</small>` : ''}</button>`).join('')}</div>`).join('')
      + (items.more ? '<button class="back" id="more" style="margin-top:20px">Xem thêm</button>' : '');
    $('#lk').onclick = e => { const b = e.target.closest('.lk-grid button'); if (b) open(+b.dataset.i); };
    const m = $('#more'); if (m) m.onclick = async () => { try { await load(true); grid(); } catch (err) { fail(err); } };
  }
  async function open(i) {
    i = Math.max(0, Math.min(items.length - 1, i)); viewing = i;
    const m = items[i];
    $('#lk').onclick = null; mode('view');
    $('#lk').innerHTML = `<div class="lk-stage"><div class="lk-bg" style="background-image:url('${m.turl}')"></div>
      <div class="lk-frame"><img alt="" src="${m.turl}">${m.caption ? `<p class="lk-pill s${m.style || 0}">${esc(m.caption)}</p>` : ''}</div>
      <p class="lk-date">${when(m.created_at)}</p>
      <div class="lk-bar"><button class="lk-side" id="bk" aria-label="Về lưới">✕</button><button class="lk-side" id="pv" aria-label="Ảnh trước">‹</button><button class="lk-side" id="nx" aria-label="Ảnh sau">›</button><button class="lk-side" id="rm" aria-label="Xóa">🗑️</button></div></div>`;
    $('#bk').onclick = grid; $('#pv').onclick = () => open(i - 1); $('#nx').onclick = () => open(i + 1);
    $('#rm').onclick = async () => {
      if (!confirm('Xóa khoảnh khắc này?')) return;
      try { await q(sb.from(TABLE).delete().eq('id', m.id)); await sb.storage.from(BUCKET).remove([m.path, m.thumb]); items.splice(i, 1); grid(); } catch (e) { fail(e); }
    };
    try {                                                    // thay bằng ảnh lớn khi tải xong
      const { signedUrl } = await q(sb.storage.from(BUCKET).createSignedUrl(m.path, 3600));
      if (viewing === i && $('.lk-frame img')) $('.lk-frame img').src = signedUrl;
    } catch (e) { /* giữ ảnh nhỏ */ }
  }
  let sx = null;
  document.addEventListener('keydown', e => { if (viewing >= 0 && el && el.isConnected) { if (e.key === 'ArrowLeft') open(viewing - 1); if (e.key === 'ArrowRight') open(viewing + 1); if (e.key === 'Escape') grid(); } });
  document.addEventListener('touchstart', e => { sx = viewing >= 0 ? e.touches[0].clientX : null; }, { passive: true });
  document.addEventListener('touchend', e => { if (sx === null || viewing < 0) return; const d = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(d) > 60) open(viewing + (d < 0 ? 1 : -1)); }, { passive: true });

  window.Moments = {
    unmount() { seq++; stop(); viewing = -1; const a = document.getElementById('app'); if (a) { a.style.removeProperty('--accent'); a.style.removeProperty('--accent2'); } },
    mount(view, client, u, parts) {
      el = view; sb = client; user = u; stop(); viewing = -1; setTheme(themeNow());
      parts[0] === 'history' ? history() : camera();
    }
  };
})();
