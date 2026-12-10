const { execFile } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

let cfg = {};
try { cfg = require('../../config.js'); } catch (e) {}
const OWNERS = [cfg.ownerNumber, cfg.OWNER_NUMBER].flat().filter(Boolean).map(x => String(x).replace(/\D/g, ''));
const UA = 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36';
const SEEN_FILE = path.join(process.env.HOME || '.', 'SHAHWAIZ-MD-bot', 'private_seen.json');
const DELAY = 20000; // har video ke beech 20 second
const active = {};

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

function clean(s) { return s.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&quot;/g, "'").replace(/\s+/g, ' ').trim(); }
function loadSeen() { try { return JSON.parse(fs.readFileSync(SEEN_FILE, 'utf8')); } catch (e) { return {}; } }
function saveSeen(o) { try { fs.writeFileSync(SEEN_FILE, JSON.stringify(o)); } catch (e) {} }
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
async function waitStop(st, ms) { for (let t = 0; t < ms && !st.stop; t += 1000) await sleep(1000); }

async function searchPage(q, page) {
  const slug = encodeURIComponent(q.trim()).replace(/%20/g, '+');
  const url = 'https://xhamster.com/search/' + slug + (page > 1 ? '?page=' + page : '');
  const html = await run('curl', ['-sS', '-m', '45', '-L', '--socks5-hostname', '127.0.0.1:9050', '-A', UA, url]);
  const items = []; const seen = new Set();
  const re = /<a[^>]+href=["']((?:https?:\/\/[^"'\s]+)?\/videos\/[^"'\s]+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = re.exec(html))) {
    let u; try { u = new URL(m[1], 'https://xhamster.com'); } catch (e) { continue; }
    const key = u.pathname;
    if (seen.has(key)) continue;
    let title = clean(m[2]);
    if (!title) { const t = /(?:title|aria-label)=["']([^"']+)["']/i.exec(m[0]); title = t ? t[1] : decodeURIComponent(key.split('/').pop().replace(/-xh\w+$/, '').replace(/-/g, ' ')); }
    seen.add(key);
    items.push({ url: 'https://xhamster.com' + u.pathname, title: title.slice(0, 80) });
  }
  return items;
}

async function download(url) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ap-'));
  const raw = path.join(dir, 'raw.mp4');
  const fin = path.join(dir, 'final.mp4');
  try {
    await run('yt-dlp', ['--proxy', 'socks5://127.0.0.1:9050', '-f', 'bv*[height<=720]+ba/b[height<=720]/b', '--merge-output-format', 'mp4', '--max-filesize', '90M', '--no-playlist', '--no-warnings', '--add-header', 'User-Agent:' + UA, '-o', raw, url]);
    if (!fs.existsSync(raw)) throw new Error('file nahi bani');
    try { await run('ffmpeg', ['-y', '-i', raw, '-c', 'copy', '-movflags', '+faststart', fin]); }
    catch (e) { fs.copyFileSync(raw, fin); }
    return { file: fin, dir };
  } catch (e) { fs.rmSync(dir, { recursive: true, force: true }); throw e; }
}

async function startAuto(c) {
  if (!isOwner(c)) return c.reply('🔒 Ye command sirf owner ke liye hai.');
  const key = c.from;
  if (active[key]) return c.reply('⚠️ Auto pehle se chal raha hai. Rokne ke liye: .stopprivate');
  let arg = String(c.text || '').trim();
  let cap = Infinity;
  const nm = /^(\d+)\s+(.+)$/.exec(arg);
  if (nm) { cap = parseInt(nm[1]); arg = nm[2].trim(); }
  if (!arg) return c.reply('Use:\n.autoprivate <naam>\n.autoprivate 10 <naam>  (sirf 10 videos)\nRokne ke liye: .stopprivate');

  const st = { stop: false, sent: 0 };
  active[key] = st;
  await c.reply('▶️ Auto shuru: ' + arg + (cap === Infinity ? '' : ' (' + cap + ' videos)') + '\n⏹ Rokne ke liye: .stopprivate');

  const all = loadSeen(); const qk = arg.toLowerCase();
  const seen = new Set(all[qk] || []);
  let page = 1, empty = 0, nofresh = 0, fails = 0, endMsg = '';
  try {
    while (!st.stop && st.sent < cap) {
      let items = [];
      try { items = await searchPage(arg, page); }
      catch (e) { endMsg = '❌ Search error: ' + String(e.message).slice(0, 100); break; }
      if (!items.length) { empty++; if (empty >= 2) { endMsg = '✅ Aur videos nahi mili.'; break; } page++; continue; }
      empty = 0;
      const fresh = items.filter(i => !seen.has(i.url));
      if (!fresh.length) { nofresh++; if (nofresh >= 3) { endMsg = '✅ Sab videos pehle bhej chuka hoon.'; break; } page++; continue; }
      nofresh = 0;
      for (const it of fresh) {
        if (st.stop || st.sent >= cap) break;
        seen.add(it.url);
        let r;
        try { r = await download(it.url); }
        catch (e) { fails++; if (fails >= 5) { endMsg = '❌ Lagatar 5 videos fail hui, auto band.'; st.stop = true; } continue; }
        try {
          await c.sock.sendMessage(c.from, { video: { url: r.file }, mimetype: 'video/mp4', caption: '🔒 ' + it.title }, { quoted: c.msg });
          st.sent++; fails = 0;
        } catch (e) { endMsg = '❌ Bhejne mein error: ' + String(e.message).slice(0, 100); st.stop = true; }
        fs.rmSync(r.dir, { recursive: true, force: true });
        all[qk] = [...seen].slice(-2000); saveSeen(all);
        if (!st.stop) await waitStop(st, DELAY);
      }
      page++;
      if (page > 60) { endMsg = '✅ Search ke aakhri page tak pohonch gaya.'; break; }
    }
  } catch (e) { endMsg = '❌ Error: ' + String(e.message || e).slice(0, 100); }
  delete active[key];
  return c.reply((endMsg || (st.sent >= cap ? '✅ Poori ' + cap + ' videos bhej di.' : '⏹ Auto band.')) + '\n📦 Total bheji: ' + st.sent);
}

async function stopAuto(c) {
  if (!isOwner(c)) return c.reply('🔒 Ye command sirf owner ke liye hai.');
  const st = active[c.from];
  if (!st) return c.reply('Is chat mein koi auto nahi chal raha.');
  st.stop = true;
  return c.reply('⏹ Band kar raha hoon... current video ke baad ruk jayega.');
}

module.exports = ({ cmd }) => {
  cmd('autoprivate', 'Private', 'Owner only auto private videos', startAuto);
  cmd('privateauto', 'Private', 'Owner only auto private videos', startAuto);
  cmd('stopprivate', 'Private', 'Stop auto private', stopAuto);
  cmd('privatestop', 'Private', 'Stop auto private', stopAuto);
};
