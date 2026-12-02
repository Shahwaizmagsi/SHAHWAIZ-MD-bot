const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');

let B;
try { B = require('@whiskeysockets/baileys'); } catch (e) { B = require('baileys'); }

const run = (cmdName, args) => new Promise((res, rej) => {
  execFile(cmdName, args, { timeout: 90000 }, (err, out, errout) => {
    if (err) return rej(new Error((errout || err.message).toString().slice(-300)));
    res(String(out).trim());
  });
});

const unwrap = (m) => {
  let x = m || {};
  for (let i = 0; i < 4; i++) {
    x = x.ephemeralMessage?.message || x.viewOnceMessage?.message || x.documentWithCaptionMessage?.message || x;
  }
  return x;
};

const getSticker = async (c) => {
  const top = unwrap(c.msg.message);
  const ctx = top.extendedTextMessage?.contextInfo || top.imageMessage?.contextInfo || top.videoMessage?.contextInfo;
  const q = unwrap(ctx?.quotedMessage);
  const st = q.stickerMessage || top.stickerMessage;
  if (!st) return null;
  const stream = await B.downloadContentFromMessage(st, 'sticker');
  const chunks = [];
  for await (const ch of stream) chunks.push(ch);
  return Buffer.concat(chunks);
};

const prepare = async (c) => {
  const buf = await getSticker(c);
  if (!buf) return null;
  const id = Date.now() + '_' + Math.floor(Math.random() * 9999);
  const base = path.join(os.tmpdir(), 'stk_' + id);
  fs.writeFileSync(base + '.webp', buf);
  const kind = await run('python', [path.join(process.cwd(), 'webp2gif.py'), base + '.webp', base]);
  return { base, kind };
};

const clean = (base) => {
  for (const e of ['.webp', '.png', '.gif', '.mp4']) { try { fs.unlinkSync(base + e); } catch (x) {} }
};

module.exports = ({ cmd }) => {
  cmd('toimg', 'AI_Assistant', 'Sticker ko image banao (sticker pe reply karo)', async (c) => {
    let base;
    try {
      const p = await prepare(c);
      if (!p) return c.reply('❌ Kisi sticker par reply karke .toimg likho.');
      base = p.base;
      if (p.kind === 'anim') {
        await run('ffmpeg', ['-y', '-i', base + '.gif', '-frames:v', '1', base + '.png']);
      }
      await c.sock.sendMessage(c.from, { image: fs.readFileSync(base + '.png'), caption: '✅ Done' }, { quoted: c.msg });
    } catch (e) {
      await c.reply('❌ toimg error: ' + e.message);
    } finally { if (base) clean(base); }
  });

  cmd('tovideo', 'AI_Assistant', 'Sticker ko video banao (sticker pe reply karo)', async (c) => {
    let base;
    try {
      const p = await prepare(c);
      if (!p) return c.reply('❌ Kisi sticker par reply karke .tovideo likho.');
      base = p.base;
      const vf = 'scale=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p';
      if (p.kind === 'anim') {
        await run('ffmpeg', ['-y', '-i', base + '.gif', '-movflags', 'faststart', '-vf', vf, '-an', base + '.mp4']);
      } else {
        await run('ffmpeg', ['-y', '-loop', '1', '-i', base + '.png', '-t', '3', '-movflags', 'faststart', '-vf', vf, '-an', base + '.mp4']);
      }
      await c.sock.sendMessage(c.from, { video: fs.readFileSync(base + '.mp4'), mimetype: 'video/mp4', caption: '✅ Done' }, { quoted: c.msg });
    } catch (e) {
      await c.reply('❌ tovideo error: ' + e.message);
    } finally { if (base) clean(base); }
  });
};
