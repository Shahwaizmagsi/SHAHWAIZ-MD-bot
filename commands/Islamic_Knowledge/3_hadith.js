module.exports = ({ cmd }) => {
  const https = require("https");
  const host = ["cdn", "jsdelivr", "net"].join(".");
  const getJ = (urlPath) => new Promise((res, rej) => {
    https.get({ hostname: host, path: urlPath, family: 4, headers: { "User-Agent": "Mozilla/5.0" } }, (r) => {
      let d = "";
      r.on("data", chunk => d += chunk);
      r.on("end", () => { try { res(JSON.parse(d)); } catch (e) { rej(e); } });
    }).on("error", rej);
  });

  const books = {
    bukhari: { ur: "urd-bukhari", ar: "ara-bukhari", name: "Sahih al-Bukhari", max: 7563 },
    muslim: { ur: "urd-muslim", ar: "ara-muslim", name: "Sahih Muslim", max: 3033 },
    tirmidhi: { ur: "urd-tirmidhi", ar: "ara-tirmidhi", name: "Jami at-Tirmidhi", max: 3956 },
    abudawud: { ur: "urd-abudawud", ar: "ara-abudawud", name: "Sunan Abi Dawud", max: 5274 },
    nasai: { ur: "urd-nasai", ar: "ara-nasai", name: "Sunan an-Nasai", max: 5758 },
    ibnmajah: { ur: "urd-ibnmajah", ar: "ara-ibnmajah", name: "Sunan Ibn Majah", max: 4341 }
  };

  Object.keys(books).forEach((key) => {
    const b = books[key];
    cmd(key, "Islamic Knowledge", b.name + " (Urdu + Arabic)", async (c) => {
      const num = parseInt(c.text);
      if (!num || isNaN(num) || num < 1 || num > b.max) {
        return c.reply("❌ 1 se " + b.max + " ke darmiyan Hadees number likhein.\n*Misal:* ." + key + " 1");
      }

      try {
        const [urData, arData] = await Promise.all([
          getJ(`/gh/fawazahmed0/hadith-api@1/editions/${b.ur}/${num}.json`),
          getJ(`/gh/fawazahmed0/hadith-api@1/editions/${b.ar}/${num}.json`)
        ]);

        const urText = Array.isArray(urData.hadiths) ? urData.hadiths[0]?.text : urData.hadiths?.text;
        const arText = Array.isArray(arData.hadiths) ? arData.hadiths[0]?.text : arData.hadiths?.text;

        if (!urText && !arText) {
          return c.reply("❌ Hadees #" + num + " ka data nahi mila.");
        }

        const formattedMsg = `📖 *${b.name}*\n🔢 *Hadees #${num}*\n────────────────────\n\n${arText || ""}\n\n*ترجمہ:*\n${urText || ""}`;
        if (formattedMsg.length <= 4000) {
          await c.reply(formattedMsg);
        } else {
          for (let pos = 0; pos < formattedMsg.length; pos += 3800) {
            await c.reply(formattedMsg.slice(pos, pos + 3800));
          }
        }
      } catch (err) {
        c.reply("⚠️ Error: " + err.message);
      }
    });
  });
};
