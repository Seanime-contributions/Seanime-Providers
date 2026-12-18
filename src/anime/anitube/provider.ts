/// <reference path="../online-streaming-provider.d.ts" />

class Provider {
  constructor() {
    this.base = "https://www.anitube.zip";
  }

  getSettings() {
    return {
      episodeServers: ["Server 1"],
      supportsDub: true,
    };
  }

  async search(query) {
    const searchUrl = `${this.base}/?s=${encodeURIComponent(query.query)}`;
    const res = await fetch(searchUrl);
    const html = await res.text();

    const results = [];

    // Robust Regex: Captures the <a> tag attributes and inner content separately
    const regex = /<div class="aniItem">\s*<a([^>]+)>([\s\S]*?)<\/a>/g;
    let match;

    while ((match = regex.exec(html)) !== null) {
      const attrString = match[1];
      const innerContent = match[2];

      const hrefMatch = attrString.match(/href="([^"]+)"/);
      if (!hrefMatch) continue;
      const url = hrefMatch[1];

      const titleMatch = attrString.match(/title="([^"]+)"/);
      let rawTitle = titleMatch ? titleMatch[1] : "";

      const isDub = /<div class="aniCC">\s*Dublado\s*<\/div>/i.test(innerContent);

      if (query.dub && !isDub) continue;
      if (!query.dub && isDub) continue;

      rawTitle = rawTitle.trim();
      if (rawTitle.includes(" – ")) {
        rawTitle = rawTitle.split(" – ")[0].trim();
      } else if (rawTitle.includes(" - ")) {
        rawTitle = rawTitle.split(" - ")[0].trim();
      }

      results.push({
        id: url,
        title: rawTitle,
        url: url,
        subOrDub: isDub ? "dub" : "sub",
      });
    }

    if (!results.length) throw new Error("No anime found");
    return results;
  }

  async findEpisodes(id) {
    const res = await fetch(id);
    const html = await res.text();
    const episodes = [];

    const containerRegex = /<div class="pagAniListaContainer[^"]*">([\s\S]*?)<\/div>/;
    const containerMatch = html.match(containerRegex);

    if (containerMatch) {
      const linkRegex = /<a href="([^"]+)" title="([^"]+)">([^<]+)<\/a>/g;
      let linkMatch;

      while ((linkMatch = linkRegex.exec(containerMatch[1])) !== null) {
        const epTitle = linkMatch[3];
        const numberMatch = epTitle.match(/Episódio\s+(\d+)/i);
        const number = numberMatch ? parseInt(numberMatch[1]) : 0;

        episodes.push({
          id: linkMatch[1],
          title: epTitle,
          number: number,
          url: linkMatch[1],
        });
      }
    }

    return episodes;
  }

  async findEpisodeServer(episode, server) {
    const res = await fetch(episode.url);
    const html = await res.text();

    // Strategy 1: Blog2 (Preferred)
    const blog2Regex = /<div id="blog2"[^>]*>[\s\S]*?<iframe[^>]*src="([^"]+)"/i;
    const blog2Match = html.match(blog2Regex);

    if (blog2Match) {
      const embedUrl = blog2Match[1];
      const embedRes = await fetch(embedUrl, {
        headers: { "Referer": episode.url, "Sec-Fetch-Dest": "iframe" }
      });
      if (!embedRes.ok) {
        throw new Error(`Failed to fetch Blog2 player page: ${embedRes.status} ${embedRes.statusText}`);
      }
      const embedHtml = await embedRes.text();
      const fileRegex = /file:\s*["']([^"']+)["']/;
      const fileMatch = embedHtml.match(fileRegex);

      if (fileMatch) {
        return {
          server: "default",
          headers: { "Referer": embedRes.url },
          videoSources: [{
            url: fileMatch[1].replace(/\\\//g, "/"),
            quality: "auto",
            type: "m3u8",
            subtitles: [],
          }],
        };
      }
    }

    // Strategy 2: Blog1 (Fallback)
    const blog1Regex = /<div id="blog1"[^>]*>[\s\S]*?<iframe[^>]*src="([^"]+)"/i;
    const blog1Match = html.match(blog1Regex);

    if (blog1Match) {
      const userAgent = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36";

      const embedUrl = blog1Match[1];
      const embedRes = await fetch(embedUrl, {
        headers: { "Referer": episode.url, "Sec-Fetch-Dest": "iframe" }
      });
      const embedHtml = await embedRes.text();

      const bloggerRegex = /<iframe[^>]*src="([^"]+)"/i;
      const bloggerMatch = embedHtml.match(bloggerRegex);

      if (bloggerMatch) {
        const bloggerRes = await fetch(bloggerMatch[1], {
          headers: {
            "Referer": embedRes.url,
            "Sec-Fetch-Dest": "iframe",
            "User-Agent": userAgent
          }
        });
        const bloggerHtml = await bloggerRes.text();

        const videoSources = [];

        const sourcesRegex = /&quot;(https:[^&]+)&quot;,\[(\d+)\]/g;

        let srcMatch;
        while ((srcMatch = sourcesRegex.exec(bloggerHtml)) !== null) {
          videoSources.push({
            url: JSON.parse(`"${srcMatch[1]}"`),
            quality: srcMatch[2] === "22" ? "720p" : "360p",
            type: "mp4",
            subtitles: [],
          });
        }

        if (videoSources.length > 0) {
          return {
            server: "default",
            headers: { "User-Agent": userAgent },
            videoSources: videoSources
          };
        }
      }
    }

    throw new Error("No supported stream found (checked blog2 and blog1)");
  }
}
