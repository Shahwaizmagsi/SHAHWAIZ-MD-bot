const axios = require("axios");

async function askGrokAI(prompt) {
  const key = process.env.GROK_API_KEY || "APNI_GROK_KEY_YAHAN_DALEIN";
  const isGroq = key.startsWith("gsk_");
  const url = isGroq
    ? "https://groq.com"
    : "https://x.ai";
  const model = isGroq ? "llama-3.3-70b-versatile" : "grok-3-mini";

  const res = await axios.post(
    url,
    {
      model,
      messages: [{ role: "user", content: prompt }],
      temperature: 0.2
    },
    {
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json"
      },
      timeout: 60000
    }
  );
  return res.data.choices[0].message.content;
}

module.exports = { askGrokAI };
