class Provider {
  constructor() {
    this.api = "https://manhuaplus.top";
    this.userAgent =
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
  }

  getSettings() {
    return {
      supportsMultiLanguage: false,
      supportsMultiScanlator: false,
    };
  }

  async fetchHTML(url, referer = `${this.api}/`) {
    const response = await fetch(url, {
      headers: {
        "User-Agent": this.userAgent,
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        Referer: referer,
      },
    });
    if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
    return response.text();
  }

  async fetchJSON(url, referer) {
    const response = await fetch(url, {
      headers: {
        "User-Agent": this.userAgent,
        Accept: "application/json, text/javascript, */*; q=0.01",
        "X-Requested-With": "XMLHttpRequest",
        Referer: referer || `${this.api}/`,
      },
    });
    if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
    return response.json();
  }

  decodeHTML(value) {
    return String(value || "")
      .replace(/&amp;/gi, "&")
      .replace(/&quot;/gi, '"')
      .replace(/&#39;|&apos;/gi, "'")
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
      .replace(/&nbsp;/gi, " ")
      .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
      .replace(/&#x([\da-f]+);/gi, (_, code) => String.fromCharCode(parseInt(code, 16)));
  }

  getAttribute(tag, name) {
    const escapedName = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const match = tag.match(
      new RegExp(`\\b${escapedName}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'=<>\x60]+))`, "i"),
    );
    return match ? this.decodeHTML(match[1] ?? match[2] ?? match[3]) : "";
  }

  stripTags(value) {
    return this.decodeHTML(String(value || "").replace(/<[^>]*>/g, " "))
      .replace(/\s+/g, " ")
      .trim();
  }

  absoluteURL(value) {
    if (!value) return "";
    const secureValue = value.replace(/^http:\/\//i, "https://");
    try {
      return new URL(secureValue, `${this.api}/`).toString();
    } catch (_) {
      return "";
    }
  }

  findAnchorWithClass(html, className) {
    const anchors = html.match(/<a\b[^>]*>[\s\S]*?<\/a\s*>/gi) || [];
    return anchors.find((anchor) => {
      const openingTag = anchor.match(/^<a\b[^>]*>/i)?.[0] || "";
      return this.getAttribute(openingTag, "class").split(/\s+/).includes(className);
    }) || "";
  }

  async search(opts) {
    try {
      const query = String(opts?.query || "").trim();
      if (!query) return [];
      const encodedQuery = encodeURIComponent(query).replace(/%20/g, "+");
      const html = await this.fetchHTML(`${this.api}/search?keyword=${encodedQuery}`);
      const figures = html.match(/<figure\b[^>]*>[\s\S]*?<\/figure\s*>/gi) || [];
      const results = [];
      const seen = new Set();

      for (const figure of figures) {
        const titleAnchor = this.findAnchorWithClass(figure, "jtip");
        const anchor = titleAnchor || (figure.match(/<a\b[^>]*>[\s\S]*?<\/a\s*>/i) || [""])[0];
        const openingTag = anchor.match(/^<a\b[^>]*>/i)?.[0] || "";
        const href = this.getAttribute(openingTag, "href");
        let mangaURL;
        try {
          mangaURL = new URL(href, `${this.api}/`);
        } catch (_) {
          continue;
        }
        const mangaPath = mangaURL.pathname.replace(/^\/+|\/+$/g, "");
        if (!/^manga\//i.test(mangaPath) || seen.has(mangaPath)) continue;

        const title = this.getAttribute(openingTag, "title") || this.stripTags(
          anchor.replace(/^<a\b[^>]*>/i, "").replace(/<\/a\s*>$/i, ""),
        );
        if (!title) continue;

        const imageTag = figure.match(/<img\b[^>]*>/i)?.[0] || "";
        const image = this.absoluteURL(
          this.getAttribute(imageTag, "data-original") ||
            this.getAttribute(imageTag, "data-src") ||
            this.getAttribute(imageTag, "src"),
        );
        results.push({ id: mangaPath, title: this.decodeHTML(title).trim(), image });
        seen.add(mangaPath);
      }
      return results;
    } catch (error) {
      console.error("[ManhuaPlus] Search failed:", error);
      return [];
    }
  }

  mangaPageURL(id) {
    const value = String(id || "").trim();
    if (!value) return "";
    if (/^https?:\/\//i.test(value)) return value;
    const path = /^manga\//i.test(value) ? value : `manga/${value.replace(/^\/+/, "")}`;
    try {
      return new URL(path, `${this.api}/`).toString();
    } catch (_) {
      return "";
    }
  }

  parseChapterNumber(title, href) {
    const fromTitle = String(title || "").match(/(?:chapter|ch\.?)[\s:#-]*(\d+(?:\.\d+)?)/i);
    const fromPath = String(href || "").match(/\/chapter-(\d+(?:\.\d+)?)(?:[-/?#]|$)/i);
    return (fromTitle && fromTitle[1]) || (fromPath && fromPath[1]) || "0";
  }

  async findChapters(mangaId) {
    try {
      const mangaURL = this.mangaPageURL(mangaId);
      if (!mangaURL) return [];
      const html = await this.fetchHTML(mangaURL);
      const anchors = html.match(/<a\b[^>]*>[\s\S]*?<\/a\s*>/gi) || [];
      const chapters = [];
      const seen = new Set();

      for (const anchor of anchors) {
        const openingTag = anchor.match(/^<a\b[^>]*>/i)?.[0] || "";
        const href = this.getAttribute(openingTag, "href");
        const chapterMatch = href.match(/\/manga\/([^/?#]+)\/chapter-(\d+(?:\.\d+)?)(?:[-/?#]|$)/i);
        if (!chapterMatch) continue;

        const expectedSlug = new URL(mangaURL).pathname.match(/\/manga\/([^/]+)/i)?.[1] || "";
        if (expectedSlug && chapterMatch[1].toLowerCase() !== expectedSlug.toLowerCase()) continue;
        const apiId = this.getAttribute(openingTag, "data-id");
        const chapterURL = this.absoluteURL(href);
        const chapter = this.parseChapterNumber(this.getAttribute(openingTag, "title"), href);
        const anchorContent = anchor.replace(/^<a\b[^>]*>/i, "").replace(/<\/a\s*>$/i, "");
        const titleContent = anchorContent.replace(/<i\b[^>]*class\s*=\s*["'][^"']*\btime\b[^"']*["'][^>]*>[\s\S]*?<\/i\s*>/gi, " ");
        const title = this.getAttribute(openingTag, "title") || this.stripTags(titleContent) || `Chapter ${chapter}`;
        if (!apiId || !chapterURL) {
          console.warn(`[ManhuaPlus] Skipping chapter without AJAX chapter id or URL: ${href}`);
          continue;
        }

        const id = `${apiId}:::${chapterURL}`;
        if (seen.has(id)) continue;
        chapters.push({ id, url: chapterURL, title, chapter, index: chapters.length });
        seen.add(id);
      }

      chapters.sort((a, b) => {
        const difference = Number(a.chapter) - Number(b.chapter);
        return Number.isNaN(difference) || difference === 0 ? a.index - b.index : difference;
      });
      chapters.forEach((chapter, index) => {
        chapter.index = index;
      });
      return chapters;
    } catch (error) {
      console.error("[ManhuaPlus] Chapter-list scrape failed:", error);
      return [];
    }
  }

  async findChapterPages(chapterId) {
    try {
      const value = String(chapterId || "");
      const separator = value.indexOf(":::");
      const apiId = separator === -1 ? value : value.slice(0, separator);
      const chapterURL = separator === -1 ? `${this.api}/` : value.slice(separator + 3);
      if (!apiId) return [];

      const endpoint = `${this.api}/ajax/image/list/chap/${encodeURIComponent(apiId)}`;
      const response = await this.fetchJSON(endpoint, chapterURL);
      if (!response || response.status === false || typeof response.html !== "string") return [];

      const imageTags = response.html.match(/<img\b[^>]*>/gi) || [];
      const foundPages = [];
      for (const tag of imageTags) {
        const imageValue =
          this.getAttribute(tag, "data-src") ||
          this.getAttribute(tag, "data-original") ||
          this.getAttribute(tag, "src");
        const imageURL = this.absoluteURL(imageValue);
        if (!imageURL) continue;
        const rawIndex = this.getAttribute(tag, "data-index");
        const pageIndex = rawIndex && Number.isFinite(Number(rawIndex)) ? Number(rawIndex) : foundPages.length + 1;
        foundPages.push({ url: imageURL, pageIndex });
      }

      foundPages.sort((a, b) => a.pageIndex - b.pageIndex);
      return foundPages.map((page, index) => ({
        url: page.url,
        index,
        headers: { Referer: chapterURL || `${this.api}/` },
      }));
    } catch (error) {
      console.error("[ManhuaPlus] Page-list request failed:", error);
      return [];
    }
  }
}
