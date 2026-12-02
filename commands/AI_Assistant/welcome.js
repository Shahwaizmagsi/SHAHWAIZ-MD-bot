const fs = require("fs");
const path = require("path");

module.exports = ({ cmd }) => {
  cmd("welcome", "AI_Assistant", "Stylish welcome with logo + poetry", async (c) => {
    try {
      const isGroup = c.from.endsWith("@g.us");
      const msg = c.msg;
      const ctx = msg.message?.extendedTextMessage?.contextInfo || {};
      const sender = msg.key.participant || msg.key.remoteJid;
      const target = ctx.mentionedJid?.[0] || ctx.participant || sender;
      const num = target.split("@")[0];

      let gName = "";
      if (isGroup) {
        try { gName = (await c.sock.groupMetadata(c.from)).subject; } catch {}
      }

      const poems = [
        ["آپ کے آنے سے محفل سج گئی", "ہر طرف خوشبو سی بکھر گئی",
         "Aap ke aane se mehfil sajj gayi", "Har taraf khushbu si bikhar gayi"],
        ["دل کے دروازے کھلے ہیں آپ کے لیے", "پلکیں بچھی ہیں آپ کے لیے",
         "Dil ke darwaze khule hain aap ke liye", "Palkein bichhi hain aap ke liye"],
        ["آپ آئے تو بہار آ گئی", "ہر کلی مسکرا کر کھل گئی",
         "Aap aaye to bahaar aa gayi", "Har kali muskura kar khil gayi"],
        ["جہاں آپ جیسے لوگ آ جائیں", "وہاں خوشیاں خود چل کر آ جائیں",
         "Jahan aap jaise log aa jayen", "Wahan khushiyan khud chal kar aa jayen"],
      ];
      const p = poems[Math.floor(Math.random() * poems.length)];

      const text =
`✨ 𝓦𝓮𝓵𝓬𝓸𝓶𝓮 ✨

👋 𝗛𝗲𝗹𝗹𝗼 @${num}
${isGroup ? "🏠 " + "𝗪𝗲𝗹𝗰𝗼𝗺𝗲 𝗧𝗼 " + gName : "💬 𝗪𝗲𝗹𝗰𝗼𝗺𝗲 𝗧𝗼 𝗠𝗲𝗿𝗶 𝗠𝗲𝗵𝗳𝗶𝗹"}

🌹 ᴅɪʟ ᴋɪ ɢʜᴇʀᴀɪʏᴏɴ sᴇ sʜᴜᴋʀɪʏᴀ 🌹
ʜᴜᴍᴀʀɪ ᴍᴇʜғɪʟ ᴍᴇɪɴ ᴀᴀɴᴇ ᴋᴇ ʟɪʏᴇ. 
ᴀᴀᴘ ᴋɪ ᴍᴏᴊᴏᴏᴅɢɪ ʜᴀᴍᴀʀᴇ ʟɪʏᴇ ɪᴢᴢᴀᴛ ʜᴀɪ 💐

┏━━━━━━━━━━━━━━━━━┓
   📜 𝓟𝓸𝓮𝓽𝓻𝔂 📜
┗━━━━━━━━━━━━━━━━━┛
${p[0]}
${p[1]}

_${p[2]}_
_${p[3]}_

🅦🅔🅛🅒🅞🅜🅔 ➤ ᴛᴏ ʏᴏᴜ 💐
ᴍᴀᴢᴀ ᴋᴀʀᴏ, ᴊᴜᴅᴀ ʀᴀʜᴏ, ᴍᴜsᴋᴜʀᴀᴛᴇ ʀᴀʜᴏ 😊

━━━━━━━━━━━━━━━━━━
✍️ 𝗣𝗼𝗲𝘁𝗿𝘆 • 𝗘𝗱𝗶𝘁𝗶𝗻𝗴 • 𝗗𝗲𝘀𝗶𝗴𝗻𝗶𝗻𝗴
⚡ 𝕊ℍ𝔸ℍ𝕎𝔸𝕀ℤ-𝕄𝔻 𝔹𝕠𝕥 ⚡`;

      // Logo: welcome.jpg/png in bot folder, else target ki profile photo
      const root = path.join(__dirname, "..", "..");
      const logoPath = ["welcome.jpg", "welcome.png"]
        .map((f) => path.join(root, f))
        .find((f) => fs.existsSync(f));

      let image = null;
      if (logoPath) image = fs.readFileSync(logoPath);
      else {
        try { image = { url: await c.sock.profilePictureUrl(target, "image") }; } catch {}
      }

      const payload = image
        ? { image, caption: text, mentions: [target] }
        : { text, mentions: [target] };

      await c.sock.sendMessage(c.from, payload, { quoted: msg });
    } catch (e) {
      c.reply("❌ Welcome error: " + e.message);
    }
  });
};
