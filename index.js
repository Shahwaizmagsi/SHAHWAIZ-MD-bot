require('./cmdguard.js');
require("./vv_hook");

const _groupMetaCache = new Map();
setInterval(() => _groupMetaCache.clear(), 10 * 60 * 1000);

const https = require("https"); https.globalAgent.keepAlive = false;
const dns = require("dns"); try { dns.setServers(["8.8.8.8", "1.1.1.1"]); } catch {}
const _origLog = console.log; console.log = (...a) => { if (typeof a[0] === "string" && a[0].startsWith("Closing session:")) return; _origLog(...a); };
const fs = require("fs");
const path = require("path");

process.on("uncaughtException",e=>console.error("Ignored:",e.message));process.on("unhandledRejection",e=>console.error("Ignored:",e.message));
require("dns").setDefaultResultOrder("ipv4first");

const {
  default: makeWASocket,
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion, fetchLatestWaWebVersion,
  Browsers,
  jidNormalizedUser,
} = require('@whiskeysockets/baileys');
const crypto = require('crypto');
global.crypto = crypto;
const pino = require('pino');
const readline = require('readline');
const config = require('./config');
const { registry, all, db, saveDb, num } = require('./commands');

const ask = (q) =>
  new Promise((res) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rl.question(q, (a) => { rl.close(); res(a.trim()); });
  });

const groupCache = new Map();
async function getGroupMetaFast(sock, jid) {
  const cached = groupCache.get(jid);
  if (cached && Date.now() - cached.time < 60000) return cached.data;
  const meta = await sock.groupMetadata(jid);
  groupCache.set(jid, { data: meta, time: Date.now() });
  return meta;
}

const msgCache = new Map();
global.msgCache = msgCache;
function cacheMsg(m) {
  if (!m?.key?.id) return;
  msgCache.set(m.key.id, m.message);

  try {
    if (!global.chatMsgKeys) global.chatMsgKeys = new Map();
    const rJid = m?.key?.remoteJid;
    if (rJid && m?.key?.id && rJid !== "status@broadcast") {
      if (!global.chatMsgKeys.has(rJid)) global.chatMsgKeys.set(rJid, []);
      const arr = global.chatMsgKeys.get(rJid);
      arr.push({ key: m.key, messageTimestamp: Number(m.messageTimestamp) || Math.floor(Date.now() / 1000) });
      if (arr.length > 200) arr.shift();
    }
  } catch {}

  try {
    const mm = m.message || {};
    const vo = mm.viewOnceMessageV2Extension?.message || mm.viewOnceMessageV2?.message || mm.viewOnceMessage?.message;
    const x = (vo || mm).imageMessage || (vo || mm).videoMessage || (vo || mm).audioMessage;
    if (vo || x?.viewOnce) console.log("[VO] aaya | mediaKey:", !!x?.mediaKey, "| url:", !!x?.url, "| directPath:", !!x?.directPath);
  } catch {}
  if (msgCache.size > 500) msgCache.delete(msgCache.keys().next().value);
}

global.handleMsg = (...x) => handle(...x);
async function handle(sock, msg) {
  if (!msg.message || msg.key.remoteJid === 'status@broadcast') return;
  
  
  try {
    const _cFrom = msg.key.remoteJid;
    if (_cFrom && _cFrom !== "status@broadcast" && msg.message && !msg.message.protocolMessage && !msg.message.reactionMessage) {
      if (!global._savedContacts) {
        try { global._savedContacts = JSON.parse(fs.readFileSync("./saved_contacts.json", "utf8")); } catch { global._savedContacts = {}; }
      }
      const _cIsGrp = _cFrom.endsWith("@g.us");
      const _rawIds = msg.key.fromMe
        ? [sock.user.id, sock.user.lid]
        : (_cIsGrp ? [msg.key.participantPn, msg.key.participant] : [msg.key.remoteJidAlt, _cFrom]);
      const _cleanIds = _rawIds.filter(Boolean).map(x => num(x) || x);

      // Find real phone number if available (e.g. 92317...)
      let _cKey = _cleanIds.find(n => /^92\d{10}$/.test(n) || (/^\d{10,13}$/.test(n) && !String(_rawIds.join(",")).includes(n + "@lid"))) || _cleanIds[0];
      for (const cid of _cleanIds) {
        if (global._savedContacts[cid]?.phone) {
          _cKey = global._savedContacts[cid].phone;
          break;
        }
      }

      if (_cKey) {
        if (!global._msgCounts) {
          try { global._msgCounts = JSON.parse(fs.readFileSync("./msg_counts.json", "utf8")); } catch { global._msgCounts = {}; }
        }
        if (!global._msgCounts[_cFrom]) global._msgCounts[_cFrom] = {};
        if (!global._msgCounts[_cFrom][_cKey]) global._msgCounts[_cFrom][_cKey] = { count: 0, name: "" };
        global._msgCounts[_cFrom][_cKey].count += 1;

        // Priority: 1. Custom/Saved Contact Name -> 2. PushName
        let resolvedName = "";
        for (const cid of [_cKey, ..._cleanIds]) {
          if (global._savedContacts[cid]?.name) {
            resolvedName = global._savedContacts[cid].name;
            break;
          }
        }
        if (msg.key.fromMe) {
          global._msgCounts[_cFrom][_cKey].name = "Shahwaiz Bhai";
        } else if (resolvedName) {
          global._msgCounts[_cFrom][_cKey].name = resolvedName;
        } else if (msg.pushName && !global._msgCounts[_cFrom][_cKey].name) {
          global._msgCounts[_cFrom][_cKey].name = msg.pushName;
        }

        if (!global._msgCountSaveTimer) {
          global._msgCountSaveTimer = setTimeout(() => {
            try { fs.writeFileSync("./msg_counts.json", JSON.stringify(global._msgCounts, null, 2)); } catch {}
            global._msgCountSaveTimer = null;
          }, 3000);
        }
      }
    }
  } catch {}

  const m = msg.message.ephemeralMessage?.message || msg.message;
    const text =
    m.conversation || m.extendedTextMessage?.text || m.imageMessage?.caption || m.videoMessage?.caption || '';
  if (!text) return;

  const from = msg.key.remoteJid;
  const isGroup = from.endsWith('@g.us');
  const sender = msg.key.fromMe ? jidNormalizedUser(sock.user.id) : isGroup ? msg.key.participant || '' : from;
  try { const { handleQuizAnswer } = require("./commands/Test/1_quiz"); if (await handleQuizAnswer(sock, msg)) return; } catch {}
  const prefix = config.prefix;
  if (!text.startsWith(prefix) && !(isGroup && db.antilink?.[from])) return;
  const isOwner = msg.key.fromMe || (Array.isArray(config.ownerNumbers) ? config.ownerNumbers.includes(num(sender)) : num(sender) === config.ownerNumber);

  let meta = null, isAdmin = false, isBotAdmin = false;
  if (isGroup) {
    meta = await getGroupMetaFast(sock, from);
    const admins = meta.participants
      .filter((p) => p.admin)
      .flatMap((p) => [num(p.id), num(p.jid || ""), num(p.phoneNumber || "")])
      .filter(Boolean);
    const senderNums = [num(sender), num(msg.key.participantPn || "")].filter(Boolean);
    const botNums = [num(sock.user.id), num(sock.user.lid || "")].filter(Boolean);
    isAdmin = senderNums.some((n) => admins.includes(n)) || isOwner;
    isBotAdmin = botNums.some((n) => admins.includes(n));
  }
  if (db.mode === 'self' && !isOwner) return;

  const body = text.slice(prefix.length).trim();
  const name = body.split(/\s+/)[0].toLowerCase();
  const rest = body.slice(name.length).trim();
  const command = registry.get(name);
  if (!command) return;

  const info = m.extendedTextMessage?.contextInfo || m.imageMessage?.contextInfo || m.videoMessage?.contextInfo || {};
  const c = {
    sock, msg, from, sender, isGroup, isOwner, isAdmin, isBotAdmin, meta, prefix, db, saveDb,
    text: rest,
    args: rest ? rest.split(/\s+/) : [],
    mentioned: info.mentionedJid || [],
    quotedSender: info.participant,
    quotedId: info.stanzaId,
    reply: (t) => sock.sendMessage(from, { text: t }, { quoted: msg }),
    image: (url, caption = '') => sock.sendMessage(from, { image: { url }, caption }, { quoted: msg }),
    send: (content) => sock.sendMessage(from, content),
  };

  if (command.owner && !isOwner) return c.reply('⛔ Ye command sirf owner ke liye hai.');
  if (command.group && !isGroup) return c.reply('👥 Ye command sirf group mein chalti hai.');
  if (command.admin && !isAdmin) return c.reply('⛔ Sirf group admins ye use kar sakte hain.');
  if (command.botAdmin && !isBotAdmin) return c.reply('🤖 Pehle mujhe group admin banao.');
  if (command.usage && !c.text && !command.optional) {
    return c.reply(`ℹ️ Use: *${prefix}${command.name} ${command.usage}*`);
  }

  try {
    sock.sendPresenceUpdate('composing', from).catch(() => {});
    await command.fn(c);
  } catch (e) {
    console.error(`[${name}]`, e);
    await c.reply(`❌ Error: ${e.message}`);
  }
}

let isStarting = false;
let activeSock = null;
async function start() {
  if (isStarting) return;
  isStarting = true;
  if (activeSock) { try { activeSock.ev.removeAllListeners(); activeSock.end(undefined); } catch {} activeSock = null; }
const number = (process.env.BOT_NUMBER || "923711951785").replace(/\D/g, "");
  const { state, saveCreds } = await 
  useMultiFileAuthState('session/' + number)
  const { version } = await fetchLatestBaileysVersion();
  const sock = makeWASocket({
    version,
    logger: pino({ level: 'silent' }),
    auth: state,
    printQRInTerminal: false,
    browser: ["Ubuntu", "Chrome", "20.0.04"],
    markOnlineOnConnect: true,
    generateHighQualityLinkPreview: false,
    getMessage: async (key) => msgCache.get(key.id) || { conversation: "" },
    syncFullHistory: false,
    shouldSyncHistoryMessage: (msg) => msg.syncType === 0 || msg.syncType === 1, connectTimeoutMs: 60000, defaultQueryTimeoutMs: 60000, keepAliveIntervalMs: 30000,
    cachedGroupMetadata: async (jid) => {
      if (_groupMetaCache.has(jid)) return _groupMetaCache.get(jid);
      return undefined;
    }, mediaUploadTimeoutMs: 3600000,
  });
  try { require("./antidelete_core").attachAntiDelete(sock); } catch (e) { console.error("AD Init:", e.message); }

  if (!sock.authState.creds.registered) {
    // using top number variable
    setTimeout(async () => {
      try {
        if (sock.authState.creds.registered || global.__pairShown) return;
        global.__pairShown = true;
        const code = await sock.requestPairingCode(number);
        console.log('\n🔑 Pairing code:', code.match(/.{1,4}/g).join('-'));
        console.log('WhatsApp > Linked Devices > Link with phone number > ye code dalo\n');
      } catch (e) {
        console.error('Pairing error:', e.message);
      }
    }, 6000);
  }

  activeSock = sock;
  global.sock = sock;
  try { require('./autovv')(sock); } catch (e) { console.log('autovv error:', e.message); }
  try { require('./msgtrack')(sock); } catch (e) { console.log('msgtrack error', e.message); }
  sock.ev.on('creds.update', saveCreds);

  try {
    if (!global._savedContacts) {
      try { global._savedContacts = JSON.parse(fs.readFileSync("./saved_contacts.json", "utf8")); } catch { global._savedContacts = {}; }
    }
    const _saveContact = (c) => {
      if (!c) return;
      const realName = c.name || c.verifiedName || "";
      const notifyName = c.notify || c.pushName || "";
      const ids = [c.id, c.lid, c.jid, c.phoneNumber].filter(Boolean);
      const realPhone = ids
        .filter(x => !String(x).includes("@lid"))
        .map(x => num(x))
        .find(n => n && n.length >= 10 && n.length <= 13) || "";
      for (const rawId of ids) {
        const clean = num(rawId) || rawId;
        if (!clean) continue;
        if (!global._savedContacts[clean]) global._savedContacts[clean] = {};
        if (realName) global._savedContacts[clean].name = realName;
        else if (notifyName && !global._savedContacts[clean].name) global._savedContacts[clean].name = notifyName;
        if (realPhone) global._savedContacts[clean].phone = realPhone;
      }
      if (realPhone && global._savedContacts[realPhone]?.name) {
        for (const rawId of ids) {
          const clean = num(rawId) || rawId;
          if (clean && global._savedContacts[clean]) global._savedContacts[clean].name = global._savedContacts[realPhone].name;
        }
      }
    };
    const _flushContacts = () => {
      try { fs.writeFileSync("./saved_contacts.json", JSON.stringify(global._savedContacts, null, 2)); } catch {}
    };
    sock.ev.on("contacts.upsert", (list) => { (list || []).forEach(_saveContact); _flushContacts(); });
    sock.ev.on("contacts.update", (list) => { (list || []).forEach(_saveContact); _flushContacts(); });
    sock.ev.on("chats.upsert", (list) => { (list || []).forEach(_saveContact); _flushContacts(); });
    sock.ev.on("messaging-history.set", ({ contacts: cList, chats: chList }) => {
      (cList || []).forEach(_saveContact);
      (chList || []).forEach(_saveContact);
      _flushContacts();
    });
  } catch {}

  const _origGroupMeta = sock.groupMetadata.bind(sock);
  sock.groupMetadata = async (jid) => {
    if (_groupMetaCache.has(jid)) return _groupMetaCache.get(jid);
    try {
      const meta = await _origGroupMeta(jid);
      if (meta) _groupMetaCache.set(jid, meta);
      return meta;
    } catch (e) {
      if (_groupMetaCache.has(jid)) return _groupMetaCache.get(jid);
      return { id: jid, subject: "Group", participants: [] };
    }
  };

const contactsFile = path.join(__dirname, "contacts.json");
global.contacts = {};
global.lidMap = {};
try {
  if (fs.existsSync(contactsFile)) {
    const saved = JSON.parse(fs.readFileSync(contactsFile, "utf8"));
    global.contacts = saved.contacts || {};
    global.lidMap = saved.lidMap || {};
  }
} catch {}
let contactSaveTimer = null;
const saveContacts = () => {
  if (contactSaveTimer) return;
  contactSaveTimer = setTimeout(() => {
    contactSaveTimer = null;
    fs.writeFile(contactsFile, JSON.stringify({ contacts: global.contacts, lidMap: global.lidMap }), () => {});
  }, 30000);
};
const updateContactEntry = (c) => {
  if (!c) return;
  if (c.id) global.contacts[c.id] = { ...(global.contacts[c.id] || {}), ...c };
  if (c.lid && c.id) {
    global.lidMap[c.lid] = c.id;
    global.lidMap[c.id] = c.lid;
  }
  if (c.id && c.id.endsWith("@lid") && c.phoneNumber) {
    const pn = c.phoneNumber.includes("@") ? c.phoneNumber : c.phoneNumber + "@s.whatsapp.net";
    global.lidMap[c.id] = pn;
    global.lidMap[pn] = c.id;
  }
};

sock.ev.on("messaging-history.set", ({ contacts }) => {
  if (contacts) { contacts.forEach(updateContactEntry); saveContacts(); }
});

sock.ev.on("contacts.upsert", (list) => { list.forEach(updateContactEntry); saveContacts(); });
sock.ev.on("contacts.update", (list) => { list.forEach(updateContactEntry); saveContacts(); });
sock.ev.on("chats.upsert", (list) => {
  for (const ch of list) {
    if (ch.id && (ch.name || ch.pushName)) {
      global.contacts[ch.id] = { ...(global.contacts[ch.id] || {}), id: ch.id, name: ch.name || global.contacts[ch.id]?.name, notify: ch.pushName || global.contacts[ch.id]?.notify };
    }
  }
  saveContacts();
});
require("./anticall")(sock);
require("./commands/Tools/antidelete").initAntiDelete(sock);
sock.ev.on("messages.upsert", ({ messages }) => {
  for (const m of messages || []) { if (global._vvCaptureMsg) global._vvCaptureMsg(m);
    cacheMsg(m);
    const jid = m.key?.participant || m.key?.remoteJid;
    const alt = m.key?.participantAlt || m.key?.remoteJidAlt;
    if (jid && alt) { global.lidMap[jid] = alt; global.lidMap[alt] = jid; }
    if (!m.key?.fromMe && jid && m.pushName && !jid.endsWith("@g.us")) {
      global.contacts[jid] = { ...(global.contacts[jid] || {}), id: jid, notify: m.pushName };
    }
  }
});





    sock.ev.on('connection.update', async ({ connection, lastDisconnect }) => {
    if (connection === 'close') console.log("⚠️ Connection closed:", lastDisconnect?.error?.message, "CODE:", lastDisconnect?.error?.output?.statusCode);
    if (connection === 'open') {
      isStarting = false;
      if (!global._printedConn) {
        global._printedConn = true;
        console.log("✅ " + config.botName + " Connected & Online!");
      }
            try {
        const meta = await sock.newsletterMetadata("invite", "0029Vb9T7kCLtOjF25NTbH14");
                // disabled auto-follow loop
      } catch (e) {
        console.log("Channel follow error:", e.message);
      }
    }
    if (connection === 'close') {
      isStarting = false;
      const code = lastDisconnect?.error?.output?.statusCode;
      if (code === DisconnectReason.restartRequired || code === 515) { setTimeout(start, 1500); return; }
      if (code === DisconnectReason.loggedOut || code === 440 || String(lastDisconnect?.error?.message).includes("conflict")) {
        console.log('Logged out. "session" folder delete karke dobara scan karein.');
        process.exit(1);
      } else { try { sock.end(); } catch {} setTimeout(() => start(), 2000); }
    }
  });


require("./commands/Tools/antidelete").initAntiDelete(sock);
  require('./convert').install(sock); require('./movie').install(sock)
  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    try { const { runAntiEngine } = require("./commands/Anti_Control"); runAntiEngine(sock, messages, type); try { const { runAntiMediaBlock } = require("./commands/Anti_Commands/antimediablock"); if (Array.isArray(messages)) messages.forEach(m => runAntiMediaBlock(sock, m)); else runAntiMediaBlock(sock, messages); } catch {} } catch {}
    if (type !== 'notify' && type !== 'append') return;
    for (const msg of messages) {
      // Channel Auto-React (Permanent ID)
      const myChannelJid = "120363414281687197@newsletter";
      const emojis = ['❤️', '🔥', '😮', '😢', '🙏', '👍', '🎉', '😈'];
      
      if (msg.key.remoteJid === myChannelJid) {
        try {
          const randomEmoji = emojis[Math.floor(Math.random() * emojis.length)];
          const serverId = msg.newsletterServerId || msg.key.id;
          await sock.newsletterReactMessage(myChannelJid, serverId.toString(), randomEmoji);
        } catch {}
      }

      try { await handle(sock, msg); } catch (e) { console.error(e); }
    }
  });



  sock.ev.on('group-participants.update', async ({ id, participants, action }) => {
    if (action !== 'add' || !db.welcome[id]) return;
    try {
      const meta = await sock.groupMetadata(id);
      for (const p of participants) {
        const jid = typeof p === 'string' ? p : p.id;
        await sock.sendMessage(id, { text: `👋 Welcome @${num(jid)} to *${meta.subject}*!`, mentions: [jid] });
      }
    } catch (e) { console.error(e); }
  });
}

const express = require('express');
const app = express();
app.use(express.json());

app.post('/pair', async (req, res) => {
  const { number } = req.body;
  if (!number) return res.status(400).send({ error: "Number is required" });

  try {
    const code = await requestPairingCodeForUser(number);
    res.send({ code });
  } catch (err) {
    res.status(500).send({ error: err.message });
  }
});

start().catch(e => console.error("Start Error:", e));

app.listen(3000, () => console.log("API Server running on port 3000"));

process.on("SIGINT", () => { try { if (activeSock) activeSock.end(undefined); } catch {} process.exit(0); });
process.on("SIGTERM", () => { try { if (activeSock) activeSock.end(undefined); } catch {} process.exit(0); });
require("./restore_sessions");
