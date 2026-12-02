module.exports = ({ cmd }) => {
  const https = require("https");
  const host = ["api", "alquran", "cloud"].join(".");

  const getJ = (p) => new Promise((res, rej) => {
    https.get({ hostname: host, path: p, family: 4, headers: { "User-Agent": "Mozilla/5.0" } }, (r) => {
      let d = "";
      r.on("data", chunk => d += chunk);
      r.on("end", () => { try { res(JSON.parse(d)); } catch (e) { rej(e); } });
    }).on("error", rej);
  });

  const sendSurahList = async (c) => {
    try {
      const res = await getJ("/v1/surah");
      if (!res || res.code !== 200 || !res.data) {
        return c.reply("⚠️ Surah list load nahi ho saki, dobara koshish karein.");
      }
      let lines = [
        "📖 *ALL 114 SOORAT LIST*",
        "_Tilawat ke liye exact naam likhein (Misal: .tilawat Al-Fajr)_",
        "━━━━━━━━━━━━━━━━━━"
      ];
      for (let i = 0; i < res.data.length; i++) {
        const s = res.data.at(i);
        lines.push(s.number + ". *" + s.englishName + "* — " + s.englishNameTranslation + " (" + s.numberOfAyahs + ")");
      }
      await c.reply(lines.join("\n"));
    } catch (err) {
      c.reply("⚠️ Error: " + err.message);
    }
  };

  cmd("soorat", "Islamic Knowledge", "All 114 Soorat Names List (.soorat list)", async (c) => {
    const arg = (c.text || "").trim().toLowerCase();
    if (!arg || arg === "list" || arg === "all") {
      return await sendSurahList(c);
    }
    return c.reply("❌ Tamam Suraton ke naam dekhne ke liye likhein: *.soorat list*");
  });

  cmd("sooratlist", "Islamic Knowledge", "All 114 Soorat Names List", sendSurahList);
};