const fs = require("fs");
const { downloadContentFromMessage } = require("@whiskeysockets/baileys");

const CONFIG_FILE = "./antidelete.json";
const msgCache = new Map();

function isEnabled() {
  if (!fs.existsSync(CONFIG_FILE)) return true;
  try { return JSON.parse(fs.readFileSync(CONFIG_FILE)).enabled !== false; } catch { return true; }
}

function setEnabled(state) {
  fs.writeFileSync(CONFIG_FILE, JSON.stringify({ enabled: state }, null, 2));
}

function attachAntiDelete(sock) {
  if (!sock || sock._adAttached) return;
  sock._adAttached = true;

  sock.ev.on("messages.upsert", async ({ messages }) => {
    if (!isEnabled()) return;
    for (const msg of messages) {
      if (!msg.message || msg.key.fromMe || msg.message.protocolMessage) continue;
      msgCache.set(msg.key.id, msg);
      if (msgCache.size > 600) msgCache.delete(msgCache.keys().next().value);
    }
  });

  sock.ev.on("messages.update", async (updates) => {
    if (!isEnabled()) return;
    for (const { update } of updates) {
      const proto = update.message?.protocolMessage;
      if (proto && proto.type === 0 && proto.key?.id) {
        const saved = msgCache.get(proto.key.id);
        if (!saved) continue;

        const ownerJid = (sock.user?.id || "").split(":")[0] + "@s.whatsapp.net";
        const sender = saved.key.participant || saved.key.remoteJid;
        const chat = saved.key.remoteJid;
        const mType = Object.keys(saved.message)[0];
        const header = `🗑️ *Anti-Delete Recovered!*\n👤 *Sender:* @${sender.split("@")[0]}\n💬 *Chat:* ${chat.endsWith("@g.us") ? "Group" : "Private"}`;

        try {
          if (mType === "conversation" || mType === "extendedTextMessage") {
            const body = saved.message.conversation || saved.message.extendedTextMessage?.text;
            await sock.sendMessage(ownerJid, { text: `${header}\n📝 *Message:* ${body}`, mentions: [sender] });
          } else if (["imageMessage", "videoMessage", "stickerMessage", "audioMessage", "documentMessage"].includes(mType)) {
            const mediaType = mType.replace("Message", "");
            const stream = await downloadContentFromMessage(saved.message[mType], mediaType);
            let buffer = Buffer.from([]);
            for await (const chunk of stream) buffer = Buffer.concat([buffer, chunk]);
            await sock.sendMessage(ownerJid, { text: header, mentions: [sender] });
            await sock.sendMessage(ownerJid, {
              [mediaType]: buffer,
              mimetype: saved.message[mType]?.mimetype,
              fileName: saved.message[mType]?.fileName,
              caption: saved.message[mType]?.caption || ""
            });
          }
        } catch (e) {
          console.error("AntiDelete Error:", e.message);
        }
      }
    }
  });
}

module.exports = { isEnabled, setEnabled, attachAntiDelete };
