/* Thanh chờ vui: chó đuổi người theo phần trăm.
   Progress.show(tên, trễ_ms) -> { set(%), done(), close() }  |  Progress.wait(tên, promise) */
(function () {
  const JOKES = [[0, 'Ối! Con chó thấy bạn rồi!'], [25, 'Chạy đi, chạy đi!'], [50, 'Nửa đường rồi, dép sắp tuột!'], [75, 'Nó sắp cắn tới quần!'], [95, 'Cửa nhà kia rồi, cố lên…'], [100, 'Thoát! Con chó đứng ngoài cổng tức lắm 😤']];
  function show(label, delay = 0) {
    const el = document.createElement('div');
    let real = false, pct = 0, shown = false, box = null;
    el.className = 'chase';
    el.innerHTML = '<div class="chase-box" role="progressbar" aria-valuemin="0" aria-valuemax="100"><div class="chase-top"><span></span><b></b></div><div class="chase-track"><i class="fill"></i><span class="dog">🐕</span><span class="man">🏃</span><span class="home">🏠</span></div><small></small></div>';
    el.querySelector('.chase-top span').textContent = label;
    box = el.firstChild;
    const paint = () => {
      box.style.setProperty('--p', pct / 100);
      box.setAttribute('aria-valuenow', Math.floor(pct));
      el.querySelector('b').textContent = (real || pct === 100 ? '' : '~') + Math.floor(pct) + '%';
      el.querySelector('small').textContent = [...JOKES].reverse().find(j => pct >= j[0])[1];
    };
    const open = setTimeout(() => { shown = true; document.body.append(el); paint(); }, delay);
    // Khi chưa biết phần trăm thật thì ước lượng, chậm dần và dừng ở 90%
    const fake = setInterval(() => { if (!real) { pct += (90 - pct) * .07; paint(); } }, 200);
    const close = () => { clearTimeout(open); clearInterval(fake); el.remove(); };
    return {
      set(p) { real = true; pct = Math.max(0, Math.min(99, p)); paint(); },
      done() {
        clearTimeout(open); clearInterval(fake);
        if (!shown) return Promise.resolve();
        pct = 100; paint();
        return new Promise(r => setTimeout(() => { close(); r(); }, 600));
      },
      close
    };
  }
  async function wait(label, promise) {
    const bar = show(label, 250);
    try { const v = await promise; bar.done(); return v; } catch (e) { bar.close(); throw e; }
  }
  window.Progress = { show, wait };
})();
// Tải lên Supabase Storage bằng XHR để có phần trăm thật
Progress.upload = async (sb, bucket, path, body, type, onPct) => {
  const { data } = await sb.auth.getSession();
  if (!data.session) throw new Error('phiên đăng nhập đã hết, hãy đăng nhập lại');
  await new Promise((ok, no) => {
    const x = new XMLHttpRequest();
    x.open('POST', `${new URL(APP_CONFIG.url.trim()).origin}/storage/v1/object/${bucket}/${path}`);
    x.setRequestHeader('Authorization', 'Bearer ' + data.session.access_token);
    x.setRequestHeader('apikey', APP_CONFIG.key.trim());
    x.setRequestHeader('Content-Type', type);
    x.upload.onprogress = e => { if (e.lengthComputable) onPct(e.loaded / e.total * 100); };
    x.onload = () => { if (x.status < 300) return ok(); let m = 'lỗi ' + x.status; try { m = JSON.parse(x.responseText).message || m; } catch (e) { /* giữ mã lỗi */ } no(new Error(m)); };
    x.onerror = () => no(new Error('mất kết nối khi đang tải lên'));
    x.send(body);
  });
};
