function decodeQP(str) {
  if (!str || typeof str !== "string") return str;
  if (!/=[0-9A-Fa-f]{2}/.test(str)) return str.replace(/^=+|=+$/g, "").trim();
  try {
    const cleaned = str.replace(/=(?:\r?\n|\s)+/g, "").replace(/=+$/, "");
    const bytes = [];
    for (let i = 0; i < cleaned.length; i++) {
      if (cleaned[i] === "=" && /^[0-9A-Fa-f]{2}$/.test(cleaned.slice(i + 1, i + 3))) {
        bytes.push(parseInt(cleaned.slice(i + 1, i + 3), 16));
        i += 2;
      } else {
        bytes.push(cleaned.charCodeAt(i));
      }
    }
    return Buffer.from(bytes).toString("utf8").replace(/\uFFFD/g, "").trim();
  } catch { return str; }
}
module.exports = {
  botName: '👑 𝐒𝐇𝐀𝐇𝐖𝐀𝐈𝐙-𝐌𝐃 𝐁𝐎𝐓 👑',
  ownerName: '👑 𝐒𝐇𝐀𝐇𝐖𝐀𝐈𝐙 𝐁𝐇𝐀𝐈 👑',
  OWNER_NUMBER: '923711951785',
  ownerNumber: '923711951785',
  ownerNumbers: ['923711951785', 'undefined'],
  prefix: '.',
  apifyToken: process.env.APIFY_TOKEN || '',
};

