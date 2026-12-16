/* Đọc sách: thư mục lồng nhau, tải PDF, đọc, đánh dấu trang, theo dõi thời gian đọc mỗi ngày. */
(function () {
  'use strict';
  const PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
  let el, sb, user, R = null, seq = 0;
  const esc = s => { const d = document.createElement('div'); d.textContent = s; return d.innerHTML; };
  const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const goal = () => (user.user_metadata && user.user_metadata.read_goal) || 20;
  const mins = s => Math.floor(s / 60);
  const q = async p => { const { data, error } = await p; if (error) throw error; return data; };
  const fail = e => alert('Không thực hiện được: ' + e.message);

  async function library(folderId) {
    const my = ++seq;
    el.innerHTML = '<p class="muted">Đang tải…</p>';
    const since = new Date(); since.setDate(since.getDate() - 13);
    let folders, books, days;
    try {
      [folders, books, days] = await Promise.all([
        q(sb.from('book_folders').select('*').order('name')),
        q(sb.from('books').select('*').order('title')),
        q(sb.from('reading_days').select('day,seconds,pages').gte('day', dayKey(since)))
      ]);
    } catch (e) {
      if (my === seq) el.innerHTML = `<div class="soon">Chưa tải được thư viện: ${esc(e.message)}<br>Nếu đây là lần đầu, hãy chạy file supabase/doc-sach.sql trong Supabase &gt; SQL Editor.</div>`;
      return;
    }
    if (my !== seq) return;
    const cur = folders.find(f => f.id === folderId) || null, curId = cur ? cur.id : null;
    const trail = []; for (let f = cur; f; f = folders.find(x => x.id === f.parent_id)) trail.unshift(f);
    const sum = {};
    days.forEach(r => { const s = sum[r.day] || (sum[r.day] = { sec: 0, pages: 0 }); s.sec += r.seconds; s.pages += r.pages.length; });
    const today = sum[dayKey()] || { sec: 0, pages: 0 };
    const bars = Array.from({ length: 14 }, (_, i) => {
      const d = new Date(since); d.setDate(d.getDate() + i);
      const s = sum[dayKey(d)] || { sec: 0, pages: 0 };
      return `<div class="bar ${s.sec >= goal() * 60 ? 'met' : ''}" title="${d.getDate()}/${d.getMonth() + 1}: ${mins(s.sec)} phút, ${s.pages} trang"><span>${mins(s.sec)}</span><i style="height:${Math.min(100, s.sec / (goal() * 60) * 100)}%"></i><small>${d.getDate()}</small></div>`;
    }).join('');
    const subs = folders.filter(f => f.parent_id === curId), list = books.filter(b => b.folder_id === curId);
    const row = (kind, id, icon, name, info) => `<li data-kind="${kind}" data-id="${id}"><button class="open"><span>${icon}</span><b>${esc(name)}</b><small>${info}</small></button><button data-act="rename">Đổi tên</button><button data-act="delete">Xóa</button></li>`;

    el.innerHTML = `<h2>${ICON.read} Đọc sách</h2>
      <section class="track">
        <p>Hôm nay: <b>${mins(today.sec)}/${goal()} phút</b>, ${today.pages} trang
          <label>Mục tiêu mỗi ngày (phút) <input id="goal" type="number" min="1" max="600" value="${goal()}"></label></p>
        <div class="bars">${bars}</div>
      </section>
      <div class="crumbs"><a href="#read">Thư viện</a>${trail.map(f => ` / <a href="#read/${f.id}">${esc(f.name)}</a>`).join('')}</div>
      <div class="tools"><button class="back" id="newF">+ Thư mục mới</button><label class="back">Tải PDF lên<input id="up" type="file" accept="application/pdf" multiple hidden></label><span id="st" class="muted"></span></div>
      <ul class="files">${subs.map(f => row('folder', f.id, '📁', f.name, '')).join('')}${list.map(b => row('book', b.id, '📕', b.title, b.mark_page ? `Đánh dấu trang ${b.mark_page}${b.pages ? '/' + b.pages : ''}` : 'Chưa đọc')).join('')}</ul>
      ${subs.length || list.length ? '' : '<div class="soon">Chưa có gì ở đây. Tạo thư mục hoặc tải một cuốn sách PDF lên.</div>'}`;

    el.querySelector('#goal').onchange = async e => {
      const n = Math.min(600, Math.max(1, parseInt(e.target.value, 10) || 20));
      const { data, error } = await sb.auth.updateUser({ data: { read_goal: n } });
      if (error) return fail(error);
      user = data.user; library(curId);
    };
    el.querySelector('#newF').onclick = async () => {
      const name = (prompt('Tên thư mục:') || '').trim(); if (!name) return;
      try { await q(sb.from('book_folders').insert({ name, parent_id: curId })); library(curId); } catch (e) { fail(e); }
    };
    el.querySelector('#up').onchange = async e => {
      const files = [...e.target.files], st = el.querySelector('#st');
      for (const f of files) {
        if (f.size > 50 * 1024 * 1024) { alert(`${f.name} lớn hơn 50 MB, chưa tải lên được.`); continue; }
        st.textContent = `Đang tải ${f.name}…`;
        const path = `${user.id}/${crypto.randomUUID()}.pdf`;
        try {
          await q(sb.storage.from('books').upload(path, f, { contentType: 'application/pdf' }));
          const { error } = await sb.from('books').insert({ title: f.name.replace(/\.pdf$/i, ''), path, folder_id: curId });
          if (error) { await sb.storage.from('books').remove([path]); throw error; }
        } catch (err) { fail(err); }
      }
      if (my === seq) library(curId);
    };
    el.querySelector('.files').onclick = async e => {
      const btn = e.target.closest('button'); if (!btn) return;
      const { kind, id } = btn.closest('li').dataset;
      const isF = kind === 'folder', item = (isF ? folders : books).find(x => x.id === id), table = isF ? 'book_folders' : 'books';
      try {
        if (btn.classList.contains('open')) { location.hash = isF ? `read/${id}` : `read/book/${id}`; return; }
        if (btn.dataset.act === 'rename') {
          const name = (prompt('Tên mới:', isF ? item.name : item.title) || '').trim(); if (!name) return;
          await q(sb.from(table).update(isF ? { name } : { title: name }).eq('id', id));
        } else {
          if (isF && (folders.some(f => f.parent_id === id) || books.some(b => b.folder_id === id))) return alert('Thư mục còn nội dung. Hãy xóa hết bên trong trước.');
          if (!confirm(isF ? 'Xóa thư mục này?' : 'Xóa cuốn sách này?')) return;
          await q(sb.from(table).delete().eq('id', id));
          if (!isF) await q(sb.storage.from('books').remove([item.path]));
        }
        library(curId);
      } catch (err) { fail(err); }
    };
  }

  async function reader(id) {
    const my = ++seq;
    el.innerHTML = '<p class="muted">Đang mở sách…</p>';
    try {
      if (!window.pdfjsLib) throw new Error('không tải được thư viện đọc PDF, hãy kiểm tra mạng');
      pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.js';
      const book = await q(sb.from('books').select('*').eq('id', id).single());
      const { signedUrl } = await q(sb.storage.from('books').createSignedUrl(book.path, 6 * 3600));
      const pdf = await pdfjsLib.getDocument({ url: signedUrl, isEvalSupported: false }).promise;
      const day = dayKey();
      const logs = await q(sb.from('reading_days').select('*').eq('day', day));
      if (my !== seq) return pdf.destroy();
      const own = logs.find(l => l.book_id === id);
      const clamp = n => Math.min(pdf.numPages, Math.max(1, n || 1));
      R = { book, pdf, day, page: clamp(book.mark_page || book.last_page), zoom: 1, manual: false,
        sec: own ? own.seconds : 0, other: logs.reduce((a, l) => a + (l.book_id === id ? 0 : l.seconds), 0),
        read: new Set(own ? own.pages : []), stay: 0, active: Date.now(), dirty: false };
      R.clamp = clamp;
    } catch (e) {
      if (my === seq) el.innerHTML = `<p>Không mở được sách: ${esc(e.message)}</p><a href="#read">Về thư viện</a>`;
      return;
    }
    el.innerHTML = `<div class="reader">
      <div class="rbar"><a class="back" href="#read${R.book.folder_id ? '/' + R.book.folder_id : ''}">Thư viện</a><b>${esc(R.book.title)}</b><span id="clock"></span></div>
      <div class="rbar"><button class="back" id="prev">Trang trước</button><span><input id="pg" type="number" min="1" max="${R.pdf.numPages}"> / ${R.pdf.numPages}</span><button class="back" id="next">Trang sau</button>
        <button class="back" id="zo" aria-label="Thu nhỏ">−</button><button class="back" id="zi" aria-label="Phóng to">+</button>
        <button class="back" id="mark">🔖 Đánh dấu trang này</button><button class="back" id="goMark"></button></div>
      <div class="paper"><canvas></canvas></div></div>`;
    const on = (s, f) => el.querySelector(s).onclick = f;
    on('#prev', () => go(R.page - 1)); on('#next', () => go(R.page + 1));
    on('#zo', () => { R.zoom = Math.max(.6, R.zoom - .2); draw(); });
    on('#zi', () => { R.zoom = Math.min(3, R.zoom + .2); draw(); });
    on('#mark', () => { R.manual = true; R.book.mark_page = R.page; R.book.mark_auto = false; savePos(); label(); });
    on('#goMark', () => go(R.book.mark_page));
    el.querySelector('#pg').onchange = e => go(parseInt(e.target.value, 10));
    R.timer = setInterval(tick, 1000);
    go(R.page);
  }

  function go(n) {
    if (!R || !n) return;
    R.page = R.clamp(n); R.stay = 0; R.active = Date.now();
    R.book.last_page = R.page;
    if (!R.manual) { R.book.mark_page = R.page; R.book.mark_auto = true; }   // quên đánh dấu thì tự đánh dấu
    savePos(); label(); draw();
  }
  function label() {
    el.querySelector('#pg').value = R.page;
    el.querySelector('#goMark').textContent = `Dấu ${R.book.mark_auto ? 'tự động' : 'của bạn'}: trang ${R.book.mark_page}`;
    clock();
  }
  async function draw() {
    const r = R, n = r.page, turn = r.turn = (r.turn || 0) + 1;
    const page = await r.pdf.getPage(n);
    if (R !== r || turn !== r.turn) return;
    if (r.task) r.task.cancel();
    const box = el.querySelector('.paper'), c = box.querySelector('canvas'), ratio = window.devicePixelRatio || 1;
    const width = Math.min(box.clientWidth - 24, 820) * r.zoom;
    const vp = page.getViewport({ scale: width / page.getViewport({ scale: 1 }).width * ratio });
    c.width = vp.width; c.height = vp.height; c.style.width = width + 'px';
    r.task = page.render({ canvasContext: c.getContext('2d'), viewport: vp });
    r.task.promise.catch(e => { if (e.name !== 'RenderingCancelledException') console.error(e); });
    box.scrollTop = 0;
  }
  // Chỉ tính giờ khi đang mở tab và có thao tác trong 3 phút gần nhất
  function tick() {
    if (!R || document.hidden || Date.now() - R.active > 180000) return clock();
    if (R.day !== dayKey()) { saveTime(); Object.assign(R, { day: dayKey(), sec: 0, other: 0, stay: 0 }); R.read = new Set(); }
    R.sec++; R.dirty = true;
    if (++R.stay === 5) R.read.add(R.page);            // ở lại 5 giây mới tính là đã đọc
    if (R.sec + R.other === goal() * 60) alert('Bạn đã đạt mục tiêu đọc hôm nay 🎉');
    if (R.sec % 15 === 0) saveTime();
    clock();
  }
  function clock() {
    const c = el.querySelector('#clock'); if (!c || !R) return;
    const paused = Date.now() - R.active > 180000;
    c.textContent = `Hôm nay ${mins(R.sec + R.other)}/${goal()} phút${paused ? ' (tạm dừng, chạm để đọc tiếp)' : ''}`;
  }
  // Supabase chỉ gửi yêu cầu khi được await/then
  function savePos() {
    const b = R.book;
    b.pages = R.pdf.numPages;
    return sb.from('books').update({ last_page: b.last_page, mark_page: b.mark_page, mark_auto: b.mark_auto, pages: b.pages })
      .eq('id', b.id).then(({ error }) => error && console.error(error));
  }
  function saveTime() {
    if (!R || !R.dirty) return Promise.resolve();
    R.dirty = false;
    return sb.from('reading_days').upsert({ user_id: user.id, day: R.day, book_id: R.book.id, seconds: R.sec, pages: [...R.read] })
      .then(({ error }) => error && console.error(error));
  }
  async function unmount() {
    seq++;
    if (!R) return;
    const r = R, saving = saveTime();
    R = null; clearInterval(r.timer);
    await saving; r.pdf.destroy();
  }

  ['pointerdown', 'keydown', 'wheel', 'touchmove'].forEach(t => window.addEventListener(t, () => { if (R) R.active = Date.now(); }, { passive: true, capture: true }));
  window.addEventListener('keydown', e => { if (R && e.target.tagName !== 'INPUT') { if (e.key === 'ArrowRight') go(R.page + 1); if (e.key === 'ArrowLeft') go(R.page - 1); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveTime(); });

  window.Reading = {
    unmount,
    async mount(view, client, u, parts) {
      el = view; sb = client; user = u;
      await unmount();
      if (!location.hash.startsWith('#read')) return;
      parts[0] === 'book' ? reader(parts[1]) : library(parts[0]);
    }
  };
})();
