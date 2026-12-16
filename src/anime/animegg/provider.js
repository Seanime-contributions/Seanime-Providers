/// <reference path="./online-streaming-provider.d.ts" />

class Provider {
  constructor() {
    this.base = "https://www.animegg.org";
  }

  getSettings() {
    return {
      episodeServers: ["GG-SUB", "GG-DUB"],
      supportsDub: true,
    };
  }

  // Decode common HTML entities in scraped titles for accurate matcher scoring
  decodeHtmlEntities(text) {
    return text
      .replace(/&#0*39;|&#x0*27;|&apos;/gi, "'")
      .replace(/&quot;/g, '"')
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&amp;/g, "&");
  }

  // Strip quotes/apostrophes inline ("Returner's" -> "Returners") and turn other punctuation into spaces
  sanitizeQuery(text) {
    return text
      .replace(/['’`´"“”]/g, "")
      .replace(/[:;!?.,/\\|()\[\]{}<>~@#$%^&*_+=–—-]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  // Format integer as English ordinal (handles 11th/12th/13th exceptions)
  toOrdinal(num) {
    const n = parseInt(num, 10);
    const mod100 = n % 100;
    if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
    switch (n % 10) {
      case 1:
        return `${n}st`;
      case 2:
        return `${n}nd`;
      case 3:
        return `${n}rd`;
      default:
        return `${n}th`;
    }
  }

  // Build ordered, deduplicated search candidates so exact matches stay fast
  // while punctuation-strict or alternate season titles still resolve
  buildSearchQueries(rawQuery) {
    const trimmed = (rawQuery || "").trim();
    if (!trimmed) return [];

    const candidates = [];
    const addCandidate = (q) => {
      const normalized = q.replace(/\s+/g, " ").trim();
      if (normalized && !candidates.includes(normalized)) {
        candidates.push(normalized);
      }
    };

    // 1. Raw query (fast path for entries indexed with punctuation, e.g. "Re:Zero")
    addCandidate(trimmed);

    // 2. Punctuation-stripped query (newer AnimeGG entries often omit apostrophes/quotes/colons)
    const sanitized = this.sanitizeQuery(trimmed);
    addCandidate(sanitized);

    // 3. Swap "2nd Season" <-> "Season 2" without dropping the season number (both raw and sanitized)
    for (const base of [trimmed, sanitized]) {
      if (/\b(\d+)(?:st|nd|rd|th)\s+season\b/i.test(base)) {
        addCandidate(base.replace(/\b(\d+)(?:st|nd|rd|th)\s+season\b/gi, "Season $1"));
      } else if (/\bseason\s+(\d+)\b/i.test(base)) {
        addCandidate(base.replace(/\bseason\s+(\d+)\b/gi, (_, num) => `${this.toOrdinal(num)} Season`));
      }
    }

    return candidates;
  }

  async fetchSearchResults(searchTerm, isDub) {
    const res = await fetch(`${this.base}/search/?q=${encodeURIComponent(searchTerm)}`);
    if (!res.ok) {
      throw new Error(`AnimeGG search failed with status ${res.status}`);
    }
    const html = await res.text();

    // Captures: [1] relative series path (/series/...), [2] display title inside <h2>
    const regex = /<a href="(\/series\/[^"]+)" class="mse">.*?<h2>(.*?)<\/h2>/gs;
    const results = [];
    let match;

    while ((match = regex.exec(html)) !== null) {
      const relativeUrl = match[1];
      const title = this.decodeHtmlEntities(match[2]).trim();
      const id = relativeUrl.replace("/series/", "");

      results.push({
        id: id,
        title: title,
        url: `${this.base}${relativeUrl}`,
        subOrDub: isDub ? "dub" : "sub",
      });
    }

    return results;
  }

  async search(query) {
    // Seanime passes `query.dub`; keep `query.opts.dub` as fallback for backwards compatibility
    const isDub = typeof query.dub === "boolean" ? query.dub : Boolean(query.opts && query.opts.dub);
    const candidates = this.buildSearchQueries(query.query);

    for (const candidate of candidates) {
      const results = await this.fetchSearchResults(candidate, isDub);
      if (results.length > 0) {
        return results;
      }
    }

    return [];
  }

  async findEpisodes(id) {
    const res = await fetch(`${this.base}/series/${id}`);
    if (!res.ok) {
      throw new Error(`AnimeGG episodes fetch failed with status ${res.status}`);
    }
    const html = await res.text();
    const episodes = [];

    // Captures: [1] episode href, [2] episode label (<strong>), [3] episode title (<i>)
    const epRegex = /<a href="([^"]+)" class="anm_det_pop">[\s\S]*?<strong>(.*?)<\/strong>[\s\S]*?<i class="anititle">(.*?)<\/i>/g;

    let match;
    while ((match = epRegex.exec(html)) !== null) {
      const href = match[1];
      const strongText = match[2];
      const italicText = match[3];

      // Prefer episode number from URL slug (-episode-N), fall back to trailing digits in label
      let epNumStr = href.match(/-episode-(\d+)/);
      let epNum = epNumStr ? parseInt(epNumStr[1]) : 0;

      if (!epNum) {
        const numMatch = strongText.match(/(\d+)$/);
        epNum = numMatch ? parseInt(numMatch[1]) : 0;
      }

      episodes.push({
        id: href,
        title: this.decodeHtmlEntities(italicText).trim(),
        number: epNum,
        url: `${this.base}${href}`,
      });
    }

    if (!episodes.length) throw new Error("No episodes found");
    return episodes;
  }

  async findEpisodeServer(episode, server) {
    const res = await fetch(episode.url);
    if (!res.ok) {
      throw new Error(`AnimeGG episode page failed with status ${res.status}`);
    }
    const html = await res.text();

    let targetTabId = server === "GG-DUB" ? "dubbed-Animegg" : "subbed-Animegg";

    // Fall back to the other audio track if the requested tab isn't present on the page
    if (!html.includes(`id="${targetTabId}"`)) {
      if (targetTabId === "subbed-Animegg" && html.includes('id="dubbed-Animegg"')) {
        targetTabId = "dubbed-Animegg";
        server = "GG-DUB";
      } else if (targetTabId === "dubbed-Animegg" && html.includes('id="subbed-Animegg"')) {
        targetTabId = "subbed-Animegg";
        server = "GG-SUB";
      } else {
        throw new Error("Selected server not found");
      }
    }

    const tabRegex = new RegExp(`<div id="${targetTabId}"[^>]*>\\s*<iframe src="(.*?)"`, "s");
    const iframeMatch = html.match(tabRegex);

    if (!iframeMatch) throw new Error("Embed iframe not found");

    const embedUrl = `${this.base}${iframeMatch[1]}`;
    const embedRes = await fetch(embedUrl);
    if (!embedRes.ok) {
      throw new Error(`AnimeGG embed fetch failed with status ${embedRes.status}`);
    }
    const embedHtml = await embedRes.text();

    // Extract inline `var videoSources = [...]` array from the embed player page
    const sourceMatch = embedHtml.match(/var\s+videoSources\s*=\s*(\[.*?\])/s);
    if (!sourceMatch) throw new Error("Video sources variable not found in embed");

    const rawSourceStr = sourceMatch[1];
    const parsedSources = [];

    // Parse JS object literals (unquoted keys, so not valid JSON) for file path + resolution label
    const objRegex = /{.*?file:\s*"(.*?)".*?label:\s*"(.*?)".*?}/g;
    let objMatch;
    while ((objMatch = objRegex.exec(rawSourceStr)) !== null) {
      parsedSources.push({ file: objMatch[1], label: objMatch[2] });
    }

    if (!parsedSources.length) throw new Error("No video sources parsed from embed");

    const bestSource = parsedSources.reduce((prev, current) => {
      const prevQuality = parseInt(prev.label) || 0;
      const currQuality = parseInt(current.label) || 0;
      return currQuality > prevQuality ? current : prev;
    });

    if (!bestSource) throw new Error("No valid video source item found");

    const headers = { Referer: this.base };

    return {
      server: server,
      headers: headers,
      videoSources: [
        {
          url: `${this.base}${bestSource.file}`,
          quality: bestSource.label,
          type: "mp4",
          headers: headers,
        },
      ],
    };
  }
}
