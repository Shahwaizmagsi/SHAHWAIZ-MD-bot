const fs = require("fs");
const path = require("path");
const os = require("os");
const { execFile, execSync } = require("child_process");
const { downloadContentFromMessage } = require("@whiskeysockets/baileys");

module.exports = ({ cmd }) => {
  const getBin = (name) => {
    const p = `/data/data/com.termux/files/usr/bin/${name}`;
    return fs.existsSync(p) ? p : name;
  };

  const downloadQuotedSticker = async (c) => {
    const m = c.msg?.message?.ephemeralMessage?.message || c.msg?.message || {};
    const quoted = m.extendedTextMessage?.contextInfo?.quotedMessage || {};
    const stk = m.stickerMessage || quoted.stickerMessage;
    if (!stk) return null;

    const stream = await downloadContentFromMessage(stk, "sticker");
    const chunks = [];
    for await (const chunk of stream) chunks.push(chunk);
    return { buffer: Buffer.concat(chunks), isAnimated: Boolean(stk.isAnimated) };
  };

  // 1. Animated Sticker -> 2-3 Sec MP4 Video (Native webpmux + dwebp + ffmpeg)
  const stickerToVideo = async (c) => {
    const sock = c.sock || global.sock;
    const data = await downloadQuotedSticker(c);
    if (!data) {
      return c.reply("🎬 Kisi *Animated Sticker* par reply karke *.tovideo* likhein!");
    }

    const uid = "stk2vid_" + Date.now() + "_" + Math.random().toString(36).slice(2);
    const workDir = path.join(os.tmpdir(), uid);
    fs.mkdirSync(workDir, { recursive: true });

    const inWebp = path.join(workDir, "input.webp");
    const outMp4 = path.join(workDir, "output.mp4");

    const cleanup = () => {
      try { fs.rmSync(workDir, { recursive: true, force: true }); } catch {}
    };

    try {
      fs.writeFileSync(inWebp, data.buffer);
      const webpmux = getBin("webpmux");
      const dwebp = getBin("dwebp");
      const ffmpeg = getBin("ffmpeg");

      // Check total frames in animated WebP
      let frameCount = 1;
      try {
        const info = execSync(`"${webpmux}" -info "${inWebp}"`, { stdio: "ignore" }).toString();
        const m = info.match(/Number of frames:\s*(\d+)/i);
        if (m) frameCount = parseInt(m[1]) || 1;
      } catch {}

      if (frameCount > 1) {
        // Extract all frames and decode to PNG
        for (let i = 1; i <= Math.min(frameCount, 120); i++) {
          const fWebp = path.join(workDir, `f_${i}.webp`);
          const fPng = path.join(workDir, `frame_${String(i).padStart(4, "0")}.png`);
          execSync(`"${webpmux}" -get frame ${i} "${inWebp}" -o "${fWebp}"`, { stdio: "ignore" });
          execSync(`"${dwebp}" "${fWebp}" -o "${fPng}"`, { stdio: "ignore" });
        }

        // Convert PNG sequence to ~3 second MP4 video
        const fps = frameCount < 15 ? 8 : 15;
        await new Promise((resolve, reject) => {
          execFile(ffmpeg, [
            "-y",
            "-stream_loop", frameCount < 20 ? "2" : "0",
            "-framerate", String(fps),
            "-i", path.join(workDir, "frame_%04d.png"),
            "-vf", "pad=ceil(iw/2)*2:ceil(ih/2)*2:color=white",
            "-c:v", "libx264", "-preset", "ultrafast",
            "-pix_fmt", "yuv420p", "-movflags", "+faststart",
            outMp4
          ], { timeout: 30000 }, (err) => {
            if (err) return reject(err);
            resolve();
          });
        });
      } else {
        // Static sticker -> 3 second MP4 video
        const fPng = path.join(workDir, "static.png");
        execSync(`"${dwebp}" "${inWebp}" -o "${fPng}"`, { stdio: "ignore" });
        await new Promise((resolve, reject) => {
          execFile(ffmpeg, [
            "-y", "-loop", "1", "-i", fPng,
            "-t", "3", "-r", "15",
            "-vf", "pad=ceil(iw/2)*2:ceil(ih/2)*2:color=white",
            "-c:v", "libx264", "-preset", "ultrafast",
            "-pix_fmt", "yuv420p", "-movflags", "+faststart",
            outMp4
          ], { timeout: 25000 }, (err) => {
            if (err) return reject(err);
            resolve();
          });
        });
      }

      if (!fs.existsSync(outMp4)) throw new Error("MP4 video tayar nahi ho saki.");

      await sock.sendMessage(c.from, {
        video: { url: outMp4 },
        mimetype: "video/mp4",
        caption: "🎬 *Sticker Converted to Video!*"
      }, { quoted: c.msg });

      cleanup();
    } catch (err) {
      cleanup();
      c.reply("⚠️ Sticker ko video banane mein masla aaya: " + err.message);
    }
  };

  // 2. Sticker -> HD Photo (.toimg / .tophoto)
  const stickerToPhoto = async (c) => {
    const sock = c.sock || global.sock;
    const data = await downloadQuotedSticker(c);
    if (!data) {
      return c.reply("🖼️ Kisi *Sticker* par reply karke *.toimg* likhein!");
    }

    const uid = "stk2img_" + Date.now() + "_" + Math.random().toString(36).slice(2);
    const workDir = path.join(os.tmpdir(), uid);
    fs.mkdirSync(workDir, { recursive: true });
    const inWebp = path.join(workDir, "input.webp");
    const outPng = path.join(workDir, "output.png");

    const cleanup = () => {
      try { fs.rmSync(workDir, { recursive: true, force: true }); } catch {}
    };

    try {
      fs.writeFileSync(inWebp, data.buffer);
      const dwebp = getBin("dwebp");
      const webpmux = getBin("webpmux");

      try {
        execSync(`"${dwebp}" "${inWebp}" -o "${outPng}"`, { stdio: "ignore" });
      } catch {
        const f1 = path.join(workDir, "f1.webp");
        execSync(`"${webpmux}" -get frame 1 "${inWebp}" -o "${f1}"`, { stdio: "ignore" });
        execSync(`"${dwebp}" "${f1}" -o "${outPng}"`, { stdio: "ignore" });
      }

      await sock.sendMessage(c.from, {
        image: { url: outPng },
        caption: "🖼️ *Sticker Converted to Photo!*"
      }, { quoted: c.msg });

      cleanup();
    } catch (err) {
      cleanup();
      c.reply("⚠️ Sticker ko photo banane mein masla aaya: " + err.message);
    }
  };

  cmd("tovideo_old", "Sticker & Emoji", "Animated sticker ko 2-3 sec MP4 video banayein", stickerToVideo);
  cmd("tomp4", "Sticker & Emoji", "Animated sticker ko MP4 video banayein", stickerToVideo);
  cmd("togif", "Sticker & Emoji", "Animated sticker ko video/GIF banayein", stickerToVideo);
  cmd("toimg_old", "Sticker & Emoji", "Sticker ko HD Photo banayein", stickerToPhoto);
  cmd("tophoto", "Sticker & Emoji", "Sticker ko Photo banayein", stickerToPhoto);
};
