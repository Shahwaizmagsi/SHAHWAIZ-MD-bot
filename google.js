const axios = require('axios');
let CFG = {}; try { CFG = require('./google.json'); } catch {}
const SK = CFG.serper || '';
const H = { 'User-Agent': 'SHAHWAIZ-MD-bot/1.0 (whatsapp bot)' };
const get = (u, p) => axios.get(u, { params: p, headers: H, timeout: 20000 }).then(r => r.data);
const buf = async u => (await axios.get(u, { responseType: 'arraybuffer', headers: H, timeout: 25000 })).data;
const sp = (ep, body) => axios.post('https://google.serper.dev/' + ep, body, { headers: { 'X-API-KEY': SK, 'Content-Type': 'application/json' }, timeout: 20000 }).then(r => r.data);
const clean = s => (s || '').replace(/<[^>]+>/g, '').replace(/&quot;/g, '"').replace(/&#39;|&#039;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const err = e => e.response?.status === 404 ? 'Kuch nahi mila.' : (e.response?.data?.message || e.message);

const MENU = `*🌍 GOOGLE MENU*

.google web <sawal>      - Search
.google img <naam>       - Photos
.google news <topic>     - Taaza khabrein
.google video <naam>     - Videos
.google place <naam>     - Jagah + map pin
.google map <jagah>      - Location pin
.google info <naam>      - Poori detail
.google country <mulk>   - Mulk ki detail
.google weather <shehr>  - Mausam

Example: .google country Pakistan`;

const cats = {
  async web(q, send) {
    if (SK) {
      const d = await sp('search', { q, num: 6 });
      let out = '';
      if (d.answerBox) out += `*${d.answerBox.title || 'Jawab'}*\n${d.answerBox.answer || d.answerBox.snippet || ''}\n\n`;
      if (d.knowledgeGraph) out += `*${d.knowledgeGraph.title}* (${d.knowledgeGraph.type || ''})\n${d.knowledgeGraph.description || ''}\n\n`;
      out += (d.organic || []).map((x, i) => `*${i + 1}. ${x.title}*\n${x.snippet || ''}\n${x.link}`).join('\n\n');
      return send(out.trim() || 'Kuch nahi mila.');
    }
    const d = await get('https://en.wikipedia.org/w/api.php', { action: 'query', list: 'search', srsearch: q, srlimit: 5, format: 'json' });
    const it = d.query?.search || [];
    if (!it.length) return send('Kuch nahi mila.');
    send(it.map((x, i) => `*${i + 1}. ${x.title}*\n${clean(x.snippet)}\nhttps://en.wikipedia.org/wiki/${encodeURIComponent(x.title.replace(/ /g, '_'))}`).join('\n\n'));
  },
  async img(q, send, sock, jid, msg) {
    let L = [];
    if (SK) L = ((await sp('images', { q, num: 8 })).images || []).map(x => ({ u: x.imageUrl, t: x.title }));
    else {
      const d = await get('https://commons.wikimedia.org/w/api.php', { action: 'query', generator: 'search', gsrnamespace: 6, gsrsearch: q, gsrlimit: 8, prop: 'imageinfo', iiprop: 'url|mime', iiurlwidth: 900, format: 'json' });
      L = Object.values(d.query?.pages || {}).map(p => p.imageinfo?.[0]).filter(i => i && /image\/(jpeg|png)/.test(i.mime)).map(i => ({ u: i.thumburl || i.url, t: '' }));
    }
    if (!L.length) return send('Koi photo nahi mili.');
    let n = 0;
    for (const x of L) {
      if (n >= 6) break;
      try { await sock.sendMessage(jid, { image: await buf(x.u), caption: x.t || q }, { quoted: msg }); n++; } catch {}
    }
    if (!n) send('Photos download nahi ho saki, dobara try karein.');
  },
  async news(q, send) {
    const x = await get('https://news.google.com/rss/search', { q, hl: 'en-US', gl: 'US', ceid: 'US:en' });
    const it = [...String(x).matchAll(/<item>[\s\S]*?<title>([\s\S]*?)<\/title>[\s\S]*?<link>([\s\S]*?)<\/link>/g)].slice(0, 6);
    if (!it.length) return send('Koi news nahi mili.');
    send(it.map((m, i) => `*${i + 1}. ${clean(m[1])}*\n${m[2].trim()}`).join('\n\n'));
  },
  async video(q, send) {
    if (SK) {
      const it = (await sp('videos', { q, num: 5 })).videos || [];
      if (!it.length) return send('Koi video nahi mili.');
      return send(it.map((x, i) => `*${i + 1}. ${x.title}*\n${x.channel || ''} ${x.duration || ''}\n${x.link}`).join('\n\n'));
    }
    send(`🎬 YouTube par "${q}":\nhttps://www.youtube.com/results?search_query=${encodeURIComponent(q)}`);
  },
  async place(q, send, sock, jid, msg) {
    if (SK) {
      const it = (await sp('places', { q })).places || [];
      if (it.length) {
        for (const p of it.slice(0, 3)) {
          await send(`*${p.title}*\n📍 ${p.address || '-'}\n⭐ ${p.rating || '-'} (${p.ratingCount || 0})\n📞 ${p.phoneNumber || '-'}\n🌐 ${p.website || '-'}`);
          if (p.latitude && p.longitude) await sock.sendMessage(jid, { location: { degreesLatitude: p.latitude, degreesLongitude: p.longitude, name: p.title, address: p.address || '' } }, { quoted: msg });
        }
        return;
      }
    }
    const r = await get('https://nominatim.openstreetmap.org/search', { q, format: 'jsonv2', limit: 3 });
    if (!r.length) return send('Jagah nahi mili.');
    for (const p of r) {
      await send(`*${p.name || q}*\n📍 ${p.display_name}\n🏷️ ${p.type}\nLat/Lng: ${p.lat}, ${p.lon}\nhttps://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lon}#map=15/${p.lat}/${p.lon}`);
      await sock.sendMessage(jid, { location: { degreesLatitude: +p.lat, degreesLongitude: +p.lon, name: p.name || q, address: p.display_name } }, { quoted: msg });
    }
  },
  async map(...a) { return cats.place(...a); },
  async info(q, send, sock, jid, msg) {
    const s = await get('https://en.wikipedia.org/w/api.php', { action: 'opensearch', search: q, limit: 1, format: 'json' });
    const title = s[1]?.[0];
    if (!title) return send('Koi detail nahi mili.');
    const d = await get('https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(title.replace(/ /g, '_')));
    const t = `*${d.title}*${d.description ? ' (' + d.description + ')' : ''}\n\n${d.extract || ''}\n\n${d.content_urls?.desktop?.page || ''}`;
    const im = d.thumbnail?.source || d.originalimage?.source;
    if (im) { try { return await sock.sendMessage(jid, { image: await buf(im), caption: t }, { quoted: msg }); } catch {} }
    send(t);
  },
  async country(q, send, sock, jid, msg) {
    let c; try { const r = await get('https://restcountries.com/v3.1/name/' + encodeURIComponent(q)); const n = q.toLowerCase(); c = (Array.isArray(r) ? r : []).find(x => x.name && [x.name.common, x.name.official, ...(x.altSpellings || [])].some(v => String(v).toLowerCase() === n)); } catch {}
    if (!c || !c.name || !c.flags) return cats.info(q, send, sock, jid, msg);
    const t = `*${c.name.common}* ${c.flag || ''}\n(${c.name.official})\n\n🏛️ Capital: ${(c.capital || []).join(', ') || '-'}\n🌏 Region: ${c.region} / ${c.subregion || '-'}\n👥 Abadi: ${(c.population || 0).toLocaleString()}\n📐 Raqba: ${(c.area || 0).toLocaleString()} km²\n🗣️ Zubanen: ${Object.values(c.languages || {}).join(', ') || '-'}\n💰 Currency: ${Object.values(c.currencies || {}).map(x => x.name + ' (' + (x.symbol || '') + ')').join(', ') || '-'}\n🕒 Timezone: ${(c.timezones || []).join(', ')}\n📞 Code: ${c.idd?.root || ''}${(c.idd?.suffixes || [])[0] || ''}\n🗺️ ${c.maps?.googleMaps || ''}`;
    try { return await sock.sendMessage(jid, { image: await buf(c.flags.png), caption: t }, { quoted: msg }); } catch {}
    send(t);
  },
  async weather(q, send) {
    const g = (await get('https://nominatim.openstreetmap.org/search', { q, format: 'jsonv2', limit: 1 }))[0];
    if (!g) return send('Jagah nahi mili.');
    const w = await get('https://api.open-meteo.com/v1/forecast', { latitude: g.lat, longitude: g.lon, current: 'temperature_2m,relative_humidity_2m,apparent_temperature,wind_speed_10m,precipitation', daily: 'temperature_2m_max,temperature_2m_min,precipitation_probability_max', timezone: 'auto', forecast_days: 3 });
    const c = w.current, d = w.daily;
    send(`🌤️ *${g.display_name.split(',')[0]}*\n\n🌡️ Abhi: ${c.temperature_2m}°C (mehsoos: ${c.apparent_temperature}°C)\n💧 Nami: ${c.relative_humidity_2m}%\n💨 Hawa: ${c.wind_speed_10m} km/h\n🌧️ Barish: ${c.precipitation} mm\n\n*Agle 3 din:*\n` + d.time.map((t, i) => `${t}: ${d.temperature_2m_min[i]}° - ${d.temperature_2m_max[i]}°C, barish ${d.precipitation_probability_max[i]}%`).join('\n'));
  },
};

module.exports = async (sock, msg, args) => {
  const jid = msg.key.remoteJid;
  const send = t => sock.sendMessage(jid, { text: t }, { quoted: msg });
  const cat = (args[0] || '').toLowerCase(), q = args.slice(1).join(' ');
  if (!cats[cat]) return send(MENU);
  if (!q) return send(`Sawal bhi likhein.\nExample: .google ${cat} Pakistan`);
  try { await cats[cat](q, send, sock, jid, msg); } catch (e) { send('❌ ' + err(e)); }
};
