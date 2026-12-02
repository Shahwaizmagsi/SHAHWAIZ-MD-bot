const fs = require("fs");
const axios = require("axios");

const LINKS_FILE = "./dpz_links.json";
const STATE_FILE = "./dpz_state.json";
const BOARD_USER = "shahwaizmagsi5";
const BOARD_SLUGS = ["bot", "bot2", "bot3", "bot4", "bot5", "bot6", "bot7", "bot8", "bot9", "bot10"];
const HOST = "https://www.pinterest.com";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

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

async function resolvePinterestImage(pinUrl) {
  let imgUrl = pinUrl.replace(/\/(236x|474x|564x)\//, "/736x/");
  for (const tryUrl of [imgUrl, imgUrl.replace("/736x/", "/474x/"), imgUrl.replace("/736x/", "/236x/")]) {
    try {
      const imgRes = await axios.get(tryUrl, {
        responseType: "arraybuffer",
        headers: { "User-Agent": UA, "Referer": HOST + "/" },
        timeout: 15000
      });
      return Buffer.from(imgRes.data);
    } catch {}
  }
  throw new Error("Image unavailable");
}

async function searchPinterestLive() {
  return [];
}

async function fetchSingleBoard(slug, found) {
  const extractImgs = (text) => {
    const matches = String(text || "").match(/i\.pinimg\.com\/(?:originals|736x|564x|474x|236x)\/[a-zA-Z0-9/_-]+\.(?:jpg|jpeg|png|webp)/gi) || [];
    for (const m of matches) {
      if (!m.includes("/75x75") && !m.includes("/30x30") && !m.includes("/140x140") && !m.includes("/60x60")) {
        found.add("https://" + m.replace(/\/(236x|474x|564x)\//i, "/736x/"));
      }
    }
  };

  let cookies = "";
  let csrf = "";
  let boardId = "";

  try {
    const pageRes = await axios.get(`${HOST}/${BOARD_USER}/${slug}/`, {
      headers: { "User-Agent": UA, "Accept": "text/html", "Accept-Language": "en-US,en;q=0.9" },
      timeout: 20000
    });
    const setCookies = pageRes.headers["set-cookie"] || [];
    cookies = setCookies.map(c => c.split(";")[0]).join("; ");
    const csrfMatch = cookies.match(/csrftoken=([^;]+)/);
    if (csrfMatch) csrf = csrfMatch[1];

    const html = String(pageRes.data || "");
    extractImgs(html);

    const idMatch = html.match(/"board_id"\s*:\s*"(\d+)"/) || html.match(/"board":\{"id":"(\d+)"/);
    if (idMatch) boardId = idMatch[1];
  } catch {}

  try {
    let bookmark = "";
    for (let page = 0; page < 10; page++) {
      const options = {
        board_url: `/${BOARD_USER}/${slug}/`,
        page_size: 100,
        currentFilter: -1,
        field_set_key: "react_grid_pin"
      };
      if (boardId) options.board_id = boardId;
      if (bookmark) options.bookmarks = [bookmark];

      const dataParam = encodeURIComponent(JSON.stringify({ options, context: {} }));
      const apiUrl = `${HOST}/resource/BoardFeedResource/get/?source_url=/${BOARD_USER}/${slug}/&data=${dataParam}&_=${Date.now()}`;

      const apiRes = await axios.get(apiUrl, {
        headers: {
          "User-Agent": UA,
          "Accept": "application/json",
          "X-Requested-With": "XMLHttpRequest",
          "X-CSRFToken": csrf || "1234",
          "Cookie": cookies,
          "Referer": `${HOST}/${BOARD_USER}/${slug}/`
        },
        timeout: 15000
      });

      extractImgs(JSON.stringify(apiRes.data));
      const nextBm = apiRes?.data?.resource?.options?.bookmarks?.[0] || apiRes?.data?.resource_response?.bookmark;
      if (!nextBm || nextBm === "-end-" || nextBm === bookmark) break;
      bookmark = nextBm;
    }
  } catch {}

  try {
    const rssRes = await axios.get(`${HOST}/${BOARD_USER}/${slug}.rss`, {
      headers: { "User-Agent": UA },
      timeout: 15000
    });
    extractImgs(rssRes.data);
  } catch {}
}

async function syncBoardRSS() {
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

setInterval(syncBoardRSS, 5 * 60 * 1000);
syncBoardRSS();

module.exports = { syncBoardRSS, getNextBatch, resolvePinterestImage, searchPinterestLive };
