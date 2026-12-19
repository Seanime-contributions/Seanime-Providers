/// <reference path="../online-streaming-provider.d.ts" />
class Provider {
  constructor() {
    this.base = "https://anime-indo.lol";
    this.userAgent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
  }

  getSettings() {
    return { episodeServers: ["GDRIVE", "MP4Upload"], supportsDub: false };
  }

  decodeHtml(value) {
    return String(value || "")
      .replace(/&amp;/gi, "&")
      .replace(/&quot;/gi, '"')
      .replace(/&#0*39;|&apos;/gi, "'")
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">");
  }

  attribute(tag, name) {
    const match = String(tag || "").match(new RegExp("\\b" + name + "\\s*=\\s*([\\\"'])(.*?)\\1", "i"));
    return match ? this.decodeHtml(match[2].trim()) : "";
  }

  absoluteUrl(value, base) {
    try { return new URL(this.decodeHtml(value), base || this.base).href; } catch (_) { return ""; }
  }

  // Pure string helper: ensure the path portion ends with "/".
  // Does not use URL mutation (Goja's URL polyfill may not re-serialize href).
  withSlash(url) {
    const s = String(url || "").trim();
    if (!s) return "";
    const m = s.match(/^([^?#]*)([?#].*)?$/);
    if (!m) return s;
    let path = m[1];
    const tail = m[2] || "";
    if (!path.endsWith("/")) path += "/";
    return path + tail;
  }

  cleanText(value) {
    return this.decodeHtml(String(value || "").replace(/<[^>]*>/g, " "))
      .replace(/\s+/g, " ").trim();
  }

  async request(url, referer) {
    const response = await fetch(url, {
      headers: { "User-Agent": this.userAgent, ...(referer ? { Referer: referer } : {}) },
      timeout: 20000,
    });
    if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
    return response;
  }

  async search(opts) {
    const query = String(opts?.query || "").trim();
    if (!query) return [];
    try {
      const url = `${this.base}/search/${encodeURIComponent(query)}/`;
      const response = await this.request(url, this.base + "/");
      const html = await response.text();
      const results = [];
      const tableRegex = /<table\b([^>]*)>([\s\S]*?)<\/table>/gi;
      let tableMatch;
      while ((tableMatch = tableRegex.exec(html)) !== null) {
        const tableOpenTag = tableMatch[0].slice(0, tableMatch[0].indexOf(">") + 1);
        if (!/\botable\b/i.test(this.attribute(tableOpenTag, "class"))) continue;
        const table = tableMatch[2];
        const linkRegex = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
        let linkMatch;
        let animeUrl = "";
        let title = "";
        while ((linkMatch = linkRegex.exec(table)) !== null) {
          const tag = linkMatch[0].slice(0, linkMatch[0].indexOf(">") + 1);
          const rawHref = this.attribute(tag, "href");
          const abs = this.absoluteUrl(rawHref);
          if (!abs) continue;
          if (!/\/anime\//i.test(abs)) continue;
          const linkTitle = this.cleanText(linkMatch[2]);
          if (!animeUrl) animeUrl = this.withSlash(abs);
          if (linkTitle) {
            title = linkTitle;
            break;
          }
        }
        if (!animeUrl || !title) continue;
        const imageMatch = table.match(/<img\b[^>]*>/i);
        const image = imageMatch ? this.absoluteUrl(this.attribute(imageMatch[0], "src")) : "";
        results.push({ id: animeUrl, title, url: animeUrl, subOrDub: "sub", ...(image ? { image } : {}) });
      }
      return results;
    } catch (error) {
      console.log("[AnimeIndo] Search failed", error?.message || error);
      return [];
    }
  }

  async findEpisodes(id) {
    const pageUrl = this.withSlash(this.absoluteUrl(id));
    if (!pageUrl) return [];
    try {
      const response = await this.request(pageUrl, this.base + "/");
      const html = await response.text();
      const episodes = [];
      const linkRegex = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
      let match;
      while ((match = linkRegex.exec(html)) !== null) {
        const tag = match[0].slice(0, match[0].indexOf(">") + 1);
        const rawHref = this.attribute(tag, "href");
        const abs = this.absoluteUrl(rawHref, pageUrl);
        if (!abs) continue;
        if (!/episode/i.test(abs)) continue;
        const href = this.withSlash(abs);
        const label = this.cleanText(match[2]);
        const numberMatch = (abs + " " + label).match(/(?:episode[-\s]*)?(\d+(?:\.\d+)?)(?:\/|\s|$)/i);
        if (!numberMatch) continue;
        const number = Number.parseFloat(numberMatch[1]);
        if (!Number.isFinite(number)) continue;
        episodes.push({ id: href, number, title: label || `Episode ${number}`, url: pageUrl });
      }
      const unique = new Map();
      for (const episode of episodes) if (!unique.has(episode.id)) unique.set(episode.id, episode);
      return [...unique.values()].sort((a, b) => a.number - b.number);
    } catch (error) {
      console.log("[AnimeIndo] Episode list failed", error?.message || error);
      return [];
    }
  }

  async getServerLinks(episodeUrl) {
    const response = await this.request(episodeUrl, this.base + "/");
    const html = await response.text();
    const links = [];
    const regex = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
    let match;
    while ((match = regex.exec(html)) !== null) {
      const tag = match[0].slice(0, match[0].indexOf(">") + 1);
      if (!/\bserver\b/i.test(this.attribute(tag, "class"))) continue;
      const video = this.attribute(tag, "data-video");
      const label = this.cleanText(match[2]).toUpperCase();
      if (video) links.push({ url: this.absoluteUrl(video, episodeUrl), label });
    }
    return links;
  }

  async resolveGdrive(embedUrl, episodeUrl) {
    const response = await this.request(embedUrl, episodeUrl);
    const html = await response.text();
    const playlist = html.match(/https?:\\?\/\\?\/[^\s"'<>]+?\.m3u8(?:\?[^\s"'<>]*)?(?=["'\s<>),]|$)/i);
    if (playlist) return { url: playlist[0].replace(/\\\//g, "/").replace(/\\u0026/gi, "&"), type: "m3u8", quality: "auto" };
    const direct = html.match(/https?:\\?\/\\?\/[^\s"'<>]+?\.mp4(?:\?[^\s"'<>]*)?(?=["'\s<>),]|$)/i);
    if (direct) return { url: direct[0].replace(/\\\//g, "/").replace(/\\u0026/gi, "&"), type: "mp4", quality: "auto" };
    return null;
  }

  async resolveMp4Upload(embedUrl, episodeUrl) {
    const response = await this.request(embedUrl, episodeUrl);
    const html = await response.text();
    const quality = /embed-0eojxa4uatk6/i.test(embedUrl) ? "HD" : "auto";

    const videoMatch = html.match(/<video\b[^>]*>/i);
    const src = videoMatch ? this.attribute(videoMatch[0], "src") : "";
    console.log("[AnimeIndo] mp4upload src=", src);

    if (src) {
      // If src is already absolute, return it directly — avoids Goja URL polyfill bugs
      const url = /^https?:\/\//i.test(src) ? src : this.absoluteUrl(src, embedUrl);
      console.log("[AnimeIndo] mp4upload resolved url=", url);
      return { url, type: "mp4", quality };
    }

    // Try <source src="..."> inside <video>
    const sourceMatch = html.match(/<source\b[^>]*>/i);
    const sourceSrc = sourceMatch ? this.attribute(sourceMatch[0], "src") : "";
    if (sourceSrc) {
      const url = /^https?:\/\//i.test(sourceSrc) ? sourceSrc : this.absoluteUrl(sourceSrc, embedUrl);
      return { url, type: "mp4", quality };
    }

    // Fallback: require .mp4 to be followed by a delimiter, not more hostname chars
    const direct = html.match(/https?:\\?\/\\?\/[^\s"'<>]+?\.mp4(?:\?[^\s"'<>]*)?(?=["'\s<>),]|$)/i);
    if (direct) {
      const url = direct[0].replace(/\\\//g, "/").replace(/\\u0026/gi, "&");
      console.log("[AnimeIndo] mp4upload direct url=", url);
      return { url, type: "mp4", quality };
    }
    return null;
  }

  async findEpisodeServer(episode, server) {
    const name = server || "GDRIVE";
    const episodeUrl = this.withSlash(this.absoluteUrl(episode?.id || episode?.url));
    if (!episodeUrl) return { server: name, headers: {}, videoSources: [] };
    try {
      const links = await this.getServerLinks(episodeUrl);
      let source = null;
      if (/mp4/i.test(name)) {
        const hd = links.filter(link => /mp4\s*hd|\bhd\b/i.test(link.label) && /mp4upload/i.test(link.url));
        const regular = links.filter(link => /mp4upload/i.test(link.url) && !/\bhd\b/i.test(link.label));
        for (const candidate of [...hd, ...regular]) {
          try {
            source = await this.resolveMp4Upload(candidate.url, episodeUrl);
            if (source?.url) break;
          } catch (error) {
            console.log(`[AnimeIndo] MP4Upload ${candidate.label || "server"} failed`, error?.message || error);
          }
        }
      } else {
        const gdrive = links.find(link => /gdrive|google\s*drive/i.test(link.label));
        if (gdrive) source = await this.resolveGdrive(gdrive.url, episodeUrl);
      }
      if (!source?.url) return { server: name, headers: {}, videoSources: [] };
      return {
        server: name,
        headers: { Referer: /mp4/i.test(name) ? "https://www.mp4upload.com/" : episodeUrl, "User-Agent": this.userAgent },
        videoSources: [{ url: source.url, type: source.type, quality: source.quality, subtitles: [] }],
      };
    } catch (error) {
      console.log("[AnimeIndo] Stream resolution failed", error?.message || error);
      return { server: name, headers: {}, videoSources: [] };
    }
  }
}
