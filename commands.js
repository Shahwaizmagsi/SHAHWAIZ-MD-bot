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
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const config = require('./config');

// ---------- tiny JSON database ----------
const DB_FILE = path.join(__dirname, 'data', 'db.json');
let db = { mode: 'public', antilink: {}, welcome: {} };
try { db = { ...db, ...JSON.parse(fs.readFileSync(DB_FILE, 'utf8')) }; } catch {}
const saveDb = () => {
  fs.mkdirSync(path.dirname(DB_FILE), { recursive: true });
  fs.writeFile(DB_FILE, JSON.stringify(db, null, 2), () => {});
};

// ---------- helpers ----------
const registry = new Map();
const all = [];
const started = Date.now();

function cmd(name, cat, desc, fn, o = {}) {
  const c = { name, cat, desc, fn, aliases: [], ...o };
  all.push(c);
  registry.set(name, c);
  c.aliases.forEach((a) => registry.set(a, c));
}

const num = (j) => (j || '').split('@')[0].split(':')[0];
const J = async (url, opt = {}) => {
  const r = await fetch(url, { signal: AbortSignal.timeout(15000), headers: { 'User-Agent': 'ShahwaizMDBot/1.0' }, ...opt });
  if (!r.ok) throw new Error('API error ' + r.status);
  return r.json();
};
const TX = async (url) => {
  const r = await fetch(url, { signal: AbortSignal.timeout(15000), headers: { 'User-Agent': 'ShahwaizMDBot/1.0' } });
  if (!r.ok) throw new Error('API error ' + r.status);
  return r.text();
};
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const rnd = (a, b) => crypto.randomInt(a, b + 1);
const dur = (ms) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 86400)}d ${Math.floor((s % 86400) / 3600)}h ${Math.floor((s % 3600) / 60)}m ${s % 60}s`;
};
const trim = (s, n = 900) => (s.length > n ? s.slice(0, n) + '…' : s);

// =====================================================
// GENERAL
// =====================================================
const sendMenu = (c, text) => {
  const sock = c.sock || global.sock;
  if (sock?.sendMessage) {
    return sock.sendMessage(c.from, {
      text,
      contextInfo: {
        forwardingScore: 999,
        isForwarded: true,
        forwardedNewsletterMessageInfo: {
          newsletterJid: config.channelJid || "120363414281687197@newsletter",
          newsletterName: config.channelName || config.botName,
          serverMessageId: 1
        }
      }
    }, { quoted: c.msg });
  }
  return c.reply(text);
};

cmd('menu', 'General', 'Categories aur commands ki list', (c) => {
  const cats = {};
  all.forEach((x) => (cats[x.cat] ||= []).push(x));
  // cats['Poetry'] = [];
  // cats['COUNTRIES NAME '] = [];
  // cats['Disorder'] = [];
  const order = ["general", "ai assistant", "islamic knowledge", "songs", "media", "group", "owner", "sticker & emoji", "fun", "text"];
  const sortedEntries = Object.entries(cats).sort((a, b) => {
    const ia = order.indexOf(a[0].toLowerCase());
    const ib = order.indexOf(b[0].toLowerCase());
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });

  const q = (c.text || "").trim().toLowerCase();

  if (!q) {
    let t = `╭━━〔 *${config.botName}* 〕━━╮\n│ 👤 Owner: ${config.ownerName}\n│ 🔰 Prefix: ${c.prefix}\n│ 📦 Commands: ${all.length}\n│ ⏱ Uptime: ${dur(Date.now() - started)}\n╰━━━━━━━━━━━━━━━━━━╯\n\n👉 *Select the category:*\n\n`;
    sortedEntries.forEach(([k, v], idx) => {
      t += `*${idx + 1}. ${k.toUpperCase()}* (${v.length})\n`;
    });
    t += `\n💡 *Category kholne ke liye likhein:*\n${c.prefix}menu 2  _(ya ${c.prefix}menu ai assistant)_`;
    return sendMenu(c, t);
  }

  if (q === "all") {
    let t = `╭━━〔 *${config.botName}* 〕━━╮\n│ 📦 Total Commands: ${all.length}\n╰━━━━━━━━━━━━━━━━━━╯\n`;
    for (const [k, v] of sortedEntries) {
      t += `\n*━━ ${k.toUpperCase()} (${v.length}) ━━*\n` + v.map((x) => `• ${c.prefix}${x.name}`).join("\n") + "\n";
    }
    return sendMenu(c, t);
  }

  // Number se category select karna (e.g. .menu 1, .menu 2)
  const formatCategoryList = (k, v, prefix) => {
  if (k.toLowerCase() === "ai assistant") {
    return [
      "*1 : EMOJI GENERATOR (2)*",
      `• ${prefix}emojiai`, `• ${prefix}emojimix`, "",
      "*2 : COMMUNICATION AI (6)*",
      `• ${prefix}chatgpt`, `• ${prefix}gemini`, `• ${prefix}claude`, `• ${prefix}deepseek`, `• ${prefix}llama`, `• ${prefix}blackbox`, "",
      "*3 : PDF GENERATOR (3)*",
      `• ${prefix}pdfai`, `• ${prefix}notespdf`, `• ${prefix}resumepdf`, "",
      "*4 : STUDY AI (3)*",
      `• ${prefix}studyai`, `• ${prefix}mathai`, `• ${prefix}summaryai`, "",
      "*5 : PREPARE AI FOR TESTS (3)*",
      `• ${prefix}testai`, `• ${prefix}quizai`, `• ${prefix}examai`, "",
      "*6 : WEBSITE GENERATOR (3)*",
      `• ${prefix}webai`, `• ${prefix}landingai`, `• ${prefix}portfolioai`, "",
      "*7 : ENGLISH SPEAKER AI (1)*",
      `• ${prefix}englishai`, "",
      "*8 : TRANSLATOR AI (2)*",
      `• ${prefix}translateai`, `• ${prefix}urduai`
    ].join("\n");
  }
  return v.map((x) => `• ${prefix}${x.name}`).join("\n");
};

  if (/^\d+$/.test(q)) {
    const idx = parseInt(q) - 1;
    if (sortedEntries[idx]) {
      const [k, v] = sortedEntries[idx];
      const list = formatCategoryList(k, v, c.prefix);
      return sendMenu(c, `╭━━〔 *${k.toUpperCase()} (${v.length})* 〕━━╮\n\n${list}\n\n💡 Details ke liye: ${c.prefix}menu <command>`);
    }
  }

  // Category ke naam se select karna (e.g. .menu ai assistant, .menu songs)
  const catMatch = sortedEntries.find(([k]) => k.toLowerCase() === q || k.toLowerCase().includes(q));
  if (catMatch) {
    const [k, v] = catMatch;
    const list = formatCategoryList(k, v, c.prefix);
    return sendMenu(c, `╭━━〔 *${k.toUpperCase()} (${v.length})* 〕━━╮\n\n${list}\n\n💡 Details ke liye: ${c.prefix}menu <command>`);
  }

  // Single command ki details check karna (e.g. .menu song)
  const x = registry.get(q.replace(c.prefix, ""));
  if (!x) return c.reply("❌ Yeh category ya command nahi mili. List ke liye *.menu* likhein.");
  return c.reply(`*${c.prefix}${x.name}* ${x.usage || ""}\n${x.desc}\nAliases: ${x.aliases.join(", ") || "-"}`);
}, { aliases: ['help', 'list', 'commands'], usage: '[number/category]', optional: true });


cmd('ping', 'General', 'Bot ki speed check', async (c) => {
  const start = Date.now();
  const msg = await c.reply('⚡ _Checking speed..._');
  const speed = Date.now() - start;

  const boxText =
`┏━━━━━━━━━━━━━━━━━━━━━━┓
   👑 *𝐏𝐎𝐍𝐆! 𝐒𝐘𝐒𝐓𝐄𝐌 𝐅𝐀𝐒𝐓* 👑
┗━━━━━━━━━━━━━━━━━━━━━━┛

╭─「 ⚡ *𝐒𝐏𝐄𝐄𝐃 𝐓𝐄𝐒𝐓* 」─╮
│ 🚀 *𝐒𝐩𝐞𝐞𝐝:* ${speed} ms
│ 📶 *𝐒𝐭𝐚𝐭𝐮𝐬:* Ultra Fast 🔥
│ 👑 *𝐎𝐰𝐧𝐞𝐫:* 𝐒𝐇𝐀𝐇𝐖𝐀𝐈𝐙 𝐁𝐇𝐀𝐈
╰───────────────────╯`;

  const client = c.sock || c.conn || c.bot || c.client;
  const chatId = c.from || c.chat || c.key?.remoteJid;

  if (client && chatId && msg?.key) {
    await client.sendMessage(chatId, { text: boxText, contextInfo: {
  forwardingScore: 999,
  isForwarded: true,
  forwardedNewsletterMessageInfo: {
    newsletterJid: "120363414281687197@newsletter",
    newsletterName: "👑 𝐒𝐇𝐀𝐇𝐖𝐀𝐈𝐙-𝐌𝐃 𝐁𝐎𝐓 👑",
    serverMessageId: 1
  }
} });
  } else {
    await c.reply(boxText);
  }
});


cmd('alive', 'General', 'Bot online hai ya nahi', async (c) => {
    const client = c.sock || c.conn || c.bot || c.client;
    const chatId = c.from || c.chat || c.key?.remoteJid;

    const ownerCaption = `┌───────────────────────────┐
  👑 *${config.botName.toUpperCase()}* 👑
  ✨ _System Online & Active_ ✨
└───────────────────────────┘

╭──「 🤖 *βØŦ ØŴŇ€Ř* 」──╮
│ 👑 *Owner:* ᭄༒S̲H̲A̲H̲W̲A̲I̲Z̲ ̲B̲H̲A̲I̲༆࿐᭄ 🔥
│ 📦 *Commands:* ${106}
│ ⏱️ *Uptime:* ${dur(Date.now() - started)}
│ ⚙️ *Mode:* ${db.mode}
│ 🕒 *Time:* ${new Date().toLocaleTimeString('en-GB')}
╰───────────────────────────╯

┌───────────────────────────┐
  ✦ 📞 ᴺᵉᵉᵈ ᴴᵉˡᵖ? » ᶜᵒⁿᵗᵃᶜᵗ ᴹʸ ᴼʷⁿᵉʳs ✦
 📲 *Number:* +923711951785
└───────────────────────────┘
    ⚡ * ꧁🇳🇵ᴵᴬᴹ ̲S̲H̲A̲H̲W̲A̲I̲Z̲ ̲B̲H̲A̲I̲™🇳🇵꧂* ⚡`;

    if (client && chatId) {
        await client.sendMessage(chatId, {
            image: { url: './shahwaiz.png' },
            caption: ownerCaption
        }, { quoted: c.msg || c });
    } else {
        await c.reply(ownerCaption);
    }
}, { aliases: ['owner', 'bot'] });





// =====================================================
// FUN
// =====================================================
cmd('joke', 'Fun', 'Random joke', async (c) => {
  const d = await J('https://official-joke-api.appspot.com/random_joke');
  return c.reply(`😂 ${d.setup}\n\n👉 ${d.punchline}`);
});
cmd('fact', 'Fun', 'Random fact', async (c) => {
  const d = await J('https://uselessfacts.jsph.pl/api/v2/facts/random?language=en');
  return c.reply('🧠 ' + d.text);
});
cmd('quote', 'Fun', 'Motivational quote', async (c) => {
  const d = await J('https://zenquotes.io/api/random');
  return c.reply(`💬 _${d[0].q}_\n— *${d[0].a}*`);
});
cmd('advice', 'Fun', 'Random advice', async (c) => {
  const d = await J('https://api.adviceslip.com/advice');
  return c.reply('💡 ' + d.slip.advice);
});
cmd('flip', 'Fun', 'Sikka uchalo', (c) => c.reply(pick(['🪙 *Heads*', '🪙 *Tails*'])), { aliases: ['coin'] });
cmd('dice', 'Fun', 'Dice roll', (c) => c.reply(`🎲 ${rnd(1, parseInt(c.args[0]) || 6)}`), { usage: '[sides]', optional: true });
cmd('8ball', 'Fun', 'Magic 8 ball', (c) => c.reply('🎱 ' + pick(['Haan, bilkul!', 'Nahi.', 'Shayad.', 'Poora yaqeen hai.', 'Dobara pucho.', 'Mujhe shak hai.', 'Zaroor!', 'Umeed kam hai.'])), { usage: '<sawal>' });
cmd('rps', 'Fun', 'Rock Paper Scissors', (c) => {
  const o = ['rock', 'paper', 'scissors'];
  const u = c.args[0]?.toLowerCase();
  if (!o.includes(u)) return c.reply('Use: rock, paper ya scissors');
  const b = pick(o);
  const r = u === b ? '🤝 Draw!' : (u === 'rock' && b === 'scissors') || (u === 'paper' && b === 'rock') || (u === 'scissors' && b === 'paper') ? '🎉 Tum jeet gaye!' : '😎 Main jeet gaya!';
  return c.reply(`Tum: ${u}\nBot: ${b}\n\n${r}`);
}, { usage: '<rock|paper|scissors>' });
cmd('choose', 'Fun', 'Options mein se choose karo', (c) => {
  const o = c.text.split(/[|,]/).map((s) => s.trim()).filter(Boolean);
  if (o.length < 2) return c.reply('Kam az kam 2 options do: a | b | c');
  return c.reply('🎯 Meri choice: *' + pick(o) + '*');
}, { usage: 'a | b | c' });
cmd('ship', 'Fun', 'Love compatibility', (c) => {
  const n = c.text.split(/&|\+/).map((s) => s.trim().toLowerCase()).filter(Boolean);
  if (n.length < 2) return c.reply('Use: ship naam1 & naam2');
  const p = [...n.sort().join('')].reduce((a, ch) => a + ch.charCodeAt(0), 0) % 101;
  return c.reply(`💘 ${n[0]} ❤️ ${n[1]}\n\n*${p}%* ${'█'.repeat(Math.round(p / 10))}${'░'.repeat(10 - Math.round(p / 10))}`);
}, { usage: 'naam1 & naam2' });
cmd('rate', 'Fun', 'Kisi cheez ko rate karo', (c) => c.reply(`⭐ *${c.text}* ko main deta hoon *${rnd(0, 10)}/10*`), { usage: '<cheez>' });
cmd('iq', 'Fun', 'IQ test (mazaak)', (c) => c.reply(`🧠 ${c.text || 'Tumhara'} IQ: *${rnd(60, 180)}*`), { usage: '[naam]', optional: true });
cmd('roast', 'Fun', 'Halka phulka roast', (c) => c.reply('🔥 ' + pick([
  'Tumhari speed WiFi se bhi slow hai 🐌', 'Tum calculator mein bhi 2+2 dobara check karte ho 😂',
  'Tumhari soch abhi tak loading mein hai ⏳', 'Tum itne lazy ho ke alarm bhi haar maan gaya 😴',
  'Tumhara WiFi password tumhare decisions se zyada strong hai 😆',
])));
cmd('compliment', 'Fun', 'Tareef', (c) => c.reply('🌟 ' + pick([
  'Tum kamaal ke insaan ho!', 'Tumhari smile din bana deti hai 😊', 'Tum bohot intelligent ho 🧠',
  'Tumhari mehnat kabhi zaya nahi jayegi 💪', 'Tumhare hone se group behtar hai ✨',
])));
cmd('truth', 'Fun', 'Truth question', (c) => c.reply('🤔 ' + pick([
  'Aakhri jhoot kab bola tha?', 'Tumhara sab se bara dar kya hai?', 'Sab se embarrassing moment konsa tha?',
  'Phone mein sab se purani photo konsi hai?', 'Kaunsi aadat chhodna chahte ho?',
])));
cmd('dare', 'Fun', 'Dare challenge', (c) => c.reply('😈 ' + pick([
  'Group mein 1 minute sirf emoji mein baat karo', 'Apni sab se funny selfie bhejo',
  'Voice note mein koi gaana gao', 'Agle 10 minute sirf shayari mein jawab do', 'Group ko 3 baar "meow" likh kar bhejo',
])));
cmd('wyr', 'Fun', 'Would you rather', (c) => c.reply('🤷 ' + pick([
  'Hamesha garmi ya hamesha sardi?', 'Phone ya internet — ek hi mil sakta hai?', 'Past mein jao ya future mein?',
  'Sab ki baat suno ya koi tumhari na sune?', 'Udna seekh lo ya ghayab hona?',
])));
cmd('pickup', 'Fun', 'Pickup line', (c) => c.reply('😏 ' + pick([
  'Tum WiFi ho kya? Kyunki mujhe connection feel ho raha hai 📶', 'Tum Google ho? Mujhe sab kuch tumhi mein mil gaya 🔍',
  'Kya tumhare paas map hai? Main tumhari aankhon mein kho gaya 🗺️',
])));
cmd('slot', 'Fun', 'Slot machine', (c) => {
  const s = ['🍒', '🍋', '🍇', '💎', '7️⃣'];
  const r = [pick(s), pick(s), pick(s)];
  return c.reply(`🎰 | ${r.join(' | ')} |\n\n${r[0] === r[1] && r[1] === r[2] ? '🎉 JACKPOT!' : r[0] === r[1] || r[1] === r[2] || r[0] === r[2] ? '👍 Almost!' : '😢 Haar gaye'}`);
});
cmd('mock', 'Fun', 'mOcKiNg TeXt', (c) => c.reply([...c.text].map((ch, i) => (i % 2 ? ch.toUpperCase() : ch.toLowerCase())).join('')), { usage: '<text>' });

// ==========================================
// 1. 140+ PERCENTAGE METERS & PERSONALITY CHECKERS
// ==========================================
const funMeters = [
  ['gay', '🏳️‍🌈 Gay Meter'], ['lesbian', '🏳️‍🌈 Lesbian Meter'], ['cute', '🥰 Cuteness'],
  ['handsome', '😎 Handsomeness'], ['smart', '🧠 Smartness'], ['dumb', '🤪 Pagalpan'],
  ['love', '❤️ Love Level'], ['loyalty', '🤝 Loyalty'], ['angry', '😡 Gussa'],
  ['rich', '💰 Ameeri'], ['poor', '💸 Ghareebi'], ['lucky', '🍀 Kismat'],
  ['unlucky', '💔 Badkismati'], ['sigma', '🗿 Sigma Male'], ['alpha', '🐺 Alpha'],
  ['beta', '🐑 Beta'], ['chad', '💪 GigaChad'], ['noob', '🤡 Noob Level'],
  ['pro', '🔥 Pro Gamer'], ['hacker', '💻 Hacker Skill'], ['lazy', '😴 Susti'],
  ['active', '⚡ Chusti'], ['funny', '😂 Comedy'], ['boring', '🥱 Boring'],
  ['dangerous', '☠️ Khatarnak'], ['innocent', '😇 Masoomiyat'], ['devil', '😈 Shaitaniyat'],
  ['angel', '👼 Farishta'], ['crazy', '🤯 Deewangi'], ['tharki', '👀 Tharak'],
  ['sharif', '🕌 Sharafat'], ['kanjoos', '🪙 Kanjoosi'], ['dildar', '🎁 Dildari'],
  ['single', '💔 Single Forever'], ['flirt', '😏 Flirting Skill'], ['crush', '💘 Crush Meter'],
  ['jealous', '😒 Jalan'], ['honest', '✨ Imandari'], ['liar', '🤥 Jhoota'],
  ['sleepy', '🛌 Neend'], ['hungry', '🍔 Bhook'], ['foodie', '🍕 Foodie'],
  ['gamer', '🎮 Gamer'], ['singer', '🎤 Singer'], ['dancer', '💃 Dancer'],
  ['actor', '🎭 Overacting'], ['drama', '🎬 Drama Queen/King'], ['emotional', '😭 Jazbati'],
  ['strong', '🏋️ Taqat'], ['weak', '🥀 Kamzori'], ['fast', '🏎️ Speed'],
  ['slow', '🐌 Slow Motion'], ['genius', '🧬 Genius'], ['creative', '🎨 Creativity'],
  ['toxic', '☣️ Toxic'], ['sweet', '🍬 Mithas'], ['salty', '🧂 Namkeen'],
  ['spicy', '🌶️ Teekha'], ['cool', '❄️ Coolness'], ['hot', '🥵 Hotness'],
  ['weird', '👽 Ajeeb'], ['normal', '🙂 Normal'], ['royal', '👑 Shahi'],
  ['desi', '🇵🇰 Desi Swag'], ['burger', '🍔 Burger Bacha'], ['paindu', '🚜 Paindu Swag'],
  ['nawab', '🏰 Nawabi'], ['fakir', '🥣 Fakiri'], ['hero', '🦸 Hero'],
  ['villain', '🦹 Villain'], ['vampire', '🧛 Vampire'], ['ghost', '👻 Bhoot'],
  ['alien', '🛸 Alien'], ['robot', '🤖 Robot'], ['monster', '👹 Monster'],
  ['king', '🤴 King Vibe'], ['queen', '👸 Queen Vibe'], ['boss', '💼 Boss'],
  ['worker', '🛠️ Mazdoor'], ['student', '📚 Parhaku'], ['backbencher', '🎒 Backbencher'],
  ['topper', '🏆 Topper'], ['fail', '📉 Fail Hone Ke Chances'], ['pass', '📈 Pass Hone Ke Chances'],
  ['shadi', '💍 Shadi Ke Chances'], ['divorce', '💔 Breakup Chances'], ['success', '🚀 Kamyabi'],
  ['fame', '🌟 Mashhoori'], ['respect', '🫡 Izzat'], ['beizzati', '🤦 Beizzati'],
  ['swag', '🕶️ Swag'], ['attitude', '😤 Attitude'], ['ego', '🎈 Ego'],
  ['kind', '💖 Rehamdil'], ['rude', '🗿 Badtameez'], ['polite', '🙏 Tameezdar'],
  ['brave', '🦁 Bahadur'], ['darpok', '🐁 Darpok'], ['chalaak', '🦊 Chalaak'],
  ['bhola', '🐑 Bhola'], ['awara', '🏍️ Awaragardi'], ['gharelu', '🏠 Gharelu'],
  ['nightowl', '🦉 Raat Ka Ullu'], ['earlybird', '🐓 Subah Ka Murgha'], ['chai', '☕ Chai Lover'],
  ['coffee', '🧋 Coffee Lover'], ['biryani', '🍛 Biryani Lover'], ['tiktoker', '📱 TikToker'],
  ['youtuber', '▶️ YouTuber'], ['memer', '🐸 Memer'], ['shayar', '✍️ Shayar'],
  ['aashiq', '🥀 Aashiq'], ['bewafa', '🗡️ Bewafa'], ['wafa', '🌹 Wafadar'],
  ['jaan', '💓 Jaanu'], ['paglu', '🤪 Paglu'], ['heroine', '💃 Heroine'],
  ['don', '🕶️ Don'], ['police', '🚓 Police'], ['chor', '🥷 Chor'],
  ['sasta', '🏷️ Sasta Nasha'], ['mehnga', '💎 Mehnga Shauk'], ['overthinker', '🤯 Overthinker'],
  ['chill', '🧊 Chill Pill'], ['hyper', '⚡ Hyper Active'], ['calm', '🧘 Pur-Sukoon'],
  ['bossy', '👔 Bossy'], ['helpful', '🤲 Madadgar'], ['selfish', '🐍 Matlabi'],
  ['pure', '🕊️ Paak Saaf'], ['naughty', '😈 Shararti'], ['mature', '🧔 Mature'],
  ['childish', '👶 Bachpana'], ['stylish', '👗 Stylish'], ['simple', '👕 Sada'],
  ['lucky2', '🎰 Jackpot Luck'], ['magnet', '🧲 Paisa Magnet'], ['heartbreaker', '💔 Heartbreaker']
];

for (const [mCmd, mTitle] of funMeters) {
  cmd(mCmd, 'Fun', `${mTitle} check`, (c) => {
    const target = c.text || 'Tum';
    const pct = Math.floor(Math.random() * 101);
    const bar = '█'.repeat(Math.floor(pct / 10)) + '░'.repeat(10 - Math.floor(pct / 10));
    c.reply(`📊 *${mTitle}*\n👤 *Target:* ${target}\n📈 *Result:* *${pct}%*\n[${bar}]`);
  });
}

// ==========================================
// 2. 110+ INTERACTIVE ROLEPLAY & ACTION COMMANDS
// ==========================================
const funActions = [
  ['slap', 'ne zor dar thappar mara 👋💥'], ['hug', 'ne pyar se gale lagaya 🤗❤️'],
  ['kiss', 'ne pyari si kiss di 😘💋'], ['kick', 'ne zor se laat mari 🦵💨'],
  ['punch', 'ne mukka mara 👊💫'], ['bite', 'ne kaat liya 😬🦷'],
  ['pat', 'ne sar par pyar se hath phera 🥰✋'], ['poke', 'ne ungli ki 👉😆'],
  ['tickle', 'ne gudgudi ki 🤣🪶'], ['kill', 'ne khatam kar diya 🔪☠️'],
  ['revive', 'ne zinda kar diya ✨💖'], ['marry', 'ne shadi kar li 💍👰🤵'],
  ['talaq', 'ne talaq de di 💔📜'], ['propose', 'ne propose kiya 🌹💍'],
  ['reject', 'ne reject kar diya 🚫😭'], ['bonk', 'ne sar par danda mara 🏏💥'],
  ['yeet', 'ne utha kar door phenk diya 🚀😂'], ['lick', 'ne chaat liya 👅😳'],
  ['cuddle', 'ne chipak kar pyar kiya 🫂💕'], ['highfive', 'ne high-five diya 🙌🔥'],
  ['wink', 'ne aankh mari 😉✨'], ['blush', 'ko dekh kar sharma gaya 😊🌸'],
  ['cry', 'ki wajah se ro pada 😭💧'], ['laugh', 'par zor zor se hansa 😂🤣'],
  ['dance', 'ke sath dance kiya 💃🕺'], ['sing', 'ke liye gaana gaya 🎤🎶'],
  ['cook', 'ke liye biryani banayi 🍛👨‍🍳'], ['feed', 'ko khana khilaya 🍕😋'],
  ['gift', 'ko mehnga gift diya 🎁💎'], ['beizzati', 'ki jam kar beizzati ki 🔥💀'],
  ['bless', 'ko dua di 🤲✨'], ['curse', 'par jaadu kar diya 🔮👻'],
  ['arrest', 'ko hathkadi laga di 🚓⛓️'], ['bail', 'ki zamanat karwa di ⚖️🆓'],
  ['shoot', 'par goli chala di 🔫💥'], ['save', 'ki jaan bacha li 🦸‍♂️🛡️'],
  ['hack', 'ka mobile hack kar liya 💻🔓'], ['dhamki', 'ko group se nikalne ki dhamki di 🔨😤'],
  ['salute', 'ko salute kiya 🫡🇵🇰'], ['bow', 'ke samne jhuk gaya 🙇‍♂️👑'],
  ['chase', 'ke peeche bhaga 🏃‍♂️💨'], ['hide', 'se chup gaya 🙈🌳'],
  ['stare', 'ko ghoor kar dekha 👀😐'], ['ignore', 'ko mukammal ignore kiya 🚶‍♂️💨'],
  ['block', 'ko block kar diya 📵🚫'], ['unblock', 'ko unblock kar diya 📲✅'],
  ['secretmsg', 'ko secret message bheja 💌🤫'],
  ['flirtwith', 'ke sath flirt kiya 😏🌹'], ['date', 'ko date par le gaya 🕯️🍽️'],
  ['breakup', 'se breakup kar liya 💔🚶'], ['patchup', 'se sulah kar li ❤️‍🩹🤝'],
  ['carry', 'ko god mein utha liya 💪😆'], ['throw', 'ko paani mein phenk diya 🌊💦'],
  ['splash', 'par paani daal diya 🪣💧'], ['freeze', 'ko baraf bana diya 🥶🧊'],
  ['burn', 'ko aag laga di 🔥🚒'], ['shock', 'ko bijli ka jhatka diya ⚡😱'],
  ['heal', 'ka ilaj kar diya 🩺💊'], ['poison', 'ko zeher pila diya 🧪☠️'],
  ['hypnotize', 'ko vash mein kar liya 🌀😵‍💫'], ['scare', 'ko dara diya 👻😱'],
  ['cheer', 'ka hosla badhaya 📣🎉'], ['clapfor', 'ke liye taliyan bajayin 👏🌟'],
  ['award', 'ko Oscar award diya 🏆🎬'], ['crownme', 'ko taj pehnaya 👑✨'],
  ['respectme', 'ko full izzat di 🫡🔥'], ['praise', 'ki tareefon ke pul bandh diye 🌟💬'],
  ['insult', 'ko zaleel kar diya 🤡📉'], ['troll', 'ko troll kar diya 🧌😂'],
  ['prank', 'ke sath prank kiya 🎭🤣'], ['scam', 'ko choona laga diya 💸🏃'],
  ['rob', 'ka batwa chura liya 👛🥷'], ['pay', 'ko 1 Crore rupay diye 💵🤑'],
  ['beg', 'se bheek maangi 🙏🪙'], ['lecture', 'ko lamba bhashan diya 📖🥱'],
  ['sleepwith', 'ke sath so gaya 😴🛏️'], ['wake', 'ko neend se jagaya ⏰📢'],
  ['pilao', 'ko coffee pilayi ☕🤎'], ['chaipilao', 'ko kadak chai pilayi 🫖🔥'],
  ['party', 'ke sath party ki 🥳🎊'], ['travel', 'ke sath ghoomne gaya ✈️🌍'],
  ['push', 'ko dhakka de diya 🖐️😂'], ['pull', 'ko apni taraf kheencha 🪢😆'],
  ['hugtight', 'ko zor se jhappi di 🫂💖'], ['kidnap', 'ko aghwa kar liya 🚐🥷'],
  ['rescue', 'ko bachaya 🚁🦸'], ['challenge', 'ko khula challenge diya ⚔️🔥'],
  ['defeat', 'ko hara diya 🏆😎'], ['surrender', 'ke samne haar maan li 🏳️😅'],
  ['apologize', 'se maafi maangi 🙏😔'], ['forgive', 'ko maaf kar diya 💖😇'],
  ['tease', 'ko tang kiya 😜👉'], ['annoy', 'ka dimagh kha liya 🤯🗣️'],
  ['support', 'ka sath diya 🤝💪'], ['betray', 'ko dhoka de diya 🗡️💔'],
  ['trust', 'par bharosa kiya 🌟🤝'], ['doubt', 'par shak kiya 🤨🔍'],
  ['marryme', 'se shadi ki baat pakki ki 💍🎉'], ['giftcar', 'ko Lamborghini gift ki 🏎️🎁'],
  ['giveflower', 'ko gulab ka phool diya 🌹😊'], ['throwshoe', 'ko chappal phenk kar mari 🩴💨']
];

for (const [aCmd, aText] of funActions) {
  cmd(aCmd, 'Fun', `Action: ${aCmd}`, (c) => {
    const target = c.text || 'Apne aap';
    c.reply(`🎭 *${c.pushName || 'User'}* ${aText} *${target}* ko!`);
  });
}

// ==========================================
// 3. 60+ MINI-GAMES, SHAYARI, RIDDLES & RANDOMIZERS
// ==========================================
const extraGames = {
  lottery: () => `🎟️ Lottery Number: *${Math.floor(100000 + Math.random() * 900000)}* — ${Math.random() > 0.5 ? 'Jeet Gaye! 💰' : 'Haar Gaye! 😢'}`,
  spin: () => `🎡 Wheel Ruka: *${['1000 Coins 💰', 'Zero ❌', 'Jackpot 🏆', 'Ek aur spin 🔄', 'Beizzati 🤡', 'VIP Status 👑'][Math.floor(Math.random() * 6)]}*`,
  card: () => `🃏 Tumhara Card: *${['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'][Math.floor(Math.random() * 13)]} of ${['♠️', '♥️', '♦️', '♣️'][Math.floor(Math.random() * 4)]}*`,
  roulette: () => `🔫 Russian Roulette: *${Math.random() > 0.35 ? '*Click* Bach gaye! 😅' : '*BANG!* Tum maare gaye! 💀'}*`,
  rpsls: () => `🖖 Bot ne chuna: *${['Rock 🪨', 'Paper 📄', 'Scissors ✂️', 'Lizard 🦎', 'Spock 🖖'][Math.floor(Math.random() * 5)]}*`,
  toss: () => `🏏 Toss Result: *${Math.random() > 0.5 ? 'Bat First 🏏' : 'Bowl First ⚾'}*`,
  cricket: () => `🏏 Shot Result: *${['SIX! 6️⃣🔥', 'FOUR! 4️⃣👏', 'OUT! Bold! 💀', '1 Run 🏃', 'Dot Ball ⚪', 'Catch Out! 👐'][Math.floor(Math.random() * 6)]}*`,
football: () => `⚽ Penalty Kick: *${['GOOOAAAL! 🥅🔥', 'Keeper ne rok liya! 🧤', 'Ball bahar chali gayi! ❌'][Math.floor(Math.random() * 3)]}*`,
treasure: () => `🗺️ Khazana Khola: *${['Heere Jawaharat 💎', 'Khali Dabba 📦', 'Purana Joota 👟', 'Sone Ke Sikke 🪙'][Math.floor(Math.random() * 4)]}*`,
future: () => `🔮 Tumhara Mustaqbil: *${['Crorepati banoge 💰', 'World tour karoge ✈️', 'Jald shadi hogi 💍', 'Ek bada business khologe 🏢', 'Mashhoor star banoge 🌟'][Math.floor(Math.random() * 5)]}*`,
pastlife: () => `⏳ Pichle Janam Mein Tum: *${['Badshah the 👑', 'Chai wale the ☕', 'Sher the 🦁', 'Pirate the 🏴‍☠️', 'Scientist the 🧪'][Math.floor(Math.random() * 5)]}*`,
superpower: () => `🦸 Tumhari Superpower: *${['Gayab hona 👻', 'Udna 🦅', 'Mind reading 🧠', 'Time travel ⏰', 'Laser eyes 👀🔥'][Math.floor(Math.random() * 5)]}*`,
spiritanimal: () => `🐾 Tumhara Spirit Animal: *${['Sher 🦁', 'Bhediya 🐺', 'Ullu 🦉', 'Panda 🐼', 'Cheetah 🐆', 'Kachua 🐢'][Math.floor(Math.random() * 6)]}*`,
zodiacluck: () => `♈ Aaj Ki Kismat: *${['Bahut Achi 🌟', 'Paisa Aayega 💵', 'Safar Hoga 🚗', 'Kisi Se Mulaqat Hogi ❤️', 'Aaram Karo 😴'][Math.floor(Math.random() * 5)]}*`,
extremedare: () => `🔥 Extreme Dare: *${['Apni gallery ki 5th photo bhejo', 'Apne crush ko I Love You likho', 'Group ka naam 1 ghante ke liye badlo', 'Apni voice mein Bakri ki awaz nikalo'][Math.floor(Math.random() * 4)]}*`,
deeptruth: () => `🤫 Deep Truth: *${['Kya kabhi kisi ka dil toda hai?', 'Sab se bada raaz kya hai?', 'Kisse sab se zyada nafrat karte ho?', 'Pehla pyar kaun tha?'][Math.floor(Math.random() * 4)]}*`,
shayari: () => `✍️ *Shayari:*\n_${['Woh kehte hain ke hum unhe yaad nahi karte,\nUnhe kya pata ke hum unhe bhoolte hi kab hain.', 'Waqt ne dikha di sab ki auqat,\nWarna hum bhi sab ko apna samajhte the.', 'Chai ki pyali aur teri yaad,\nDono hi dil ko sukoon deti hain.'][Math.floor(Math.random() * 3)]}_`,
sadshayari: () => `🥀 *Sad Shayari:*\n_${['Dil ke armaan aansuon mein beh gaye,\nHum wafa karke bhi tanha reh gaye.', 'Kisi ko itna bhi mat chaho ke baad mein rona pade,\nKyunki yeh duniya matlab ki hai.'][Math.floor(Math.random() * 2)]}_`,
loveshayari: () => `❤️ *Love Shayari:*\n_${['Teri muskurahat meri pehchan hai,\nTeri khushi meri jaan hai.', 'Har pal tera hi khayal rehta hai,\nDil mein bas tera hi sawal rehta hai.'][Math.floor(Math.random() * 2)]}_`,
attitudeshayari: () => `😎 *Attitude Shayari:*\n_${['Hum woh nahi jo bheed mein kho jayein,\nHum woh hain jahan khade hon line wahan se shuru ho.', 'Apni auqat mein rehna seekho,\nWarna hum bigde toh tum sambhal nahi paoge.'][Math.floor(Math.random() * 2)]}_`,
urdujoke: () => `😂 *Desi Joke:*\n${['Biwi: Suno ji, agar main kho gayi toh kya karoge?\nShohar: Akhbar mein ishtihar dunga!\nBiwi: Kya likhoge?\nShohar: "Jisko mile uski!" 🤣', 'Teacher: Pappu batao bijli kahan se aati hai?\nPappu: Mamu ke ghar se!\nTeacher: Woh kaise?\nPappu: Jab bhi light jati hai Abbu kehte hain "Saalon ne phir kaat di!" 😂'][Math.floor(Math.random() * 2)]}`,
pathanjoke: () => `🤣 *Funny Joke:*\nDoctor: Aapko aaram ki zaroorat hai, yeh neend ki goliyan le jayein.\nMareez: Kab khani hain?\nDoctor: Khani nahi hain, apni biwi ko khilani hain! 😂`,
riddle: () => `🧩 *Paheli:*\n${['Woh kya hai jo barish mein neeche aati hai par kabhi upar nahi jati? (Jawab: Barish)', 'Woh kaunsi cheez hai jo tootne ke baad hi kaam aati hai? (Jawab: Anda 🥚)', 'Woh kya hai jiske paas sar aur dum hai par jism nahi? (Jawab: Sikka 🪙)'][Math.floor(Math.random() * 3)]}`,
emoji: () => `🎲 Random Emoji: *${['😂', '🔥', '💀', '👑', '🤡', '🥺', '🗿', '🚀', '💖', '🦄', '🍕', '🎉'][Math.floor(Math.random() * 12)]}*`,
color: () => `🎨 Lucky Color: *${['Red ❤️', 'Blue 💙', 'Black 🖤', 'Gold 💛', 'Purple 💜', 'Green 💚'][Math.floor(Math.random() * 6)]}*`,
luckynumber: () => `🔢 Lucky Number: *${Math.floor(Math.random() * 100) + 1}*`,
country: () => `🌍 Next Trip: *${['Turkey 🇹🇷', 'Dubai 🇦🇪', 'Switzerland 🇨🇭', 'Japan 🇯🇵', 'Maldives 🇲🇻', 'Saudi Arabia 🇸🇦'][Math.floor(Math.random() * 6)]}*`,
food: () => `🍽️ Aaj Kya Khao: *${['Chicken Biryani 🍛', 'Zinger Burger 🍔', 'Pepperoni Pizza 🍕', 'Karahi Gosht 🥘', 'Momos 🥟', 'Ice Cream 🍨'][Math.floor(Math.random() * 6)]}*`,
movie_suggestion: () => `🎬 Movie Suggestion: *${['Inception', 'Interstellar', '3 Idiots', 'Jawan', 'Avengers: Endgame', 'KGF Chapter 2'][Math.floor(Math.random() * 6)]}*`,

mentalage: () => `🎂 Mental Age: *${Math.floor(Math.random() * 85) + 5} Saal*`,
height: () => `📏 Virtual Height: *${Math.floor(Math.random() * 3) + 4} feet ${Math.floor(Math.random() * 12)} inches*`,
weight: () => `⚖️ Virtual Weight: *${Math.floor(Math.random() * 80) + 40} kg*`,
salary: () => `💵 Future Salary: *$${Math.floor(Math.random() * 95000) + 5000} / month*`,
kids: () => `👶 Future Kids: *${Math.floor(Math.random() * 7)} Bacche*`,
cars: () => `🏎️ Dream Car: *${['Lamborghini', 'Ferrari', 'G-Wagon', 'Civic', 'Fortuner', 'Bugatti'][Math.floor(Math.random() * 6)]}*`,
phone: () => `📱 Next Phone: *${['iPhone 17 Pro Max', 'Samsung S26 Ultra', 'Nokia 3310 😂', 'Pixel 10 Pro'][Math.floor(Math.random() * 4)]}*`,
job: () => `💼 Future Job: *${['CEO', 'Software Engineer', 'Doctor', 'YouTuber', 'Chai Wala', 'Pilot'][Math.floor(Math.random() * 6)]}*`,
enemy: () => `⚔️ Sab Se Bada Dushman: *${['Neend 😴', 'Mobile Battery 🪫', 'Slow WiFi 📶', 'Monday Morning 📅', 'Khali Jeb 💸'][Math.floor(Math.random() * 5)]}*`,
weapon: () => `🗡️ Tumhara Hathyar: *${['Ammi Ki Chappal 🩴', 'Keyboard ⌨️', 'Talwar ⚔️', 'Belan 🥖', 'Sarcasm 😏'][Math.floor(Math.random() * 5)]}*`,
mood: () => `🎭 Current Mood: *${['Happy 😊', 'Sad 😢', 'Angry 😡', 'Sleepy 😴', 'Hungry 🍔', 'Romantic ❤️'][Math.floor(Math.random() * 6)]}*`,
battery: () => `🔋 Energy Level: *${Math.floor(Math.random() * 100) + 1}%*`,
wifi: () => `📶 Dimagh Ka WiFi: *${['Connected ✅', 'No Internet ❌', 'Buffering... ⏳', '5G Full Speed 🚀'][Math.floor(Math.random() * 4)]}*`,
virus: () => `🦠 Virus Scan: *${['Clean ✅', 'Pyar Ka Virus Mila ❤️', 'Susti Ka Virus 😴', 'Pagalpan Detected 🤪'][Math.floor(Math.random() * 4)]}*`,
iq2: () => `🧠 Hidden IQ: *${Math.floor(Math.random() * 200) + 10}*`,
crushname: () => `💘 Tumhare Crush Ka Pehla Harf: *${'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[Math.floor(Math.random() * 26)]}*`,
soulmate: () => `💍 Tumhara Soulmate Milega: *${['2026 mein', '2027 mein', 'Agle mahine', 'Shadi mein', 'Online game mein'][Math.floor(Math.random() * 5)]}*`,
bestfriend: () => `🤝 Best Friend Vibe: *${['100% Real', 'Chai Partner', 'Crime Partner', 'Bakwas Partner'][Math.floor(Math.random() * 4)]}*`,
horror: () => `👻 *Horror Story:*\nRaat ke 3 baje jab tumne paani peene ke liye aankh kholi, toh dekha tumhara mobile khud-ba-khud kisi ko type kar raha tha... 😱`,
motivation: () => `🔥 *Motivation:*\nUtho, mehnat karo, aur itna kamao ke apne parents ke har khwab ko poora kar sako! 💪✨`,
proverb: () => `📜 *Kahawat:*\n_${['Naach na jaane aangan tedha.', 'Aasman se gira khajoor mein atka.', 'Jiski lathi uski bhains.', 'Chor ki daadhi mein tinka.'][Math.floor(Math.random() * 4)]}_`,
tongue: () => `👅 *Tongue Twister:*\nTez bol kar dikhao: *"Kacha papad pakka papad"* 5 baar! 😂`,
dare3: () => `🎯 *Group Dare:*\nIs message ke neeche jo sab se pehle reply karega, usay group ka sab se cute member maana jayega! 🥰`,
ludo: () => `🎲 Ludo Dice: *${Math.floor(Math.random() * 6) + 1}* ${Math.random() > 0.8 ? '(Chhakka! 6️⃣🔥)' : ''}`,
pubg: () => `🪂 PUBG Drop Location: *${['Pochinki', 'Georgopol', 'School', 'Military Base', 'Rozhok', 'Bootcamp'][Math.floor(Math.random() * 6)]}*`,
freefire: () => `🔥 Free Fire Drop: *${['Peak', 'Clock Tower', 'Bimasakti', 'Factory', 'Mill', 'Pochinok'][Math.floor(Math.random() * 6)]}*`,
minecraft: () => `⛏️ Minecraft Loot: *${['Diamonds 💎', 'Netherite Ingot 🖤', 'Creeper Blast 💥', 'Golden Apple 🍎', 'Dirt Block 🟫'][Math.floor(Math.random() * 5)]}*`,
gta: () => `🚔 GTA Wanted Level: *${'⭐'.repeat(Math.floor(Math.random() * 5) + 1)}*`,
anime: () => `⛩️ Tumhara Anime Character: *${['Naruto Uzumaki', 'Goku', 'Luffy', 'Gojo Satoru', 'Itachi Uchiha', 'Levi Ackerman'][Math.floor(Math.random() * 6)]}*`,
superhero: () => `🦸‍♂️ Tumhara Superhero: *${['Iron Man', 'Spider-Man', 'Batman', 'Superman', 'Thor', 'Hulk'][Math.floor(Math.random() * 6)]}*`,
pokemon: () => `⚡ Tumhara Pokemon: *${['Pikachu', 'Charizard', 'Bulbasaur', 'Squirtle', 'Mewtwo', 'Gengar'][Math.floor(Math.random() * 6)]}*`
};
for (const [egCmd, egFn] of Object.entries(extraGames)) {
cmd(egCmd, 'Fun', 'Fun: ' + egCmd, (c) => c.reply(egFn()));
}



const loadOrder = ["AI_Assistant", "text.js", "text_extra.js", "knowledge.js", "islamic.js", "Group", "Sticker_Emoji"];
const loaded = new Set();
const loadItem = (fullPath) => {
  if (!fs.existsSync(fullPath) || loaded.has(fullPath)) return;
  loaded.add(fullPath);
  if (fs.statSync(fullPath).isDirectory()) {
    for (const f of fs.readdirSync(fullPath)) loadItem(path.join(fullPath, f));
  } else if (fullPath.endsWith(".js")) {
    try {
      require(fullPath)({ cmd, db, saveDb, config, all, started, num, crypto });
    } catch (e) {
      console.log("⚠️ Error loading", fullPath, e.message);
    }
  }
};
for (const item of loadOrder) loadItem(path.join(__dirname, "commands", item));
loadItem(path.join(__dirname, "commands"));

cmd('call', 'Fun', 'Call', c => c.reply('ringing .....'));


cmd('del', 'General', 'Reply kiye gaye message ko delete karein', async (c) => {
  const m = c.msg || c.m;
  const msgObj = m?.message || {};
  const inner = msgObj.extendedTextMessage || msgObj.imageMessage || msgObj.videoMessage || msgObj.audioMessage || msgObj.stickerMessage || msgObj.documentMessage || {};
  const ctx = inner.contextInfo;
  if (!ctx?.stanzaId) return c.reply('❌ Jis message ko delete karna hai usay reply karke .del likhein!');
  const botJid = (c.sock?.user?.id || '').split(':')[0] + '@s.whatsapp.net';
  const isFromMe = !ctx.participant || ctx.participant === botJid;
  const key = { remoteJid: c.from, fromMe: isFromMe, id: ctx.stanzaId };
  if (ctx.participant) key.participant = ctx.participant;
  await c.sock.sendMessage(c.from, { delete: key });
  try { await c.sock.sendMessage(c.from, { delete: m.key }); } catch {}
});


cmd("clearchat_old", "General", "Poori chat history ek click mein clear karein", async (c) => {
  try {
    const m = c.msg || c.m;
    await c.sock.chatModify({
      delete: true,
      lastMessages: [{ key: m.key, messageTimestamp: m.messageTimestamp }]
    }, c.from);
    await c.sock.sendMessage(c.from, { text: "✅ *Chat Clear Ho Gayi!* (Aapke WhatsApp se poori chat history saaf kar di gayi hai)" });
  } catch (e) {
    await c.reply("❌ Chat clear error: " + e.message);
  }
});

// Voice Note / Audio Transcription (Mention karke .transcript likhein)
const runTranscript = async (c) => {
  try {
    const m = c.msg?.message?.ephemeralMessage?.message || c.msg?.message || {};
    const quoted = m.extendedTextMessage?.contextInfo?.quotedMessage;
    const targetMsg = quoted?.ephemeralMessage?.message || quoted || m;
    const audioMsg = targetMsg.audioMessage;

    if (!audioMsg) {
      return c.reply("🎙️ Kisi bhi *Voice Note* ya *Audio* ko mention (reply) karke *.transcript* likhein!");
    }

    if (!fs.existsSync("./temp")) fs.mkdirSync("./temp", { recursive: true });
    const { downloadContentFromMessage } = require("@whiskeysockets/baileys");
    const { execFileSync } = require("child_process");
    const path = require("path");

    const stream = await downloadContentFromMessage(audioMsg, "audio");
    const chunks = [];
    for await (const chunk of stream) chunks.push(chunk);
    const rawBuf = Buffer.concat(chunks);

    const id = Date.now() + "_" + Math.floor(Math.random() * 1000);
    const inFile = path.join("./temp", "in_" + id + ".ogg");
    const outFile = path.join("./temp", "out_" + id + ".wav");
    fs.writeFileSync(inFile, rawBuf);

    let sendFile = inFile;
    let sendBuf = rawBuf;
    let sendMime = "audio/ogg";
    let sendExt = "ogg";

    try {
      execFileSync("ffmpeg", ["-y", "-i", inFile, "-ar", "16000", "-ac", "1", outFile], { stdio: "ignore" });
      if (fs.existsSync(outFile) && fs.statSync(outFile).size > 100) {
        sendFile = outFile;
        sendBuf = fs.readFileSync(outFile);
        sendMime = "audio/wav";
        sendExt = "wav";
      }
    } catch {}

    let transcriptText = "";

    // 1. Try Groq API agar valid key ho
    const apiKey = fs.existsSync("./groq.key") ? fs.readFileSync("./groq.key", "utf8").trim() : "";
    if (apiKey.startsWith("gsk_")) {
      try {
        const rawOut = execFileSync("curl", [
          "-s", "-m", "15", "-X", "POST",
          "https://groq.com",
          "-H", "Authorization: Bearer " + apiKey,
          "-F", "file=@" + sendFile,
          "-F", "model=whisper-large-v3-turbo"
        ], { encoding: "utf8" });
        const j = JSON.parse(rawOut);
        if (j.text) transcriptText = j.text.trim();
      } catch {}
    }

    // 2. Free Fallback: Pollinations OpenAI-Audio (Bina kisi API key ke chalta hai!)
    if (!transcriptText) {
      try {
        const b64 = sendBuf.toString("base64");
        const res = await fetch("https://pollinations.ai", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            model: "openai-audio",
            messages: [
              {
                role: "user",
                content: [
                  { type: "text", text: "Transcribe this audio word-for-word in its original spoken language (Urdu, Hindi, English, etc.). Only output the exact transcript, nothing else." },
                  { type: "input_audio", input_audio: { data: b64, format: sendExt } }
                ]
              }
            ]
          })
        });
        const j = await res.json();
        const txt = j?.choices?.[0]?.message?.content;
        if (txt && txt.trim().length > 1) transcriptText = txt.trim();
      } catch {}
    }

    try { fs.unlinkSync(inFile); } catch {}
    try { fs.unlinkSync(outFile); } catch {}

    if (!transcriptText) {
      return c.reply("❌ Voice transcribe nahi ho saki. Thodi der baad try karein ya https://groq.com se nayi key groq.key mein dalein.");
    }

    await c.reply("📝 *Voice Transcript:*\n\n" + transcriptText);
  } catch (e) {
    await c.reply("❌ Error: " + e.message);
  }
};

// cmd("transcript", "Tools", "Kisi bhi voice note ko mention karke text mein badlein", runTranscript);
cmd("transcribe", "Tools", "Voice message ko text mein likhein", runTranscript);
cmd("stt", "Tools", "Speech to text (Voice transcript)", runTranscript);


cmd("setname", "General", "Kisi ka naam save karein (.setname Ali Hamza)", async (c) => {
  const fs = require("fs");
  const newName = (c.text || "").trim();
  if (!newName) return c.reply("❌ Naam bhi likhein! Misal: *.setname Ali Hamza*");

  const m = c.msg || c.m;
  const ctxInfo = m?.message?.extendedTextMessage?.contextInfo || {};
  const targetJid = ctxInfo.mentionedJid?.[0] || ctxInfo.participant || (!c.isGroup ? c.from : "");
  if (!targetJid) return c.reply("❌ Kisi ko *mention* ya *reply* karke likhein: *.setname Ali Hamza*");

  const key = num(targetJid) || targetJid;
  if (!global._savedContacts) {
    try { global._savedContacts = JSON.parse(fs.readFileSync("./saved_contacts.json", "utf8")); } catch { global._savedContacts = {}; }
  }
  if (!global._savedContacts[key]) global._savedContacts[key] = {};
  global._savedContacts[key].name = newName;
  fs.writeFileSync("./saved_contacts.json", JSON.stringify(global._savedContacts, null, 2));

  if (global._msgCounts?.[c.from]?.[key]) {
    global._msgCounts[c.from][key].name = newName;
    fs.writeFileSync("./msg_counts.json", JSON.stringify(global._msgCounts, null, 2));
  }
  await c.reply(`✅ Naam save ho gaya: *${newName}* (+${key})`);
});

cmd("msgcount", "General", "Full designed message count (.msgcount)", async (c) => {
  try {
    const fs = require("fs");
    let data = global._msgCounts;
    if (!data) {
      try { data = JSON.parse(fs.readFileSync("./msg_counts.json", "utf8")); } catch { data = {}; }
    }
    let contacts = global._savedContacts;
    if (!contacts) {
      try { contacts = JSON.parse(fs.readFileSync("./saved_contacts.json", "utf8")); } catch { contacts = {}; }
    }

    const chatData = data[c.from] || {};
    const entries = Object.entries(chatData);
    if (!entries.length) {
      return c.reply("📊 Is chat mein abhi tak koi message count record nahi hua.");
    }

    entries.sort((a, b) => b[1].count - a[1].count);
    const totalMsgs = entries.reduce((sum, [, v]) => sum + v.count, 0);

    const now = new Date();
    const dateStr = now.toLocaleDateString("en-PK", { timeZone: "Asia/Karachi", day: "2-digit", month: "short", year: "numeric" });
    const timeStr = now.toLocaleTimeString("en-PK", { timeZone: "Asia/Karachi", hour: "2-digit", minute: "2-digit", hour12: true });

    let listText = "";
    entries.forEach(([key, info], i) => {
      const medal = i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `🔹 #${i + 1}`;
      const cEntry = contacts[key] || {};
      const realNum = cEntry.phone || key;
      const phoneEntry = contacts[realNum] || {};
      const savedName = phoneEntry.name || cEntry.name || info.name || "Unknown User";
      const pct = totalMsgs > 0 ? Math.round((info.count / totalMsgs) * 100) : 0;
      listText += `${medal} *${savedName}*
   📞 +${realNum} • 💬 *${info.count}* msgs (${pct}%)\n`;
    });

    const title = c.isGroup ? "𝐆𝐑𝐎𝐔𝐏 𝐌𝐄𝐒𝐒𝐀𝐆𝐄 𝐑𝐄𝐏𝐎𝐑𝐓" : "𝐂𝐇𝐀𝐓 𝐌𝐄𝐒𝐒𝐀𝐆𝐄 𝐑𝐄𝐏𝐎𝐑𝐓";
    const msgOut = `┏━━━━━━━━━━━━━━━━━━┓
  👑 *𝐒𝐇𝐀𝐇𝐖𝐀𝐈𝐙-𝐌𝐃 𝐁𝐎𝐓* 👑
┗━━━━━━━━━━━━━━━━━━┛

╭─「 📊 *${title}* 」─╮
│ 💬 *𝐓𝐨𝐭𝐚𝐥 𝐌𝐞𝐬𝐬𝐚𝐠𝐞𝐬:* ${totalMsgs}
│ 📅 *𝐃𝐚𝐭𝐞:* ${dateStr}
│ 🕒 *𝐓𝐢𝐦𝐞:* ${timeStr}
╰──────────────────╯

╭─「 🏆 *𝐌𝐄𝐌𝐁𝐄𝐑𝐒 𝐑𝐀𝐍𝐊𝐈𝐍𝐆* 」─╮
${listText.trim()}
╰──────────────────╯

╭─「 👑 *𝐎𝐖𝐍𝐄𝐑 𝐈𝐍𝐅𝐎* 」─╮
│ 👤 👑 *𝐒𝐇𝐀𝐇𝐖𝐀𝐈𝐙 𝐁𝐇𝐀𝐈* 👑
│ 📞 +923153064231
│ 📞 +923711951785
╰──────────────────╯`;

    await c.reply(msgOut);
  } catch (e) {
    await c.reply("⚠️ Error: " + e.message);
  }
}, { aliases: ["mcount", "messages"] });

cmd("resetcount", "General", "Is chat ka message count zero karein (.resetcount / .resetmsg / .resetmessage)", async (c) => {
  if (c.isGroup && !c.isAdmin && !c.isOwner) {
    return c.reply("⛔ Ye command sirf Group Admin ya Owner ke liye hai.");
  }
  const fs = require("fs");
  if (!global._msgCounts) global._msgCounts = {};
  global._msgCounts[c.from] = {};
  fs.writeFileSync("./msg_counts.json", JSON.stringify(global._msgCounts, null, 2));

  const now = new Date();
  const dateStr = now.toLocaleDateString("en-PK", {
    timeZone: "Asia/Karachi",
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
  const timeStr = now.toLocaleTimeString("en-PK", {
    timeZone: "Asia/Karachi",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true
  });

  const styledMsg = `┏━━━━━━━━━━━━━━━━━━┓
  👑 *𝐒𝐇𝐀𝐇𝐖𝐀𝐈𝐙-𝐌𝐃 𝐁𝐎𝐓* 👑
┗━━━━━━━━━━━━━━━━━━┛

╭─「 🔄 *𝐂𝐎𝐔𝐍𝐓𝐄𝐑 𝐑𝐄𝐒𝐄𝐓* 」─╮
│ ✅ *𝐌𝐞𝐬𝐬𝐚𝐠𝐞 𝐂𝐨𝐮𝐧𝐭:* 0 (Zero)
│ 📊 *𝐒𝐭𝐚𝐭𝐮𝐬:* Fresh Start Ready
│ 📅 *𝐃𝐚𝐭𝐞:* ${dateStr}
│ 🕒 *𝐓𝐢𝐦𝐞:* ${timeStr}
╰──────────────────╯

╭─「 👑 *𝐎𝐖𝐍𝐄𝐑 𝐈𝐍𝐅𝐎* 」─╮
│ 👤 👑 *𝐒𝐇𝐀𝐇𝐖𝐀𝐈𝐙 𝐁𝐇𝐀𝐈* 👑
│ 📞 +923153064231
│ 📞 +923711951785
╰──────────────────╯`;

  await c.reply(styledMsg);
}, { aliases: ["resetmsg", "resetmessage"] });

module.exports = { registry, all, db, saveDb, num };


// === ANTI-DELETE & UNIVERSAL QR COMMANDS ===
const _addAD = (name) => cmd(name, "Tools", "Delete hone wale messages ko recover karein (.antidelete on / off)", async (c) => {
  const ad = require("./antidelete_core");
  ad.attachAntiDelete(c.sock);
  const sub = (c.text || (c.args || []).join(" ") || "").trim().toLowerCase();
  if (sub === "on") {
    ad.setEnabled(true);
    return c.reply("✅ *Anti-Delete ON* ho gaya hai! Ab delete hone wale messages, photos, videos aur stickers aap ke DM mein aayenge.");
  } else if (sub === "off") {
    ad.setEnabled(false);
    return c.reply("❌ *Anti-Delete OFF* kar diya gaya hai.");
  } else {
    return c.reply(`🛡️ *Anti-Delete Status:* ${ad.isEnabled() ? "ON ✅" : "OFF ❌"}\n\n• *.antidelete on* (ya *.del on*)\n• *.antidelete off* (ya *.del off*)`);
  }
});
_addAD("antidelete");
_addAD("ad");

const _addQR = (name) => cmd(name, "Tools", "Text, link, number, photo, video ya sticker ka QR code banayein", async (c) => {
  try {
    const QRCode = require("qrcode");
    const axios = require("axios");
    const FormData = require("form-data");
    const { downloadContentFromMessage } = require("@whiskeysockets/baileys");

    const m = c.msg || c.m;
    const msgObj = m?.message || {};
    const inner = msgObj.extendedTextMessage || msgObj.imageMessage || msgObj.videoMessage || msgObj.audioMessage || msgObj.stickerMessage || msgObj.documentMessage || {};
    const quoted = inner.contextInfo?.quotedMessage;

    let qrData = (c.text || (c.args || []).join(" ") || "").trim();

    if (/^\+?\d{10,15}$/.test(qrData.replace(/[\s-]/g, ""))) {
      qrData = "tel:" + qrData.replace(/[\s-]/g, "");
    }

    if (!qrData && quoted) {
      const qType = Object.keys(quoted)[0];
      const mediaMap = {
        imageMessage: ["image", "jpg"],
        videoMessage: ["video", "mp4"],
        stickerMessage: ["sticker", "webp"],
        audioMessage: ["audio", "mp3"],
        documentMessage: ["document", "bin"]
      };

      if (mediaMap[qType]) {
        await c.reply("⏳ Media upload karke QR code banaya ja raha hai...");
        const [mType, ext] = mediaMap[qType];
        const stream = await downloadContentFromMessage(quoted[qType], mType);
        let buffer = Buffer.from([]);
        for await (const chunk of stream) buffer = Buffer.concat([buffer, chunk]);

        const form = new FormData();
        form.append("reqtype", "fileupload");
        form.append("fileToUpload", buffer, { filename: "file." + ext });
        const up = await axios.post("https://catbox.moe", form, { headers: form.getHeaders(), timeout: 30000 });
        qrData = up.data.trim();
      } else if (quoted.conversation || quoted.extendedTextMessage?.text) {
        qrData = quoted.conversation || quoted.extendedTextMessage.text;
      }
    }

    if (!qrData) {
      return c.reply("❌ *QR Code Maker Istemaal:*\n• *.qr https://google.com* (Link)\n• *.qr +923001234567* (Number)\n• *.qr Salam Pakistan* (Text)\n• Kisi *Photo, Video, Sticker ya Audio* par reply karke *.qr* likhein");
    }

    const qrBuf = await QRCode.toBuffer(qrData, { type: "png", width: 512, margin: 2 });
    await c.sock.sendMessage(c.from, {
      image: qrBuf,
      caption: `✅ *QR Code Taiyar Hai!*\n📌 *Data:* ${qrData.slice(0, 120)}`
    }, { quoted: m });
  } catch (err) {
    await c.reply("⚠️ QR Error: " + err.message);
  }
});
_addQR("qr");
_addQR("qrmaker");


function __dpzCap() {
  const now = new Date();
  const dateStr = now.toLocaleDateString("en-PK", { timeZone: "Asia/Karachi", day: "2-digit", month: "short", year: "numeric" });
  const timeStr = now.toLocaleTimeString("en-PK", { timeZone: "Asia/Karachi", hour: "2-digit", minute: "2-digit", hour12: true });
  return `┏━━━━━━━━━━━━━━━━━━┓
  👑 *𝐒𝐇𝐀𝐇𝐖𝐀𝐈𝐙-𝐌𝐃 𝐁𝐎𝐓* 👑
┗━━━━━━━━━━━━━━━━━━┛

╭─「 🖼️ *𝐇𝐃 𝐃𝐏𝐙 𝐈𝐍𝐅𝐎* 」─╮
│ 📅 *𝐃𝐚𝐭𝐞:* ${dateStr}
│ 🕒 *𝐓𝐢𝐦𝐞:* ${timeStr}
╰──────────────────╯

╭─「 👑 *𝐎𝐖𝐍𝐄𝐑 𝐈𝐍𝐅𝐎* 」─╮
│ 👤 👑 *𝐒𝐇𝐀𝐇𝐖𝐀𝐈𝐙 𝐁𝐇𝐀𝐈* 👑
│ 📞 +923153064231
│ 📞 +923711951785
╰──────────────────╯`;
}

cmd("syncdpz", "Media", "Pinterest board se foran nayi DPZ add karein", async (c) => {
  try {
    const fs = require("fs");
    const { syncBoardRSS } = require("./dpz_helper");
    let before = 0;
    try { before = JSON.parse(fs.readFileSync("./dpz_links.json", "utf8")).length; } catch {}
    await c.reply("🔄 Pinterest board se nayi DPZ check ki ja rahi hain...");
    const after = await syncBoardRSS();
    const added = Math.max(0, after - before);
    await c.reply(`✅ *Sync Complete!*\n📥 *Nayi Add Hui:* ${added}\n📊 *Total DPZ:* ${after}\n🔢 *Aakhri Number:* #${after}`);
  } catch (e) {
    await c.reply("⚠️ Sync Error: " + e.message);
  }
});

cmd("dpz", "Media", "Numbered HD DPZ (.dpz, .dpz 50)", async (c) => {
  try {
    const fs = require("fs");
    const { getNextBatch, resolvePinterestImage } = require("./dpz_helper");
    const raw = (c.text || (c.args || []).join(" ") || "").trim();
    const quotedMsg = c.msg || c.m;

    let links = [];
    try {
      links = JSON.parse(fs.readFileSync("./dpz_links.json", "utf8")).filter(u => typeof u === "string" && u.startsWith("http"));
    } catch {}

    if (!links.length) return c.reply("❌ Koi DPZ link save nahi hai!");

    if (/^\d+$/.test(raw)) {
      const num = parseInt(raw, 10);
      if (num < 1 || num > links.length) {
        return c.reply(`❌ Sirf *1* se *${links.length}* tak ka number likhein!`);
      }
      const targetUrl = links[num - 1];
      const imgUrl = await resolvePinterestImage(targetUrl);
      await c.sock.sendMessage(c.from, {
        image: imgUrl,
        caption: __dpzCap("", "") + `\n🔢 *DPZ Number:* #${num} / ${links.length}`
      }, { quoted: quotedMsg });
      return;
    }

    const batch = getNextBatch(c.from, 1);
    const item = batch[0];
    const imgUrl = await resolvePinterestImage(item.url);
    await c.sock.sendMessage(c.from, {
      image: imgUrl,
      caption: __dpzCap("", "") + `\n🔢 *DPZ Number:* #${item.number} / ${item.total}`
    }, { quoted: quotedMsg });
  } catch (err) {
    await c.reply("⚠️ DPZ Error: " + err.message);
  }
});

const _autoDpzTimers = new Map();

cmd("autodpz", "Media", "Auto HD DPZ stream shuru karein (.autodpz)", async (c) => {
  try {
    const fs = require("fs");
    const { getNextBatch, resolvePinterestImage } = require("./dpz_helper");

    if (_autoDpzTimers.has(c.from)) {
      return c.reply("⚠️ *Auto-DPZ pehle se chal raha hai!* Rokne ke liye *.stopdpz* likhein.");
    }

    let links = [];
    try {
      links = JSON.parse(fs.readFileSync("./dpz_links.json", "utf8")).filter(u => typeof u === "string" && u.startsWith("http"));
    } catch {}
    if (!links.length) return c.reply("❌ Koi DPZ save nahi hai!");

    await c.reply(`🚀 *Auto-DPZ Shuru Ho Gaya!*
📊 *Total DPZ:* ${links.length}
⏱️ Har 4 second mein nayi DPZ aayegi.
🛑 Rokne ke liye *.stopdpz* bhejein.`);

    let sentCount = 0;
    const sendOne = async () => {
      if (!_autoDpzTimers.has(c.from)) return;
      try {
        const batch = getNextBatch(c.from, 1);
        const item = batch[0];
        if (item) {
          const imgBuf = await resolvePinterestImage(item.url);
          await c.sock.sendMessage(c.from, {
            image: imgBuf,
            caption: __dpzCap("", "") + `\n🔢 *DPZ Number:* #${item.number} / ${item.total}`
          });
          sentCount++;
        }
      } catch (e) {
        console.log("AutoDPZ skip:", e.message);
      }
      if (_autoDpzTimers.has(c.from)) {
        const t = setTimeout(sendOne, 4000);
        _autoDpzTimers.set(c.from, { timer: t, getCount: () => sentCount });
      }
    };

    const firstTimer = setTimeout(sendOne, 500);
    _autoDpzTimers.set(c.from, { timer: firstTimer, getCount: () => sentCount });
  } catch (err) {
    await c.reply("⚠️ Auto-DPZ Error: " + err.message);
  }
});

cmd("stopdpz", "Media", "Chalti hui Auto-DPZ ko rokein (.stopdpz)", async (c) => {
  const active = _autoDpzTimers.get(c.from);
  if (!active) {
    return c.reply("ℹ️ Is chat mein koi *Auto-DPZ* nahi chal rahi.");
  }
  clearTimeout(active.timer);
  const totalSent = active.getCount ? active.getCount() : 0;
  _autoDpzTimers.delete(c.from);
  await c.reply(`🛑 *Auto-DPZ Rok Di Gayi Hai!*
✅ *Total Bheji Gayi DPZ:* ${totalSent}`);
});

