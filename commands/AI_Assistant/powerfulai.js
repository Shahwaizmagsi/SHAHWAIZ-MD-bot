const fs = require("fs");
const path = require("path");

module.exports = {
  name: "powerfulai",
  alias: ["pai", "papers"],
  category: "AI_Assistant",
  desc: "All Pakistani Jobs Past Papers & Exam Prep",
  async execute(sock, m, args, reply) {
    const sitesFile = path.join(process.cwd(), "papers_sites.json");
    const dbFile = path.join(process.cwd(), "papers_db.json");

    if (!fs.existsSync(sitesFile)) {
      return reply("❌ *papers_sites.json* file nahi mili.");
    }

    const st = JSON.parse(fs.readFileSync(sitesFile, "utf8"));
    const db = fs.existsSync(dbFile) ? JSON.parse(fs.readFileSync(dbFile, "utf8")) : {};
    const available = Object.keys(st.sites || {});

    const query = args[0]?.toLowerCase().trim();

    if (!query || !available.includes(query)) {
      let listMsg = `📚 *POWERFUL AI — PAKISTAN JOBS PAST PAPERS*\n\n`;
      listMsg += `Estemal karne ka tarika:\n`;
      listMsg += `👉 *.powerfulai mdcat*\n`;
      listMsg += `👉 *.powerfulai css*\n`;
      listMsg += `👉 *.powerfulai gst*\n`;
      listMsg += `👉 *.powerfulai pts*\n\n`;
      listMsg += `*Available Tests (${available.length}):*\n`;
      listMsg += available.map(c => `• ${c.toUpperCase()}`).join("\n");
      return reply(listMsg);
    }

    let out = `📑 *${query.toUpperCase()} PAST PAPERS & LINKS*\n\n`;

    // Agar daily auto-updater ne papers scrape kiye hain to woh dikhayega
    if (db[query] && db[query].length > 0) {
      db[query].slice(0, 12).forEach((item, idx) => {
        out += `*${idx + 1}.* ${item.title}\n🔗 ${item.url}\n\n`;
      });
    } else {
      // Direct source pages ke links dikhayega
      st.sites[query].forEach((url, idx) => {
        out += `*${idx + 1}.* Official / Portal Link:\n🔗 ${url}\n\n`;
      });
    }

    out += `_Powered by SHAHWAIZ-MD Daily Auto-Update_`;
    return reply(out);
  }
};
