const https = require("https");
const fs = require("fs");

function req(path, headers = {}) {
  return new Promise((resolve, reject) => {
    https.get({ hostname: "www.pinterest.com", path, headers }, (res) => {
      let body = "";
      res.on("data", (c) => (body += c));
      res.on("end", () => resolve({ body, headers: res.headers }));
    }).on("error", reject);
  });
}

async function run() {
  const page = await req("/shahwaizmagsi5/bot/", {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
  });
  const cookies = (page.headers["set-cookie"] || []).map(c => c.split(";")).join("; ");
  const csrf = (cookies.match(/csrftoken=([^;]+)/) || []) || "";

  let urls = new Set();
  const matches = page.body.match(/i\.pinimg\.com\/(?:originals|736x)\/[a-zA-Z0-9\/._-]+\.(?:jpg|png|webp)/g) || [];
  matches.forEach(u => urls.add("https://" + u.replace("/736x/", "/originals/")));

  let bookmark = "";
  for (let i = 0; i < 15; i++) {
    const data = JSON.stringify({
      options: { board_url: "/shahwaizmagsi5/bot/", page_size: 50, bookmarks: bookmark ? [bookmark] : [] }
    });
    const apiPath = "/resource/BoardFeedResource/get/?source_url=/shahwaizmagsi5/bot/&data=" + encodeURIComponent(data);
    const res = await req(apiPath, {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
      "X-Requested-With": "XMLHttpRequest",
      "X-CSRFToken": csrf,
      "Cookie": cookies,
      "Referer": "/shahwaizmagsi5/bot/"
    });

    try {
      const json = JSON.parse(res.body);
      const pins = json?.resource_response?.data || [];
      pins.forEach(p => {
        const u = p?.images?.orig?.url || p?.images?.["736x"]?.url;
        if (u) urls.add(u);
      });
      bookmark = json?.resource_response?.bookmark;
      if (!bookmark || bookmark === "-end-" || pins.length === 0) break;
    } catch (e) { break; }
  }

  console.log("🎉 Total Extracted Links:", urls.size);
  fs.writeFileSync("dpz_links.json", JSON.stringify([...urls], null, 2));
}
run();
