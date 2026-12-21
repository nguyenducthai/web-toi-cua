/* Tin tức: báo chí Việt Nam (qua /api/news) và dự báo thời tiết 14 ngày (Open-Meteo). */
(function () {
  const CATS = [['latest', 'Mới nhất'], ['politics', 'Thời sự'], ['world', 'Thế giới'], ['business', 'Kinh doanh'], ['sports', 'Thể thao'], ['tech', 'Công nghệ']];
  const DEFAULT_LOC = { lat: 21.12, lon: 105.96, name: 'Từ Sơn, Bắc Ninh' };
  let el, seq = 0, cat = 'latest', pick = 'all', news = null, loc = null, wxTimer = null;
  const cache = {}, wxCache = {};
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const $ = s => el.querySelector(s);
  const ago = t => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'vừa xong' : m < 60 ? m + ' phút trước' : m < 1440 ? Math.floor(m / 60) + ' giờ trước' : new Date(t).toLocaleDateString('vi-VN', { day: 'numeric', month: 'numeric' }); };

  function shell(tab) {
    el.innerHTML = `<div class="px"><div class="px-top"><a class="${tab === 'news' ? 'on' : ''}" href="#press">📰 Báo chí</a><a class="${tab === 'wx' ? 'on' : ''}" href="#press/weather">🌤️ Thời tiết</a></div><div id="px"></div></div>`;
    el.addEventListener('error', e => { if (e.target.tagName === 'IMG' && e.target.dataset.hide) e.target.remove(); }, true);
  }

  /* ---------- BÁO CHÍ ---------- */
  async function loadNews(c, force) {
    const hit = cache[c];
    if (!force && hit && Date.now() - hit.at < 300000) return hit.data;
    const r = await fetch('/api/news?cat=' + c); if (!r.ok) throw new Error('máy chủ tin tức trả lỗi ' + r.status);
    const data = await r.json(); cache[c] = { at: Date.now(), data }; return data;
  }
  async function newsView() {
    const my = ++seq; shell('news');
    $('#px').innerHTML = `<div class="nw-head"><div class="chips">${CATS.map(([k, t]) => `<button data-c="${k}" class="${k === cat ? 'on' : ''}">${t}</button>`).join('')}</div><button class="nw-ref" id="nref" aria-label="Làm mới">⟳</button></div>
      <div class="chips" id="nsrc"></div><div id="nlist"><div class="nw-skel">${'<i></i>'.repeat(6)}</div></div><p class="px-foot">Tin lấy từ RSS công khai của các báo; bấm vào tin để đọc đầy đủ trên trang gốc.</p>`;
    $('.nw-head .chips').onclick = e => { const b = e.target.closest('button'); if (b) { cat = b.dataset.c; pick = 'all'; newsView(); } };
    $('#nref').onclick = () => { delete cache[cat]; newsView(); };
    try { news = await loadNews(cat); } catch (e) {
      if (my === seq) $('#nlist').innerHTML = `<div class="soon">Chưa tải được tin: ${esc(e.message)}.<br>Tính năng này cần thư mục <b>api</b> trong project và chạy trên Vercel.</div>`; return;
    }
    if (my === seq) renderNews();
  }
  function renderNews() {
    const S = news.sources || {}, items = news.items.filter(i => pick === 'all' || i.src === pick);
    $('#nsrc').innerHTML = `<button data-s="all" class="${pick === 'all' ? 'on' : ''}">Tất cả báo</button>` + Object.entries(S).map(([k, s]) => `<button data-s="${k}" class="${pick === k ? 'on' : ''}"><i style="background:${s.color}"></i>${esc(s.name)}</button>`).join('');
    $('#nsrc').onclick = e => { const b = e.target.closest('button'); if (b) { pick = b.dataset.s; renderNews(); } };
    if (!items.length) { $('#nlist').innerHTML = '<div class="soon">Chưa có tin nào cho mục này.</div>'; return; }
    const badge = k => `<span class="nw-src" style="background:${(S[k] || {}).color || '#555'}">${esc((S[k] || {}).name || k)}</span>`;
    const img = (i, cls) => i.img ? `<img class="${cls}" data-hide="1" loading="lazy" decoding="async" referrerpolicy="no-referrer" alt="" src="${esc(i.img)}">` : '';
    const [h, ...rest] = items;
    $('#nlist').innerHTML = `<a class="nw-hero" href="${esc(h.link)}" target="_blank" rel="noopener">${img(h, 'nw-bg')}<div class="nw-ov">${badge(h.src)}<h3>${esc(h.title)}</h3><p>${esc(h.desc)}</p><small>${ago(h.time)}</small></div></a>
      <div class="nw-grid">${rest.map((i, n) => `<a class="nw-card" style="--n:${Math.min(n, 12)}" href="${esc(i.link)}" target="_blank" rel="noopener"><div class="nw-im">${img(i, '')}${badge(i.src)}</div><h4>${esc(i.title)}</h4><p>${esc(i.desc)}</p><small>${ago(i.time)}</small></a>`).join('')}</div>
      <p class="px-foot">Cập nhật lúc ${new Date(news.updated).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</p>`;
  }

  /* ---------- THỜI TIẾT ---------- */
  const WMO = { 0: ['Trời quang', 'clear'], 1: ['Ít mây', 'part'], 2: ['Có mây', 'part'], 3: ['Nhiều mây', 'cloud'], 45: ['Sương mù', 'fog'], 48: ['Sương mù đóng băng', 'fog'], 51: ['Mưa phùn nhẹ', 'rain'], 53: ['Mưa phùn', 'rain'], 55: ['Mưa phùn dày', 'rain'], 56: ['Mưa phùn lạnh', 'rain'], 57: ['Mưa phùn lạnh', 'rain'], 61: ['Mưa nhỏ', 'rain'], 63: ['Mưa vừa', 'rain'], 65: ['Mưa to', 'rain'], 66: ['Mưa lạnh', 'rain'], 67: ['Mưa lạnh to', 'rain'], 71: ['Tuyết nhẹ', 'snow'], 73: ['Tuyết', 'snow'], 75: ['Tuyết dày', 'snow'], 77: ['Hạt tuyết', 'snow'], 80: ['Mưa rào nhẹ', 'rain'], 81: ['Mưa rào', 'rain'], 82: ['Mưa rào rất to', 'storm'], 85: ['Mưa tuyết', 'snow'], 86: ['Mưa tuyết to', 'snow'], 95: ['Dông', 'storm'], 96: ['Dông kèm mưa đá', 'storm'], 99: ['Dông mưa đá lớn', 'storm'] };
  const ICON = (code, day = true) => ({ 0: day ? '☀️' : '🌙', 1: day ? '🌤️' : '🌙', 2: '⛅', 3: '☁️', 45: '🌫️', 48: '🌫️', 51: '🌦️', 53: '🌦️', 55: '🌧️', 56: '🌧️', 57: '🌧️', 61: '🌦️', 63: '🌧️', 65: '🌧️', 66: '🌧️', 67: '🌧️', 71: '🌨️', 73: '🌨️', 75: '❄️', 77: '🌨️', 80: '🌦️', 81: '🌧️', 82: '⛈️', 85: '🌨️', 86: '❄️', 95: '⛈️', 96: '⛈️', 99: '⛈️' }[code] || '🌡️');
  const DIRS = ['Bắc', 'Đông Bắc', 'Đông', 'Đông Nam', 'Nam', 'Tây Nam', 'Tây', 'Tây Bắc'];
  const aqi = v => v == null ? null : v <= 50 ? ['Tốt', '#22c55e'] : v <= 100 ? ['Trung bình', '#eab308'] : v <= 150 ? ['Kém', '#f97316'] : v <= 200 ? ['Xấu', '#ef4444'] : v <= 300 ? ['Rất xấu', '#a855f7'] : ['Nguy hại', '#7f1d1d'];
  const DOW = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];
  const r0 = n => Math.round(n);
  const hm = s => s.slice(11, 16);

  function getLoc() { try { return JSON.parse(localStorage.getItem('wx-loc')) || DEFAULT_LOC; } catch (e) { return DEFAULT_LOC; } }
  function setLoc(l) { loc = l; try { localStorage.setItem('wx-loc', JSON.stringify(l)); } catch (e) { /* bỏ qua */ } }
  async function loadWx(l) {
    const key = l.lat.toFixed(2) + ',' + l.lon.toFixed(2), hit = wxCache[key];
    if (hit && Date.now() - hit.at < 600000) return hit.data;
    const f = fetch(`https://api.open-meteo.com/v1/forecast?latitude=${l.lat}&longitude=${l.lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,pressure_msl,wind_speed_10m,wind_direction_10m&hourly=temperature_2m,precipitation_probability,weather_code,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,sunrise,sunset,uv_index_max,wind_speed_10m_max&timezone=auto&forecast_days=14&wind_speed_unit=kmh`).then(r => { if (!r.ok) throw new Error('dịch vụ thời tiết trả lỗi ' + r.status); return r.json(); });
    const a = fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${l.lat}&longitude=${l.lon}&current=us_aqi,pm2_5&timezone=auto`).then(r => r.ok ? r.json() : null).catch(() => null);
    const data = { w: await f, a: await a }; wxCache[key] = { at: Date.now(), data }; return data;
  }
  async function wxView() {
    const my = ++seq; shell('wx'); loc = loc || getLoc();
    $('#px').innerHTML = `<div class="wx-bar"><form id="wsf" autocomplete="off"><input id="wsq" placeholder="🔎 Tìm thành phố…" aria-label="Tìm thành phố"><div id="wsr" class="wx-sug hidden"></div></form><button class="back" id="wgps">📍 Vị trí của tôi</button></div><div id="wxb"><div class="nw-skel wx-skel"><i></i><i></i></div></div>`;
    let t = null;
    $('#wsq').oninput = e => {
      clearTimeout(t); const v = e.target.value.trim(), box = $('#wsr');
      if (v.length < 2) return box.classList.add('hidden');
      t = setTimeout(async () => {
        try {
          const r = await (await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(v)}&count=6&language=vi&format=json`)).json();
          box.innerHTML = (r.results || []).map((x, i) => `<button type="button" data-i="${i}">${esc(x.name)}<small>${esc([x.admin1, x.country].filter(Boolean).join(', '))}</small></button>`).join('') || '<p class="muted">Không tìm thấy</p>';
          box.classList.remove('hidden');
          box.onclick = ev => { const b = ev.target.closest('button'); if (!b) return; const x = r.results[+b.dataset.i]; setLoc({ lat: x.latitude, lon: x.longitude, name: [x.name, x.admin1].filter(Boolean).join(', ') }); wxView(); };
        } catch (e) { /* bỏ qua */ }
      }, 300);
    };
    $('#wsf').onsubmit = e => e.preventDefault();
    $('#wgps').onclick = () => {
      if (!navigator.geolocation) return alert('Thiết bị không hỗ trợ định vị.');
      $('#wgps').textContent = 'Đang định vị…';
      navigator.geolocation.getCurrentPosition(async p => {
        const lat = p.coords.latitude, lon = p.coords.longitude; let name = 'Vị trí của bạn';
        try { const g = await (await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=vi`)).json(); name = [g.locality || g.city, g.principalSubdivision].filter(Boolean).join(', ') || name; } catch (e) { /* giữ tên mặc định */ }
        setLoc({ lat, lon, name }); wxView();
      }, () => { $('#wgps').textContent = '📍 Vị trí của tôi'; alert('Chưa lấy được vị trí. Hãy cho phép truy cập vị trí trong trình duyệt, hoặc tìm tên thành phố.'); }, { enableHighAccuracy: true, timeout: 12000 });
    };
    let d; try { d = await loadWx(loc); } catch (e) { if (my === seq) $('#wxb').innerHTML = `<div class="soon">Chưa tải được thời tiết: ${esc(e.message)}</div>`; return; }
    if (my === seq) renderWx(d);
  }
  function tips(w, a) {
    const D = w.daily, c = w.current, out = [], v = a && a.current ? a.current.us_aqi : null;
    if (D.precipitation_probability_max[0] >= 60) out.push('☔ Hôm nay khả năng mưa cao, nhớ mang ô hoặc áo mưa');
    if (D.temperature_2m_max[0] >= 35) out.push('🥵 Nắng nóng, uống đủ nước và hạn chế ra ngoài giữa trưa');
    if (c.temperature_2m <= 15) out.push('🧥 Trời lạnh, nên mặc ấm, nhất là với trẻ nhỏ và người lớn tuổi');
    if (D.uv_index_max[0] >= 8) out.push('🧴 Chỉ số UV rất cao, nên che nắng và bôi kem chống nắng');
    if (v != null && v > 100) out.push('😷 Không khí kém, nên đeo khẩu trang khi ra đường');
    if (D.wind_speed_10m_max[0] >= 40) out.push('🌬️ Gió mạnh, chú ý đồ vật ngoài ban công');
    return out.length ? out : ['😊 Thời tiết thuận lợi, chúc bạn một ngày tốt lành'];
  }
  function renderWx({ w, a }) {
    const c = w.current, D = w.daily, H = w.hourly, [txt, kind0] = WMO[c.weather_code] || ['—', 'cloud'];
    const day = c.is_day === 1, kind = kind0 === 'clear' ? (day ? 'clear' : 'night') : kind0 === 'part' ? (day ? 'part' : 'night') : kind0;
    const av = a && a.current && a.current.us_aqi != null ? aqi(a.current.us_aqi) : null;
    const t = new Date(c.time), now = `${DOW[t.getDay()]}, ${t.getDate()}/${t.getMonth() + 1}`;
    const sky = {
      clear: '<i class="sun"></i>', part: '<i class="sun"></i><i class="cl c1"></i><i class="cl c2"></i>', night: '<i class="moon"></i><i class="stars"></i>', cloud: '<i class="cl c1"></i><i class="cl c2"></i><i class="cl c3"></i>',
      fog: '<i class="cl c1"></i><i class="cl c3"></i>', rain: '<i class="cl c1"></i><i class="cl c3"></i>' + Array.from({ length: 36 }, (_, i) => `<b class="drop" style="left:${(i * 2.8 + (i % 3)).toFixed(1)}%;animation-delay:${(i % 9) * -.17}s;animation-duration:${.7 + (i % 5) * .12}s"></b>`).join(''),
      storm: '<i class="cl c1 dark"></i><i class="cl c3 dark"></i><i class="flash"></i>' + Array.from({ length: 30 }, (_, i) => `<b class="drop" style="left:${(i * 3.3).toFixed(1)}%;animation-delay:${(i % 8) * -.15}s;animation-duration:${.55 + (i % 4) * .1}s"></b>`).join(''),
      snow: '<i class="cl c1"></i>' + Array.from({ length: 28 }, (_, i) => `<b class="flake" style="left:${(i * 3.6).toFixed(1)}%;animation-delay:${(i % 7) * -.7}s;animation-duration:${4 + (i % 5)}s">❄</b>`).join('')
    }[kind];
    const stats = [['💧', 'Độ ẩm', c.relative_humidity_2m + '%'], ['🌬️', 'Gió', `${r0(c.wind_speed_10m)} km/h ${DIRS[Math.round(c.wind_direction_10m / 45) % 8]}`], ['🧭', 'Áp suất', r0(c.pressure_msl) + ' hPa'], ['☔', 'Khả năng mưa', D.precipitation_probability_max[0] + '%'],
      ['☀️', 'Chỉ số UV', r0(D.uv_index_max[0])], ['🌅', 'Bình minh', hm(D.sunrise[0])], ['🌇', 'Hoàng hôn', hm(D.sunset[0])], ['😷', 'Chất lượng không khí', av ? `<span style="color:${av[1]}">● ${av[0]}</span> (${a.current.us_aqi})` : '—']];
    const i0 = Math.max(0, H.time.findIndex(x => x >= c.time.slice(0, 13) + ':00')), hrs = H.time.slice(i0, i0 + 24).map((x, k) => [x, H.temperature_2m[i0 + k], H.precipitation_probability[i0 + k], H.weather_code[i0 + k], H.is_day[i0 + k]]);
    const gmin = Math.min(...D.temperature_2m_min), gmax = Math.max(...D.temperature_2m_max), span = Math.max(1, gmax - gmin);
    const rows = D.time.map((d, i) => {
      const [y, m, dd] = d.split('-').map(Number), dt = new Date(y, m - 1, dd), lo = D.temperature_2m_min[i], hi = D.temperature_2m_max[i];
      const left = (lo - gmin) / span * 100, wd = Math.max(8, (hi - lo) / span * 100), rel = i <= 2 ? ['●●●', 'Độ tin cậy rất cao'] : i <= 6 ? ['●●○', 'Độ tin cậy khá cao'] : ['●○○', 'Chỉ mang tính xu hướng'];
      return `<div class="wx-day"><div class="wx-dn"><b>${i === 0 ? 'Hôm nay' : i === 1 ? 'Ngày mai' : DOW[dt.getDay()]}</b><small>${dd}/${m}</small></div>
        <span class="wx-ic" title="${(WMO[D.weather_code[i]] || [''])[0]}">${ICON(D.weather_code[i])}</span>
        <span class="wx-rain">${D.precipitation_probability_max[i] != null ? `💧 ${D.precipitation_probability_max[i]}%` : ''}<small>${D.precipitation_sum[i] ? D.precipitation_sum[i].toFixed(1) + ' mm' : ''}</small></span>
        <span class="wx-lo">${r0(lo)}°</span><span class="wx-rg"><i style="left:${left}%;width:${wd}%;background-size:${10000 / wd}% 100%;background-position:${wd >= 100 ? 0 : left / (100 - wd) * 100}% 0"></i></span><span class="wx-hi">${r0(hi)}°</span>
        <span class="wx-rel" title="${rel[1]}">${rel[0]}</span></div>`;
    }).join('');
    $('#wxb').innerHTML = `<section class="wx-hero sky-${kind}"><div class="wx-sky" aria-hidden="true">${sky}</div>
      <div class="wx-main"><p class="wx-loc">📍 ${esc(loc.name)}</p><small>${now} · ${new Date(c.time).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</small>
        <div class="wx-big"><span class="wx-emoji">${ICON(c.weather_code, day)}</span><b>${r0(c.temperature_2m)}°</b></div><p class="wx-txt">${txt}</p>
        <p class="wx-sub">Cảm giác như ${r0(c.apparent_temperature)}° · Cao ${r0(D.temperature_2m_max[0])}° / Thấp ${r0(D.temperature_2m_min[0])}°</p></div>
      <div class="wx-stats">${stats.map(([i, l, v]) => `<div><span>${i}</span><small>${l}</small><b>${v}</b></div>`).join('')}</div></section>
      <div class="wx-tips">${tips(w, a).map(x => `<span>${x}</span>`).join('')}</div>
      <h3 class="px-h">Theo giờ · 24 giờ tới</h3><div class="wx-hours">${hrs.map(([x, tmp, p, code, d], k) => `<div class="${k === 0 ? 'now' : ''}"><small>${k === 0 ? 'Bây giờ' : hm(x)}</small><span>${ICON(code, d === 1)}</span><b>${r0(tmp)}°</b><em>${p ? '💧' + p + '%' : ''}</em></div>`).join('')}</div>
      <h3 class="px-h">14 ngày tới</h3><div class="wx-days">${rows}</div>
      <p class="px-foot">Số liệu thời tiết: <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo.com</a> (tổng hợp các mô hình dự báo của cơ quan khí tượng quốc gia), chất lượng không khí: CAMS. 3 ngày đầu rất đáng tin; từ ngày thứ 8 trở đi chỉ nên xem là xu hướng.</p>`;
    clearInterval(wxTimer); wxTimer = setInterval(() => { if (!document.hidden && el && el.isConnected && $('#wxb')) { delete wxCache[loc.lat.toFixed(2) + ',' + loc.lon.toFixed(2)]; loadWx(loc).then(renderWx).catch(() => { /* giữ bản cũ */ }); } }, 900000);
  }

  window.Press = {
    mount(view, parts) { el = view; clearInterval(wxTimer); parts[0] === 'weather' ? wxView() : newsView(); }
  };
})();
