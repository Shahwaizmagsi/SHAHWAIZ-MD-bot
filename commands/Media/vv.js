const bz = require("@whiskeysockets/baileys");
const cfg = require("../../config");
const WRAPS = ["ephemeralMessage","viewOnceMessage","viewOnceMessageV2","viewOnceMessageV2Extension","documentWithCaptionMessage","deviceSentMessage"];
const unwrap = m => { let c = m || {}; for (let i = 0; i < 8; i++) { const k = WRAPS.find(w => c[w] && c[w].message); if (!k) break; c = c[k].message; } return c; };
const pick = m => { const u = unwrap(m); if (u.imageMessage) return { type: "image", node: u.imageMessage }; if (u.videoMessage) return { type: "video", node: u.videoMessage }; if (u.audioMessage) return { type: "audio", node: u.audioMessage }; return null; };
const usable = x => !!(x && x.node && x.node.mediaKey && (x.node.directPath || x.node.url));
function stamp() {
  const pk = new Date(Date.now() + 5 * 3600000);
  const days = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
  const months = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  const d = String(pk.getUTCDate()).padStart(2,"0") + " " + months[pk.getUTCMonth()] + " " + pk.getUTCFullYear() + " • " + days[pk.getUTCDay()];
  let h = pk.getUTCHours(); const ap = h >= 12 ? "PM" : "AM"; h = h % 12 || 12;
  return { d, t: String(h).padStart(2,"0") + ":" + String(pk.getUTCMinutes()).padStart(2,"0") + ":" + String(pk.getUTCSeconds()).padStart(2,"0") + " " + ap + " (PKT)" };
}
module.exports = ({ cmd }) => {
  cmd("vv", "Media", "VIP View Once Unlocker", async (c) => {
    try {
      if (!c.isOwner) return c.reply("⛔ Ye command sirf owner ke liye hai.");
      const m0 = unwrap(c.msg && c.msg.message);
      const ctx = (m0.extendedTextMessage || m0.imageMessage || m0.videoMessage || {}).contextInfo || {};
      const quoted = ctx.quotedMessage, qid = ctx.stanzaId;
      const getC = id => id ? ((global.getCachedMediaById && global.getCachedMediaById(id)) || (global.msgCache && global.msgCache.get && global.msgCache.get(id))) : null;
      let md = null, seen = null;
      for (const s of [getC(qid), quoted]) {
        const x = s ? pick(s) : null;
        if (!x) continue;
        if (!seen) seen = x;
        if (usable(x)) { md = x; break; }
      }
      if (!md && qid && c.sock.fetchMessageHistory) {
        try {
          await c.sock.fetchMessageHistory(20, { remoteJid: c.from, id: qid, fromMe: !ctx.participant || bz.jidNormalizedUser(ctx.participant) === bz.jidNormalizedUser(c.sock.user.id), ...(ctx.participant ? { participant: ctx.participant } : {}) }, Number(c.msg.messageTimestamp || Math.floor(Date.now()/1000)) * 1000);
          await new Promise(r => setTimeout(r, 2500));
          const x2 = pick(getC(qid));
          if (usable(x2)) md = x2;
        } catch {}
      }
      if (!seen && !md) return c.reply("👑 Kisi *View Once* photo/video/voice par reply karke *.vv* likhein!");
      if (!md) {
        const cm = getC(qid);
        const dbg = (l, x0) => { const x = x0 ? pick(x0) : null; return l + ": " + (x0 ? "mila" : "nahi mila") + (x ? " (" + x.type + ", key=" + !!x.node.mediaKey + ")" : ""); };
        return c.reply("❌ *VIP UNLOCK FAILED:* Key nahi mili (ye bot connect hone se pehle expire ho chuki thi).\n\n🔧 *Debug:*\n" + dbg("cache", cm) + "\n" + dbg("quoted", quoted));
      }
      const stream = await bz.downloadContentFromMessage(md.node, md.type);
      let buf = Buffer.alloc(0);
      for await (const ch of stream) buf = Buffer.concat([buf, ch]);
      if (!buf.length) throw new Error("Media khali mila");
      const toMe = /^(me|dm|inbox)$/i.test((c.text || "").trim());
      const to = toMe ? bz.jidNormalizedUser(c.sock.user.id) : c.from;
      const opts = toMe ? {} : { quoted: c.msg };
      const st = stamp(), typeName = md.type === "image" ? "📸 HD Photo" : md.type === "video" ? "🎬 HD Video" : "🎤 Voice Note";
      const orig = (md.node.caption || "").trim();
      const caption = "╔══════════════════════╗\n   👑 *𝐕𝐈𝐏 𝐕𝐈𝐄𝐖 𝐎𝐍𝐂𝐄 𝐔𝐍𝐋𝐎𝐂𝐊* 👑\n╚══════════════════════╝\n┃ 💠 *Media:* " + typeName + "\n┃ 🔓 *Status:* Permanent Unlocked\n" + (orig ? "┃ 💬 *Caption:* " + orig + "\n" : "") + "╠══════════════════════╣\n┃ 📅 *Date:* " + st.d + "\n┃ ⏰ *Time:* " + st.t + "\n╠══════════════════════╣\n┃ ⚡ *Power:* " + cfg.botName + "\n┃ 👑 *King:* " + cfg.ownerName + "\n╚══════════════════════╝";
      if (md.type === "image") await c.sock.sendMessage(to, { image: buf, caption }, opts);
      else if (md.type === "video") await c.sock.sendMessage(to, { video: buf, caption, mimetype: md.node.mimetype || "video/mp4", gifPlayback: !!md.node.gifPlayback }, opts);
      else { await c.sock.sendMessage(to, { audio: buf, mimetype: md.node.mimetype || "audio/ogg; codecs=opus", ptt: !!md.node.ptt }, opts); await c.sock.sendMessage(to, { text: caption }); }
      if (toMe) await c.reply("👑 *VIP Media* aapke inbox mein bhej di gayi hai!");
    } catch (e) { return c.reply("❌ VV error: " + e.message); }
  });
};
