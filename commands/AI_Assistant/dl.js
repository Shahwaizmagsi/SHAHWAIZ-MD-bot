const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');

const TMP = path.join(process.cwd(), 'tmp_dl');
const UA = 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Mobile Safari/537.36';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// ───────── Helpers ─────────
async function getJson(url, ms = 15000) {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), ms);
  try {
    const r = await fetch(url, { signal: ac.signal, headers: { 'User-Agent': UA } });
    return await r.json();
  } finally { clearTimeout(t); }
}

async function getBuf(url, ms = 90000) {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), ms);
  try {
    const r = await fetch(url, { signal: ac.signal, headers: { 'User-Agent': UA }, redirect: 'follow' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const type = (r.headers.get('content-type') || '').toLowerCase();
    const buf = Buffer.from(await r.arrayBuffer());
    return { buf, type };
  } finally { clearTimeout(t); }
}

// Chhota link (vt.tiktok.com etc.) -> poora link
async function resolveUrl(u) {
  if (!/vt\.tiktok\.com|vm\.tiktok\.com|tiktok\.com\/t\//i.test(u)) return u;
  try {
    const ac = new AbortController();
    const t = setTimeout(() => ac.abort(), 10000);
    const r = await fetch(u, { signal: ac.signal, headers: { 'User-Agent': UA }, redirect: 'follow' });
    clearTimeout(t);
    const full = (r.url || u).split('?')[0];
    if (/\/login|\/video\/|\/photo\//i.test(full) && !/\/login/i.test(full)) return full;
    return u;
  } catch (e) { return u; }
}

// tikwm free limit 1 request/sec hai, is liye retry
async function tikwm(url) {
  let last = null;
  for (let i = 0; i < 3; i++) {
    try {
      const j = await getJson('https://www.tikwm.com/api/?hd=1&url=' + encodeURIComponent(url));
      last = j;
      if (j && j.data && (j.data.play || j.data.hdplay)) return j;
    } catch (e) {}
    await sleep(1600);
  }
  return last;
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
  if (/thumb|cover|avatar|music|audio|image|icon/.test(c.key) || /\.(jpg|jpeg|png|webp|mp3)(\?|$)/.test(c.url)) s = 9;
  return s;
}

function platformOf(u) {
  const list = [[/tiktok/i, 'TikTok'], [/facebook|fb\.watch|fb\.com/i, 'Facebook'], [/instagram/i, 'Instagram'],
    [/likee/i, 'Likee'], [/snapchat/i, 'Snapchat'], [/pinterest|pin\.it/i, 'Pinterest'],
    [/youtu/i, 'YouTube'], [/twitter|x\.com/i, 'Twitter']];
  for (const [re, name] of list) if (re.test(u)) return name;
  return 'Video';
}

function ago(ts) {
  if (!ts) return 'N/A';
  const s = Math.max(0, (Date.now() - ts) / 1000);
  const units = [['y', 31536000], ['mo', 2592000], ['d', 86400], ['h', 3600], ['m', 60]];
  for (const [n, v] of units) if (s >= v) return Math.floor(s / v) + n + ' ago';
  return 'Just now';
}

function dur(s) {
  if (s === undefined || s === null || isNaN(s)) return 'N/A';
  s = Math.round(s);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  const p = n => String(n).padStart(2, '0');
  return h ? h + ':' + p(m) + ':' + p(x) : m + ':' + p(x);
}

function clean(t, max = 150) {
  t = String(t || '').replace(/[*_~`]/g, '').replace(/\s+/g, ' ').trim();
  if (!t) return 'N/A';
  return t.length > max ? t.slice(0, max) + '...' : t;
}

// ───────── Design boxes ─────────
function boxFetching(platform) {
  return [
    '┏━━━━━━━━━━━━━━━━━━━━━━┓',
    '   👑 *👑 𝐒𝐇𝐀𝐇𝐖𝐀𝐈𝐙-𝐌𝐃 𝐁𝐎𝐓 👑* 👑',
    '┗━━━━━━━━━━━━━━━━━━━━━━┛',
    '',
    '╭─「 ⚡ *𝐒𝐘𝐒𝐓𝐄𝐌 𝐅𝐀𝐒𝐓* 」─╮',
    '│ ',
    '│ 📶 *𝐒𝐭𝐚𝐭𝐮𝐬:* Ultra Fast 🔥',
    '│ 👑 *𝐎𝐰𝐧𝐞𝐫:* 𝐒𝐇𝐀𝐇𝐖𝐀𝐈𝐙 𝐁𝐇𝐀𝐈𝐈',
    '│ 🫰 Fetching ' + platform + (platform === 'TikTok' ? ' (No Watermark)' : '') + ' 🎵 🔍',
    '╰───────────────────╯',
  ].join('\n');
}

function bar(p) {
  const n = Math.max(0, Math.min(10, Math.round(p / 10)));
  return '█'.repeat(n) + '░'.repeat(10 - n);
}

function boxProgress(p, failed) {
  return [
    '╭─「 📊 *𝐃𝐎𝐖𝐍𝐋𝐎𝐀𝐃 𝐏𝐑𝐎𝐆𝐑𝐄𝐒𝐒* 」─╮',
    '│',
    '│ ⏳ [' + bar(p) + '] *' + p + '%*',
    '│ 🚀 *𝐒𝐭𝐚𝐭𝐮𝐬:* ' + (failed ? 'Failed ❌' : (p >= 100 ? 'Ready! 100% ✅' : 'Downloading... 🔄')),
    '╰────────────────────────╯',
  ].join('\n');
}

function boxCaption(platform, m) {
  return [
    '┏━━━━━━━━━━━━━━━━━━━━━━━━┓',
    '   👑 *𝐒𝐇𝐀𝐇𝐖𝐀𝐈𝐙-𝐌𝐃 𝐁𝐎𝐓* 👑',
    '┗━━━━━━━━━━━━━━━━━━━━━━━━┛',
    '',
    '╭─「 🎬 *𝐕𝐈𝐃𝐄𝐎 𝐃𝐄𝐓𝐀𝐈𝐋𝐒* 」─╮',
    '│',
    '│ 🎵 *𝐒𝐨𝐧𝐠 / 𝐓𝐢𝐭𝐥𝐞:* ' + clean(m.title),
    '│ 🎤 *𝐒𝐢𝐧𝐠𝐞𝐫 / 𝐂𝐡𝐚𝐧𝐧𝐞𝐥:* ' + clean(m.author, 60),
    '│ 📅 *' + platform + ' 𝐔𝐩𝐥𝐨𝐚𝐝:* ' + ago(m.ts),
    '│ ⏱️ *𝐃𝐮𝐫𝐚𝐭𝐢𝐨𝐧:* ' + dur(m.duration),
    '│ 👁️ *𝐕𝐢𝐞𝐰𝐬:* ' + (typeof m.views === 'number' ? m.views.toLocaleString('en-US') : 'N/A'),
    '│',
    '╰────────────────────────╯',
    '',
    '╭─「 ⚡ *𝐁𝐎𝐓 𝐈𝐍𝐅𝐎* 」─╮',
    '│',
    '│ 👑 *𝐎𝐰𝐧𝐞𝐫:* 𝐒𝐇𝐀𝐇𝐖𝐀𝐈𝐙 𝐁𝐇𝐀𝐈𝐈 🔥',
    '│ 🤖 *𝐁𝐨𝐭:* 𝐒𝐇𝐀𝐇𝐖𝐀𝐈𝐙-𝐌𝐃 𝐁𝐎𝐓 🚀',
    '│ ✨ *𝐐𝐮𝐚𝐥𝐢𝐭𝐲:* Ultra Fast HD 💎',
    '│',
    '╰────────────────────────╯',
  ].join('\n');
}

// ───────── Sources ─────────
const SOURCES = [
  async (u) => {
    const j = await getJson('https://api.siputzx.my.id/api/aiodownloader?url=' + encodeURIComponent(u));
    return collect(j).filter(c => rank(c) < 9).sort((a, b) => rank(a) - rank(b)).map(c => c.url);
  },
  async (u) => {
    const j = await getJson('https://api.ryzendesu.vip/api/downloader/aiodown?url=' + encodeURIComponent(u));
    return collect(j).filter(c => rank(c) < 9).sort((a, b) => rank(a) - rank(b)).map(c => c.url);
  },
];

function runYtdlp(bin, pre, args) {
  return new Promise((resolve) => {
    execFile(bin, [...pre, ...args], { timeout: 120000, maxBuffer: 30 * 1024 * 1024 }, (err, out, errout) => {
      resolve({ err, out, errout });
    });
  });
}

function ytError(r) {
  const lines = String(r.errout || '').split('\n').filter(x => /ERROR/i.test(x));
  const line = lines.pop();
  if (line) return line.replace(/^ERROR:\s*/i, '').replace(/;?\s*please report this issue.*$/i, '').trim();
  if (r.err && r.err.killed) return 'Timeout (net slow)';
  return 'yt-dlp fail ho gaya';
}

async function ytdlpDownload(url) {
  const id = 'dl_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
  const args = ['-f', 'bv*[height<=720][ext=mp4]+ba[ext=m4a]/b[ext=mp4]/bv*[height<=720]+ba/b', '--merge-output-format', 'mp4', '--js-runtimes', 'node', '--remote-components', 'ejs:github', '--no-playlist', '--no-warnings',
    '--socket-timeout', '30', '--retries', '3', '--max-filesize', '95M',
    '--user-agent', UA, '-o', path.join(TMP, id + '.%(ext)s'), url];
  let r = await runYtdlp('yt-dlp', [], args);
  let f = fs.readdirSync(TMP).find(x => x.startsWith(id));
  if (!f) {
    const r2 = await runYtdlp('python', ['-m', 'yt_dlp'], args);
    f = fs.readdirSync(TMP).find(x => x.startsWith(id));
    if (!f && String(r2.errout || '').includes('ERROR')) r = r2;
  }
  if (!f) throw new Error(ytError(r));
  const p = path.join(TMP, f);
  const buf = fs.readFileSync(p);
  try { fs.unlinkSync(p); } catch (e) {}
  return buf;
}

async function ytMeta(url) {
  const args = ['--dump-single-json', '--no-playlist', '--no-warnings', '--skip-download', '--socket-timeout', '20', url];
  let r = await runYtdlp('yt-dlp', [], args);
  if (!r.out) r = await runYtdlp('python', ['-m', 'yt_dlp'], args);
  const j = JSON.parse(r.out);
  let ts = j.timestamp ? j.timestamp * 1000 : null;
  if (!ts && /^\d{8}$/.test(j.upload_date || '')) {
    const d = j.upload_date;
    ts = Date.UTC(+d.slice(0, 4), +d.slice(4, 6) - 1, +d.slice(6, 8));
  }
  return { title: j.title || j.description, author: j.channel || j.uploader || j.uploader_id, ts, duration: j.duration, views: j.view_count };
}

async function fetchVideoMain(url0) {
  const url = await resolveUrl(url0);
  const isTT = /tiktok\.com/i.test(url);
  const twP = isTT ? tikwm(url).catch(() => null) : Promise.resolve(null);
  const metaP = isTT ? Promise.resolve(null) : ytMeta(url).catch(() => null);

  const twLinks = twP.then(j => {
    const d = j && j.data;
    if (!d) return [];
    return [d.play, d.hdplay].filter(Boolean).map(x => (x.startsWith('http') ? x : 'https://www.tikwm.com' + x));
  });

  const res = await Promise.allSettled([twLinks, ...SOURCES.map(fn => fn(url))]);
  const cands = [];
  for (const r of res) if (r.status === 'fulfilled') for (const x of r.value) if (!cands.includes(x)) cands.push(x);

  let buf = null;
  for (const link of cands.slice(0, 6)) {
    try {
      const got = await getBuf(link);
      const ok = got.type.startsWith('video/') || (got.type.includes('octet-stream') && got.buf.length > 50000);
      if (ok && got.buf.length > 20000) { buf = got.buf; break; }
    } catch (e) {}
  }
  if (!buf) {
    try { buf = await ytdlpDownload(url); }
    catch (e) {
      const tw = await twP;
      const twMsg = isTT && tw ? (tw.msg || 'no data') : '';
      throw new Error((twMsg ? 'API: ' + twMsg + ' | ' : '') + 'yt-dlp: ' + e.message);
    }
  }

  let meta = {};
  if (isTT) {
    const d = ((await twP) || {}).data;
    if (d) meta = {
      title: d.title,
      author: d.author && (d.author.nickname || d.author.unique_id),
      ts: d.create_time ? d.create_time * 1000 : null,
      duration: d.duration,
      views: d.play_count,
    };
  } else {
    meta = (await metaP) || {};
  }
  return { buf, meta };
}

const dlsrc = require('./dlsources.js');
async function fetchVideo(url0) {
  try { return await fetchVideoMain(url0); }
  catch (e1) {
    try {
      const r = await dlsrc.fallbackDownload(url0);
      console.log('DL fallback ok via', r.via);
      return { buf: r.buf, meta: r.meta || {} };
    } catch (e2) {
      throw new Error(String(e1.message || e1).slice(0, 100) + '\n' + String(e2.message || e2));
    }
  }
}

// ───────── Command ─────────
function fixVideo(buf) {
  return new Promise((resolve) => {
    const id = 'fx_' + Date.now();
    const inp = path.join(TMP, id + '_in.mp4');
    const out = path.join(TMP, id + '_out.mp4');
    const done = (b) => {
      try { fs.unlinkSync(inp); } catch (e) {}
      try { fs.unlinkSync(out); } catch (e) {}
      resolve(b);
    };
    try { fs.writeFileSync(inp, buf); } catch (e) { return resolve(buf); }
    execFile('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=codec_name:format=duration', '-of', 'csv=p=0', inp], { timeout: 20000 }, (e, o) => {
      const lines = String(o || '').trim().split('\n').map(x => x.trim()).filter(Boolean);
      const codec = lines.find(x => /^[a-z]/i.test(x)) || '';
      const secs = parseFloat(lines.find(x => /^\d+(\.\d+)?$/.test(x)));
      const ok = buf.length <= 45 * 1048576;
      let args;
      if (codec === 'h264' && ok) {
        args = ['-y', '-i', inp, '-c', 'copy', '-movflags', '+faststart', out];
      } else {
        const d = secs > 0 ? secs : 90;
        const vk = Math.max(400, Math.min(3000, Math.floor((20 * 8192) / d - 96)));
        args = ['-y', '-i', inp, '-c:v', 'libx264', '-preset', 'ultrafast', '-b:v', vk + 'k', '-maxrate', vk + 'k', '-bufsize', (vk * 2) + 'k',
          '-vf', "scale='min(720,iw)':-2", '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', out];
      }
      execFile('ffmpeg', args, { timeout: 240000 }, (err) => {
        try {
          const b = fs.readFileSync(out);
          if (!err && b.length > 20000) return done(b);
        } catch (e2) {}
        done(buf);
      });
    });
  });
}

module.exports = ({ cmd }) => {
  cmd('dl', 'Downloader', 'Universal video downloader: TikTok, FB, IG, Likee, Snapchat, Pinterest etc.', async (c) => {
    if (!fs.existsSync(TMP)) fs.mkdirSync(TMP, { recursive: true });
    const m = (c.text || '').match(/https?:\/\/\S+/);
    if (!m) return c.reply('❌ Link do.\nMisal: *.dl https://vt.tiktok.com/xxxx*');
    const url = m[0];
    const platform = platformOf(url);
    await c.reply(boxFetching(platform));

    let timer, sent = null, pct = 0, finished = false;
    const edit = async (p, failed) => {
      if (finished && p < 100 && !failed) return;
      if (p >= 100) finished = true;
      if (!sent || (finished && p < 100 && !failed)) return;
      try { await c.sock.sendMessage(c.from, { text: boxProgress(p, failed), edit: sent.key }); } catch (e) {}
    };
    try {
      sent = await c.sock.sendMessage(c.from, { text: boxProgress(0) }, { quoted: c.msg });
      let busy = false;
      timer = setInterval(async () => {
        if (busy || pct >= 98) return; busy = true; pct += pct < 90 ? 10 : 1;
        await edit(pct);
        busy = false;
      }, 1500);

      let { buf, meta } = await fetchVideo(url);
      buf = await fixVideo(buf);
      clearInterval(timer);
      finished = true;
      await new Promise(r => setTimeout(r, 1800));
      const mb = buf.length / 1048576;
      if (mb > 95) { await edit(pct, true); return c.reply('❌ Video bohat bari hai (' + mb.toFixed(0) + 'MB).'); }
      await edit(100);

      const caption = boxCaption(platform, meta);
      if (false) {
        await c.sock.sendMessage(c.from, { document: buf, mimetype: 'video/mp4', fileName: 'video.mp4', caption }, { quoted: c.msg });
      } else {
        await c.sock.sendMessage(c.from, { video: buf, mimetype: 'video/mp4', caption }, { quoted: c.msg });
      }
    } catch (e) {
      clearInterval(timer);
      await edit(pct, true);
      await c.reply('❌ Download nahi hui.\n_' + String(e.message || e).slice(0, 900) + '_');
    }
  });
};
