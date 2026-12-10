const { execFile } = require('child_process');
let cfg = {};
try { cfg = require('../../config.js'); } catch (e) {}

const DOMAINS = ['xhamster.com', 'xhamster.tv'];
const RE = /https?:\/\/[a-z0-9.]*xhamster\d*\.[a-z]+\/videos\/[a-z0-9\-_%]+|\/videos\/[a-z0-9\-_%]+-x[a-z0-9]+/gi;

function fetchPage(url) {
  return new Promise((resolve) => {
    execFile('curl', [
      '-sL', '--max-time', '40',
      '--socks5-hostname', '127.0.0.1:9050',
      '-A', 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36',
      url
    ], { maxBuffer: 20 * 1024 * 1024 }, (err, out) => resolve(err ? '' : out));
  });
}

function extract(html, domain) {
  const set = new Set();
  for (let m of (html.match(RE) || [])) {
    if (m.startsWith('/')) m = 'https://' + domain + m;
    set.add(m.split('?')[0]);
  }
  return [...set];
}

module.exports = ({ cmd }) => {
  cmd('privatelinks', 'AI Assistant', 'Private site video links', async (c) => {
    const digits = (s) => String(s || '').replace(/\D/g, '');
    const sender = digits(c.msg?.key?.participant || c.msg?.key?.remoteJid || c.from);
    const owner = digits(cfg.OWNER_NUMBER || cfg.ownerNumber);
    const isOwner = c.msg?.key?.fromMe || (owner && sender.includes(owner));
    if (!isOwner) return;

    let args = (c.text || '').trim().split(/\s+/).filter(Boolean);
    let pages = 2;
    if (args.length && /^\d+$/.test(args[args.length - 1])) {
      pages = Math.min(5, Math.max(1, parseInt(args.pop())));
    }
    const q = args.join(' ');

    await c.reply('⏳ Links jama ho rahe hain (Tor)...');
    let links = [];
    for (const d of DOMAINS) {
      for (let p = 1; p <= pages; p++) {
        const url = q
          ? `https://${d}/search/${encodeURIComponent(q)}?page=${p}`
          : `https://${d}/newest/${p}`;
        const html = await fetchPage(url);
        links.push(...extract(html, d));
      }
      if (links.length) break;
    }
    links = [...new Set(links)];
    if (!links.length) return c.reply('❌ Koi link nahi mila. Tor chal raha hai? (tor.log check karo) ya site ne block kiya.');

    for (let i = 0; i < links.length; i += 20) {
      const chunk = links.slice(i, i + 20).map((l, j) => `${i + j + 1}. ${l}`).join('\n');
      await c.sock.sendMessage(c.from, { text: chunk });
      await new Promise(r => setTimeout(r, 1000));
    }
    await c.reply(`✅ Total ${links.length} links.`);
  });
};
