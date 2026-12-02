module.exports = ({ cmd }) => {
  const fs = require("fs");
  const path = require("path");
  const axios = require("axios");
  const { exec } = require("child_process");
  const { downloadContentFromMessage } = require("@whiskeysockets/baileys");

  const saveDir = "/sdcard/Download/WhatsAppBot";
  if (!fs.existsSync(saveDir)) fs.mkdirSync(saveDir, { recursive: true });

  cmd("download", "Media", "Auto-save Photo, Video, Audio, PDF, APK to Mobile/Gallery", async (c) => {
    const m = c.msg || c.m;
    const url = (c.text || "").trim();
    const quoted = m?.message?.extendedTextMessage?.contextInfo?.quotedMessage;

    try {
      // Case 1: Reply ki gayi media (Photo, Video, Audio, PDF, APK, Sticker)
      if (quoted) {
        const type = Object.keys(quoted).find((k) =>
          ["imageMessage", "videoMessage", "audioMessage", "documentMessage", "stickerMessage"].includes(k)
        );
        if (!type) {
          return c.reply("❌ Kisi Photo, Video, Audio, PDF ya APK par reply karke *.download* likhein.");
        }

        await c.reply("⏳ Mobile mein auto-save ho raha hai...");
        const stream = await downloadContentFromMessage(quoted[type], type.replace("Message", ""));
        let buffer = Buffer.from([]);
        for await (const chunk of stream) buffer = Buffer.concat([buffer, chunk]);

        let fileName = quoted[type]?.fileName || `bot_${Date.now()}`;
        if (!path.extname(fileName)) {
          const extMap = {
            imageMessage: ".jpg",
            videoMessage: ".mp4",
            audioMessage: ".mp3",
            stickerMessage: ".webp",
            documentMessage: ".bin"
          };
          fileName += extMap[type] || "";
        }

        const filePath = path.join(saveDir, fileName);
        fs.writeFileSync(filePath, buffer);
        exec(`termux-media-scan "${filePath}"`);
        return c.reply(`✅ *Auto-Saved!*\n📁 Folder: Download/WhatsAppBot/${fileName}`);
      }

      // Case 2: Direct link (.download https://...)
      if (url && url.startsWith("http")) {
        await c.reply("⏳ Link se download ho raha hai...");
        const res = await axios.get(url, { responseType: "arraybuffer" });
        let fileName = path.basename(new URL(url).pathname) || `file_${Date.now()}`;
        if (!path.extname(fileName)) {
          const contentType = res.headers["content-type"] || "";
          const ext = (contentType.split("/")[1] || "bin").split(";")[0];
          fileName += `.${ext}`;
        }

        const filePath = path.join(saveDir, fileName);
        fs.writeFileSync(filePath, res.data);
        exec(`termux-media-scan "${filePath}"`);
        return c.reply(`✅ *Downloaded & Saved!*\n📁 Folder: Download/WhatsAppBot/${fileName}`);
      }

      return c.reply("⚠️ *Use:*\n1) Kisi file/media par reply karke *.download* likhein\n2) Ya *.download <direct-link>* bhejein");
    } catch (e) {
      return c.reply("❌ Error: " + e.message);
    }
  });
};
