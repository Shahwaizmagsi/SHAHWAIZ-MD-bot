module.exports = ({ cmd }) => {
  const fs = require("fs");
  const path = require("path");
  const axios = require("axios");
  const { exec } = require("child_process");
  const { downloadContentFromMessage } = require("@whiskeysockets/baileys");

  const saveDir = "/sdcard/Download/WhatsAppBot";
  if (!fs.existsSync(saveDir)) fs.mkdirSync(saveDir, { recursive: true });

  const makeBox = (statusLine, detailLine) => `┏━━━━━━━━━━━━━━━━━━━━━━┓
   👑 *👑 𝐒𝐇𝐀𝐇𝐖𝐀𝐈𝐙-𝐌𝐃 𝐁𝐎𝐓 👑* 👑
┗━━━━━━━━━━━━━━━━━━━━━━┛

╭─「 ⚡ *𝐒𝐘𝐒𝐓𝐄𝐌 𝐅𝐀𝐒𝐓* 」─╮
│
│ 📶 *𝐒𝐭𝐚𝐭𝐮𝐬:* ${statusLine}
│ 👑 *𝐎𝐰𝐧𝐞𝐫:* 𝐒𝐇𝐀𝐇𝐖𝐀𝐈𝐙 𝐁𝐇𝐀𝐈𝐈
│ 🫰 ${detailLine}
╰───────────────────╯`;

  cmd("download", "Media", "Auto-save Photo, Video, Audio, PDF, APK to Mobile/Gallery", async (c) => {
    const m = c.msg || c.m;
    const input = (c.text || "").trim();
    const rawQuoted = m?.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    const quoted = rawQuoted?.ephemeralMessage?.message || rawQuoted?.viewOnceMessage?.message || rawQuoted?.viewOnceMessageV2?.message || rawQuoted;

    try {
      // Case 1: Reply ki gayi media (Photo, Video, Audio, PDF, APK, Sticker)
      if (quoted) {
        const type = Object.keys(quoted).find((k) =>
          ["imageMessage", "videoMessage", "audioMessage", "documentMessage", "stickerMessage"].includes(k)
        );
        if (!type) {
          return c.reply("❌ Kisi Photo, Video, Audio, PDF ya APK par reply karke *.download <song name>* likhein.");
        }

        const customName = input && !input.startsWith("http") ? input : "";
        const displayName = customName || quoted[type]?.fileName || quoted[type]?.caption || "Media File";

        await c.reply(makeBox("Ultra Fast 🔥", `Saving { ${displayName} } 🔍`));

        const stream = await downloadContentFromMessage(quoted[type], type.replace("Message", ""));
        let buffer = Buffer.from([]);
        for await (const chunk of stream) buffer = Buffer.concat([buffer, chunk]);

        const extMap = {
          imageMessage: ".jpg",
          videoMessage: ".mp4",
          audioMessage: ".mp3",
          stickerMessage: ".webp",
          documentMessage: ".bin"
        };

        let baseName = customName || quoted[type]?.fileName || `bot_${Date.now()}`;
        baseName = baseName.replace(/[\/\\:*?"<>|]/g, "").trim();

        let fileName = baseName;
        if (!path.extname(fileName)) {
          fileName += extMap[type] || "";
        }

        const filePath = path.join(saveDir, fileName);
        fs.writeFileSync(filePath, buffer);
        exec(`termux-media-scan "${filePath}"`);

        return c.reply(
          makeBox(
            "Auto-Saved! ✅",
            `📁 Folder: Download/WhatsAppBot/${fileName}`
          )
        );
      }

      // Case 2: Direct link (.download https://...)
      if (input && input.startsWith("http")) {
        await c.reply(makeBox("Ultra Fast 🔥", `Downloading link 🔍`));
        const res = await axios.get(input, { responseType: "arraybuffer" });
        let fileName = path.basename(new URL(input).pathname) || `file_${Date.now()}`;
        if (!path.extname(fileName)) {
          const contentType = res.headers["content-type"] || "";
          const ext = (contentType.split("/")[1] || "bin").split(";")[0];
          fileName += `.${ext}`;
        }

        const filePath = path.join(saveDir, fileName);
        fs.writeFileSync(filePath, res.data);
        exec(`termux-media-scan "${filePath}"`);

        return c.reply(
          makeBox(
            "Downloaded & Saved! ✅",
            `📁 Folder: Download/WhatsAppBot/${fileName}`
          )
        );
      }

      return c.reply("⚠️ *Use:*\n1) Kisi audio/video par reply karke *.download song ka naam* likhein\n2) Ya *.download <direct-link>* bhejein");
    } catch (e) {
      return c.reply("❌ Error: " + e.message);
    }
  });
};
