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
const contactsFile = path.join(__dirname, "../../contacts.json");

const persistContacts = () => {
  try {
    fs.writeFileSync(contactsFile, JSON.stringify({
      contacts: global.contacts || {},
      lidMap: global.lidMap || {}
    }));
  } catch {}
};

module.exports = ({ cmd }) => {
  const resolveTargetAndJid = async (sock, c, isGroupDp = false) => {
    const isGroup = c.from && c.from.endsWith("@g.us");
    const ctx = c.msg?.message?.extendedTextMessage?.contextInfo || {};
    const quoted = ctx.participant;
    const mentioned = ctx.mentionedJid?.at(0);
    const rawArg = (c.text || c.q || (c.body || "").replace(/^\.\S+\s*/i, "")).trim();
    const typedNum = rawArg.replace(/[^0-9]/g, "");
    const typedJid = typedNum.length >= 10 ? typedNum + "@s.whatsapp.net" : null;

    let target = c.from;
    if (isGroupDp) {
      target = c.from;
    } else if (isGroup) {
      target = quoted || mentioned || typedJid;
    } else {
      target = quoted || typedJid || c.from;
    }

    if (!target) return { target: null, mappedJid: "" };

    let mappedJid = global.lidMap?.[target] || c.msg?.key?.remoteJidAlt || c.msg?.key?.participantAlt || "";
    if (!mappedJid && target.endsWith("@lid") && sock.signalRepository?.lidMapping?.getPNForLID) {
      try {
        const pn = await sock.signalRepository.lidMapping.getPNForLID(target);
        if (pn) mappedJid = pn.includes("@") ? pn : pn.split(":")[0] + "@s.whatsapp.net";
      } catch {}
    }
    return { target, mappedJid };
  };

  cmd("savename", "Media", "Kisi bhi contact ka saved naam set karein", async (c) => {
    const sock = c.sock || global.sock;
    const rawText = (c.text || c.q || (c.body || "").replace(/^\.\S+\s*/i, "")).trim();
    if (!rawText) {
      return c.reply("📝 *Istemaal:* Kisi ki chat mein likhein:\n`.savename بد لحاظ لڑکی`\nYa group mein reply karke:\n`.savename Ali`");
    }

    const { target, mappedJid } = await resolveTargetAndJid(sock, c, false);
    if (!target || target.endsWith("@g.us")) {
      return c.reply("❌ Group mein kisi ke message par reply karke `.savename Naam` likhein.");
    }

    global.contacts = global.contacts || {};
    global.lidMap = global.lidMap || {};

    global.contacts[target] = { ...(global.contacts[target] || {}), id: target, name: rawText };
    if (mappedJid) {
      global.contacts[mappedJid] = { ...(global.contacts[mappedJid] || {}), id: mappedJid, name: rawText };
      global.lidMap[target] = mappedJid;
      global.lidMap[mappedJid] = target;
    }
    persistContacts();

    return c.reply(`✅ Contact Name save ho gaya!\n👤 *Name:* ${decodeQP(rawText)}`);
  });

  const getProfilePic = async (c, isGroupDp = false) => {
    const sock = c.sock || global.sock;
    const isGroup = c.from && c.from.endsWith("@g.us");

    if (isGroupDp && !isGroup) {
      return c.reply("❌ Yeh command sirf Group mein kaam karti hai.");
    }

    const { target, mappedJid } = await resolveTargetAndJid(sock, c, isGroupDp);
    if (!target) {
      return c.reply("🖼️ Kisi ke message par *reply* karein, *@mention* karein, ya number likhein!\n*Misal:* .dp 923001234567");
    }

    try {
      const ppUrl = await sock.profilePictureUrl(target, "image");
      if (!ppUrl) {
        return c.reply("❌ Is user ki Profile DP private hai ya lagi hui nahi hai.");
      }

      const displayJid = mappedJid || target;
      let contactName = "+" + displayJid.split("@")[0].split(":")[0];

      if (isGroupDp) {
        try {
          const gm = await sock.groupMetadata(target);
          contactName = gm.subject || "Group DP";
        } catch {
          contactName = "Group DP";
        }
      } else {
        const myName = sock.user?.name || "";
        const c1 = global.contacts?.[target] || {};
        const c2 = mappedJid ? (global.contacts?.[mappedJid] || {}) : {};
        const s1 = sock.store?.contacts?.[target] || sock.contacts?.[target] || {};
        const s2 = mappedJid ? (sock.store?.contacts?.[mappedJid] || sock.contacts?.[mappedJid] || {}) : {};
        const metaPart = c.meta?.participants?.find(p => p.id === target || p.jid === target || (mappedJid && (p.id === mappedJid || p.jid === mappedJid))) || {};

        const candidates = [
          c2.name, c1.name, s2.name, s1.name,
          c2.verifiedName, c1.verifiedName, s2.verifiedName, s1.verifiedName,
          c2.notify, c1.notify, s2.notify, s1.notify,
          metaPart.name, metaPart.notify
        ].filter(n => n && n !== myName);

        if (candidates.length > 0) {
          contactName = candidates[0];
        }
      }

      const dpCaption = `┏━━━━━━━━━━━━━━━┓
 ✨ *𝐏𝐑𝐎𝐅𝐈𝐋𝐄 𝐃𝐎𝐖𝐍𝐋𝐎𝐀𝐃𝐄𝐃* ✨
┗━━━━━━━━━━━━━━━┛

╭─「 👤 *𝐔𝐒𝐄𝐑 𝐃𝐄𝐓𝐀𝐈𝐋𝐒* 」─╮
│ 🏷️ *𝐍𝐚𝐦𝐞:* ${contactName}
│ 📥 *𝐒𝐭𝐚𝐭𝐮𝐬:* Downloaded Successfully ✅
│ 👑 *𝐁𝐨𝐭:* 𝐒𝐇𝐀𝐇𝐖𝐀𝐈𝐙-𝐌𝐃
╰────────────────╯`;

      await sock.sendMessage(c.from, {
        image: { url: ppUrl },
        caption: dpCaption,
        contextInfo: {
          forwardingScore: 999,
          isForwarded: true,
          forwardedNewsletterMessageInfo: {
            newsletterJid: "120363414281687197@newsletter",
            newsletterName: "👑 𝐒𝐇𝐀𝐇𝐖𝐀𝐈𝐙-𝐌𝐃 𝐁𝐎𝐓 👑",
            serverMessageId: 1
          }
        }
      }, { quoted: c.msg });
    } catch (err) {
      c.reply("❌ Profile DP nahi mil saki (Shayad DP privacy par hai ya lagi hui nahi hai).");
    }
  };

  cmd("dp", "Media", "Kisi ki bhi Full HD Profile DP download karein", (c) => getProfilePic(c, false));
  cmd("getpp", "Media", "Download WhatsApp Profile Picture", (c) => getProfilePic(c, false));
  
  cmd("setname", "Group", "Group ka naam badlein", async (c) => {
    const sock = c.sock || global.sock;
    if (!c.from || !c.from.endsWith("@g.us")) return c.reply("❌ Yeh command sirf Group mein kaam karti hai.");
    const newName = (c.text || c.q || (c.body || "").replace(/^\.\S+\s*/i, "")).trim();
    if (!newName) return c.reply("📝 *Istemaal:* .setname Naya Group Name");
    try {
      await sock.groupUpdateSubject(c.from, newName);
      return c.reply(`✅ Group ka naam badal kar *${newName}* rakh diya gaya hai!`);
    } catch {
      return c.reply("❌ Group ka naam nahi badla ja saka (Bot ko Group Admin banayein).");
    }
  });

  cmd("groupdp", "Media", "Photo reply karke Group DP change karein", async (c) => {
    try {
      if (!c.isGroup) return c.reply("❌ Ye command sirf group mein chalti hai.");
      const bz = require("@whiskeysockets/baileys");
      const mm = c.msg?.message || {};
      const inner = mm.ephemeralMessage?.message || mm;
      const ctx = inner.extendedTextMessage?.contextInfo || inner.imageMessage?.contextInfo || {};
      const q = ctx.quotedMessage || {};
      const qi = q.imageMessage || q.ephemeralMessage?.message?.imageMessage || q.viewOnceMessage?.message?.imageMessage;
      const img = qi || inner.imageMessage;
      if (!img) {
      const cfg = require("../../config");
      const pk = new Date(Date.now() + 5 * 3600 * 1000);
      const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
      const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
      const dateStr = String(pk.getUTCDate()).padStart(2, "0") + " " + months[pk.getUTCMonth()] + " " + pk.getUTCFullYear() + " • " + days[pk.getUTCDay()];
      let hh = pk.getUTCHours();
      const ap = hh >= 12 ? "PM" : "AM";
      hh = hh % 12 || 12;
      const timeStr = String(hh).padStart(2, "0") + ":" + String(pk.getUTCMinutes()).padStart(2, "0") + " " + ap + " (PKT)";
      const quotes = [
        "Nayi DP, naya andaaz, group ki shaan barhaye aaj 🌸",
        "Tasveer wohi jo dil mein utar jaye, group ki raunaq barha jaye 🌹",
        "Har DP ek kahani hai, aaj group ko nayi pehchan do ✨",
        "Khoobsurat DP, khoobsurat group, khoobsurat log 💖",
        "Style apna, andaz apna, DP lagao sab se alag 😎",
        "Jahan acchi DP, wahan acchi shaan, group ka badhao maan 👑",
        "Chehra woh jo dil ko bha jaye, DP woh jo sab ko lubha jaye 💫"
      ];
      const quote = quotes[Math.floor(pk.getTime() / 86400000) % quotes.length];
      const txt =
        "╔═══════════════════════╗\n" +
        "   🖼️ 𝐆𝐑𝐎𝐔𝐏 𝐃𝐏 𝐂𝐇𝐀𝐍𝐆𝐄𝐑 🖼️\n" +
        "╚═══════════════════════╝\n\n" +
        "👑 𝐎𝐰𝐧𝐞𝐫 : " + cfg.ownerName + "\n" +
        "📞 𝐍𝐮𝐦𝐛𝐞𝐫 : +" + cfg.ownerNumber + "\n" +
        "📅 𝐃𝐚𝐭𝐞 : " + dateStr + "\n" +
        "⏰ 𝐓𝐢𝐦𝐞 : " + timeStr + "\n\n" +
        "╭───────────────────────╮\n" +
        "  " + quote + "\n" +
        "╰───────────────────────╯\n\n" +
        "📌 𝐆𝐑𝐎𝐔𝐏 𝐃𝐏 𝐂𝐇𝐀𝐍𝐆𝐄 𝐊𝐄 𝐋𝐈𝐘𝐄:\n" +
        "➤ Kisi bhi photo ko *mention / reply* karo\n" +
        "➤ Phir likho *.groupdp*\n" +
        "➤ Ya photo ke *caption* mein *.groupdp* likh kar bhejo\n\n" +
        "⚠️ Bot ka group *admin* hona zaroori hai\n\n" +
        "👑 𝐒𝐇𝐀𝐇𝐖𝐀𝐈𝐙-𝐌𝐃 𝐁𝐎𝐓 👑";
      return c.reply(txt);
    }
      const stream = await bz.downloadContentFromMessage(img, "image");
      let buf = Buffer.from([]);
      for await (const ch of stream) buf = Buffer.concat([buf, ch]);
      await c.sock.updateProfilePicture(c.from, buf);
      {
        const cfg = require("../../config");
        let gName = "Group", gCount = "N/A";
        try {
          const gm = await c.sock.groupMetadata(c.from);
          gName = gm.subject || gName;
          gCount = gm.participants ? String(gm.participants.length) : gCount;
        } catch {}
        const pk = new Date(Date.now() + 5 * 3600 * 1000);
        const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
        const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
        const dateStr = String(pk.getUTCDate()).padStart(2, "0") + " " + months[pk.getUTCMonth()] + " " + pk.getUTCFullYear() + " • " + days[pk.getUTCDay()];
        let hh = pk.getUTCHours();
        const ap = hh >= 12 ? "PM" : "AM";
        hh = hh % 12 || 12;
        const timeStr = String(hh).padStart(2, "0") + ":" + String(pk.getUTCMinutes()).padStart(2, "0") + ":" + String(pk.getUTCSeconds()).padStart(2, "0") + " " + ap + " (PKT)";
        const quotes = [
          "Nayi DP, naya andaaz, group ki shaan barhaye aaj 🌸",
          "Tasveer wohi jo dil mein utar jaye, group ki raunaq barha jaye 🌹",
          "Har DP ek kahani hai, aaj group ko nayi pehchan do ✨",
          "Khoobsurat DP, khoobsurat group, khoobsurat log 💖",
          "Style apna, andaz apna, DP lagao sab se alag 😎",
          "Jahan acchi DP, wahan acchi shaan, group ka badhao maan 👑",
          "Chehra woh jo dil ko bha jaye, DP woh jo sab ko lubha jaye 💫"
        ];
        const quote = quotes[Math.floor(pk.getTime() / 86400000) % quotes.length];
        const who = String(c.sender || "").split("@")[0].split(":")[0];
        const txt =
          "┏━━━━━━━━━━━━━━━━━━┓\n" +
          "   🖼️ *GROUP DP UPDATED* 🖼️\n" +
          "┗━━━━━━━━━━━━━━━━━━┛\n" +
          "📛 *Group:* " + gName + "\n" +
          "👥 *Members:* " + gCount + "\n" +
          "✅ *Status:* Nayi DP lag gayi\n" +
          "👮 *Changed By:* @" + who + "\n" +
          "━━━━━━━━━━━━━━━━━━━━\n" +
          "📅 *Date:* " + dateStr + "\n" +
          "⏰ *Time:* " + timeStr + "\n" +
          "━━━━━━━━━━━━━━━━━━━━\n" +
          "👑 *Owner:* " + cfg.ownerName + "\n" +
          "📞 *Owner No:* +" + cfg.ownerNumber + "\n" +
          "━━━━━━━━━━━━━━━━━━━━\n" +
          "💬 " + quote + "\n" +
          "━━━━━━━━━━━━━━━━━━━━\n" +
          "👑 *𝐒𝐇𝐀𝐇𝐖𝐀𝐈𝐙-𝐌𝐃 𝐁𝐎𝐓*";
        await c.sock.sendMessage(c.from, { image: buf, caption: txt, mentions: [c.sender] }, { quoted: c.msg });
        return;
      }
    } catch (e) {
      return c.reply("❌ Group DP nahi badli (Bot ko group admin banayein): " + e.message);
    }
  });

  cmd("groupphoto", "Media", "Group ki maujooda photo download karein", async (c) => {
    if (!c.isGroup) return c.reply("❌ Ye command sirf group mein chalti hai.");
    return getProfilePic(c, true);
  });
};
