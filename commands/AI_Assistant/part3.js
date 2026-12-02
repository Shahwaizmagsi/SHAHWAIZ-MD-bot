const fs = require("fs");
const path = require("path");
const { ask } = require("./part2.js");

const STATE = path.join(__dirname, "busy_state.json");
const FIXED = "Shahwaiz brother is currently busy, hold on he will talk to you very soon or as soon as possible.";
const INTRO = "Assalamu alaikum! Main Shahwaiz ka assistant hun. Shahwaiz abhi busy hain. Aap bata dein kya kaam hai?";
const SYSTEM = `You are the personal AI assistant of Shahwaiz. You reply on WhatsApp to his friends while he is busy.
Rules:
1. If the line "[This is the first message of the chat]" is present, start with "Assalamu alaikum", say you are Shahwaiz's assistant and he is busy right now, then answer what the friend asked or ask what they need.
2. If the line "[Intro already sent]" is present, do not greet again. Just answer the friend's message directly.
3. Answer general questions, advice and casual chat helpfully, in the same language and style as the friend (Roman Urdu if they write Roman Urdu). Keep it short, 1-3 sentences.
4. Never promise anything on behalf of Shahwaiz, never agree to meetings, plans, money or decisions, never share personal info, location or passwords. Never say you are Shahwaiz.
5. Only if the message needs Shahwaiz himself (personal matters, decisions, money, meeting plans), reply with exactly one word: UNKNOWN`;

let state = { on: false };
try { state = JSON.parse(fs.readFileSync(STATE, "utf8")); } catch (e) {}
const save = () => { try { fs.writeFileSync(STATE, JSON.stringify(state)); } catch (e) {} };
const hasKey = () => { try { return fs.readFileSync(path.join(process.cwd(), "groq.key"), "utf8").trim().length > 10; } catch (e) { return false; } };

const hist = new Map();
const lastFixed = new Map();
const chain = new Map();
const attached = new WeakSet();

const getText = (m) => {
  const x = m.message || {};
  return x.conversation ||
    (x.extendedTextMessage && x.extendedTextMessage.text) ||
    (x.imageMessage && x.imageMessage.caption) || "";
};

const reply = async (sock, m, jid, text) => {
  if (!state.on) return;
  let h = hist.get(jid);
  if (!h || Date.now() - h.t > 6 * 3600 * 1000) h = { t: Date.now(), msgs: [] };
  h.msgs.push("Friend: " + text);
  h.t = Date.now();
  h.msgs = h.msgs.slice(-14);
  hist.set(jid, h);

  const first = h.msgs.length === 1;
  let note = "";
  let introSent = false;
  if (first && !hasKey()) {
    await sock.sendMessage(jid, { text: INTRO }, { quoted: m });
    note = "[Intro already sent]\n";
    introSent = true;
  } else if (first) {
    note = "[This is the first message of the chat]\n";
  }
  const prompt = note + h.msgs.join("\n") + "\nAssistant:";
  if (introSent) h.msgs.push("Assistant: " + INTRO);

  let out = "";
  try { out = (await ask(prompt, SYSTEM)).trim(); } catch (e) { out = "UNKNOWN"; }
  out = out.replace(/^Assistant:\s*/i, "");

  if (!out || /UNKNOWN/i.test(out)) {
    if (Date.now() - (lastFixed.get(jid) || 0) < 10 * 60 * 1000) return;
    lastFixed.set(jid, Date.now());
    out = FIXED;
  }
  h.msgs.push("Assistant: " + out);
  await sock.sendMessage(jid, { text: out }, { quoted: m });
};

const attach = (sock) => {
  if (!sock || !sock.ev || attached.has(sock)) return;
  attached.add(sock);
  sock.ev.on("messages.upsert", ({ messages, type }) => {
    if (!state.on || type !== "notify") return;
    for (const m of messages || []) {
      try {
        if (!m.message || !m.key || m.key.fromMe) continue;
        const jid = m.key.remoteJid || "";
        if (!jid.endsWith("@s.whatsapp.net") && !jid.endsWith("@lid")) continue;
        const text = getText(m).trim();
        if (!text || text.startsWith(".")) continue;
        const prev = chain.get(jid) || Promise.resolve();
        chain.set(jid, prev.then(() => reply(sock, m, jid, text)).catch(() => {}));
      } catch (e) {}
    }
  });
};

setInterval(() => attach(global.sock), 3000);

module.exports = ({ cmd }) => {
  cmd("busy", "AI Assistant", "[Auto Reply] .busy on / off / status", async (c) => {
    if (!(c.msg && c.msg.key && c.msg.key.fromMe)) return;
    const a = (c.text || "").trim().toLowerCase();
    attach(c.sock || global.sock);
    if (a === "on") {
      state.on = true; save();
      return c.reply("✅ *Busy mode ON*\nSpeed: " + (hasKey() ? "⚡ Fast (Groq)" : "🐢 Free mode (late)"));
    }
    if (a === "off") {
      state.on = false; save(); hist.clear(); lastFixed.clear();
      return c.reply("🔕 *Busy mode OFF*");
    }
    return c.reply(`ℹ️ Busy mode: *${state.on ? "ON" : "OFF"}*\nIstemal: .busy on / .busy off`);
  });
};
