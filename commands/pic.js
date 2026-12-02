const https = require('https');

function fetchUrl(url) {
  return new Promise((resolve, reject) => {
    const options = {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9'
      }
    };
    https.get(url, options, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return resolve(fetchUrl(res.headers.location));
      }
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(data));
    }).on('error', reject);
  });
}

async function searchImages(query) {
  const urls = [];
  try {
    const bingUrl = `https://bing.com{encodeURIComponent(query)}&form=HDRSC2&first=1`;
    const html = await fetchUrl(bingUrl);
    const regex = /murl&quot;:&quot;(https?:\/\/[^&]+?)&quot;/g;
    let match;
    while ((match = regex.exec(html)) !== null) {
      if (match[1] && !match[1].includes('bing.com')) {
        urls.push(match[1]);
      }
    }
  } catch (e) {}

  if (urls.length === 0) {
    try {
      const wikiUrl = `https://wikimedia.org{encodeURIComponent(query)}&gsrlimit=10&prop=imageinfo&iiprop=url&format=json`;
      const jsonStr = await fetchUrl(wikiUrl);
      const json = JSON.parse(jsonStr);
      const pages = json?.query?.pages || {};
      for (const p of Object.values(pages)) {
        const u = p?.imageinfo?.[0]?.url;
        if (u) urls.push(u);
      }
    } catch (e) {}
  }

  return urls;
}

module.exports = ({ cmd }) => {
  cmd('pic', 'Media', 'Search any picture', async (c) => {
    const query = (c.text || '').trim();
    if (!query) {
      return c.reply('Koi naam likhein.\nExample: *.pic minar e pakistan*');
    }

    try {
      const results = await searchImages(query);
      if (!results || results.length === 0) {
        return c.reply(`"${query}" ki koi picture nahi mili.`);
      }

      const topResults = results.slice(0, 10).sort(() => Math.random() - 0.5);
      const sock = c.sock || c.conn || c.client;
      const from = c.from || c.chat || c.jid;
      const quoted = c.msg || c.m;

      for (const imgUrl of topResults) {
        try {
          if (sock && from) {
            await sock.sendMessage(from, {
              image: { url: imgUrl },
              caption: `🖼️ *Result for:* ${query}`
            }, quoted ? { quoted } : {});
            return;
          } else if (c.sendImage) {
            await c.sendImage(imgUrl, `🖼️ *Result for:* ${query}`);
            return;
          } else {
            return c.reply(`🖼️ *${query}:*\n${imgUrl}`);
          }
        } catch (sendErr) {
          continue;
        }
      }

      c.reply('Picture download nahi ho saki, dobara try karein.');
    } catch (e) {
      console.log('PIC ERROR:', e);
      c.reply(`Error: ${e.message}`);
    }
  });
};
