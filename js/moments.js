/* Lưu Trữ: khoảnh khắc kiểu Locket (ảnh vuông + tiêu đề, chụp hoặc chọn ảnh, lịch sử dạng lưới). */
(function () {
  let el, sb, user, stream, face = 'environment', shot = null, items = [], seq = 0, viewing = -1;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const $ = s => el.querySelector(s);
  const q = async p => { const { data, error } = await p; if (error) throw error; return data; };
  const fail = e => alert('Không thực hiện được: ' + e.message);
  const when = s => new Date(s).toLocaleString('vi-VN', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const stop = () => { if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; };
  const crop = (src, w, h, size, mirror) => {
    const s = Math.min(w, h), c = document.createElement('canvas'); c.width = c.height = Math.min(size, s);
    const g = c.getContext('2d'); if (mirror) { g.translate(c.width, 0); g.scale(-1, 1); }
    g.drawImage(src, (w - s) / 2, (h - s) / 2, s, s, 0, 0, c.width, c.height); return c;
  };
  const toBlob = (c, k) => new Promise(r => c.toBlob(r, 'image/jpeg', k));

  function shell(tab) {
    el.innerHTML = `<div class="lk"><div class="lk-top"><a class="${tab === 'cam' ? 'on' : ''}" href="#moments">📷 Chụp</a><a class="${tab === 'his' ? 'on' : ''}" href="#moments/history">🔶 Lịch sử</a></div><div id="lk"></div></div>`;
  }

  async function camera() {
    const my = ++seq; shell('cam');
    $('#lk').innerHTML = `<div class="lk-frame"><video playsinline muted autoplay></video><p class="lk-msg"></p></div>
      <div class="lk-bar"><label class="lk-side" title="Chọn ảnh từ máy">🖼️<input id="pick" type="file" accept="image/*" hidden></label><button class="lk-shot" aria-label="Chụp"></button><button class="lk-side" id="flip" title="Đổi camera">🔄</button></div>`;
    const video = $('video'), msg = $('.lk-msg');
    const start = async () => {
      stop(); msg.textContent = '';
      try {
        const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: face, width: { ideal: 1920 } }, audio: false });
        if (my !== seq) return s.getTracks().forEach(t => t.stop());
        stream = s; video.srcObject = s; video.classList.toggle('mirror', face === 'user');
      } catch (e) { msg.textContent = 'Chưa mở được camera. Bạn vẫn có thể bấm 🖼️ để chọn ảnh.'; }
    };
    $('#flip').onclick = () => { face = face === 'user' ? 'environment' : 'user'; start(); };
    $('.lk-shot').onclick = () => { if (video.videoWidth) review(crop(video, video.videoWidth, video.videoHeight, 1080, face === 'user')); };
    $('#pick').onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      try { const b = await createImageBitmap(f, { imageOrientation: 'from-image' }); review(crop(b, b.width, b.height, 1080, false)); }
      catch (err) { fail(new Error('không đọc được ảnh này')); }
    };
    start();
  }

  async function review(canvas) {
    stop(); seq++;
    const full = await toBlob(canvas, .85), thumb = await toBlob(crop(canvas, canvas.width, canvas.height, 360, false), .8);
    shot = { full, thumb, url: URL.createObjectURL(full) };
    $('#lk').innerHTML = `<div class="lk-frame"><img alt="Ảnh vừa chụp" src="${shot.url}"><input class="lk-cap" maxlength="60" placeholder="Thêm tiêu đề…" aria-label="Tiêu đề"></div>
      <div class="lk-bar"><button class="lk-side" id="no" aria-label="Chụp lại">✕</button><button class="lk-send" id="ok" aria-label="Lưu">➤</button><span class="lk-side"></span></div>`;
    $('#no').onclick = () => { URL.revokeObjectURL(shot.url); shot = null; camera(); };
    $('#ok').onclick = save;
  }

  async function save() {
    const s = shot, caption = $('.lk-cap').value.trim(), id = crypto.randomUUID(), base = `${user.id}/${id}`;
    $('#ok').disabled = true;
    const bar = Progress.show('Đang lưu khoảnh khắc');
    try {
      await Progress.upload(sb, 'moments', base + '.jpg', s.full, 'image/jpeg', p => bar.set(p));
      await q(sb.storage.from('moments').upload(base + '_t.jpg', s.thumb, { contentType: 'image/jpeg' }));
      const { error } = await sb.from('moments').insert({ id, path: base + '.jpg', thumb: base + '_t.jpg', caption });
      if (error) { await sb.storage.from('moments').remove([base + '.jpg', base + '_t.jpg']); throw error; }
      URL.revokeObjectURL(s.url); shot = null; items = [];
      await bar.done(); location.hash = 'moments/history';
    } catch (e) { bar.close(); $('#ok').disabled = false; fail(e); }
  }

  async function load(more) {
    let qy = sb.from('moments').select('*').order('created_at', { ascending: false }).limit(60);
    if (more && items.length) qy = qy.lt('created_at', items[items.length - 1].created_at);
    const rows = await q(qy), got = { more: rows.length === 60 };
    if (rows.length) {
      const urls = await q(sb.storage.from('moments').createSignedUrls(rows.map(r => r.thumb), 3600));
      rows.forEach((r, i) => { r.turl = urls[i].signedUrl; });
    }
    items = more ? items.concat(rows) : rows; items.more = got.more;
  }

  async function history() {
    const my = ++seq; shell('his');
    $('#lk').innerHTML = '<p class="muted">Đang tải…</p>';
    try { items.length || await Progress.wait('Đang mở kho khoảnh khắc', load(false)); }
    catch (e) { if (my === seq) $('#lk').innerHTML = `<div class="soon">Chưa tải được: ${esc(e.message)}<br>Nếu đây là lần đầu, hãy chạy file supabase/luu-tru.sql trong Supabase &gt; SQL Editor.</div>`; return; }
    if (my === seq) grid();
  }
  function grid() {
    viewing = -1;
    $('#lk').innerHTML = items.length ? `<p class="muted">${items.length}${items.more ? '+' : ''} khoảnh khắc</p><div class="lk-grid">${items.map((m, i) => `<button data-i="${i}"><img loading="lazy" alt="${esc(m.caption || 'Khoảnh khắc')}" src="${m.turl}"></button>`).join('')}</div>${items.more ? '<button class="back" id="more">Xem thêm</button>' : ''}`
      : '<div class="soon">Chưa có khoảnh khắc nào. Bấm “Chụp” để lưu cái đầu tiên.</div>';
    const g = $('.lk-grid'); if (g) g.onclick = e => { const b = e.target.closest('button'); if (b) open(+b.dataset.i); };
    const m = $('#more'); if (m) m.onclick = async () => { try { await load(true); grid(); } catch (e) { fail(e); } };
  }
  async function open(i) {
    i = Math.max(0, Math.min(items.length - 1, i)); viewing = i;
    const m = items[i];
    $('#lk').innerHTML = `<div class="lk-frame"><img alt="" src="${m.turl}">${m.caption ? `<p class="lk-pill">${esc(m.caption)}</p>` : ''}</div>
      <p class="lk-date">${when(m.created_at)}</p>
      <div class="lk-bar"><button class="lk-side" id="bk" aria-label="Về lưới">✕</button><button class="lk-side" id="pv" aria-label="Ảnh trước">‹</button><button class="lk-side" id="nx" aria-label="Ảnh sau">›</button><button class="lk-side" id="rm" aria-label="Xóa">🗑️</button></div>`;
    $('#bk').onclick = grid; $('#pv').onclick = () => open(i - 1); $('#nx').onclick = () => open(i + 1);
    $('#rm').onclick = async () => {
      if (!confirm('Xóa khoảnh khắc này?')) return;
      try { await q(sb.from('moments').delete().eq('id', m.id)); await sb.storage.from('moments').remove([m.path, m.thumb]); items.splice(i, 1); grid(); } catch (e) { fail(e); }
    };
    try {                                                    // thay bằng ảnh lớn khi tải xong
      const { signedUrl } = await q(sb.storage.from('moments').createSignedUrl(m.path, 3600));
      if (viewing === i && $('.lk-frame img')) $('.lk-frame img').src = signedUrl;
    } catch (e) { /* giữ ảnh nhỏ */ }
  }
  let sx = null;
  document.addEventListener('keydown', e => { if (viewing >= 0 && el && el.isConnected) { if (e.key === 'ArrowLeft') open(viewing - 1); if (e.key === 'ArrowRight') open(viewing + 1); } });
  document.addEventListener('touchstart', e => { sx = viewing >= 0 ? e.touches[0].clientX : null; }, { passive: true });
  document.addEventListener('touchend', e => { if (sx === null || viewing < 0) return; const d = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(d) > 60) open(viewing + (d < 0 ? 1 : -1)); }, { passive: true });

  window.Moments = {
    unmount() { seq++; stop(); viewing = -1; },
    mount(view, client, u, parts) {
      el = view; sb = client; user = u; stop(); viewing = -1;
      parts[0] === 'history' ? history() : camera();
    }
  };
})();
