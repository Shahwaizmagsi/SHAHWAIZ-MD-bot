const { execFile } = require("child_process");
const fs = require("fs");
const path = require("path");
const yts = require("yt-search");

const cacheDir = path.join(__dirname, "../../temp/fast_cache");
if (!fs.existsSync(cacheDir)) fs.mkdirSync(cacheDir, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const getBin = (name) => {
  const p = `/data/data/com.termux/files/usr/bin/${name}`;
  return fs.existsSync(p) ? p : name;
};

const runCmd = (bin, args, timeout = 45000) => new Promise((resolve, reject) => {
  execFile(bin, args, { timeout }, (err, stdout, stderr) => {
    if (err) return reject(new Error((err.killed ? "Download time out ho gaya (net slow), dobara try karo" : (stderr || err.message || "")).split("\n").filter(Boolean).pop()));
    resolve(stdout.trim());
  });
});

function buildLoadingBox(percent) {
  const totalBlocks = 10;
  const filled = Math.round((percent / 100) * totalBlocks);
  const bar = "█".repeat(filled) + "░".repeat(totalBlocks - filled);
  const state = percent < 100 ? `Processing... ${percent}% ⚡` : `Ready! 100% ✅`;

  return `╭─「 📊 *𝐃𝐎𝐖𝐍𝐋𝐎𝐀𝐃 𝐏𝐑𝐎𝐆𝐑𝐄𝐒𝐒* 」─╮
│
│ ⏳ [${bar}] *${percent}%*
│ 🚀 *𝐒𝐭𝐚𝐭𝐮𝐬:* ${state}
╰────────────────────────╯`;
}

async function animateSecondBox(sock, chatId, loaderMsg, state) {
  if (!loaderMsg || !loaderMsg.key) return;
  const editBox = async (pct) => {
    try {
      await sock.sendMessage(chatId, { text: buildLoadingBox(pct), edit: loaderMsg.key });
    } catch {}
  };
  // Shuru mein jaldi (30, 50), phir aahista aahista 99 tak
  const steps = [
    [30, 500], [50, 500], [60, 900], [68, 1200], [75, 1500], [81, 1800],
    [86, 2200], [90, 2600], [93, 3000], [95, 3500], [97, 4000], [98, 4500], [99, 5000]
  ];
  for (const [pct, wait] of steps) {
    await sleep(wait);
    if (state.done) break;
    await editBox(pct);
  }
  // Download khatam hone tak 99% par rukein
  while (!state.done) await sleep(300);
  if (state.ok) await editBox(100);
  await sleep(200);
}

function buildVideoCaption(info, fallbackQuery) {
  const title = info?.title || fallbackQuery;
  const singer = info?.author?.name || "Unknown Artist";
  const uploaded = info?.ago || "YouTube Official";
  const duration = info?.timestamp || "N/A";
  const views = info?.views ? info.views.toLocaleString() : "N/A";

  return `┏━━━━━━━━━━━━━━━━━━━━━━━━┓
   👑 *𝐒𝐇𝐀𝐇𝐖𝐀𝐈𝐙-𝐌𝐃 𝐁𝐎𝐓* 👑
┗━━━━━━━━━━━━━━━━━━━━━━━━┛

╭─「 🎬 *𝐕𝐈𝐃𝐄𝐎 𝐃𝐄𝐓𝐀𝐈𝐋𝐒* 」─╮
│
│ 🎵 *𝐒𝐨𝐧𝐠 / 𝐓𝐢𝐭𝐥𝐞:* ${title}
│ 🎤 *𝐒𝐢𝐧𝐠𝐞𝐫 / 𝐂𝐡𝐚𝐧𝐧𝐞𝐥:* ${singer}
│ 📅 *𝐘𝐨𝐮𝐓𝐮𝐛𝐞 𝐔𝐩𝐥𝐨𝐚𝐝:* ${uploaded}
│ ⏱️ *𝐃𝐮𝐫𝐚𝐭𝐢𝐨𝐧:* ${duration}
│ 👁️ *𝐕𝐢𝐞𝐰𝐬:* ${views}
│
╰────────────────────────╯

╭─「 ⚡ *𝐁𝐎𝐓 𝐈𝐍𝐅𝐎* 」─╮
│
│ 👑 *𝐎𝐰𝐧𝐞𝐫:* 𝐒𝐇𝐀𝐇𝐖𝐀𝐈𝐙 𝐁𝐇𝐀𝐈𝐈 🔥
│ 🤖 *𝐁𝐨𝐭:* 𝐒𝐇𝐀𝐇𝐖𝐀𝐈𝐙-𝐌𝐃 𝐁𝐎𝐓 🚀
│ ✨ *𝐐𝐮𝐚𝐥𝐢𝐭𝐲:* Ultra Fast HD 💎
│
╰────────────────────────╯`;
}

module.exports = ({ cmd }) => {
  const handleMedia = async (c, mode = "dl") => {
    const query = (c.text || "").trim();
    if (!query) return c.reply("❌ *Gaane ya video ka naam dein!*");

    const sock = c.sock || global.sock;
    const chatId = c.from;
    const quoted = c.msg || c.m || c.raw || undefined;
    const safeKey = `${mode}_` + query.toLowerCase().replace(/[^a-z0-9]/g, "_").slice(0, 45);

    const outM4a = path.join(cacheDir, `${safeKey}.m4a`);
    const outMp4 = path.join(cacheDir, `${safeKey}.mp4`);

    const statusMsg = `┏━━━━━━━━━━━━━━━━━━━━━━┓
   👑 *👑 𝐒𝐇𝐀𝐇𝐖𝐀𝐈𝐙-𝐌𝐃 𝐁𝐎𝐓 👑* 👑
┗━━━━━━━━━━━━━━━━━━━━━━┛

╭─「 ⚡ *𝐒𝐘𝐒𝐓𝐄𝐌 𝐅𝐀𝐒𝐓* 」─╮
│ 
│ 📶 *𝐒𝐭𝐚𝐭𝐮𝐬:* Ultra Fast 🔥
│ 👑 *𝐎𝐰𝐧𝐞𝐫:* 𝐒𝐇𝐀𝐇𝐖𝐀𝐈𝐙 𝐁𝐇𝐀𝐈𝐈
│ 🫰 Searching ${mode === "song" ? "song" : "video"} { ${query} } 🔍
╰───────────────────╯`;

    try {
      // Box 1: SYSTEM FAST
      await c.reply(statusMsg);

      // Box 2: 10% -> 100% Loading Box (Dono ke beech mein)
      const loaderMsg = await sock.sendMessage(chatId, {
        text: buildLoadingBox(10)
      }, { quoted });

      const state = { done: false, ok: false };
      const animPromise = animateSecondBox(sock, chatId, loaderMsg, state);

      const downloadPromise = (async () => {
        let targetUrl = "";
        let videoInfo = null;
        const urlMatch = query.match(/(https?:\/\/[^\s]+)/g);

        if (urlMatch && urlMatch.length > 0) {
          targetUrl = urlMatch.shift();
          try {
            const vidMatch = targetUrl.match(/(?:v=|youtu\.be\/|shorts\/)([a-zA-Z0-9_-]{11})/);
            if (vidMatch && vidMatch.length > 1) {
              videoInfo = await yts({ videoId: vidMatch.pop() });
            }
          } catch {}
        } else {
          let first = null;
        for (const q of [query, query + " song", query + " official audio"]) {
          try {
            const searchRes = await yts(q);
            first = (searchRes && Array.isArray(searchRes.videos)) ? searchRes.videos.shift() : null;
          } catch {}
          if (first && first.url) break;
          await sleep(500);
        }
        if (first && first.url) {
          targetUrl = first.url;
          videoInfo = first;
        } else {
          targetUrl = "ytsearch1:" + query;
        }
        }

        const ytBin = getBin("yt-dlp");

        if (mode === "song") {
          if (!fs.existsSync(outM4a) || fs.statSync(outM4a).size <= 2000) {
            await runCmd(ytBin, [
              targetUrl,
              "--force-ipv4",
              "--no-playlist",
              "--no-warnings",
              "-f", "bestaudio[ext=m4a]/bestaudio", "--socket-timeout", "20", "--retries", "3", "-N", "4",
              "--max-filesize", "16M",
              "-o", outM4a
            ], 150000);
          }
          if (!fs.existsSync(outM4a)) throw new Error("Audio download fail hui.");
          return { type: "audio", url: outM4a };
        } else {
          const caption = buildVideoCaption(videoInfo, query);
          if (!fs.existsSync(outMp4) || fs.statSync(outMp4).size <= 2000) {
            await runCmd(ytBin, [
              targetUrl,
              "--force-ipv4",
              "--no-playlist",
              "--no-warnings",
              "-f", "b[height<=360][ext=mp4]/bv*[height<=360][ext=mp4]+ba[ext=m4a]/b[height<=360]/bv*+ba/b",
              "--merge-output-format", "mp4",
              "--max-filesize", "20M",
              "-o", outMp4
            ], 150000);
          }
          if (!fs.existsSync(outMp4)) throw new Error("Video download fail hui.");
          return { type: "video", url: outMp4, caption };
        }
      })();

      // Jab tak 100% box aur download dono complete na hon, intezar karein
      let result;
      try { result = await downloadPromise; state.ok = true; } finally { state.done = true; }
      await animPromise;

      if (result.type === "audio") {
        await sock.sendMessage(chatId, { audio: { url: result.url }, mimetype: "audio/mp4", ptt: false }, { quoted });
      } else {
        await sock.sendMessage(chatId, { video: { url: result.url }, caption: result.caption }, { quoted });
      }
    } catch (err) {
      const isTimeout = /time ?out|timed out/i.test(err.message || "");
      if (isTimeout) {
        return c.reply([
          "┏━━━━━━━━━━━━━━━━━━━━━━┓",
          "   👑 *𝐒𝐇𝐀𝐇𝐖𝐀𝐈𝐙-𝐌𝐃 𝐁𝐎𝐓* 👑",
          "┗━━━━━━━━━━━━━━━━━━━━━━┛",
          "",
          "╭─「 ⏰ *𝐓𝐈𝐌𝐄 𝐎𝐔𝐓* 」─╮",
          "│",
          "│ ❌ *𝐒𝐭𝐚𝐭𝐮𝐬:* Download nahi hui",
          "│ 🌐 *𝐑𝐞𝐚𝐬𝐨𝐧:* Time out aur internet issue ki wajah se nahi aya",
          "│ 🔄 *𝐓𝐢𝐩:* Thori der baad dobara try karo",
          "│",
          "╰────────────────────────╯"
        ].join("\n"));
      }
      return c.reply("⚠️ *Error:* " + err.message);
    }
  };

  cmd("song", "Media", "Fast Song Downloader", (c) => handleMedia(c, "song"));
  cmd("playvideo", "Media", "Fast Video Downloader", (c) => handleMedia(c, "playvideo"));
  cmd("video", "Media", "Fast Video Downloader", (c) => handleMedia(c, "playvideo"));
};
