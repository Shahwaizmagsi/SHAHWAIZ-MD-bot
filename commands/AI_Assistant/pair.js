const fs = require("fs");
const path = require("path");

// ====== Yahan apni settings badlo ======
const BOT_NAME = "𝐒𝐇𝐀𝐇𝐖𝐀𝐈𝐙-𝐌𝐃 𝐁𝐎𝐓";
const OWNER_NAME = "𝐒𝐡𝐚𝐡𝐰𝐚𝐢𝐳";
const OWNER_NUM = "923711951785";
// =======================================

let B;
for (const m of ["@whiskeysockets/baileys", "baileys", "@adiwajshing/baileys"]) {
  try { B = require(m); break; } catch {}
}
let logger;
try { logger = require("pino")({ level: "silent" }); } catch {}

const active = new Set();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const footer =
`┏━━━━━━━━━━━━━━━━━━┓
┃ 🤖 ʙᴏᴛ ➜ ${BOT_NAME}
┃ 👑 ᴏᴡɴᴇʀ ➜ ${OWNER_NAME}
┃ 📞 ᴄᴏɴᴛᴀᴄᴛ ➜ wa.me/${OWNER_NUM}
┗━━━━━━━━━━━━━━━━━━┛

⚡ 𝕊ℍ𝔸ℍ𝕎𝔸𝕀ℤ-𝕄𝔻 𝔹𝕠𝕥 ⚡`;

module.exports = ({ cmd }) => {
  cmd("pair", "AI_Assistant", "Pairing code lo: .pair 923001234567", async (c) => {
    if (!B) return c.reply("❌ Baileys package nahi mila.");

    const num = (c.text || "").replace(/\D/g, "");
    if (num.length < 10 || num.length > 15)
      return c.reply(
`📱 𝗡𝘂𝗺𝗯𝗲𝗿 country code ke saath likho
(+ aur space ke baghair)

✨ 𝓜𝓲𝓼𝓪𝓵 ➜ .pair 923001234567`);
    if (active.has(num))
      return c.reply("⏳ Is number ka pairing pehle se chal raha hai, ek minute intezar karo.");

    const dir = path.join(__dirname, "..", "..", "sessions", num);
    try {
      const cf = path.join(dir, "creds.json");
      if (fs.existsSync(cf) && fs.readFileSync(cf, "utf8").includes('"me"'))
        return c.reply("✅ Ye number pehle se paired hai.");
    } catch {}
    try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
    fs.mkdirSync(dir, { recursive: true });

    active.add(num);
    const makeWASocket = B.default || B.makeWASocket || B;
    let sock, codeSent = false, codeDelivered = false, done = false;

    const cleanup = () => {
      if (done) return;
      done = true;
      active.delete(num);
      try { sock?.end?.(); } catch {}
      try { fs.rmSync(dir, { recursive: true, force: true }); } catch {}
    };

    const start = async () => {
      const { state, saveCreds } = await B.useMultiFileAuthState(dir);
      let version;
      try { version = (await B.fetchLatestBaileysVersion()).version; } catch {}

      sock = makeWASocket({
        ...(version ? { version } : {}),
        auth: state,
        printQRInTerminal: false,
        logger,
        browser: B.Browsers?.ubuntu ? B.Browsers.ubuntu("Chrome") : ["Ubuntu", "Chrome", "20.0.04"],
        markOnlineOnConnect: false,
        syncFullHistory: false,
        connectTimeoutMs: 60000,
        defaultQueryTimeoutMs: 60000,
        keepAliveIntervalMs: 30000,
        getMessage: async () => ({ conversation: "" }),
      });
      sock.ev.on("creds.update", saveCreds);
      /*__pairUpsert*/ sock.ev.on("messages.upsert", async ({ messages, type }) => {
        if (type !== "notify") return;
        for (const m of messages) {
          try { if (global.handleMsg) await global.handleMsg(sock, m); }
          catch (e) { console.log("[pair-handler]", e.message); }
        }
      });

      const requestCode = async () => {
        if (codeSent || done) return;
        codeSent = true;
        for (let i = 1; i <= 6; i++) {
          if (done) return;
          try {
            const raw = await sock.requestPairingCode(num);
            const code = raw.match(/.{1,4}/g).join("-");
            codeDelivered = true;
            await c.reply(
`╔══════════════════╗
  👑 ${BOT_NAME} 👑
╚══════════════════╝

🔐 𝓟𝓪𝓲𝓻𝓲𝓷𝓰 𝓒𝓸𝓭𝓮 𝓡𝓮𝓪𝓭𝔂 ✨

📱 𝗡𝘂𝗺𝗯𝗲𝗿 ➜ +${num}

┏━━━━ 📲 𝗦𝘁𝗲𝗽𝘀 ━━━━┓
┃ 1️⃣ WhatsApp kholo
┃ 2️⃣ Settings ➜ Linked Devices
┃ 3️⃣ Link a Device
┃ 4️⃣ Link with phone number instead
┃ 5️⃣ Neeche wala code likho 👇
┗━━━━━━━━━━━━━━━━━━┛

${footer}`);
            await c.reply(code);
            return;
          } catch (e) {
            console.log("[pair] koshish", i, "->", e.message);
            await wait(4000);
          }
        }
        if (!done) {
          await c.reply("❌ Code nahi ban saka. Thori der baad dobara .pair karo.");
          cleanup();
        }
      };

      if (!sock.authState.creds.registered) setTimeout(requestCode, 4000);

      sock.ev.on("connection.update", async (u) => {
        if (done) return;
        const { connection, lastDisconnect, qr } = u;
        if (qr) requestCode();

        if (connection === "open") {
          await c.reply(
`🎉 𝗣𝗮𝗶𝗿𝗶𝗻𝗴 𝗦𝘂𝗰𝗰𝗲𝘀𝘀𝗳𝘂𝗹! 🎉

✅ +${num} link ho gaya
💚 ${BOT_NAME} me khush-aamdeed!

${footer}`);
        }
        if (connection === "close") {
          const status = lastDisconnect?.error?.output?.statusCode;
          console.log("[pair] closed, status:", status, "|", lastDisconnect?.error?.message);
          const loggedOut = status === B.DisconnectReason?.loggedOut;
          const linked = !!sock.authState.creds.me;
          if (loggedOut || !linked) {
            if (codeDelivered) await c.reply("⌛ Code expire ho gaya. Dobara .pair karo.");
            return cleanup();
          }
          start().catch(() => cleanup());
        }
      });
    };

    try {
      await start();
    } catch (e) {
      console.log("[pair] start error:", e.message);
      cleanup();
      c.reply("❌ Pair error: " + e.message);
    }
  });
};
