const fs = require("fs"), path = require("path");
const file = path.join(__dirname, "../../botfriends.json");
const d = (x) => String(x || "").split("@")[0].split(":")[0].replace(/\D/g, "");
const load = () => { try { return JSON.parse(fs.readFileSync(file, "utf8")).map(d); } catch { return []; } };
const save = (l) => fs.writeFileSync(file, JSON.stringify([...new Set(l.map(d).filter(Boolean))]));

module.exports = ({ cmd }) => {
  const targets = (c) => {
    const m = c.msg?.message || {};
    const inner = m.ephemeralMessage?.message || m;
    const ci = inner.extendedTextMessage?.contextInfo || {};
    const out = [...(ci.mentionedJid || [])];
    if (ci.participant) out.push(ci.participant);
    out.push(...((c.text || "").match(/\d{8,15}/g) || []));
    if (!out.length && !String(c.from).endsWith("@g.us")) out.push(c.from, c.msg?.key?.remoteJidAlt);
    return out.map(d).filter(Boolean);
  };

  cmd("addbot", "Owner", "Dost ka number bot-list mein add karein", async (c) => {
    if (!c.msg?.key?.fromMe) return;
    const t = targets(c);
    if (!t.length) return c.reply("Dost ki personal chat mein .addbot likhein, ya group mein uske message par reply / mention karein.");
    save([...load(), ...t]);
    return c.reply("✅ Add ho gaya: " + t.join(", "));
  });

  cmd("delbot", "Owner", "Dost ka number list se hatayein", async (c) => {
    if (!c.msg?.key?.fromMe) return;
    const t = targets(c);
    save(load().filter((x) => !t.includes(x)));
    return c.reply("🗑️ Hata diya: " + t.join(", "));
  });

  cmd("botlist", "Owner", "Bot-list dekhein", async (c) => {
    if (!c.msg?.key?.fromMe) return;
    return c.reply("🤖 Bot wale dost:\n" + (load().join("\n") || "Khali"));
  });
};
