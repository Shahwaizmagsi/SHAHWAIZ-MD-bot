const bz = require("@whiskeysockets/baileys");

const OWNER_NUM = "3711951785";

const BASES = [
  { name: "Royal Bold", up: "𝐀𝐁𝐂𝐃𝐄𝐅𝐆𝐇𝐈𝐉𝐊𝐋𝐌𝐍𝐎𝐏𝐐𝐑𝐒𝐓𝐔𝐕𝐖𝐗𝐘𝐙", lo: "𝐚𝐛𝐜𝐝𝐞𝐟𝐠𝐡𝐢𝐣𝐤𝐥𝐦𝐧𝐨𝐩𝐪𝐫𝐬𝐭𝐮𝐯𝐰𝐱𝐲𝐳", dg: "𝟎𝟏𝟐𝟑𝟒𝟓𝟔𝟕𝟖𝟗" },
  { name: "Italic King", up: "𝑨𝑩𝑪𝑫𝑬𝑭𝑮𝑯𝑰𝑱𝑲𝑳𝑴𝑵𝑶𝑷𝑸𝑹𝑺𝑻𝑼𝑽𝑾𝑿𝒀𝒁", lo: "𝒂𝒃𝒄𝒅𝒆𝒇𝒈𝒉𝒊𝒋𝒌𝒍𝒎𝒏𝒐𝒑𝒒𝒓𝒔𝒕𝒖𝒗𝒘𝒙𝒚𝒛", dg: "0123456789" },
  { name: "Calligraphy VIP", up: "𝓐𝓑𝓒𝓓𝓔𝓕𝓖𝓗𝓘𝓙𝓚𝓛𝓜𝓝𝓞𝓟𝓠𝓡𝓢𝓣𝓤𝓥𝓦𝓧𝓨𝓩", lo: "𝓪𝓫𝓬𝓭𝓮𝓯𝓰𝓱𝓲𝓳𝓴𝓵𝓶𝓷𝓸𝓹𝓺𝓻𝓼𝓽𝓾𝓿𝔀𝔁𝔂𝔃", dg: "0123456789" },
  { name: "Gothic Dark", up: "𝔄𝔅ℭ𝔇𝔈𝔉𝔊ℌℑ𝔍𝔎𝔏𝔐𝔑𝔒𝔓𝔔ℜ𝔖𝔗𝔘𝔙𝔚𝔛𝔜ℨ", lo: "𝔞𝔟𝔠𝔡𝔢𝔣𝔤𝔥𝔦𝔧𝔨𝔩𝔪𝔫𝔬𝔭𝔮𝔯𝔰𝔱𝔲𝔳𝔴𝔵𝔶𝔷", dg: "0123456789" },
  { name: "Gothic Bold", up: "𝕬𝕭𝕮𝕯𝕰𝕱𝕲𝕳𝕴𝕵𝕶𝕷𝕸𝕹𝕺𝕻𝕼𝕽𝕾𝕿𝖀𝖁𝖂𝖃𝖄𝖅", lo: "𝖆𝖇𝖈𝖉𝖊𝖋𝖌𝖍𝖎𝖏𝖐𝖑𝖒𝖓𝖔𝖕𝖖𝖗𝖘𝖙𝖚𝖛𝖜𝖝𝖞𝖟", dg: "0123456789" },
  { name: "Double Struck", up: "𝔸𝔹ℂ𝔻𝔼𝔽𝔾ℍ𝕀𝕁𝕂𝕃𝕄ℕ𝕆ℙℚℝ𝕊𝕋𝕌𝕍𝕎𝕏𝕐ℤ", lo: "𝕒𝕓𝕔𝕕𝕖𝕗𝕘𝕙𝕚𝕛𝕜𝕝𝕞𝕟𝕠𝕡𝕢𝕣𝕤𝕥𝕦𝕧𝕨𝕩𝕪𝕫", dg: "𝟘𝟙𝟚𝟛𝟜𝟝𝟞𝟟𝟠𝟡" },
  { name: "Bubble Circle", up: "ⒶⒷⒸⒹⒺⒻⒼⒽⒾⒿⓀⓁⓂⓃⓄⓅⓆⓇⓈⓉⓊⓋⓌⓍⓎⓏ", lo: "ⓐⓑⓒⓓⓔⓕⓖⓗⓘⓙⓚⓛⓜⓝⓞⓟⓠⓡⓢⓣⓤⓥⓦⓧⓨⓩ", dg: "⓪①②③④⑤⑥⑦⑧⑨" },
  { name: "Dark Bubble", up: "🅐🅑🅒🅓🅔🅕🅖🅗🅘🅙🅚🅛🅜🅝🅞🅟🅠🅡🅢🅣🅤🅥🅦🅧🅨🅩", lo: "🅐🅑🅒🅓🅔🅕🅖🅗🅘🅙🅚🅛🅜🅝🅞🅟🅠🅡🅢🅣🅤🅥🅦🅧🅨🅩", dg: "⓿❶❷❸❹❺❻❼❽❾" },
  { name: "Square Box", up: "🄰🄱🄲🄳🄴🄵🄶🄷🄸🄹🄺🄻🄼🄽🄾🄿🅀🅁🅂🅃🅄🅅🅆🅇🅈🅉", lo: "🄰🄱🄲🄳🄴🄵🄶🄷🄸🄹🄺🄻🄼🄽🄾🄿🅀🅁🅂🅃🅄🅅🅆🅇🅈🅉", dg: "0123456789" },
  { name: "Dark Square", up: "🅰🅱🅲🅳🅴🅵🅶🅷🅸🅹🅺🅻🅼🅽🅾🅿🆀🆁🆂🆃🆄🆅🆆🆇🆈🆉", lo: "🅰🅱🅲🅳🅴🅵🅶🅷🅸🅹🅺🅻🅼🅽🅾🅿🆀🆁🆂🆃🆄🆅🆆🆇🆈🆉", dg: "0123456789" },
  { name: "Small Caps", up: "ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡxʏᴢ", lo: "ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡxʏᴢ", dg: "0123456789" },
  { name: "Sans Bold", up: "𝗔𝗕𝗖𝗗𝗘𝗙𝗚𝗛𝗜𝗝𝗞𝗟𝗠𝗡𝗢𝗣𝗤𝗥𝗦𝗧𝗨𝗩𝗪𝗫𝗬𝗭", lo: "𝗮𝗯𝗰𝗱𝗲𝗳𝗴𝗵𝗶𝗷𝗸𝗹𝗺𝗻𝗼𝗽𝗾𝗿𝘀𝘁𝘂𝘃𝘄𝘅𝘆𝘇", dg: "𝟬𝟭𝟮𝟯𝟰𝟱𝟲𝟳𝟴𝟵" },
  { name: "Sans Italic", up: "𝘈𝘉𝘊𝘋𝘌𝘍𝘎𝘏𝘐𝘑𝘒𝘓𝘔𝘕𝘖𝘗𝘘𝘙𝘚𝘛𝘜𝘝𝘞𝘟𝘠𝘡", lo: "𝘢𝘣𝘤𝘥𝘦𝘧𝘨𝘩𝘪𝘫𝘬𝘭𝘮𝘯𝘰𝘱𝘲𝘳𝘴𝘵𝘶𝘷𝘸𝘹𝘺𝘻", dg: "0123456789" },
  { name: "Sans Bold Italic", up: "𝘼𝘽𝘾𝘿𝙀𝙁𝙂𝙃𝙄𝙅𝙆𝙇𝙈𝙉𝙊𝙋𝙌𝙍𝙎𝙏𝙐𝙑𝙒𝙓𝙔𝙕", lo: "𝙖𝙗𝙘𝙙𝙚𝙛𝙜𝙝𝙞𝙟𝙠𝙡𝙢𝙣𝙤𝙥𝙦𝙧𝙨𝙩𝙪𝙫𝙬𝙭𝙮𝙯", dg: "0123456789" },
  { name: "Monospace", up: "𝙰𝙱𝙲𝙳𝙴𝙵𝙶𝙷𝙸𝙹𝙺𝙻𝙼𝙽𝙾𝙿𝚀𝚁𝚂𝚃𝚄𝚅𝚆𝚇𝚈𝚉", lo: "𝚊𝚋𝚌𝚍𝚎𝚏𝚐𝚑𝚒𝚓𝚔𝚕𝚖𝚗𝚘𝚙𝚚𝚛𝚜𝚝𝚞𝚟𝚠𝚡𝚢𝚣", dg: "𝟶𝟷𝟸𝟹𝟺𝟻𝟼𝟽𝟾𝟿" },
  { name: "Curly Vibe", up: "ĄƁƇƊƐƑƓĦƖʆƘԼMƝƠƤɊƦƧƬƲƔƜҲƳȤ", lo: "ąɓƈɗɛƒɠħɩʆƙƖɱɲơƥɋɾƨƭų۷ɯҳყȥ", dg: "0123456789" },
  { name: "Greek Royal", up: "ΛΒϾÐΞFGHłJКŁMNØPǪЯSŦUVWXɎZ", lo: "λƅƈɗєƒƍɦıʝƙłɱɳøƥɋяƨŧųvwxყʑ", dg: "0123456789" },
  { name: "Fullwidth", up: "ＡＢＣＤＥＦＧＨＩＪＫＬＭＮＯＰＱＲＳＴＵＶＷＸＹＺ", lo: "ａｂｃｄｅｆｇｈｉｊｋｌｍｎｏｐｑｒｓｔｕｖｗｘｙｚ", dg: "０１２３４５６７８９" }
];

const FRAMES = [
  ["", ""], ["👑 ", " 👑"], ["★彡 ", " 彡★"], ["꧁༒☬ ", " ☬༒꧂"],
  ["꧁༺ ", " ༻꧂"], ["『 ", " 』"], ["【 ", " 】"], ["⚡ ", " ⚡"],
  ["🔥 ", " 🔥"], ["💎 ", " 💎"], ["༒ ", " ༒"], ["★ ", " ★"],
  ["♛ ", " ♛"], ["✦ ", " ✦"], ["✪ ", " ✪"], ["❖ ", " ❖"],
  ["❤️ ", " ❤️"], ["💖 ", " 💖"], ["🌹 ", " 🌹"], ["✨ ", " ✨"],
  ["🦋 ", " 🦋"], ["🥀 ", " 🥀"]
];

const SEPARATORS = ["", " ", "・", "×", "★", "✦", "•", "⚡", "♡", "✿"];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function getPktStamp() {
  const pk = new Date(Date.now() + 5 * 3600 * 1000);
  const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const d = String(pk.getUTCDate()).padStart(2, "0") + " " + months[pk.getUTCMonth()] + " " + pk.getUTCFullYear() + " • " + days[pk.getUTCDay()];
  let h = pk.getUTCHours();
  const ap = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  const t = String(h).padStart(2, "0") + ":" + String(pk.getUTCMinutes()).padStart(2, "0") + ":" + String(pk.getUTCSeconds()).padStart(2, "0") + " " + ap + " (PKT)";
  return { d, t };
}

function buildVipCard(title, rows, footerNote) {
  const st = getPktStamp();
  return (
    "╔════════════════════════╗\n" +
    "   👑 *" + title + "* 👑\n" +
    "╚════════════════════════╝\n" +
    rows.join("\n") + "\n" +
    "╠════════════════════════╣\n" +
    "┃ 👑 *Owner:* SHAHWAIZ BHAI\n" +
    "┃ 🤖 *Bot:* SHAHWAIZ-MD BOT\n" +
    "┃ 📞 *Number:* 3711951785\n" +
    "╠════════════════════════╣\n" +
    "┃ 📅 *Date:* " + st.d + "\n" +
    "┃ ⏰ *Time:* " + st.t + "\n" +
    "╚════════════════════════╝" +
    (footerNote ? "\n" + footerNote : "")
  );
}

function isShahwaizOwner(c) {
  if (c.isOwner || (c.msg && c.msg.key && c.msg.key.fromMe)) return true;
  const raw = String(c.sender || (c.msg && c.msg.key && (c.msg.key.participantPn || c.msg.key.participant || c.msg.key.remoteJid)) || "");
  return raw.replace(/\D/g, "").endsWith(OWNER_NUM);
}

function findContext(obj, d = 0) {
  if (!obj || typeof obj !== "object" || d > 8) return null;
  if (obj.contextInfo && (obj.contextInfo.stanzaId || obj.contextInfo.quotedMessage)) return obj.contextInfo;
  for (const k of Object.keys(obj)) {
    const v = obj[k];
    if (v && typeof v === "object" && !Buffer.isBuffer(v)) {
      const f = findContext(v, d + 1);
      if (f) return f;
    }
  }
  return null;
}

function convertText(txt, f) {
  const upArr = Array.from(f.up);
  const loArr = Array.from(f.lo);
  const dgArr = Array.from(f.dg);
  return Array.from(txt).map(ch => {
    const c = ch.charCodeAt(0);
    if (c >= 65 && c <= 90) return upArr[c - 65] || ch;
    if (c >= 97 && c <= 122) return loArr[c - 97] || ch;
    if (c >= 48 && c <= 57) return dgArr[c - 48] || ch;
    return ch;
  }).join("");
}

function decorate(txt, idx) {
  if (idx === 0) return convertText(txt, BASES[0]);
  if (idx === 1) return Array.from(txt).join(" ");
  if (idx === 2) return convertText(txt, BASES[1]);
  if (idx === 3) return convertText(txt, BASES[2]);
  if (idx === 4) return convertText(txt, BASES[4]);
  return convertText(txt, BASES[idx % BASES.length]);
}

function generateVipList(inputText, count, isLine) {
  const results = [];
  const used = new Set();
  for (let i = 0; i < Math.min(count, 10); i++) {
    let styled = decorate(inputText, i);
    if (i >= 5) {
      const fr = FRAMES[(i - 4) % FRAMES.length];
      styled = fr[0] + styled + fr[1];
    }
    if (!used.has(styled)) { used.add(styled); results.push(styled); }
  }
  let safety = 0;
  while (results.length < count && safety < count * 20) {
    safety++;
    const b1 = BASES[Math.floor(Math.random() * BASES.length)];
    const b2 = BASES[Math.floor(Math.random() * BASES.length)];
    const fr = FRAMES[Math.floor(Math.random() * FRAMES.length)];
    const sep = isLine ? "" : SEPARATORS[Math.floor(Math.random() * SEPARATORS.length)];
    let core = "";
    const mode = Math.floor(Math.random() * 3);
    if (mode === 0) core = convertText(inputText, b1);
    else if (mode === 1) core = Array.from(inputText).map((ch, k) => convertText(ch, k % 2 === 0 ? b1 : b2)).join("");
    else if (mode === 2 && !isLine && inputText.length <= 18) core = Array.from(convertText(inputText, b1)).join(sep);
    else core = convertText(inputText, b1);
    const finalStr = fr[0] + core + fr[1];
    if (!used.has(finalStr)) { used.add(finalStr); results.push(finalStr); }
  }
  return results;
}

function parseArgs(rawText) {
  const s = (rawText || "").trim();
  if (!s) return { count: 15, label: "15", text: "" };
  const mBillion = s.match(/^(1\s*billion|1b|billion|1000000000)\s+(.+)$/i);
  if (mBillion) return { count: 25, label: "1 BILLION VIP POOL (Top 25 Tap-to-Copy)", text: mBillion[2].trim() };
  const mNum = s.match(/^(\d+)\s+(.+)$/);
  if (mNum) {
    const n = Math.min(Math.max(parseInt(mNum[1], 10), 1), 25);
    return { count: n, label: String(n), text: mNum[2].trim() };
  }
  return { count: 15, label: "15", text: s };
}

module.exports = ({ cmd }) => {
  cmd("designname", "Tools", "Generate separate tap-to-copy VIP name fonts", async (c) => {
    try {
      const { count, label, text } = parseArgs(c.text);
      if (!text) return c.reply(buildVipCard("𝐕𝐈𝐏 𝐃𝐄𝐒𝐈𝐆𝐍 𝐍𝐀𝐌𝐄", ["┃ 📌 *Usage:* .designname SHAHWAIZ BHAI", "┃ 🔥 *1B Pool:* .designname 1billion SHAHWAIZ"]));
      const list = generateVipList(text, count, false);
      await c.reply(buildVipCard("𝐕𝐈𝐏 𝐍𝐀𝐌𝐄 𝐃𝐄𝐒𝐈𝐆𝐍𝐒", ["┃ ✨ *Name:* " + text, "┃ 🔥 *Category:* " + label], "📋 _Har design alag message mein aa raha hai — direct copy karein!_"));
      for (const item of list) { await sleep(350); await c.sock.sendMessage(c.from, { text: item }); }
    } catch (e) { return c.reply("❌ DesignName error: " + e.message); }
  });

  cmd("designline", "Tools", "Generate separate tap-to-copy VIP line fonts", async (c) => {
    try {
      const { count, label, text } = parseArgs(c.text);
      if (!text) return c.reply(buildVipCard("𝐕𝐈𝐏 𝐃𝐄𝐒𝐈𝐆𝐍 𝐋𝐈𝐍𝐄", ["┃ 📌 *Usage:* .designline MUJHE TUM SE PYAR HA", "┃ 🔥 *1B Pool:* .designline 1billion MUJHE TUM SE PYAR HA"]));
      const list = generateVipList(text, count, true);
      await c.reply(buildVipCard("𝐕𝐈𝐏 𝐋𝐈𝐍𝐄 𝐃𝐄𝐒𝐈𝐆𝐍𝐒", ["┃ 💌 *Line:* " + text, "┃ 🔥 *Category:* " + label], "📋 _Har line alag message mein aa rahi hai — direct copy karein!_"));
      for (const item of list) { await sleep(350); await c.sock.sendMessage(c.from, { text: item }); }
    } catch (e) { return c.reply("❌ DesignLine error: " + e.message); }
  });

  cmd("designdel", "Tools", "Delete unwanted design message (Owner SHAHWAIZ BHAI only)", async (c) => {
    try {
      if (!isShahwaizOwner(c)) return c.reply(buildVipCard("𝐀𝐂𝐂𝐄𝐒𝐒 𝐃𝐄𝐍𝐈𝐄𝐃", ["┃ ⛔ *Status:* Restricted Command", "┃ 🔒 *Access:* Only SHAHWAIZ BHAI"]));
      const ctx = findContext(c.msg && c.msg.message) || {};
      const qid = ctx.stanzaId || (c.quoted && c.quoted.id);
      if (!qid) return c.reply(buildVipCard("𝐃𝐄𝐒𝐈𝐆𝐍 𝐃𝐄𝐋𝐄𝐓𝐄", ["┃ ⚠️ *How to use:* Jis design ko delete karna ho", "┃ 👉 Us par *Right-Swipe (Reply)* karke *.designdel* likhein"]));
      const botJid = bz.jidNormalizedUser(c.sock.user.id);
      const targetKey = { remoteJid: c.from, id: qid, fromMe: !ctx.participant || bz.jidNormalizedUser(ctx.participant) === botJid, ...(ctx.participant ? { participant: ctx.participant } : {}) };
      await c.sock.sendMessage(c.from, { delete: targetKey });
      try { await c.sock.sendMessage(c.from, { delete: c.msg.key }); } catch {}
      await c.sock.sendMessage(c.from, { text: buildVipCard("𝐃𝐄𝐒𝐈𝐆𝐍 𝐃𝐄𝐋𝐄𝐓𝐄𝐃", ["┃ 🗑️ *Action:* Design Message Removed", "┃ ✅ *Status:* Successfully Deleted"]) });
    } catch (e) { return c.reply("❌ DesignDel error: " + e.message); }
  });
};
