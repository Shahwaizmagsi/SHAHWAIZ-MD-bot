const fs = require("fs");
const path = require("path");

const SYS_PROMPT =
  "You are an expert Coding AI assistant for SHAHWAIZ-MD BOT. You know JavaScript, Python, HTML, CSS, Kotlin, C++, Java, Bash, and all programming languages. Provide clean, working, well-commented code and brief clear explanations formatted nicely for WhatsApp.";

function getStamp() {
  const now = new Date();
  const dateStr = now.toLocaleDateString("en-PK", {
    timeZone: "Asia/Karachi",
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
  const timeStr = now.toLocaleTimeString("en-PK", {
    timeZone: "Asia/Karachi",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true
  });
  return { dateStr, timeStr };
}

function buildCodeCard(bodyText) {
  const { dateStr, timeStr } = getStamp();
  return `┏━━━━━━━━━━━━━━━━━━┓
  👑 *𝐒𝐇𝐀𝐇𝐖𝐀𝐈𝐙-𝐌𝐃 𝐁𝐎𝐓* 👑
┗━━━━━━━━━━━━━━━━━━┛

╭─「 💻 *𝐕𝐈𝐏 𝐂𝐎𝐃𝐈𝐍𝐆 𝐀𝐈* 」─╮
│ 📅 *𝐃𝐚𝐭𝐞:* ${dateStr}
│ 🕒 *𝐓𝐢𝐦𝐞:* ${timeStr}
╰──────────────────╯

${bodyText}

╭─「 👑 *𝐎𝐖𝐍𝐄𝐑 𝐈𝐍𝐅𝐎* 」─╮
│ 👤 👑 *𝐒𝐇𝐀𝐇𝐖𝐀𝐈𝐙 𝐁𝐇𝐀𝐈* 👑
│ 📞 +923153064231
│ 📞 +923711951785
╰──────────────────╯`;
}

async function askCodingAI(prompt) {
  let groqKey = "";
  try {
    groqKey = fs.readFileSync(path.join(process.cwd(), "groq.key"), "utf8").trim();
  } catch {}

  if (groqKey) {
    try {
      const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + groqKey
        },
        body: JSON.stringify({
          model: "llama-3.3-70b-versatile",
          messages: [
            { role: "system", content: SYS_PROMPT },
            { role: "user", content: prompt }
          ],
          temperature: 0.3
        })
      });
      if (r.ok) {
        const j = await r.json();
        const ans = j.choices?.[0]?.message?.content?.trim();
        if (ans) return ans;
      }
    } catch {}
  }

  const r2 = await fetch("https://text.pollinations.ai/openai", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "openai",
      messages: [
        { role: "system", content: SYS_PROMPT },
        { role: "user", content: prompt }
      ]
    })
  });
  if (!r2.ok) throw new Error("AI server busy (" + r2.status + ")");
  const j2 = await r2.json();
  const ans2 = j2.choices?.[0]?.message?.content?.trim();
  if (!ans2) throw new Error("Koi jawab nahi mila");
  return ans2;
}

module.exports = ({ cmd }) => {
  const handler = async (c) => {
    const prompt = (c.text || "").trim();
    if (!prompt) {
      return c.reply(
        buildCodeCard(
          "❌ *Please koi sawal ya code likhein!*\n\n*Examples:*\n• *.code* Python calculator\n• *.codingai* HTML login page\n• *.codeai* Kotlin button click"
        )
      );
    }

    try {
      await c.reply("⏳ *VIP Coding AI* aapka code likh raha hai...");
      const reply = await askCodingAI(prompt);
      await c.reply(buildCodeCard(reply));
    } catch (e) {
      await c.reply(buildCodeCard("⚠️ *Error:* " + e.message));
    }
  };

  cmd("code", "AI_Assistant", "All programming languages coding AI", handler);
  cmd("codingai", "AI_Assistant", "Coding AI alias", handler);
  cmd("codeai", "AI_Assistant", "Coding AI alias", handler);
};
