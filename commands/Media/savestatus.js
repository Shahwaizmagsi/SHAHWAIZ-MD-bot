const { downloadContentFromMessage, BufferJSON } = require("@whiskeysockets/baileys");
const fs = require("fs");
const store = require("path").join(__dirname, "../../status_cache.json");
const cache = global.statusCache || (global.statusCache = new Map());

try {
  for (const [k, v] of JSON.parse(fs.readFileSync(store, "utf8"), BufferJSON.reviver)) {
    cache.set(k, v);
  }
} catch {}

function watch(sock) {
  if (!sock?.ev || sock.__statusWatch) return;
  sock.__statusWatch = true;
  sock.ev.on("messages.upsert", ({ messages }) => {
    for (const x of messages) {
      if (x.key?.remoteJid !== "status@broadcast" || !x.message) continue;
      cache.set(x.key.id, x.message);
      fs.writeFile(store, JSON.stringify([...cache], BufferJSON.replacer), () => {});
      if (cache.size > 300) cache.delete(cache.keys().next().value);
    }
  });
}

const unwrap = (msg) => {
  if (!msg) return {};
  return (
    msg.ephemeralMessage?.message ||
    msg.viewOnceMessage?.message ||
    msg.viewOnceMessageV2?.message ||
    msg.viewOnceMessageV2Extension?.message ||
    msg.documentWithCaptionMessage?.message ||
    msg
  );
};

module.exports = ({ cmd }) => {
  if (!global.statusTimer) {
    global.statusTimer = setInterval(() => watch(global.sock), 3000);
  }

  const handler = async (c) => {
    const sock = c.sock || global.sock;
    watch(sock);
    const m = unwrap(c.msg?.message);
    const info = m.extendedTextMessage?.contextInfo || {};

    if (!info.quotedMessage) {
      return c.reply("📥 Status par reply karke *.save* likhein!");
    }

    const q = unwrap(cache.get(info.stanzaId) || info.quotedMessage);
    const jid = info.participant || c.sender || "";
    const from = `✅ *Status Saved!*\n👤 @${jid.split("@")[0]}`;
    const mentions = jid ? [jid] : [];

    try {
      for (const type of ["image", "video"]) {
        const media = q[type + "Message"];
        if (!media) continue;

        if (!media.url && !media.directPath) {
          return c.reply("⚠️ Is status ka media nahi mila. Naye status par try karein.");
        }

        const chunks = [];
        const stream = await downloadContentFromMessage(media, type);
        for await (const chunk of stream) chunks.push(chunk);
        const buffer = Buffer.concat(chunks);
        const caption = media.caption ? `${from}\n📝 ${media.caption}` : from;

        for (let attempt = 1; attempt <= 2; attempt++) {
          try {
            return await sock.sendMessage(
              c.from,
              { [type]: buffer, caption, mentions },
              { quoted: c.msg }
            );
          } catch (uploadErr) {
            if (attempt === 2) throw uploadErr;
            await new Promise((r) => setTimeout(r, 2000));
          }
        }
      }

      const text = q.extendedTextMessage?.text || q.conversation;
      if (text) {
        return await sock.sendMessage(
          c.from,
          { text: `${from}\n\n💬 ${text}`, mentions },
          { quoted: c.msg }
        );
      }

      return c.reply("⚠️ Sirf photo, video aur text status save hote hain.");
    } catch (err) {
      return c.reply("❌ Error: " + err.message);
    }
  };

  cmd("savestatus", "Media", "Status save karein", handler);
  cmd("save", "Media", "Status save shortcut", handler);
};
