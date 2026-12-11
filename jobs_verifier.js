const axios = require("axios");
const cheerio = require("cheerio");
const { GoogleGenerativeAI } = require("@google/generative-ai");

const API_KEY = process.env.GEMINI_API_KEY || "APNI_GEMINI_API_KEY_YAHAN_DALEIN";
const genAI = new GoogleGenerativeAI(API_KEY);

async function gatherJobSources(jobQuery) {
  const results = [];
  const currentYear = new Date().getFullYear();
  try {
    const q = `${jobQuery} jobs in Pakistan ${currentYear} last date apply online`;
    const searchUrl = `https://duckduckgo.com{encodeURIComponent(q)}`;
    const { data } = await axios.get(searchUrl, {
      headers: { "User-Agent": "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36" },
      timeout: 15000
    });

    const $ = cheerio.load(data);
    const links = [];

    $(".result").each((_, el) => {
      const title = $(el).find(".result__title").text().trim();
      const snippet = $(el).find(".result__snippet").text().trim();
      let href = $(el).find(".result__url").attr("href") || "";
      if (href.startsWith("//")) href = "https:" + href;
      if (title && snippet) {
        links.push({ title, snippet, url: href });
      }
    });

    const topLinks = links.slice(0, 18);
    const pagePromises = topLinks.map(async (item, idx) => {
      let pageExtract = item.snippet;
      try {
        if (item.url && item.url.startsWith("http")) {
          const pageRes = await axios.get(item.url, {
            headers: { "User-Agent": "Mozilla/5.0" },
            timeout: 8000
          });
          const $$ = cheerio.load(pageRes.data);
          $$("script, style, nav, footer, header").remove();
          const bodyText = $$("p, li, td").text().replace(/\s+/g, " ").trim().slice(0, 750);
          if (bodyText.length > 100) pageExtract = bodyText;
        }
      } catch (_) {}
      return `Job Source #${idx + 1} [${item.title}] (${item.url}): ${pageExtract}`;
    });

    const settled = await Promise.allSettled(pagePromises);
    for (const s of settled) {
      if (s.status === "fulfilled") results.push(s.value);
    }
  } catch (err) {
    console.error("Jobs Search Error:", err.message);
  }
  return results;
}

async function analyzePakistaniJobs(jobQuery) {
  const sources = await gatherJobSources(jobQuery);
  const total = sources.length;
  const today = new Date().toDateString();

  const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

  const prompt = `
You are an ultra-strict Pakistani Government & Private Jobs Verification AI.
Today's Date: ${today}
User Query: "${jobQuery}"

Data gathered from ${total} Pakistani job websites:
${sources.join("\n\n")}

YOUR TASK (MULTI-SITE JOB AUDIT):
1. Cross-check all ${total} sources to find the real, currently active jobs matching "${jobQuery}".
2. Reject fake ads, expired jobs (dates already passed before ${today}), or conflicting wrong details.
3. Extract details where the majority of trusted sources agree (99% consensus).
4. Reply clearly in Roman Urdu + English.

FORMAT YOUR RESPONSE EXACTLY LIKE THIS:
✅ *99% VERIFIED PAKISTAN JOBS REPORT:*
• *Department / Organization:*
• *Posts / Vacancies:*
• *Qualification Required:*
• *Age Limit & Domicile:*
• *Last Date to Apply:*
• *Official Apply / Challan Link:*

📊 *MULTI-WEBSITE AUDIT:*
• *Websites Checked:* ${total} job portals
• *Consensus Status:* (e.g., 15 out of 18 websites match this ad & deadline)
• *Filtered / Rejected:* (Mention if expired or fake ads were ignored)

📝 *APPLY KARNE KA STEP-BY-STEP TARIKA:*
(Short, clear steps to apply online or via testing agency)
`;

  const response = await model.generateContent(prompt);
  return response.response.text();
}

module.exports = { analyzePakistaniJobs };
