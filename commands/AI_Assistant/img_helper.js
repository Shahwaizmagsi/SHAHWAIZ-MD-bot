const { execFile } = require("child_process");
const fs = require("fs");
const path = require("path");
const os = require("os");

const curlGet = (url) =>
  new Promise((resolve, reject) => {
    const out = path.join(os.tmpdir(), "dl_" + Date.now() + "_" + Math.random().toString(36).slice(2));
    execFile(
      "curl",
      ["-sL", "-m", "25", "-A", "FluxBot/1.0 (https://github.com)", url, "-o", out],
      { timeout: 27000 },
      (err) => {
        if (err || !fs.existsSync(out)) return reject(new Error("Request failed"));
        const buf = fs.readFileSync(out);
        try { fs.unlinkSync(out); } catch (e) {}
        resolve(buf);
      }
    );
  });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const isImage = (buf, min = 2000) =>
  buf && buf.length > min && !buf.slice(0, 15).toString("utf8").includes("<");

const getJSON = async (url) => JSON.parse((await curlGet(url)).toString("utf8"));

const sortedPages = (j) =>
  Object.values((j.query && j.query.pages) || {}).sort((a, b) => a.index - b.index);

// ---- strict name matching ----
const STOP = new Set(["singer","actor","actress","player","photo","picture","pic","image","images","tasveer","face","portrait","cricketer","the","and","ai","of"]);
const norm = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
const keyWords = (q) => {
  const all = norm(q).split(" ").filter(Boolean);
  const k = all.filter((w) => w.length > 1 && !STOP.has(w));
  return k.length ? k : all;
};
const titleMatches = (title, q) => {
  const t = norm(title);
  return keyWords(q).every((w) => t.includes(w));
};

// 1. Wikipedia (sirf wo page jis ka title naam se match kare)
const wikiImage = async (q) => {
  try {
    const j = await getJSON(
      "https://en.wikipedia.org/w/api.php?action=query&generator=search" +
      `&gsrsearch=${encodeURIComponent(q)}&gsrlimit=10&prop=pageimages` +
      "&piprop=thumbnail&pithumbsize=800&format=json"
    );
    const p = sortedPages(j).find(
      (x) => x.thumbnail && x.thumbnail.source && titleMatches(x.title || "", q)
    );
    if (!p) return null;
    const buf = await curlGet(p.thumbnail.source);
    if (isImage(buf)) return buf;
  } catch (e) {}
  return null;
};

// 2. Wikimedia Commons (file ke naam mein bhi naam hona zaroori)
const commonsImage = async (q) => {
  try {
    const j = await getJSON(
      "https://commons.wikimedia.org/w/api.php?action=query&generator=search" +
      `&gsrnamespace=6&gsrlimit=15&gsrsearch=${encodeURIComponent(q)}` +
      "&prop=imageinfo&iiprop=url|mime&iiurlwidth=800&format=json"
    );
    for (const p of sortedPages(j)) {
      const i = p.imageinfo && p.imageinfo[0];
      if (i && /image\/(jpeg|png)/.test(i.mime) && titleMatches(p.title || "", q)) {
        const buf = await curlGet(i.thumburl || i.url);
        if (isImage(buf)) return buf;
      }
    }
  } catch (e) {}
  return null;
};

// 3. Pollinations AI (3 koshishein)
const aiImage = async (q, model = "flux") => {
  for (let i = 0; i < 3; i++) {
    try {
      const seed = Math.floor(Math.random() * 999999);
      const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(q)}?model=${model}&width=768&height=768&seed=${seed}&nologo=true`;
      const buf = await curlGet(url);
      if (isImage(buf, 3000)) return buf;
    } catch (e) {}
    await sleep(4000);
  }
  return null;
};

const getSmartImage = async (prompt, model = "flux") => {
  const cleanQ = prompt
    .replace(/^(ultra realistic portrait photography, 8k, detailed,|high quality digital art, sharp focus,|anime style illustration, vibrant colors,|minimalist modern vector logo design, clean background,|cinematic movie frame, 4k,)\s*/i, "")
    .trim();

  const isArt = /anime|logo|emoji|cinematic/i.test(prompt);

  if (!isArt) {
    const wiki = await wikiImage(cleanQ);
    if (wiki) return wiki;
    const commons = await commonsImage(cleanQ);
    if (commons) return commons;
  }

  const ai = await aiImage(prompt, model);
  if (ai) return ai;

  throw new Error("Tasveer nahi mili, dobara try karein.");
};

const init = () => {};
init.getSmartImage = getSmartImage;
init.curlGet = curlGet;
module.exports = init;
