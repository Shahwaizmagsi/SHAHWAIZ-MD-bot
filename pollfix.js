const orig = global.fetch;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const BASE = 'https://text.pollinations.ai/';
let lastCall = 0;

global.fetch = async (url, opt) => {
  const u = String(url);
  if (!u.startsWith(BASE)) return orig(url, opt);
  const wait = 20000 - (Date.now() - lastCall);
  if (wait > 0) await sleep(wait);
  const prompt = decodeURIComponent(u.slice(BASE.length).split('?')[0]);
  const seed = Number((u.match(/seed=(\d+)/) || [])[1]) || 1;
  let last = 'no try';
  for (let t = 0; t < 4; t++) {
    lastCall = Date.now();
    try {
      if (t % 2 === 0) {
        const r = await orig(BASE + 'openai', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ model: 'openai', seed, messages: [{ role: 'user', content: prompt }] }),
          signal: AbortSignal.timeout(90000)
        });
        if (r.ok) {
          const j = await r.json();
          const txt = (j && j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '';
          if (txt) return { ok: true, status: 200, text: async () => txt };
          last = 'empty reply';
        } else last = 'HTTP ' + r.status;
      } else {
        const r = await orig(url, opt);
        if (r.ok) return r;
        last = 'HTTP ' + r.status;
      }
    } catch (e) { last = e.message; }
    await sleep(15000 * (t + 1));
  }
  return { ok: false, status: 0, text: async () => '', statusText: last };
};
