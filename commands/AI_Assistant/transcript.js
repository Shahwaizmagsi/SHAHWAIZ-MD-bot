const fs = require("fs");
const path = require("path");

let B;
for (const m of ["@whiskeysockets/baileys", "baileys", "@adiwajshing/baileys"]) {
  try { B = require(m); break; } catch {}
}

const BAD_SCRIPT = /[\u0900-\u097F\u0A00-\u0A7F]/; // Hindi (Devanagari) + Gurmukhi
const URDU_PROMPT = "یہ ایک اردو گفتگو ہے۔ کیا حال ہے آپ کا؟ جی ٹھیک ہے۔";
const LANGS = {
  ur: "ur", urdu: "ur",
  en: "en", english: "en",
  sd: "sd", sindhi: "sd",
  ps: "ps", pashto: "ps",
};

function unwrap(m) {
  for (let i = 0; i < 5 && m; i++) {
    const inner = m.ephemeralMessage?.message || m.viewOnceMessageV2?.message || m.documentWithCaptionMessage?.message;
    if (!inner) break;
    m = inner;
  }
  return m || {};
}

async function groq(buf, key, fname, lang, prompt) {
  const fd = new FormData();
  fd.append("file", new Blob([buf]), fname);
  fd.append("model", "whisper-large-v3");
  fd.append("response_format", "verbose_json");
  fd.append("temperature", "0");
  if (lang) fd.append("language", lang);
  if (prompt) fd.append("prompt", prompt);
  const r = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
    method: "POST",
    headers: { Authorization: "Bearer " + key },
    body: fd,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error?.message || "HTTP " + r.status);
  return j;
}

module.exports = ({ cmd }) => {
  cmd("transcript", "AI_Assistant", "Voice ko text banao (reply karke). Misal: .transcript ya .transcript sd", async (c) => {
    try {
      if (!B) return c.reply("❌ Baileys package nahi mila.");

      const keyFile = path.join(__dirname, "..", "..", "groq.key");
      if (!fs.existsSync(keyFile)) return c.reply("❌ groq.key file bot folder me nahi mili.");
      const key = fs.readFileSync(keyFile, "utf8").trim();

      // Reply kiya hua audio/video dhoondo, warna isi message ka media
      const top = c.msg.message || {};
      let quoted = null;
      for (const k of Object.keys(top)) {
        if (top[k]?.contextInfo?.quotedMessage) { quoted = top[k].contextInfo.quotedMessage; break; }
      }
      const m = unwrap(quoted || top);
      const type = m.audioMessage ? "audio" : m.videoMessage ? "video" : null;
      if (!type) return c.reply("🎙️ Kisi voice note ya audio pe *reply* karke .transcript likho.");
      const media = m[type + "Message"];

      // Language: user ne likhi ho to wahi, warna auto
      const arg = (c.text || "").trim().toLowerCase();
      const forced = LANGS[arg] || null;

      const stream = await B.downloadContentFromMessage(media, type);
      const chunks = [];
      for await (const ch of stream) chunks.push(ch);
      const buf = Buffer.concat(chunks);
      if (!buf.length) return c.reply("❌ Audio khali aaya, dobara try karo.");
      if (buf.length > 24 * 1024 * 1024) return c.reply("❌ Audio bohat bari hai (24MB se kam chahiye).");
      const fname = type === "video" ? "audio.mp4" : "audio.ogg";

      let res;
      if (forced) {
        res = await groq(buf, key, fname, forced, forced === "ur" ? URDU_PROMPT : "");
      } else {
        res = await groq(buf, key, fname, "", "");
        const lang = String(res.language || "").toLowerCase();
        // Hindi / Punjabi (Gurmukhi) aaye to Urdu script me dobara
        if (lang.includes("hindi") || BAD_SCRIPT.test(res.text || "")) {
          res = await groq(buf, key, fname, "ur", URDU_PROMPT);
        }
      }

      const text = (res.text || "").trim();
      if (!text) return c.reply("❌ Awaz samajh nahi aayi, saaf awaz me dobara try karo.");
      await c.reply("📝 *Transcript:*\n\n" + text);
    } catch (e) {
      console.log("[transcript] error:", e.message);
      c.reply("❌ Transcript error: " + e.message);
    }
  });
};
