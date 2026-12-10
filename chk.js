const cmd=()=>{},fs=require("fs"),path=require("path"),curlGet=0,askMem=0,sendLong=0,sleep=0;
  const ppClean = (t) => t.split("\n").map((l) => l.trim())
    .filter((l) => l.length >= 25 && l.length <= 500 && !/\b(page \d|paper code|roll no|time allowed|www\.|http)/i.test(l))
    .join("\n");
  const ppSlug = (s) => String(s).replace(/[^A-Za-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "paper";
  const ppCrawl = async (key, budgetMs) => {
    const deadline = Date.now() + budgetMs;
    const S = ppSites();
    const tokens = key.split("-").filter((w) => w.length > 2 && !PP_STOP.includes(w));
    const jobs = (S.sites[key] || []).map((u) => ({ u, strict: false }));
    if (key !== "all") for (const u of S.sites.all || []) jobs.push({ u, strict: true });
    const idx = ppIndex();
    const store = pLoad(key);
    const queue = [];
    const st = { sites: jobs.length, found: 0, saved: 0, pdfs: 0, noText: 0, fail: 0 };
    await ppPool(jobs, 4, async (j) => {
      let html = "";
      try { html = (await ppGet(j.u)).toString("utf8"); } catch (e) { st.fail++; return; }
      const host = new URL(j.u).hostname;
      for (const l of ppLinks(html, j.u)) {
        if (ppWant(l, host, tokens, j.strict)) queue.push({ url: l.url, label: l.label, host, depth: 1 });
      }
    }, deadline);
    const seen = new Set();
    const work = queue.filter((q) => !seen.has(q.url) && seen.add(q.url) && !idx.items[q.url]).slice(0, 60);
    st.found = work.length;
    await ppPool(work, 5, async (it) => {
      if (idx.items[it.url]) return;
      const buf = await ppGet(it.url);
      const rec = { key, year: ppYear(it.url, it.label) || it.year || "", file: "", text: "", url: it.url, t: Date.now() };
      rec.title = (it.label || it.url).slice(0, 90);
      let raw = "";
      if (buf.slice(0, 4).toString() === "%PDF") {
        if (buf.length > 60 * 1024 * 1024) return;
        fs.mkdirSync(PP_FILES, { recursive: true });
        rec.file = key + "-" + (rec.year || "x") + "-" + ppSlug(rec.title) + "-" + ppHash(it.url) + ".pdf";
        fs.writeFileSync(path.join(PP_FILES, rec.file), buf);
        st.pdfs++;
        raw = await ppPdfText(buf);
      } else if (it.depth < 2) {
        const html = buf.toString("utf8");
        const subs = ppLinks(html, it.url).filter((l) => /\.pdf(\?|$)/i.test(l.url) && !idx.items[l.url]);
        for (const l of subs.slice(0, 6)) {
          if (seen.has(l.url) || work.length >= 90) continue;
          seen.add(l.url);
          work.push({ url: l.url, label: l.label || it.label, host: it.host, depth: 2, year: rec.year });
        }
        if (subs.length) return;
        raw = htmlText(html);
      } else return;
      if (raw.trim().length >= 100) {
        fs.mkdirSync(PP_TEXT, { recursive: true });
        rec.text = ppHash(it.url) + ".txt";
        fs.writeFileSync(path.join(PP_TEXT, rec.text), raw);
      } else st.noText++;
      const text = ppClean(raw);
      if (text.length >= 100) {
        let y = rec.year;
        if (!y) { let w = 1; while (store["web" + w]) w++; y = "web" + w; }
        (store[y] = store[y] || []).push(text.slice(0, 60000));
        st.saved++;
      }
      if (rec.file || rec.text) idx.items[it.url] = rec;
    }, deadline);
    idx.meta[key] = Date.now();
    fs.writeFileSync(PP_INDEX, JSON.stringify(idx));
    pSave(key, store);
    return st;
  };

