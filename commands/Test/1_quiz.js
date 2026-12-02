const crypto = require("crypto");
const activeTurns = new Map(); // chatId -> active question & turn state
const lobbies = new Map(); // chatId -> { sub, stage, max, list: [{jid, num, score, right, wrong}], qNum }
const askedHistory = new Set();

const islamicBank = [
  { q: "Islam ke kitne bunyadi arkan hain?", o: ["3", "4", "5", "6"], a: 2 },
  { q: "Pehli wahi kis ghaar mein nazil hui?", o: ["Ghaar-e-Saur", "Ghaar-e-Hira", "Ghaar-e-Uhud", "Ghaar-e-Badr"], a: 1 },
  { q: "Quran Pak kitne arsay mein nazil hua?", o: ["20 saal", "23 saal", "25 saal", "30 saal"], a: 1 },
  { q: "Quran Pak mein kul kitni Surahs hain?", o: ["110", "112", "114", "116"], a: 2 },
  { q: "Quran Pak ki sab se badi Surah konsi hai?", o: ["Surah Yaseen", "Surah Al-Baqarah", "Surah Al-Ikhlas", "Surah Fatiha"], a: 1 },
  { q: "Kis Nabi ko 'Kaleemullah' kaha jata hai?", o: ["Hazrat Ibrahim (AS)", "Hazrat Musa (AS)", "Hazrat Isa (AS)", "Hazrat Nuh (AS)"], a: 1 },
  { q: "Sab se pehle Nabi kaun thay?", o: ["Hazrat Shees (AS)", "Hazrat Adam (AS)", "Hazrat Idrees (AS)", "Hazrat Nuh (AS)"], a: 1 },
  { q: "Kis Nabi ne kashti (ark) banayi thi?", o: ["Hazrat Nuh (AS)", "Hazrat Yusuf (AS)", "Hazrat Dawood (AS)", "Hazrat Suleman (AS)"], a: 0 },
  { q: "Ghazwa-e-Badr kis Hijri saal mein lada gaya?", o: ["1 Hijri", "2 Hijri", "3 Hijri", "4 Hijri"], a: 1 },
  { q: "Islam ke pehle Khalifa kaun thay?", o: ["Hazrat Umar (RA)", "Hazrat Usman (RA)", "Hazrat Abu Bakr Siddiq (RA)", "Hazrat Ali (RA)"], a: 2 },
  { q: "Kis Surah ko 'Dil-e-Quran' kaha jata hai?", o: ["Surah Rahman", "Surah Yaseen", "Surah Mulk", "Surah Fatiha"], a: 1 },
  { q: "Quran Pak mein kitne Siparay (Paras) hain?", o: ["20", "25", "30", "40"], a: 2 }
];

function genMath() {
  const a = crypto.randomInt(12, 99), b = crypto.randomInt(6, 45), ans = a * b;
  const opts = new Set([ans]);
  while (opts.size < 4) { const off = crypto.randomInt(-20, 21); if (off !== 0 && ans + off > 0) opts.add(ans + off); }
  const arr = [...opts].sort(() => Math.random() - 0.5);
  return { q: `${a} × ${b} kitna hota hai?`, o: arr.map(String), a: arr.indexOf(ans) };
}

async function fetchQ_old(sub) {
  if (sub === "math") return genMath();
  const isIsl = sub === "islamiyat";
  const topic = isIsl ? "Islamiyat, Quran Pak, and Prophets (Anbiya) in Islam" : sub;
  const lang = isIsl ? "Roman Urdu" : "simple English";
  const prompt = `1 unique MCQ on ${topic} in ${lang}. Strict JSON only: {"q":"question","o":["a","b","c","d"],"a":0} Seed:${crypto.randomBytes(4).toString("hex")}`;
  try {
    const r = await fetch(`https://pollinations.ai{encodeURIComponent(prompt)}?model=openai&seed=${crypto.randomInt(1, 999999)}`, { signal: AbortSignal.timeout(7000) });
    const m = (await r.text()).match(/\{[\s\S]*\}/);
    if (m) {
      const p = JSON.parse(m);
      if (p.q && p.o?.length === 4 && !askedHistory.has(p.q)) { askedHistory.add(p.q); return p; }
    }
  } catch {}
  if (isIsl) {
    const unused = islamicBank.filter(x => !askedHistory.has(x.q));
    const pool = unused.length ? unused : islamicBank;
    const item = pool[crypto.randomInt(0, pool.length)];
    askedHistory.add(item.q);
    return item;
  }
  return genMath();
}

function cleanJid(sock, msg) {
  const who = msg.key.fromMe ? sock.user.id : (msg.key.participant || msg.key.remoteJid);
  return String(who || "").replace(/:.*/, "");
}

function formatScores(lobby) {
  const sorted = [...lobby.list].sort((a, b) => b.score - a.score);
  return sorted.map((p, i) => `${i + 1}. *${p.num}* — Score: *${p.score}* (✅ ${p.right} | ❌ ${p.wrong})`).join("\n");
}

function buildCard(st, sec, statusLine) {
  const opts = st.o.map((x, i) => {
    let b = "⬜", tag = "";
    if (st.reveal) {
      if (i === st.a) { b = "✅"; tag = " *(Sahi Jawab)*"; }
      else if (i === st.wrongPick) { b = "❌"; tag = " *(Ghalat)*"; }
    }
    return `${b} *${i + 1}.* ${x}${tag}`;
  }).join("\n");

  const curPlayer = st.turnOrder[st.turnIdx];
  const turnHeader = st.reveal
    ? "🛑 *Sawal Mukammal*"
    : `🎯 *Baari (Turn ${st.turnIdx + 1}/${st.turnOrder.length}):* @${curPlayer.num}`;
  const tm = st.reveal
    ? "⌛ *00 sec*"
    : `⏳ *Time:* \`[ ${String(sec).padStart(2, "0")} sec ]\``;

  return `╭━━〔 *📚 TEST : ${st.sub.toUpperCase()} (#${st.qNum})* 〕━━╮\n\n❓ *Sawal #${st.qNum}:* ${st.q}\n\n${opts}\n\n╭──────────────────╮\n│ ${tm}\n╰──────────────────╯\n${turnHeader}\n${statusLine}\n-------------------------------\n*Owner = SHAHWAIZ MD BOT*\n--------------------------------`;
}

async function runTurn(sock, chatId, st, quotedMsg = null) {
  if (st.turnIdx >= st.turnOrder.length) {
    st.reveal = true;
    activeTurns.delete(chatId);
    const lobby = lobbies.get(chatId);
    const board = lobby ? `\n\n📊 *Scoreboard:*\n${formatScores(lobby)}` : "";
    const endTxt = `❌ *Tamam Players Fail Ho Gaye!* Kisi ne sahi jawab nahi diya.${board}\n\n➡️ Agle sawal ke liye *.next* likhein!`;
    if (st.key) {
      await sock.sendMessage(chatId, { text: buildCard(st, 0, endTxt), edit: st.key }).catch(() => {});
    }
    return;
  }

  const cur = st.turnOrder[st.turnIdx];
  let sec = 15;
  const promptLine = `👉 Sirf @${cur.num} *1, 2, 3* ya *4* likhein!`;

  if (!st.key) {
    const sent = await sock.sendMessage(chatId, {
      text: buildCard(st, sec, promptLine),
      mentions: [cur.jid]
    }, quotedMsg ? { quoted: quotedMsg } : {});
    if (!sent?.key) return;
    st.key = sent.key;
  } else {
    await sock.sendMessage(chatId, {
      text: buildCard(st, sec, `⚠️ Pichla player fail! Ab @${cur.num} ki baari hai (15 sec)`),
      edit: st.key,
      mentions: [cur.jid]
    }).catch(() => {});
  }

  if (st.timer) clearInterval(st.timer);
  st.timer = setInterval(async () => {
    if (st.reveal) return clearInterval(st.timer);
    sec -= 1;
    if (sec <= 0) {
      clearInterval(st.timer);
      cur.wrong += 1;
      st.turnIdx += 1;
      await runTurn(sock, chatId, st);
    } else {
      await sock.sendMessage(chatId, {
        text: buildCard(st, sec, promptLine),
        edit: st.key,
        mentions: [cur.jid]
      }).catch(() => {});
    }
  }, 1000);
}

async function launchQuestion(sock, chatId, quotedMsg = null) {
  const lobby = lobbies.get(chatId);
  if (!lobby) return;
  if (activeTurns.has(chatId)) return sock.sendMessage(chatId, { text: "⚠️ Pehle chal raha sawal khatam hone dein!" });

  lobby.qNum += 1;
  const n = lobby.list.length;
  const startOffset = (lobby.qNum - 1) % n; // Har sawal par 1st turn rotate hogi!
  const turnOrder = [];
  for (let i = 0; i < n; i++) turnOrder.push(lobby.list[(startOffset + i) % n]);

  const d = await fetchQ(lobby.sub, chatId);
  const st = {
    sub: lobby.sub,
    qNum: lobby.qNum,
    q: d.q,
    o: d.o,
    a: d.a,
    turnOrder,
    turnIdx: 0,
    reveal: false,
    wrongPick: -1,
    timer: null,
    key: null
  };
  activeTurns.set(chatId, st);
  await runTurn(sock, chatId, st, quotedMsg);
}

async function handleQuizAnswer(sock, msg) {
  const from = msg.key.remoteJid;
  const m = msg.message?.ephemeralMessage?.message || msg.message;
  const raw = (m?.conversation || m?.extendedTextMessage?.text || "").trim().toUpperCase();
  if (!raw) return false;

  const lobby = lobbies.get(from);
  const senderJid = cleanJid(sock, msg);
  const senderNum = senderJid.replace(/@.*/, "");

  // Step 1: Players ki quantity poochna
  if (lobby && lobby.stage === "ASK_COUNT") {
    if (!["1", "2", "3", "4"].includes(raw)) return false;
    lobby.max = parseInt(raw, 10);
    lobby.list.push({ jid: senderJid, num: senderNum, score: 0, right: 0, wrong: 0 });

    if (lobby.max === 1) {
      lobby.stage = "PLAYING";
      await launchQuestion(sock, from, msg);
      return true;
    }

    lobby.stage = "JOINING";
    await sock.sendMessage(from, {
      text: `👥 *${lobby.max} Players Mode Selected!*\n\n✅ Player 1: *${senderNum}*\n\n👉 Baqi *${lobby.max - 1}* player(s) shamil hone ke liye *join* likhein!`
    }, { quoted: msg });
    return true;
  }

  // Step 2: Players join ho rahe hain
  if (lobby && lobby.stage === "JOINING") {
    if (raw !== "JOIN") return false;
    if (lobby.list.some(p => p.jid === senderJid)) return true;

    lobby.list.push({ jid: senderJid, num: senderNum, score: 0, right: 0, wrong: 0 });
    const joinedList = lobby.list.map((p, idx) => `${idx + 1}. *${p.num}*`).join("\n");

    if (lobby.list.length < lobby.max) {
      await sock.sendMessage(from, {
        text: `✅ *Player Joined! (${lobby.list.length}/${lobby.max})*\n\n${joinedList}\n\n👉 Baqi *${lobby.max - lobby.list.length}* player(s) *join* likhein!`
      }, { quoted: msg });
      return true;
    }

    lobby.stage = "PLAYING";
    await sock.sendMessage(from, {
      text: `🎮 *Tamam ${lobby.max} Players Tayyar Hain!*\n\n${joinedList}\n\n🚀 Sawal #1 shuru ho raha hai (Har player ko 15 sec milenge)...`
    });
    await launchQuestion(sock, from);
    return true;
  }

  // Step 3: Sirf us player ka jawab pakadna jis ki abhi baari (turn) hai
  const st = activeTurns.get(from);
  if (!st || st.reveal || !lobby) return false;
  const map = { "1": 0, "A": 0, "2": 1, "B": 1, "3": 2, "C": 2, "4": 3, "D": 3 };
  if (!(raw in map)) return false;

  const curPlayer = st.turnOrder[st.turnIdx];
  if (!curPlayer || curPlayer.jid !== senderJid) return false; // Jis ki baari nahi us ka jawab ignore

  clearInterval(st.timer);
  const choice = map[raw];

  if (choice === st.a) {
    // Sahi jawab! Game agle sawal ke liye tayyar
    st.reveal = true;
    activeTurns.delete(from);
    curPlayer.score += 10;
    curPlayer.right += 1;
    const board = formatScores(lobby);
    const winTxt = `🎉 *Mubarak!* @${curPlayer.num} ne sahi jawab diya! (+10 Score) ✅\n\n📊 *Live Scoreboard:*\n${board}\n\n➡️ Agle sawal ke liye *.next* likhein!`;
    await sock.sendMessage(from, {
      text: buildCard(st, 0, winTxt),
      edit: st.key,
      mentions: [curPlayer.jid]
    }).catch(() => {});
  } else {
    // Ghalat jawab -> Agle player ko 15 sec ke liye same sawal pass karein
    curPlayer.wrong += 1;
    st.turnIdx += 1;
    await runTurn(sock, from, st);
  }
  return true;
}

module.exports = ({ cmd }) => {
  const list = ["islamiyat", "biology", "chemistry", "physics", "gk", "computer", "math", "englishtest"];
  for (const s of list) {
    cmd(s, "Test", `${s.toUpperCase()} Turn-Based Test`, async (c) => {
      if (activeTurns.has(c.from)) return c.reply("⚠️ Pehle chal raha sawal khatam hone dein!");
      lobbies.set(c.from, { sub: s, stage: "ASK_COUNT", max: 1, list: [], qNum: 0 });
      await c.reply(`╭━━〔 *🎮 ${s.toUpperCase()} TURN-BASED TEST* 〕━━╮\n\n👥 *Kitne players khelenge?*\n\n👉 *1*, *2*, *3* ya *4* likhein!`);
    });
  }
  cmd("next", "Test", "Agla sawal layein (Baari rotate hogi)", async (c) => {
    const lobby = lobbies.get(c.from);
    if (!lobby || lobby.stage !== "PLAYING") return c.reply("⚠️ Pehle kisi subject ka naam likhein (jaise *.islamiyat*).");
    await launchQuestion(c.sock, c.from, c.msg);
  });
  cmd("score", "Test", "Tamam players ke numbers aur score dekhein", async (c) => {
    const lobby = lobbies.get(c.from);
    if (!lobby || lobby.list.length === 0) return c.reply("📊 Abhi koi test match nahi chal raha!");
    await c.reply(`╭━━〔 *🏆 LIVE SCOREBOARD* 〕━━╮\n\n${formatScores(lobby)}\n\n-------------------------------\n*Owner = SHAHWAIZ MD BOT*\n--------------------------------`);
  }, { aliases: ["top", "result"] });
  cmd("endtest", "Test", "Test match khatam karein", async (c) => {
    const lobby = lobbies.get(c.from);
    if (!lobby) return c.reply("⚠️ Koi test nahi chal raha.");
    const st = activeTurns.get(c.from);
    if (st?.timer) clearInterval(st.timer);
    const finalBoard = formatScores(lobby);
    lobbies.delete(c.from);
    activeTurns.delete(c.from);
    await c.reply(`🏁 *FINAL RESULT (${lobby.sub.toUpperCase()})*\n\n${finalBoard}\n\n-------------------------------\n*Owner = SHAHWAIZ MD BOT*\n--------------------------------`);
  }, { aliases: ["resetscore"] });
};
module.exports.handleQuizAnswer = handleQuizAnswer;

const _qbank = require("../../qbank");
async function fetchQ(sub, chatId) {
  const d = _qbank.getQuestion(sub, chatId);
  if (d) return d;
  return fetchQ_old(sub);
}

async function fetchQ(sub, chatId) {
  const d = _qbank.getQuestion(sub, chatId);
  if (d) return d;
  return fetchQ_old(sub);
}
