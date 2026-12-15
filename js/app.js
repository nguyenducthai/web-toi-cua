/* ===== Cấu hình các tab & game: thêm mục mới vào 2 mảng này là xong ===== */
const TABS = [
  { id: 'overview', icon: '🏠', name: 'Tổng quan' },
  { id: 'study', icon: '📚', name: 'Học tập', desc: 'Ghi chú, lịch học, bài tập', soon: true },
  { id: 'fun',   icon: '🎮', name: 'Giải trí', desc: 'Các trò chơi nhỏ' },
  { id: 'work',  icon: '💼', name: 'Công việc', desc: 'Việc cần làm, dự án', soon: true }
];
const GAMES = [
  { id: 'noi-tu', icon: '🔗', name: 'Nối Từ', desc: 'Nối từ tiếng Việt với Bot', url: 'games/noi-tu/index.html' }
];

const $ = s => document.querySelector(s);
const CFG = window.APP_CONFIG || {};
const configured = CFG.url && !CFG.url.includes('TEN-DU-AN') && CFG.key && !CFG.key.includes('DAN_');
const sb = configured ? supabase.createClient(CFG.url, CFG.key) : null;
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
  btn.disabled = false;
}

/* ---------- Giao diện chính ---------- */
const displayName = u => (u.user_metadata && u.user_metadata.full_name) || u.email.split('@')[0];
function esc(s) { const d = document.createElement('div'); d.textContent = s; return d.innerHTML; }

function renderNav(cur) {
  $('#nav').innerHTML = TABS.map(t =>
    `<a href="#${t.id}" class="${t.id === cur ? 'on' : ''}"><span>${t.icon}</span>${t.name}</a>`).join('');
}
function tile(t) {
  return `<a class="tile" href="#${t.id}"><div class="ic">${t.icon}</div><b>${t.name}</b><small>${t.desc}</small>${t.soon ? '<br><span class="tag">Sắp có</span>' : ''}</a>`;
}
function route() {
  if (!user) return;
  const id = location.hash.slice(1) || 'overview';
  const t = TABS.find(x => x.id === id) || TABS[0];
  if (t.id !== 'fun') openGame = null;
  renderNav(t.id);
  const v = $('#view');
  if (t.id === 'overview') {
    v.innerHTML = `<h2>Xin chào, ${esc(displayName(user))} 👋</h2><p class="muted">Chọn một khu vực để bắt đầu.</p>
      <div class="grid">${TABS.filter(x => x.id !== 'overview').map(tile).join('')}</div>`;
  } else if (t.id === 'fun') {
    if (openGame) {
      const g = GAMES.find(x => x.id === openGame);
      v.innerHTML = `<button class="back" id="back">← Tất cả game</button><iframe class="frame" src="${g.url}" title="${g.name}"></iframe>`;
      $('#back').onclick = () => { openGame = null; route(); };
    } else {
      v.innerHTML = `<h2>🎮 Giải trí</h2><p class="muted">Chọn một game để chơi.</p>
        <div class="grid">${GAMES.map(g => `<button class="tile" data-g="${g.id}"><div class="ic">${g.icon}</div><b>${g.name}</b><small>${g.desc}</small></button>`).join('')}</div>`;
      v.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { openGame = b.dataset.g; route(); });
    }
  } else {
    v.innerHTML = `<h2>${t.icon} ${t.name}</h2><p class="muted">${t.desc}</p><div class="soon">Khu vực này đang được xây dựng 🚧</div>`;
  }
}
function showApp(u) {
  user = u;
  const logged = !!u;
  $('#auth').classList.toggle('hidden', logged);
  $('#app').classList.toggle('hidden', !logged);
  if (logged) {
    $('#meName').textContent = displayName(u);
    $('#meMail').textContent = u.email;
    $('#avatar').textContent = displayName(u).charAt(0).toUpperCase();
    route();
  }
}

/* ---------- Khởi động ---------- */
$('#tabLogin').onclick = () => setMode('login');
$('#tabSignup').onclick = () => setMode('signup');
$('#authForm').addEventListener('submit', submit);
$('#eye').onclick = () => { const p = $('#pass'); p.type = p.type === 'password' ? 'text' : 'password'; };
$('#logout').onclick = () => sb && sb.auth.signOut();
window.addEventListener('hashchange', route);

if (sb) {
  sb.auth.onAuthStateChange((_e, session) => showApp(session ? session.user : null));
  sb.auth.getSession().then(({ data }) => showApp(data.session ? data.session.user : null));
} else {
  showApp(null);
  say('Chưa cấu hình Supabase: hãy sửa file js/config.js.');
}
