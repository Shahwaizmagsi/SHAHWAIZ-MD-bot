const { execFile } = require('child_process');
const fs = require('fs'), path = require('path');
let cfg = {}; try { cfg = require('../../config.js'); } catch (e) {}
const OWNERS = [cfg.ownerNumber, cfg.OWNER_NUMBER].flat().filter(Boolean).map(x => String(x).replace(/\D/g, ''));
const DUA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36';

function isOwner(c) {
  const key = (c.msg && c.msg.key) || {};
  if (key.fromMe) return true;
  const s = String(key.participant || key.remoteJid || c.sender || '').split('@')[0].split(':')[0].replace(/\D/g, '');
  return !!s && OWNERS.includes(s);
}

const sh = (bin, args, t = 45000) => new Promise(res => execFile(bin, args, { timeout: t, maxBuffer: 20 * 1024 * 1024 }, (e, o, se) => res({ ok: !e, out: String(o || ''), err: String(se || (e && e.message) || '') })));
const tor = (u) => sh('curl', ['-sL', '-m', '40', '--socks5-hostname', '127.0.0.1:9050', '-A', DUA, '-H', 'Accept-Language: en-US,en;q=0.9', u], 50000);

async function timed(name, fn) {
  const t = Date.now();
  try {
    const r = await fn();
    return (r.ok ? '✅ ' : '❌ ') + name + ' (' + r.note + ', ' + ((Date.now() - t) / 1000).toFixed(1) + 's)';
  } catch (e) {
    return '❌ ' + name + ': ' + String(e.message).slice(0, 80);
  }
}

const countVideos = (h) => new Set([...h.matchAll(/\/videos\/[a-z0-9_%-]+-x[a-z0-9]+/gi)].map(m => m[0])).size;

module.exports = ({ cmd }) => {
  cmd('cmdtest', 'AI Assistant', 'Sab commands ka self-test', async (c) => {
    if (!isOwner(c)) return;
    await c.reply('🔎 Sab commands test ho rahe hain (1 minute lag sakta hai)...');
    const dir = __dirname;
    const board = (String(c.text || '').trim() || 'pinterest/official-news').split('/');

    const tests = [
      timed('tor', async () => { const r = await tor('https://check.torproject.org/api/ip'); return { ok: /"IsTor":true/.test(r.out), note: r.out ? 'IsTor check' : 'jawab nahi' }; }),
      timed('xhamster-search (.private)', async () => { const r = await tor('https://xhamster.com/search/test'); const n = countVideos(r.out); return { ok: n > 0, note: n + ' link, ' + r.out.length + ' bytes' }; }),
      timed('xhamster-newest (.privatelinks)', async () => { const r = await tor('https://xhamster.com/newest'); const n = countVideos(r.out); return { ok: n > 0, note: n + ' link' }; }),
      timed('pinterest-board (.pindp/.pinvideo)', async () => {
        const r = await fetch('https://widgets.pinterest.com/v3/pidgets/boards/' + board[0] + '/' + board[1] + '/pins/', { headers: { 'User-Agent': DUA }, signal: AbortSignal.timeout(25000) });
        const j = await r.json(); const n = ((j.data || {}).pins || []).length;
        return { ok: n > 0, note: board.join('/') + ': ' + n + ' pins' };
      }),
      timed('pinterest-search', async () => {
        const r = await fetch('https://www.pinterest.com/search/pins/?q=cat', { headers: { 'User-Agent': DUA }, signal: AbortSignal.timeout(25000) });
        const h = await r.text(); const n = new Set([...h.matchAll(/\/pin\/(\d{6,})/g)].map(m => m[1])).size;
        return { ok: n > 0, note: n + ' pins' };
      }),
      timed('youtube yt-dlp (.song)', async () => { const r = await sh('yt-dlp', ['--skip-download', '--print', 'title', 'https://www.youtube.com/watch?v=ZXfhXIDeo2E'], 70000); return { ok: r.ok && !!r.out.trim(), note: r.ok ? r.out.trim().slice(0, 30) : r.err.slice(-60) }; }),
      timed('ffmpeg', async () => { const r = await sh('ffmpeg', ['-version'], 15000); return { ok: r.ok, note: r.ok ? 'ok' : 'nahi mila' }; }),
    ];
    const res = await Promise.all(tests);

    const files = ['private.js', 'privatelinks.js', 'autoprivate.js', 'pinterest.js', 'dl.js', 'dlsources.js'];
    const fr = [];
    for (const f of files) {
      const p = path.join(dir, f);
      if (!fs.existsSync(p)) { fr.push('⚪ ' + f + ' (file nahi hai)'); continue; }
      const r = await sh(process.execPath, ['--check', p], 20000);
      fr.push((r.ok ? '✅ ' : '❌ ') + f + (r.ok ? '' : ': ' + r.err.split('\n')[0].slice(0, 60)));
    }

    await c.reply('📋 *COMMAND SELF-TEST*\n\n' + res.join('\n') + '\n\n📁 *Files*\n' + fr.join('\n') + '\n\n_Pinterest board badalna ho to:_ .cmdtest user/board');
  });
};
