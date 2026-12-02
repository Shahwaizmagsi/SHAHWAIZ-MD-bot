module.exports = ({ cmd }) => {
  cmd("contactsave", "Personal", "Personal chat mein kisi ka bhi number save karein", async (c) => {
    try {
      const sock = c.sock || global.sock;
      const quoted = c.msg?.message?.extendedTextMessage?.contextInfo || c.m?.message?.extendedTextMessage?.contextInfo;
      let targetJid = quoted?.participant || c.from;

      if (targetJid.endsWith("@g.us")) {
        return c.reply("❌ Ye command personal inbox mein use karein ya group mein kisi ke message ko reply karein!");
      }

      const raw = (c.text || "").trim();
      const customName = raw.replace(/^\{\s*|\s*\}$/g, "").trim();

      if (!customName) {
        return c.reply("⚠️ Naam likhein!\nExample: *.contactsave { Ali Khan }* ya *.contactsave Ali Khan*");
      }

      const cleanNumber = targetJid.split("@");

      const vcard = "BEGIN:VCARD\n"
                  + "VERSION:3.0\n"
                  + `FN:${customName}\n`
                  + `TEL;type=CELL;type=VOICE;waid=${cleanNumber}:+${cleanNumber}\n`
                  + "END:VCARD";

      await sock.sendMessage(c.from, {
        contacts: {
          displayName: customName,
          contacts: [{ vcard }]
        }
      }, { quoted: c.msg || c.m });

    } catch (err) {
      console.error("ContactSave Error:", err);
      c.reply("❌ Contact card banane mein error aaya!");
    }
  });
};
