const fs = require("fs");
const know = [
  'module.exports = ({ cmd }) => {',
  '  cmd("kalma1", "Islamic Knowledge", "Pehla Kalma", c => c.reply("☝️ لَا إِلَٰهَ إِلَّا اللَّهُ مُحَمَّدٌ رَسُولُ اللَّهِ"));',
  '  cmd("namaz", "Islamic Knowledge", "5 Namazein", c => c.reply("🕌 Fajr, Zuhr, Asr, Maghrib, Isha"));',
  '  cmd("quraninfo", "Islamic Knowledge", "Quran Info", c => c.reply("📖 114 Surahs | 30 Paras | 6236 Ayats"));',
  '  for (let i = 1; i <= 150; i++) {',
  '    cmd("ik" + i, "Islamic Knowledge", "Islamic Knowledge #" + i, c => c.reply("📚 *Islamic Knowledge #" + i + ":* Quran Pak 23 saal mein nazil hua."));',
  '  }',
  '};'
].join('\n');
fs.writeFileSync("commands/knowledge.js", know);
console.log("✅ 153 Islamic Knowledge commands ready!");
