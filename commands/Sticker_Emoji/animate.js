const fs = require("fs");
const path = require("path");
const os = require("os");
const { execFile } = require("child_process");
const { downloadContentFromMessage } = require("@whiskeysockets/baileys");

module.exports = ({ cmd }) => {
  const getFfmpeg = () => {
    const p = "/data/data/com.termux/files/usr/bin/ffmpeg";
    return fs.existsSync(p) ? p : "ffmpeg";
  };

  const downloadMedia = async (c) => {
    const m = c.msg?.message?.ephemeralMessage?.message || c.msg?.message || {};
    const quoted = m.extendedTextMessage?.contextInfo?.quotedMessage || {};
    const img = m.imageMessage || quoted.imageMessage;
    const stk = m.stickerMessage || quoted.stickerMessage;

    if (!img && !stk) return null;

    const type = img ? "image" : "sticker";
    const mediaObj = img || stk;
    const stream = await downloadContentFromMessage(mediaObj, type);
    const chunks = [];
    for await (const chunk of stream) chunks.push(chunk);
    return { buffer: Buffer.concat(chunks), isSticker: Boolean(stk) };
  };

  const createAnimatedClip = async (c, mode = "zoom") => {
    const sock = c.sock || global.sock;
    const media = await downloadMedia(c);

    if (!media) {
      return c.reply(`🎬 Kisi *Photo ya Sticker* par reply karke *.${mode === "zoom" ? "animate" : mode}* likhein!`);
    }

    const uid = "anim_" + Date.now() + "_" + Math.random().toString(36).slice(2);
    const tmpDir = os.tmpdir();
    const inFile = path.join(tmpDir, uid + (media.isSticker ? ".webp" : ".jpg"));
    const pngFile = path.join(tmpDir, uid + ".png");
    const outMp4 = path.join(tmpDir, uid + ".mp4");

    const cleanup = () => {
      [inFile, pngFile, outMp4].forEach((f) => {
        try { if (fs.existsSync(f)) fs.unlinkSync(f); } catch {}
      });
    };

    try {
      fs.writeFileSync(inFile, media.buffer);

      // Step 1: Convert image/webp to clean PNG via Pillow
      await new Promise((resolve, reject) => {
        const py = `from PIL import Image; im = Image.open("${inFile}").convert("RGBA"); bg = Image.new("RGBA", im.size, (255,255,255,255)); bg.paste(im, (0,0), im); bg.convert("RGB").save("${pngFile}")`;
        execFile("python3", ["-c", py], { timeout: 15000 }, (err) => (err ? reject(err) : resolve()));
      });

      // Step 2: 2.5 sec animation filters (25 fps * 65 frames = 2.6 sec)
      const filters = {
        zoom: "scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:white,zoompan=z='min(zoom+0.005,1.35)':d=65:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s=512x512:fps=25",
        angry: "scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:white,zoompan=z='1.12':d=65:x='iw/2-(iw/zoom/2)+sin(n*2.5)*14':y='ih/2-(ih/zoom/2)+cos(on*3)*10':s=512x512:fps=25,eq=saturation=1.8:contrast=1.2",
        sad: "scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:white,zoompan=z='max(1.25-on*0.004,1.0)':d=65:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s=512x512:fps=25,hue=s=0.2",
        laugh: "scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:white,zoompan=z='1.08+0.08*abs(sin(n*0.5))':d=65:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)+sin(n*0.8)*12':s=512x512:fps=25",
        funny: "scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:white,rotate='0.18*sin(n*0.4)':fillcolor=white,fps=25,trim=duration=2.6"
      };

      const vf = filters[mode] || filters.zoom;

      await new Promise((resolve, reject) => {
        execFile(
          getFfmpeg(),
          [
            "-y",
            "-loop", "1",
            "-i", pngFile,
            "-vf", vf,
            "-t", "2.6",
            "-movflags", "+faststart",
            "-pix_fmt", "yuv420p",
            "-c:v", "libx264",
            "-preset", "ultrafast",
            "-crf", "26",
            outMp4
          ],
          { timeout: 30000 },
          (err) => (err ? reject(err) : resolve())
        );
      });

      if (!fs.existsSync(outMp4)) throw new Error("Animation video tayar nahi ho saki.");

      await sock.sendMessage(
        c.from,
        {
          video: { url: outMp4 },
          mimetype: "video/mp4",
          gifPlayback: true,
          caption: `✨ *Animated (${mode.toUpperCase()})!*`
        },
        { quoted: c.msg }
      );

      cleanup();
    } catch (err) {
      cleanup();
      c.reply("⚠️ Animate karne mein masla aaya: " + err.message);
    }
  };

  cmd("animate", "Sticker & Emoji", "Photo ya sticker ko 2.5 sec zoom animate karein", (c) => createAnimatedClip(c, "zoom"));
  cmd("angry", "Sticker & Emoji", "Photo ya sticker ko gusse wale shake effect se animate karein", (c) => createAnimatedClip(c, "angry"));
  cmd("sad", "Sticker & Emoji", "Photo ya sticker ko sad slow-zoom B&W effect se animate karein", (c) => createAnimatedClip(c, "sad"));
  cmd("laugh", "Sticker & Emoji", "Photo ya sticker ko bounce laugh effect se animate karein", (c) => createAnimatedClip(c, "laugh"));
  cmd("funny", "Sticker & Emoji", "Photo ya sticker ko funny wobble effect se animate karein", (c) => createAnimatedClip(c, "funny"));
};
