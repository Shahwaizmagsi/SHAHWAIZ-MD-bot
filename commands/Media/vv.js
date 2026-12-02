const bz = require("@whiskeysockets/baileys");
const cfg = require("../../config");

const WRAPS = ["ephemeralMessage", "viewOnceMessage", "viewOnceMessageV2", "viewOnceMessageV2Extension", "documentWithCaptionMessage"];

function unwrap(m) {
  let cur = m || {};
  for (let i = 0; i < 6; i++) {
    const k = WRAPS.find((w) => cur[w] && cur[w].message);
    if (!k) break;
    cur = cur[k].message;
  }
  return cur;
}

function pickMedia(m) {
  const u = unwrap(m);
  if (u.imageMessage) return { type: "image", node: u.imageMessage };
  if (u.videoMessage) return { type: "video", node: u.videoMessage };
  if (u.audioMessage) return { type: "audio", node: u.audioMessage };
  return null;
}

const usable = (md) => !!(md && md.node && md.node.mediaKey && (md.node.directPath || md.node.url));

function stamp() {
  const pk = new Date(Date.now() + 5 * 3600 * 1000);
  const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const d = String(pk.getUTCDate()).padStart(2, "0") + " " + months[pk.getUTCMonth()] + " " + pk.getUTCFullYear() + " • " + days[pk.getUTCDay()];
  let h = pk.getUTCHours();
  const ap = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  const t = String(h).padStart(2, "0") + ":" + String(pk.getUTCMinutes()).padStart(2, "0") + ":" + String(pk.getUTCSeconds()).padStart(2, "0") + " " + ap + " (PKT)";
  return { d, t };
}

module.exports = ({ cmd }) => {
  cmd("vv", "Media", "View once photo/video/voice ko normal bana kar bhejein", async (c) => {
    try {
      if (!c.isOwner) return c.reply("⛔ Ye command sirf owner ke liye hai.");

      const m0 = unwrap(c.msg && c.msg.message);
      const holder = m0.extendedTextMessage || m0.imageMessage || m0.videoMessage || {};
      const ctx = holder.contextInfo || {};
      const quoted = ctx.quotedMessage;
      const qid = ctx.stanzaId;

      const sources = [];
      if (qid && global.msgCache && global.msgCache.get) sources.push(global.msgCache.get(qid));
      if (quoted) sources.push(quoted);

      let md = null, seen = null;
      for (const s of sources) {
        const x = s ? pickMedia(s) : null;
        if (!x) continue;
        if (!seen) seen = x;
        if (usable(x)) { md = x; break; }
      }
      if (!seen) return c.reply("👁️ Kisi *view once* photo/video/voice par *reply* karke *.vv* likhein!");
      if (!md) {
        const cm = qid && global.msgCache && global.msgCache.get ? global.msgCache.get(qid) : null;
        const d = (label, x0) => {
          const x = x0 ? pickMedia(x0) : null;
          return label + ": " + (x0 ? "mila" : "nahi mila") + (x ? " (" + x.type + ", key=" + !!x.node.mediaKey + ", path=" + !!(x.node.directPath || x.node.url) + ")" : "");
        };
        const dbg = d("cache", cm) + "\n" + d("quoted", quoted);
        console.log("[vv-debug]", qid, dbg.replace(/\n/g, " | "));
        return c.reply("❌ Is media ki key bot ko nahi mili.\n\n🔧 Debug:\n" + dbg);
      }

      const stream = await bz.downloadContentFromMessage(md.node, md.type);
      let buf = Buffer.alloc(0);
      for await (const ch of stream) buf = Buffer.concat([buf, ch]);
      if (!buf.length) throw new Error("media khali mila (expire ho chuki ho sakti hai)");

      const toMe = /^(me|dm|inbox)$/i.test((c.text || "").trim());
      const to = toMe ? bz.jidNormalizedUser(c.sock.user.id) : c.from;
      const opts = toMe ? {} : { quoted: c.msg };
      const st = stamp();
      const typeName = md.type === "image" ? "📸 Photo" : md.type === "video" ? "🎬 Video" : "🎤 Voice Note";
      const orig = (md.node.caption || "").trim();

      const caption =
        "┏━━━━━━━━━━━━━━━━━━┓\n" +
        "   👁️ *VIEW ONCE UNLOCKED* 👁️\n" +
        "┗━━━━━━━━━━━━━━━━━━┛\n" +
        "📂 *Type:* " + typeName + "\n" +
        (orig ? "💬 *Caption:* " + orig + "\n" : "") +
        "━━━━━━━━━━━━━━━━━━━━\n" +
        "📅 *Date:* " + st.d + "\n" +
        "⏰ *Time:* " + st.t + "\n" +
        "━━━━━━━━━━━━━━━━━━━━\n" +
        "👑 *Owner:* " + cfg.ownerName + "\n" +
        "🤖 *Bot:* " + cfg.botName + "\n" +
        "━━━━━━━━━━━━━━━━━━━━\n" +
        "✅ Ab ye normal media hai, kitni bar bhi dekho";

      if (md.type === "image") {
        await c.sock.sendMessage(to, { image: buf, caption }, opts);
      } else if (md.type === "video") {
        await c.sock.sendMessage(to, { video: buf, caption, mimetype: md.node.mimetype || "video/mp4", gifPlayback: !!md.node.gifPlayback }, opts);
      } else {
        await c.sock.sendMessage(to, { audio: buf, mimetype: md.node.mimetype || "audio/ogg; codecs=opus", ptt: !!md.node.ptt }, opts);
        await c.sock.sendMessage(to, { text: caption });
      }
      if (toMe) await c.reply("✅ View once aapke inbox mein bhej di gayi!");
    } catch (e) {
      console.log("[vv]", e);
      return c.reply("❌ VV error: " + e.message);
    }
  });
};
