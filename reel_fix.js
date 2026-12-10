const fs = require('fs'), path = require('path'), { execFile } = require('child_process');
const wait = (ms) => new Promise(r => setTimeout(r, ms));

function enc(buf, w) {
  return new Promise((resolve) => {
    const dir = path.join(process.cwd(), 'tmp_dl');
    fs.mkdirSync(dir, { recursive: true });
    const id = 'rl_' + Date.now() + Math.floor(Math.random() * 999);
    const inp = path.join(dir, id + '_i.mp4'), out = path.join(dir, id + '_o.mp4');
    const done = (b) => { try { fs.unlinkSync(inp); } catch (e) {} try { fs.unlinkSync(out); } catch (e) {} resolve(b); };
    try { fs.writeFileSync(inp, buf); } catch (e) { return resolve(buf); }
    execFile('ffmpeg', ['-y', '-i', inp, '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '28',
      '-vf', "scale='min(" + w + ",iw)':-2", '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '96k', '-movflags', '+faststart', out],
      { timeout: 240000 }, (err) => {
        try { const b = fs.readFileSync(out); if (!err && b.length > 20000) return done(b); } catch (e) {}
        done(buf);
      });
  });
}

async function reelFix(buf) {
  try { if (buf && buf.length > 16 * 1048576) return await enc(buf, 720); } catch (e) {}
  return buf;
}

async function sendRetry(sock, jid, content, opts) {
  let last;
  for (let i = 0; i < 2; i++) {
    try { return await sock.sendMessage(jid, content, opts); }
    catch (e) { last = e; await wait(2000); }
  }
  if (content && content.video) {
    try { return await sock.sendMessage(jid, { ...content, video: await enc(content.video, 480) }, opts); }
    catch (e) { last = e; }
  }
  throw last;
}

module.exports = { reelFix, sendRetry };
