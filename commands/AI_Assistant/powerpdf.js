const PDFDocument = require("pdfkit");
const fs = require("fs");
const R = "/system/fonts/DroidSans.ttf", B = "/system/fonts/DroidSans-Bold.ttf";
const SUB = { "₀":"0","₁":"1","₂":"2","₃":"3","₄":"4","⁺":"+","⁻":"-" };
const fix = (s) => String(s)
  .replace(/[→⇒➜➔]/g, "->").replace(/↔/g, "<->").replace(/≈/g, "~")
  .replace(/[₀-₄⁺⁻]/g, (m) => SUB[m] || "")
  .replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\uFE0F\u200D]/gu, "")
  .replace(/\*\*/g, "*");
const make = (title, text) => new Promise((resolve, reject) => {
  const doc = new PDFDocument({ margin: 50, size: "A4" });
  const ch = [];
  doc.on("data", (d) => ch.push(d));
  doc.on("end", () => resolve(Buffer.concat(ch)));
  doc.on("error", reject);
  const reg = fs.existsSync(R) ? R : "Helvetica";
  const bold = fs.existsSync(B) ? B : "Helvetica-Bold";
  doc.font(bold).fontSize(18).text(fix(title).slice(0, 120), { align: "left" });
  doc.moveDown(0.8);
  for (const raw of fix(text).split("\n")) {
    const line = raw.replace(/\s+$/, "");
    if (!line.trim()) { doc.moveDown(0.4); continue; }
    const t = line.trim();
    const head = /^\*[^*]+\*:?$/.test(t) || /^\d+\.\s+\*?[^a-z]*\*?$/.test(t);
    const bullet = /^[-•·]\s+/.test(t);
    const ind = bullet ? 18 : 0;
    const body = t.replace(/\*/g, "").replace(/^[-•·]\s+/, "");
    if (head) { doc.moveDown(0.3); doc.font(bold).fontSize(13).text(body, { align: "left" }); }
    else doc.font(reg).fontSize(11).text((bullet ? "- " : "") + body, doc.x + ind, undefined, { align: "left", lineGap: 3 });
    doc.x = 50;
  }
  doc.end();
});
const send = async (c, title, text) => {
  try {
    const buf = await make("Powerful AI Notes: " + title, text);
    await c.sock.sendMessage(c.from, { document: buf, mimetype: "application/pdf", fileName: "PowerfulAI-Notes.pdf" }, { quoted: c.msg });
  } catch (e) { console.log("[pdf-err]", e.message); }
};
module.exports = { make, send };
