/* Vercel Serverless Function: gom tin mới từ RSS của các báo lớn (trình duyệt không đọc trực tiếp được vì CORS).
   GET /api/news?cat=latest|politics|world|business|sports|tech */
const SRC = {
  vnexpress: { name: 'VnExpress', color: '#9f224e' }, tuoitre: { name: 'Tuổi Trẻ', color: '#1c75bc' },
  thanhnien: { name: 'Thanh Niên', color: '#0a7e3d' }, dantri: { name: 'Dân Trí', color: '#e8731a' }, vietnamnet: { name: 'VietnamNet', color: '#d4201f' }
};
const FEEDS = {
  latest: { vnexpress: 'https://vnexpress.net/rss/tin-moi-nhat.rss', tuoitre: 'https://tuoitre.vn/rss/tin-moi-nhat.rss', thanhnien: 'https://thanhnien.vn/rss/home.rss', dantri: 'https://dantri.com.vn/rss/home.rss', vietnamnet: 'https://vietnamnet.vn/rss/tin-moi-nhat.rss' },
  politics: { vnexpress: 'https://vnexpress.net/rss/thoi-su.rss', tuoitre: 'https://tuoitre.vn/rss/thoi-su.rss', thanhnien: 'https://thanhnien.vn/rss/thoi-su.rss', dantri: 'https://dantri.com.vn/rss/xa-hoi.rss', vietnamnet: 'https://vietnamnet.vn/rss/thoi-su.rss' },
  world: { vnexpress: 'https://vnexpress.net/rss/the-gioi.rss', tuoitre: 'https://tuoitre.vn/rss/the-gioi.rss', thanhnien: 'https://thanhnien.vn/rss/the-gioi.rss', dantri: 'https://dantri.com.vn/rss/the-gioi.rss', vietnamnet: 'https://vietnamnet.vn/rss/the-gioi.rss' },
  business: { vnexpress: 'https://vnexpress.net/rss/kinh-doanh.rss', tuoitre: 'https://tuoitre.vn/rss/kinh-doanh.rss', thanhnien: 'https://thanhnien.vn/rss/kinh-te.rss', dantri: 'https://dantri.com.vn/rss/kinh-doanh.rss', vietnamnet: 'https://vietnamnet.vn/rss/kinh-doanh.rss' },
  sports: { vnexpress: 'https://vnexpress.net/rss/the-thao.rss', tuoitre: 'https://tuoitre.vn/rss/the-thao.rss', thanhnien: 'https://thanhnien.vn/rss/the-thao.rss', dantri: 'https://dantri.com.vn/rss/the-thao.rss', vietnamnet: 'https://vietnamnet.vn/rss/the-thao.rss' },
  tech: { vnexpress: 'https://vnexpress.net/rss/so-hoa.rss', tuoitre: 'https://tuoitre.vn/rss/nhip-song-so.rss', thanhnien: 'https://thanhnien.vn/rss/cong-nghe.rss', dantri: 'https://dantri.com.vn/rss/suc-manh-so.rss', vietnamnet: 'https://vietnamnet.vn/rss/cong-nghe.rss' }
};
const decode = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, ' ')
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d)).replace(/&amp;/g, '&');
const unwrap = s => s.replace(/^\s*<!\[CDATA\[/, '').replace(/\]\]>\s*$/, '');
const tag = (x, t) => { const m = x.match(new RegExp(`<${t}(?:\\s[^>]*)?>([\\s\\S]*?)</${t}>`, 'i')); return m ? unwrap(m[1]).trim() : ''; };
const text = s => decode(s.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const https = u => (u ? (u.startsWith('//') ? 'https:' + u : u.replace(/^http:\/\//, 'https://')) : '');

function parse(xml, key) {
  return (xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || []).slice(0, 15).map(it => {
    const rawDesc = decode(tag(it, 'description')), rawHtml = rawDesc.includes('<') ? rawDesc : tag(it, 'description');
    const img = (it.match(/<enclosure[^>]+url=["']([^"']+)["'][^>]*type=["']image/i) || it.match(/<media:content[^>]+url=["']([^"']+)["']/i) || rawHtml.match(/<img[^>]+src=["']([^"']+)["']/i) || [])[1];
    const t = Date.parse(tag(it, 'pubDate'));
    return { title: text(tag(it, 'title')), link: https(text(tag(it, 'link')) || tag(it, 'guid')), desc: text(rawDesc).slice(0, 200), img: https(img), src: key, time: isNaN(t) ? 0 : t };
  }).filter(i => i.title && i.link);
}
async function grab(key, url) {
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 7000);
  try {
    const r = await fetch(url, { signal: ctl.signal, headers: { 'user-agent': 'Mozilla/5.0 (compatible; CuaToiReader/1.0)', accept: 'application/rss+xml, application/xml, text/xml' } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return parse(await r.text(), key);
  } finally { clearTimeout(timer); }
}
module.exports = async (req, res) => {
  const cat = FEEDS[req.query && req.query.cat] ? req.query.cat : 'latest';
  const keys = Object.keys(FEEDS[cat]), got = await Promise.allSettled(keys.map(k => grab(k, FEEDS[cat][k])));
  const seen = new Set(), items = [], ok = [];
  got.forEach((g, i) => { if (g.status === 'fulfilled' && g.value.length) { ok.push(keys[i]); g.value.forEach(x => { if (!seen.has(x.link)) { seen.add(x.link); items.push(x); } }); } });
  items.sort((a, b) => b.time - a.time);
  res.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.status(200).send(JSON.stringify({ updated: Date.now(), sources: Object.fromEntries(Object.entries(SRC).filter(([k]) => ok.includes(k))), items: items.slice(0, 60) }));
};
