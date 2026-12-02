const fs = require("fs");
const axios = require("axios");

const LINKS_FILE = "./reels_links.json";
const STATE_FILE = "./reels_state.json";
const BOARD_USER = "shahwaizmagsi5";
const BOARD_SLUGS = ["reels1", "reels2", "reels3", "reels4", "reels5", "reels6", "reels7", "reels8", "reels9", "reels10"];
const HOST = "https://" + "www.pinterest.com";
const WIDGET_HOST = "https://" + "widgets.pinterest.com";
const UA = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://google.com)";

function getLinks() {
  try {
    return JSON.parse(fs.readFileSync(LINKS_FILE, "utf8")).filter(u => typeof u === "string" && u.startsWith("http"));
  } catch { return []; }
}

function getNextBatch(chatId, count = 1) {
  const links = getLinks();
  if (!links.length) return [];

  let state = {};
  try { state = JSON.parse(fs.readFileSync(STATE_FILE, "utf8")); } catch {}

  let startIdx = (state[chatId] || 0) % links.length;
  const batch = [];
  for (let i = 0; i < count; i++) {
    const idx = (startIdx + i) % links.length;
    batch.push({ url: links[idx], number: idx + 1, total: links.length });
  }
  state[chatId] = (startIdx + count) % links.length;
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
  return batch;
}

async function resolvePinterestVideo(mp4Url) {
  const res = await axios.get(mp4Url, {
    responseType: "arraybuffer",
    headers: { "User-Agent": "Mozilla/5.0", "Referer": HOST + "/" },
    timeout: 45000
  });
  return Buffer.from(res.data);
}

function extractVideos(text, found) {
  const str = String(text || "").replace(/\\u002F/g, "/").replace(/\\\//g, "/");
  const matches = str.match(/https?:\/\/[a-z0-9.-]*pinimg\.com\/videos\/[a-zA-Z0-9/_-]+\.mp4/gi) || [];
  for (const m of matches) {
    found.add(m);
  }
}

async function fetchSingleBoard(slug, found) {
  try {
    const widgetUrl = WIDGET_HOST + "/v3/pidgets/boards/" + BOARD_USER + "/" + slug + "/pins/";
    const wRes = await axios.get(widgetUrl, {
      headers: { "User-Agent": "Mozilla/5.0" },
      timeout: 15000
    });
    const pins = wRes?.data?.data?.pins || [];
    if (slug === "reels1") console.log("📌 Widget Pins found:", pins.length);
    extractVideos(JSON.stringify(wRes.data), found);

    for (const p of pins) {
      if (p.id) {
        try {
          const pinRes = await axios.get(HOST + "/pin/" + p.id + "/", {
            headers: { "User-Agent": UA },
            timeout: 10000
          });
          extractVideos(pinRes.data, found);
        } catch {}
      }
    }
  } catch (e) {
    if (slug === "reels1") console.log("⚠️ Widget error:", e.message);
  }
}

async function syncReelsBoards() {
  const found = new Set();
  for (const slug of BOARD_SLUGS) {
    await fetchSingleBoard(slug, found);
  }
  if (found.size > 0) {
    let old = getLinks();
    const merged = [...new Set([...old, ...found])];
    fs.writeFileSync(LINKS_FILE, JSON.stringify(merged, null, 2));
    return merged.length;
  }
  return getLinks().length;
}

setInterval(syncReelsBoards, 5 * 60 * 1000);
syncReelsBoards();

module.exports = { syncReelsBoards, getNextBatch, resolvePinterestVideo };
