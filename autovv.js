const bz = require("@whiskeysockets/baileys");
const cfg = require("./config");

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

const done = new Set();

module.exports = (sock) => {
  sock.ev.on("messages.upsert", async ({ messages }) => {
    for (const msg of messages || []) {
      try {
        if (!msg.message || !msg.key || msg.key.remoteJid === "status@broadcast") continue;
        const id = msg.key.id;
        if (done.has(id)) continue;

        const top = msg.message;
        const eph = (top.ephemeralMessage && top.ephemeralMessage.message) || {};
        const wrapped = !!(top.viewOnceMessage || top.viewOnceMessageV2 || top.viewOnceMessageV2Extension || eph.viewOnceMessage || eph.viewOnceMessageV2 || eph.viewOnceMessageV2Extension);
        const md = pickMedia(top);
        if (!md) continue;
        if (!wrapped && !md.node.viewOnce) continue;

        const rawTs = msg.messageTimestamp;
        const ts = Number(rawTs && rawTs.toNumber ? rawTs.toNumber() : rawTs) || 0;
        if (ts && Date.now() / 1000 - ts > 180) continue;

        const hasKey = !!(md.node.mediaKey && (md.node.directPath || md.node.url));
        console.log("[autovv] view once aayi | fromMe:", !!msg.key.fromMe, "| type:", md.type, "| key:", hasKey);
        if (!hasKey) continue;

        done.add(id);
        if (done.size > 300) done.delete(done.values().next().value);

        const stream = await bz.downloadContentFromMessage(md.node, md.type);
        let buf = Buffer.alloc(0);
        for await (const ch of stream) buf = Buffer.concat([buf, ch]);
        if (!buf.length) continue;

        const from = msg.key.remoteJid;
        const isGroup = from.endsWith("@g.us");
        const rawSender = msg.key.fromMe ? sock.user.id : (msg.key.participantPn || msg.key.participantAlt || msg.key.participant || msg.key.remoteJidAlt || from);
        const num = String(rawSender).split("@")[0].split(":")[0];
        const lid = String(rawSender).endsWith("@lid");
        const senderTxt = msg.key.fromMe ? "You (Khud)" : ((msg.pushName || "Unknown") + (lid ? "" : " (+" + num + ")"));
        let chatTxt = "Inbox";
        if (isGroup) {
          try { chatTxt = "Group: " + ((await sock.groupMetadata(from)).subject || "Group"); } catch { chatTxt = "Group"; }
        }

        const me = bz.jidNormalizedUser(sock.user.id);
        const st = stamp();
        const typeName = md.type === "image" ? "📸 Photo" : md.type === "video" ? "🎬 Video" : "🎤 Voice Note";
        const orig = (md.node.caption || "").trim();

        const caption =
          "┏━━━━━━━━━━━━━━━━━━┓\n" +
          "   👁️ *AUTO VIEW ONCE SAVED* 👁️\n" +
          "┗━━━━━━━━━━━━━━━━━━┛\n" +
          "📂 *Type:* " + typeName + "\n" +
          "👤 *Sender:* " + senderTxt + "\n" +
          "💬 *Chat:* " + chatTxt + "\n" +
          (orig ? "💭 *Caption:* " + orig + "\n" : "") +
          "━━━━━━━━━━━━━━━━━━━━\n" +
          "📅 *Date:* " + st.d + "\n" +
          "⏰ *Time:* " + st.t + "\n" +
          "━━━━━━━━━━━━━━━━━━━━\n" +
          "👑 *Owner:* " + cfg.ownerName + "\n" +
          "🤖 *Bot:* " + cfg.botName;

        if (md.type === "image") {
          await sock.sendMessage(me, { image: buf, caption });
        } else if (md.type === "video") {
          await sock.sendMessage(me, { video: buf, caption, mimetype: md.node.mimetype || "video/mp4", gifPlayback: !!md.node.gifPlayback });
        } else {
          await sock.sendMessage(me, { audio: buf, mimetype: md.node.mimetype || "audio/ogg; codecs=opus", ptt: !!md.node.ptt });
          await sock.sendMessage(me, { text: caption });
        }
        console.log("[autovv] inbox mein bhej di");
      } catch (e) {
        console.log("[autovv] error:", e.message);
      }
    }
  });
};
