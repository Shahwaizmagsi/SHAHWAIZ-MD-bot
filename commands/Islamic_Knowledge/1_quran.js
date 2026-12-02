function decodeQP(str) {
  if (!str || typeof str !== "string") return str;
  if (!/=[0-9A-Fa-f]{2}/.test(str)) return str.replace(/^=+|=+$/g, "").trim();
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
    return Buffer.from(bytes).toString("utf8").replace(/\uFFFD/g, "").trim();
  } catch { return str; }
}
module.exports = ({ cmd }) => {
  const https = require("https");
  const fs = require("fs");
  const path = require("path");
  const os = require("os");
  const { execFile } = require("child_process");

  const host = ["api", "alquran", "cloud"].join(".");
  const audioHost = ["cdn", "islamic", "network"].join(".");
  const agent = new https.Agent({ keepAlive: true, maxSockets: 24 });

  const cacheDir = path.join(__dirname, "../temp/quran_cache");
  if (!fs.existsSync(cacheDir)) fs.mkdirSync(cacheDir, { recursive: true });

  let cachedSurahList = null;

  const getJ = (p) => new Promise((res, rej) => {
    https.get({ hostname: host, path: p, family: 4, agent, headers: { "User-Agent": "Mozilla/5.0" } }, (r) => {
      let d = "";
      r.on("data", chunk => d += chunk);
      r.on("end", () => { try { res(JSON.parse(d)); } catch (e) { rej(e); } });
    }).on("error", rej);
  });

  const getBufOnce = (p) => new Promise((res, rej) => {
    const req = https.get({ hostname: audioHost, path: p, family: 4, agent, timeout: 15000, headers: { "User-Agent": "Mozilla/5.0" } }, (r) => {
      if (r.statusCode !== 200) { r.resume(); return rej(new Error("HTTP " + r.statusCode)); }
      const chunks = [];
      r.on("data", chunk => chunks.push(chunk));
      r.on("end", () => res(Buffer.concat(chunks)));
    });
    req.on("timeout", () => { req.destroy(); rej(new Error("Timeout")); });
    req.on("error", rej);
  });

  const getBuf = async (p) => {
    for (let a = 1; a <= 4; a++) {
      try { return await getBufOnce(p); }
      catch (e) { if (a === 4) throw e; await new Promise(r => setTimeout(r, 300 * a)); }
    }
  };

  const mergeMp3Properly = (buffers, outFile) => new Promise((resolve, reject) => {
    const uid = Date.now() + "_" + Math.random().toString(36).slice(2);
    const tmpDir = os.tmpdir();
    const partFiles = [];
    const listFile = path.join(tmpDir, uid + "_list.txt");

    try {
      buffers.forEach((buf, idx) => {
        if (Buffer.isBuffer(buf) && buf.length > 0) {
          const pFile = path.join(tmpDir, `${uid}_${idx}.mp3`);
          fs.writeFileSync(pFile, buf);
          partFiles.push(pFile);
        }
      });

      fs.writeFileSync(listFile, partFiles.map(f => `file '${f.replace(/\\/g, "/")}'`).join("\n"));

      execFile("ffmpeg", [
        "-y", "-f", "concat", "-safe", "0", "-i", listFile,
        "-c:a", "libmp3lame", "-b:a", "48k", "-ar", "24000", "-ac", "1",
        outFile
      ], (err) => {
        partFiles.forEach(f => { try { fs.unlinkSync(f); } catch {} });
        try { fs.unlinkSync(listFile); } catch {}
        if (err) return reject(err);
        resolve(outFile);
      });
    } catch (e) {
      partFiles.forEach(f => { try { fs.unlinkSync(f); } catch {} });
      try { fs.unlinkSync(listFile); } catch {}
      reject(e);
    }
  });

  const stripBismillah = (txt) => {
    const w = txt.trim().split(/\s+/);
    if (w.length > 4) {
      const c = w.slice(0, 4).join(" ").replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g, "");
      if (c.includes("بسم") && c.includes("الرحيم")) return w.slice(4).join(" ").trim();
    }
    return txt;
  };

  const norm = (s) => s.toLowerCase()
    .replace(/^surah\s+/i, "")
    .replace(/^(al|an|ar|as|at|az|ash|ad)[-\s]*/i, "")
    .replace(/[^a-z0-9]/g, "")
    .replace(/aa/g, "a").replace(/ee/g, "i").replace(/oo/g, "u")
    .replace(/q/g, "k").replace(/z/g, "s").replace(/th/g, "s").replace(/dh/g, "z").replace(/h$/g, "");

  const sendAudioFile = async (c, filePath, titleName) => {
    if (c.sock && c.from) {
      const stats = fs.statSync(filePath);
      if (stats.size > 15 * 1024 * 1024) {
        await c.sock.sendMessage(c.from, { document: { url: filePath }, mimetype: "audio/mpeg", fileName: titleName + ".mp3" }, { quoted: c.msg });
      } else {
        await c.sock.sendMessage(c.from, { audio: { url: filePath }, mimetype: "audio/mpeg", ptt: false }, { quoted: c.msg });
      }
    }
  };
  cmd("ayat", "Islamic Knowledge", "Quran Ayat + Urdu Tarjuma", async (c) => {
    const num = parseInt(c.text);
    if (!num || isNaN(num) || num < 1 || num > 6235) return c.reply("❌ 1 se 6235 tak number likhein. Misal: .ayat 1");
    try {
      const n = num + 1;
      const [ar, ur] = await Promise.all([
        getJ("/v1/ayah/" + n + "/quran-uthmani"),
        getJ("/v1/ayah/" + n + "/ur.junagarhi")
      ]);
      if (ar.code !== 200 || ur.code !== 200) return c.reply("❌ Ayat nahi mili!");
      const cleanAr = ar.data.numberInSurah === 1 && ar.data.surah.number !== 1 ? stripBismillah(ar.data.text) : ar.data.text;
      await c.reply("📖 *Surah " + ar.data.surah.englishName + " — Ayat #" + num + "*\n\n🇸🇦 *Arabic Ayat:*\n" + cleanAr + "\n\n🇵🇰 *Urdu Tarjuma:*\n" + ur.data.text);
    } catch (err) { c.reply("⚠️ Error: " + err.message); }
  });

  cmd("tilawat", "Islamic Knowledge", "All 114 Surah Audio Tilawat + Urdu Tarjuma", async (c) => {
    const input = (c.text || "").trim();
    if (!input) return c.reply("❌ Ayat number ya Surah ka naam likhein!\n*Misal:* .tilawat Yaseen");

    try {
      if (/^\d+$/.test(input) && parseInt(input) >= 1 && parseInt(input) <= 6235) {
        const num = parseInt(input), n = num + 1;
        const [ar, ur] = await Promise.all([
          getJ("/v1/ayah/" + n + "/quran-uthmani"),
          getJ("/v1/ayah/" + n + "/ur.junagarhi")
        ]);
        if (ar.code !== 200 || ur.code !== 200) return c.reply("❌ Ayat nahi mili!");
        const cleanAr = ar.data.numberInSurah === 1 && ar.data.surah.number !== 1 ? stripBismillah(ar.data.text) : ar.data.text;
        await c.reply("🎧 *Tilawat: Surah " + ar.data.surah.englishName + " — Ayat #" + num + "*\n🎙️ *Qari:* Mishary Alafasy + Urdu Tarjuma\n\n🇸🇦 *Arabic:*\n" + cleanAr + "\n\n🇵🇰 *Urdu Tarjuma:*\n" + ur.data.text);

        const cachedAyat = path.join(cacheDir, `ayat_${num}_full.mp3`);
        if (!fs.existsSync(cachedAyat) || fs.statSync(cachedAyat).size === 0) {
          const [arBuf, urBuf] = await Promise.all([
            getBuf("/quran/audio/64/ar.alafasy/" + n + ".mp3"),
            getBuf("/quran/audio/64/ur.khan/" + n + ".mp3")
          ]);
          await mergeMp3Properly([arBuf, urBuf], cachedAyat);
        }
        await sendAudioFile(c, cachedAyat, "Ayat_" + num);
        return;
      }

      if (!cachedSurahList) {
        const listRes = await getJ("/v1/surah");
        if (!listRes || listRes.code !== 200) return c.reply("⚠️ Surah list load nahi hui!");
        cachedSurahList = listRes.data;
      }

      const cleanIn = input.toLowerCase().replace(/^surah\s+/i, "").replace(/[^a-z0-9]/g, ""), qNorm = norm(input);
      let found = cachedSurahList.find(s => s.englishName.toLowerCase().replace(/[^a-z0-9]/g, "") === cleanIn);
      if (!found) found = cachedSurahList.find(s => norm(s.englishName) === qNorm);
      if (!found) found = cachedSurahList.find(s => norm(s.englishName).startsWith(qNorm));
      if (!found) return c.reply("❌ Surah nahi mili! Sahi naam likhein (Misal: .tilawat falaq, .tilawat nas, .tilawat yaseen)");

      const [arSurah, urSurah] = await Promise.all([
        getJ("/v1/surah/" + found.number + "/quran-uthmani"),
        getJ("/v1/surah/" + found.number + "/ur.junagarhi")
      ]);

      const nazool = found.revelationType === "Meccan" ? "🕋 Makki (Makkah mein nazil hui)" : "🕌 Madani (Madina mein nazil hui)";
      const arAyahs = arSurah.data.ayahs, urAyahs = urSurah.data.ayahs;
      let lines = [
        "📖 *Surah " + found.englishName + "* (" + found.name + ")",
        "💡 *Maani (Meaning):* " + found.englishNameTranslation,
        "📍 *Nazool:* " + nazool,
        "🔢 *Surah #" + found.number + "* | *Total Ayats:* " + found.numberOfAyahs,
        "🎙️ *Tilawat + Urdu Tarjuma*",
        "━━━━━━━━━━━━━━━━━━"
      ];
      if (found.number !== 1 && found.number !== 9) lines.push("*بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ*\n_شروع اللہ کے نام سے جو بڑا مہربان نہایت رحم والا ہے_");
      for (let i = 0; i < arAyahs.length; i++) {
        const a = arAyahs.at(i), u = urAyahs.at(i);
        const aText = (i === 0 && found.number !== 1) ? stripBismillah(a.text) : a.text;
        lines.push("*(" + a.numberInSurah + ")* " + aText + "\n_" + u.text + "_");
      }

      const fullText = lines.join("\n\n");
      if (fullText.length <= 4000) await c.reply(fullText);
      else for (let pos = 0; pos < fullText.length; pos += 3800) await c.reply(fullText.slice(pos, pos + 3800));

      const cachedSurah = path.join(cacheDir, `surah_${found.number}_full.mp3`);
      if (fs.existsSync(cachedSurah) && fs.statSync(cachedSurah).size > 0) {
        await sendAudioFile(c, cachedSurah, "Surah_" + found.englishName);
        return;
      }

      if (arAyahs.length > 20) {
        await c.reply("⚡ *Audio tayar ho raha hai (" + found.numberOfAyahs + " Ayats)...* Baraye meherbani thora intezar karein.");
      }

      const allBuffers = [];
      if (found.number !== 1 && found.number !== 9) {
        const [bAr, bUr] = await Promise.all([
          getBuf("/quran/audio/64/ar.alafasy/1.mp3"),
          getBuf("/quran/audio/64/ur.khan/1.mp3")
        ]);
        allBuffers.push(bAr, bUr);
      }

      const BATCH_SIZE = 16;
      for (let i = 0; i < arAyahs.length; i += BATCH_SIZE) {
        const batch = arAyahs.slice(i, i + BATCH_SIZE);
        const batchResults = await Promise.all(batch.map(async (ayah) => {
          const gNum = ayah.number;
          const [arBuf, urBuf] = await Promise.all([
            getBuf("/quran/audio/64/ar.alafasy/" + gNum + ".mp3"),
            getBuf("/quran/audio/64/ur.khan/" + gNum + ".mp3")
          ]);
          return { arBuf, urBuf };
        }));
        for (const item of batchResults) {
          allBuffers.push(item.arBuf, item.urBuf);
        }
      }

      await mergeMp3Properly(allBuffers, cachedSurah);
      await sendAudioFile(c, cachedSurah, "Surah_" + found.englishName);

    } catch (err) {
      c.reply("⚠️ Error: " + err.message);
    }
  });
};
