/* For Kids: kho trò chơi cho bé. Thêm trò mới bằng cách thêm một mục vào GAMES. */
(function () {
  const GAMES = [{
    id: 'solar', emoji: '🚀', name: 'Hệ Mặt Trời', en: 'Solar System Explorer', age: '4+',
    desc: 'Bay tên lửa đến Mặt Trời và các hành tinh, nghe kể chuyện, sưu tầm tem trong hộ chiếu vũ trụ, đố vui và chơi nhảy.',
    langs: 'Tiếng Việt · English', bg: 'linear-gradient(135deg,#1e1b4b,#4f46e5 60%,#a855f7)',
    url: 'https://solar-system-explorer-2x7.pages.dev/', author: 'Hana Luong', authorUrl: 'https://www.facebook.com/profile.php?id=61556959593724'
  }, {
    id: 'globe', emoji: '🌍', name: 'Quả địa cầu biết nói', en: 'World Globe', age: 'Cho bé',
    desc: 'Xoay quả địa cầu 3D, chạm vào một đất nước để nghe kể về lá cờ, các con vật, món ăn và những địa danh nổi tiếng.',
    langs: 'Tiếng Việt', bg: 'linear-gradient(135deg,#064e3b,#0891b2 60%,#38bdf8)',
    url: 'https://world-globe-phi.vercel.app/', author: 'Hana Luong', authorUrl: 'https://www.facebook.com/profile.php?id=61556959593724'
  }];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function home(view) {
    view.className = 'view';
    view.innerHTML = `<h2>${ICON.kids} For Kids</h2><p class="muted">Trò chơi vui và an toàn cho bé: không quảng cáo, không cần đăng ký.</p>
      <div class="kids-grid">${GAMES.map(g => `<a class="kid-card" href="#kids/${g.id}" style="--bg:${g.bg}"><span class="kid-emoji">${g.emoji}</span><span class="kid-age">${esc(g.age)}</span>
        <b>${esc(g.name)}</b><small>${esc(g.en)}</small><p>${esc(g.desc)}</p><em>${esc(g.langs)}</em><span class="kid-go">Chơi ngay ▶</span></a>`).join('')}
        <div class="kid-card soon-card"><span class="kid-emoji">🎈</span><b>Sắp có thêm</b><p>Các trò chơi mới cho bé sẽ xuất hiện ở đây.</p></div></div>`;
  }

  function play(view, g, back) {
    back = back || ['#kids', '‹ Các trò chơi'];
    view.className = 'view gamemode';
    view.innerHTML = `<div class="kids-play"><div class="kids-bar"><a class="back" href="${back[0]}">${back[1]}</a><b>${g.emoji} ${esc(g.name)}</b>
      <a class="back" href="${g.url}" target="_blank" rel="noopener" title="Mở toàn màn hình trong tab mới">⤢ Mở rộng</a></div>
      <div class="kids-frame"><p class="muted kids-wait">Đang mở ${esc(g.name)}…<br><small>Nếu màn hình trống, bấm “Mở rộng” để chơi trong tab mới.</small></p>
      <iframe title="${esc(g.name)}" src="${g.url}" allow="autoplay; fullscreen; accelerometer; gyroscope" allowfullscreen referrerpolicy="no-referrer"
        sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms"></iframe></div>
      <p class="kids-credit">Tác giả · Made by <a href="${g.authorUrl}" target="_blank" rel="noopener">${esc(g.author)}</a> · <a href="${g.url}" target="_blank" rel="noopener">${esc(g.url.replace('https://', '').replace(/\/$/, ''))}</a></p></div>`;
  }

  window.Kids = { embed(view, g, back) { play(view, g, back); }, mount(view, parts) { const g = GAMES.find(x => x.id === parts[0]); g ? play(view, g) : home(view); } };
})();
