const fs = require("fs");
const path = require("path");
const bz = require("@whiskeysockets/baileys");
const cfg = require("./config");

const CACHE_FILE = path.join(__dirname, "vv_cache.json");
let diskCache = {};
try { if (fs.existsSync(CACHE_FILE)) diskCache = JSON.parse(fs.readFileSync(CACHE_FILE, "utf8")) || {}; } catch {}

function saveDiskCache() {
  try {
    const keys = Object.keys(diskCache);
    while (keys.length > 500) delete diskCache[keys.shift()];
    fs.writeFileSync(CACHE_FILE, JSON.stringify(diskCache), "utf8");
  } catch {}
}

function serializeMediaNode(node) {
  if (!node) return null;
  const copy = { ...node };
  for (const k of ["mediaKey", "fileEncSha256", "fileSha256"]) {
    if (copy[k] && (Buffer.isBuffer(copy[k]) || copy[k] instanceof Uint8Array)) {
      copy[k] = { type: "Buffer", data: Array.from(copy[k]) };
    }
  }
  return copy;
}

function hydrateMessage(entry) {
  if (!entry) return null;
  const fixBuf = (v) => (v && v.type === "Buffer" && Array.isArray(v.data) ? Buffer.from(v.data) : v);
  const out = {};
  for (const key of ["imageMessage", "videoMessage", "audioMessage"]) {
    if (entry[key]) {
      out[key] = {
        ...entry[key],
        mediaKey: fixBuf(entry[key].mediaKey),
        fileEncSha256: fixBuf(entry[key].fileEncSha256),
        fileSha256: fixBuf(entry[key].fileSha256),
      };
    }
  }
  return Object.keys(out).length ? out : null;
}

if (global.msgCache) {
  for (const [id, entry] of Object.entries(diskCache)) {
    const h = hydrateMessage(entry);
    if (h && !global.msgCache.has(id)) global.msgCache.set(id, h);
  }
}

function deepFindMedia(obj, depth = 0, isViewOnce = false) {
  if (!obj || typeof obj !== "object" || depth > 12) return null;
  if (obj.viewOnceMessage || obj.viewOnceMessageV2 || obj.viewOnceMessageV2Extension || obj.viewOnce === true) isViewOnce = true;
  if (obj.imageMessage && typeof obj.imageMessage === "object") return { type: "image", node: obj.imageMessage, isViewOnce: isViewOnce || !!obj.imageMessage.viewOnce };
  if (obj.videoMessage && typeof obj.videoMessage === "object") return { type: "video", node: obj.videoMessage, isViewOnce: isViewOnce || !!obj.videoMessage.viewOnce };
  if (obj.audioMessage && typeof obj.audioMessage === "object") return { type: "audio", node: obj.audioMessage, isViewOnce: isViewOnce || !!obj.audioMessage.viewOnce };
  for (const key of Object.keys(obj)) {
    if (key === "contextInfo" || key === "quotedMessage") continue;
    const val = obj[key];
    if (val && typeof val === "object" && !Buffer.isBuffer(val)) {
      const found = deepFindMedia(val, depth + 1, isViewOnce);
      if (found) return found;
    }
  }
  return null;
}

function cacheMessageIfHasMedia(msg) {
  if (!msg || !msg.message || !msg.key || !msg.key.id) return null;
  const id = msg.key.id;
  const md = deepFindMedia(msg.message);
  if (!md) return null;
  const hasKey = !!(md.node.mediaKey && (md.node.directPath || md.node.url));
  if (hasKey) {
    const mediaKeyName = md.type === "image" ? "imageMessage" : md.type === "video" ? "videoMessage" : "audioMessage";
    const serialized = { [mediaKeyName]: serializeMediaNode(md.node) };
    diskCache[id] = serialized;
    saveDiskCache();
    if (global.msgCache && global.msgCache.set) global.msgCache.set(id, hydrateMessage(serialized));
  }
  return { md, hasKey };
}

global.getCachedMediaById = (id) => {
  if (!id) return null;
  if (global.msgCache && global.msgCache.get) {
    const fromMem = global.msgCache.get(id);
    if (fromMem) return fromMem;
  }
  if (diskCache[id]) {
    const hydrated = hydrateMessage(diskCache[id]);
    if (hydrated && global.msgCache && global.msgCache.set) global.msgCache.set(id, hydrated);
    return hydrated;
  }
  return null;
};

function stamp() {
  const pk = new Date(Date.now() + 5 * 3600 * 1000);
  const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const d = String(pk.getUTCDate()).padStart(2, "0") + " " + months[pk.getUTCMonth()] + " " + pk.getUTCFullYear() + " • " + days[pk.getUTCDay()];
  let h = pk.getUTCHours();
  const ap = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  const t = String(h).padStart(2, "0") + ":" + String(pk.getUTCMinutes()).padStart(2, "0") + ":" + String(pk.getUTCSeconds()).padStart(2, "0") + " " + ap + " (PKT)";
  return { d, t };
}

const done = new Set();

module.exports = (sock) => {
  sock.ev.on("messaging-history.set", ({ messages }) => {
    for (const msg of messages || []) { try { cacheMessageIfHasMedia(msg); } catch {} }
  });
  sock.ev.on("messages.update", (updates) => {
    for (const u of updates || []) {
      try { if (u.update && u.update.message) cacheMessageIfHasMedia({ key: u.key, message: u.update.message }); } catch {}
    }
  });
  sock.ev.on("messages.upsert", async ({ messages, type }) => {
    for (const msg of messages || []) {
      try {
        if (!msg.message || !msg.key || msg.key.fromMe || msg.key.remoteJid === "status@broadcast") continue;
        const id = msg.key.id;
        const res = cacheMessageIfHasMedia(msg);
        if (!res) continue;
        const { md, hasKey } = res;
        if (hasKey) console.log("[vv-cache] saved:", id, "| upsert:", type, "| fromMe:", !!msg.key.fromMe);
        if (!md.isViewOnce || done.has(id)) continue;
        const rawTs = msg.messageTimestamp;
        const ts = Number(rawTs && rawTs.toNumber ? rawTs.toNumber() : rawTs) || 0;
        if (ts && Date.now() / 1000 - ts > 180) continue;
        if (!hasKey) continue;
        done.add(id);
        if (done.size > 300) done.delete(done.values().next().value);
        const stream = await bz.downloadContentFromMessage(md.node, md.type);
        let buf = Buffer.alloc(0);
        for await (const ch of stream) buf = Buffer.concat([buf, ch]);
        if (!buf.length) continue;
        const from = msg.key.remoteJid;
        const isGroup = from.endsWith("@g.us");
        const rawSender = msg.key.fromMe ? sock.user.id : (msg.key.participantPn || msg.key.participantAlt || msg.key.participant || msg.key.remoteJidAlt || from);
        const num = String(rawSender).split("@")[0].split(":")[0];
        const lid = String(rawSender).endsWith("@lid");
        const senderTxt = msg.key.fromMe ? "You (Khud)" : ((msg.pushName || "Unknown") + (lid ? "" : " (+" + num + ")"));
        let chatTxt = "Inbox";
        if (isGroup) { try { chatTxt = "Group: " + ((await sock.groupMetadata(from)).subject || "Group"); } catch { chatTxt = "Group"; } }
        const me = bz.jidNormalizedUser(sock.user.id);
        const st = stamp();
        const typeName = md.type === "image" ? "📸 Photo" : md.type === "video" ? "🎬 Video" : "🎤 Voice Note";
        const orig = (md.node.caption || "").trim();
        const caption = "┏━━━━━━━━━━━━━━━━━━┓\n   👁️ *AUTO VIEW ONCE SAVED* 👁️\n┗━━━━━━━━━━━━━━━━━━┛\n📂 *Type:* " + typeName + "\n👤 *Sender:* " + senderTxt + "\n💬 *Chat:* " + chatTxt + "\n" + (orig ? "💭 *Caption:* " + orig + "\n" : "") + "━━━━━━━━━━━━━━━━━━━━\n📅 *Date:* " + st.d + "\n⏰ *Time:* " + st.t + "\n━━━━━━━━━━━━━━━━━━━━\n👑 *Owner:* " + cfg.ownerName + "\n🤖 *Bot:* " + cfg.botName;
        if (md.type === "image") await sock.sendMessage(me, { image: buf, caption });
        else if (md.type === "video") await sock.sendMessage(me, { video: buf, caption, mimetype: md.node.mimetype || "video/mp4", gifPlayback: !!md.node.gifPlayback });
        else { await sock.sendMessage(me, { audio: buf, mimetype: md.node.mimetype || "audio/ogg; codecs=opus", ptt: !!md.node.ptt }); await sock.sendMessage(me, { text: caption }); }
      } catch (e) { console.log("[autovv] error:", e.message); }
    }
  });
};