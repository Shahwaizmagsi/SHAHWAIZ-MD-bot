const fs = require("fs");
let code = fs.readFileSync("commands.js", "utf8");
const loader = `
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
`;
if (!code.includes("loadOrder")) {
  code = code.replace("module.exports =", loader + "\nmodule.exports =");
  fs.writeFileSync("commands.js", code);
  console.log("✅ Auto-loader added to commands.js!");
} else {
  console.log("✅ Auto-loader pehle se laga hua hai!");
}
