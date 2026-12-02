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
const { curlGet } = require("./img_helper.js");

const fs = require("fs");
const path = require("path");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const limited = (t) => /free limit reached|rate limit|too many requests/i.test(t || "");

const groqKey = () => {
  try { return fs.readFileSync(path.join(process.cwd(), "groq.key"), "utf8").trim(); } catch (e) { return ""; }
};

const groqAsk = async (prompt, system) => {
  const key = groqKey();
  if (!key) return null;
  const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: "Bearer " + key },
    body: JSON.stringify({
      model: "llama-3.1-8b-instant",
      messages: [{ role: "system", content: system }, { role: "user", content: prompt }],
      temperature: 0.7,
      max_tokens: 700,
    }),
    signal: AbortSignal.timeout(20000),
  });
  if (!r.ok) throw new Error("groq " + r.status);
  const j = await r.json();
  return ((j.choices && j.choices[0] && j.choices[0].message.content) || "").trim();
};

let queue = Promise.resolve();
let lastCall = 0;
const GAP = 46000;

const rawAsk = async (prompt, system, model) => {
  const url = "https://text.pollinations.ai/" + encodeURIComponent(prompt) +
    "?model=" + model + "&system=" + encodeURIComponent(system);
  return (await curlGet(url)).toString("utf8").trim();
};

const slowAsk = (prompt, system, model) => {
  const job = queue.then(async () => {
    for (let i = 0; i < 4; i++) {
      const wait = lastCall + GAP - Date.now();
      if (wait > 0) await sleep(wait);
      lastCall = Date.now();
      let t = "";
      try { t = await rawAsk(prompt, system, model); } catch (e) {}
      if (t && !t.startsWith("<") && !t.startsWith('{"error') && !limited(t)) return t;
      if (limited(t)) {
        const m = t.match(/wait (\d+)/i);
        lastCall = Date.now() + (m ? Number(m[1]) * 1000 : 10000) + 1000 - GAP;
      } else {
        model = "openai";
      }
    }
    throw new Error("AI servers abhi busy hain, 1 minute baad try karein.");
  });
  queue = job.catch(() => {});
  return job;
};

const ask = async (prompt, system = "You are a helpful assistant.", model = "openai") => {
  prompt = prompt.slice(0, 6000);
  try { const g = await groqAsk(prompt, system); if (g) return g; } catch (e) {}
  return slowAsk(prompt, system, model);
};

const sendLong = async (c, text) => {
  for (let i = 0; i < text.length; i += 3500) await c.reply(text.slice(i, i + 3500));
};

const makePDF = (title, text) =>
  new Promise((resolve, reject) => {
    const PDFDocument = require("pdfkit");
    const doc = new PDFDocument({ margin: 50 });
    const chunks = [];
    doc.on("data", (d) => chunks.push(d));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
    const clean = (s) => s.replace(/[*#`]/g, "").replace(/[^\x00-\xFF]/g, "");
    doc.fontSize(20).text(clean(title), { align: "center" });
    doc.moveDown();
    doc.fontSize(12).text(clean(text));
    doc.end();
  });

module.exports = ({ cmd }) => {
  // 4. COMMUNICATION AI (6)
  const chatCmds = [
    ["chatgpt", "ChatGPT style chat", "openai"],
    ["gemini", "Gemini style chat", "gemini"],
    ["claude", "Claude style chat", "claude"],
    ["deepseek", "DeepSeek style chat", "deepseek"],
    ["llama", "Llama style chat", "llama"],
    ["blackbox", "Blackbox coding helper", "openai"],
  ];
  for (const [name, desc, model] of chatCmds) {
    cmd(name, "AI Assistant", `[Chat AI] ${desc}`, async (c) => {
      const q = (c.text || "").trim();
      if (!q) return c.reply(`💬 *Istemal:* .${name} Pakistan ki capital kya hai?`);
      await c.reply("⏳ *Soch raha hun...*");
      try {
        const sys = name === "blackbox"
          ? "You are an expert programmer. Give clean code with short explanation."
          : "You are a helpful assistant. Reply in the same language as the user.";
        return await sendLong(c, await ask(q, sys, model));
      } catch (e) { return c.reply("❌ " + e.message); }
    });
  }

  // 6, 7, 9, 10: text commands
  const textCmds = [
    ["studyai", "Study AI", "Kisi bhi topic ko aasan tareeqe se samjhata hai", ".studyai photosynthesis kya hai",
      "You are a friendly teacher. Explain the topic simply with examples and key points. Reply in the user's language."],
    ["mathai", "Math AI", "Math sawal step by step hal karta hai", ".mathai 2x + 5 = 15",
      "You are a math tutor. Solve step by step and give the final answer clearly."],
    ["summaryai", "Summary AI", "Lambe text ki summary", ".summaryai <lamba text>",
      "Summarize the text in short bullet points. Reply in the user's language."],
    ["testai", "Test AI", "Topic par MCQ test", ".testai Pakistan history",
      "Create a 10 question multiple choice test (A-D) on the topic. Put the answer key at the end."],
    ["quizai", "Quiz AI", "Chhota quick quiz", ".quizai general knowledge",
      "Create a quick 5 question quiz on the topic with answers at the end."],
    ["examai", "Exam AI", "Exam paper", ".examai class 10 physics",
      "Create an exam paper with 5 short questions and 3 long questions on the topic, with marks for each."],
    ["englishai", "English AI", "English sahi karta aur sikhata hai", ".englishai me go market yesterday",
      "You are an English teacher. Correct the grammar, show the corrected sentence, and explain the mistake briefly in simple Roman Urdu."],
    ["translateai", "Translator AI", "Translate karta hai", ".translateai urdu | How are you?",
      "Translate the text. If the user writes 'language | text', translate the text into that language, otherwise translate into English. Output only the translation."],
    ["urduai", "Urdu AI", "Urdu mein translate", ".urduai Hello, how are you?",
      "Translate the text into Urdu. Output only the translation."],
  ];
  for (const [name, title, desc, usage, system] of textCmds) {
    cmd(name, "AI Assistant", `[${title}] ${desc}`, async (c) => {
      const q = (c.text || "").trim();
      if (!q) return c.reply(`📚 *Istemal:* ${usage}`);
      await c.reply(`⏳ *${title} kaam kar raha hai...*`);
      try { return await sendLong(c, `*${title}*\n\n` + (await ask(q, system))); }
      catch (e) { return c.reply("❌ " + e.message); }
    });
  }

  // 5. PDF GENERATOR (3)
  const pdfCmds = [
    ["pdfai", "AI Document", ".pdfai climate change par report",
      "Write a well structured document on the topic with headings and paragraphs. Use plain English text."],
    ["notespdf", "Study Notes", ".notespdf chapter: cell biology",
      "Write concise study notes with headings and bullet points. Use plain English text."],
    ["resumepdf", "Resume", ".resumepdf Ali, 22, BSc IT, skills: HTML, JS",
      "Write a professional resume from the given details. Sections: Summary, Education, Skills, Experience. Plain English text."],
  ];
  for (const [name, title, usage, system] of pdfCmds) {
    cmd(name, "AI Assistant", `[PDF] ${title} PDF banayein`, async (c) => {
      const sock = c.sock || global.sock;
      const q = (c.text || "").trim();
      if (!q) return c.reply(`📄 *Istemal:* ${usage}`);
      await c.reply("⏳ *PDF ban rahi hai...*");
      try {
        const text = await ask(q, system);
        const buf = await makePDF(title, text);
        return await sock.sendMessage(c.from,
          { document: buf, mimetype: "application/pdf", fileName: name + ".pdf" },
          { quoted: c.msg });
      } catch (e) { return c.reply("❌ " + e.message); }
    });
  }

  // 8. WEBSITE GENERATOR (3)
  const webCmds = [
    ["webai", "Website", ".webai bakery shop website"],
    ["landingai", "Landing Page", ".landingai fitness app landing page"],
    ["portfolioai", "Portfolio", ".portfolioai Ali web developer portfolio"],
  ];
  for (const [name, title, usage] of webCmds) {
    cmd(name, "AI Assistant", `[Website] ${title} HTML banayein`, async (c) => {
      const sock = c.sock || global.sock;
      const q = (c.text || "").trim();
      if (!q) return c.reply(`🌐 *Istemal:* ${usage}`);
      await c.reply("⏳ *Website ban rahi hai...*");
      try {
        let html = await ask(q,
          "You are a web designer. Output ONE complete modern responsive HTML file with inline CSS and JS. Output only code, no explanation.");
        html = html.replace(/^```html?\s*/i, "").replace(/```\s*$/, "").trim();
        return await sock.sendMessage(c.from,
          { document: Buffer.from(html, "utf8"), mimetype: "text/html", fileName: name + ".html" },
          { quoted: c.msg });
      } catch (e) { return c.reply("❌ " + e.message); }
    });
  }
};
module.exports.ask = ask;
