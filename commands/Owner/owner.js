function decodeQP(str) {
  if (!str || typeof str !== "string") return str;
  if (!/=[0-9A-Fa-f]{2}/.test(str)) return str.replace(/^=+|=+$/g, "");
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
    return Buffer.from(bytes).toString("utf8").replace(/\uFFFD/g, "");
  } catch {
    return str;
  }
}

module.exports = ({ cmd, db, saveDb }) => {
  const { exec } = require("child_process");
  const fs = require("fs");
  const path = require("path");
  const config = require("../../config");

  const checkOwner = (c) => {
    if (c.isOwner || c.msg?.key?.fromMe) return true;
    c.reply("🚫 *Access Denied!* Yeh command sirf *Bot Owner* ke liye hai.");
    return false;
  };

  cmd("owner", "Owner", "Bot Owner ki details", async (c) => {
    const { all } = require("../../commands");
    const imgPath = path.join(__dirname, "../../shahwaiz.png");
    const up = Math.floor(process.uptime());
    const d = Math.floor(up / 86400);
    const h = Math.floor((up % 86400) / 3600);
    const m = Math.floor((up % 3600) / 60);
    const s = up % 60;
    const uptimeStr = d + "d " + h + "h " + m + "m " + s + "s";
    const modeStr = db.selfMode ? "private" : "public";
    const timeStr = new Date().toLocaleTimeString("en-US", { timeZone: "Asia/Karachi", hour12: true });
    const totalCmds = typeof all === "function" ? all().length : (Array.isArray(all) ? all.length : 0);

    const caption = `┏━━━━━━━━━━━━━━━━━━┓
👑 👑 *SHAHWAIZ-MD BOT* 👑 👑
✨ _System Online & Active_ ✨
┗━━━━━━━━━━━━━━━━━━┛

╭─「 🤖 ƁØŦ ØŴŇ€Ř 」
│ 👑 Owner: *꧁༒☬SHAHWAIZ BHAI☬༒꧂* 🔥
│ 📦 Commands: ${totalCmds}
│ ⏱️ Uptime: ${uptimeStr}
│ ⚙️ Mode: ${modeStr}
│ 🕒 Time: ${timeStr}
╰───────────────────

┏━━━━━━━━━━━━━━━━━━┓
✦ ✆ _Need Help? » contact My Owner_ ✦
📲 Number: +923711951785
┗━━━━━━━━━━━━━━━━━━┛

⚡ *꧁༒☬ IAM_SHAHWAIZ BHAI™ ☬༒꧂* ⚡`;

    const channelContext = {
      forwardingScore: 999,
      isForwarded: true,
      forwardedNewsletterMessageInfo: {
        newsletterJid: "120363414281687197@newsletter",
        newsletterName: "😈 WHATSAPP BOT 😈",
        serverMessageId: 143
      }
    };

    try {
      if (fs.existsSync(imgPath) && c.sock && c.from) {
        try {
          await c.sock.sendMessage(c.from, {
            image: fs.readFileSync(imgPath),
            caption: caption,
            contextInfo: channelContext
          });
        } catch (mediaErr) {
          // Agar internet slow ho ya media upload fail ho to sirf text bhej dega
          await c.sock.sendMessage(c.from, {
            text: caption,
            contextInfo: channelContext
          });
        }
      } else if (c.sock && c.from) {
        await c.sock.sendMessage(c.from, {
          text: caption,
          contextInfo: channelContext
        });
      } else {
        await c.reply(caption);
      }
    } catch (err) {
      await c.reply(caption);
    }
  });

  cmd("self", "Owner", "Bot ko sirf Owner (Private) mode mein karein", async (c) => {
    if (!checkOwner(c)) return;
    db.selfMode = true;
    if (typeof saveDb === "function") saveDb();
    await c.reply("🔒 *Self / Private Mode ON!* Ab bot sirf Owner ki commands chalayega.");
  });

  cmd("public", "Owner", "Bot ko sab (Public) ke liye kholein", async (c) => {
    if (!checkOwner(c)) return;
    db.selfMode = false;
    if (typeof saveDb === "function") saveDb();
    await c.reply("🔓 *Public Mode ON!* Ab tamam users bot istemal kar sakte hain.");
  });

  cmd("restart", "Owner", "Bot ko restart karein", async (c) => {
    if (!checkOwner(c)) return;
    await c.reply("🔄 *Bot restart ho raha hai...* 3 second intezar karein.");
    setTimeout(() => process.exit(0), 1500);
  });

  cmd("block", "Owner", "User ko WhatsApp se block karein", async (c) => {
    if (!checkOwner(c)) return;
    const isGroup = c.from && c.from.endsWith("@g.us");
    const quoted = c.msg?.message?.extendedTextMessage?.contextInfo?.participant;
    const typed = c.text ? c.text.replace(/[^0-9]/g, "") + "@s.whatsapp.net" : null;
    const target = isGroup ? (quoted || typed) : (quoted || typed || c.from);
    if (!target || target.endsWith("@g.us")) return c.reply("❌ Kisi ko tag/reply karein ya number likhein!");
    await c.sock.updateBlockStatus(target, "block");
    await c.reply("⛔ User ko block kar diya gaya hai.");
  });

  cmd("unblock", "Owner", "User ko unblock karein", async (c) => {
    if (!checkOwner(c)) return;
    const isGroup = c.from && c.from.endsWith("@g.us");
    const quoted = c.msg?.message?.extendedTextMessage?.contextInfo?.participant;
    const typed = c.text ? c.text.replace(/[^0-9]/g, "") + "@s.whatsapp.net" : null;
    const target = isGroup ? (quoted || typed) : (quoted || typed || c.from);
    if (!target || target.endsWith("@g.us")) return c.reply("❌ Kisi ko tag/reply karein ya number likhein!");
    await c.sock.updateBlockStatus(target, "unblock");
    await c.reply("✅ User ko unblock kar diya gaya hai.");
  });

  cmd("setbio", "Owner", "Bot ka WhatsApp About/Bio badlein", async (c) => {
    if (!checkOwner(c)) return;
    if (!c.text) return c.reply("❌ Naya bio likhein. *Misal:* .setbio Hello World");
    await c.sock.updateProfileStatus(c.text);
    await c.reply("✅ WhatsApp Bio update ho gaya hai!");
  });

  cmd("join", "Owner", "Invite link se group join karein", async (c) => {
    if (!checkOwner(c)) return;
    const match = (c.text || "").match(/chat\.whatsapp\.com\/([0-9A-Za-z]{20,24})/);
    if (!match) return c.reply("❌ Sahi WhatsApp group link bhejein!");
    await c.sock.groupAcceptInvite(match[1]);
    await c.reply("✅ Group join kar liya gaya hai!");
  });

  cmd("leave", "Owner", "Current group se left karein", async (c) => {
    if (!checkOwner(c)) return;
    if (!c.from || !c.from.endsWith("@g.us")) return c.reply("❌ Yeh command sirf group mein kaam karti hai!");
    await c.reply("👋 Allah Hafiz! Group left kar raha hoon.");
    await c.sock.groupLeave(c.from);
  });

  cmd("bc", "Owner", "Tamam groups mein broadcast bhejein", async (c) => {
    if (!checkOwner(c)) return;
    if (!c.text) return c.reply("❌ Broadcast message likhein. *Misal:* .bc Salam");
    const groups = await c.sock.groupFetchAllParticipating();
    const gids = Object.keys(groups);
    await c.reply(`📢 *${gids.length} groups* mein broadcast bheja ja raha hai...`);
    for (const gid of gids) {
      try {
        await c.sock.sendMessage(gid, { text: `📢 *OWNER BROADCAST*\n━━━━━━━━━━━━━━━━━━\n${c.text}` });
        await new Promise(r => setTimeout(r, 800));
      } catch {}
    }
    await c.reply("✅ Tamam groups mein broadcast mukammal ho gaya!");
  });

  cmd("clearcache", "Owner", "Temp aur cache files saaf karein", async (c) => {
    if (!checkOwner(c)) return;
    const cachePath = path.join(__dirname, "../../temp/quran_cache");
    if (fs.existsSync(cachePath)) {
      fs.rmSync(cachePath, { recursive: true, force: true });
      fs.mkdirSync(cachePath, { recursive: true });
    }
    await c.reply("🧹 *Cache Clear!* Tamam temporary files delete kar di gayi hain.");
  });

  cmd("shell", "Owner", "Termux terminal command chalayein", async (c) => {
    if (!checkOwner(c)) return;
    if (!c.text) return c.reply("❌ Command likhein. *Misal:* .shell uptime");
    exec(c.text, { timeout: 15000 }, (err, stdout, stderr) => {
      const out = (stdout || stderr || (err ? err.message : "✅ Done (No Output)"));
      c.reply("💻 *Terminal Output:*\n```\n" + out.slice(0, 3500) + "\n```");
    });
  });
};

