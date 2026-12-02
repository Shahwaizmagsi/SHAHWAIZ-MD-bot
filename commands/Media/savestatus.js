const { downloadContentFromMessage } = require("@whiskeysockets/baileys");

module.exports = ({ cmd }) => {
  const saveStatusHandler = async (c) => {
    const sock = c.sock || global.sock;
    const m = c.msg?.message?.ephemeralMessage?.message || c.msg?.message || {};
    const contextInfo =
      m.extendedTextMessage?.contextInfo ||
      m.imageMessage?.contextInfo ||
      m.videoMessage?.contextInfo ||
      {};

    const quoted = contextInfo.quotedMessage;
    if (!quoted) {
      return c.reply("📥 Kisi ke *WhatsApp Status* par reply karke *.savestatus* likhein!");
    }

    // Unwrap ephemeral/viewOnce status if nested
    const qMsg =
      quoted.ephemeralMessage?.message ||
      quoted.viewOnceMessage?.message ||
      quoted.viewOnceMessageV2?.message ||
      quoted;

    const senderJid = contextInfo.participant || c.sender || "";
    const senderNum = senderJid ? senderJid.split("@")[0] : "Unknown";

    try {
      // 1. Image Status
      if (qMsg.imageMessage) {
        const stream = await downloadContentFromMessage(qMsg.imageMessage, "image");
        const chunks = [];
        for await (const chunk of stream) chunks.push(chunk);
        const buffer = Buffer.concat(chunks);

        const cap = qMsg.imageMessage.caption ? `\n📝 *Caption:* ${qMsg.imageMessage.caption}` : "";
        return await sock.sendMessage(
          c.from,
          {
            image: buffer,
            caption: `✅ *Status Saved!*\n👤 *From:* @${senderNum}${cap}`,
            mentions: senderJid ? [senderJid] : []
          },
          { quoted: c.msg }
        );
      }

      // 2. Video Status
      if (qMsg.videoMessage) {
        const stream = await downloadContentFromMessage(qMsg.videoMessage, "video");
        const chunks = [];
        for await (const chunk of stream) chunks.push(chunk);
        const buffer = Buffer.concat(chunks);

        const cap = qMsg.videoMessage.caption ? `\n📝 *Caption:* ${qMsg.videoMessage.caption}` : "";
        return await sock.sendMessage(
          c.from,
          {
            video: buffer,
            mimetype: "video/mp4",
            caption: `✅ *Status Saved!*\n👤 *From:* @${senderNum}${cap}`,
            mentions: senderJid ? [senderJid] : []
          },
          { quoted: c.msg }
        );
      }

      // 3. Text Status
      const textStatus = qMsg.extendedTextMessage?.text || qMsg.conversation;
      if (textStatus) {
        return await sock.sendMessage(
          c.from,
          {
            text: `✅ *Text Status Saved!*\n👤 *From:* @${senderNum}\n\n💬 ${textStatus}`,
            mentions: senderJid ? [senderJid] : []
          },
          { quoted: c.msg }
        );
      }

      return c.reply("⚠️ Yeh status format support nahi karta (sirf Photo, Video aur Text status save hote hain).");
    } catch (err) {
      return c.reply("❌ Status save karne mein error aaya: " + err.message);
    }
  };

  cmd("savestatus", "Media", "Kisi ke status par reply karke save karein", saveStatusHandler);
  cmd("save", "Media", "Status save karne ka shortcut command", saveStatusHandler);
};
