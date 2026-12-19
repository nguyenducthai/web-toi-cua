/* Lưu Trữ: khoảnh khắc kiểu Locket (chụp/đăng ảnh + tiêu đề, lịch sử, bạn bè, bình luận). */
(function () {
  const THEMES = [['🌸', '241 95 121', '55 135 255'], ['💙', '55 135 255', '255 176 0'], ['🍃', '34 197 94', '241 95 121'], ['🔮', '88 81 219', '255 176 0'], ['🍊', '255 176 0', '88 81 219']];
  const TABLE = 'locket_moments', BUCKET = 'locket', ICONS = ['❤️', '😂', '🥰', '✨', '🔥', '😴'];
  let el, sb, user, stream, face = 'environment', delay = 0, cd = null, shot = null, seq = 0, viewing = -1, style = 0, only = false;
  let items = [], fitems = [], list = [], panel = null, social = null, feed = [], photo = null;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const $ = s => el.querySelector(s);
  const q = async p => { const { data, error } = await p; if (error) throw error; return data; };
  const fail = e => alert('Không thực hiện được: ' + e.message);
  const myName = () => (typeof displayName === 'function' ? displayName(user) : (user.email || 'Bạn'));
  const ownerOf = m => m.user_id === user.id ? myName() : (Social.nameOf(m.user_id) || 'Bạn bè');
  const day = s => { const d = new Date(s); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };
  const label = s => { const d = new Date(s), n = new Date(); if (day(s) === day(n)) return 'Hôm nay'; n.setDate(n.getDate() - 1); return day(s) === day(n) ? 'Hôm qua' : d.toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'numeric', year: 'numeric' }); };
  const when = s => new Date(s).toLocaleString('vi-VN', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const stop = () => { clearInterval(cd); cd = null; if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; };
  const closePanel = () => { if (panel) panel.destroy(); panel = null; feed.forEach(r => { if (r.pan) { r.pan.destroy(); r.pan = null; } }); };
  const crop = (src, w, h, size, mirror) => {
    const s = Math.min(w, h), c = document.createElement('canvas'); c.width = c.height = Math.min(size, s);
    const g = c.getContext('2d'); if (mirror) { g.translate(c.width, 0); g.scale(-1, 1); }
    g.drawImage(src, (w - s) / 2, (h - s) / 2, s, s, 0, 0, c.width, c.height); return c;
  };
  const toBlob = (c, k) => new Promise(r => c.toBlob(r, 'image/jpeg', k));
  const sqlHint = e => `<div class="soon">Chưa tải được: ${esc(e.message)}<br>Hãy chạy các file supabase/luu-tru.sql rồi supabase/luu-tru-ban-be.sql trong Supabase &gt; SQL Editor.</div>`;
  function burst(from) {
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
    closePanel();
    const cur = themeNow(), T = (k, h, t) => `<a class="${tab === k ? 'on' : ''}" href="${h}">${t}</a>`;
    el.innerHTML = `<div class="lk"><div class="lk-float" aria-hidden="true">${['✨:6%:12%:0', '💙:90%:20%:1.5', '😘:4%:70%:3', '🌸:93%:72%:2', '⭐:48%:3%:4', '💛:14%:42%:5'].map(s => { const [e, x, y, d] = s.split(':'); return `<i style="left:${x};top:${y};animation-delay:-${d}s">${e}</i>`; }).join('')}</div>
      <div class="lk-head"><div class="lk-top">${T('news', '#moments', '📰 Tin')}${T('cam', '#moments/camera', '📷 Chụp')}${T('his', '#moments/history', '💞 Của tôi')}${T('fr', '#moments/friends', '👥 Bạn bè')}</div>
      <div class="lk-theme" aria-label="Chọn tông màu">${THEMES.map((t, i) => `<button data-t="${i}" class="${i === cur ? 'on' : ''}" aria-label="Tông màu ${i + 1}">${t[0]}</button>`).join('')}</div></div><div id="lk"></div></div>`;
    $('.lk-theme').onclick = e => { const b = e.target.closest('button'); if (!b) return; setTheme(+b.dataset.t); el.querySelectorAll('.lk-theme button').forEach(x => x.classList.toggle('on', x === b)); };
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
      if (cd) { clearInterval(cd); cd = null; $('.lk-count').innerHTML = ''; return; }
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
    stop(); seq++; style = 0; only = false;
    const full = await toBlob(canvas, .85), thumb = await toBlob(crop(canvas, canvas.width, canvas.height, 360, false), .8);
    shot = { full, thumb, url: URL.createObjectURL(full) };
    $('#lk').innerHTML = `<div class="lk-frame pop"><img alt="Ảnh vừa chụp" src="${shot.url}"><input class="lk-cap" maxlength="60" placeholder="Thêm tiêu đề…" aria-label="Tiêu đề"></div>
      <div class="lk-tools" id="sty">${[0, 1, 2, 3, 4, 5].map(i => `<button class="dot s${i}${i ? '' : ' on'}" data-s="${i}" aria-label="Kiểu tiêu đề ${i + 1}"></button>`).join('')}</div>
      <div class="lk-tools" id="emo">${ICONS.map(i => `<button>${i}</button>`).join('')}<button id="lock">👥 Bạn bè thấy</button></div>
      <div class="lk-bar"><button class="lk-side" id="no" aria-label="Chụp lại">✕</button><button class="lk-send" id="ok" aria-label="Lưu">➤</button><span class="lk-side" style="visibility:hidden"></span></div>`;
    mode('rev');
    const cap = $('.lk-cap');
    $('#sty').onclick = e => { const b = e.target.closest('button'); if (!b) return; style = +b.dataset.s; cap.className = `lk-cap s${style}`; $('#sty').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); };
    $('#emo').onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.id === 'lock') { only = !only; b.textContent = only ? '🔒 Chỉ mình tôi' : '👥 Bạn bè thấy'; return; }
      if (cap.value.length < 58) { cap.value += b.textContent; cap.focus(); }
    };
    $('#no').onclick = () => { URL.revokeObjectURL(shot.url); shot = null; camera(); };
    $('#ok').onclick = save;
  }

  async function storeMoment(full, thumb, caption, sty, onlyMe, onPct) {
    const id = crypto.randomUUID(), base = `${user.id}/${id}`;
    await Progress.upload(sb, BUCKET, base + '.jpg', full, 'image/jpeg', onPct);
    await q(sb.storage.from(BUCKET).upload(base + '_t.jpg', thumb, { contentType: 'image/jpeg' }));
    const row = { id, path: base + '.jpg', thumb: base + '_t.jpg', caption, style: sty };
    if (onlyMe) row.only_me = true;
    const { error } = await sb.from(TABLE).insert(row);
    if (error) { await sb.storage.from(BUCKET).remove([base + '.jpg', base + '_t.jpg']); throw error; }
    items = []; return id;
  }
  async function save() {
    const s = shot, caption = $('.lk-cap').value.trim();
    const btn = $('#ok'); btn.disabled = true;
    const bar = { set: p => { btn.textContent = Math.round(p) + '%'; btn.style.fontSize = '1.1rem'; }, done: async () => { btn.textContent = '✓'; }, close: () => { btn.textContent = '➤'; btn.style.fontSize = ''; } };
    try {
      await storeMoment(s.full, s.thumb, caption, style, only, p => bar.set(p));
      URL.revokeObjectURL(s.url); shot = null;
      burst(btn); await bar.done(); setTimeout(() => { location.hash = 'moments/history'; }, 500);
    } catch (e) { bar.close(); btn.disabled = false; fail(e); }
  }

  async function fetchRows(target, more, mine) {
    let qy = sb.from(TABLE).select('*').order('created_at', { ascending: false }).limit(60);
    qy = mine ? qy.eq('user_id', user.id) : qy.neq('user_id', user.id);
    if (more && target.length) qy = qy.lt('created_at', target[target.length - 1].created_at);
    const rows = await q(qy);
    if (rows.length) {
      const urls = await q(sb.storage.from(BUCKET).createSignedUrls(rows.map(r => r.thumb), 3600));
      rows.forEach((r, i) => { r.turl = urls[i].signedUrl; });
    }
    const all = more ? target.concat(rows) : rows; all.more = rows.length === 60; return all;
  }
  const loadMine = async more => { items = await fetchRows(items, more, true); };
  const loadFriends = async more => { fitems = await fetchRows(fitems, more, false); };

  async function history() {
    const my = ++seq; shell('his');
    $('#lk').innerHTML = '<p class="muted">Đang tải…</p>';
    try { items.length || await loadMine(false); } catch (e) { if (my === seq) $('#lk').innerHTML = sqlHint(e); return; }
    if (my === seq) grid();
  }
  function streak() {
    const have = new Set(items.map(m => day(m.created_at))); let n = 0, d = new Date();
    if (!have.has(day(d))) d.setDate(d.getDate() - 1);
    while (have.has(day(d))) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  function renderGrid(arr, head, empty, more) {
    viewing = -1; list = arr; mode(); closePanel();
    const groups = []; arr.forEach((m, i) => { const k = day(m.created_at), g = groups[groups.length - 1]; g && g.k === k ? g.l.push([m, i]) : groups.push({ k, t: label(m.created_at), l: [[m, i]] }); });
    $('#lk').innerHTML = head + (arr.length ? groups.map(g => `<h4 class="lk-day">${g.t}</h4><div class="lk-grid">${g.l.map(([m, i], n) => `<button data-i="${i}" style="--n:${n}"><img loading="lazy" alt="${esc(m.caption || 'Khoảnh khắc')}" src="${m.turl}">${Social.av(ownerOf(m))}${m.caption ? `<small>${esc(m.caption)}</small>` : ''}</button>`).join('')}</div>`).join('') + (arr.more ? '<button class="back" id="more" style="margin-top:20px">Xem thêm</button>' : '') : empty);
    $('#lk').onclick = e => { const b = e.target.closest('.lk-grid button'); if (b) open(+b.dataset.i); };
    const m = $('#more'); if (m) m.onclick = async () => { try { await more(); } catch (err) { fail(err); } };
  }
  function grid() {
    const s = streak();
    renderGrid(items, `<div class="lk-stats"><span>📸 ${items.length}${items.more ? '+' : ''} khoảnh khắc</span>${s ? `<span>🔥 ${s} ngày liên tiếp</span>` : ''}</div>`,
      '<div class="lk-hero"><h3>Best friends first ✨</h3><p class="muted">Chưa có khoảnh khắc nào. Bấm “Chụp” để lưu cái đầu tiên 💙</p></div>',
      async () => { await loadMine(true); grid(); });
  }

  async function friendsTab() {
    const my = ++seq; shell('fr');
    $('#lk').innerHTML = '<p class="muted">Đang tải…</p>';
    try { await social; await loadFriends(false); } catch (e) { if (my === seq) $('#lk').innerHTML = sqlHint(e); return; }
    if (my === seq) renderFriends();
  }
  function renderFriends() {
    const { me, friends } = Social.state();
    const head = `<div class="fr-top"><div class="fr-key"><small>Mã kết bạn của bạn</small><b>${esc(me.my_key)}</b><button class="back" id="cpy">Sao chép</button></div>
      <form class="fr-add" id="fradd"><input id="frk" placeholder="Nhập mã của bạn bè, vd 3F9A-27C1" maxlength="12" autocomplete="off" aria-label="Mã bạn bè"><button>Kết bạn 💞</button></form></div>
      <div class="fr-chips">${friends.length ? friends.map(f => `<span class="fr-chip">${Social.av(f.fname)}${esc(f.fname)}<button data-u="${f.fid}" aria-label="Hủy kết bạn">✕</button></span>`).join('') : '<span class="muted">Chưa có bạn. Gửi mã của bạn cho người thân để họ nhập nhé.</span>'}</div>`;
    renderGrid(fitems, head, '<div class="lk-hero"><h3>Chưa có ảnh từ bạn bè 💌</h3><p class="muted">Khi bạn bè đăng khoảnh khắc, ảnh sẽ hiện ở đây.</p></div>', async () => { await loadFriends(true); renderFriends(); });
    $('#cpy').onclick = e => navigator.clipboard.writeText(me.my_key).then(() => { e.target.textContent = 'Đã chép ✓'; }, () => { e.target.textContent = me.my_key; });
    $('#fradd').onsubmit = async ev => {
      ev.preventDefault(); const k = $('#frk').value.trim(); if (!k) return;
      try { const n = await Social.addFriend(k); await loadFriends(false); renderFriends(); alert(`Đã kết bạn với ${n} 🎉`); } catch (e) { fail(e); }
    };
    $('.fr-chips').onclick = async e => {
      const b = e.target.closest('button'); if (!b || !confirm('Hủy kết bạn? Hai bên sẽ không còn thấy ảnh của nhau.')) return;
      try { await Social.unfriend(b.dataset.u); await loadFriends(false); renderFriends(); } catch (err) { fail(err); }
    };
  }

  /* ---------- Tab Tin: bảng tin kiểu Facebook ---------- */
  const EMOJIS = '😀 😃 😄 😁 😆 😅 😂 🤣 😊 😇 🙂 😉 😍 🥰 😘 😋 😎 🤩 🥳 😏 😴 🤔 🤗 🙄 😢 😭 😤 😡 🥺 😱 🤯 😷 🤒 👍 👎 👏 🙌 🙏 💪 👀 🔥 ✨ ⭐ 🌟 💖 ❤️ 🧡 💛 💚 💙 💜 🖤 💔 🎉 🎂 🎁 ☕ 🍜 🍕 🍰 🌸 🌈 ☀️ 🌙 🏠 📚 🎮 ⚽ 🎵 🐶 🐱 👶 🍼';
  const tgt = r => r.m ? { key: 'moment_id', id: r.m.id } : { key: 'post_id', id: r.id };
  async function loadFeed(more) {
    let qy = sb.from('locket_posts').select('*, m:locket_moments(id,path,thumb,caption,style)').order('created_at', { ascending: false }).limit(20);
    if (more && feed.length) qy = qy.lt('created_at', feed[feed.length - 1].created_at);
    const rows = await q(qy), withImg = rows.filter(r => r.m);
    if (withImg.length) {
      const urls = await q(sb.storage.from(BUCKET).createSignedUrls(withImg.map(r => r.m.path), 3600));
      withImg.forEach((r, i) => { r.img = urls[i].signedUrl; });
    }
    const mids = withImg.map(r => r.m.id), pids = rows.filter(r => !r.m).map(r => r.id);
    const get = (tb, col, ids, cols) => ids.length ? q(sb.from(tb).select(cols).in(col, ids)) : Promise.resolve([]);
    const [c1, c2, x1, x2] = await Promise.all([get('locket_comments', 'moment_id', mids, 'id,moment_id'), get('locket_comments', 'post_id', pids, 'id,post_id'),
      get('locket_reacts', 'moment_id', mids, 'moment_id,comment_id,emoji,user_id'), get('locket_reacts', 'post_id', pids, 'post_id,comment_id,emoji,user_id')]);
    rows.forEach(r => { const t = tgt(r); r.nc = c1.concat(c2).filter(c => c[t.key] === t.id).length; r.rx = x1.concat(x2).filter(x => x[t.key] === t.id && !x.comment_id); });
    feed = more ? feed.concat(rows) : rows; feed.more = rows.length === 20;
  }
  async function newsTab() {
    const my = ++seq; shell('news');
    $('#lk').innerHTML = '<p class="muted">Đang tải…</p>';
    try { await social; await loadFeed(false); } catch (e) { if (my === seq) $('#lk').innerHTML = sqlHint(e); return; }
    if (my === seq) renderNews();
  }
  const sum = r => { const em = [...new Set(r.rx.map(x => x.emoji))].slice(0, 3).join(''); return `<span>${r.rx.length ? `${em} ${r.rx.length}` : ''}</span>${r.nc ? `<button class="fb-nc" data-a="cm">${r.nc} bình luận</button>` : '<span></span>'}`; };
  const REACTS = ['❤️', '😂', '😮', '😢', '👍', '🔥'];
  const liked = r => r.rx.some(x => x.user_id === user.id);
  const likeText = r => { const m = r.rx.find(x => x.user_id === user.id); return `${m ? m.emoji : '🤍'} Thích`; };
  const card = r => `<article class="fb-card" data-id="${r.id}"><header>${Social.av(r.author)}<div><b>${esc(r.author || 'Bạn')}</b><small>${Social.ago(r.created_at)} · 👥</small></div>${r.user_id === user.id ? '<button class="fb-x" data-a="edit" aria-label="Sửa bài">✏️</button><button class="fb-x" data-a="del" aria-label="Xóa bài">🗑️</button>' : ''}</header>
    ${r.body.trim() ? `<p class="fb-body">${esc(r.body)}</p>` : ''}${r.img ? `<img class="fb-img" loading="lazy" decoding="async" alt="${esc(r.m.caption || 'Ảnh')}" src="${r.img}">${r.m.caption ? `<p class="fb-title">${esc(r.m.caption)}</p>` : ''}` : ''}
    <div class="fb-sum">${sum(r)}</div><div class="fb-act"><div class="fb-lw"><button data-a="like" class="${liked(r) ? 'on' : ''}">${likeText(r)}</button><div class="fb-pick">${REACTS.map(e => `<button data-a="react" data-e="${e}" aria-label="Thả ${e}">${e}</button>`).join('')}</div></div><button data-a="cm">💬 Bình luận</button></div><div class="fb-cm hidden"></div></article>`;
  function renderNews() {
    mode(); closePanel(); viewing = -1;
    const me = myName();
    $('#lk').innerHTML = `<div class="fb"><section class="fb-card fb-comp"><div class="fb-row">${Social.av(me)}<textarea id="pbody" rows="2" maxlength="2000" placeholder="${esc(me)} ơi, bạn đang nghĩ gì?"></textarea></div>
      <div id="pprev" class="fb-prev hidden"><img alt="Ảnh đính kèm"><div><input id="ptitle" maxlength="60" placeholder="Tiêu đề ảnh (hiện ở mục Của tôi)"><small>Ảnh có tiêu đề sẽ được lưu vào mục “Của tôi”.</small></div><button id="prm" aria-label="Bỏ ảnh">✕</button></div>
      <div class="fb-emo hidden" id="pemos">${EMOJIS.split(' ').map(e => `<button type="button">${e}</button>`).join('')}</div>
      <div class="fb-bar"><div class="fb-tools"><label class="fb-btn">🖼️ Ảnh<input type="file" id="pfile" accept="image/*" hidden></label><button type="button" class="fb-btn" id="pemo">😊 Icon</button></div><button id="ppost" class="fb-post" disabled>Đăng</button></div></section>
      <div id="feed">${feed.length ? feed.map(card).join('') : '<div class="fb-card lk-hero"><h3>Chưa có bài viết 📰</h3><p class="muted">Hãy đăng bài đầu tiên, hoặc kết bạn ở tab Bạn bè để thấy bài của họ.</p></div>'}</div>
      ${feed.more ? '<button class="back" id="fmore" style="margin:14px auto;display:block">Xem thêm</button>' : ''}</div>`;
    photo = null;
    const body = $('#pbody'), post = $('#ppost'), sync = () => { post.disabled = !(body.value.trim() || photo); };
    body.oninput = sync;
    $('#pemo').onclick = () => $('#pemos').classList.toggle('hidden');
    $('#pemos').onclick = e => {                                   // chèn icon tại vị trí con trỏ
      const b = e.target.closest('button'); if (!b) return;
      const s = body.selectionStart == null ? body.value.length : body.selectionStart, en = body.selectionEnd == null ? s : body.selectionEnd;
      body.value = body.value.slice(0, s) + b.textContent + body.value.slice(en);
      body.selectionStart = body.selectionEnd = s + b.textContent.length; body.focus(); sync();
    };
    $('#pfile').onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      try {
        const b = await createImageBitmap(f, { imageOrientation: 'from-image' }), c = crop(b, b.width, b.height, 1440, false);
        photo = { full: await toBlob(c, .92), thumb: await toBlob(crop(c, c.width, c.height, 640, false), .85) }; photo.url = URL.createObjectURL(photo.full);
        $('#pprev img').src = photo.url; $('#pprev').classList.remove('hidden'); sync();
      } catch (err) { fail(new Error('không đọc được ảnh này')); }
    };
    $('#prm').onclick = () => { if (photo) URL.revokeObjectURL(photo.url); photo = null; $('#pprev').classList.add('hidden'); $('#pfile').value = ''; sync(); };
    post.onclick = async () => {
      const text = body.value.trim(); post.disabled = true;
      try {
        let moment_id = null;
        if (photo) { post.textContent = '0%'; moment_id = await storeMoment(photo.full, photo.thumb, $('#ptitle').value.trim(), 0, false, p => { post.textContent = Math.round(p) + '%'; }); }
        await q(sb.from('locket_posts').insert({ body: text, moment_id, author: myName() }));
        await loadFeed(false); renderNews();
      } catch (e) { post.textContent = 'Đăng'; post.disabled = false; fail(e); }
    };
    const more = $('#fmore'); if (more) more.onclick = async () => { try { await loadFeed(true); renderNews(); } catch (e) { fail(e); } };
    let lp = null, fired = false;                                  // nhấn giữ nút Thích trên điện thoại để mở bảng icon
    const feedEl = $('#feed');
    feedEl.addEventListener('pointerdown', e => {
      const b = e.target.closest('[data-a=like]'); if (!b || e.pointerType === 'mouse') return;
      fired = false; lp = setTimeout(() => { fired = true; b.parentElement.classList.add('show'); navigator.vibrate && navigator.vibrate(15); }, 420);
    });
    ['pointerup', 'pointercancel', 'pointermove'].forEach(n => feedEl.addEventListener(n, () => clearTimeout(lp)));
    $('#feed').onclick = async e => {
      if (!e.target.closest('.fb-pick') && !(fired && e.target.closest('[data-a=like]'))) feedEl.querySelectorAll('.fb-lw.show').forEach(x => x.classList.remove('show'));
      const b = e.target.closest('button[data-a]'), cardEl = e.target.closest('.fb-card'); if (!b || !cardEl) return;
      const r = feed.find(x => x.id === cardEl.dataset.id); if (!r) return;
      const upd = () => { cardEl.querySelector('.fb-sum').innerHTML = sum(r); const l = cardEl.querySelector('[data-a=like]'); l.className = liked(r) ? 'on' : ''; l.textContent = likeText(r); };
      const t = tgt(r);
      try {
        if (b.dataset.a === 'like' || b.dataset.a === 'react') {
          cardEl.querySelector('.fb-lw').classList.remove('show');
          if (b.dataset.a === 'like' && fired) { fired = false; return; }       // vừa nhấn giữ để mở bảng icon
          const mine = r.rx.find(x => x.user_id === user.id), em = b.dataset.a === 'react' ? b.dataset.e : (mine ? mine.emoji : '❤️');
          if (mine) { r.rx = r.rx.filter(x => x !== mine); upd(); await q(sb.from('locket_reacts').delete().eq(t.key, t.id).is('comment_id', null).eq('user_id', user.id)); }
          if (!(mine && mine.emoji === em)) { r.rx.push({ emoji: em, user_id: user.id }); upd(); await q(sb.from('locket_reacts').insert({ [t.key]: t.id, emoji: em, author: myName() })); }
        } else if (b.dataset.a === 'cm') {
          const host = cardEl.querySelector('.fb-cm');
          if (r.pan) { r.pan.destroy(); r.pan = null; host.classList.add('hidden'); host.innerHTML = ''; }
          else { host.classList.remove('hidden'); r.pan = Social.panel(host, { id: t.id, created_at: r.created_at, caption: '', user_id: r.user_id }, r.author, myName(), null, { key: t.key, inline: true }); }
        } else if (b.dataset.a === 'edit') {
          if (cardEl.querySelector('.fb-edit')) return;
          cardEl.querySelectorAll('.fb-body,.fb-title').forEach(n => { n.style.display = 'none'; });
          cardEl.querySelector('header').insertAdjacentHTML('afterend', `<div class="fb-edit"><textarea rows="3" maxlength="2000" aria-label="Nội dung bài">${esc(r.body)}</textarea>${r.m ? `<input maxlength="60" value="${esc(r.m.caption || '')}" placeholder="Tiêu đề ảnh" aria-label="Tiêu đề ảnh">` : ''}<div><button data-a="ecancel">Hủy</button><button data-a="esave" class="fb-post">Lưu</button></div></div>`);
          cardEl.querySelector('.fb-edit textarea').focus();
        } else if (b.dataset.a === 'ecancel') {
          cardEl.querySelector('.fb-edit').remove(); cardEl.querySelectorAll('.fb-body,.fb-title').forEach(n => { n.style.display = ''; });
        } else if (b.dataset.a === 'esave') {
          const box = cardEl.querySelector('.fb-edit'), text = box.querySelector('textarea').value.trim(), title = box.querySelector('input') ? box.querySelector('input').value.trim() : null;
          if (!text && !r.m) return alert('Bài viết không được để trống.');
          await q(sb.from('locket_posts').update({ body: text }).eq('id', r.id)); r.body = text;
          if (r.m && title !== r.m.caption) { await q(sb.from(TABLE).update({ caption: title }).eq('id', r.m.id)); r.m.caption = title; items = []; }
          if (r.pan) { r.pan.destroy(); r.pan = null; }
          cardEl.outerHTML = card(r);
        } else if (b.dataset.a === 'del' && confirm('Xóa bài viết này?' + (r.m ? ' Ảnh vẫn còn trong mục Của tôi.' : ''))) {
          if (r.pan) r.pan.destroy();
          await q(sb.from('locket_posts').delete().eq('id', r.id)); feed = feed.filter(x => x !== r); cardEl.remove();
        }
      } catch (err) { fail(err); }
    };
  }

  async function fullUrl(m) {
    if (!m.furl) m.furl = (await q(sb.storage.from(BUCKET).createSignedUrl(m.path, 3600))).signedUrl;
    return m.furl;
  }
  function preload(j) {                                     // tải sẵn ảnh bên cạnh để vuốt không bị chớp
    const m = list[j]; if (!m || m.warm) return; m.warm = true;
    fullUrl(m).then(u => { const im = new Image(); im.src = u; return im.decode(); }).catch(() => { m.warm = false; });
  }
  const back = () => (el.querySelector('.lk-top a.on[href="#moments/friends"]') ? renderFriends() : grid());
  async function open(i) {
    i = Math.max(0, Math.min(list.length - 1, i));
    const first = viewing < 0 || !$('.lk-stage'); viewing = i;
    const m = list[i], mine = m.user_id === user.id, owner = ownerOf(m);
    closePanel();
    if (first) {
      $('#lk').onclick = null; mode('view');
      $('#lk').innerHTML = `<div class="lk-stage"><div class="lk-bg"></div>
        <div class="lk-main"><div class="lk-frame"><img alt=""><span class="lk-who"></span></div><p class="lk-date"></p>
        <div class="lk-bar"><button class="lk-side" id="bk" aria-label="Về lưới">✕</button><button class="lk-side" id="pv" aria-label="Ảnh trước">‹</button><button class="lk-side" id="nx" aria-label="Ảnh sau">›</button><button class="lk-side cmb" id="cmb" aria-label="Bình luận">💬</button><button class="lk-side" id="rm" aria-label="Xóa">🗑️</button></div></div>
        <aside class="lk-cm" id="cm"></aside></div>`;
      $('#bk').onclick = back; $('#pv').onclick = () => open(viewing - 1); $('#nx').onclick = () => open(viewing + 1);
      $('#cmb').onclick = () => $('#cm').classList.toggle('open');
      $('#rm').onclick = async () => {
        const c = list[viewing]; if (!confirm('Xóa khoảnh khắc này?')) return;
        try { await q(sb.from(TABLE).delete().eq('id', c.id)); await sb.storage.from(BUCKET).remove([c.path, c.thumb]); items = items.filter(x => x !== c); fitems = fitems.filter(x => x !== c); list = list.filter(x => x !== c); back(); } catch (e) { fail(e); }
      };
    }
    $('.lk-bg').style.backgroundImage = `url('${m.turl}')`;
    const frame = $('.lk-frame'), img = frame.querySelector('img');
    frame.querySelector('.lk-who').innerHTML = Social.av(owner) + esc(owner);
    const old = frame.querySelector('.lk-pill'); if (old) old.remove();
    if (m.caption) frame.insertAdjacentHTML('beforeend', `<p class="lk-pill s${m.style || 0}">${esc(m.caption)}</p>`);
    $('.lk-date').textContent = when(m.created_at) + (m.only_me ? ' · 🔒' : '');
    $('#rm').style.display = mine ? '' : 'none';
    frame.classList.remove('slide'); void frame.offsetWidth; frame.classList.add('slide');
    if (m.furl) { img.classList.remove('ld'); img.src = m.furl; } else { img.classList.add('ld'); img.src = m.turl; }
    try { await social; panel = Social.panel($('#cm'), m, owner, myName(), () => $('#cm').classList.remove('open')); }
    catch (e) { $('#cm').innerHTML = `<p class="muted" style="padding:16px">Chưa dùng được bình luận: ${esc(e.message)}<br>Hãy chạy file supabase/luu-tru-ban-be.sql.</p>`; }
    try {                                                   // chỉ thay ảnh nét khi đã giải mã xong, không bị nhảy
      const u = await fullUrl(m), im = new Image(); im.src = u; await im.decode().catch(() => {});
      if (viewing === i && list[i] === m) { img.src = u; img.classList.remove('ld'); }
    } catch (e) { img.classList.remove('ld'); }
    preload(i + 1); preload(i - 1);
  }
  let sx = null;
  document.addEventListener('keydown', e => {
    if (viewing < 0 || !el || !el.isConnected || /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.key === 'ArrowLeft') open(viewing - 1); if (e.key === 'ArrowRight') open(viewing + 1); if (e.key === 'Escape') back();
  });
  document.addEventListener('touchstart', e => { sx = viewing >= 0 && !e.target.closest('.lk-cm') ? e.touches[0].clientX : null; }, { passive: true });
  document.addEventListener('touchend', e => { if (sx === null || viewing < 0) return; const d = e.changedTouches[0].clientX - sx; sx = null; if (Math.abs(d) > 60) open(viewing + (d < 0 ? 1 : -1)); }, { passive: true });

  window.Moments = {
    unmount() { seq++; stop(); closePanel(); viewing = -1; const a = document.getElementById('app'); if (a) { a.style.removeProperty('--accent'); a.style.removeProperty('--accent2'); } },
    mount(view, client, u, parts) {
      el = view; sb = client; user = u; stop(); closePanel(); viewing = -1; setTheme(themeNow());
      social = Social.init(sb, user, myName()); social.catch(() => { /* báo lỗi ở nơi dùng */ });
      parts[0] === 'camera' ? camera() : parts[0] === 'history' ? history() : parts[0] === 'friends' ? friendsTab() : newsTab();
    }
  };
})();
