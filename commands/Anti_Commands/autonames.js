function decodeQP(str) {
  if (!str || typeof str !== "string") return str;
  if (!/=[0-9A-Fa-f]{2}/.test(str)) return str.replace(/^=+|=+$/g, "").trim();
  try {
    const cleaned = str.replace(/=(?:\r?\n|\s)+/g, "").replace(/=+$/, "");
    const bytes = [];
    for (let i = 0; i < cleaned.length; i++) {
      if (cleaned[i] === "=" && /^[0-9A-Fa-f]{2}$/.test(cleaned.slice(i + 1, i + 3))) {
        bytes.push(parseInt(cleaned.slice(i + 1, i + 3), 16));
        i += 2;
      } else {
        bytes.push(cleaned.charCodeAt(i));
      }
    }
    return Buffer.from(bytes).toString("utf8").replace(/\uFFFD/g, "").trim();
  } catch { return str; }
}
const fs = require("fs");
const path = require("path");

const contactsFile = path.join(process.cwd(), "saved_friends.json");
const loadFriends = () => {
  try {
    if (fs.existsSync(contactsFile)) return JSON.parse(fs.readFileSync(contactsFile, "utf8"));
  } catch (e) {}
  return {};
};
const saveFriends = (d) => {
  try { fs.writeFileSync(contactsFile, JSON.stringify(d, null, 2)); } catch (e) {}
};

module.exports = ({ cmd }) => {
  // 1. Group Name Edit (sirf 1 baar jab command lagayein)
  cmd("autogroupname", "Anti Commands", "Group ka naam 1 baar edit karein", async (c) => {
    const sock = c.sock || global.sock;
    if (!c.from.endsWith("@g.us")) return c.reply("⚠️ Yeh command sirf group mein chalti hai.");
    const newName = (c.text || "").trim();
    if (!newName) return c.reply("✍️ Likhein: `.autogroupname SHAHWAIZ KING`");

    try {
      await sock.groupUpdateSubject(c.from, newName);
      return c.reply(`✅ *Group Name Changed:* ${newName}`);
    } catch (e) {
      return c.reply("❌ Group name error (Bot ko admin banayein): " + e.message);
    }
  });

  // 2. My Profile Name Edit (sirf 1 baar jab command lagayein)
  cmd("automyname", "Anti Commands", "Apna WhatsApp profile name 1 baar edit karein", async (c) => {
    const sock = c.sock || global.sock;
    const newName = (c.text || "").trim();
    if (!newName) return c.reply("✍️ Likhein: `.automyname 👑 SHAHWAIZ BHAI 👑`");

    try {
      await sock.updateProfileName(newName);
      return c.reply(`✅ *Profile Name Changed:* ${newName}`);
    } catch (e) {
      return c.reply("❌ Profile name error: " + e.message);
    }
  });

  // 3. Auto Save Friend Number & Name (1 baar mein vCard save)
  cmd("autosave", "Anti Commands", "Dost ka number aur naam save (vCard) karein", async (c) => {
    const sock = c.sock || global.sock;
    const m = c.msg?.message?.ephemeralMessage?.message || c.msg?.message || {};
    const ctx = m.extendedTextMessage?.contextInfo || {};
    const quotedSender = ctx.participant || (ctx.mentionedJid && ctx.mentionedJid) || (!c.from.endsWith("@g.us") ? c.from : "");

    const parts = (c.text || "").trim().split(/\s+/);
    let num = "";
    let name = "";

    if (quotedSender && parts) {
      num = quotedSender.split("@").replace(/\D/g, "");
      name = parts.join(" ");
    } else if (parts.length >= 2) {
      const lastDigits = parts[parts.length - 1].replace(/\D/g, "");
      if (lastDigits.length >= 7) {
        num = lastDigits;
        name = parts.slice(0, -1).join(" ");
      } else {
        num = parts.replace(/\D/g, "");
        name = parts.slice(1).join(" ");
      }
    }

    if (!num || !name) {
      return c.reply("📇 *Istemal:*\n• Reply karke: `.autosave Ali Bhai`\n• Direct: `.autosave Ali Bhai 923001234567`");
    }

    const db = loadFriends();
    db[num] = { name, savedAt: new Date().toLocaleString() };
    saveFriends(db);

    const vcard =
      "BEGIN:VCARD\n" +
      "VERSION:3.0\n" +
      `FN:${name}\n` +
      `TEL;type=CELL;type=VOICE;waid=${num}:+${num}\n` +
      "END:VCARD";

    return await sock.sendMessage(
      c.from,
      { contacts: { displayName: name, contacts: [{ vcard }] } },
      { quoted: c.msg }
    );
  });

  // 4. Friend Name Edit (1 baar naam edit karke naya vCard bhejein)
  cmd("friendname", "Anti Commands", "Friend ka saved naam 1 baar edit karein", async (c) => {
    const sock = c.sock || global.sock;
    const m = c.msg?.message?.ephemeralMessage?.message || c.msg?.message || {};
    const ctx = m.extendedTextMessage?.contextInfo || {};
    const quotedSender = ctx.participant || (ctx.mentionedJid && ctx.mentionedJid) || (!c.from.endsWith("@g.us") ? c.from : "");

    const newName = (c.text || "").trim();
    const num = quotedSender ? quotedSender.split("@").replace(/\D/g, "") : "";

    if (!num || !newName) {
      return c.reply("✏️ Dost ke message par reply karke likhein: `.friendname Naya Naam`");
    }

    const db = loadFriends();
    const oldName = db[num]?.name || "Unknown";
    db[num] = { name: newName, updatedAt: new Date().toLocaleString() };
    saveFriends(db);

    const vcard =
      "BEGIN:VCARD\n" +
      "VERSION:3.0\n" +
      `FN:${newName}\n` +
      `TEL;type=CELL;type=VOICE;waid=${num}:+${num}\n` +
      "END:VCARD";

    await c.reply(`✅ *Friend Name Edited!*\n• Pehle: ${oldName}\n• Ab: *${newName}* (+${num})`);
    return await sock.sendMessage(
      c.from,
      { contacts: { displayName: newName, contacts: [{ vcard }] } },
      { quoted: c.msg }
    );
  });
};
