const { execFile } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const sh = (cmd, args, t = 120000) => new Promise(res => execFile(cmd, args, { timeout: t, maxBuffer: 50 * 1024 * 1024 }, (e, o) => res(e ? null : o)));
const orig = (u) => u.replace(/\/\d+x\//, '/originals/');

async function boardPins(user, slug) {
  const r = await fetch(`https://widgets.pinterest.com/v3/pidgets/boards/${user}/${slug}/pins/`, { headers: { 'User-Agent': UA } });
  const j = await r.json();
  const pins = (j.data && j.data.pins) || [];
  return pins.map(p => ({ id: p.id, img: p.images ? (Object.values(p.images)[0] || {}).url : null }));
}

async function searchPins(q) {
  const r = await fetch(`https://www.pinterest.com/search/pins/?q=${encodeURIComponent(q)}`, { headers: { 'User-Agent': UA, 'Accept-Language': 'en-US,en;q=0.9' } });
  const h = await r.text();
  const ids = [...new Set([...h.matchAll(/\/pin\/(\d{6,})/g)].map(m => m[1]))];
  const imgs = [...new Set([...h.matchAll(/https:\/\/i\.pinimg\.com\/(?:\d+x|originals)\/[a-f0-9\/]+\.(?:jpg|png|webp)/g)].map(m => m[0]))];
  return ids.map((id, i) => ({ id, img: imgs[i] || null }));
}

async function dlVideo(url) {
  const f = path.join(os.tmpdir(), 'pin_' + Date.now() + '_' + Math.random().toString(36).slice(2) + '.mp4');
  await sh('yt-dlp', ['-f', 'mp4/best', '--no-playlist', '-o', f, url]);
  return fs.existsSync(f) ? f : null;
}

async function sendVideoFile(c, f) {
  await c.sock.sendMessage(c.from, { video: fs.readFileSync(f), mimetype: 'video/mp4' });
  try { fs.unlinkSync(f); } catch (e) {}
}

async function sendImg(c, u) {
  for (const x of [orig(u), u]) {
    try {
      const r = await fetch(x, { headers: { 'User-Agent': UA } });
      if (!r.ok) continue;
      await c.sock.sendMessage(c.from, { image: Buffer.from(await r.arrayBuffer()) });
      return true;
    } catch (e) {}
  }
  return false;
}

async function run(c, kind) {
  let args = (c.text || '').trim().split(/\s+/).filter(Boolean);
  let n = 5;
  if (args.length > 1 && /^\d+$/.test(args[args.length - 1])) n = Math.min(20, Math.max(1, parseInt(args.pop())));
  const input = args.join(' ');
  if (!input) return c.reply('Usage: pin link / board link / search [count]');
  try {
    if (/pin\.it\/|pinterest\.[a-z.]+\/pin\//i.test(input)) {
      await c.reply('⏳ Pin download ho raha hai...');
      const f = await dlVideo(input);
      if (f) { await sendVideoFile(c, f); return c.reply('✅ Video bhej di.'); }
      const r = await fetch(input, { headers: { 'User-Agent': UA }, redirect: 'follow' });
      const h = await r.text();
      const m = h.match(/property="og:image"\s+content="([^"]+)"/i) || h.match(/content="([^"]+)"\s+property="og:image"/i);
      if (m && await sendImg(c, m[1])) return c.reply('✅ Photo bhej di (ye pin video nahi thi).');
      return c.reply('❌ Is pin se kuch download nahi hua.');
    }
    await c.reply('⏳ Pinterest se la raha hun...');
    let pins = [];
    const b = input.match(/pinterest\.[a-z.]+\/([^\/?#\s]+)\/([^\/?#\s]+)/i);
    if (b && !['pin', 'search', 'ideas', 'today', 'videos'].includes(b[1].toLowerCase())) pins = await boardPins(b[1], b[2]);
    else pins = await searchPins(input);
    if (!pins.length) return c.reply('❌ Kuch nahi mila. Board public hona chahiye, board link try karo.');
    let sent = 0;
    if (kind === 'image') {
      for (const p of pins) {
        if (sent >= n) break;
        if (p.img && await sendImg(c, p.img)) { sent++; await sleep(2500); }
      }
    } else {
      let tries = 0;
      for (const p of pins) {
        if (sent >= n || tries >= n * 3) break;
        tries++;
        const f = await dlVideo('https://www.pinterest.com/pin/' + p.id + '/');
        if (f) { await sendVideoFile(c, f); sent++; await sleep(2500); }
      }
    }
    await c.reply(sent ? '✅ ' + sent + ' bhej diye.' : '❌ Is board/search me video nahi mili.');
  } catch (e) {
    await c.reply('❌ Error: ' + e.message);
  }
}

module.exports = ({ cmd }) => {
  cmd('pindp', 'AI Assistant', 'Pinterest photos/DPz', (c) => run(c, 'image'));
  cmd('pinvideo', 'AI Assistant', 'Pinterest videos', (c) => run(c, 'video'));
};
