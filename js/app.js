/* ===== Cấu hình các tab & game: thêm mục mới vào 2 mảng này là xong (icon lấy từ js/icons.js) ===== */
const TABS = [
  { id: 'overview', icon: 'overview', name: 'Tổng quan' },
  { id: 'study', icon: 'study', name: 'Học tập', desc: 'Ghi chú, lịch học, bài tập', soon: true },
  { id: 'read',  icon: 'read', name: 'Đọc sách', desc: 'Thư viện PDF và giờ đọc mỗi ngày' },
  { id: 'press', icon: 'press', name: 'Tin tức', desc: 'Báo chí và thời tiết' },
  { id: 'moments', icon: 'moments', name: 'Lưu Trữ', desc: 'Khoảnh khắc kiểu Locket' },
  { id: 'mystic', icon: 'mystic', name: 'Li Kỳ', desc: 'Tử vi và Tarot' },
  { id: 'kids', icon: 'kids', name: 'For Kids', desc: 'Trò chơi cho bé' },
  { id: 'fun',   icon: 'fun', name: 'Giải trí', desc: 'Các trò chơi nhỏ' },
  { id: 'work',  icon: 'work', name: 'Công việc', desc: 'Meta Ads Coach: test, scale, creative' }
];
const GAMES = [
  { id: 'noitu', icon: 'noitu', name: 'Nối Từ', desc: 'Nối từ tiếng Việt: chơi với Bot hoặc tạo phòng' },
  { id: 'chess', icon: 'chess', name: 'Cờ Vua', desc: 'Đấu trí với máy hoặc bạn bè' },
  { id: 'caro',  icon: 'caro', name: 'Cờ Caro', desc: 'Xếp 5 quân liên tiếp để thắng' },
  { id: 'tienlen', icon: 'tienlen', name: 'Tiến Lên Miền Nam', desc: 'Chặt heo, đôi thông. Chơi với Bot hoặc tạo phòng' },
  { id: 'phom', icon: 'phom', name: 'Phỏm (Tá Lả)', desc: 'Bốc, ăn, hạ phỏm. Chơi với Bot hoặc tạo phòng' },
  { id: 'baicao', icon: 'baicao', name: 'Bài Cào', desc: 'Lật 3 lá, so điểm, ba tây là nhất' },
  { id: 'g2048', icon: 'g2048', name: 'Gộp Số', desc: 'Vuốt để gộp các ô số cùng giá trị, chạm tới 2048', native: true },
  { id: 'snake', icon: 'snake', name: 'Rắn Săn Mồi', desc: 'Ăn mồi để dài ra, đừng đâm vào tường', native: true },
  { id: 'blocks', icon: 'blocks', name: 'Xếp Hình', desc: 'Xoay và xếp các khối để xóa hàng', native: true },
  { id: 'mines', icon: 'mines', name: 'Dò Mìn', desc: 'Suy luận để mở hết ô an toàn', native: true },
  { id: 'dossier', icon: 'dossier', name: 'Dossier', desc: 'Phá án trinh thám tiếng Việt: Biệt thự sương mù và các hồ sơ khác',
    ext: { emoji: '🕵️', name: 'Dossier · Phá án trinh thám', url: 'https://dossiervn.com/', author: 'DOSSIER (dossiervn.com)', authorUrl: 'https://dossiervn.com/' } }
];

const $ = s => document.querySelector(s);
const CFG = window.APP_CONFIG || {};
const configured = CFG.url && !CFG.url.includes('TEN-DU-AN') && CFG.key && !CFG.key.includes('DAN_');
const sb = configured ? supabase.createClient(new URL(CFG.url.trim()).origin, CFG.key.trim()) : null;
let user = null, openGame = null, mode = 'login';

/* ---------- Đăng nhập / Đăng ký ---------- */
function setMode(m) {
  mode = m;
  const login = m === 'login';
  $('#tabLogin').classList.toggle('on', login);
  $('#tabSignup').classList.toggle('on', !login);
  $('#nameWrap').classList.toggle('hidden', login);
  $('#authTitle').textContent = login ? 'Chào mừng trở lại' : 'Tạo tài khoản mới';
  $('#authSub').textContent = login ? 'Đăng nhập để tiếp tục.' : 'Chỉ mất vài giây để bắt đầu.';
  $('#submit').textContent = login ? 'Đăng nhập' : 'Đăng ký';
  $('#pass').autocomplete = login ? 'current-password' : 'new-password';
  say('');
}
function say(text, ok) {
  const m = $('#msg');
  m.textContent = text;
  m.className = 'msg ' + (text ? (ok ? 'ok' : 'err') : '');
}
function viError(e) {
  const t = (e.message || '').toLowerCase();
  if (t.includes('invalid login')) return 'Email hoặc mật khẩu không đúng.';
  if (t.includes('already registered')) return 'Email này đã có tài khoản. Hãy đăng nhập.';
  if (t.includes('not confirmed')) return 'Bạn cần bấm link xác nhận trong email trước.';
  if (t.includes('rate limit') || t.includes('too many')) return 'Thử quá nhiều lần, vui lòng đợi một lúc rồi thử lại.';
  if (t.includes('password')) return 'Mật khẩu cần ít nhất 6 ký tự.';
  if (t.includes('valid email') || t.includes('invalid email')) return 'Email không hợp lệ.';
  if (t.includes('fetch') || t.includes('network')) return 'Lỗi mạng hoặc sai cấu hình Supabase.';
  return 'Có lỗi xảy ra: ' + e.message;
}
async function submit(ev) {
  ev.preventDefault();
  if (!sb) return say('Chưa cấu hình Supabase: hãy sửa file js/config.js.');
  const email = $('#email').value.trim(), password = $('#pass').value, name = $('#name').value.trim();
  if (!email || !password) return say('Vui lòng nhập email và mật khẩu.');
  if (mode === 'signup' && password.length < 6) return say('Mật khẩu cần ít nhất 6 ký tự.');
  const btn = $('#submit'); btn.disabled = true; say('');
  const bar = Progress.show(mode === 'login' ? 'Đang đăng nhập' : 'Đang đăng ký', 250);
  try {
    if (mode === 'login') {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw error;
    } else {
      const { data, error } = await sb.auth.signUp({
        email, password, options: { data: { full_name: name || email.split('@')[0] } }
      });
      if (error) throw error;
      if (!data.session) { say('Đã tạo tài khoản! Hãy mở email để xác nhận, rồi quay lại đăng nhập.', true); setMode('login'); say('Đã tạo tài khoản! Hãy mở email để xác nhận, rồi quay lại đăng nhập.', true); }
    }
  } catch (e) { say(viError(e)); }
  bar.done();
  btn.disabled = false;
}

/* ---------- Giao diện chính ---------- */
let pendingRoom = null;
const displayName = u => (u.user_metadata && u.user_metadata.full_name) || u.email.split('@')[0];
function esc(s) { const d = document.createElement('div'); d.textContent = s; return d.innerHTML; }

function setNavH() {                          // chiều cao thanh menu dưới trên điện thoại
  const s = document.querySelector('.side');
  document.documentElement.style.setProperty('--navh', s && getComputedStyle(s).position === 'fixed' ? s.offsetHeight + 'px' : '0px');
}
addEventListener('resize', setNavH);
function renderNav(cur) {
  requestAnimationFrame(setNavH); setTimeout(setNavH, 400);
  $('#app').dataset.tab = cur;                 // mỗi tab một nền riêng (css/style.css)
  const inFun = cur === 'fun' || GAMES.some(g => g.id === cur);
  $('#nav').innerHTML = TABS.map(t => {
    let h = `<a href="#${t.id}" class="${t.id === cur ? 'on' : ''}"><span class="ni">${ICON[t.icon]}</span>${t.name}</a>`;
    if (t.id === 'fun' && inFun) h += GAMES.map(g =>
      `<a href="#${g.id}" class="sub ${g.id === cur ? 'on' : ''}"><span class="ni">${ICON[g.icon]}</span>${g.name}</a>`).join('');
    return h;
  }).join('');
}
function tile(t) {
  return `<a class="tile" href="#${t.id}"><div class="ic">${ICON[t.icon]}</div><b>${t.name}</b><small>${t.desc}</small>${t.soon ? '<br><span class="tag">Sắp có</span>' : ''}</a>`;
}
function route() {
  if (!user) return;
  const [id, ...parts] = (location.hash.slice(1) || 'overview').split('/');
  const v = $('#view'), g = GAMES.find(x => x.id === id);
  v.className = g ? 'view gamemode' : 'view';
  if (id !== 'moments') Moments.unmount();
  if (!g || g.ext || g.native) GameKit.unmount();
  if (!g || !g.native) Arcade.unmount();
  if (g) {                                   // màn hình game
    Reading.unmount();
    renderNav(g.id);
    if (g.native) { Arcade.mount(v, g.id); return; }
    if (g.ext) { Kids.embed(v, g.ext, ['#fun', '‹ Giải trí']); return; }
    GameKit.mount(v, sb, user, displayName(user), g.id, pendingRoom);
    pendingRoom = null;
    return;
  }
  const t = TABS.find(x => x.id === id) || TABS[0];
  renderNav(t.id);
  if (t.id === 'read') {
    if (parts[0] === 'book') v.className = 'view gamemode';   // rộng tối đa nhưng vẫn giữ thanh tab
    return Reading.mount(v, sb, user, parts);
  }
  Reading.unmount();
  if (t.id === 'moments') { v.className = 'view gamemode'; return Moments.mount(v, sb, user, parts); }
  if (t.id !== 'work') Work.unmount();
  if (t.id === 'work') return Work.mount(v, sb, user);
  if (t.id === 'press') return Press.mount(v, parts);
  if (t.id === 'kids') return Kids.mount(v, parts);
  if (t.id === 'mystic') return Mystic.mount(v, parts);
  if (t.id === 'overview') {
    v.innerHTML = `<h2>Xin chào, ${esc(displayName(user))} 👋</h2><p class="muted">Chọn một khu vực để bắt đầu.</p>
      <div class="grid">${TABS.filter(x => x.id !== 'overview').map(tile).join('')}</div>`;
  } else if (t.id === 'fun') {
    v.innerHTML = `<h2>${ICON.fun} Giải trí</h2><p class="muted">Chọn một game để chơi.</p><div class="grid">${GAMES.map(tile).join('')}</div>`;
  } else {
    v.innerHTML = `<h2>${ICON[t.icon]} ${t.name}</h2><p class="muted">${t.desc}</p><div class="soon">Khu vực này đang được xây dựng 🚧</div>`;
  }
}
function showApp(u) {
  const same = user && u && user.id === u.id;   // làm mới token không được kick người chơi khỏi phòng
  user = u;
  $('#auth').classList.toggle('hidden', !!u);
  $('#app').classList.toggle('hidden', !u);
  if (u) {
    $('#meName').textContent = displayName(u);
    $('#meMail').textContent = u.email;
    $('#avatar').textContent = displayName(u).charAt(0).toUpperCase();
    if (!same) route();
  } else { GameKit.unmount(); Reading.unmount(); }
}

/* ---------- Khởi động ---------- */
$('#tabLogin').onclick = () => setMode('login');
$('#tabSignup').onclick = () => setMode('signup');
$('#authForm').addEventListener('submit', submit);
$('#eye').onclick = () => { const p = $('#pass'); p.type = p.type === 'password' ? 'text' : 'password'; };
$('#logout').innerHTML = ICON.logout;
$('#logout').onclick = async () => { Moments.unmount(); await Reading.unmount(); if (sb) sb.auth.signOut(); };
window.addEventListener('hashchange', route);
const roomParam = new URLSearchParams(location.search).get('room');
if (roomParam) { pendingRoom = roomParam.toUpperCase(); const gm = new URLSearchParams(location.search).get('game');
  history.replaceState(null, '', location.pathname + '#' + (GAMES.some(x => x.id === gm) ? gm : 'noitu')); }

if (sb) {
  sb.auth.onAuthStateChange((_e, session) => showApp(session ? session.user : null));
  sb.auth.getSession().then(({ data }) => showApp(data.session ? data.session.user : null));
} else {
  showApp(null);
  say('Chưa cấu hình Supabase: hãy sửa file js/config.js.');
}
