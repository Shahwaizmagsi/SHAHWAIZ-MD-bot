const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const buildClearDesign = (statusLine) => {
  const now = new Date();
  const dateStr = now.toLocaleDateString("en-PK", {
    timeZone: "Asia/Karachi",
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
  const timeStr = now.toLocaleTimeString("en-PK", {
    timeZone: "Asia/Karachi",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true
  });

  return `┏━━━━━━━━━━━━━━━━━━┓
  👑 *𝐒𝐇𝐀𝐇𝐖𝐀𝐈𝐙-𝐌𝐃 𝐁𝐎𝐓* 👑
┗━━━━━━━━━━━━━━━━━━┛

╭─「 🧹 *𝐂𝐇𝐀𝐓 𝐂𝐋𝐄𝐀𝐍𝐄𝐑* 」─╮
│ ${statusLine}
│ 📅 *𝐃𝐚𝐭𝐞:* ${dateStr}
│ 🕒 *𝐓𝐢𝐦𝐞:* ${timeStr}
╰──────────────────╯

╭─「 👑 *𝐎𝐖𝐍𝐄𝐑 𝐈𝐍𝐅𝐎* 」─╮
│ 👤 👑 *𝐒𝐇𝐀𝐇𝐖𝐀𝐈𝐙 𝐁𝐇𝐀𝐈* 👑
│ 📞 +923153064231
│ 📞 +923711951785
╰──────────────────╯`;
};

module.exports = ({ cmd }) => {
  cmd("clearchat", "AI_Assistant", "Poori chat history clear karein (.clearchat / .clearchat all)", async (c) => {
    const sock = c.sock;
    const jid = c.from;
    const m = c.msg || c.m;
    const mode = (c.text || "").trim().toLowerCase();

    const deleteCachedMessages = async () => {
      const list = (global.chatMsgKeys && global.chatMsgKeys.get(jid)) || [];
      if (!list.length) {
        await sock.sendMessage(jid, { delete: m.key });
        return 1;
      }
      const toDelete = [...list].reverse();
      let deleted = 0;
      for (const item of toDelete) {
        try {
          if (item.key.fromMe || (c.isGroup && c.isBotAdmin)) {
            await sock.sendMessage(jid, { delete: item.key });
            deleted++;
            await sleep(220);
          }
        } catch {}
      }
      global.chatMsgKeys.set(jid, []);
      return deleted;
    };

    try {
      if (mode === "all") {
        const count = await deleteCachedMessages();
        return await sock.sendMessage(jid, {
          text: buildClearDesign(`✅ *${count} Messages Deleted!*`)
        });
      }

      const ts = Number(m?.messageTimestamp) || Math.floor(Date.now() / 1000);
      const cached = (global.chatMsgKeys && global.chatMsgKeys.get(jid)) || [];
      const lastMsgs = cached.length
        ? cached.slice(-5).map((x) => ({ key: x.key, messageTimestamp: x.messageTimestamp }))
        : [{ key: m.key, messageTimestamp: ts }];

      await sock.chatModify(
        {
          delete: true,
          lastMessages: lastMsgs
        },
        jid
      );

      await sock.sendMessage(jid, {
        text: buildClearDesign("✅ *𝐏𝐨𝐨𝐫𝐢 𝐂𝐡𝐚𝐭 𝐂𝐥𝐞𝐚𝐫 𝐇𝐨 𝐆𝐚𝐲𝐢!*")
      });
    } catch (e) {
      if (String(e.message || "").toLowerCase().includes("app state")) {
        const count = await deleteCachedMessages();
        await sock.sendMessage(jid, {
          text: buildClearDesign(`✅ *${count} Messages Clear Ho Gaye!*`)
        });
      } else {
        await c.reply("❌ Chat clear error: " + e.message);
      }
    }
  });
};
