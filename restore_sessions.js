const fs = require("fs");
const path = require("path");

let B;
for (const m of ["@whiskeysockets/baileys", "baileys", "@adiwajshing/baileys"]) {
  try { B = require(m); break; } catch {}
}
let logger;
try { logger = require("pino")({ level: "silent" }); } catch {}

const OWNER_NUM = "923711951785";
const root = path.join(__dirname, "sessions");
const running = new Set();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function startOne(num) {
  if (running.has(num)) return;
  running.add(num);
  const dir = path.join(root, num);
  const { state, saveCreds } = await B.useMultiFileAuthState(dir);
  let version;
  try { version = (await B.fetchLatestBaileysVersion()).version; } catch {}
  const makeWASocket = B.default || B.makeWASocket || B;
  const sock = makeWASocket({
    ...(version ? { version } : {}),
    auth: state,
    printQRInTerminal: false,
    logger,
    browser: B.Browsers?.ubuntu ? B.Browsers.ubuntu("Chrome") : ["Ubuntu", "Chrome", "20.0.04"],
    markOnlineOnConnect: false,
    syncFullHistory: false,
    getMessage: async () => ({ conversation: "" }),
  });
  sock.ev.on("creds.update", saveCreds);
  sock.ev.on("messages.upsert", async ({ messages, type }) => {
    if (type !== "notify") return;
    for (const m of messages) {
      const cmdOnlyFromMe = (() => {
          let x = m.message || {};
          for (let i = 0; i < 4; i++) { const n = x.ephemeralMessage?.message || x.viewOnceMessage?.message || x.documentWithCaptionMessage?.message; if (!n) break; x = n; }
          const t = (x.conversation || x.extendedTextMessage?.text || x.imageMessage?.caption || x.videoMessage?.caption || "").trim();
          return /^[.!\/#][a-z0-9]/i.test(t);
        })();
        if (cmdOnlyFromMe && !m.key?.fromMe && m.key?.remoteJid !== "status@broadcast") continue;
        try { if (global.handleMsg) await global.handleMsg(sock, m); }
      catch (e) { console.log("[restore-handler]", e.message); }
    }
  });
  sock.ev.on("connection.update", ({ connection, lastDisconnect }) => {
    if (connection === "open") console.log("[restore] connected:", num);
    if (connection === "close") {
      running.delete(num);
      const status = lastDisconnect?.error?.output?.statusCode;
      if (status === B.DisconnectReason?.loggedOut) {
        console.log("[restore] logged out, session removed:", num);
        try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
        return;
      }
      setTimeout(() => startOne(num).catch((e) => console.log("[restore]", e.message)), 5000);
    }
  });
}

setTimeout(async () => {
  if (!B || !fs.existsSync(root)) return;
  for (const num of fs.readdirSync(root)) {
    if (num === OWNER_NUM) continue;
    try {
      const cf = path.join(root, num, "creds.json");
      if (!fs.existsSync(cf) || !fs.readFileSync(cf, "utf8").includes('"me"')) continue;
      await startOne(num);
      await wait(3000);
    } catch (e) { console.log("[restore]", num, e.message); }
  }
}, 8000);
