const axios = require('axios');

async function fetchFromSsstik(url) {
  const res = await axios.post('https://ssstik.io', new URLSearchParams({
    id: url,
    locale: 'en',
    tt: 'RFBiZ3Bi'
  }), {
    headers: {
      'User-Agent': 'Mozilla/5.0',
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8'
    },
    timeout: 8000
  });
  const match = res.data.match(/href="(https:\/\/[^"]*tikcdn[^"]*)"/);
  return match ? match[1] : null;
}

async function fetchFromTiktokDownload(url) {
  const res = await axios.get(`https://tikwm.com{encodeURIComponent(url)}`, {
    timeout: 8000
  });
  return res.data?.data?.play || null;
}

module.exports = {
  name: 'dl',
  aliases: ['tiktok', 'tt'],
  async execute(sock, m, args) {
    const url = args[0];
    if (!url) return sock.sendMessage(m.key.remoteJid, { text: '❌ Link dein! Example: .dl <url>' }, { quoted: m });

    await sock.sendMessage(m.key.remoteJid, { text: '⏳ Downloading...' }, { quoted: m });

    const sources = [
      { name: 'ssstik', fn: fetchFromSsstik },
      { name: 'tiktokdownload', fn: fetchFromTiktokDownload }
    ];

    for (const src of sources) {
      try {
        const videoUrl = await src.fn(url);
        if (videoUrl) {
          return await sock.sendMessage(m.key.remoteJid, {
            video: { url: videoUrl },
            caption: `✅ Downloaded via *${src.name}*`
          }, { quoted: m });
        }
      } catch (e) {
        console.log(`${src.name} failed:`, e.message);
      }
    }

    await sock.sendMessage(m.key.remoteJid, { text: '❌ Dono sources se video download nahi ho saki.' }, { quoted: m });
  }
};
