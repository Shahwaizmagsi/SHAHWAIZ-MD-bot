const fs = require('fs'), path = require('path'), { execFile } = require('child_process');
const KTMP = path.join(process.cwd(), 'tmp_dl');
const KUA = 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/124.0 Mobile Safari/537.36';
const ksh = (bin, args) => new Promise((res, rej) => execFile(bin, args, { timeout: 60000 }, (e) => e ? rej(e) : res()));
function arabicOnly(t) { return String(t).replace(/[^\u0600-\u06FF\s]+/g, ' ').replace(/\s+/g, ' ').trim(); }
const KSPEED = '0.4';
const KRATE = '21000';
async function ttsBuf(text) {
  const chunks = []; let cur = '';
  for (const w of text.split(' ')) {
    if (cur && (cur + ' ' + w).length > 40) { chunks.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w;
  }
  if (cur) chunks.push(cur);
  const bufs = [];
  for (const ch of chunks) {
    const r = await fetch('https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=ar&ttsspeed=' + KSPEED + '&q=' + encodeURIComponent(ch), { headers: { 'User-Agent': KUA }, signal: AbortSignal.timeout(20000) });
    if (!r.ok) throw new Error('tts ' + r.status);
    bufs.push(Buffer.from(await r.arrayBuffer()));
  }
  return Buffer.concat(bufs);
}
async function kalmaSend(c, n, text) {
  await c.reply(text);
  try {
    fs.mkdirSync(KTMP, { recursive: true });
    const own = ['mp3', 'ogg', 'm4a', 'opus'].map(e => path.join(process.cwd(), 'kalma_audio', 'kalma' + n + '.' + e)).find(p => fs.existsSync(p));
    const id = 'k' + n + '_' + Date.now();
    const src = path.join(KTMP, id + '.mp3'), dst = path.join(KTMP, id + '.ogg');
    if (own) fs.copyFileSync(own, src);
    else {
      const raw = src + '.raw.mp3';
      fs.writeFileSync(raw, await ttsBuf(arabicOnly(text)));
      try { await ksh('ffmpeg', ['-y', '-i', raw, '-af', 'asetrate=' + KRATE + ',aresample=44100', '-c:a', 'libmp3lame', '-b:a', '64k', src]); }
      catch (e) { fs.copyFileSync(raw, src); }
      try { fs.unlinkSync(raw); } catch (e) {}
    }
    const buf = fs.readFileSync(src), ptt = false;
    const mime = own && /\.(ogg|opus)$/i.test(own) ? 'audio/ogg; codecs=opus' : (own && /\.m4a$/i.test(own) ? 'audio/mp4' : 'audio/mpeg');
    await c.sock.sendMessage(c.from, { audio: buf, mimetype: mime, ptt }, { quoted: c.msg });
    for (const f of [src, dst]) { try { fs.unlinkSync(f); } catch (e) {} }
  } catch (e) { console.log('kalma audio fail:', e.message); }
}

module.exports = ({ cmd }) => {
  cmd("kalma2", "Islamic Knowledge", "Kalma Shahadat (Kalma 2)", async (c) => {
    await kalmaSend(c, 2, "☝️ *Kalma Shahadat*\n\nأَشْهَدُ أَنْ لَا إِلٰهَ إِلَّا اللّٰهُ وَحْدَهُ لَا شَرِيكَ لَهُ وَأَشْهَدُ أَنَّ مُحَمَّدًا عَبْدُهُ وَرَسُولُهُ");
  });
  cmd("kalma3", "Islamic Knowledge", "Kalma Tamjeed (Kalma 3)", async (c) => {
    await kalmaSend(c, 3, "☝️ *Kalma Tamjeed*\n\nسُبْحَانَ اللّٰهِ وَالْحَمْدُ لِلّٰهِ وَلَا إِلٰهَ إِلَّا اللّٰهُ وَاللّٰهُ أَكْبَرُ وَلَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللّٰهِ الْعَلِيِّ الْعَظِيمِ");
  });
  cmd("kalma4", "Islamic Knowledge", "Kalma Tauheed (Kalma 4)", async (c) => {
    await kalmaSend(c, 4, "☝️ *Kalma Tauheed*\n\nلَا إِلٰهَ إِلَّا اللّٰهُ وَحْدَهُ لَا شَرِيكَ لَهُ لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ يُحْيِي وَيُمِيتُ وَهُوَ حَيٌّ لَا يَمُوتُ أَبَدًا أَبَدًا ذُو الْجَلَالِ وَالْإِكْرَامِ بِيَدِهِ الْخَيْرُ وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ");
  });
  cmd("kalma5", "Islamic Knowledge", "Kalma Istighfar (Kalma 5)", async (c) => {
    await kalmaSend(c, 5, "☝️ *Kalma Istighfar*\n\nأَسْتَغْفِرُ اللّٰهَ رَبِّي مِنْ كُلِّ ذَنْبٍ أَذْنَبْتُهُ عَمَدًا أَوْ خَطَأً سِرًّا أَوْ عَلَانِيَةً وَأَتُوبُ إِلَيْهِ مِنَ الذَّنْبِ الَّذِي أَعْلَمُ وَمِنَ الذَّنْبِ الَّذِي لَا أَعْلَمُ إِنَّكَ أَنْتَ عَلَّامُ الْغُيُوبِ وَسَتَّارُ الْعُيُوبِ وَغَفَّارُ الذُّنُوبِ وَلَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللّٰهِ الْعَلِيِّ الْعَظِيمِ");
  });
  cmd("kalma6", "Islamic Knowledge", "Kalma Radd-e-Kufr (Kalma 6)", async (c) => {
    await kalmaSend(c, 6, "☝️ *Kalma Radd-e-Kufr*\n\nاللّٰهُمَّ إِنِّي أَعُوذُ بِكَ مِنْ أَنْ أُشْرِكَ بِكَ شَيْئًا وَأَنَا أَعْلَمُ بِهِ وَأَسْتَغْفِرُكَ لِمَا لَا أَعْلَمُ بِهِ تُبْتُ عَنْهُ وَتَبَرَّأْتُ مِنَ الْكُفْرِ وَالشِّرْكِ وَالْكِذْبِ وَالْغِيبَةِ وَالْبِدْعَةِ وَالنَّمِيمَةِ وَالْفَوَاحِشِ وَالْبُهْتَانِ وَالْمَعَاصِي كُلِّهَا وَأَسْلَمْتُ وَأَقُولُ لَا إِلٰهَ إِلَّا اللّٰهُ مُحَمَّدٌ رَسُولُ اللّٰهِ");
  });
  cmd("kalma1", "Islamic Knowledge", "Kalma Tayyab (Kalma 1)", async (c) => {
    await kalmaSend(c, 1, "☝️ *Kalma Tayyab*\n\nلَا إِلٰهَ إِلَّا اللّٰهُ مُحَمَّدٌ رَسُولُ اللّٰهِ صَلَّى اللّٰهُ عَلَيْهِ وَسَلَّمَ");
  });
};
