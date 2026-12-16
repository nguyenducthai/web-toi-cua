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

  // Tải lên bằng XHR để biết phần trăm thật (supabase-js không báo tiến trình)
  async function upload(path, file, onPct) {
    const { data } = await sb.auth.getSession();
    if (!data.session) throw new Error('phiên đăng nhập đã hết, hãy đăng nhập lại');
    await new Promise((ok, no) => {
      const x = new XMLHttpRequest();
      x.open('POST', `${new URL(APP_CONFIG.url.trim()).origin}/storage/v1/object/books/${path}`);
      x.setRequestHeader('Authorization', 'Bearer ' + data.session.access_token);
      x.setRequestHeader('apikey', APP_CONFIG.key.trim());
      x.setRequestHeader('Content-Type', 'application/pdf');
      x.upload.onprogress = e => { if (e.lengthComputable) onPct(e.loaded / e.total * 100); };
      x.onload = () => { if (x.status < 300) return ok(); let m = 'lỗi ' + x.status; try { m = JSON.parse(x.responseText).message || m; } catch (e) { /* giữ mã lỗi */ } no(new Error(m)); };
      x.onerror = () => no(new Error('mất kết nối khi đang tải lên'));
      x.send(file);
    });
  }

  async function library(folderId) {
    const my = ++seq;
    el.innerHTML = '<p class="muted">Đang tải…</p>';
    const since = new Date(); since.setDate(since.getDate() - 13);
    let folders, books, days;
    try {
      [folders, books, days] = await Progress.wait('Đang mở tủ sách', Promise.all([
        q(sb.from('book_folders').select('*').order('name')),
        q(sb.from('books').select('*').order('title')),
        q(sb.from('reading_days').select('day,seconds,pages').gte('day', dayKey(since)))
      ]));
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
      for (const [i, f] of files.entries()) {
        if (f.size > 50 * 1024 * 1024) { alert(`${f.name} lớn hơn 50 MB, chưa tải lên được.`); continue; }
        st.textContent = `Đang tải ${f.name}…`;
        const path = `${user.id}/${crypto.randomUUID()}.pdf`;
        const bar = Progress.show(`Đang tải lên ${files.length > 1 ? `(${i + 1}/${files.length}) ` : ''}${f.name}`);
        try {
          await upload(path, f, p => bar.set(p));
          const { error } = await sb.from('books').insert({ title: f.name.replace(/\.pdf$/i, ''), path, folder_id: curId });
          if (error) { await sb.storage.from('books').remove([path]); throw error; }
          await bar.done();
        } catch (err) { bar.close(); fail(err); }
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
    const bar = Progress.show('Đang mở sách', 250);
    try {
      if (!window.pdfjsLib) throw new Error('không tải được thư viện đọc PDF, hãy kiểm tra mạng');
      pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.js';
      const book = await q(sb.from('books').select('*').eq('id', id).single());
      const { signedUrl } = await q(sb.storage.from('books').createSignedUrl(book.path, 6 * 3600));
      const loading = pdfjsLib.getDocument({ url: signedUrl, isEvalSupported: false });
      loading.onProgress = p => { if (p.total) bar.set(p.loaded / p.total * 100); };
      const pdf = await loading.promise;
      const day = dayKey();
      const logs = await q(sb.from('reading_days').select('*').eq('day', day));
      if (my !== seq) { bar.close(); return pdf.destroy(); }
      const own = logs.find(l => l.book_id === id);
      const clamp = n => Math.min(pdf.numPages, Math.max(1, n || 1));
      R = { book, pdf, day, page: clamp(book.mark_page || book.last_page), zoom: 1, manual: false,
        sec: own ? own.seconds : 0, other: logs.reduce((a, l) => a + (l.book_id === id ? 0 : l.seconds), 0),
        read: new Set(own ? own.pages : []), stay: 0, active: Date.now(), dirty: false };
      R.clamp = clamp;
      bar.done();
    } catch (e) {
      bar.close();
      if (my === seq) el.innerHTML = `<p>Không mở được sách: ${esc(e.message)}</p><a href="#read">Về thư viện</a>`;
      return;
    }
    try { R.hl = await q(sb.from('book_highlights').select('*').eq('book_id', id)); }
    catch (e) { R.hl = []; console.error(e); }
    if (my !== seq) return;
    el.innerHTML = `<div class="reader">
      <div class="rbar"><a class="back" href="#read${R.book.folder_id ? '/' + R.book.folder_id : ''}">Thư viện</a><b class="rtitle">${esc(R.book.title)}</b><span id="clock"></span></div>
      <div class="rbar"><span><input id="pg" type="number" min="1" max="${R.pdf.numPages}"> / ${R.pdf.numPages}</span>
        <button class="back" id="zo" aria-label="Thu nhỏ">−</button><button class="back" id="zi" aria-label="Phóng to">+</button><button class="back" id="fit">Vừa trang</button>
        <button class="back" id="mark">🔖 Đánh dấu</button><button class="back" id="goMark"></button></div>
      <div class="stage"><div class="paper"></div>
        <button class="arrow" id="prev" aria-label="Trang trước">‹</button><button class="arrow" id="next" aria-label="Trang sau">›</button>
        <div class="palette hidden">Tô màu ${['#ffe14d', '#7cf29c', '#7fd3ff', '#ff9ecb'].map(c => `<button data-c="${c}" style="background:${c}" aria-label="Tô màu"></button>`).join('')}<button id="copy">Sao chép</button></div>
      </div></div>`;
    const on = (s, f) => el.querySelector(s).onclick = f;
    on('#prev', () => go(R.page - 1)); on('#next', () => go(R.page + 1));
    on('#zo', () => { zoomTo(R.zoom / 1.25); });
    on('#zi', () => { zoomTo(R.zoom * 1.25); });
    on('#fit', () => { zoomTo(1); });
    on('#mark', () => { R.manual = true; R.book.mark_page = R.page; R.book.mark_auto = false; savePos(); label(); });
    on('#goMark', () => go(R.book.mark_page));
    el.querySelector('#pg').onchange = e => go(parseInt(e.target.value, 10));
    bindPage();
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
    const box = el.querySelector('.paper'), base = page.getViewport({ scale: 1 }), cs = getComputedStyle(box);
    const w = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const h = box.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    const vp = page.getViewport({ scale: Math.min(w / base.width, h / base.height) * r.zoom }); // thấy trọn trang
    const pinch = window.visualViewport ? visualViewport.scale : 1;
    const ratio = Math.min(Math.max(window.devicePixelRatio || 1, 2) * pinch, Math.sqrt(16e6 / (vp.width * vp.height))); // trần 16 triệu điểm ảnh để điện thoại không lỗi
    const wrap = document.createElement('div'), c = document.createElement('canvas'), marks = document.createElement('div'), text = document.createElement('div');
    wrap.className = 'page'; marks.className = 'marks'; text.className = 'textLayer';
    wrap.style.cssText = `width:${vp.width}px;height:${vp.height}px;--scale-factor:${vp.scale}`;
    c.width = vp.width * ratio; c.height = vp.height * ratio;
    wrap.append(c, marks, text);
    r.task = page.render({ canvasContext: c.getContext('2d'), viewport: vp, transform: [ratio, 0, 0, ratio, 0, 0] });
    try {
      await r.task.promise;
      const content = await page.getTextContent();
      if (R !== r || turn !== r.turn) return;
      const keep = r.shown === n ? [box.scrollLeft, box.scrollTop] : [0, 0];
      box.replaceChildren(wrap); [box.scrollLeft, box.scrollTop] = keep; r.shown = n;
      box.classList.toggle('zoomed', r.zoom > 1);
      paint();
      await pdfjsLib.renderTextLayer({ textContentSource: content, container: text, viewport: vp, textDivs: [] }).promise;
    } catch (e) { if (e.name !== 'RenderingCancelledException') console.error(e); }
  }
  let sharpen;
  // Phóng ngay cho mượt quanh vị trí con trỏ, rồi vẽ lại cho nét
  function zoomTo(z, x, y) {
    const box = el.querySelector('.paper'), wrap = box && box.querySelector('.page');
    if (!R || !wrap) return;
    z = Math.min(5, Math.max(.5, z));
    const b = box.getBoundingClientRect(), before = wrap.getBoundingClientRect();
    if (x === undefined) { x = b.left + b.width / 2; y = b.top + b.height / 2; }
    const k = z / R.zoom; R.zoom = z;
    wrap.style.width = before.width * k + 'px'; wrap.style.height = before.height * k + 'px';
    wrap.style.setProperty('--scale-factor', wrap.style.getPropertyValue('--scale-factor') * k);
    box.classList.toggle('zoomed', z > 1);
    const after = wrap.getBoundingClientRect();
    box.scrollLeft += after.left + (x - before.left) * k - x;
    box.scrollTop += after.top + (y - before.top) * k - y;
    R.turn = (R.turn || 0) + 1;                              // bỏ lượt vẽ cũ
    clearTimeout(sharpen); sharpen = setTimeout(() => { if (R && el.querySelector('.paper')) draw(); }, 150);
  }
  function paint() {
    const m = el.querySelector('.marks'); if (!m) return;
    m.innerHTML = R.hl.filter(h => h.page === R.page).flatMap(h => h.rects.map(([x, y, w, t]) =>
      `<i style="left:${x * 100}%;top:${y * 100}%;width:${w * 100}%;height:${t * 100}%;background:${h.color}"></i>`)).join('');
  }
  // Vùng đang bôi chọn trên trang, tọa độ theo tỉ lệ để đúng ở mọi cỡ màn hình
  function picked() {
    const s = getSelection(), wrap = el && el.querySelector('.page');
    if (!wrap || !s.rangeCount || s.isCollapsed || !wrap.contains(s.anchorNode) || !wrap.contains(s.focusNode)) return null;
    const b = wrap.getBoundingClientRect();
    const all = [...s.getRangeAt(0).getClientRects()].filter(a => a.width > 1 && a.height > 1 && a.height < b.height * .2);
    const inside = (a, o) => a.left >= o.left - 1 && a.right <= o.right + 1 && a.top >= o.top - 2 && a.bottom <= o.bottom + 2;
    const rects = all.filter((a, i) => !all.some((o, j) => i !== j && inside(a, o) && (!inside(o, a) || j < i)))
      .map(a => [(a.left - b.left) / b.width, (a.top - b.top) / b.height, a.width / b.width, a.height / b.height]);
    return rects.length ? { text: s.toString(), rects } : null;
  }
  async function highlight(color) {
    const p = picked(); if (!p) return;
    const r = R, page = r.page;
    getSelection().removeAllRanges();
    try {
      const h = await q(sb.from('book_highlights').insert({ book_id: r.book.id, page, color, rects: p.rects, text: p.text }).select().single());
      r.hl.push(h); if (R === r) paint();
    } catch (e) { fail(e); }
  }
  async function removeAt(e) {
    const wrap = el.querySelector('.page'); if (!wrap || !getSelection().isCollapsed || !wrap.contains(e.target)) return;
    const b = wrap.getBoundingClientRect(), x = (e.clientX - b.left) / b.width, y = (e.clientY - b.top) / b.height;
    const r = R, h = r.hl.find(h => h.page === r.page && h.rects.some(([l, t, w, k]) => x >= l && x <= l + w && y >= t && y <= t + k));
    if (!h || !confirm('Bỏ tô màu đoạn này?')) return;
    try { await q(sb.from('book_highlights').delete().eq('id', h.id)); r.hl.splice(r.hl.indexOf(h), 1); if (R === r) paint(); }
    catch (err) { fail(err); }
  }
  function bindPage() {
    const box = el.querySelector('.paper'), pal = el.querySelector('.palette');
    pal.onpointerdown = e => e.preventDefault();             // giữ nguyên vùng chọn khi bấm màu
    pal.onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.c) highlight(b.dataset.c);
      else { const p = picked(); if (p) navigator.clipboard.writeText(p.text).then(() => getSelection().removeAllRanges(), fail); }
    };
    box.onclick = removeAt;
    box.addEventListener('wheel', e => {
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 33 : 1;
      if (e.shiftKey) { box.scrollTop += (e.deltaY || e.deltaX) * unit; return; }   // Shift + lăn: cuộn trang
      zoomTo(R.zoom * Math.exp(-e.deltaY * unit * (e.ctrlKey ? .01 : .0015)), e.clientX, e.clientY);
    }, { passive: false });
    box.onmousedown = e => {                                 // kéo vùng không có chữ để di chuyển trang
      if (e.button || R.zoom <= 1 || e.target.matches('.textLayer span')) return;
      e.preventDefault();
      let x = e.clientX, y = e.clientY;
      const move = m => { box.scrollLeft -= m.clientX - x; box.scrollTop -= m.clientY - y; x = m.clientX; y = m.clientY; };
      const up = () => { removeEventListener('mousemove', move); removeEventListener('mouseup', up); };
      addEventListener('mousemove', move); addEventListener('mouseup', up);
    };
    let start = null;                                        // vuốt trái/phải trên điện thoại
    box.ontouchstart = e => { start = e.touches.length === 1 && getSelection().isCollapsed ? e.touches[0] : null; };
    box.ontouchend = e => {
      if (!start || !R || R.zoom > 1 || !getSelection().isCollapsed || (window.visualViewport && visualViewport.scale > 1.05)) return;
      const dx = e.changedTouches[0].clientX - start.clientX, dy = e.changedTouches[0].clientY - start.clientY;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) go(R.page + (dx < 0 ? 1 : -1));
      start = null;
    };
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

  document.addEventListener('selectionchange', () => { const p = R && el.querySelector('.palette'); if (p) p.classList.toggle('hidden', !picked()); });
  let resizing;
  if (window.visualViewport) visualViewport.addEventListener('resize', () => { clearTimeout(resizing); resizing = setTimeout(() => { if (R && el.querySelector('.paper')) draw(); }, 250); });
  window.addEventListener('resize', () => { clearTimeout(resizing); resizing = setTimeout(() => { if (R && el.querySelector('.paper')) draw(); }, 200); });

  ['pointerdown', 'keydown', 'wheel', 'touchmove'].forEach(t => window.addEventListener(t, () => { if (R) R.active = Date.now(); }, { passive: true, capture: true }));
  window.addEventListener('keydown', e => { if (R && e.target.tagName !== 'INPUT') { if (e.key === 'ArrowRight') e.preventDefault(), go(R.page + 1); if (e.key === 'ArrowLeft') e.preventDefault(), go(R.page - 1); } });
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
