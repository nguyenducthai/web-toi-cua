/* Lưu Trữ: bạn bè bằng mã, bình luận, trả lời và thả cảm xúc (khung bên phải khi xem ảnh). */
(function () {
  const EMO = ['❤️', '😂', '😮', '😢', '👍', '🔥'];
  let sb, user, me = null, friends = [];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const q = async p => { const { data, error } = await p; if (error) throw error; return data; };
  const hue = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
  const av = (n, cls = '') => `<span class="av2 ${cls}" style="background:hsl(${hue(n)} 70% 55%)">${esc((String(n || '?').trim()[0] || '?').toUpperCase())}</span>`;
  const ago = t => { const s = (Date.now() - new Date(t)) / 1000; return s < 60 ? 'vừa xong' : s < 3600 ? Math.floor(s / 60) + ' phút trước' : s < 86400 ? Math.floor(s / 3600) + ' giờ trước' : Math.floor(s / 86400) + ' ngày trước'; };
  const refresh = async () => { friends = await q(sb.rpc('locket_friend_list')); };

  window.Social = {
    av, esc, ago,
    async init(client, u, name) { sb = client; user = u; me = (await q(sb.rpc('locket_me', { p_name: name })))[0]; await refresh(); return me; },
    state: () => ({ me, friends }),
    nameOf: id => (friends.find(f => f.fid === id) || {}).fname,
    async addFriend(key) { const n = await q(sb.rpc('locket_add_friend', { p_key: key })); await refresh(); return n; },
    async unfriend(id) { await q(sb.rpc('locket_unfriend', { p_id: id })); await refresh(); },

    // Khung bình luận của một ảnh; trả về { destroy }
    panel(host, m, owner, myName, onClose, opts = {}) {
      const key = opts.key || 'moment_id';
      let comments = [], reacts = [], replyTo = null, pick = null, dead = false, sig = '';
      host.innerHTML = `${opts.inline ? '' : `<header class="cm-h">${av(owner)}<div><b>${esc(owner)}</b><small>${ago(m.created_at)}</small></div><button class="cm-close" aria-label="Đóng">✕</button></header>
        ${m.caption ? `<p class="cm-cap">${esc(m.caption)}</p>` : ''}`}${opts.inline ? '' : '<div class="cm-mr"></div>'}<div class="cm-list"></div><div class="cm-reply hidden"></div>
        <form class="cm-form"><input maxlength="500" placeholder="Viết bình luận…" aria-label="Bình luận"><button aria-label="Gửi">➤</button></form>`;
      const $ = s => host.querySelector(s);
      const of = cid => reacts.filter(r => (r.comment_id || null) === (cid || null));
      const chips = (cid, full) => {
        const rs = of(cid), by = {}; rs.forEach(r => (by[r.emoji] = by[r.emoji] || []).push(r));
        const mine = rs.find(r => r.user_id === user.id);
        const btn = e => { const a = by[e] || []; return `<button class="rc${mine && mine.emoji === e ? ' me' : ''}" data-a="rx" data-c="${cid || ''}" data-e="${e}" title="${esc(a.map(r => r.author).join(', '))}">${e}${a.length ? `<i>${a.length}</i>` : ''}</button>`; };
        if (full) return EMO.map(btn).join('');
        const shown = Object.keys(by), more = pick === cid ? EMO.filter(e => !by[e]) : [];
        return shown.map(btn).join('') + more.map(btn).join('') + `<button class="rc more" data-a="pick" data-c="${cid}" aria-label="Thả cảm xúc">☺</button>`;
      };
      const render = () => {
        if ($('.cm-mr')) $('.cm-mr').innerHTML = chips(null, true);
        const top = comments.filter(c => !c.parent_id), kids = id => comments.filter(c => c.parent_id === id);
        const row = (c, kid) => `<div class="cm${kid ? ' kid' : ''}">${av(c.author)}<div class="cm-b"><div class="cm-t"><b>${esc(c.author || 'Bạn')}</b> <small>${ago(c.created_at)}</small></div><p>${esc(c.body)}</p>
          <div class="cm-a">${chips(c.id, false)}<button class="lnk" data-a="reply" data-c="${c.id}" data-n="${esc(c.author)}" data-p="${c.parent_id || c.id}">Trả lời</button>${c.user_id === user.id || m.user_id === user.id ? `<button class="lnk" data-a="del" data-c="${c.id}">Xóa</button>` : ''}</div></div></div>`;
        const L = $('.cm-list'), y = L.scrollTop;
        L.innerHTML = top.length ? top.map(c => row(c) + kids(c.id).map(k => row(k, true)).join('')).join('') : '<p class="muted cm-empty">Chưa có bình luận. Hãy là người đầu tiên 💬</p>';
        L.scrollTop = y;
      };
      const showReply = () => { const r = $('.cm-reply'); r.classList.toggle('hidden', !replyTo); r.innerHTML = replyTo ? `Đang trả lời <b>${esc(replyTo.name)}</b> <button type="button" class="lnk" data-a="nore">Hủy</button>` : ''; };
      const load = async () => {
        if (dead) return;
        try {
          const [c, r] = await Promise.all([q(sb.from('locket_comments').select('*').eq(key, m.id).order('created_at')), q(sb.from('locket_reacts').select('*').eq(key, m.id))]);
          if (dead) return;
          const s = JSON.stringify([c.map(x => x.id), r.map(x => x.id)]);
          if (s !== sig) { sig = s; comments = c; reacts = r; render(); }
        } catch (e) { if (!dead) $('.cm-list').innerHTML = `<p class="muted">Chưa tải được bình luận: ${esc(e.message)}<br>Hãy chạy file supabase/luu-tru-ban-be.sql.</p>`; }
      };
      const toggle = async (cid, e) => {
        cid = cid || null;
        const mine = of(cid).find(r => r.user_id === user.id);
        try {
          if (mine) { reacts = reacts.filter(r => r !== mine); render(); await q(sb.from('locket_reacts').delete().eq('id', mine.id)); if (mine.emoji === e) return; }
          const row = await q(sb.from('locket_reacts').insert({ [key]: m.id, comment_id: cid, emoji: e, author: myName }).select().single());
          reacts.push(row); pick = null; render();
        } catch (err) { sig = ''; load(); }
      };
      host.onclick = async ev => {
        const b = ev.target.closest('button'); if (!b) return;
        if (b.classList.contains('cm-close')) return onClose && onClose();
        const { a, c, e, n, p } = b.dataset;
        if (a === 'rx') toggle(c, e);
        else if (a === 'pick') { pick = pick === c ? null : c; render(); }
        else if (a === 'reply') { replyTo = { id: p, name: n }; showReply(); const i = $('.cm-form input'); i.value = `@${n} `; i.focus(); }
        else if (a === 'nore') { replyTo = null; showReply(); }
        else if (a === 'del' && confirm('Xóa bình luận này?')) {
          try { await q(sb.from('locket_comments').delete().eq('id', c)); sig = ''; load(); } catch (err) { alert('Không xóa được: ' + err.message); }
        }
      };
      $('.cm-form').onsubmit = async ev => {
        ev.preventDefault();
        const i = $('.cm-form input'), body = i.value.trim(); if (!body) return;
        i.value = '';
        try {
          const row = await q(sb.from('locket_comments').insert({ [key]: m.id, body, parent_id: replyTo ? replyTo.id : null, author: myName }).select().single());
          comments.push(row); replyTo = null; showReply(); render();
          const L = $('.cm-list'); L.scrollTop = L.scrollHeight;
        } catch (err) { i.value = body; alert('Không gửi được: ' + err.message); }
      };
      const timer = setInterval(() => { if (!document.hidden) load(); }, 8000);
      load();
      return { destroy() { dead = true; clearInterval(timer); }, reload() { sig = ''; load(); } };
    }
  };
})();
