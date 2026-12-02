module.exports = ({ cmd, crypto }) => {
  // 1. 18 UNICODE FONTS
  const fonts = {
    bold:[0x1D400,0x1D41A], italic:[0x1D434,0x1D44E], bolditalic:[0x1D468,0x1D482],
    script:[0x1D49C,0x1D4B6], boldscript:[0x1D4D0,0x1D4EA], fraktur:[0x1D504,0x1D51E],
    boldfraktur:[0x1D56C,0x1D586], double:[0x1D538,0x1D552], sans:[0x1D5A0,0x1D5BA],
    sansbold:[0x1D5D4,0x1D5EE], sansitalic:[0x1D608,0x1D622], sansbi:[0x1D63C,0x1D656],
    mono:[0x1D670,0x1D68A], circled:[0x24B6,0x24D0], squared:[0x1F130,0x1F130],
    negcircled:[0x1F150,0x1F150], negsquared:[0x1F170,0x1F170], regional:[0x1F1E6,0x1F1E6]
  };
  for (const [k,[u,l]] of Object.entries(fonts)) {
    cmd(k, "Text", "Font: " + k, c => c.text ? c.reply([...c.text].map(ch => {
      const n = ch.charCodeAt(0);
      return n>=65&&n<=90 ? String.fromCodePoint(u+n-65) : n>=97&&n<=122 ? String.fromCodePoint(l+n-97) : ch;
    }).join("")) : c.reply("Text likhein!"));
  }

  // 2. 30+ TEXT BOXES (ASCII & UNICODE FRAMES)
  const boxes = [
    ["box1", "┌───────────┐\n│ ", " │\n└───────────┘"],
    ["box2", "╔═══════════╗\n║ ", " ║\n╚═══════════╝"],
    ["box3", "┏━━━━━━━━━━━┓\n┃ ", " ┃\n┗━━━━━━━━━━━┛"],
    ["box4", "╭───────────╮\n│ ", " │\n╰───────────╯"],
    ["box5", "▛▀▀▀▀▀▀▀▀▀▀▀▜\n▌ ", " ▐\n▙▄▄▄▄▄▄▄▄▄▄▄▟"],
    ["box6", "▄▀▄▀▄▀▄▀▄▀▄\n  ", "\n▀▄▀▄▀▄▀▄▀▄▀"],
    ["box7", "★━━━━━━━━━━━★\n  ", "\n★━━━━━━━━━━━★"],
    ["box8", "꧁༒☬ ", " ☬༒꧂"],
    ["box9", "『 ", " 』"],
    ["box10", "【 ", " 】"],
    ["box11", "〖 ", " 〗"],
    ["box12", "〔 ", " 〕"],
    ["box13", "« ", " »"],
    ["box14", "‹ ", " ›"],
    ["box15", "❮ ", " ❯"],
    ["box16", "❰ ", " ❱"],
    ["box17", "⟨ ", " ⟩"],
    ["box18", "⟪ ", " ⟫"],
    ["box19", "⟦ ", " ⟧"],
    ["box20", "⦃ ", " ⦄"]
  ];
  for (const [bName, top, bot] of boxes) {
    cmd(bName, "Text", "Text Box: " + bName, c => c.text ? c.reply(top + c.text + bot) : c.reply("Text likhein!"));
  }

  // 3. TEXT ALIGNMENT & LAYOUT COMMANDS
  cmd("alignleft", "Text", "Left Align Text", c => c.text ? c.reply(c.text.split("\n").map(l => "⬅️ " + l.trim()).join("\n")) : c.reply("Text likhein!"));
  cmd("alignright", "Text", "Right Align Text", c => c.text ? c.reply(c.text.split("\n").map(l => "                    " + l.trim()).join("\n")) : c.reply("Text likhein!"));
  cmd("aligncenter", "Text", "Center Align Text", c => c.text ? c.reply(c.text.split("\n").map(l => "          " + l.trim()).join("\n")) : c.reply("Text likhein!"));
  cmd("vertical", "Text", "Vertical Top-to-Bottom Text", c => c.text ? c.reply([...c.text].join("\n")) : c.reply("Text likhein!"));
  cmd("diagonal", "Text", "Diagonal Staircase Text", c => c.text ? c.reply([...c.text].map((ch, i) => " ".repeat(i * 2) + ch).join("\n")) : c.reply("Text likhein!"));
  cmd("pyramid", "Text", "Pyramid Text", c => {
    if (!c.text) return c.reply("Text likhein!");
    let out = "";
    for (let i = 1; i <= c.text.length; i++) out += c.text.slice(0, i) + "\n";
    c.reply(out.trim());
  });
  cmd("revpyramid", "Text", "Reverse Pyramid Text", c => {
    if (!c.text) return c.reply("Text likhein!");
    let out = "";
    for (let i = c.text.length; i >= 1; i--) out += c.text.slice(0, i) + "\n";
    c.reply(out.trim());
  });
  cmd("mirrorbox", "Text", "Mirror Text Box", c => c.text ? c.reply("➡️ " + c.text + " | " + [...c.text].reverse().join("") + " ⬅️") : c.reply("Text likhein!"));
  cmd("bulletlist", "Text", "Make Bullet List", c => c.text ? c.reply(c.text.split(/[|,]/).map(s => "• " + s.trim()).join("\n")) : c.reply("Words likhein (e.g. Ali, Ahmed, Bilal)"));
  cmd("numlist", "Text", "Make Numbered List", c => c.text ? c.reply(c.text.split(/[|,]/).map((s, i) => (i+1) + ". " + s.trim()).join("\n")) : c.reply("Words likhein (e.g. Ali, Ahmed, Bilal)"));

  // 4. 100+ EMOJI & SYMBOL DECORATORS (.dec1 to .dec100)
  const syms = ["👑","🔥","💖","✨","⭐","🌟","💎","⚡","🌸","🌹","🦋","🦄","🐉","🦁","🐺","🦅","💀","👻","👽","🤖","🥷","🤴","👸","🏆","🥇","🚀","🛸","🌈","❄️","🌊","🍕","🍔","🎂","☕","🎮","🎲","🎯","🎸","🎤","🎧","📸","🎬","🎨","💰","💵","🔒","🔑","🛡️","💣","🔫","🗡️","🔮","🧲","🔔","⚠️","✅","❌","♾️","🔱","⚜️","🎀","😈","😇","🌙","☀️","🍀","🍁","🍃","🎵","🎪","🎭","🧩","🎰","🎳","🏀","⚽","🏏","🎾","🥊","🥋","🏅","🎖️","🎗️","🎟️","🎫","🎢","🎡","🎠","⛲","🏖️","🌋","🏰","🗽","🗼","🌠","🎆","🎇","🌅","🌀","🪐"];
  syms.forEach((s, i) => {
    cmd("dec" + (i + 1), "Text", "Decorator " + s, c => c.text ? c.reply(s + " " + c.text + " " + s) : c.reply("Text likhein!"));
  });

  // 5. 50+ TEXT TOOLS, EFFECTS & ENCODERS
  const tools = {
    reverse: t => [...t].reverse().join(""),
    upper: t => t.toUpperCase(),
    lower: t => t.toLowerCase(),
    titlecase: t => t.toLowerCase().replace(/\b\w/g, l => l.toUpperCase()),
    swapcase: t => [...t].map(ch => ch === ch.toUpperCase() ? ch.toLowerCase() : ch.toUpperCase()).join(""),
    mocktext: t => [...t].map((ch, i) => i % 2 ? ch.toUpperCase() : ch.toLowerCase()).join(""),
    space: t => [...t].join(" "),
    doublespace: t => [...t].join("  "),
    nospace: t => t.replace(/\s+/g, ""),
    dashify: t => t.trim().replace(/\s+/g, "-"),
    underscorify: t => t.trim().replace(/\s+/g, "_"),
    dotify: t => t.trim().replace(/\s+/g, "."),
    spoiler: t => "||" + t + "||",
    wabold: t => "*" + t + "*",
    waitalic: t => "_" + t + "_",
    wastrike: t => "~" + t + "~",
    strike: t => [...t].join("\u0336") + "\u0336",
    underline: t => [...t].join("\u0332") + "\u0332",
    slashify: t => [...t].join("\u0338") + "\u0338",
    overline: t => [...t].join("\u0305") + "\u0305",
    zalgo: t => [...t].map(ch => ch + "\u0336\u0315\u031b\u0340\u0341").join(""),
    owo: t => t.replace(/[rl]/g,"w").replace(/[RL]/g,"W") + " OwO",
    uwu: t => t.replace(/[rl]/g,"w").replace(/[RL]/g,"W") + " UwU",
    leet: t => t.replace(/a/gi,"4").replace(/e/gi,"3").replace(/i/gi,"1").replace(/o/gi,"0").replace(/s/gi,"5").replace(/t/gi,"7"),
    clap: t => t.split(/\s+/).join(" 👏 "),
    firewords: t => t.split(/\s+/).join(" 🔥 "),
    heartwords: t => t.split(/\s+/).join(" ❤️ "),
    base64: t => Buffer.from(t).toString("base64"),
    unbase64: t => Buffer.from(t, "base64").toString(),
    hex: t => Buffer.from(t).toString("hex"),
    unhex: t => Buffer.from(t, "hex").toString(),
    binary: t => [...Buffer.from(t)].map(b => b.toString(2).padStart(8,"0")).join(" "),
    md5: t => crypto.createHash("md5").update(t).digest("hex"),
    sha1: t => crypto.createHash("sha1").update(t).digest("hex"),
    sha256: t => crypto.createHash("sha256").update(t).digest("hex"),
    sha512: t => crypto.createHash("sha512").update(t).digest("hex"),
    count: t => "📝 Words: " + t.trim().split(/\s+/).length + " | 🔤 Chars: " + t.length,
    ascii: t => [...t].map(ch => ch.charCodeAt(0)).join(" "),
    shuffle: t => [...t].sort(() => Math.random() - 0.5).join(""),
    repeat10: t => Array(10).fill(t).join("\n")
  };
  for (const [k, fn] of Object.entries(tools)) {
    cmd(k, "Text", "Text tool: " + k, c => c.text ? c.reply(fn(c.text)) : c.reply("Text likhein!"));
  }
};