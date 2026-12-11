const fs = require("fs"), path = require("path");
const QDIR = path.join(process.cwd(), "quizbank");
const SUBJ = { biology: "biology", bio: "biology", chemistry: "chemistry", chem: "chemistry", physics: "physics", computer: "computer", english: "englishtest", gk: "gk", islamiat: "islamiyat", islamiyat: "islamiyat" };
const SKIP = new Set("mcqs mcq quiz mdcat police css gst pst ppsc fpsc student chapter notes full detail test".split(" "));
const realMcq = (raw) => {
  try {
    const words = String(raw).toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter(Boolean);
    const nm = words.find((w) => /^\d+$/.test(w));
    const want = Math.min(Math.max(nm ? +nm : 20, 5), 50);
    const files = new Set();
    words.forEach((w) => { if (SUBJ[w]) files.add(SUBJ[w]); });
    const topic = words.filter((w) => w.length > 3 && !SKIP.has(w) && !SUBJ[w] && !/^\d+$/.test(w));
    if (!topic.length) return null;
    const list = files.size ? [...files] : fs.readdirSync(QDIR).map((f) => f.replace(/\.txt$/, ""));
    const found = [];
    for (const f of list) {
      const p = path.join(QDIR, f + ".txt");
      if (!fs.existsSync(p)) continue;
      for (const ln of fs.readFileSync(p, "utf8").split("\n")) {
        const a = ln.split("|").map((x) => x.trim());
        if (a.length < 3) continue;
        const low = a[0].toLowerCase();
        if (topic.some((t) => low.includes(t.slice(0, Math.max(4, t.length - 2))))) found.push(a);
      }
    }
    if (!found.length) return null;
    found.sort(() => Math.random() - 0.5);
    const pick = found.slice(0, want), L = "ABCD", key = [];
    const out = pick.map((a, i) => {
      const opts = a.slice(1, 5), right = opts[0];
      opts.sort(() => Math.random() - 0.5);
      key.push((i + 1) + "-" + L[opts.indexOf(right)]);
      return "*Q" + (i + 1) + ".* " + a[0] + "\n" + opts.map((o, j) => L[j] + ") " + o).join("\n");
    });
    return { count: pick.length, want, full: pick.length >= want,
      text: "*Asli MCQs (quizbank se: " + pick.length + ")*\n\n" + out.join("\n\n") + "\n\n*Answer key:* " + key.join(", ") };
  } catch (e) { return null; }
};
module.exports = { realMcq };
