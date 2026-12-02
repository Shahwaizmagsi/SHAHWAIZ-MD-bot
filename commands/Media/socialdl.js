const { execFile } = require("child_process");
const fs = require("fs");
const path = require("path");

const cacheDir = path.join(__dirname, "../../temp/social_cache");
if (!fs.existsSync(cacheDir)) fs.mkdirSync(cacheDir, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const getBin = (name) => {
  const p = `/data/data/com.termux/files/usr/bin/${name}`;
  return fs.existsSync(p) ? p : name;
};

const runCmd = (bin, args, timeout = 55000) => new Promise((resolve, reject) => {
  execFile(bin, args, { timeout, maxBuffer: 1024 * 1024 * 15 }, (err, stdout, stderr) => {
    if (err) return reject(new Error((stderr || err.message || "").split("\n").filter(Boolean).pop()));
    resolve(stdout.trim());
  });
});

async function expandShortUrl(url) {
  let current = url;
  for (let i = 0; i < 4; i++) {
    try {
      const res = await fetch(current, {
        method: "GET",
        redirect: "manual",
        headers: {
          "User-Agent": "Mozilla/5.0 (Linux; Android 13; SM-G991B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36"
        }
      });
      const loc = res.headers.get("location");
      if (loc) {
        current = loc.startsWith("http") ? loc : new URL(loc, current).href;
        if (current.includes("/video/")) return current.split("?").shift();
      } else {
        break;
      }
    } catch { break; }
  }
  return current.split("?").shift();
}

function detectPlatform(url) {
  const u = url.toLowerCase();
  if (u.includes("tiktok.com")) return "TikTok (No Watermark) 🎵";
  if (u.includes("instagram.com")) return "Instagram Reels 📸";
  if (u.includes("facebook.com") || u.includes("fb.watch") || u.includes("fb.com")) return "Facebook Video 📘";
  if (u.includes("pinterest.com") || u.includes("pin.it")) return "Pinterest 📌";
  if (u.includes("youtube.com") || u.includes("youtu.be")) return "YouTube Shorts ▶️";
  if (u.includes("likee.video") || u.includes("like-video")) return "Likee ✨";
  if (u.includes("snackvideo.com") || u.includes("sck.io")) return "SnackVideo 🍿";
  if (u.includes("twitter.com") || u.includes("x.com")) return "Twitter / X 🐦";
  return "Social Media Video 🌐";
}

function formatDuration(sec) {
  const s = Number(sec);
  if (!s || isNaN(s) || s <= 0) return "N/A";
  const mins = Math.floor(s / 60);
  const rem = Math.floor(s % 60);
  return `${mins}:${rem < 10 ? "0" : ""}${rem}`;
}

function formatDateFromUnix(ts) {
  const n = Number(ts);
  if (!n || isNaN(n)) return "Recent Upload";
  const d = new Date(n * 1000);
  const months = Array.of("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec");
  return `${d.getDate()} ${months.at(d.getMonth())} ${d.getFullYear()}`;
}

function formatUploadStr(raw) {
  if (raw && /^\d{8}$/.test(raw)) {
    const months = Array.of("Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec");
    const m = months.at(parseInt(raw.slice(4, 6), 10) - 1) || raw.slice(4, 6);
    return `${raw.slice(6, 8)} ${m} ${raw.slice(0, 4)}`;
  }
  return "Recent Upload";
}

function getFileSizeMB(filePath) {
  try {
    const bytes = fs.statSync(filePath).size;
    return (bytes / (1024 * 1024)).toFixed(2) + " MB";
  } catch {
    return "HD Clean";
  }
}

function buildLoadingBox(percent) {
  const totalBlocks = 10;
  const filled = Math.round((percent / 100) * totalBlocks);
  const bar = "█".repeat(filled) + "░".repeat(totalBlocks - filled);
  const state = percent < 100 ? `Removing Watermark... ${percent}% ⚡` : `Ready! 100% ✅`;

  return `╭─「 📊 *𝐃𝐎𝐖𝐍𝐋𝐎𝐀𝐃 𝐏𝐑𝐎𝐆𝐑𝐄𝐒𝐒* 」─╮
│
│ ⏳ [${bar}] *${percent}%*
│ 🚀 *𝐒𝐭𝐚𝐭𝐮𝐬:* ${state}
╰────────────────────────╯`;
}

async function animateSecondBox(sock, chatId, loaderMsg) {
  if (!loaderMsg || !loaderMsg.key) return;
  const steps = Array.of(20, 40, 60, 80, 100);
  for (const pct of steps) {
    await sleep(600);
    try {
      await sock.sendMessage(chatId, {
        text: buildLoadingBox(pct),
        edit: loaderMsg.key
      });
    } catch {}
  }
  await sleep(200);
}

function buildSocialCaption(meta) {
  return `┏━━━━━━━━━━━━━━━━━━━━━━━━┓
   👑 *𝐒𝐇𝐀𝐇𝐖𝐀𝐈𝐙-𝐌𝐃 𝐁𝐎𝐓* 👑
┗━━━━━━━━━━━━━━━━━━━━━━━━┛

╭─「 🎬 *𝐕𝐈𝐃𝐄𝐎 𝐃𝐄𝐓𝐀𝐈𝐋𝐒* 」─╮
│
│ 📱 *𝐏𝐥𝐚𝐭𝐟𝐨𝐫𝐦:* ${meta.platform}
│ 👤 *𝐂𝐫𝐞𝐚𝐭𝐨𝐫 / 𝐈𝐃:* ${meta.creator}
│ 📝 *𝐓𝐢𝐭𝐥𝐞:* ${meta.title}
│ 📅 *𝐔𝐩𝐥𝐨𝐚𝐝𝐞𝐝:* ${meta.uploaded}
│ ⏱️ *𝐃𝐮𝐫𝐚𝐭𝐢𝐨𝐧:* ${meta.duration}
│ 📦 *𝐕𝐢𝐝𝐞𝐨 𝐒𝐢𝐳𝐞:* ${meta.size}
│ 💧 *𝐖𝐚𝐭𝐞𝐫𝐦𝐚𝐫𝐤:* Removed (Clean HD) ✅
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
async function fetchTikTokNoWatermark(url) {
  const idMatch = url.match(/video\/(\d+)/);
  const videoId = idMatch ? idMatch.pop() : null;

  // 1. TikTok Official Mobile Feed API (Direct by Video ID - Super Fast & No Watermark!)
  if (videoId) {
    try {
      const feedRes = await fetch("https://tiktokv.com" + videoId, {
        headers: {
          "User-Agent": "com.ss.android.ugc.trill/2613 (Linux; U; Android 13; en_US; SM-G991B; Build/TP1A.220624.014; Cronet/58.0.2991.0)"
        }
      });
      const feedJson = await feedRes.json();
      const aweme = feedJson?.aweme_list?.find(a => a.aweme_id === videoId) || feedJson?.aweme_list?.shift();
      const playUrl = aweme?.video?.play_addr?.url_list?.shift();
      if (playUrl && playUrl.startsWith("http")) {
        return {
          videoUrl: playUrl,
          title: (aweme?.desc || "TikTok Clean Video").slice(0, 120),
          creator: aweme?.author?.unique_id ? "@" + aweme.author.unique_id : (aweme?.author?.nickname || "TikTok Creator"),
          uploaded: formatDateFromUnix(aweme?.create_time),
          duration: formatDuration(Math.round((aweme?.video?.duration || 0) / 1000))
        };
      }
    } catch {}
  }

  // 2. TikWM API (GET with HD)
  try {
    const res = await fetch("https://tikwm.com" + encodeURIComponent(url) + "&hd=1", {
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
    });
    const json = await res.json();
    if (json && json.data && (json.data.hdplay || json.data.play)) {
      let vidLink = json.data.hdplay || json.data.play;
      if (vidLink.startsWith("/")) vidLink = "https://tikwm.com" + vidLink;
      return {
        videoUrl: vidLink,
        title: (json.data.title || "TikTok Clean Video").slice(0, 120),
        creator: json.data.author?.unique_id ? "@" + json.data.author.unique_id : "TikTok Creator",
        uploaded: formatDateFromUnix(json.data.create_time),
        duration: formatDuration(json.data.duration)
      };
    }
  } catch {}

  // 3. Lovetik API
  try {
    const body = new URLSearchParams({ query: url });
    const r2 = await fetch("https://lovetik.com", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": "Mozilla/5.0" },
      body: body.toString()
    });
    const j2 = await r2.json();
    const link = j2?.links?.find(x => x.t && x.t.includes("MP4") && !x.t.includes("Watermark"))?.a || j2?.links?.shift()?.a;
    if (link && link.startsWith("http")) {
      return {
        videoUrl: link,
        title: (j2.desc || "TikTok Clean Video").slice(0, 120),
        creator: j2.author || "@tiktok_creator",
        uploaded: "Recent Upload",
        duration: "HD Clean"
      };
    }
  } catch {}

  return null;
}

module.exports = ({ cmd }) => {
  const handleAllDownload = async (c) => {
    const rawText = (c.text || "").trim();
    const urlMatch = rawText.match(/(https?:\/\/[^\s]+)/g);
    if (!urlMatch || urlMatch.length === 0) {
      return c.reply("❌ *Kisi bhi app ka video link bhejein!*\n*Example:* `.dl https://tiktok.com...`");
    }

    const inputUrl = urlMatch.shift();
    const platform = detectPlatform(inputUrl);
    const sock = c.sock || global.sock;
    const chatId = c.from;
    const quoted = c.msg || c.m || c.raw || undefined;
    const safeKey = "dl_" + Buffer.from(inputUrl).toString("base64").replace(/[^a-zA-Z0-9]/g, "").slice(0, 40);
    const outMp4 = path.join(cacheDir, `${safeKey}.mp4`);
    const metaFile = path.join(cacheDir, `${safeKey}.json`);

    const statusMsg = `┏━━━━━━━━━━━━━━━━━━━━━━┓
   👑 *👑 𝐒𝐇𝐀𝐇𝐖𝐀𝐈𝐙-𝐌𝐃 𝐁𝐎𝐓 👑* 👑
┗━━━━━━━━━━━━━━━━━━━━━━┛

╭─「 ⚡ *𝐒𝐘𝐒𝐓𝐄𝐌 𝐅𝐀𝐒𝐓* 」─╮
│ 
│ 📶 *𝐒𝐭𝐚𝐭𝐮𝐬:* Ultra Fast 🔥
│ 👑 *𝐎𝐰𝐧𝐞𝐫:* 𝐒𝐇𝐀𝐇𝐖𝐀𝐈𝐙 𝐁𝐇𝐀𝐈𝐈
│ 🫰 Fetching ${platform} 🔍
╰───────────────────╯`;

    try {
      await c.reply(statusMsg);

      const loaderMsg = await sock.sendMessage(chatId, {
        text: buildLoadingBox(10)
      }, { quoted });

      const animPromise = animateSecondBox(sock, chatId, loaderMsg);

      const downloadPromise = (async () => {
        if (fs.existsSync(outMp4) && fs.statSync(outMp4).size > 2000) {
          let savedMeta = {
            platform,
            creator: "Verified Creator",
            title: "Cached Clean Video",
            uploaded: "Recent Upload",
            duration: "N/A",
            size: getFileSizeMB(outMp4)
          };
          if (fs.existsSync(metaFile)) {
            try { savedMeta = Object.assign(savedMeta, JSON.parse(fs.readFileSync(metaFile, "utf8"))); } catch {}
          }
          savedMeta.size = getFileSizeMB(outMp4);
          return { url: outMp4, meta: savedMeta };
        }

        const resolvedUrl = await expandShortUrl(inputUrl);
        const finalPlatform = detectPlatform(resolvedUrl);

        if (resolvedUrl.toLowerCase().includes("tiktok.com") || inputUrl.toLowerCase().includes("tiktok.com")) {
          const tt = await fetchTikTokNoWatermark(resolvedUrl);
          if (tt && tt.videoUrl) {
            const vidRes = await fetch(tt.videoUrl, {
              headers: { "User-Agent": "Mozilla/5.0 (Linux; Android 13; SM-G991B) AppleWebKit/537.36", "Referer": "https://www.tiktok.com/", "Cookie": tt.cookie || "" }
            });
            const buf = Buffer.from(await vidRes.arrayBuffer());
            if (buf.length > 2000) {
              fs.writeFileSync(outMp4, buf);
              const metaObj = {
                platform: finalPlatform,
                creator: tt.creator,
                title: tt.title,
                uploaded: tt.uploaded,
                duration: tt.duration,
                size: getFileSizeMB(outMp4)
              };
              try { fs.writeFileSync(metaFile, JSON.stringify(metaObj)); } catch {}
              return { url: outMp4, meta: metaObj };
            }
          }
        }

        const ytBin = getBin("yt-dlp");
        let cleanUrl = resolvedUrl;
        if (cleanUrl.includes("/shorts/")) {
          const vid = cleanUrl.split("shorts/").pop().split("?").shift();
          cleanUrl = `https://youtube.com{vid}`;
        }

        let infoObj = {};
        try {
          const rawInfo = await runCmd(ytBin, [
            cleanUrl,
            "--no-playlist",
            "--no-warnings",
            "--no-check-certificates",
            "--dump-single-json"
          ], 25000);
          infoObj = JSON.parse(rawInfo);
        } catch {}

        const formatArg = cleanUrl.includes("youtube.com")
          ? "bv*[height<=480]+ba/b[height<=480]/bv*+ba/b"
          : "b/bv*+ba";

        await runCmd(ytBin, [
          cleanUrl,
          "--no-playlist",
          "--no-warnings",
          "--no-check-certificates",
          "-f", formatArg,
          "--merge-output-format", "mp4",
          "--max-filesize", "30M",
          "-o", outMp4
        ], 55000);

        if (!fs.existsSync(outMp4)) throw new Error("Is link se video download nahi ho saki.");

        const metaObj = {
          platform: finalPlatform,
          creator: infoObj.uploader || infoObj.channel || infoObj.uploader_id || "Social Creator",
          title: (infoObj.title || `${finalPlatform} Clean Video`).slice(0, 120),
          uploaded: formatUploadStr(infoObj.upload_date),
          duration: formatDuration(infoObj.duration),
          size: getFileSizeMB(outMp4)
        };
        try { fs.writeFileSync(metaFile, JSON.stringify(metaObj)); } catch {}
        return { url: outMp4, meta: metaObj };
      })();

      const [, res] = await Promise.all([animPromise, downloadPromise]);
      const caption = buildSocialCaption(res.meta);

      await sock.sendMessage(chatId, {
        video: { url: res.url },
        caption
      }, { quoted });
    } catch (err) {
      return c.reply("⚠️ *Error:* " + err.message);
    }
  };

  // cmd("dl", "Media", "Universal No-Watermark Video Downloader", handleAllDownload);
  cmd("tiktok", "Media", "TikTok No-Watermark Downloader", handleAllDownload);
  cmd("tt", "Media", "TikTok No-Watermark Downloader", handleAllDownload);
  cmd("ig", "Media", "Instagram Reels Downloader", handleAllDownload);
  cmd("fb", "Media", "Facebook Video Downloader", handleAllDownload);
  cmd("pin", "Media", "Pinterest Video Downloader", handleAllDownload);
};
