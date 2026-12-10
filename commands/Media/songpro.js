const { execFile } = require("child_process");
const fs = require("fs");
const path = require("path");
const yts = require("yt-search");

const cacheDir = path.join(__dirname, "../../temp/song_cache");
if (!fs.existsSync(cacheDir)) fs.mkdirSync(cacheDir, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const UA = "Mozilla/5.0 (Linux; Android 12) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Mobile Safari/537.36";

// Ye shared key doosre bot ke code se mili hai, band ya limit ho sakti hai.
// Apni key ho to: export PRINCE_API_KEY="apni_key" (ya yahan badal dein)
const PRINCE_BASE = "https://api.princetechn.com";
const PRINCE_KEY = process.env.PRINCE_API_KEY || "prince_tech_api_azfsbshfb";
const HECTOR_API = "https://yt-dl.officialhectormanuel.workers.dev";

const YT_FORMAT = "140/bestaudio[ext=m4a][acodec^=mp4a]/bestaudio[ext=m4a]";
const SC_FORMAT = "bestaudio[ext=mp3]/bestaudio[ext=m4a]/bestaudio[ext=opus]/bestaudio[ext=ogg]";
const MAX_BYTES = 40 * 1024 * 1024;
const MIN_BYTES = 20000;

const getBin = (name) => {
  const p = `/data/data/com.termux/files/usr/bin/${name}`;
  return fs.existsSync(p) ? p : name;
};

const isHttp = (u) => typeof u === "string" && /^https?:\/\//i.test(u);
const isIpLocked = (u) => /googlevideo\.com|youtube\.com\/videoplayback/i.test(String(u || ""));

// ---------- helpers ----------
async function fetchJson(url, ms = 15000) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctl.signal, headers: { Accept: "application/json", "User-Agent": UA } });
    const data = await r.json().catch(() => null);
    if (!r.ok) throw new Error((data && (data.message || data.error)) || `HTTP ${r.status}`);
    return data;
  } finally { clearTimeout(t); }
}

async function downloadToBuffer(link, ms = 40000) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const res = await fetch(link, { signal: ctl.signal, headers: { "User-Agent": UA, Accept: "*/*", "Accept-Encoding": "identity" } });
    if (!res.ok) throw new Error("file HTTP " + res.status);
    const chunks = [];
    let got = 0;
    for await (const ch of res.body) {
      chunks.push(Buffer.from(ch));
      got += ch.length;
      if (got > MAX_BYTES) throw new Error("file bahut badi");
    }
    return Buffer.concat(chunks);
  } finally { clearTimeout(t); }
}

function detectAudioBuf(buf) {
  if (!buf || buf.length < 12) return null;
  if (buf.toString("ascii", 4, 8) === "ftyp") return { ext: "m4a", mime: "audio/mp4" };
  if (buf.toString("ascii", 0, 3) === "ID3" || (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0)) return { ext: "mp3", mime: "audio/mpeg" };
  if (buf.toString("ascii", 0, 4) === "OggS") return { ext: "ogg", mime: "audio/ogg; codecs=opus" };
  return null;
}

function detectAudioFile(file) {
  try {
    const fd = fs.openSync(file, "r");
    const b = Buffer.alloc(16);
    fs.readSync(fd, b, 0, 16, 0);
    fs.closeSync(fd);
    return detectAudioBuf(b);
  } catch { return null; }
}

function ytdlp(args, timeout) {
  return new Promise((resolve, reject) => {
    execFile(getBin("yt-dlp"), args, { timeout, maxBuffer: 20 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) {
        const last = String(stderr || err.message || "").split("\n").filter(Boolean).pop();
        return reject(new Error(err.killed ? "yt-dlp time out" : (last || "yt-dlp fail")));
      }
      resolve(stdout);
    });
  });
}

// ffprobe se gaane ka asli length (sec). null = ffprobe installed nahi, 0 = file kharab
function probeDuration(file) {
  return new Promise((resolve) => {
    execFile(getBin("ffprobe"), ["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", file], { timeout: 15000 }, (err, stdout) => {
      if (err) return resolve(err.code === "ENOENT" ? null : 0);
      const d = parseFloat(String(stdout).trim());
      resolve(Number.isFinite(d) ? d : 0);
    });
  });
}

function findOut(base) {
  let best = null;
  for (const f of fs.readdirSync(cacheDir)) {
    if (!f.startsWith(base + ".") || !/\.(m4a|mp3|ogg)$/i.test(f)) continue;
    const p = path.join(cacheDir, f);
    const size = fs.statSync(p).size;
    if (size > MIN_BYTES && (!best || size > best.size)) best = { p, size };
  }
  return best && best.p;
}

// ---------- 6 ways ----------
async function viaApi(getLink, ctx) {
  if (typeof fetch !== "function") throw new Error("Node purana hai (fetch nahi)");
  if (!isHttp(ctx.url)) throw new Error("YouTube link nahi mila");
  const link = await getLink(ctx.url);
  if (!isHttp(link)) throw new Error("download link nahi mila");
  if (isIpLocked(link)) throw new Error("IP-locked link");
  const buf = await downloadToBuffer(link);
  const fmt = detectAudioBuf(buf);
  if (!fmt || buf.length < MIN_BYTES) throw new Error("audio file nahi mili");
  const f = path.join(cacheDir, `${ctx.key}.${fmt.ext}`);
  fs.writeFileSync(f + ".tmp", buf);
  fs.renameSync(f + ".tmp", f);
  return f;
}

const princeLink = async (videoUrl) => {
  const u = new URL("/api/download/ytmp3", PRINCE_BASE);
  u.searchParams.set("apikey", PRINCE_KEY);
  u.searchParams.set("url", videoUrl);
  const data = await fetchJson(u.toString());
  if (data && data.success === false) throw new Error(data.message || data.error || "Prince API fail");
  const r = (data && data.result) || data || {};
  return r.downloadUrl || r.download || r.dl_url || r.dl;
};

const hectorLink = async (videoUrl) => {
  const data = await fetchJson(HECTOR_API + "?url=" + encodeURIComponent(videoUrl));
  if (data && data.status === false) throw new Error(data.message || data.error || "Hector API fail");
  return data && data.audio;
};

async function viaYtdlp(target, ctx, format, extra = []) {
  await ytdlp([
    target,
    "--force-ipv4", "--no-playlist", "--no-warnings",
    "-f", format,
    "--socket-timeout", "20", "--retries", "3",
    "--max-filesize", "40M",
    ...extra,
    "-o", path.join(cacheDir, ctx.key + ".%(ext)s")
  ], 120000);
  const f = findOut(ctx.key);
  if (!f) throw new Error("file nahi bani");
  return f;
}

const WAYS = [
  { name: "Prince API", run: (ctx) => viaApi(princeLink, ctx) },
  { name: "Hector API", run: (ctx) => viaApi(hectorLink, ctx) },
  { name: "YouTube (yt-dlp)", run: (ctx) => viaYtdlp(ctx.url || "ytsearch1:" + ctx.query, ctx, YT_FORMAT) },
  { name: "YouTube (mp3 convert)", run: (ctx) => viaYtdlp(ctx.url || "ytsearch1:" + ctx.query, ctx, "bestaudio/best", ["-x", "--audio-format", "mp3", "--audio-quality", "5"]) },
  { name: "YouTube 2nd result", run: (ctx) => {
      if (!ctx.altUrl) throw new Error("doosra result nahi mila");
      return viaYtdlp(ctx.altUrl, ctx, YT_FORMAT);
  } },
  { name: "SoundCloud", run: (ctx) => viaYtdlp("scsearch1:" + ctx.query, ctx, SC_FORMAT) }
];

function buildStatusBox(query) {
  return [
    "┏━━━━━━━━━━━━━━━━━━━━━━┓",
    "   👑 *👑 𝐒𝐇𝐀𝐇𝐖𝐀𝐈𝐙-𝐌𝐃 𝐁𝐎𝐓 👑* 👑",
    "┗━━━━━━━━━━━━━━━━━━━━━━┛",
    "",
    "╭─「 ⚡ *𝐒𝐘𝐒𝐓𝐄𝐌 𝐅𝐀𝐒𝐓* 」─╮",
    "│",
    "│ 📶 *𝐒𝐭𝐚𝐭𝐮𝐬:* Ultra Fast 🔥",
    "│ 👑 *𝐎𝐰𝐧𝐞𝐫:* 𝐒𝐇𝐀𝐇𝐖𝐀𝐈𝐙 𝐁𝐇𝐀𝐈𝐈",
    `│ 🫰 Searching song { ${query} } 🔍`,
    "╰───────────────────╯"
  ].join("\n");
}

function buildFailBox() {
  return [
    "┏━━━━━━━━━━━━━━━━━━━━━━┓",
    "   👑 *𝐒𝐇𝐀𝐇𝐖𝐀𝐈𝐙-𝐌𝐃 𝐁𝐎𝐓* 👑",
    "┗━━━━━━━━━━━━━━━━━━━━━━┛",
    "",
    "╭─「 ❌ *𝐒𝐎𝐍𝐆 𝐄𝐑𝐑𝐎𝐑* 」─╮",
    "│",
    "│ ❌ *𝐒𝐭𝐚𝐭𝐮𝐬:* Gaana nahi aa saka",
    "│ 🔄 *𝐓𝐢𝐩:* Thori der baad ya doosre naam se try karo",
    "│",
    "╰────────────────────────╯"
  ].join("\n");
}

// ---------- Loading box: kaha tak pahuncha, wo dikhata hai ----------
function buildProgressBox(pct, label, failed) {
  const total = 10;
  const filled = Math.round((pct / 100) * total);
  const bar = "█".repeat(filled) + "░".repeat(total - filled);
  return [
    "╭─「 📊 *𝐃𝐎𝐖𝐍𝐋𝐎𝐀𝐃 𝐏𝐑𝐎𝐆𝐑𝐄𝐒𝐒* 」─╮",
    "│",
    `│ ⏳ [${bar}] *${pct}%*`,
    `│ 🚀 *𝐒𝐭𝐚𝐭𝐮𝐬:* ${failed ? "Failed ❌ • " : ""}${label}`,
    "╰────────────────────────╯"
  ].join("\n");
}

// Pehle message edit karta hai. Edit fail ho to har naye step par naya chhota message bhejta hai.
function makeProgress(sock, chatId, after) {
  let key = null;
  let mode = "edit";
  let latest = { pct: 0, label: "Shuru ho raha hai...", failed: false };
  let lastSent = null;
  let busy = false;

  const init = (async () => {
    try { await after; } catch {}
    try {
      const m = await sock.sendMessage(chatId, { text: buildProgressBox(0, latest.label, false) });
      key = m && m.key;
      console.log("[song-ui] box bheja, key:", key ? "mil gaya" : "NAHI mila");
    } catch (e) { console.error("[song-ui] box nahi gaya:", e && (e.message || e)); }
  })();

  const send = async (snap) => {
    if (mode === "edit" && key) {
      try {
        await Promise.race([
          sock.sendMessage(chatId, { text: buildProgressBox(snap.pct, snap.label, snap.failed), edit: key }),
          new Promise((_, rej) => setTimeout(() => rej(new Error("edit time out")), 5000))
        ]);
        console.log("[song-ui] edit:", snap.pct + "%", snap.label);
        return;
      } catch (e) {
        console.error("[song-ui] EDIT_ERR (ab naye message bhejunga):", e && (e.message || e));
        mode = "new";
      }
    }
    try { await sock.sendMessage(chatId, { text: buildProgressBox(snap.pct, snap.label, snap.failed) }); } catch {}
  };

  const pump = async () => {
    if (busy) return;
    busy = true;
    try {
      await init;
      while (latest !== lastSent) {
        const snap = latest;
        lastSent = snap;
        await send(snap);
        await sleep(700);
      }
    } finally { busy = false; }
  };

  return {
    set(pct, label, failed = false) { latest = { pct, label, failed }; pump(); },
    async flush(ms = 5000) {
      const t0 = Date.now();
      while ((busy || latest !== lastSent) && Date.now() - t0 < ms) await sleep(150);
    }
  };
}
// -------------------------------------------------------------------

const locks = new Map();
async function withLock(key, fn) {
  const prev = locks.get(key) || Promise.resolve();
  let release;
  const mine = new Promise((r) => { release = r; });
  const chain = prev.then(() => mine);
  locks.set(key, chain);
  await prev;
  try { return await fn(); }
  finally { release(); if (locks.get(key) === chain) locks.delete(key); }
}

module.exports = ({ cmd }) => {
  console.log("[songpro] loaded: .song command taiyar (6 ways)");
  cmd("song", "Media", "Fast Song Downloader (6 ways)", async (c) => {
    const query = (c.text || "").trim();
    if (!query) return c.reply("❌ *Gaane ya video ka naam dein!*");

    const sock = c.sock || global.sock;
    const chatId = c.from;
    const quoted = c.msg || c.m || c.raw || undefined;

    let box1 = Promise.resolve();
    try { box1 = Promise.resolve(c.reply(buildStatusBox(query))).catch(() => {}); } catch {}
    const ui = makeProgress(sock, chatId, box1);
    ui.set(5, "Downloading... ⚡");

    const sendMsg = async (m, tries) => {
      let le;
      for (let i = 0; i < tries; i++) {
        try { return await Promise.race([sock.sendMessage(chatId, m, { quoted }), new Promise((_, rej) => setTimeout(() => rej(new Error("send time out")), 90000))]); }
        catch (e) { le = e; if (i < tries - 1) await sleep(1500); }
      }
      throw le;
    };

    // file bhejna: pehle audio, na ho to document. true = bhej diya
    const trySend = async (file) => {
      const fmt = detectAudioFile(file);
      if (!fmt) return false;
      const dur = await probeDuration(file);
      if (dur !== null && dur < 5) { console.log("[song] file kharab/bahut chhoti (" + dur + " sec), agla way"); return false; }
      const seconds = dur ? Math.round(dur) : undefined;
      const data = fs.readFileSync(file);
      try {
        await sendMsg({ audio: data, mimetype: fmt.mime, ptt: false, ...(seconds ? { seconds } : {}) }, 2);
        return true;
      } catch (e1) {
        console.error("[song] audio send fail:", e1 && (e1.message || e1));
        try {
          await sendMsg({ document: data, mimetype: fmt.mime, fileName: "song." + fmt.ext }, 1);
          return true;
        } catch (e2) {
          console.error("[song] document send fail:", e2 && (e2.message || e2));
          return false;
        }
      }
    };

    // YouTube par search (pehla aur doosra result)
    const ctx = { query, url: null, altUrl: null, key: "song_" + query.toLowerCase().replace(/[^a-z0-9]/g, "_").slice(0, 45) };
    try {
      const m = query.match(/https?:\/\/\S+/);
      if (m) {
        ctx.url = m[0];
        const id = m[0].match(/(?:v=|youtu\.be\/|shorts\/)([a-zA-Z0-9_-]{11})/);
        if (id) ctx.key = "song_" + id[1];
      } else {
        for (const q of [query, query + " song", query + " official audio"]) {
          let vids = [];
          try { const r = await yts(q); vids = (r && Array.isArray(r.videos)) ? r.videos : []; } catch {}
          if (vids.length) {
            ctx.url = vids[0].url;
            ctx.key = "song_" + vids[0].videoId;
            ctx.altUrl = vids[1] ? vids[1].url : null;
            break;
          }
          await sleep(400);
        }
      }
    } catch (e) { console.log("[song] search error:", e && e.message); }
    ui.set(15, "Downloading... ⚡");
    return await withLock(ctx.key, async () => {

    // Cache: pehle se download ho chuka ho to foran bhej do
    try { fs.mkdirSync(cacheDir, { recursive: true }); } catch {}
    const cachedFull = findOut(ctx.key);
    const cached = cachedFull ? path.basename(cachedFull) : null;
    if (cached) {
      const p = path.join(cacheDir, cached);
      ui.set(90, "Downloading... ⚡");
      if (await trySend(p)) { ui.set(100, "Ready! ✅"); await ui.flush(); return; }
      try { fs.unlinkSync(p); } catch {}
    }

    let lastErr = "";
    for (let i = 0; i < WAYS.length; i++) {
      const way = WAYS[i];
      let file = null;
      ui.set(20 + i * 13, "Downloading... ⚡");
      try {
        file = await way.run(ctx);
        ui.set(90, "Downloading... ⚡");
        if (await trySend(file)) {
          console.log(`[song] OK via way ${i + 1}: ${way.name}`);
          ui.set(100, "Ready! ✅");
          await ui.flush();
          return;
        }
        lastErr = `${way.name}: bhej nahi saka`;
        console.log(`[song] way ${i + 1} (${way.name}) bhejne mein fail, agla try`);
      } catch (e) {
        lastErr = `${way.name}: ${e && (e.message || e)}`;
        console.log(`[song] way ${i + 1} (${way.name}) fail: ${e && (e.message || e)}`);
      }
      if (file) { try { fs.unlinkSync(file); } catch {} }
    }

    console.error("[song] sab ways fail. Last:", lastErr);
    ui.set(95, "Gaana nahi mila", true);
    await ui.flush(4000);
    return c.reply(buildFailBox());
    });
  });
};
