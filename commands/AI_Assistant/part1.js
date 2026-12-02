const { getSmartImage } = require("./img_helper.js");
const https = require("https");
const http = require("http");
const fs = require("fs");
const path = require("path");
const os = require("os");
const { execFile } = require("child_process");

const fetchBuffer = (url, redirects = 0) =>
  new Promise((resolve, reject) => {
    if (redirects > 5) return reject(new Error("Too many redirects"));
    const lib = url.startsWith("https") ? https : http;
    const req = lib.get(url, { timeout: 25000, headers: { "User-Agent": "Mozilla/5.0 (Linux; Android 13)" } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return resolve(fetchBuffer(res.headers.location, redirects + 1));
      }
      if (res.statusCode !== 200) return reject(new Error("HTTP " + res.statusCode));
      const chunks = [];
      res.on("data", (d) => chunks.push(d));
      res.on("end", () => resolve(Buffer.concat(chunks)));
    });
    req.on("error", reject);
    req.on("timeout", () => { req.destroy(); reject(new Error("Timeout")); });
  });

const askFreeAI = async (prompt, system = "You are a helpful AI assistant. Reply clearly.") => {
  const fullPrompt = system + "\n\nUser: " + prompt;
  const endpoints = [
    () => fetchBuffer("https://pollinations.ai" + encodeURIComponent(fullPrompt) + "?model=openai").then((b) => b.toString("utf8").trim()),
    () => fetchBuffer("https://giftedtech.web.id" + encodeURIComponent(fullPrompt)).then((b) => JSON.parse(b.toString("utf8")).result),
    () => fetchBuffer("https://siputzx.my.id" + encodeURIComponent(system) + "&content=" + encodeURIComponent(prompt)).then((b) => JSON.parse(b.toString("utf8")).data)
  ];
  for (const fn of endpoints) {
    try {
      const res = await fn();
      if (res && typeof res === "string" && res.length > 2 && !res.startsWith("<!DOCTYPE")) return res;
    } catch (e) {}
  }
  throw new Error("AI servers abhi busy hain, 5 second baad try karein.");
};

const generateImageBuf = async (prompt, model = "flux") => {
  const q = encodeURIComponent(prompt);
  const seed = Math.floor(Math.random() * 999999);

  // 1. Direct Image URLs
  const directUrls = [
    `https://giftedtech.web.id{q}`,
    `https://siputzx.my.id{q}`,
    `https://bk9.fun{q}`,
    `https://pollinations.ai{q}?model=${model}&width=768&height=768&seed=${seed}&nologo=true`
  ];

  for (const u of directUrls) {
    try {
      const buf = await fetchBuffer(u);
      // If JSON returned containing image url
      if (buf.length < 2000 && buf.toString("utf8").trim().startsWith("{")) {
        const j = JSON.parse(buf.toString("utf8"));
        const imgUrl = j.result || j.url || j.BK9 || j.data?.url || j.data;
        if (typeof imgUrl === "string" && imgUrl.startsWith("http")) {
          const realImg = await fetchBuffer(imgUrl);
          if (realImg.length > 3000) return realImg;
        }
      } else if (buf.length > 3000) {
        return buf;
      }
    } catch (e) {}
  }
  throw new Error("Saare free image servers abhi busy hain, 10 second baad try karein.");
};

module.exports = ({ cmd }) => {
  // 1. PHOTO GENERATOR (5)
  const photoCmds = [
    ["fluxai", "Flux Pro Photo Generator", "flux", "ultra realistic portrait photography, 8k, detailed, "],
    ["sdxl", "SDXL HD Photo Generator", "turbo", "high quality digital art, sharp focus, "],
    ["animeai", "Anime Art Generator", "flux", "anime style illustration, vibrant colors, "],
    ["logoai", "AI Logo Maker", "flux", "minimalist modern vector logo design, clean background, "],
    ["aiimg", "AI Image Generator", "flux", ""]
  ];

  for (const [name, desc, model, prefix] of photoCmds) {
    cmd(name, "AI Assistant", `[Photo Gen] ${desc}`, async (c) => {
      const sock = c.sock || global.sock;
      const q = (c.text || "").trim();
      if (!q) return c.reply(`🎨 *Istemal:* .${name} Quaid e Azam portrait`);
      await c.reply("⏳ *AI Photo bana raha hai...*");
      try {
        const buf = await getSmartImage(prefix + q, model);
        return await sock.sendMessage(c.from, { image: buf, caption: `🎨 *${desc}*\n📝 *Prompt:* ${q}` }, { quoted: c.msg });
      } catch (e) {
        return c.reply("❌ " + e.message);
      }
    });
  }

  // 2. VIDEO GENERATOR (3)
  const videoCmds = [
    ["flowai", "Google Flow AI Video Generator"],
    ["vidai", "AI Text-to-Video Clip Generator"],
    ["soraai", "Sora Style Cinematic Video Generator"]
  ];

  for (const [name, desc] of videoCmds) {
    cmd(name, "AI Assistant", `[Video Gen] ${desc}`, async (c) => {
      const sock = c.sock || global.sock;
      const q = (c.text || "").trim();
      if (!q) return c.reply(`🎬 *Istemal:* .${name} a lion walking in rain`);
      await c.reply(`🎬 *${desc}* video bana raha hai...`);
      try {
        const imgBuf = await getSmartImage("cinematic movie frame, 4k, " + q, "flux");
        const uid = "vidai_" + Date.now();
        const inPng = path.join(os.tmpdir(), uid + ".jpg");
        const outMp4 = path.join(os.tmpdir(), uid + ".mp4");
        fs.writeFileSync(inPng, imgBuf);

        const ffmpeg = fs.existsSync("/data/data/com.termux/files/usr/bin/ffmpeg") ? "/data/data/com.termux/files/usr/bin/ffmpeg" : "ffmpeg";
        await new Promise((resolve, reject) => {
          execFile(
            ffmpeg,
            [
              "-y", "-loop", "1", "-i", inPng,
              "-vf", "scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:black,zoompan=z='min(zoom+0.004,1.3)':d=75:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s=512x512:fps=25",
              "-t", "3", "-movflags", "+faststart", "-pix_fmt", "yuv420p", "-c:v", "libx264", "-preset", "ultrafast", outMp4
            ],
            { timeout: 30000 },
            (err) => (err ? reject(err) : resolve())
          );
        });

        await sock.sendMessage(
          c.from,
          { video: { url: outMp4 }, mimetype: "video/mp4", caption: `🎬 *${desc}*\n📝 *Scene:* ${q}` },
          { quoted: c.msg }
        );
        try { fs.unlinkSync(inPng); fs.unlinkSync(outMp4); } catch (e) {}
      } catch (e) {
        return c.reply("❌ Video generate error: " + e.message);
      }
    });
  }

  // 3. EMOJI GENERATOR (2)
  cmd("emojiai", "AI Assistant", "[Emoji Gen] AI Custom Emoji Sticker", async (c) => {
    const sock = c.sock || global.sock;
    const q = (c.text || "").trim();
    if (!q) return c.reply("😎 *Istemal:* .emojiai happy crying cat emoji");
    try {
      const buf = await getSmartImage("3d apple style single emoji icon on plain white background, centered, " + q, "flux");
      return await sock.sendMessage(c.from, { sticker: buf }, { quoted: c.msg });
    } catch (e) {
      return c.reply("❌ " + e.message);
    }
  });

  cmd("emojimix", "AI Assistant", "[Emoji Gen] 2 Emojis mix karke sticker banayein", async (c) => {
    const sock = c.sock || global.sock;
    const q = (c.text || "").trim();
    if (!q) return c.reply("🎭 *Istemal:* .emojimix fire + heart");
    try {
      const buf = await getSmartImage("3d glossy emoji mashup icon combining " + q + ", white background", "flux");
      return await sock.sendMessage(c.from, { sticker: buf }, { quoted: c.msg });
    } catch (e) {
      return c.reply("❌ " + e.message);
    }
  });
};
module.exports.askFreeAI = askFreeAI;
