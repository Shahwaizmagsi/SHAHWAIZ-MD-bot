const UA = 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36';
const TESTLINK = 'https://www.tiktok.com/@scout2015/video/6718335390845095173';

function jfetch(url, opts = {}, ms = 6000) {
  return fetch(url, { ...opts, headers: { 'User-Agent': UA, ...(opts.headers || {}) }, signal: AbortSignal.timeout(ms) });
}

async function resolveUrl(u) {
  if (!/tiktok\.com/i.test(u) || /\/video\/\d+/.test(u)) return u;
  try {
    const r = await jfetch(u, { redirect: 'follow' }, 5000);
    const m = r.url.match(/tiktok\.com\/@([^\/?]+)\/video\/(\d+)/i);
    return m ? 'https://www.tiktok.com/@' + m[1] + '/video/' + m[2] : u;
  } catch (e) { return u; }
}

function sss(n, base) {
  return {
    n, tt: true,
    links: async (u) => {
      const page = await (await jfetch(base + '/', {}, 5000)).text();
      const tt = (page.match(/s_tt\s*=\s*["']([^"']+)["']/) || page.match(/tt:\s*'([^']+)'/) || [])[1];
      if (!tt) throw new Error('token nahi mila');
      const ts = (page.match(/ts:\s*(\d+)/) || [])[1];
      const p = new URLSearchParams({ id: u, locale: 'en', tt });
      if (ts) p.set('ts', ts);
      const r = await jfetch(base + '/abc?url=dl', {
        method: 'POST',
        headers: {
          'content-type': 'application/x-www-form-urlencoded; charset=UTF-8',
          'HX-Request': 'true', 'HX-Target': 'target', 'HX-Current-URL': base + '/',
          Origin: base, Referer: base + '/'
        },
        body: p.toString()
      }, 6000);
      const html = await r.text();
      const links = [...html.matchAll(/href=["'](https?:\/\/[^"']+)["']/g)].map(m => m[1].replace(/&amp;/g, '&'))
        .filter(x => !/\.(jpg|jpeg|png|webp)(\?|$)/i.test(x) && !/tiktok\.com\/@/i.test(x) && !/music|mp3/i.test(x) && x.indexOf(base) !== 0);
      if (!links.length) throw new Error(/captcha|challenge/i.test(html) ? 'captcha' : 'link nahi mila');
      return [...new Set(links)];
    }
  };
}

function buildSources() {
  return [
    sss('ssstik', 'https://ssstik.io'),
    sss('tiktokdownload', 'https://tiktokdownload.online')
  ];
}

async function tryLinks(links) {
  for (const l of links.slice(0, 3)) {
    try {
      const r = await jfetch(l, { redirect: 'follow', headers: { Referer: 'https://www.tiktok.com/' } }, 15000);
      if (!r.ok) continue;
      const type = (r.headers.get('content-type') || '').toLowerCase();
      const buf = Buffer.from(await r.arrayBuffer());
      if ((type.startsWith('video/') || type.includes('octet-stream')) && buf.length > 20000) return buf;
    } catch (e) {}
  }
  throw new Error('link bekaar');
}

async function runSource(s, url) {
  const l = await s.links(url);
  if (!l || !l.length) throw new Error('link nahi mila');
  return tryLinks(l);
}

async function fallbackDownload(url0) {
  const url = await resolveUrl(url0);
  const list = buildSources();
  const fails = [];
  try {
    return await Promise.any(list.map(async (s) => {
      try { return { buf: await runSource(s, url), meta: {}, via: s.n }; }
      catch (e) { fails.push(s.n + ': ' + String(e.message || e).slice(0, 35)); throw e; }
    }));
  } catch (e) {
    throw new Error('Fallback (' + list.length + ' sources) fail:\n' + fails.join('\n'));
  }
}

async function testAll(url0) {
  const url = await resolveUrl(url0);
  const list = buildSources();
  const res = await Promise.all(list.map(async (s) => {
    const t = Date.now();
    try {
      const l = await s.links(url);
      if (!l.length) throw new Error('link nahi mila');
      return '✅ ' + s.n + ' (' + l.length + ' link, ' + ((Date.now() - t) / 1000).toFixed(1) + 's)';
    } catch (e) { return '❌ ' + s.n + ': ' + String(e.message || e).slice(0, 40); }
  }));
  return res.join('\n');
}

module.exports = ({ cmd }) => {
  cmd('dltest', 'Downloader', 'Test all .dl download sources', async (c) => {
    const m = (c.text || '').match(/https?:\/\/\S+/);
    const url = m ? m[0] : TESTLINK;
    await c.reply('🔎 Sources test ho rahe hain...\n' + url);
    try { await c.reply('📋 *DL SOURCES*\n\n' + await testAll(url)); }
    catch (e) { await c.reply('❌ Test fail: ' + String(e.message || e).slice(0, 200)); }
  });
};
module.exports.fallbackDownload = fallbackDownload;
