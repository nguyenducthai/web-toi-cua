/* Li Kỳ: Tử vi (thư viện iztro, MIT) và Tarot (bộ Rider–Waite–Smith 1909, ý nghĩa tóm lược theo A.E. Waite). Chỉ để tham khảo, giải trí. */
(function () {
  let el;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const $ = s => el.querySelector(s);

  /* ---------- TAROT: "tên|xuôi|ngược" ---------- */
  const MAJOR = [
    'The Fool|khởi đầu mới, tự do, dám thử|bốc đồng, liều lĩnh, thiếu chuẩn bị', 'The Magician|đủ năng lực, chủ động biến ý thành việc|thao túng, tài năng bị phí',
    'The High Priestess|trực giác, điều ẩn kín, lắng nghe mình|phớt lờ trực giác, bí mật', 'The Empress|sinh sôi, chăm sóc, sung túc|phụ thuộc, bao bọc quá mức',
    'The Emperor|trật tự, kỷ luật, làm chủ|cứng nhắc, áp đặt', 'The Hierophant|truyền thống, người thầy, cam kết|gò bó, muốn đi lối riêng',
    'The Lovers|gắn kết, hòa hợp, lựa chọn từ trái tim|lệch giá trị, do dự', 'The Chariot|quyết tâm, tiến lên, chiến thắng|mất kiểm soát, chệch hướng',
    'Strength|can đảm, kiên nhẫn, mềm mà chắc|tự ti, nóng nảy', 'The Hermit|lùi lại suy ngẫm, tìm lời giải bên trong|cô lập, né tránh',
    'Wheel of Fortune|vận xoay chiều, cơ hội, chu kỳ|trắc trở, cưỡng lại thay đổi', 'Justice|công bằng, sự thật, nhân quả|thiên lệch, trốn trách nhiệm',
    'The Hanged Man|tạm dừng, nhìn từ góc khác, buông|trì hoãn, hy sinh vô ích', 'Death|kết thúc để chuyển mình|níu kéo, sợ thay đổi',
    'Temperance|cân bằng, điều độ, hòa giải|thái quá, lệch nhịp', 'The Devil|ràng buộc, cám dỗ, lệ thuộc|thức tỉnh, gỡ trói',
    'The Tower|biến động bất ngờ, sụp đổ điều không vững|tránh được trong gang tấc, trì hoãn đổ vỡ', 'The Star|hy vọng, chữa lành, cảm hứng|nản lòng, mất niềm tin',
    'The Moon|mơ hồ, lo âu, ảo ảnh|sương tan, sự thật lộ dần', 'The Sun|niềm vui, thành công, rõ ràng|vui chưa trọn, lạc quan quá',
    'Judgement|thức tỉnh, đánh giá lại, gọi tên sứ mệnh|tự phán xét, bỏ lỡ tiếng gọi', 'The World|hoàn thành, viên mãn, sang chặng mới|dang dở, còn thiếu bước cuối'];
  const RANK = ['Ace', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Page', 'Knight', 'Queen', 'King'];
  const SUIT = [
    ['Wands', 'Wands', 'Lửa: hành động, đam mê', 'cảm hứng mới|chậm khởi động;lên kế hoạch, chọn hướng|sợ bước ra;mở rộng, chờ kết quả|trễ nải;ăn mừng, ổn định|bất ổn trong nhà;cạnh tranh, va chạm|né xung đột;chiến thắng, được công nhận|hụt hẫng, tự mãn;giữ vững lập trường|đuối sức;tiến triển nhanh, tin đến|đình trệ;bền bỉ trước chặng cuối|kiệt sức, phòng thủ;gánh quá nặng|buông bớt gánh;tò mò, ý tưởng mới|cả thèm chóng chán;xông pha|hấp tấp;tự tin, thu hút|ghen, thất thường;dẫn dắt, tầm nhìn|độc đoán'],
    ['Cups', 'Cups', 'Nước: cảm xúc, quan hệ', 'tình cảm mới dâng đầy|dồn nén cảm xúc;đôi bên hòa hợp|lệch nhịp;bạn bè, niềm vui chung|thị phi, quá đà;chán, bỏ qua cơ hội|mở lòng lại;tiếc nuối mất mát|nguôi ngoai;hoài niệm, người cũ|kẹt trong quá khứ;nhiều lựa chọn mơ hồ|tỉnh táo chọn;rời đi tìm điều sâu hơn|lưỡng lự;mãn nguyện, ước thành|chưa thỏa;hạnh phúc gia đình|rạn nứt;tin vui tình cảm|trẻ con, hay dỗi;lời mời lãng mạn|viển vông;thấu cảm, dịu dàng|quá nhạy cảm;điềm tĩnh, bao dung|kìm nén, thao túng'],
    ['Swords', 'Swords', 'Khí: suy nghĩ, xung đột', 'sáng tỏ, đột phá|rối trí;bế tắc khi phải chọn|lộ thông tin, quyết được;tổn thương, buồn lòng|đang hồi phục;nghỉ ngơi, hồi sức|bồn chồn, cạn sức;thắng thua cay đắng|làm hòa;rời sóng gió|mang theo chuyện cũ;mưu mẹo, lén lút|thú nhận, sáng suốt;tự trói mình|được cởi trói;lo lắng mất ngủ|bớt lo;chạm đáy, kết thúc đau|gượng dậy;cảnh giác, ham hỏi|nói vội, soi mói;quyết liệt, thẳng tới|nông nổi;sắc sảo, độc lập|lạnh lùng;lý trí, công minh|lạm quyền'],
    ['Pentacles', 'Pents', 'Đất: tiền bạc, công việc', 'cơ hội tài lộc|lỡ cơ hội;xoay xở cân đối|quá tải;hợp tác, tay nghề|thiếu phối hợp;giữ chặt, an toàn|nới tay, hoặc mất mát;thiếu thốn, khó khăn|dần khởi sắc;cho và nhận|sòng phẳng kém, nợ;chờ thành quả|sốt ruột;chăm chỉ rèn nghề|làm cho xong;tự lập, dư dả|chi quá tay;của cải bền lâu, gia tộc|tranh chấp tiền;học hỏi, tin về tiền|lơ là;cần mẫn, chắc chắn|trì trệ;thực tế, vun vén|mất cân bằng;thịnh vượng, vững vàng|tham, bảo thủ']];
  const file = i => String(i).padStart(2, '0');
  const DECK = MAJOR.map((s, i) => { const [n, u, r] = s.split('|'); return { n, u, r, major: true, img: `RWS_Tarot_${file(i)}_${n.replace(/^The /, '').replace(/ /g, '_')}.jpg` }; });
  SUIT.forEach(([name, f, el_, m]) => m.split(';').forEach((s, i) => {
    const [u, r] = s.split('|');
    DECK.push({ n: `${RANK[i]} of ${name}`, u, r, suit: el_, img: f === 'Wands' && i === 8 ? 'Tarot_Nine_of_Wands.jpg' : `${f}${file(i + 1)}.jpg` });
  }));
  const TOPICS = { love: ['💞 Tình yêu', 'Trong tình cảm'], work: ['💼 Công việc', 'Trong công việc'], money: ['💰 Tài chính', 'Về tiền bạc'], study: ['📚 Học tập', 'Trong học tập'], family: ['🏠 Gia đình', 'Với gia đình'], self: ['🌱 Bản thân', 'Với bản thân bạn'] };
  const SPREADS = { 1: ['Thông điệp'], 3: ['Quá khứ', 'Hiện tại', 'Lời khuyên'], 5: ['Hiện trạng', 'Trở ngại', 'Điều ẩn sau', 'Lời khuyên', 'Kết quả có thể'] };
  const rnd = n => crypto.getRandomValues(new Uint32Array(1))[0] % n;
  const img = (c, rev) => `<img class="${rev ? 'rev' : ''}" alt="${c.n}" loading="lazy" src="https://commons.wikimedia.org/wiki/Special:FilePath/${c.img}?width=240">`;

  function tarot() {
    let topic = 'love', count = 3;
    const chips = (name, list, cur) => `<div class="chips" data-g="${name}">${list.map(([v, t]) => `<button data-v="${v}" class="${v == cur ? 'on' : ''}">${t}</button>`).join('')}</div>`;
    $('#mx').innerHTML = `<h3>1. Bạn muốn hỏi về điều gì?</h3>${chips('t', Object.entries(TOPICS).map(([k, v]) => [k, v[0]]), topic)}
      <input id="ask" maxlength="200" placeholder="Câu hỏi của bạn (không bắt buộc)">
      <h3>2. Trải bài</h3>${chips('n', [[1, '1 lá'], [3, '3 lá'], [5, '5 lá']], count)}
      <button class="back" id="shuffle">🔀 Xào bài</button><div id="pick"></div><div id="out"></div>`;
    el.querySelectorAll('.chips').forEach(g => g.onclick = e => {
      const b = e.target.closest('button'); if (!b) return;
      g.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
      if (g.dataset.g === 't') topic = b.dataset.v; else count = +b.dataset.v;
      $('#pick').innerHTML = $('#out').innerHTML = '';
    });
    $('#shuffle').onclick = () => {
      const deck = DECK.slice();
      for (let i = deck.length - 1; i > 0; i--) { const j = rnd(i + 1); [deck[i], deck[j]] = [deck[j], deck[i]]; }
      const chosen = [], n = count;
      $('#out').innerHTML = '';
      $('#pick').innerHTML = `<h3 id="left">3. Tĩnh tâm nghĩ về câu hỏi, chọn ${n} lá</h3><div class="fan">${deck.map((_, i) => `<button data-i="${i}" aria-label="Lá úp ${i + 1}">✦</button>`).join('')}</div>`;
      $('.fan').onclick = e => {
        const b = e.target.closest('button'); if (!b || b.disabled || chosen.length >= n) return;
        b.disabled = true;
        chosen.push({ c: deck[b.dataset.i], rev: rnd(3) === 0 });
        $('#left').textContent = chosen.length < n ? `Còn ${n - chosen.length} lá nữa` : 'Đã chọn đủ';
        if (chosen.length === n) { result(topic, $('#ask').value.trim(), chosen); $('.fan').remove(); }
      };
    };
  }
  function result(topic, ask, picks) {
    const pos = SPREADS[picks.length], revs = picks.filter(p => p.rev).length, majors = picks.filter(p => p.c.major).length;
    const suits = {}; picks.forEach(p => p.c.suit && (suits[p.c.suit] = (suits[p.c.suit] || 0) + 1));
    const top = Object.entries(suits).sort((a, b) => b[1] - a[1])[0];
    const mean = p => p.rev ? p.c.r : p.c.u, last = picks[picks.length - 1];
    $('#out').innerHTML = `<div class="spread">${picks.map((p, i) => `<article><small>${pos[i]}</small>${img(p.c, p.rev)}<b>${p.c.n}${p.rev ? ' (ngược)' : ''}</b><p>${mean(p)}</p></article>`).join('')}</div>
      <section class="card-box"><h3>Tổng hợp</h3>${ask ? `<p><i>“${esc(ask)}”</i></p>` : ''}
      <p>${TOPICS[topic][1]}: ${picks.map((p, i) => `<b>${pos[i].toLowerCase()}</b> là ${mean(p)}`).join('; ')}.</p>
      <p>${majors * 2 > picks.length ? 'Nhiều lá Ẩn Chính: đây là giai đoạn quan trọng, có tính bước ngoặt.' : 'Chủ yếu là chuyện thường nhật, bạn có nhiều quyền xoay chuyển.'}
      ${revs * 2 > picks.length ? ' Nhiều lá ngược: năng lượng đang bị nghẽn, nên gỡ vướng trước khi tiến.' : ' Dòng chảy khá thuận.'}
      ${top && top[1] > 1 ? ` Nổi bật yếu tố ${top[0]}.` : ''}</p>
      <p><b>Gợi ý:</b> ${last.rev ? `để ý và tránh “${last.c.r}”, hướng dần về “${last.c.u}”.` : `nương theo “${last.c.u}” và làm một việc nhỏ theo hướng đó ngay tuần này.`}</p></section>`;
    $('#out').scrollIntoView({ behavior: 'smooth' });
  }

  /* ---------- TỬ VI ---------- */
  const STARS = { 紫微: 'khí chất lãnh đạo, tự trọng, muốn làm chủ', 天机: 'nhanh trí, giỏi tính toán, hay nghĩ', 太阳: 'hào phóng, nhiệt tình, thích giúp người', 武曲: 'cứng cỏi, thực tế, giỏi quản tiền', 天同: 'ôn hòa, hưởng thụ, dễ gần', 廉贞: 'cá tính mạnh, sắc sảo, nhiều đam mê', 天府: 'vững vàng, biết gìn giữ, bao dung', 太阴: 'tinh tế, kín đáo, giàu tình cảm', 贪狼: 'đa tài, giao thiệp rộng, ham khám phá', 巨门: 'giỏi ăn nói, hay phân tích, dễ thị phi', 天相: 'chu đáo, công tâm, hợp phò tá', 天梁: 'chín chắn, che chở người khác', 七杀: 'quyết đoán, dám đương đầu', 破军: 'thích đổi mới, phá cũ lập mới' };
  const PALACE = { 命宫: 'con người và vận mệnh chung', 兄弟: 'anh chị em', 夫妻: 'hôn nhân', 子女: 'con cái', 财帛: 'tiền bạc', 疾厄: 'sức khỏe', 迁移: 'đi xa, ra ngoài', 仆役: 'bạn bè, cộng sự', 交友: 'bạn bè, cộng sự', 官禄: 'sự nghiệp', 田宅: 'nhà cửa, đất đai', 福德: 'phúc phần, tinh thần', 父母: 'cha mẹ' };
  const CELL = [[4, 1], [3, 1], [2, 1], [1, 1], [1, 2], [1, 3], [1, 4], [2, 4], [3, 4], [4, 4], [4, 3], [4, 2]];
  const HOURS = ['Tý sớm (0–1h)', 'Sửu (1–3h)', 'Dần (3–5h)', 'Mão (5–7h)', 'Thìn (7–9h)', 'Tỵ (9–11h)', 'Ngọ (11–13h)', 'Mùi (13–15h)', 'Thân (15–17h)', 'Dậu (17–19h)', 'Tuất (19–21h)', 'Hợi (21–23h)', 'Tý muộn (23–24h)'];

  function tuvi() {
    let saved = {}; try { saved = JSON.parse(localStorage.getItem('tuvi') || '{}'); } catch (e) { /* bỏ qua */ }
    $('#mx').innerHTML = `<div class="tv-form"><label>Ngày sinh (dương lịch)<input type="date" id="dob" min="1900-01-01" max="2100-12-31" value="${esc(saved.d || '')}"></label>
      <label>Giờ sinh<select id="hr">${HOURS.map((h, i) => `<option value="${i}" ${saved.h == i ? 'selected' : ''}>${h}</option>`).join('')}</select></label>
      <label>Giới tính<select id="sex"><option value="male">Nam</option><option value="female" ${saved.g === 'female' ? 'selected' : ''}>Nữ</option></select></label>
      <button class="back" id="go">Lập lá số</button></div><div id="out"></div>`;
    $('#go').onclick = () => {
      const d = $('#dob').value, h = +$('#hr').value, g = $('#sex').value;
      if (!d) return alert('Bạn chọn ngày sinh trước nhé.');
      try {
        if (!window.iztro) throw new Error('chưa tải được thư viện lập lá số, hãy kiểm tra mạng rồi tải lại trang');
        const a = iztro.astro.bySolar(d, h, g, true, 'vi-VN'), z = iztro.astro.bySolar(d, h, g, true, 'zh-CN');
        try { localStorage.setItem('tuvi', JSON.stringify({ d, h, g })); } catch (e) { /* bỏ qua */ }
        const year = a.horoscope(new Date()).yearly.index;
        const star = s => `${s.name}${s.brightness ? ` (${s.brightness})` : ''}${s.mutagen ? ` · Hóa ${s.mutagen}` : ''}`;
        const cells = a.palaces.map((p, i) => `<div class="cung ${i === year ? 'year' : ''}" style="grid-area:${CELL[i][0]}/${CELL[i][1]}">
          <b>${p.name}${p.isBodyPalace ? ' · Thân' : ''}</b><small>${p.heavenlyStem} ${p.earthlyBranch} · ${p.decadal.range.join('–')}</small>
          ${p.majorStars.map(s => `<em>${star(s)}</em>`).join('')}<span>${p.minorStars.map(star).join(', ')}</span></div>`).join('');
        const read = z.palaces.map((p, i) => {
          let stars = p.majorStars, borrow = '';
          if (!stars.length) { stars = z.palaces[(i + 6) % 12].majorStars; borrow = ' (vô chính diệu, mượn sao cung đối diện)'; }
          const text = stars.map(s => { const j = z.palaces[borrow ? (i + 6) % 12 : i].majorStars.indexOf(s); const v = a.palaces[borrow ? (i + 6) % 12 : i].majorStars[j]; return STARS[s.name] ? `<b>${v.name}</b>: ${STARS[s.name]}` : ''; }).filter(Boolean).join('; ');
          return `<details ${p.name.startsWith('命') || i === year ? 'open' : ''}><summary>Cung ${a.palaces[i].name}: ${PALACE[p.name] || PALACE[p.name + '宫'] || ''}${i === year ? ' · trọng tâm năm nay' : ''}</summary><p>${text || 'Không có chính tinh để luận.'}${borrow}</p></details>`;
        }).join('');
        $('#out').innerHTML = `<div class="laso">${cells}<div class="center"><b>Lá số</b><span>Âm lịch: ${a.lunarDate}</span><span>${a.chineseDate}</span><span>${a.fiveElementsClass}</span><span>Mệnh chủ ${a.soul} · Thân chủ ${a.body}</span></div></div>
          <h3>Luận sơ lược theo 14 chính tinh</h3>${read}`;
      } catch (e) { $('#out').innerHTML = `<p>Không lập được lá số: ${esc(e.message)}</p>`; }
    };
  }

  window.Mystic = {
    mount(view, parts) {
      el = view;
      const tab = parts[0] === 'tarot' ? 'tarot' : 'tuvi';
      el.innerHTML = `<h2>${ICON.mystic} Li Kỳ</h2><div class="chips"><a href="#mystic/tuvi" class="${tab === 'tuvi' ? 'on' : ''}">🌌 Tử vi</a><a href="#mystic/tarot" class="${tab === 'tarot' ? 'on' : ''}">🃏 Tarot</a></div><div id="mx"></div><p class="muted">Chỉ để tham khảo và giải trí.</p>`;
      tab === 'tarot' ? tarot() : tuvi();
    }
  };
})();
