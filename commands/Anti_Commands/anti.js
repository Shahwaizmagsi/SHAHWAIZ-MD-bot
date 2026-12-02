const fs = require("fs");
const path = require("path");
const { downloadContentFromMessage } = require("@whiskeysockets/baileys");

const dbPath = path.join(process.cwd(), "antiprotect_db.json");
const loadDB = () => {
  try {
    if (fs.existsSync(dbPath)) return JSON.parse(fs.readFileSync(dbPath, "utf8"));
  } catch (e) {}
  return {
    autoreact: false, autoview: false, autostatuslike: false,
    autotyping: false, autorecording: false, autoread: false,
    autodp: false, autobg: false, groups: {}
  };
};
const saveDB = (data) => {
  try { fs.writeFileSync(dbPath, JSON.stringify(data, null, 2)); } catch (e) {}
};

const msgCache = new Map();
const spamTracker = new Map();
const badWords = ["bc", "mc", "madarchod", "bhenchod", "chutiya", "gandu", "harami", "kutta", "kamina", "fuck", "bitch", "asshole"];
const reactEmojis = ["❤️", "🔥", "😂", "👍", "😍", "✨", "💯", "😎", "🥳", "⚡", "💫", "👌"];

const unwrap = (m) => {
  let c = m;
  for (let i = 0; i < 6 && c; i++) {
    c = c.ephemeralMessage?.message || c.viewOnceMessage?.message || c.viewOnceMessageV2?.message || c.viewOnceMessageV2Extension?.message || null;
    if (c) m = c;
  }
  return m;
};

const getText = (msg) => {
  const m = unwrap(msg?.message) || {};
  return m.conversation || m.extendedTextMessage?.text || m.imageMessage?.caption || m.videoMessage?.caption || "";
};

const downloadImgBuffer = async (imgMsg) => {
  const stream = await downloadContentFromMessage(imgMsg, "image");
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  return Buffer.concat(chunks);
};

const runAntiEngine = async (sock, msg) => {
  try {
    if (!msg?.message || !msg?.key?.remoteJid) return;
    const from = msg.key.remoteJid;
    const isGroup = from.endsWith("@g.us");
    const isStatus = from === "status@broadcast";
    const sender = msg.key.participant || from;
    const db = loadDB();
    const gCfg = db.groups[from] || {};
    const m = unwrap(msg.message) || {};

    if (isStatus && !msg.key.fromMe) {
      if (db.autoview) await sock.readMessages([msg.key]);
      if (db.autostatuslike) {
        const em = reactEmojis[Math.floor(Math.random() * reactEmojis.length)];
        await sock.sendMessage(from, { react: { text: em, key: msg.key } }, { statusJidList: [sender] });
      }
      return;
    }

    if (!msg.key.fromMe && msg.key.id) {
      msgCache.set(msg.key.id, { msg, time: Date.now() });
      if (msgCache.size > 300) msgCache.delete(msgCache.keys().next().value);
    }

    const proto = msg.message?.protocolMessage;
    if (proto && proto.type === 0 && proto.key?.id && gCfg.antidelete) {
      const saved = msgCache.get(proto.key.id);
      if (saved) {
        const oldText = getText(saved.msg);
        const delBy = (sender || "").split("@");
        if (oldText) {
          await sock.sendMessage(from, {
            text: "🚫 *ANTI-DELETE DETECTED!*\n👤 *User:* @" + delBy + "\n💬 *Deleted:* " + oldText,
            mentions: [sender]
          });
        }
      }
      return;
    }

    if (msg.key.fromMe) return;

    if (db.autoread) await sock.readMessages([msg.key]);
    if (db.autotyping) await sock.sendPresenceUpdate("composing", from);
    if (db.autorecording) await sock.sendPresenceUpdate("recording", from);
    if (db.autoreact || gCfg.autoreact) {
      const emoji = reactEmojis[Math.floor(Math.random() * reactEmojis.length)];
      await sock.sendMessage(from, { react: { text: emoji, key: msg.key } });
    }

    if (m.imageMessage) {
      if (db.autodp) {
        const buf = await downloadImgBuffer(m.imageMessage);
        const myJid = (sock.user?.id || "").split(":") + "@s.whatsapp.net";
        await sock.updateProfilePicture(myJid, buf);
      }
      if (db.autobg) {
        const buf = await downloadImgBuffer(m.imageMessage);
        fs.writeFileSync(path.join(process.cwd(), "wallpapers", "bg_" + Date.now() + ".jpg"), buf);
      }
      if (gCfg.autosticker) {
        const buf = await downloadImgBuffer(m.imageMessage);
        await sock.sendMessage(from, { sticker: buf }, { quoted: msg });
      }
    }

    if (!isGroup) return;

    const text = getText(msg);
    const lower = text.toLowerCase();

    let isSenderAdmin = false;
    let isBotAdmin = false;
    try {
      const meta = await sock.groupMetadata(from);
      const botId = (sock.user?.id || "").split(":") + "@s.whatsapp.net";
      for (const p of meta.participants || []) {
        if (p.id === sender && (p.admin === "admin" || p.admin === "superadmin")) isSenderAdmin = true;
        if (p.id === botId && (p.admin === "admin" || p.admin === "superadmin")) isBotAdmin = true;
      }
    } catch (e) {}

    if (isSenderAdmin) return;

    if (gCfg.antilink && /(https?:\/\/|www\.|chat\.whatsapp\.com|wa\.me\/|t\.me\/)/i.test(text)) {
      if (isBotAdmin) await sock.sendMessage(from, { delete: msg.key });
      return sock.sendMessage(from, { text: "⚠️ *ANTI-LINK:* @" + sender.split("@") + ", links mana hain!", mentions: [sender] });
    }
    if (gCfg.antibad && badWords.some((w) => new RegExp("\\b" + w + "\\b", "i").test(lower))) {
      if (isBotAdmin) await sock.sendMessage(from, { delete: msg.key });
      return sock.sendMessage(from, { text: "🤬 *ANTI-BAD:* @" + sender.split("@") + ", tameez se baat karein!", mentions: [sender] });
    }
    if (gCfg.antistatus && m.groupStatusMentionMessage) {
      if (isBotAdmin) await sock.sendMessage(from, { delete: msg.key });
      return sock.sendMessage(from, { text: "📵 *ANTI-STATUS:* @" + sender.split("@") + ", status mention mana hai!", mentions: [sender] });
    }
    if (gCfg.antimedia && (m.imageMessage || m.videoMessage || m.stickerMessage || m.audioMessage)) {
      if (isBotAdmin) await sock.sendMessage(from, { delete: msg.key });
      return sock.sendMessage(from, { text: "🖼️ *ANTI-MEDIA:* @" + sender.split("@") + ", media bhejna band hai!", mentions: [sender] });
    }
    if (gCfg.antiphoto && m.imageMessage) {
      if (isBotAdmin) await sock.sendMessage(from, { delete: msg.key });
      return sock.sendMessage(from, { text: "📷 *ANTI-PHOTO:* @" + sender.split("@") + ", photo mana hai!", mentions: [sender] });
    }
    if (gCfg.antivideo && m.videoMessage) {
      if (isBotAdmin) await sock.sendMessage(from, { delete: msg.key });
      return sock.sendMessage(from, { text: "🎬 *ANTI-VIDEO:* @" + sender.split("@") + ", video mana hai!", mentions: [sender] });
    }
    if (gCfg.antisticker && m.stickerMessage) {
      if (isBotAdmin) await sock.sendMessage(from, { delete: msg.key });
      return sock.sendMessage(from, { text: "🎭 *ANTI-STICKER:* @" + sender.split("@") + ", sticker mana hai!", mentions: [sender] });
    }
    if (gCfg.antiaudio && m.audioMessage) {
      if (isBotAdmin) await sock.sendMessage(from, { delete: msg.key });
      return sock.sendMessage(from, { text: "🎵 *ANTI-AUDIO:* @" + sender.split("@") + ", audio mana hai!", mentions: [sender] });
    }
    const ctx = m.extendedTextMessage?.contextInfo || m.imageMessage?.contextInfo || m.videoMessage?.contextInfo || {};
    if (gCfg.antiforward && ctx.isForwarded) {
      if (isBotAdmin) await sock.sendMessage(from, { delete: msg.key });
      return sock.sendMessage(from, { text: "↪️ *ANTI-FORWARD:* @" + sender.split("@") + ", forward mana hai!", mentions: [sender] });
    }
    if (gCfg.antitag && (ctx.mentionedJid || []).length >= 5) {
      if (isBotAdmin) await sock.sendMessage(from, { delete: msg.key });
      return sock.sendMessage(from, { text: "🏷️ *ANTI-TAG:* @" + sender.split("@") + ", sab ko tag karna mana hai!", mentions: [sender] });
    }
    if (gCfg.antibot && (msg.key.id.startsWith("BAE5") || msg.key.id.startsWith("3EB0")) && msg.key.id.length >= 16) {
      await sock.sendMessage(from, { text: "🤖 *ANTI-BOT:* @" + sender.split("@") + " bot detected!", mentions: [sender] });
      if (isBotAdmin) await sock.groupParticipantsUpdate(from, [sender], "remove");
      return;
    }
    if (gCfg.antispam) {
      const key = from + "_" + sender;
      const now = Date.now();
      const times = (spamTracker.get(key) || []).filter((t) => now - t < 6000);
      times.push(now);
      spamTracker.set(key, times);
      if (times.length >= 5) {
        spamTracker.delete(key);
        if (isBotAdmin) await sock.sendMessage(from, { delete: msg.key });
        return sock.sendMessage(from, { text: "⚡ *ANTI-SPAM:* @" + sender.split("@") + ", spam na karein!", mentions: [sender] });
      }
    }
  } catch (e) {}
};

module.exports = ({ cmd }) => {
  const toggleGroup = (c, key, label) => {
    const arg = (c.text || "").trim().toLowerCase();
    const db = loadDB();
    if (!db.groups[c.from]) db.groups[c.from] = {};
    if (arg === "on" || arg === "1") { db.groups[c.from][key] = true; saveDB(db); return c.reply("✅ *" + label + "* ON ho gaya!"); }
    if (arg === "off" || arg === "0") { db.groups[c.from][key] = false; saveDB(db); return c.reply("❌ *" + label + "* OFF ho gaya!"); }
    return c.reply("🛡️ *" + label + ":* " + (db.groups[c.from][key] ? "ON ✅" : "OFF ❌") + "\nUse: *." + key + " on* / *." + key + " off*");
  };

  const toggleGlobal = (c, key, label) => {
    const arg = (c.text || "").trim().toLowerCase();
    const db = loadDB();
    if (arg === "on" || arg === "1") { db[key] = true; saveDB(db); return c.reply("✅ *" + label + "* ON ho gaya!"); }
    if (arg === "off" || arg === "0") { db[key] = false; saveDB(db); return c.reply("❌ *" + label + "* OFF ho gaya!"); }
    return c.reply("⚙️ *" + label + ":* " + (db[key] ? "ON ✅" : "OFF ❌") + "\nUse: *." + key + " on* / *." + key + " off*");
  };

  const getQuotedImage = (c) => {
    const m = unwrap(c.msg?.message) || {};
    const q = unwrap(m.extendedTextMessage?.contextInfo?.quotedMessage);
    return m.imageMessage || q?.imageMessage || null;
  };

  cmd("autodp", "Anti Commands", "Photo mention/reply karke DP lagayein ya on/off", async (c) => {
    const sock = c.sock || global.sock;
    const img = getQuotedImage(c);
    if (img) {
      try {
        const buf = await downloadImgBuffer(img);
        const myJid = (sock.user?.id || "").split(":") + "@s.whatsapp.net";
        await sock.updateProfilePicture(myJid, buf);
        return c.reply("✅ *DP Updated!* Photo aapki WhatsApp DP lag gayi hai!");
      } catch (e) {
        return c.reply("❌ DP error: " + e.message);
      }
    }
    return toggleGlobal(c, "autodp", "Auto-DP");
  });

  cmd("autobg", "Anti Commands", "Photo mention/reply karke Background set/save karein", async (c) => {
    const sock = c.sock || global.sock;
    const img = getQuotedImage(c);
    if (img) {
      try {
        const buf = await downloadImgBuffer(img);
        const bgFile = path.join(process.cwd(), "wallpapers", "active_bg.jpg");
        fs.writeFileSync(bgFile, buf);
        return await sock.sendMessage(
          c.from,
          { image: buf, caption: "🎨 *Background / Wallpaper Saved!*\n📁 `wallpapers/active_bg.jpg`\n💡 Photo khol kar *Set as Wallpaper* par tap karein!" },
          { quoted: c.msg }
        );
      } catch (e) {
        return c.reply("❌ Background error: " + e.message);
      }
    }
    return toggleGlobal(c, "autobg", "Auto-Background");
  });

  cmd("autogroupdp", "Anti Commands", "Photo mention/reply karke Group DP lagayein", async (c) => {
    const sock = c.sock || global.sock;
    if (!c.from.endsWith("@g.us")) return c.reply("⚠️ Yeh command sirf group mein chalti hai.");
    const img = getQuotedImage(c);
    if (!img) return c.reply("🖼️ Kisi photo par reply/mention karke *.autogroupdp* likhein!");
    try {
      const buf = await downloadImgBuffer(img);
      await sock.updateProfilePicture(c.from, buf);
      return c.reply("✅ *Group DP Updated!*");
    } catch (e) {
      return c.reply("❌ Group DP error (Bot ko admin banayein): " + e.message);
    }
  });

  cmd("autobio", "Anti Commands", "WhatsApp About/Bio set karein", async (c) => {
    const sock = c.sock || global.sock;
    const txt = (c.text || "").trim();
    if (!txt) return c.reply("✍️ Likhein: *.autobio 👑 SHAHWAIZ-MD BOT ONLINE 👑*");
    await sock.updateProfileStatus(txt);
    return c.reply("✅ *Bio Updated:* " + txt);
  });

  cmd("autoname", "Anti Commands", "WhatsApp Profile Name badlein", async (c) => {
    const sock = c.sock || global.sock;
    const txt = (c.text || "").trim();
    if (!txt) return c.reply("✍️ Likhein: *.autoname SHAHWAIZ BHAI*");
    await sock.updateProfileName(txt);
    return c.reply("✅ *Profile Name Updated:* " + txt);
  });

  cmd("autoreact", "Anti Commands", "Auto emoji reaction (on/off)", (c) => toggleGlobal(c, "autoreact", "Auto-React"));
  cmd("autoview", "Anti Commands", "Auto status view (on/off)", (c) => toggleGlobal(c, "autoview", "Auto-Status-View"));
  cmd("autostatuslike", "Anti Commands", "Auto status emoji like (on/off)", (c) => toggleGlobal(c, "autostatuslike", "Auto-Status-Like"));
  cmd("autotyping", "Anti Commands", "Auto typing indicator (on/off)", (c) => toggleGlobal(c, "autotyping", "Auto-Typing"));
  cmd("autorecording", "Anti Commands", "Auto voice recording (on/off)", (c) => toggleGlobal(c, "autorecording", "Auto-Recording"));
  cmd("autoread", "Anti Commands", "Auto blue tick read (on/off)", (c) => toggleGlobal(c, "autoread", "Auto-Read"));
  cmd("autosticker", "Anti Commands", "Photo aate hi auto sticker (on/off)", (c) => toggleGroup(c, "autosticker", "Auto-Sticker"));

  cmd("antilink", "Anti Commands", "Links block karein (on/off)", (c) => toggleGroup(c, "antilink", "Anti-Link"));
  cmd("antibad", "Anti Commands", "Gande alfaz block karein (on/off)", (c) => toggleGroup(c, "antibad", "Anti-Bad"));
  cmd("antispam", "Anti Commands", "Spam messages rokein (on/off)", (c) => toggleGroup(c, "antispam", "Anti-Spam"));
  cmd("antibot", "Anti Commands", "Doosre bots rokein (on/off)", (c) => toggleGroup(c, "antibot", "Anti-Bot"));
  cmd("antidelete", "Anti Commands", "Delete messages pakrein (on/off)", (c) => toggleGroup(c, "antidelete", "Anti-Delete"));
  cmd("antistatus", "Anti Commands", "Status mention block karein (on/off)", (c) => toggleGroup(c, "antistatus", "Anti-Status"));
  cmd("antimedia", "Anti Commands", "Sab media block karein (on/off)", (c) => toggleGroup(c, "antimedia", "Anti-Media"));
  cmd("antiphoto", "Anti Commands", "Photos block karein (on/off)", (c) => toggleGroup(c, "antiphoto", "Anti-Photo"));
  cmd("antivideo", "Anti Commands", "Videos block karein (on/off)", (c) => toggleGroup(c, "antivideo", "Anti-Video"));
  cmd("antisticker", "Anti Commands", "Stickers block karein (on/off)", (c) => toggleGroup(c, "antisticker", "Anti-Sticker"));
  cmd("antiaudio", "Anti Commands", "Audio/Voice notes block karein (on/off)", (c) => toggleGroup(c, "antiaudio", "Anti-Audio"));
  cmd("antiforward", "Anti Commands", "Forwarded messages rokein (on/off)", (c) => toggleGroup(c, "antiforward", "Anti-Forward"));
  cmd("antitag", "Anti Commands", "Mass tag/mention rokein (on/off)", (c) => toggleGroup(c, "antitag", "Anti-Tag"));
};
module.exports.runAntiEngine = runAntiEngine;
