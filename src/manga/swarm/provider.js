class Provider {
  constructor() {
    this.baseURL = "https://swarm.ws";
    this.userAgent =
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36";
  }

  getSettings() {
    return {
      supportsMultiLanguage: true,
      supportsMultiScanlator: true,
    };
  }

  requestHeaders(referer = `${this.baseURL}/`) {
    return {
      Accept: "application/json, text/html;q=0.9, */*;q=0.8",
      Referer: referer,
      "User-Agent": this.userAgent,
    };
  }

  async fetchText(url, referer) {
    const response = await fetch(url, {
      headers: this.requestHeaders(referer),
      timeout: 35,
    });
    if (!response.ok) {
      throw new Error(`Request failed: ${response.status} ${response.statusText}`);
    }
    return await response.text();
  }

  async fetchJSON(url) {
    const response = await fetch(url, {
      headers: this.requestHeaders(),
      timeout: 35,
    });
    if (!response.ok) {
      throw new Error(`Request failed: ${response.status} ${response.statusText}`);
    }
    return await response.json();
  }

  decodeFlightArray(encodedArray) {
    // Next.js Flight embeds JSON inside a quoted string with escaped quotes.
    return JSON.parse(JSON.parse('"' + encodedArray + '"'));
  }

  chapterURL(slug, number, rank) {
    const path = `${this.baseURL}/comic/${encodeURIComponent(slug)}/chapter/${encodeURIComponent(number)}`;
    const rankKey = String(rank || "").trim();
    return /^[a-z0-9_-]+$/i.test(rankKey) ? `${path}?${encodeURIComponent(rankKey)}` : path;
  }

  normalizeLanguage(language) {
    const value = String(language || "").trim().toLowerCase();
    if (!value) return undefined;
    return /^es(?:-|$)/.test(value) ? "es" : value;
  }

  async search(opts) {
    try {
      const query = new URLSearchParams({
        limit: "50",
        offset: "0",
        order: "last_updated",
        title: (opts.query || "").trim(),
      });
      const data = await this.fetchJSON(`${this.baseURL}/api/comic/search?${query}`);
      if (data?.result !== "ok" || !Array.isArray(data.data)) return [];

      return data.data
        .filter((comic) => comic && (comic.url || comic.id) && comic.title)
        .map((comic) => ({
          id: String(comic.url || comic.id),
          title: comic.title,
          synonyms: Array.isArray(comic.alt_titles) ? comic.alt_titles : [],
          image: comic.cover || comic.covers?.[0],
        }));
    } catch (error) {
      console.error("[Swarm] Search failed:", error);
      return [];
    }
  }

  async findChapters(mangaId) {
    try {
      const slug = String(mangaId).replace(/^\/+|\/+$/g, "");
      if (!slug || slug.includes("..")) return [];
      const url = `${this.baseURL}/comic/${encodeURIComponent(slug)}`;
      const html = await this.fetchText(url, url);
      const match = html.match(/\\"chapters\\":(\[[\s\S]*?\])\}\}\]\]/);
      if (!match) {
        console.error("[Swarm] Could not locate the chapter data in the comic page.");
        return [];
      }

      const records = this.decodeFlightArray(match[1]);
      if (!Array.isArray(records)) return [];

      const chapters = records
        .filter((item) => item && item.number !== undefined && item.number !== null)
        .map((item) => {
          const number = String(item.number).trim();
          const rank = typeof item.rank === "string" ? item.rank.trim() : "";
          const chapterUrl = this.chapterURL(slug, number, rank);
          const publishedDate = item.published_date && item.published_date !== "$undefined"
            ? item.published_date
            : undefined;
          const uploadDate = item.upload_date && item.upload_date !== "$undefined"
            ? item.upload_date
            : undefined;
          return {
            id: JSON.stringify({ slug, number, rank, recordId: String(item.id || "") }),
            url: chapterUrl,
            title: item.title || `Chapter ${number}`,
            chapter: number,
            language: this.normalizeLanguage(item.lang),
            scanlator: item.source_name || item.source || item.scan_group || undefined,
            updatedAt: publishedDate || uploadDate,
            _sortNumber: Number.parseFloat(number),
          };
        })
        .sort((a, b) => {
          const an = Number.isFinite(a._sortNumber) ? a._sortNumber : Number.POSITIVE_INFINITY;
          const bn = Number.isFinite(b._sortNumber) ? b._sortNumber : Number.POSITIVE_INFINITY;
          return an - bn;
        });

      const languageIndexes = new Map();
      return chapters.map(({ _sortNumber, ...chapter }) => {
        const language = chapter.language || "";
        const index = languageIndexes.get(language) || 0;
        languageIndexes.set(language, index + 1);
        return { ...chapter, index };
      });
    } catch (error) {
      console.error("[Swarm] Finding chapters failed:", error);
      return [];
    }
  }

  async findChapterPages(chapterId) {
    try {
      let details;
      try {
        details = JSON.parse(String(chapterId));
      } catch (_error) {
        console.error("[Swarm] Invalid chapter identifier.");
        return [];
      }

      const slug = String(details?.slug || "").replace(/^\/+|\/+$/g, "");
      const number = String(details?.number || "").trim();
      const rank = typeof details?.rank === "string" ? details.rank.trim() : "";
      if (!slug || !number || slug.includes("..")) return [];

      const chapterUrl = this.chapterURL(slug, number, rank);
      const html = await this.fetchText(chapterUrl, chapterUrl);
      const match = html.match(/\\"paths\\":(\[[\s\S]*?\])[,}]/);
      if (!match) {
        console.error("[Swarm] Could not locate image paths in the chapter page.");
        return [];
      }

      const paths = this.decodeFlightArray(match[1]);
      if (!Array.isArray(paths)) return [];
      return paths
        .filter((path) => typeof path === "string" && path.length > 0)
        .map((path, index) => ({
          url: new URL(path, this.baseURL).toString(),
          index,
          headers: {
            Referer: chapterUrl,
            "User-Agent": this.userAgent,
          },
        }));
    } catch (error) {
      console.error("[Swarm] Finding chapter pages failed:", error);
      return [];
    }
  }
}
