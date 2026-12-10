const bz = require("@whiskeysockets/baileys");

const WRAPS = ["ephemeralMessage", "viewOnceMessage", "viewOnceMessageV2", "viewOnceMessageV2Extension", "documentWithCaptionMessage", "deviceSentMessage"];

function unwrap(m) {
  let cur = m || {};
  for (let i = 0; i < 8; i++) {
    const k = WRAPS.find((w) => cur[w] && cur[w].message);
    if (!k) break;
    cur = cur[k].message;
  }
  return cur;
}

function findContext(obj, d = 0) {
  if (!obj || typeof obj !== "object" || d > 8) return null;
  if (obj.contextInfo && (obj.contextInfo.quotedMessage || obj.contextInfo.stanzaId)) return obj.contextInfo;
  for (const k of Object.keys(obj)) {
    const v = obj[k];
    if (v && typeof v === "object" && !Buffer.isBuffer(v)) {
      const f = findContext(v, d + 1);
      if (f) return f;
    }
  }
  return null;
}

module.exports = ({ cmd }) => {
  cmd("sendvo", "Media", "Normal photo/video/audio ko View Once bana kar bhejein", async (c) => {
    try {
      const ctx = findContext(c.msg && c.msg.message) || {};
      const qid = ctx.stanzaId || (c.quoted && c.quoted.id);
      const cached = qid && global.getCachedMediaById ? global.getCachedMediaById(qid) : null;
      const quoted = ctx.quotedMessage || (c.quoted && (c.quoted.message || c.quoted)) || cached;

      if (!quoted) {
        return c.reply("👁️ Kisi *normal photo, video, ya voice* par reply karke *.sendvo* likhein!");
      }

      const u = unwrap(quoted);
      let type = null;
      let node = null;

      if (u.imageMessage) { type = "image"; node = u.imageMessage; }
      else if (u.videoMessage) { type = "video"; node = u.videoMessage; }
      else if (u.audioMessage) { type = "audio"; node = u.audioMessage; }

      if (!type || !node) {
        return c.reply("❌ Sirf photo, video, ya audio par reply karke *.sendvo* chalayein.");
      }

      if (!node.mediaKey && cached) {
        const cu = unwrap(cached);
        node = cu[type + "Message"] || node;
      }

      const stream = await bz.downloadContentFromMessage(node, type);
      let buf = Buffer.alloc(0);
      for await (const ch of stream) buf = Buffer.concat([buf, ch]);
      if (!buf.length) throw new Error("Media download nahi ho saki");

      const caption = (c.text || "").trim() || (node.caption || "").trim();

      if (type === "image") {
        await c.sock.sendMessage(c.from, { image: buf, caption, viewOnce: true });
      } else if (type === "video") {
        await c.sock.sendMessage(c.from, { video: buf, caption, mimetype: node.mimetype || "video/mp4", viewOnce: true });
      } else if (type === "audio") {
        await c.sock.sendMessage(c.from, { audio: buf, mimetype: node.mimetype || "audio/ogg; codecs=opus", ptt: true, viewOnce: true });
      }
    } catch (e) {
      return c.reply("❌ SendVO error: " + e.message);
    }
  });
};
