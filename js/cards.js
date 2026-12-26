/* Bộ bài Tây dùng chung. Lá bài là số 0..51: hạng = c>>2 (0..12 ứng với 3,4,…,K,A,2), chất = c&3 (♠ < ♣ < ♦ < ♥). */
window.Cards = (function () {
  const RK = '3 4 5 6 7 8 9 10 J Q K A 2'.split(' '), ST = ['♠', '♣', '♦', '♥'];
  const red = c => (c & 3) >= 2;
  const val = c => { const r = c >> 2; return r <= 10 ? r + 3 : r === 11 ? 1 : 2; };      // A=1, 2=2, …, J=11, Q=12, K=13
  const deck = () => Array.from({ length: 52 }, (_, i) => i);
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const label = c => RK[c >> 2] + ST[c & 3];
  const html = (c, o = {}) => `<button class="pc ${red(c) ? 'red' : ''} ${o.sel ? 'sel' : ''} ${o.sm ? 'sm' : ''} ${o.hl ? 'hl' : ''}" data-c="${c}" ${o.dis ? 'disabled' : ''}><b>${RK[c >> 2]}</b><i>${ST[c & 3]}</i></button>`;
  const back = (n, max = 13) => `<span class="pbacks" title="${n} lá">${Array.from({ length: Math.min(n, max) }, () => '<u></u>').join('')}<em>${n}</em></span>`;
  return { RK, ST, red, val, deck, shuffle, label, html, back };
})();
