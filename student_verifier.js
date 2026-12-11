const axios = require("axios");
const cheerio = require("cheerio");
const fs = require("fs");
const { GoogleGenerativeAI } = require("@google/generative-ai");

// Apni Gemini API key yahan ya .env mein rakhein
const API_KEY = process.env.GEMINI_API_KEY || "APNI_GEMINI_API_KEY_YAHAN_DALEIN";
const genAI = new GoogleGenerativeAI(API_KEY);

// Web se 15-20 sources ka data ikatha karne ka function
async function gatherMultiSourceEvidence(question) {
  const results = [];
  try {
    const searchUrl = `https://duckduckgo.com{encodeURIComponent(question)}`;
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

    // Top 18 websites ko parallel fetch karke deep text nikalna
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
          const bodyText = $$("p").text().replace(/\s+/g, " ").trim().slice(0, 700);
          if (bodyText.length > 100) pageExtract = bodyText;
        }
      } catch (_) {
        // Agar koi site block kare to search snippet use karega
      }
      return `Source #${idx + 1} [${item.title}]: ${pageExtract}`;
    });

    const settled = await Promise.allSettled(pagePromises);
    for (const s of settled) {
      if (s.status === "fulfilled") results.push(s.value);
    }
  } catch (err) {
    console.error("Search Error:", err.message);
  }
  return results;
}

async function analyzeStudentQuestion(question) {
  const evidenceList = await gatherMultiSourceEvidence(question);
  const totalSources = evidenceList.length;

  const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

  const prompt = `
You are an ultra-strict Academic Fact-Checking & Student Knowledge AI.
A student asked: "${question}"

Below is data collected from ${totalSources} different websites:
${evidenceList.join("\n\n")}

YOUR TASK (DEEP CONSENSUS AUDIT):
1. Compare all ${totalSources} websites carefully.
2. Identify which websites have mistakes, typos, or outdated claims, and IGNORE them.
3. Find the exact answer that the overwhelming majority of reliable academic sources agree on (99% consensus).
4. Explain the answer clearly in simple Urdu/English mix so the student's knowledge increases deeply.

FORMAT YOUR RESPONSE EXACTLY LIKE THIS:
✅ *99% VERIFIED ACCURATE ANSWER:*
(Write the exact, crystal-clear final answer here)

📊 *MULTI-WEBSITE CONSENSUS REPORT:*
• *Websites Analyzed:* ${totalSources} sources
• *Agreement Rate:* (e.g., 16 out of 18 sources confirm this)
• *Rejected Errors:* (Briefly mention if any site gave a wrong/conflicting answer and why it was rejected)

📖 *DETAILED STUDENT EXPLANATION (Knowledge Boost):*
(Give step-by-step concept clarity, formulas/facts, and an example for exams)
`;

  const response = await model.generateContent(prompt);
  return response.response.text();
}

module.exports = { analyzeStudentQuestion };
