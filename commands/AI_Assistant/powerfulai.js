const fs = require("fs");
const path = require("path");
const { analyzeStudentQuestion } = require("../../student_verifier");
const { analyzePakistaniJobs } = require("../../jobs_verifier");

module.exports = {
  name: "powerfulai",
  alias: ["pai", "papers"],
  category: "AI_Assistant",
  desc: "99% Verified Jobs, Student AI & Pakistani Past Papers",
  async execute(sock, m, args, reply) {
    const mode = args[0]?.toLowerCase().trim();

    // 1. JOBS DEEP VERIFICATION MODE (.powerfulai jobs <query>)
    if (mode === "jobs" || mode === "job") {
      const jobQuery = args.slice(1).join(" ").trim();
      if (!jobQuery) {
        return reply(
          "💼 *POWERFUL AI — PAKISTAN JOBS VERIFIER*\n\n" +
          "Kisi bhi department ki latest jobs aur exact last date check karein (18+ websites scan):\n\n" +
          "👉 *Examples:*\n" +
          "• `.powerfulai jobs Sindh Police Constable`\n" +
          "• `.powerfulai jobs FPSC latest`\n" +
          "• `.powerfulai jobs PST GST Sindh`\n" +
          "• `.powerfulai jobs Pak Army"`
        );
      }

      await reply(`🔍 *${jobQuery.toUpperCase()} Jobs Check Ho Rahi Hain...*\n18 se 20 Pakistani job portals ko analyze karke fake/expired ads filter kiye ja rahe hain (1-2 minute intezar karein)...`);

      try {
        const jobReport = await analyzePakistaniJobs(jobQuery);
        return reply(jobReport);
      } catch (err) {
        return reply(`❌ Jobs analysis error: ${err.message}`);
      }
    }

    // 2. STUDENT DEEP ANALYSIS MODE (.powerfulai student <question>)
    if (mode === "student") {
      const question = args.slice(1).join(" ").trim();
      if (!question) {
        return reply(
          "🎓 *POWERFUL AI — STUDENT VERIFIER*\n\n" +
          "Koi bhi sawal poochein, AI 18+ websites ko cross-check karke 99% sahi jawab dega:\n\n" +
          "👉 *Example:* `.powerfulai student What is the atomic mass of Uranium?`"
        );
      }

      await reply("⏳ *Deep Analysis Shuru...*\n18+ educational websites ko scan aur cross-check kiya ja raha hai...");

      try {
        const verifiedAnswer = await analyzeStudentQuestion(question);
        return reply(verifiedAnswer);
      } catch (err) {
        return reply(`❌ Student analysis error: ${err.message}`);
      }
    }

    // 3. PAST PAPERS MODE (.powerfulai mdcat, css, gst, pts...)
    const sitesFile = path.join(process.cwd(), "papers_sites.json");
    const dbFile = path.join(process.cwd(), "papers_db.json");

    if (!fs.existsSync(sitesFile)) {
      return reply("❌ *papers_sites.json* file nahi mili.");
    }

    const st = JSON.parse(fs.readFileSync(sitesFile, "utf8"));
    const db = fs.existsSync(dbFile) ? JSON.parse(fs.readFileSync(dbFile, "utf8")) : {};
    const available = Object.keys(st.sites || {}).filter(k => k !== "student" && k !== "jobs");

    if (!mode || !available.includes(mode)) {
      let listMsg = `🤖 *POWERFUL AI — ALL-IN-ONE SYSTEM*\n\n`;
      listMsg += `💼 *Verified Jobs Search:*\n👉 *.powerfulai jobs <department>*\n\n`;
      listMsg += `🎓 *Student 99% Verified AI:*\n👉 *.powerfulai student <sawal>*\n\n`;
      listMsg += `📑 *Past Papers Commands:*\n`;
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
