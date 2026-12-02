module.exports = ({ cmd }) => {
  const https = require("https");
  const host = ["api", "aladhan", "com"].join(".");

  const getJ = (urlOrOpts, redirects = 0) => new Promise((res, rej) => {
    if (redirects > 5) return rej(new Error("Too many redirects"));
    const opts = typeof urlOrOpts === "string" ? urlOrOpts : Object.assign({ family: 4, headers: { "User-Agent": "Mozilla/5.0", "Accept": "application/json" } }, urlOrOpts);
    https.get(opts, (r) => {
      if (r.statusCode >= 300 && r.statusCode < 400 && r.headers.location) {
        const nextUrl = r.headers.location.startsWith("http") ? r.headers.location : "https://" + host + r.headers.location;
        return getJ(nextUrl, redirects + 1).then(res).catch(rej);
      }
      let d = "";
      r.on("data", chunk => d += chunk);
      r.on("end", () => {
        if (!d) return rej(new Error("Empty response from server"));
        try { res(JSON.parse(d)); } catch (e) { rej(e); }
      });
    }).on("error", rej);
  });

  const to12Hr = (t) => {
    if (!t) return "";
    const clean = t.split(" ").at(0);
    const parts = clean.split(":");
    let h = parseInt(parts.at(0));
    const m = parts.at(1);
    const ampm = h >= 12 ? "PM" : "AM";
    h = h % 12 || 12;
    return h + ":" + m + " " + ampm;
  };

  const prayerMap = {
    fajr: { key: "Fajr", label: "🌅 Fajr" },
    fajar: { key: "Fajr", label: "🌅 Fajr" },
    zuhr: { key: "Dhuhr", label: "🕛 Zuhr" },
    zuhar: { key: "Dhuhr", label: "🕛 Zuhr" },
    dhuhr: { key: "Dhuhr", label: "🕛 Zuhr" },
    asr: { key: "Asr", label: "🌤️ Asr" },
    asar: { key: "Asr", label: "🌤️ Asr" },
    maghrib: { key: "Maghrib", label: "🌇 Maghrib" },
    magrib: { key: "Maghrib", label: "🌇 Maghrib" },
    isha: { key: "Isha", label: "🌃 Isha" },
    esha: { key: "Isha", label: "🌃 Isha" },
    sehri: { key: "Imsak", label: "🌙 Sehri (Imsak)" },
    iftar: { key: "Maghrib", label: "🌇 Iftar (Maghrib)" }
  };

  cmd("namaz", "Islamic Knowledge", "Namaz ke Auqat (City ya Prayer + City)", async (c) => {
    const raw = (c.text || "").trim();
    if (!raw) {
      return c.reply("❌ Shehar ya Namaz ka naam likhein!\n*Misal:*\n.namaz Matli\n.namaz fajar Karachi\n.namaz maghrib Lahore");
    }
    const words = raw.split(/\s+/);
    const first = words.at(0).toLowerCase();
    let selectedPrayer = null;
    let city = raw;

    if (prayerMap[first] && words.length >= 2) {
      selectedPrayer = prayerMap[first];
      city = words.slice(1).join(" ");
    }

    try {
      const q = encodeURIComponent(city);
      const res = await getJ({ hostname: host, path: "/v1/timingsByAddress?address=" + q + "&method=1&school=1" });
      if (!res || res.code !== 200 || !res.data) {
        return c.reply("❌ Shehar nahi mila! Sahi spelling likhein (Misal: .namaz fajar Karachi)");
      }
      const t = res.data.timings;
      const d = res.data.date;
      const tz = res.data.meta && res.data.meta.timezone ? res.data.meta.timezone : "";

      if (selectedPrayer) {
        const pTime = to12Hr(t[selectedPrayer.key]);
        return await c.reply(
          "🕌 *" + selectedPrayer.label + " ka Waqt — " + city.toUpperCase() + "*\n" +
          "⏰ *Time:* " + pTime + "\n" +
          "📅 *Date:* " + d.readable + "\n" +
          "🌍 *Timezone:* " + tz
        );
      }

      const msg =
        "🕌 *Namaz ke Auqat — " + city.toUpperCase() + "*\n" +
        "📅 *Tareekh:* " + d.readable + " (" + d.hijri.day + " " + d.hijri.month.en + " " + d.hijri.year + " AH)\n" +
        "🌍 *Timezone:* " + tz + "\n\n" +
        "🌙 *Sehri (Imsak):* " + to12Hr(t.Imsak) + "\n" +
        "🌅 *Fajr:* " + to12Hr(t.Fajr) + "\n" +
        "☀️ *Tulu-e-Aftab:* " + to12Hr(t.Sunrise) + "\n" +
        "🕛 *Zuhr:* " + to12Hr(t.Dhuhr) + "\n" +
        "🌤️ *Asr:* " + to12Hr(t.Asr) + "\n" +
        "🌇 *Maghrib (Iftar):* " + to12Hr(t.Maghrib) + "\n" +
        "🌃 *Isha:* " + to12Hr(t.Isha);
      await c.reply(msg);
    } catch (err) {
      c.reply("⚠️ Error: " + err.message);
    }
  });
};