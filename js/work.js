/* Công việc: Meta Ads Coach (trợ lý chạy quảng cáo Meta, gọi /api/ads). */
(function () {
  const LESSONS = ['Cấu trúc tài khoản và Advantage+ sales campaign', 'Learning phase và ngân sách tối thiểu', 'Pixel, Conversions API và attribution', 'Creative diversification (Andromeda)', 'Đọc số liệu: CPM, CTR, ATC, CPA, ROAS', 'Cách test creative đúng', 'Cách scale an toàn', 'Điểm hòa vốn và kinh tế đơn vị', 'Retargeting và Lookalike còn đáng dùng không', 'Chính sách quảng cáo Meta cần biết'];
  const ASKS = [['🧪', 'Kế hoạch test 14 ngày', 'Hãy lập kế hoạch test 14 ngày cho sản phẩm này: cấu trúc campaign, ngân sách mỗi ngày, số concept, tiêu chí KILL / HOLD / ITERATE / SCALE theo break-even của tôi.'],
    ['🎬', 'Gợi ý creative', 'Gợi ý 5 concept creative thật khác nhau cho sản phẩm này (mỗi concept: insight, hook 3 giây, kịch bản/shot list, chữ trên màn hình, primary text, headline, CTA, giả thuyết).'],
    ['📈', 'Kế hoạch scale', 'Khi nào tôi đủ điều kiện scale và nên scale thế nào cho an toàn với sản phẩm này? Cho tôi các bước, mức tăng ngân sách và tiêu chí hoàn tác.'],
    ['🩺', 'Chẩn đoán số liệu', 'Tôi sẽ dán số liệu từ Ads Manager. Hãy hướng dẫn tôi xuất đúng cột và cách bạn sẽ chẩn đoán từ phễu (CPM, CTR, LPV, ATC, IC, Purchase, CPA, ROAS).'],
    ['🧮', 'Ngân sách test', 'Tính giúp tôi ngân sách test tối thiểu mỗi ngày và tổng ngân sách test để có đủ dữ liệu, dựa trên break-even và target CPA của tôi.'],
    ['🔍', 'Soi trang sản phẩm', 'Dựa trên trang sản phẩm đã đọc, trang này còn thiếu gì để chuyển đổi tốt từ quảng cáo Meta? Cho tôi danh sách sửa theo thứ tự ưu tiên.']];
  let el, sb, user, st = null, busy = false, ctl = null;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const $ = s => el.querySelector(s);
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* bỏ qua */ } };
  const num = v => { const n = parseFloat(String(v).replace(',', '.')); return isNaN(n) ? 0 : n; };

  /* ---- kinh tế đơn vị ---- */
  function econ(p) {
    const price = num(p.price), refunds = price * num(p.returnPct) / 100, fees = price * num(p.feePct) / 100 + num(p.feeFix);
    const contrib = price - refunds - num(p.cogs) - num(p.ship) - fees - num(p.other), over = num(p.beOverride);
    let beCpa = contrib, beRoas = contrib > 0 ? price / contrib : null;
    if (over > 0) { beRoas = over; beCpa = price / over; }
    const tCpa = beCpa - price * num(p.profitPct) / 100;
    return { contrib, beCpa, beRoas, tCpa, tRoas: tCpa > 0 ? price / tCpa : null, override: over > 0, daily: tCpa > 0 ? tCpa * 50 / 7 : null };
  }
  const $$ = n => n == null ? '—' : (n < 0 ? '−$' + Math.abs(n).toFixed(2) : '$' + n.toFixed(2));

  /* ---- markdown gọn (đã escape HTML) ---- */
  function md(src) {
    const inl = s => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<i>$2</i>').replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    const L = src.replace(/\r/g, '').split('\n'), out = []; let i = 0;
    const row = l => l.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
    while (i < L.length) {
      const l = L[i];
      if (!l.trim()) { i++; continue; }
      let m;
      if ((m = l.match(/^(#{1,4})\s+(.*)/))) { out.push(`<h${m[1].length + 2}>${inl(m[2])}</h${m[1].length + 2}>`); i++; }
      else if (/^\s*([-*_])\1{2,}\s*$/.test(l)) { out.push('<hr>'); i++; }
      else if (/^\s*\|/.test(l) && /^\s*\|?\s*:?-{2,}/.test(L[i + 1] || '')) {
        const head = row(l); i += 2; const rows = [];
        while (i < L.length && /^\s*\|/.test(L[i])) { rows.push(row(L[i])); i++; }
        out.push(`<div class="md-t"><table><thead><tr>${head.map(c => `<th>${inl(c)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${inl(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
      } else if (/^\s*([-*•])\s+/.test(l) || /^\s*\d+[.)]\s+/.test(l)) {
        const ord = /^\s*\d+[.)]/.test(l), items = [];
        while (i < L.length && (ord ? /^\s*\d+[.)]\s+/.test(L[i]) : /^\s*([-*•])\s+/.test(L[i]))) { items.push(`<li>${inl(L[i].replace(/^\s*([-*•]|\d+[.)])\s+/, ''))}</li>`); i++; }
        out.push(ord ? `<ol>${items.join('')}</ol>` : `<ul>${items.join('')}</ul>`);
      } else if (/^>\s?/.test(l)) { const q = []; while (i < L.length && /^>\s?/.test(L[i])) { q.push(L[i].replace(/^>\s?/, '')); i++; } out.push(`<blockquote>${inl(q.join(' '))}</blockquote>`); }
      else { const p = []; while (i < L.length && L[i].trim() && !/^(#{1,4}\s|\s*\||\s*([-*•]|\d+[.)])\s+|>)/.test(L[i])) { p.push(L[i]); i++; } if (!p.length) { p.push(L[i]); i++; } out.push(`<p>${inl(p.join(' '))}</p>`); }
    }
    return out.join('');
  }

  function render() {
    const p = st.profile, e = econ(p), neg = e.contrib <= 0 && num(p.price) > 0;
    const f = (id, label, ph) => `<label>${label}<input id="${id}" inputmode="decimal" value="${esc(p[id] == null ? '' : p[id])}" placeholder="${ph || ''}"></label>`;
    el.innerHTML = `<div class="wk"><div class="wk-head"><h2>📣 Meta Ads Coach</h2><div class="px-top"><button data-m="coach" class="${st.mode === 'coach' ? 'on' : ''}">💼 Tư vấn cho sản phẩm</button><button data-m="teach" class="${st.mode === 'teach' ? 'on' : ''}">🎓 Học Meta Ads</button></div></div>
      <div class="wk-grid"><aside class="wk-side"><details open class="wk-card"><summary>🛍️ Hồ sơ sản phẩm</summary>
        <label>Link sản phẩm<span class="wk-url"><input id="url" type="url" value="${esc(p.url || '')}" placeholder="https://…"><button id="readp" class="back">Đọc trang</button></span></label>
        <p class="wk-page ${st.page ? '' : 'hidden'}" id="pgi">${st.page ? '✅ Đã đọc: ' + esc(st.page.title || st.page.url) : ''}</p>
        <div class="wk-f">${f('price', 'Giá bán ($)', '59')}${f('cogs', 'Giá vốn ($)', '18')}${f('ship', 'Ship + đóng gói bạn chịu ($)', '6')}${f('other', 'Chi phí khác/đơn ($)', '0')}${f('feePct', 'Phí thanh toán (%)', '2.9')}${f('feeFix', 'Phí cố định/đơn ($)', '0.30')}${f('returnPct', 'Hoàn/hủy (%)', '3')}${f('profitPct', 'Muốn lãi sau ads (% giá)', '15')}</div>
        ${f('beOverride', 'Hoặc nhập thẳng ROAS hòa vốn', 'vd 2.4')}</details>
        <div class="wk-card wk-econ"><div class="wk-m ${neg ? 'bad' : ''}"><small>Lãi trước ads/đơn</small><b>${$$(e.contrib)}</b></div><div class="wk-m"><small>CPA hòa vốn</small><b>${$$(e.beCpa)}</b></div><div class="wk-m"><small>ROAS hòa vốn</small><b>${e.beRoas ? e.beRoas.toFixed(2) : '—'}</b></div>
          <div class="wk-m good"><small>CPA mục tiêu</small><b>${$$(e.tCpa)}</b></div><div class="wk-m good"><small>ROAS mục tiêu</small><b>${e.tRoas ? e.tRoas.toFixed(2) : '—'}</b></div><div class="wk-m"><small>Ngân sách/ngày để ~50 đơn/tuần</small><b>${$$(e.daily)}</b></div>
          ${neg ? '<p class="wk-warn">⚠️ Contribution âm hoặc bằng 0: chạy quảng cáo sẽ lỗ ở mọi mức ROAS. Hãy xem lại giá, giá vốn hoặc phí ship.</p>' : ''}
          <p class="wk-note">Công thức: lãi trước ads = giá − hoàn/hủy − giá vốn − ship − phí − chi phí khác. ROAS hòa vốn = giá ÷ lãi trước ads.</p></div>
        ${st.mode === 'teach' ? `<div class="wk-card"><b>🎓 Bài học</b><div class="wk-less">${LESSONS.map((t, k) => `<button data-l="${k}">${k + 1}. ${esc(t)}</button>`).join('')}</div></div>` : ''}</aside>
        <section class="wk-chat"><div class="wk-msgs" id="msgs">${st.msgs.length ? '' : intro()}</div>
          <div class="wk-asks">${st.mode === 'coach' ? ASKS.map(([i, t], k) => `<button data-a="${k}">${i} ${t}</button>`).join('') : '<button data-t="quiz">📝 Kiểm tra tôi</button><button data-t="next">➡️ Bài tiếp theo</button><button data-t="simple">🧒 Giải thích dễ hiểu hơn</button>'}</div>
          <form id="wf" class="wk-form"><textarea id="wq" rows="1" maxlength="6000" placeholder="${st.mode === 'coach' ? 'Hỏi về test, scale, creative… hoặc dán số liệu Ads Manager' : 'Hỏi bất cứ điều gì về Meta Ads…'}"></textarea><button id="wsend" aria-label="Gửi">➤</button></form>
          <p class="wk-foot">Chỉ là tư vấn tham khảo: coach không truy cập tài khoản quảng cáo của bạn và không đổi gì trong Ads Manager. <button id="wnew" class="lnk">Cuộc trò chuyện mới</button></p></section></div></div>`;
    st.msgs.forEach(m => addBubble(m.role, m.content));
    bind(); scroll();
  }
  const intro = () => `<div class="wk-intro"><div class="wk-av">📣</div><div><b>Chào bạn!</b> Mình là coach chạy Meta Ads. ${st.mode === 'coach' ? 'Nhập <b>giá bán, giá vốn</b> và <b>link sản phẩm</b> ở bên trái, rồi hỏi mình về cách test, scale hoặc ý tưởng creative.' : 'Chọn một <b>bài học</b> bên trái, hoặc hỏi thẳng điều bạn đang thắc mắc.'}<br><small>Kiến thức dựa trên Meta Business Help Center, Meta for Business và các chuyên gia như Jon Loomer. Meta hay thay đổi, nên những chỗ dễ đổi mình sẽ nhắc bạn kiểm tra lại trong Ads Manager.</small></div></div>`;
  function addBubble(role, text) {
    const d = document.createElement('div'); d.className = 'wk-b ' + role;
    d.innerHTML = role === 'user' ? `<div>${esc(text).replace(/\n/g, '<br>')}</div>` : `<div class="wk-av">📣</div><div class="md">${text ? md(text) : '<span class="wk-dots"><i></i><i></i><i></i></span>'}</div>`;
    $('#msgs').append(d); return d;
  }
  const scroll = () => { const m = $('#msgs'); if (m) m.scrollTop = m.scrollHeight; };

  function readProfile() {
    const p = st.profile; ['url', 'price', 'cogs', 'ship', 'other', 'feePct', 'feeFix', 'returnPct', 'profitPct', 'beOverride'].forEach(k => { const i = $('#' + k); if (i) p[k] = i.value.trim(); });
    save('ads-profile', p);
  }
  function bind() {
    el.querySelectorAll('.wk-side input').forEach(i => { i.oninput = () => { readProfile(); refreshEcon(); }; });
    $('.wk-head').onclick = e => { const b = e.target.closest('button[data-m]'); if (b && b.dataset.m !== st.mode) { st.mode = b.dataset.m; save('ads-mode', st.mode); st.msgs = []; save('ads-chat-' + st.mode, []); render(); } };
    $('#readp').onclick = async () => {
      readProfile(); const url = st.profile.url; if (!url) return alert('Hãy dán link sản phẩm trước.');
      const b = $('#readp'); b.textContent = 'Đang đọc…'; b.disabled = true;
      try { const r = await api({ action: 'page', url }); st.page = { ...r, url }; $('#pgi').textContent = '✅ Đã đọc: ' + (r.title || url); $('#pgi').classList.remove('hidden'); } catch (e) { alert(e.message); }
      b.textContent = 'Đọc trang'; b.disabled = false;
    };
    el.querySelectorAll('[data-a]').forEach(b => { b.onclick = () => ask(ASKS[+b.dataset.a][2]); });
    el.querySelectorAll('[data-l]').forEach(b => { b.onclick = () => ask(`Hãy dạy tôi bài: "${LESSONS[+b.dataset.l]}". Dùng số liệu sản phẩm của tôi làm ví dụ nếu có, và kết thúc bằng 1 câu hỏi để tôi tự kiểm tra.`); });
    el.querySelectorAll('[data-t]').forEach(b => { b.onclick = () => ask({ quiz: 'Hãy ra cho tôi 3 câu hỏi trắc nghiệm ngắn để kiểm tra những gì mình vừa học, chưa đưa đáp án.', next: 'Cho tôi bài học tiếp theo hợp lý nhất trong lộ trình học Meta Ads.', simple: 'Giải thích lại phần vừa rồi thật đơn giản, bằng ví dụ đời thường.' }[b.dataset.t]); });
    const q = $('#wq'); q.oninput = () => { q.style.height = 'auto'; q.style.height = Math.min(q.scrollHeight, 160) + 'px'; };
    q.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('#wf').requestSubmit(); } };
    $('#wf').onsubmit = e => { e.preventDefault(); const t = q.value.trim(); if (t) { q.value = ''; q.style.height = 'auto'; ask(t); } };
    $('#wnew').onclick = () => { if (ctl) ctl.abort(); st.msgs = []; save('ads-chat-' + st.mode, []); render(); };
  }
  function refreshEcon() {
    const e = econ(st.profile), box = $('.wk-econ'); if (!box) return;
    const m = box.querySelectorAll('.wk-m b'), v = [$$(e.contrib), $$(e.beCpa), e.beRoas ? e.beRoas.toFixed(2) : '—', $$(e.tCpa), e.tRoas ? e.tRoas.toFixed(2) : '—', $$(e.daily)];
    m.forEach((n, i) => { n.textContent = v[i]; });
    box.querySelector('.wk-m').classList.toggle('bad', e.contrib <= 0 && num(st.profile.price) > 0);
  }

  async function token() { const { data } = await sb.auth.getSession(); return data.session ? data.session.access_token : ''; }
  async function api(body, signal) {
    const r = await fetch('/api/ads', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + await token() }, body: JSON.stringify(body), signal });
    if (!r.ok) { let m = 'Lỗi ' + r.status; try { m = (await r.json()).error || m; } catch (e) { /* giữ mã lỗi */ } throw new Error(m); }
    return body.action === 'page' ? r.json() : r;
  }
  async function ask(text) {
    if (busy) return; busy = true; $('#wsend').disabled = true;
    readProfile(); const p = st.profile, e = econ(p);
    st.msgs.push({ role: 'user', content: text });
    const intro_ = $('.wk-intro'); if (intro_) intro_.remove();
    addBubble('user', text); const bub = addBubble('assistant', ''); scroll();
    let acc = ''; ctl = new AbortController();
    try {
      const r = await api({ mode: st.mode, messages: st.msgs.slice(-14), product: { ...p, price: num(p.price), cogs: num(p.cogs), ship: num(p.ship), other: num(p.other), feeFix: num(p.feeFix), econ: e, page: st.page } }, ctl.signal);
      const rd = r.body.getReader(), dec = new TextDecoder(); let raf = 0;
      for (;;) {
        const { done, value } = await rd.read(); if (done) break;
        acc += dec.decode(value, { stream: true });
        if (!raf) raf = requestAnimationFrame(() => { raf = 0; bub.querySelector('.md').innerHTML = md(acc); scroll(); });
      }
      bub.querySelector('.md').innerHTML = md(acc || '(Không có phản hồi)');
      st.msgs.push({ role: 'assistant', content: acc }); save('ads-chat-' + st.mode, st.msgs.slice(-30));
    } catch (err) {
      if (err.name !== 'AbortError') bub.querySelector('.md').innerHTML = `<p class="wk-err">⚠️ ${esc(err.message)}</p>` + (/cấu hình/.test(err.message) ? '<p>Vào Vercel → Project → Settings → Environment Variables, thêm <code>GEMINI_API_KEY</code> (miễn phí tại aistudio.google.com/apikey), <code>SUPABASE_URL</code> và <code>SUPABASE_ANON_KEY</code>, rồi Redeploy.</p>' : '');
      st.msgs.pop();
    }
    busy = false; const s = $('#wsend'); if (s) s.disabled = false; scroll();
  }

  window.Work = {
    unmount() { if (ctl) ctl.abort(); },
    mount(view, client, u) {
      el = view; sb = client; user = u; busy = false;
      const mode = load('ads-mode', 'coach');
      st = { mode, profile: load('ads-profile', { feePct: '2.9', feeFix: '0.30', returnPct: '3', profitPct: '15', other: '0' }), msgs: load('ads-chat-' + mode, []), page: null };
      render();
    }
  };
})();
