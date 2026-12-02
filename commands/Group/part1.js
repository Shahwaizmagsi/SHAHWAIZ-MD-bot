const { downloadContentFromMessage } = require("@whiskeysockets/baileys");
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
const { generateWAMessageFromContent, proto } = require("@whiskeysockets/baileys");
const crypto = require("crypto");

module.exports = ({ cmd, db, saveDb, num }) => {
  if (!db.rules) db.rules = {};
  if (!db.welcome) db.welcome = {};
  if (!db.goodbye) db.goodbye = {};
  if (!db.polls) db.polls = {};

  const getTargets = (c) => {
    const m = c.msg?.message?.extendedTextMessage?.contextInfo;
    if (m?.mentionedJid?.length) return m.mentionedJid;
    if (m?.participant) return [m.participant];
    if (c.text) { const n = c.text.replace(/\D/g, ""); if (n.length >= 10) return [n + "@s.whatsapp.net"]; }
    return [];
  };

  const sendSafePoll = async (c, question, options) => {
    const sock = c.sock || global.sock;
    try {
      // 1st Try: Native WhatsApp Poll (Fixed question string + encKey)
      await sock.sendMessage(c.from, {
        poll: {
          name: String(question),
          values: options.map(String),
          selectableCount: 1
        }
      });
    } catch {
      try {
        // 2nd Try: Direct proto pollCreationMessageV3 relay
        const pollMsg = generateWAMessageFromContent(c.from, {
          messageContextInfo: { messageSecret: crypto.randomBytes(32) },
          pollCreationMessageV3: {
            name: String(question),
            options: options.map(o => ({ optionName: String(o) })),
            selectableOptionsCount: 1
          }
        }, { userJid: sock.user.id });
        await sock.relayMessage(c.from, pollMsg.message, { messageId: pollMsg.key.id });
      } catch {
        // 3rd Fallback: Interactive Live Poll Card (.vote 1 / .vote 2)
        db.polls[c.from] = { question, options, votes: {} };
        if (typeof saveDb === "function") saveDb();
        let txt = `📊 *LIVE POLL*\n━━━━━━━━━━━━━━━━━━\n❓ *${question}*\n\n`;
        options.forEach((opt, i) => {
          txt += `*${i + 1}.* ${opt} — _(0 votes)_\n`;
        });
        txt += `\n🗳️ *Vote dene ke liye likhein:*\n*.vote 1* ya *.vote 2*`;
        await c.reply(txt);
      }
    }
  };

  cmd("poll", "Group", "Create Poll (.poll Sawal | Opt 1 | Opt 2)", async (c) => {
    if (!c.text || !c.text.includes("|")) return c.reply("📊 *Format:* .poll Sawal | Opt 1 | Opt 2");
    const p = c.text.split("|").map(s => s.trim()).filter(Boolean);
    if (p.length < 3) return c.reply("❌ 1 sawal aur kam az kam 2 options likhein!");
    await sendSafePoll(c, p.at(0), p.slice(1, 13));
  });

  cmd("vote", "Group", "Vote in active poll (.vote 1)", async (c) => {
    const poll = db.polls[c.from];
    if (!poll) return c.reply("❌ Is chat mein koi active poll nahi hai.");
    const choice = parseInt(c.text) - 1;
    if (isNaN(choice) || !poll.options[choice]) return c.reply(`❌ 1 se ${poll.options.length} ke darmiyan number likhein.`);
    const voter = c.sender || c.msg?.key?.participant || c.from;
    poll.votes[voter] = choice;
    if (typeof saveDb === "function") saveDb();

    const counts = poll.options.map((_, idx) => Object.values(poll.votes).filter(v => v === idx).length);
    let txt = `📊 *POLL RESULTS UPDATED*\n━━━━━━━━━━━━━━━━━━\n❓ *${poll.question}*\n\n`;
    poll.options.forEach((opt, i) => {
      txt += `*${i + 1}.* ${opt} — *(${counts[i]} votes)*\n`;
    });
    await c.reply(txt);
  });

  cmd("groupinfo", "Group", "Chat/Group Info", async (c) => {
    const sock = c.sock || global.sock;
    if (!c.isGroup) return c.reply("👤 *PERSONAL INFO*\nNumber: +" + num(c.from));
    const meta = c.meta || await sock.groupMetadata(c.from);
    c.reply("🏰 *GROUP INFO*\nName: " + meta.subject + "\nMembers: " + meta.participants.length);
  });

  cmd("admins", "Group", "Admin list", async (c) => {
    const sock = c.sock || global.sock;
    if (!c.isGroup) return sock.sendMessage(c.from, { text: "👑 Admin: @" + num(c.from), mentions: [c.from] });
    const meta = c.meta || await sock.groupMetadata(c.from);
    const adm = meta.participants.filter(p => p.admin).map(p => p.id);
    await sock.sendMessage(c.from, { text: "👑 *ADMINS:*\n" + adm.map((a, i) => (i+1)+". @"+num(a)).join("\n"), mentions: adm });
  });

  cmd("tagall", "Group", "Mention all", async (c) => {
    const sock = c.sock || global.sock;
    const t = c.text || "📢 *Attention!*";
    if (!c.isGroup) return sock.sendMessage(c.from, { text: t + "\n@" + num(c.from), mentions: [c.from] });
    const meta = c.meta || await sock.groupMetadata(c.from);
    const m = meta.participants.map(p => p.id);
    await sock.sendMessage(c.from, { text: t + "\n\n" + m.map(x => "• @"+num(x)).join("\n"), mentions: m });
  });

  cmd("hidetag", "Group", "Hidden mention", async (c) => {
    const sock = c.sock || global.sock;
    const t = c.text || "📢 *Notice!*";
    if (!c.isGroup) return sock.sendMessage(c.from, { text: t, mentions: [c.from] });
    const meta = c.meta || await sock.groupMetadata(c.from);
    await sock.sendMessage(c.from, { text: t, mentions: meta.participants.map(p => p.id) });
  });

  cmd("kick", "Group", "Remove member", async (c) => {
    if (!c.isGroup || !c.isAdmin || !c.isBotAdmin) return c.reply("❌ Group + Admin role zaroori hai!");
    const t = getTargets(c);
    if (!t.length) return c.reply("⚠️ Jisay nikalna hai usay mention ya reply karein!");
    const sock = c.sock || global.sock;
    const meta = c.meta || await sock.groupMetadata(c.from);
    const adminJid = c.sender;
    const adminNum = num(adminJid);
    const reasonText = (c.text || "").replace(/@\d+/g, "").replace(/\+?\d[\d\s-]{7,}/g, "").trim() || "Group Rules Violation";
    const timeStr = new Date().toLocaleTimeString("en-PK", { timeZone: "Asia/Karachi", hour: "2-digit", minute: "2-digit" });

    for (const userJid of t) {
      const part = (meta.participants || []).find(p => p.id === userJid || p.lid === userJid || p.jid === userJid);
      const realJid = (part && part.jid && part.jid.endsWith("@s.whatsapp.net"))
        ? part.jid
        : (part && part.phoneNumber)
          ? String(part.phoneNumber).replace(/\D/g, "") + "@s.whatsapp.net"
          : userJid;

      const warnMsg = `⚠️ *GROUP REMOVAL NOTICE* ⚠️\n\nAp ko group *${meta.subject}* se kick kia jaa rha ha aur q kia jaa rha ha further ADMIN se poacho.\n\n👮 *ADMIN NUMBER:* 923711951785\n👑 *OWNER NUMBER:* 923711951785\n📝 *REASON:* ${reasonText}`;

      try {
        await sock.sendMessage(realJid, { text: warnMsg });
      } catch (e) {
        if (realJid !== userJid) {
          try { await sock.sendMessage(userJid, { text: warnMsg }); } catch {}
        }
      }
    }

    await new Promise(r => setTimeout(r, 1500));
    await sock.groupParticipantsUpdate(c.from, t, "remove");

    const updatedMeta = await sock.groupMetadata(c.from).catch(() => meta);
    const remCount = updatedMeta?.participants?.length || Math.max(0, (meta.participants?.length || 1) - t.length);
    const kickedList = t.map(u => `@${num(u)}`).join(", ");

    const card = [
      "┏━━━━━━━━━━━━━━━━━━┓",
      "   🚫 *MEMBER REMOVED* 🚫",
      "┗━━━━━━━━━━━━━━━━━━┛",
      `👤 *Removed:* ${kickedList}`,
      `👮 *Admin Removed:* @${adminNum}`,
      `🏠 *Group:* ${meta.subject}`,
      `📝 *Reason:* ${reasonText}`,
      `👥 *Members Left:* ${remCount}`,
      `⏰ *Time:* ${timeStr}`,
      "━━━━━━━━━━━━━━━━━━━━",
      "👑 *𝐒𝐇𝐀𝐇𝐖𝐀𝐈𝐙-𝐌𝐃 𝐁𝐎𝐓*"
    ].join("\n");

    await sock.sendMessage(c.from, { text: card, mentions: [...t, adminJid] }, { quoted: c.msg || c.m });
  });

  cmd("groupname", "Group", "Group ka naam change karein", async (c) => {
    if (!c.isGroup || !c.isAdmin || !c.isBotAdmin) return c.reply("❌ Group + Admin role zaroori hai!");
    const raw = (c.text || "").trim();
    const newName = raw.replace(/^\{\s*|\s*\}$/g, "").trim();
    if (!newName) return c.reply("⚠️ Naya naam likhein!\nExample: *.groupname { Shahwaiz Official }* ya *.groupname Shahwaiz Official*");
    if (newName.length > 100) return c.reply("❌ Group ka naam 100 characters se chota hona chahiye!");

    const sock = c.sock || global.sock;
    const meta = c.meta || await sock.groupMetadata(c.from);
    const oldName = meta.subject || "Unknown";
    const adminNum = num(c.sender);

    await sock.groupUpdateSubject(c.from, newName);

    const card = [
      "┏━━━━━━━━━━━━━━━━━━┓",
      "   ✏️ *GROUP NAME UPDATED* ✏️",
      "┗━━━━━━━━━━━━━━━━━━┛",
      `📛 *Old Name:* ${oldName}`,
      `✅ *New Name:* ${newName}`,
      `👮 *Changed By:* @${adminNum}`,
      "━━━━━━━━━━━━━━━━━━━━",
      "👑 *𝐒𝐇𝐀𝐇𝐖𝐀𝐈𝐙-𝐌𝐃 𝐁𝐎𝐓*"
    ].join("\n");

    await sock.sendMessage(c.from, { text: card, mentions: [c.sender] }, { quoted: c.msg || c.m });
  });

  cmd("groupbio", "Group", "Group ka bio/description change karein", async (c) => {
    if (!c.isGroup || !c.isAdmin || !c.isBotAdmin) return c.reply("❌ Group + Admin role zaroori hai!");
    const raw = (c.text || "").trim();
    const newBio = raw.replace(/^\{\s*|\s*\}$/g, "").trim();
    if (!newBio) return c.reply("⚠️ Naya bio likhein!\nExample: *.groupbio { Welcome to our group }* ya *.groupbio Welcome to our group*");

    const sock = c.sock || global.sock;
    const meta = c.meta || await sock.groupMetadata(c.from);
    const oldBio = (meta.desc || "No Bio").slice(0, 60);
    const adminNum = num(c.sender);

    await sock.groupUpdateDescription(c.from, newBio);

    const card = [
      "┏━━━━━━━━━━━━━━━━━━┓",
      "   📝 *GROUP BIO UPDATED* 📝",
      "┗━━━━━━━━━━━━━━━━━━┛",
      `📛 *Old Bio:* ${oldBio}`,
      `✅ *New Bio:* ${newBio}`,
      `👮 *Changed By:* @${adminNum}`,
      "━━━━━━━━━━━━━━━━━━━━",
      "👑 *𝐒𝐇𝐀𝐇𝐖𝐀𝐈𝐙-𝐌𝐃 𝐁𝐎𝐓*"
    ].join("\n");

    await sock.sendMessage(c.from, { text: card, mentions: [c.sender] }, { quoted: c.msg || c.m });
  });

  const setGroupPhotoHandler = async (c) => {
    if (!c.isGroup || !c.isAdmin || !c.isBotAdmin) return c.reply("❌ Group + Admin role zaroori hai!");
    const sock = c.sock || global.sock;
    const m = c.msg || c.m;
    const msgContent = m?.message || {};
    const quotedMsg = msgContent?.extendedTextMessage?.contextInfo?.quotedMessage || c.quoted?.message || {};
    const imgMsg = msgContent.imageMessage || quotedMsg.imageMessage;

    if (!imgMsg) {
      return c.reply("⚠️ Kisi photo ko *reply* karke *.groupphoto* likhein ya photo ke *caption* mein *.groupphoto* likh kar bhejein!");
    }

    const stream = await downloadContentFromMessage(imgMsg, "image");
    let buffer = Buffer.from([]);
    for await (const chunk of stream) {
      buffer = Buffer.concat([buffer, chunk]);
    }

    await sock.updateProfilePicture(c.from, buffer);

    const meta = c.meta || await sock.groupMetadata(c.from);
    const adminNum = num(c.sender);

    const card = [
      "┏━━━━━━━━━━━━━━━━━━┓",
      "  🖼️ *GROUP PHOTO UPDATED* 🖼️",
      "┗━━━━━━━━━━━━━━━━━━┛",
      `🏠 *Group:* ${meta.subject}`,
      `✅ *Status:* New DP Applied`,
      `👮 *Changed By:* @${adminNum}`,
      "━━━━━━━━━━━━━━━━━━━━",
      "👑 *𝐒𝐇𝐀𝐇𝐖𝐀𝐈𝐙-𝐌𝐃 𝐁𝐎𝐓*"
    ].join("\n");

    await sock.sendMessage(c.from, { text: card, mentions: [c.sender] }, { quoted: m });
  };

  // cmd("groupphoto", "Group", "Group ki DP/photo change karein", setGroupPhotoHandler);
  cmd("groupprofile", "Group", "Group ki profile photo change karein", setGroupPhotoHandler);



  cmd("add", "Group", "Add member", async (c) => {
    if (!c.isGroup || !c.isAdmin || !c.isBotAdmin) return c.reply("❌ Group + Admin role zaroori hai!");
    const t = getTargets(c); if (!t.length) return c.reply("Number likhein!");
    await (c.sock || global.sock).groupParticipantsUpdate(c.from, t, "add"); c.reply("✅ Added!");
  });

  cmd("promote", "Group", "Make admin", async (c) => {
    if (!c.isGroup || !c.isAdmin || !c.isBotAdmin) return c.reply("❌ Group + Admin role zaroori hai!");
    const t = getTargets(c); if (!t.length) return c.reply("Mention ya reply karein!");
    await (c.sock || global.sock).groupParticipantsUpdate(c.from, t, "promote"); c.reply("👑 Promoted!");
  });

  cmd("demote", "Group", "Remove admin", async (c) => {
    if (!c.isGroup || !c.isAdmin || !c.isBotAdmin) return c.reply("❌ Group + Admin role zaroori hai!");
    const t = getTargets(c); if (!t.length) return c.reply("Mention ya reply karein!");
    await (c.sock || global.sock).groupParticipantsUpdate(c.from, t, "demote"); c.reply("✅ Demoted!");
  });

  const lock = async (c, l) => {
    if (!c.isGroup || !c.isAdmin || !c.isBotAdmin) return c.reply("❌ Group + Admin role zaroori hai!");
    await (c.sock || global.sock).groupSettingUpdate(c.from, l ? "announcement" : "not_announcement");
    c.reply(l ? "🔒 Group Closed/Muted!" : "🔓 Group Opened/Unmuted!");
  };

  cmd("close", "Group", "Close group", c => lock(c, true));
  cmd("mute", "Group", "Mute group", c => lock(c, true));
  cmd("open", "Group", "Open group", c => lock(c, false));
  cmd("unmute", "Group", "Unmute group", c => lock(c, false));
  cmd("rules", "Group", "Rules", c => { if (c.text) { db.rules[c.from] = c.text; saveDb(); return c.reply("✅ Saved!"); } c.reply(db.rules[c.from] || "📜 Respect everyone & no spam."); });
  cmd("goodbye", "Group", "Goodbye", c => { if (c.text) { db.goodbye[c.from] = c.text; saveDb(); return c.reply("✅ Saved!"); } c.reply(typeof db.goodbye[c.from] === "string" ? db.goodbye[c.from] : "👋 Goodbye!"); });

  for (let p = 1; p <= 60; p++) {
    cmd("qpoll" + p, "Group", "Quick Poll #" + p, async (c) => {
      await sendSafePoll(c, c.text || "Poll #" + p, ["Haan ✅", "Nahi ❌", "Shayad 🤔"]);
    });
  }
};
