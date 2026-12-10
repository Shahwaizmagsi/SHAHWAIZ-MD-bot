const { execFile } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

// ===== TV WEBSITE KA URL (sed command se set hoga) =====
const SITE_URL = 'https://xhamster.com/';
// =======================================================

let cfg = {};
try { cfg = require('../../config.js'); } catch (e) {}
const OWNERS = [cfg.ownerNumber, cfg.OWNER_NUMBER].flat().filter(Boolean).map(x => String(x).replace(/\D/g, ''));
const UA = 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36';
const FILLER = /\b(mujhe|muje|koi|ek|1|achi|acchi|achhi|si|sa|chahiye|chaye|chahie|do|de|bhejo|send|best|please|plz)\b/gi;

function isOwner(c) {
  const key = (c.msg && c.msg.key) || {};
  if (key.fromMe) return true;
  const s = String(key.participant || key.remoteJid || c.sender || '').split('@')[0].split(':')[0].replace(/\D/g, '');
  return !!s && OWNERS.includes(s);
}

function run(bin, args) {
  return new Promise((res, rej) => {
    execFile(bin, args, { timeout: 600000, maxBuffer: 1024 * 1024 * 50 }, (e, so, se) => e ? rej(new Error((se || e.message).toString().slice(-300))) : res(so));
  });
}

const PX = (u) => /youtube|youtu\.be/.test(u) ? [] : ['--proxy', 'socks5://127.0.0.1:9050'];
try { require('child_process').spawn('tor', ['-f', process.env.HOME + '/mytorrc'], { detached: true, stdio: 'ignore' }).unref(); } catch (e) {}
async function getHtml(url) {
  try { return await getHtmlDirect(url); } catch (e) { return await run('curl', ['-sS', '-m', '40', '-L', '--socks5-hostname', '127.0.0.1:9050', '-A', UA, url]); }
}
async function getHtmlDirect(url) {
  const r = await fetch(url, { headers: { 'User-Agent': UA }, redirect: 'follow', signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return await r.text();
}

function clean(s) { return s.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&quot;/g, "'").replace(/\s+/g, ' ').trim(); }

function mediaIn(html, base) {
  const out = new Set();
  let m;
  const re = /(https?:\\?\/\\?\/[^\s"'<>\\]+?\.(?:mp4|m3u8|webm)[^\s"'<>\\]*)/gi;
  while ((m = re.exec(html))) out.add(m[1].replace(/\\\//g, '/'));
  const re2 = /(?:src|file|source)["']?\s*[:=]\s*["'](\/[^"']+\.(?:mp4|m3u8|webm)[^"']*)["']/gi;
  while ((m = re2.exec(html))) { try { out.add(new URL(m[1], base).href); } catch (e) {} }
  return [...out];
}

const XH_MAX = 480; // quality: 240 / 360 / 480 / 720
async function xhDownload(url) {
  const DUA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36';
  const html = await run('curl', ['-sS', '-m', '45', '-L', '--socks5-hostname', '127.0.0.1:9050', '-A', DUA, '-H', 'Accept-Language: en-US,en;q=0.9', url]);
  const m = html.match(/https:[^"'\s]*_TPL_[^"'\s]*/);
  if (!m) throw new Error('page me video link nahi mila (video hat gayi ya site badli)');
  const tpl = m[0].replace(/\\/g, '');
  const qs = [...tpl.matchAll(/:(\d+)p/g)].map(x => +x[1]).sort((a, b) => a - b);
  const q = qs.filter(x => x <= XH_MAX).pop() || qs[0] || 480;
  const m3u8 = tpl.replace('_TPL_', q + 'p');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pv-'));
  const raw = path.join(dir, 'raw.mp4'); const fin = path.join(dir, 'final.mp4');
  let last = '';
  for (const px of [[], ['--proxy', 'socks5h://127.0.0.1:9050']]) {
    try {
      await run('yt-dlp', [...px, '--no-warnings', '--socket-timeout', '20', '--retries', '2', '--fragment-retries', '5', '--add-header', 'User-Agent:' + DUA, '--add-header', 'Referer:https://xhamster.com/', '-o', raw, m3u8]);
      if (fs.existsSync(raw) && fs.statSync(raw).size > 10000) break;
    } catch (e) { last = e.message; }
  }
  if (!(fs.existsSync(raw) && fs.statSync(raw).size > 10000)) { fs.rmSync(dir, { recursive: true, force: true }); throw new Error('CDN se download nahi hui: ' + last.slice(-150)); }
  try { await run('ffmpeg', ['-y', '-i', raw, '-c', 'copy', '-movflags', '+faststart', fin]); } catch (e) { fs.copyFileSync(raw, fin); }
  return { file: fin, dir };
}

async function download(url) {
  if (/xhamster/i.test(url)) return xhDownload(url);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pv-'));
  const raw = path.join(dir, 'raw.mp4');
  const fin = path.join(dir, 'final.mp4');
  let ok = false;
  try {
    await run('yt-dlp', [...PX(url), '-f', 'bv*[height<=720]+ba/b[height<=720]/b', '--merge-output-format', 'mp4', '--no-playlist', '--no-warnings', '--add-header', 'User-Agent:' + UA, '-o', raw, url]);
    if (fs.existsSync(raw)) ok = true;
  } catch (e) {}
  if (!ok) {
    let media = [];
    if (/\.(mp4|m3u8|webm)(\?|$)/i.test(url)) media = [url];
    else { try { media = mediaIn(await getHtml(url), url); } catch (e) {} }
    for (const mu of media) {
      try {
        await run('ffmpeg', ['-y', '-user_agent', UA, '-i', mu, '-c', 'copy', '-bsf:a', 'aac_adtstoasc', raw]);
        if (fs.existsSync(raw) && fs.statSync(raw).size > 10000) { ok = true; break; }
      } catch (e) {}
    }
  }
  if (!ok) { fs.rmSync(dir, { recursive: true, force: true }); throw new Error('download nahi hui'); }
  try { await run('ffmpeg', ['-y', '-i', raw, '-c', 'copy', '-movflags', '+faststart', fin]); }
  catch (e) { fs.copyFileSync(raw, fin); }
  return { file: fin, dir };
}

// Website ke andar search
async function searchSite(q) {
  const slug = encodeURIComponent(q.trim()).replace(/%20/g, '+');
  const DUA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36';
  const html = await run('curl', ['-sS', '-m', '45', '-L', '--socks5-hostname', '127.0.0.1:9050', '-A', DUA, '-H', 'Accept-Language: en-US,en;q=0.9', 'https://xhamster.com/search/' + slug]);
  const seen = new Set(); const items = [];
  for (const m of html.matchAll(/\/videos\/([a-z0-9_%-]+-x[a-z0-9]+)/gi)) {
    if (seen.has(m[1])) continue;
    seen.add(m[1]);
    let t = m[1]; try { t = decodeURIComponent(t); } catch (e) {}
    items.push({ url: 'https://xhamster.com/videos/' + m[1], title: t.replace(/-x[a-z0-9]+$/i, '').replace(/-/g, ' ').slice(0, 80) });
  }
  return items.slice(0, 8);
}

// YouTube fallback
async function searchYT(q) {
  try {
    const out = await run('yt-dlp', ['--flat-playlist', '--no-warnings', '--print', '%(webpage_url)s\t%(title)s', 'ytsearch8:' + q]);
    return out.split('\n').filter(Boolean).map(l => { const [url, ...t] = l.split('\t'); return { url, title: t.join(' ').slice(0, 80) }; });
  } catch (e) { global.__ytErr = String(e.message).slice(0, 200); return []; }
}

function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

module.exports = ({ cmd }) => {
  cmd('private', 'Private', 'Owner only private video downloader', async (c) => {
    try {
      if (!isOwner(c)) return c.reply('🔒 Ye command sirf owner ke liye hai.');
      const arg = String(c.text || '').trim();
      if (!arg) return c.reply('Use:\n.private <video link>\n.private <naat ka naam>\n.private mujhe achi si naat chahiye');

      // 1) Link
      if (/^https?:\/\//i.test(arg)) {
        await c.reply('⏳ Download ho rahi hai...');
        const r = await download(arg.split(/\s+/)[0]);
        await c.sock.sendMessage(c.from, { video: { url: r.file }, mimetype: 'video/mp4', caption: '🔒 Private' }, { quoted: c.msg });
        fs.rmSync(r.dir, { recursive: true, force: true });
        return;
      }

      // 2) Naam / search
      let q = arg.replace(FILLER, ' ').replace(/\s+/g, ' ').trim();
      const generic = !q || /^(naat|naats|naat sharif|naat shareef)$/i.test(q);
      if (!q) q = 'naat';
      await c.reply('🔎 Dhoond raha hoon: ' + q + ' ...');

      q = arg;
      let list = [];
      try { list = await searchSite(q); } catch (e) { return c.reply('❌ TV site se search nahi hui: ' + String(e.message).slice(0, 120)); }
      const source = 'TV';
      if (!list.length) return c.reply('❌ TV par is naam se kuch nahi mila. Doosra naam likho.');
      if (generic) list = shuffle(list);

      let sent = false, lastErr = '';
      for (const it of list.slice(0, 3)) {
        try {
          const r = await download(it.url);
          await c.sock.sendMessage(c.from, { video: { url: r.file }, mimetype: 'video/mp4', caption: '🔒 ' + it.title + '\n📺 ' + source }, { quoted: c.msg });
          fs.rmSync(r.dir, { recursive: true, force: true });
          sent = true; break;
        } catch (e) { lastErr = e.message; }
      }
      if (!sent) return c.reply('❌ Video download nahi ho saki. ' + lastErr);
    } catch (e) {
      return c.reply('❌ Error: ' + (e.message || e));
    }
  });
};
