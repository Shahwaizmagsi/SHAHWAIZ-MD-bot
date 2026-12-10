const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');

const UA = 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36';
const TMPD = path.join(process.cwd(), 'tmp_dl');
const TESTLINK = 'https://www.tiktok.com/@scout2015/video/6718335390845095173';

function jfetch(url, opts = {}, ms = 12000) {
  return fetch(url, { ...opts, headers: { 'User-Agent': UA, ...(opts.headers || {}) }, signal: AbortSignal.timeout(ms) });
}

async function getJson(url, opts, ms) {
  const r = await jfetch(url, opts, ms);
  const t = await r.text();
  try { return JSON.parse(t); }
  catch (e) { throw new Error(t.trim().startsWith('<') ? 'bot-check/html' : 'json nahi'); }
}

function collect(o, out = [], key = '') {
  if (!o) return out;
  if (typeof o === 'string') { if (/^https?:\/\//.test(o)) out.push({ url: o, key }); }
  else if (Array.isArray(o)) o.forEach(x => collect(x, out, key));
  else if (typeof o === 'object') for (const k of Object.keys(o)) collect(o[k], out, k.toLowerCase());
  return out;
}

function rank(c) {
  let s = 5;
  if (/\.mp4|video/.test(c.url) || /video|hd|nowm|nowatermark|play|download/.test(c.key)) s = 1;
  if (/thumb|cover|avatar|music|audio|image|icon|origin_cover|dynamic/.test(c.key) || /\.(jpg|jpeg|png|webp|mp3|gif)(\?|$)/.test(c.url)) s = 9;
  return s;
}

const fromJson = (j) => [...new Set(collect(j).filter(c => rank(c) < 9).sort((a, b) => rank(a) - rank(b)).map(c => c.url))];

async function resolveUrl(u) {
  if (!/tiktok\.com/i.test(u) || /\/video\/\d+/.test(u)) return u;
  try {
    const r = await jfetch(u, { redirect: 'follow' }, 10000);
    const m = r.url.match(/tiktok\.com\/@([^\/?]+)\/video\/(\d+)/i);
    return m ? 'https://www.tiktok.com/@' + m[1] + '/video/' + m[2] : u;
  } catch (e) { return u; }
}

function ytdl(url, extra = []) {
  return new Promise((resolve, reject) => {
    fs.mkdirSync(TMPD, { recursive: true });
    const id = 'fb_' + Date.now() + Math.floor(Math.random() * 999);
    const args = ['-f', 'bv*[height<=720][ext=mp4]+ba[ext=m4a]/b[ext=mp4]/bv*[height<=720]+ba/b', '--merge-output-format', 'mp4', '--js-runtimes', 'node', '--remote-components', 'ejs:github', '--no-playlist', '--no-warnings', '--socket-timeout', '20', '--retries', '2',
      '--max-filesize', '90M', ...extra, '--user-agent', UA, '-o', path.join(TMPD, id + '.%(ext)s'), url];
    execFile('yt-dlp', args, { timeout: 90000, maxBuffer: 20 * 1024 * 1024 }, (err, out, errout) => {
      const f = fs.readdirSync(TMPD).find(x => x.startsWith(id));
      if (!f) {
        const line = String(errout || '').split('\n').filter(x => /ERROR/i.test(x)).pop() || '';
        return reject(new Error(line.replace(/^ERROR:\s*/i, '').slice(0, 60) || 'yt-dlp fail'));
      }
      const p = path.join(TMPD, f);
      const b = fs.readFileSync(p);
      try { fs.unlinkSync(p); } catch (e) {}
      resolve(b);
    });
  });
}

const enc = encodeURIComponent;
const G = (n, tpl, tt) => ({ n, tt, links: async (u) => fromJson(await getJson(tpl.split('{u}').join(enc(u)))) });
const absTw = (x) => (x.startsWith('http') ? x : 'https://www.tikwm.com' + x);

function sss(n, base) {
  return {
    n, tt: true,
    links: async (u) => {
      const page = await (await jfetch(base + '/', {}, 12000)).text();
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
      }, 15000);
      const html = await r.text();
      const links = [...html.matchAll(/href=["'](https?:\/\/[^"']+)["']/g)].map(m => m[1].replace(/&amp;/g, '&'))
        .filter(x => !/\.(jpg|jpeg|png|webp)(\?|$)/i.test(x) && !/tiktok\.com\/@/i.test(x) && !/music|mp3/i.test(x) && x.indexOf(base) !== 0);
      if (!links.length) throw new Error(/captcha|challenge/i.test(html) ? 'captcha' : 'link nahi mila');
      return [...new Set(links)];
    }
  };
}

function buildSources() {
  const S = [];
  S.push({
    n: 'tikwm-post', tt: true,
    links: async (u) => {
      const j = await getJson('https://www.tikwm.com/api/', {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: 'hd=1&url=' + enc(u)
      }, 15000);
      if (!j.data) throw new Error(j.msg || 'no data');
      return [j.data.hdplay, j.data.play].filter(Boolean).map(absTw);
    }
  });
  S.push({
    n: 'lovetik', tt: true,
    links: async (u) => fromJson(await getJson('https://lovetik.com/api/ajax/search', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: 'query=' + enc(u)
    }, 15000))
  });
  S.push(G('siputzx-aio', 'https://api.siputzx.my.id/api/aiodownloader?url={u}', false));
  try {
    const f = path.join(process.cwd(), 'cobalt.txt');
    if (fs.existsSync(f)) {
      fs.readFileSync(f, 'utf8').split('\n').map(x => x.trim()).filter(x => /^https?:\/\//.test(x)).forEach((base, i) => {
        S.push({
          n: 'cobalt' + (i + 1), tt: false,
          links: async (u) => {
            const j = await getJson(base, {
              method: 'POST',
              headers: { 'content-type': 'application/json', accept: 'application/json' },
              body: JSON.stringify({ url: u })
            }, 15000);
            if (!j.url) throw new Error(j.status || 'no url');
            return [j.url];
          }
        });
      });
    }
  } catch (e) {}
  S.splice(1, 0, sss('ssstik', 'https://ssstik.io'), sss('tiktokdownload', 'https://tiktokdownload.online'));
  S.push({ n: 'ytdlp-geoUS', tt: false, buf: (u) => ytdl(u, ['--geo-bypass-country', 'US']) });
  S.push({ n: 'ytdlp-geoGB', tt: false, buf: (u) => ytdl(u, ['--geo-bypass-country', 'GB']) });
  S.push({ n: 'ytdlp-host2', tt: false, buf: (u) => ytdl(u, ['--extractor-args', 'tiktok:api_hostname=api16-normal-c-useast1a.tiktokv.com']) });
  return S;
}

async function tryLinks(links) {
  for (const l of links.slice(0, 4)) {
    try {
      const r = await jfetch(l, { redirect: 'follow', headers: { Referer: 'https://www.tiktok.com/' } }, 40000);
      if (!r.ok) continue;
      const type = (r.headers.get('content-type') || '').toLowerCase();
      const buf = Buffer.from(await r.arrayBuffer());
      if ((type.startsWith('video/') || type.includes('octet-stream')) && buf.length > 20000) return buf;
    } catch (e) {}
  }
  throw new Error('link bekaar');
}

async function runSource(s, url) {
  if (s.buf) return s.buf(url);
  const l = await s.links(url);
  if (!l || !l.length) throw new Error('link nahi mila');
  return tryLinks(l);
}

async function fallbackDownload(url0) {
  const url = await resolveUrl(url0);
  const tt = /tiktok\.com/i.test(url);
  const list = buildSources().filter(s => tt || !s.tt);
  const fails = [];
  for (let i = 0; i < list.length; i += 3) {
    const batch = list.slice(i, i + 3);
    try {
      return await Promise.any(batch.map(async (s) => {
        try { return { buf: await runSource(s, url), meta: {}, via: s.n }; }
        catch (e) { fails.push(s.n + ': ' + String(e.message || e).slice(0, 35)); throw e; }
      }));
    } catch (e) {}
  }
  throw new Error('Fallback (' + list.length + ' sources) fail:\n' + fails.join('\n'));
}

async function testAll(url0) {
  const url = await resolveUrl(url0);
  const tt = /tiktok\.com/i.test(url);
  const list = buildSources().filter(s => tt || !s.tt);
  const out = [];
  for (let i = 0; i < list.length; i += 4) {
    const res = await Promise.all(list.slice(i, i + 4).map(async (s) => {
      if (s.buf) return '⚪ ' + s.n + ': yt-dlp, .dl se test hota hai';
      const t = Date.now();
      try {
        const l = await s.links(url);
        if (!l.length) throw new Error('link nahi mila');
        return '✅ ' + s.n + ' (' + l.length + ' link, ' + ((Date.now() - t) / 1000).toFixed(1) + 's)';
      } catch (e) { return '❌ ' + s.n + ': ' + String(e.message || e).slice(0, 40); }
    }));
    out.push(...res);
  }
  return out.join('\n');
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
