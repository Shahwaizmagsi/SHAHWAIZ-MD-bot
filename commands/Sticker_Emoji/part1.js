const fs = require("fs");
const path = require("path");
const os = require("os");
const https = require("https");
const { execFile } = require("child_process");
const { downloadContentFromMessage } = require("@whiskeysockets/baileys");

module.exports = ({ cmd }) => {
  const getFfmpeg = () => {
    const p = "/data/data/com.termux/files/usr/bin/ffmpeg";
    return fs.existsSync(p) ? p : "ffmpeg";
  };

  const fetchJson = (url) => new Promise((resolve, reject) => {
    https.get(url, {
      family: 4,
      timeout: 10000,
      headers: { "User-Agent": "Mozilla/5.0" }
    }, (res) => {
      let d = "";
      res.on("data", chunk => d += chunk);
      res.on("end", () => { try { resolve(JSON.parse(d)); } catch (e) { reject(e); } });
    }).on("error", reject);
  });

  const fetchHtml = (url) => new Promise((resolve, reject) => {
    https.get(url, {
      family: 4,
      timeout: 10000,
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/124.0.0.0" }
    }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return resolve(fetchHtml(res.headers.location));
      }
      let data = "";
      res.on("data", chunk => data += chunk);
      res.on("end", () => resolve(data));
    }).on("error", reject);
  });

  // 1. Official Giphy Animated Stickers & GIFs API + Bing Image Backup
  const searchAnimatedStickers = async (query) => {
    const urls = [];
    const giphyHost = ["api", "giphy", "com"].join(".");

    // Source A: Giphy Animated Stickers API (100% Animated Transparent Stickers)
    try {
      const stkApi = `https://${giphyHost}/v1/stickers/search?api_key=dc6zaTOxFJmzC&q=${encodeURIComponent(query)}&limit=20&rating=pg-13`;
      const res = await fetchJson(stkApi);
      for (const item of (res?.data || [])) {
        const u = item?.images?.fixed_height?.url || item?.images?.downsized?.url;
        if (u) urls.push({ url: u, anim: true });
      }
    } catch {}

    // Source B: Giphy Animated GIFs API (Bilawal Bhutto, Imran Khan, Memes sab milte hain)
    if (urls.length < 5) {
      try {
        const gifApi = `https://${giphyHost}/v1/gifs/search?api_key=dc6zaTOxFJmzC&q=${encodeURIComponent(query)}&limit=20&rating=pg-13`;
        const res = await fetchJson(gifApi);
        for (const item of (res?.data || [])) {
          const u = item?.images?.fixed_height?.url || item?.images?.downsized?.url;
          if (u) urls.push({ url: u, anim: true });
        }
      } catch {}
    }

    // Source C: Bing Image/Meme Fallback (Exact match.at(1) fix)
    if (urls.length === 0) {
      try {
        const bingHost = ["www", "bing", "com"].join(".");
        const bingUrl = `https://${bingHost}/images/search?q=${encodeURIComponent(query)}&form=HDRSC2&first=1`;
        const html = await fetchHtml(bingUrl);
        const regex = /murl&quot;:&quot;(https?:\/\/[^&]+?)&quot;/g;
        let match;
        while ((match = regex.exec(html)) !== null) {
          const img = match.at(1);
          if (img && !img.includes("bing.com")) {
            urls.push({ url: img, anim: img.toLowerCase().endsWith(".gif") });
          }
        }
      } catch {}
    }

    return urls;
  };
  const toWebpSticker = (inputBuf, isAnim = false) => new Promise((resolve, reject) => {
    const uid = "stk_" + Date.now() + "_" + Math.random().toString(36).slice(2);
    const tmpDir = os.tmpdir();
    const inFile = path.join(tmpDir, uid + (isAnim ? ".gif" : ".jpg"));
    const outFile = path.join(tmpDir, uid + ".webp");

    fs.writeFileSync(inFile, inputBuf);

    const args = isAnim
      ? ["-y", "-i", inFile, "-t", "5", "-vf", "fps=12,scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000", "-vcodec", "libwebp", "-lossless", "0", "-q:v", "55", "-loop", "0", "-an", outFile]
      : ["-y", "-i", inFile, "-vf", "scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000", "-vcodec", "libwebp", "-lossless", "0", "-q:v", "80", outFile];

    execFile(getFfmpeg(), args, { timeout: 30000 }, (err, stdout, stderr) => {
      try { fs.unlinkSync(inFile); } catch {}
      if (err || !fs.existsSync(outFile)) {
        try { fs.unlinkSync(outFile); } catch {}
        return reject(new Error((stderr || err?.message || "FFmpeg error").split("\n").filter(Boolean).pop()));
      }
      const webpBuf = fs.readFileSync(outFile);
      try { fs.unlinkSync(outFile); } catch {}
      resolve(webpBuf);
    });
  });

  const sendWebpSticker = async (c, query) => {
    const sock = c.sock || global.sock;
    try {
      const results = await searchAnimatedStickers(query);
      if (!results || results.length === 0) {
        return c.reply(`❌ '${query}' ka sticker nahi mila, koi aur lafz likhein!`);
      }

      const shuffled = results.slice(0, 15).sort(() => Math.random() - 0.5);
      let lastErr = "";
      for (const item of shuffled.slice(0, 4)) {
        try {
          const res = await fetch(item.url, {
            headers: { "User-Agent": "Mozilla/5.0" },
            signal: AbortSignal.timeout(12000)
          });
          if (!res.ok) continue;
          const mediaBuf = Buffer.from(await res.arrayBuffer());
          if (mediaBuf.length < 300) continue;

          const webpBuf = await toWebpSticker(mediaBuf, item.anim);
          await sock.sendMessage(c.from, { sticker: webpBuf }, { quoted: c.msg });
          return;
        } catch (err) {
          lastErr = err.message;
        }
      }

      c.reply("⚠️ Sticker convert nahi ho saka: " + lastErr);
    } catch (e) {
      c.reply("⚠️ Sticker error: " + e.message);
    }
  };

  const stickerHandler = async (c) => {
    const sock = c.sock || global.sock;
    try {
      const m = c.msg?.message?.ephemeralMessage?.message || c.msg?.message || {};
      const quoted = m.extendedTextMessage?.contextInfo?.quotedMessage || {};
      const imgMsg = m.imageMessage || quoted.imageMessage;
      const vidMsg = m.videoMessage || quoted.videoMessage;

      if (imgMsg || vidMsg) {
        const type = imgMsg ? "image" : "video";
        const targetMsg = imgMsg || vidMsg;
        const stream = await downloadContentFromMessage(targetMsg, type);
        const chunks = [];
        for await (const chunk of stream) chunks.push(chunk);
        const mediaBuf = Buffer.concat(chunks);

        const webpBuf = await toWebpSticker(mediaBuf, type === "video");
        return await sock.sendMessage(c.from, { sticker: webpBuf }, { quoted: c.msg });
      }

      if (c.text && c.text.trim()) {
        return await sendWebpSticker(c, c.text.trim());
      }

      return c.reply("🎨 *Animated Stickers Usage:*\n1️⃣ Koi bhi naam ya situation likhein: `.sticker bilawal bhutto` / `.sticker Imran Khan` / `.sticker funny`\n2️⃣ Ya kisi *Photo/Video* par reply karke `.s` likhein!");
    } catch (err) {
      c.reply("⚠️ Sticker error: " + err.message);
    }
  };

  cmd("sticker", "Sticker & Emoji", "Animated Internet Stickers (.sticker bilawal bhutto) ya Photo/Video reply", stickerHandler);
  cmd("s", "Sticker & Emoji", "Sticker shortcut (.s funny ya reply)", stickerHandler);
  cmd("autosticker", "Sticker & Emoji", "Situation ke mutabiq sticker banayein", stickerHandler);

  const moods = [
    "laugh", "cry", "angry", "love", "sad", "happy", "dance", "hug", "kiss", "slap",
    "cat", "dog", "panda", "anime", "meme", "cool", "wow", "shock", "sleep", "party",
    "cake", "heart", "fire", "skull", "clown", "sigma", "chad", "bye", "hello", "sorry",
    "thanks", "ok", "no", "yes", "please", "ghost", "crazy", "hero", "boss", "king",
    "queen", "eid", "ramadan", "coffee", "chai", "pizza", "biryani", "pubg", "cricket",
    "football", "money", "rich", "tired", "bored", "scared", "facepalm", "clap"
  ];
  for (const m of moods) {
    cmd("stk" + m, "Sticker & Emoji", "Sticker: " + m, (c) => sendWebpSticker(c, m));
  }
};
