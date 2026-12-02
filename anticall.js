const fs = require("fs");
const path = require("path");

// ====== Yahan apni settings badlo ======
const MAX_WARN = 3;            // is ke baad wali call par block
const RESET_HOURS = 24;        // itne ghante baad warning count zero
const WHITELIST = [];          // jin par action nahi hoga, misal: ["923001234567"]
// =======================================

const FILE = path.join(__dirname, "callwarn.json");
let data = {};
try { data = JSON.parse(fs.readFileSync(FILE, "utf8")); } catch {}
const save = () => { try { fs.writeFileSync(FILE, JSON.stringify(data)); } catch {} };
const seen = new Set();

const NOTE =
`━━━━━━━━━━━━━━━━━━
━━━━━━━━━━━━━━━━━━
⚡ 𝕊ℍ𝔸ℍ𝕎𝔸𝕀ℤ-𝕄𝔻 𝔹𝕠𝕥 ⚡`;

function warnText(n) {
  const bar = "🟥".repeat(n) + "⬜".repeat(MAX_WARN - n);
  const next = n >= MAX_WARN ? "🚫 𝗔𝗴𝗹𝗶 𝗰𝗮𝗹𝗹 𝗽𝗮𝗿 ➜ 𝗔𝘂𝘁𝗼 𝗕𝗟𝗢𝗖𝗞" : "⏳ Baqi warnings ➜ " + (MAX_WARN - n);
  return `╔══════════════════╗
  ⚠️ 𝗖𝗔𝗟𝗟 𝗪𝗔𝗥𝗡𝗜𝗡𝗚 ${n}/${MAX_WARN} ⚠️
╚══════════════════╝

📵 Aap ki call auto-cut kar di gayi hai.
🔔 Bar bar call karna mana hai.

┏━━━━━━━━━━━━━━━━━┓
┃ ${bar}
┃ ⚠️ 𝗪𝗮𝗿𝗻𝗶𝗻𝗴 ➜ ${n}/${MAX_WARN}
┃ ${next}
┗━━━━━━━━━━━━━━━━━┛

${NOTE}`;
}

const blockText =
`╔══════════════════╗
  🚫 𝗕𝗟𝗢𝗖𝗞𝗘𝗗 🚫
╚══════════════════╝

❌ ${MAX_WARN} warnings ke baad bhi bar bar call ki gayi.
🔒 Ab aap ko auto-block kiya ja raha hai.

${NOTE}`;

module.exports = (sock) => {
  sock.ev.on("call", async (calls) => {
    for (const call of calls || []) {
      try {
        if (call.status !== "offer" || call.isGroup) continue;
        if (seen.has(call.id)) continue;
        seen.add(call.id);
        if (seen.size > 200) seen.delete(seen.values().next().value);

        const jid = call.from;
        const num = jid.split("@")[0].split(":")[0];
        const me = (sock.user?.id || "").split(":")[0].split("@")[0];
        if (num === me || WHITELIST.includes(num)) continue;

        // call foran cut
        try { await sock.rejectCall(call.id, call.from); } catch (e) { console.log("[anticall] reject:", e.message); }

        // count
        const now = Date.now();
        let rec = data[num];
        if (!rec || now - rec.t > RESET_HOURS * 3600 * 1000) rec = { n: 0, t: now };
        rec.n += 1; rec.t = now;
        data[num] = rec; save();
        console.log("[anticall]", num, "call", rec.n);

        const target = call.callerPn || jid;
        if (rec.n <= MAX_WARN) {
          await sock.sendMessage(target, { text: warnText(rec.n) });
        } else {
          await sock.sendMessage(target, { text: blockText });
          const tries = [...new Set([call.from, call.callerPn].filter(Boolean))];
          let ok = false;
          for (const j of tries) {
            try { await sock.updateBlockStatus(j, "block"); ok = true; break; } catch (e) { console.log("[anticall] block:", e.message); }
          }
          console.log("[anticall]", num, ok ? "BLOCKED" : "block nahi ho saka");
        }
      } catch (e) {
        console.log("[anticall] error:", e.message);
      }
    }
  });
};
