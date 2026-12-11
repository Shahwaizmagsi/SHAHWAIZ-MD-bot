const fs = require("fs");
const axios = require("axios");
const cheerio = require("cheerio");
const cron = require("node-cron");

async function updateAllJobsPapers() {
  if (!fs.existsSync("papers_sites.json")) return;
  const st = JSON.parse(fs.readFileSync("papers_sites.json", "utf8"));
  const db = fs.existsSync("papers_db.json") ? JSON.parse(fs.readFileSync("papers_db.json", "utf8")) : {};

  for (const [cat, urls] of Object.entries(st.sites || {})) {
    db[cat] = db[cat] || [];
    for (const url of urls) {
      try {
        const { data } = await axios.get(url, {
          headers: { "User-Agent": "Mozilla/5.0" },
          timeout: 15000
        });
        const $ = cheerio.load(data);
        $("a").each((_, el) => {
          const title = $(el).text().replace(/\s+/g, " ").trim();
          const href = $(el).attr("href");
          if (href && (href.includes(".pdf") || title.toLowerCase().includes("paper"))) {
            const fullUrl = href.startsWith("http") ? href : new URL(href, url).href;
            if (!db[cat].some(x => x.url === fullUrl) && title.length > 4) {
              db[cat].unshift({ title, url: fullUrl });
            }
          }
        });
      } catch (e) {
        console.log(`[Skip] ${cat}: ${e.message}`);
      }
    }
    db[cat] = db[cat].slice(0, 25); // Har job ke 25 latest papers save rakhega
  }

  fs.writeFileSync("papers_db.json", JSON.stringify(db, null, 2));
  console.log("[Done] All Pakistani jobs papers updated!");
}

updateAllJobsPapers();
cron.schedule("0 0 * * *", updateAllJobsPapers);

module.exports = { updateAllJobsPapers };
