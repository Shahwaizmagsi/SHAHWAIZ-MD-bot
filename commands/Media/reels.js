const { reelFix, sendRetry } = require('../../reel_fix.js');
module.exports = ({ cmd }) => {
  const fs = require("fs");
  const os = require("os");
  const path = require("path");
  const { execFileSync } = require("child_process");
  const { syncReelsBoards, getNextBatch, resolvePinterestVideo } = require("../../reels_helper");

  const getSavedLinks = () => {
    try {
      return JSON.parse(fs.readFileSync("./reels_links.json", "utf8")).filter(
        (u) => typeof u === "string" && u.startsWith("http")
      );
    } catch {
      return [];
    }
  };

  const getVideoDuration = (buf) => {
    const tmp = path.join(os.tmpdir(), `reel_${Date.now()}_${Math.random().toString(36).slice(2)}.mp4`);
    try {
      fs.writeFileSync(tmp, buf);
      const out = execFileSync("ffprobe", [
        "-v", "error",
        "-show_entries", "format=duration",
        "-of", "default=noprint_wrappers=1:nokey=1",
        tmp
      ], { timeout: 6000 }).toString().trim();
      const sec = Math.round(parseFloat(out));
      if (!isNaN(sec) && sec > 0) {
        const m = Math.floor(sec / 60);
        const s = String(sec % 60).padStart(2, "0");
        return `${m}:${s} sec`;
      }
    } catch {} finally {
      try { fs.unlinkSync(tmp); } catch {}
    }
    return "HD Video";
  };

  const buildReelCaption = (num, total, duration) => {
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

╭─「 🎬 *𝐑𝐄𝐄𝐋 𝐃𝐄𝐓𝐀𝐈𝐋𝐒* 」─╮
│ 🎞️ *𝐑𝐞𝐞𝐥:* #${num} / ${total}
│ ⏱️ *𝐃𝐮𝐫𝐚𝐭𝐢𝐨𝐧:* ${duration}
│ 📅 *𝐃𝐚𝐭𝐞:* ${dateStr}
│ 🕒 *𝐓𝐢𝐦𝐞:* ${timeStr}
╰──────────────────╯

╭─「 👑 *𝐎𝐖𝐍𝐄𝐑 𝐈𝐍𝐅𝐎* 」─╮
│ 👤 👑 *𝐒𝐇𝐀𝐇𝐖𝐀𝐈𝐙 𝐁𝐇𝐀𝐈* 👑
│ 📞 +923153064231
│ 📞 +923711951785
╰──────────────────╯`;
  };

  const sendReelByNumber = async (c, num, links) => {
    if (num < 1 || num > links.length) {
      return c.reply(`❌ Sirf *1* se *${links.length}* tak ka number likhein!`);
    }
    const videoBuf = await reelFix(await resolvePinterestVideo(links[num - 1]));
    const duration = getVideoDuration(videoBuf);
    await sendRetry(c.sock, 
      c.from,
      {
        video: videoBuf,
        mimetype: "video/mp4",
        caption: buildReelCaption(num, links.length, duration)
      },
      { quoted: c.msg || c.m }
    );
  };

  cmd("reelsync", "Media", "Pinterest reels1-reels10 boards sync karein", async (c) => {
    try {
      let before = getSavedLinks().length;
      await c.reply("🔄 Pinterest boards (reels1 - reels10) se nayi videos sync ho rahi hain...");
      const after = await syncReelsBoards();
      const added = Math.max(0, after - before);
      await c.reply(`✅ *Reels Sync Complete!*\n📥 *Nayi Videos:* ${added}\n📊 *Total Reels:* ${after}`);
    } catch (e) {
      await c.reply("⚠️ Reels Sync Error: " + e.message);
    }
  });

  cmd("reels", "Media", "Pinterest HD Reels (.reels, .reels 5)", async (c) => {
    try {
      const raw = (c.text || (c.args || []).join(" ") || "").trim();
      const links = getSavedLinks();

      if (!links.length) {
        return c.reply("❌ Koi Reel save nahi hai! Pehle Pinterest par *reels1* board bana kar videos dalein aur *.reelsync* likhein.");
      }

      if (/^\d+$/.test(raw)) {
        return await sendReelByNumber(c, parseInt(raw, 10), links);
      }

      const batch = getNextBatch(c.from, 1);
      const item = batch[0];
      const videoBuf = await reelFix(await resolvePinterestVideo(item.url));
      const duration = getVideoDuration(videoBuf);
      await sendRetry(c.sock, 
        c.from,
        {
          video: videoBuf,
          mimetype: "video/mp4",
          caption: buildReelCaption(item.number, item.total, duration)
        },
        { quoted: c.msg || c.m }
      );
    } catch (err) {
      await c.reply("⚠️ Reels Error: " + err.message);
    }
  });

  for (let i = 1; i <= 10; i++) {
    cmd(`reels${i}`, "Media", `Pinterest Reel #${i}`, async (c) => {
      try {
        const links = getSavedLinks();
        if (!links.length) return c.reply("❌ Koi Reel save nahi hai! Pehle *.reelsync* chalayein.");
        await sendReelByNumber(c, i, links);
      } catch (err) {
        await c.reply("⚠️ Reels Error: " + err.message);
      }
    });
  }
};
