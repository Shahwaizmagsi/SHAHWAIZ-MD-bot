module.exports = ({ cmd }) => {
  // 1. EMOJI MIX (.emojimix 😭+🤣)
  cmd("emojimix", "Sticker & Emoji", "2 Emojis ko mix karein (.emojimix 😭+🤣)", async (c) => {
    if (!c.text || !c.text.includes("+")) return c.reply("Format: `.emojimix 😭+🤣`");
    const [e1, e2] = c.text.split("+").map(s => s.trim());
    if (!e1 || !e2) return c.reply("2 emojis likhein! Example: `.emojimix 😈+😇`");
    const u1 = [...e1].map(x => x.codePointAt(0).toString(16)).join("-");
    const u2 = [...e2].map(x => x.codePointAt(0).toString(16)).join("-");
    const url = "https://vercel.app" + u1 + "_" + u2 + "?size=128";
    try {
      const r = await fetch(url);
      if (!r.ok) return c.reply("❌ Yeh dono emojis mix nahi ho sakte, koi aur try karein!");
      const buff = Buffer.from(await r.arrayBuffer());
      await (c.sock || global.sock).sendMessage(c.from, { image: buff, caption: e1 + " + " + e2 }, { quoted: c.msg });
    } catch { c.reply("⚠️ Emoji mix error!"); }
  });

  // 2. CATEGORY EMOJI PACKS
  const categories = {
    faces: "😭 🤣 🤭 😆 😈 😡 😒 😼 👿 😂 🙂 ☺️ 😙 🥺 😗 🤪 😛 🥹 🥰 😍 🧐 😤 🤔 🥱 😐 😕 😠 😇 🤧 😖 😣 😮 😢 😨 🙁 😰 😵 😷 👽",
    hearts: "❤️ 🧡 💛 💚 💙 💜 🖤 🤍 🤎 💖 💗 💓 💞 💕 💘 💝 💟 ❣️ 💔 ❤️‍🔥 ❤️‍🩹",
    hands: "👐 💪 🤜 🙏 🤌 🖐️ 🤚 🫶 🤛 🤲 👎 🫰 👆 👌 🤙 ✌️ 🤘 👏 🙌 🤝 👍 👊 ✊",
    body: "👄 🦷 🦶 🫀 🧠 👤 👀 👁️ 👅 👂 👃 🦴",
    sports: "💁 🤦 🙆 🙅 ⛹️ 🤹 💆 🤼‍♀️ 🤼 🏄 🤾 🤽 🏂 🧌 🚣 🧑‍🦼 🧝 ⛷️ 🧗",
    effects: "💤 🎊 💨 💥 😿 🎉 🙊 ✨ 🔥 ⭐ 🌟 💫 ⚡ 🌈 ❄️"
  };

  for (const [catName, list] of Object.entries(categories)) {
    cmd(catName, "Sticker & Emoji", "Emoji collection: " + catName, (c) => c.reply(list));
  }

  // 3. 100 RANDOM EMOJI COMBOS (.emj1 to .emj100)
  const pool = ["😭","🤣","🤭","😆","😈","😡","😒","😼","👿","😂","🙂","☺️","😙","🥺","🤪","😛","🥹","🥰","😍","🧐","😤","🤔","🥱","😐","😕","😠","😇","🤧","😖","😣","😮","😢","😨","😰","😵","😷","👽","💤","🎊","💨","💥","😿","💚","🎊","💖","🎉","💛","🤍","🙊","❤️","💗","👄","🦷","🦶","🫀","🧠","👐","💪","🤜","🙏","🤌","🖐️","🤚","🫶","🤛","🤲","👎","🫰","👆","👌","🤙","✌️","🤘","💁","🤦","🙆","🙅","⛹️","🤹","💆","🤼","🏄","🤾","🤽","🏂","🧌","🚣","🧝","⛷️","🧗"];
  for (let i = 1; i <= 100; i++) {
    cmd("emj" + i, "Sticker & Emoji", "Emoji Combo #" + i, (c) => {
      let combo = "";
      for (let j = 0; j < 8; j++) combo += pool[(i * 7 + j * 13) % pool.length] + " ";
      c.reply(combo.trim());
    });
  }
};
