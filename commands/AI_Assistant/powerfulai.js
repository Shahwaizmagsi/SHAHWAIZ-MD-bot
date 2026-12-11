const fs = require("fs");
const path = require("path");
const { analyzeStudentQuestion } = require("../../student_verifier");

module.exports = {
  name: "powerfulai",
  alias: ["pai", "papers"],
  category: "AI_Assistant",
  desc: "Pakistani Jobs Papers & 99% Verified Student AI",
  async execute(sock, m, args, reply) {
    const mode = args[0]?.toLowerCase().trim();

    // 1. STUDENT DEEP ANALYSIS MODE (.powerfulai student <question>)
    if (mode === "student") {
      const question = args.slice(1).join(" ").trim();
      if (!question) {
        return reply(
          "🎓 *POWERFUL AI — STUDENT VERIFIER*\n\n" +
          "Koi bhi mushkil sawal poochein, AI 15-20 websites ko analyze karke 99% sahi jawab dega:\n\n" +
          "👉 *Example:* `.powerfulai student What is the exact speed of light in vacuum and why?`"
        );
      }

      await reply("⏳ *Deep Analysis Shuru...*\n15 se 20 educational websites ko scan aur cross-check kiya ja raha hai (1-2 minute intezar karein)...");

      try {
        const verifiedAnswer = await analyzeStudentQuestion(question);
        return reply(verifiedAnswer);
      } catch (err) {
        return reply(`❌ Analysis mein error aaya: ${err.message}`);
      }
    }

    // 2. PAKISTANI JOBS PAST PAPERS MODE (.powerfulai mdcat, css, gst, pts...)
    const sitesFile = path.join(process.cwd(), "papers_sites.json");
    const dbFile = path.join(process.cwd(), "papers_db.json");

    if (!fs.existsSync(sitesFile)) {
      return reply("❌ *papers_sites.json* file nahi mili.");
    }

    const st = JSON.parse(fs.readFileSync(sitesFile, "utf8"));
    const db = fs.existsSync(dbFile) ? JSON.parse(fs.readFileSync(dbFile, "utf8")) : {};
    const available = Object.keys(st.sites || {}).filter(k => k !== "student");

    if (!mode || !available.includes(mode)) {
      let listMsg = `📚 *POWERFUL AI — ALL-IN-ONE SYSTEM*\n\n`;
      listMsg += `🎓 *Student Deep Fact-Checker:*\n👉 *.powerfulai student <apka sawal>*\n\n`;
      listMsg += `📑 *Jobs Past Papers Commands:*\n`;
      listMsg += `👉 *.powerfulai mdcat*\n`;
      listMsg += `👉 *.powerfulai css*\n`;
      listMsg += `👉 *.powerfulai gst*\n`;
      listMsg += `👉 *.powerfulai pts*\n\n`;
      listMsg += `*Available Tests (${available.length}):*\n`;
      listMsg += available.map(c => `• ${c.toUpperCase()}`).join("\n");
      return reply(listMsg);
    }

    let out = `📑 *${mode.toUpperCase()} PAST PAPERS & LINKS*\n\n`;
    if (db[mode] && db[mode].length > 0) {
      db[mode].slice(0, 12).forEach((item, idx) => {
        out += `*${idx + 1}.* ${item.title}\n🔗 ${item.url}\n\n`;
      });
    } else {
      st.sites[mode].forEach((url, idx) => {
        out += `*${idx + 1}.* Official Link:\n🔗 ${url}\n\n`;
      });
    }

    return reply(out);
  }
};
