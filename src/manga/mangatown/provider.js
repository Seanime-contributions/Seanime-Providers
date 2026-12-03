class Provider {
  constructor() {
    this.api = "https://www.mangatown.com";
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
      const classes = this.getAttribute(openingTag, "class").split(/\s+/);
      return classes.includes(className);
    }) || "";
  }

  async search(opts) {
    try {
      const query = String(opts?.query || "").trim();
      if (!query) return [];
      const url = `${this.api}/search?name=${encodeURIComponent(query)}`;
      const html = await this.fetchHTML(url);
      const items = html.match(/<li\b[^>]*>[\s\S]*?<\/li\s*>/gi) || [];
      const results = [];
      const seen = new Set();

      for (const item of items) {
        const coverAnchor = this.findAnchorWithClass(item, "manga_cover");
        if (!coverAnchor) continue;
        const coverOpeningTag = coverAnchor.match(/^<a\b[^>]*>/i)?.[0] || "";
        const href = this.getAttribute(coverOpeningTag, "href");
        const match = href.match(/\/manga\/([^/?#]+)\/?(?:[?#].*)?$/i);
        if (!match) continue;
        const id = this.decodeHTML(match[1]);
        if (seen.has(id)) continue;

        const titleBlock = item.match(/<p\b[^>]*class\s*=\s*["'][^"']*\btitle\b[^"']*["'][^>]*>([\s\S]*?)<\/p\s*>/i)?.[1] || "";
        const titleAnchor = titleBlock.match(/<a\b[^>]*>([\s\S]*?)<\/a\s*>/i);
        const title =
          this.getAttribute(coverOpeningTag, "title") ||
          (titleAnchor ? this.stripTags(titleAnchor[1]) : "") ||
          this.stripTags(coverAnchor.replace(/^<a\b[^>]*>/i, "").replace(/<\/a\s*>$/i, ""));
        if (!title) continue;

        const imageTag = item.match(/<img\b[^>]*>/i)?.[0] || "";
        const image = this.absoluteURL(
          this.getAttribute(imageTag, "src") ||
            this.getAttribute(imageTag, "data-src") ||
            this.getAttribute(imageTag, "data-original"),
        );
        results.push({ id, title: this.decodeHTML(title).trim(), image });
        seen.add(id);
      }
      return results;
    } catch (error) {
      console.error("[MangaTown] Search failed:", error);
      return [];
    }
  }

  mangaSlug(id) {
    const value = String(id || "");
    const fromURL = value.match(/\/manga\/([^/?#]+)/i);
    return fromURL ? fromURL[1] : value.replace(/^\/+|\/+$/g, "");
  }

  chapterNumber(title, href) {
    const fromTitle = String(title || "").match(/(?:chapter|chap(?:ter)?\.?|ch\.?)[\s:#-]*(\d+(?:\.\d+)?)/i);
    const fromURL = String(href || "").match(/\/c(\d+(?:\.\d+)?)(?:\/|$)/i);
    const fallback = String(title || "").match(/(\d+(?:\.\d+)?)(?!.*\d)/);
    return (fromTitle && fromTitle[1]) || (fromURL && fromURL[1]) || (fallback && fallback[1]) || "0";
  }

  async findChapters(mangaId) {
    try {
      const slug = this.mangaSlug(mangaId);
      if (!slug) return [];
      const mangaURL = `${this.api}/manga/${encodeURIComponent(slug)}/`;
      const html = await this.fetchHTML(mangaURL);
      const anchors = html.match(/<a\b[^>]*>[\s\S]*?<\/a\s*>/gi) || [];
      const chapters = [];
      const seen = new Set();

      for (const anchor of anchors) {
        const openingTag = anchor.match(/^<a\b[^>]*>/i)?.[0] || "";
        const href = this.getAttribute(openingTag, "href");
        const pathMatch = href.match(/\/manga\/([^/?#]+)\/(c\d+(?:\.\d+)?)(?:\/|$)/i);
        if (!pathMatch || pathMatch[1].toLowerCase() !== slug.toLowerCase()) continue;

        const chapterPath = `manga/${pathMatch[1]}/${pathMatch[2]}`;
        if (seen.has(chapterPath)) continue;
        const title = this.stripTags(anchor.replace(/^<a\b[^>]*>/i, "").replace(/<\/a\s*>$/i, ""));
        const chapter = this.chapterNumber(title, href);
        chapters.push({
          id: chapterPath,
          url: this.absoluteURL(href),
          title: title || `Chapter ${chapter}`,
          chapter,
          index: chapters.length,
        });
        seen.add(chapterPath);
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
      console.error("[MangaTown] Chapter-list scrape failed:", error);
      return [];
    }
  }

  async findChapterPages(chapterId) {
    try {
      let chapterAddress = String(chapterId || "").replace(/^\/+/, "");
      if (!chapterAddress.endsWith("/")) chapterAddress += "/";
      const chapterURL = new URL(chapterAddress, `${this.api}/`).toString();
      const html = await this.fetchHTML(chapterURL);
      const totalMatch = html.match(/\bvar\s+total_pages\s*=\s*["']?(\d+)/i);
      const totalPages = totalMatch ? Number(totalMatch[1]) : 0;
      const firstImageURL = this.readerImageURL(html);
      if (!firstImageURL) return [];

      const firstImage = new URL(firstImageURL);
      const sequenceMatch = firstImage.pathname.match(/^(.*\/)([a-z])(\d+)(\.[^/.]+)$/i);
      if (sequenceMatch) {
        const count = totalPages > 0 ? totalPages : 1;
        const pages = [];
        for (let page = 1; page <= count; page++) {
          const pageURL = new URL(firstImage.toString());
          const pageNumber = String(page).padStart(sequenceMatch[3].length, "0");
          pageURL.pathname = `${sequenceMatch[1]}${sequenceMatch[2]}${pageNumber}${sequenceMatch[4]}`;
          pages.push({ url: pageURL.toString(), index: page - 1, headers: { Referer: `${this.api}/` } });
        }
        console.log(`[MangaTown] Reader reports ${count} pages; generated ${pages.length} image URLs from ${firstImage.host}.`);
        return pages;
      }

      const pageTargets = this.readerPageTargets(html, chapterURL, totalPages);
      const count = totalPages || pageTargets.length || 1;
      const targetByPage = new Map(pageTargets.map((target) => [target.page, target.url]));
      for (let page = 1; page <= count; page++) {
        if (!targetByPage.has(page)) {
          targetByPage.set(page, page === 1 ? chapterURL : new URL(`${page}.html`, chapterURL).toString());
        }
      }

      const pages = [];
      for (let page = 1; page <= count; page++) {
        const readerURL = targetByPage.get(page);
        const readerHTML = page === 1 ? html : await this.fetchHTML(readerURL);
        const imageURL = this.readerImageURL(readerHTML);
        if (!imageURL) {
          console.warn(`[MangaTown] No reader image found on page ${page} (${readerURL}).`);
          continue;
        }
        pages.push({ url: imageURL, index: page - 1, headers: { Referer: `${this.api}/` } });
      }
      console.log(`[MangaTown] Crawled ${pages.length}/${count} reader pages; image host from page 1: ${firstImage.host}.`);
      return pages;
    } catch (error) {
      console.error("[MangaTown] Page scrape failed:", error);
      return [];
    }
  }

  readerImageURL(html) {
    const imageTags = html.match(/<img\b[^>]*>/gi) || [];
    const readerImage = imageTags.find((tag) => this.getAttribute(tag, "id").toLowerCase() === "image");
    if (readerImage) return this.absoluteURL(this.getAttribute(readerImage, "src"));
    const fallbackImage = imageTags.find((tag) => /\/compressed\/[a-z]\d+\./i.test(this.getAttribute(tag, "src")));
    return fallbackImage ? this.absoluteURL(this.getAttribute(fallbackImage, "src")) : "";
  }

  readerPageTargets(html, chapterURL, totalPages) {
    const pageSelectMatch = html.match(
      /<div\b(?=[^>]*\bclass\s*=\s*["'][^"']*\bpage_select\b[^"']*["'])[^>]*>([\s\S]*?)<\/div\s*>/i,
    );
    const pageSelect = pageSelectMatch ? pageSelectMatch[1] : "";
    const targets = new Map();
    const addTarget = (href, label) => {
      if (!href) return;
      const pageFromLabel = String(label || "").trim().match(/^0*(\d+)$/);
      let page = pageFromLabel ? Number(pageFromLabel[1]) : 0;
      let url;
      try {
        url = new URL(href, chapterURL).toString();
      } catch (_) {
        return;
      }
      if (!page) {
        const pageFromPath = new URL(url).pathname.match(/\/(\d+)\.html$/i);
        if (pageFromPath) page = Number(pageFromPath[1]);
      }
      if (page > 0 && (!totalPages || page <= totalPages)) targets.set(page, url);
    };

    const anchors = pageSelect.match(/<a\b[^>]*>[\s\S]*?<\/a\s*>/gi) || [];
    for (const anchor of anchors) {
      const openingTag = anchor.match(/^<a\b[^>]*>/i)?.[0] || "";
      addTarget(this.getAttribute(openingTag, "href"), this.stripTags(anchor.replace(/^<a\b[^>]*>/i, "").replace(/<\/a\s*>$/i, "")));
    }
    const options = pageSelect.match(/<option\b[^>]*>[\s\S]*?<\/option\s*>/gi) || [];
    for (const option of options) {
      const openingTag = option.match(/^<option\b[^>]*>/i)?.[0] || "";
      addTarget(this.getAttribute(openingTag, "value"), this.stripTags(option.replace(/^<option\b[^>]*>/i, "").replace(/<\/option\s*>$/i, "")));
    }

    if (!targets.size) targets.set(1, chapterURL);
    return Array.from(targets, ([page, url]) => ({ page, url })).sort((a, b) => a.page - b.page);
  }
}
