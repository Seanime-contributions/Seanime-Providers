/// <reference path="../online-streaming-provider.d.ts" />

class Provider {
  constructor() {
    this.base = "https://blakiteapi.xyz";
    this.catalogURL = `${this.base}/api/getAllAnime.php`;
    this.videoBase = "https://hugh.cdn.rumble.cloud/video/";
    this.userAgent =
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36";
    this.catalog = null;
    this.catalogFetchedAt = 0;
    this.catalogPromise = null;
    this.catalogTtlMs = 5 * 60 * 1000;
  }

  getSettings() {
    return {
      episodeServers: ["Blakite"],
      supportsDub: true,
    };
  }

  async request(url, referer = `${this.base}/`, accept = "*/*") {
    const response = await fetch(url, {
      headers: {
        Accept: accept,
        Referer: referer,
        "User-Agent": this.userAgent,
      },
      timeout: 20000,
    });
    if (!response.ok) {
      throw new Error(`Blakite request failed (HTTP ${response.status}) for ${url}`);
    }
    return response;
  }

  async getCatalog() {
    if (this.catalog && Date.now() - this.catalogFetchedAt < this.catalogTtlMs) {
      return this.catalog;
    }
    if (this.catalogPromise) return this.catalogPromise;

    this.catalogPromise = (async () => {
      const response = await this.request(
        this.catalogURL,
        `${this.base}/`,
        "application/json, text/plain, */*",
      );
      const payload = await response.json();
      if (!payload || payload.success !== true || !payload.data || typeof payload.data !== "object") {
        throw new Error("Blakite returned an invalid anime catalog.");
      }
      this.catalog = payload.data;
      this.catalogFetchedAt = Date.now();
      return this.catalog;
    })();

    try {
      return await this.catalogPromise;
    } finally {
      this.catalogPromise = null;
    }
  }

  getCatalogRecords(catalog) {
    const records = [];
    for (const category of ["movies", "series", "dramas"]) {
      const collection = catalog && catalog[category];
      if (Array.isArray(collection)) {
        collection.forEach((record, index) => {
          if (record && typeof record === "object") {
            records.push({ category, key: String(record.tmdbId || index), record });
          }
        });
      } else if (collection && typeof collection === "object") {
        for (const [key, record] of Object.entries(collection)) {
          if (record && typeof record === "object") records.push({ category, key, record });
        }
      }
    }
    return records;
  }

  normalizeText(value) {
    return String(value || "")
      .toLowerCase()
      .replace(/&amp;/g, "&")
      .replace(/[’‘`´]/g, "'")
      // Strip punctuation without Unicode property escapes, which are not
      // consistently supported by the embedded Seanime JavaScript runtime.
      .replace(/[\u0000-\u0020\u0021-\u002F\u003A-\u0040\u005B-\u0060\u007B-\u007E\u2010-\u2027\u3000-\u303F]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  getSearchQueries(options) {
    const queries = [];
    const add = (value) => {
      if (typeof value !== "string") return;
      const text = value.trim();
      if (text && !queries.includes(text)) queries.push(text);
    };

    if (typeof options === "string") {
      add(options);
      return queries;
    }

    add(options && options.query);
    const media = options && options.media;
    if (media) {
      add(media.englishTitle);
      add(media.romajiTitle);
      add(media.title);
      if (Array.isArray(media.synonyms)) media.synonyms.forEach(add);
    }
    return queries;
  }

  getRecordTitles(record) {
    const metadata = record && (record.TMDB_DATA || record.tmdbData) || {};
    const titles = [
      record && record.title,
      record && record.englishTitle,
      record && record.romajiTitle,
      record && record.originalTitle,
      metadata.title,
      metadata.name,
      metadata.originalTitle,
      metadata.original_name,
    ];
    if (record && Array.isArray(record.synonyms)) titles.push(...record.synonyms);
    if (record && Array.isArray(record.alternativeTitles)) titles.push(...record.alternativeTitles);
    return titles.filter((title) => typeof title === "string" && title.trim());
  }

  scoreRecord(record, query) {
    return this.getRecordTitles(record).reduce(
      (best, title) => Math.max(best, this.scoreTitle(title, query)),
      0,
    );
  }

  parseSeasonQuery(value) {
    const query = String(value || "").trim();
    let match = query.match(/\bseason\s*#?\s*(\d+)\b/i);
    if (match) {
      return {
        raw: query,
        title: query.replace(match[0], " ").replace(/[\s:,-]+$/g, "").trim(),
        season: Number(match[1]),
        explicit: true,
      };
    }

    match = query.match(/\bs\s*0*(\d+)\s*$/i);
    if (match) {
      return {
        raw: query,
        title: query.slice(0, match.index).replace(/[\s:,-]+$/g, "").trim(),
        season: Number(match[1]),
        explicit: true,
      };
    }

    match = query.match(/(?:\s+|-)(\d+)\s*$/);
    if (match && query.slice(0, match.index).trim()) {
      return {
        raw: query,
        title: query.slice(0, match.index).replace(/[\s:,-]+$/g, "").trim(),
        season: Number(match[1]),
        explicit: false,
      };
    }

    return { raw: query, title: query, season: null, explicit: false };
  }

  getSeasons(record) {
    const seasons = record && record.seasons;
    if (!seasons || typeof seasons !== "object" || Array.isArray(seasons)) return [];

    return Object.entries(seasons)
      .map(([key, value]) => {
        const seasonNumber = Number(value && value.seasonNumber != null ? value.seasonNumber : key);
        const totalEpisodes = Number(value && value.totalEpisodes) || 0;
        return {
          number: seasonNumber,
          totalEpisodes,
          data: value || {},
        };
      })
      .filter((season) => Number.isInteger(season.number) && season.number > 0)
      .sort((left, right) => left.number - right.number);
  }

  getDubState(record) {
    const text = `${record && record.title || ""} ${record && record.language || ""}`;
    if (/\b(dubbed|dub)\b/i.test(text)) return "dub";
    if (/\b(subbed|sub)\b/i.test(text)) return "sub";
    return "both";
  }

  scoreTitle(title, query) {
    const normalizedTitle = this.normalizeText(title);
    const normalizedQuery = this.normalizeText(query);
    if (!normalizedTitle || !normalizedQuery) return 0;
    if (normalizedTitle === normalizedQuery) return 100;
    if (normalizedTitle.startsWith(normalizedQuery)) return 80;
    if (normalizedTitle.includes(normalizedQuery)) return 60;

    const queryWords = normalizedQuery.split(" ").filter(Boolean);
    if (queryWords.length && queryWords.every((word) => normalizedTitle.includes(word))) return 40;
    return 0;
  }

  makeSearchResult(item, selectedSeason = null) {
    const record = item.record;
    const tmdbId = String(record.tmdbId || item.key);
    const seasons = this.getSeasons(record);
    const seasonNumber = selectedSeason != null
      ? selectedSeason
      : seasons.length ? seasons[0].number : 1;
    const title = String(record.title || tmdbId);
    const displayTitle = selectedSeason == null ? title : `${title} - Season ${selectedSeason}`;
    const episodeURL = `${this.base}/embed/${encodeURIComponent(tmdbId)}/${seasonNumber}-1`;

    return {
      id: JSON.stringify({ category: item.category, key: item.key, tmdbId, season: selectedSeason }),
      title: displayTitle,
      url: episodeURL,
      subOrDub: this.getDubState(record),
    };
  }

  async search(options) {
    const queries = this.getSearchQueries(options);
    if (!queries.length) return [];

    try {
      const catalog = await this.getCatalog();
      const records = this.getCatalogRecords(catalog);
      for (const rawQuery of queries) {
        const parsed = this.parseSeasonQuery(rawQuery);
        const fullQuery = this.normalizeText(rawQuery);
        const hasExactFullTitle = records.some((item) =>
          this.getRecordTitles(item.record).some((title) => this.normalizeText(title) === fullQuery),
        );
        const trySeason = parsed.season != null && parsed.title && !(hasExactFullTitle && !parsed.explicit);

        if (trySeason) {
          const matching = records
            .map((item) => ({ item, score: this.scoreRecord(item.record, parsed.title) }))
            .filter((entry) => entry.score > 0)
            .sort((left, right) => right.score - left.score);
          const seasonal = [];
          for (const { item } of matching) {
            const foundSeason = this.getSeasons(item.record).find((season) => season.number === parsed.season);
            if (foundSeason) seasonal.push(this.makeSearchResult(item, foundSeason.number));
          }
          if (seasonal.length) return seasonal;
          if (parsed.explicit) continue;
        }

        const queryForTitle = trySeason && !parsed.explicit ? parsed.title : rawQuery;
        const results = records
          .map((item) => ({ item, score: this.scoreRecord(item.record, queryForTitle) }))
          .filter((entry) => entry.score > 0)
          .sort((left, right) => right.score - left.score)
          .map(({ item }) => this.makeSearchResult(item));

        const seen = new Set();
        const uniqueResults = results.filter((result) => {
          const identity = `${result.id}\u0000${result.title}`;
          if (seen.has(identity)) return false;
          seen.add(identity);
          return true;
        });
        if (uniqueResults.length) return uniqueResults;
      }
      return [];
    } catch (error) {
      console.error("[Blakite] Catalog search failed:", error && error.message || error);
      return [];
    }
  }

  parseSearchResultId(value) {
    try {
      const parsed = JSON.parse(String(value || ""));
      if (parsed && typeof parsed === "object" && parsed.tmdbId) return parsed;
    } catch (_) {
      // Accept a plain catalog id for compatibility with manually supplied IDs.
    }
    return { category: "", key: String(value || ""), tmdbId: String(value || ""), season: null };
  }

  findCatalogRecord(catalog, parsedId) {
    const categories = parsedId.category ? [parsedId.category] : ["movies", "series", "dramas"];
    for (const category of categories) {
      const collection = catalog && catalog[category];
      if (!collection) continue;
      const entries = Array.isArray(collection)
        ? collection.map((record, index) => [String(record && record.tmdbId || index), record])
        : Object.entries(collection);
      const found = entries.find(([key, record]) =>
        String(key) === String(parsedId.key) || String(record && record.tmdbId) === String(parsedId.tmdbId),
      );
      if (found && found[1]) return { category, key: found[0], record: found[1] };
    }
    return null;
  }

  makeEpisode(tmdbId, seasonNumber, episodeNumber, displayNumber, title) {
    const url = `${this.base}/embed/${encodeURIComponent(tmdbId)}/${seasonNumber}-${episodeNumber}`;
    return {
      id: JSON.stringify({ tmdbId, season: seasonNumber, episode: episodeNumber }),
      number: displayNumber,
      title,
      url,
    };
  }

  async findEpisodes(id) {
    try {
      const catalog = await this.getCatalog();
      const parsedId = this.parseSearchResultId(id);
      const item = this.findCatalogRecord(catalog, parsedId);
      if (!item) return [];

      const record = item.record;
      const tmdbId = String(record.tmdbId || parsedId.tmdbId || item.key);
      const seasons = this.getSeasons(record);
      const selectedSeason = parsedId.season == null ? null : Number(parsedId.season);
      const seasonsToRead = selectedSeason == null
        ? seasons
        : seasons.filter((season) => season.number === selectedSeason);

      if (seasonsToRead.length) {
        const episodes = [];
        for (const season of seasonsToRead) {
          const total = Math.max(0, Math.floor(season.totalEpisodes));
          for (let episodeNumber = 1; episodeNumber <= total; episodeNumber++) {
            const displayNumber = selectedSeason == null ? episodes.length + 1 : episodeNumber;
            const episodeTitle = selectedSeason == null
              ? `Season ${season.number} · Episode ${episodeNumber}`
              : `Episode ${episodeNumber}`;
            episodes.push(this.makeEpisode(tmdbId, season.number, episodeNumber, displayNumber, episodeTitle));
          }
        }
        return episodes;
      }

      // Blakite lists feature films without a seasons map; expose the movie as one episode.
      if (String(record.type || "").toLowerCase() === "movie") {
        return [this.makeEpisode(tmdbId, 1, 1, 1, String(record.title || "Movie"))];
      }

      // Some series records carry their count at the root rather than under seasons.
      const rootEpisodeCount = Math.max(0, Math.floor(Number(record.totalEpisodes) || 0));
      return Array.from({ length: rootEpisodeCount }, (_, index) => {
        const episodeNumber = index + 1;
        return this.makeEpisode(tmdbId, 1, episodeNumber, episodeNumber, `Episode ${episodeNumber}`);
      });
    } catch (error) {
      console.error("[Blakite] Episode list failed:", error && error.message || error);
      return [];
    }
  }

  extractCFG(html) {
    const source = String(html || "");
    const assignment = /(?:window\s*\.\s*)?CFG\s*=\s*/i.exec(source);
    if (!assignment) throw new Error("Player configuration (CFG) was not found in the embed page.");

    let cursor = assignment.index + assignment[0].length;
    while (/\s/.test(source[cursor] || "")) cursor++;
    if (source[cursor] !== "{") throw new Error("Blakite player CFG was not a JSON object.");

    const start = cursor;
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (; cursor < source.length; cursor++) {
      const character = source[cursor];
      if (inString) {
        if (escaped) escaped = false;
        else if (character === "\\") escaped = true;
        else if (character === '"') inString = false;
        continue;
      }
      if (character === '"') inString = true;
      else if (character === "{") depth++;
      else if (character === "}") {
        depth--;
        if (depth === 0) break;
      }
    }
    if (depth !== 0) throw new Error("Blakite player CFG JSON was incomplete.");
    return JSON.parse(source.slice(start, cursor + 1));
  }

  buildVideoSources(config) {
    const qualityCodes = { 240: "oaa", 360: "baa", 480: "caa", 720: "gaa", 1080: "haa" };
    const qualityOrder = [240, 360, 480, 720, 1080];
    const dataId = String(config.dataId || "").trim();
    if (!dataId || dataId.startsWith("/") || dataId.includes("..") || !/^[\w/-]+$/.test(dataId)) {
      throw new Error("Blakite embed did not provide a usable media dataId.");
    }

    const isHls = String(config.format || "").toUpperCase() === "M3U8";
    const sources = [];
    const seen = new Set();
    const addSource = (height, range) => {
      const code = qualityCodes[height];
      if (!code || seen.has(height)) return;
      const quality = `${height}p`;
      let url;
      let type;
      if (isHls) {
        url = `${this.videoBase}${dataId}.${code}.tar?r_file=chunklist.m3u8&r_type=application%2Fvnd.apple.mpegurl`;
        if (range) url += `&r_range=${range}`;
        type = "m3u8";
      } else {
        url = `${this.videoBase}${dataId}.${code}.mp4`;
        type = "mp4";
      }
      sources.push({ url, quality, type, subtitles: [] });
      seen.add(height);
    };

    if (isHls && config.ranges) {
      for (const line of String(config.ranges).split(/\r?\n/)) {
        const match = line.match(/(\d+-\d+)\s*\(\s*(\d+)\s*p\s*\)/i);
        if (match) addSource(Number(match[2]), match[1]);
      }
    }

    if (!sources.length) {
      const rawCount = Number(config.qid) || qualityOrder.length;
      const count = Math.max(1, Math.min(Math.floor(rawCount), qualityOrder.length));
      for (let index = 0; index < count; index++) addSource(qualityOrder[index], "");
    }

    const preferred = String(config.quality || "").toLowerCase();
    sources.sort((left, right) => {
      const leftPreferred = left.quality.toLowerCase() === preferred;
      const rightPreferred = right.quality.toLowerCase() === preferred;
      if (leftPreferred !== rightPreferred) return leftPreferred ? -1 : 1;
      return Number(left.quality.replace(/\D/g, "")) - Number(right.quality.replace(/\D/g, ""));
    });

    if (!sources.length) throw new Error("No usable quality URLs were derived from Blakite CFG.");
    return sources;
  }

  async probeVideoSource(source) {
    const headers = { "User-Agent": this.userAgent };
    if (source.type === "mp4") headers.Range = "bytes=0-";

    try {
      const response = await fetch(source.url, { headers, timeout: 4000 });
      if (response.status >= 500) return "unknown";
      if (!(response.ok || response.status === 206)) return "dead";
      if (source.type === "m3u8") {
        const playlist = await response.text();
        return playlist.includes("#EXTM3U") ? "ok" : "dead";
      }
      return "ok";
    } catch (_) {
      // As in Blakite's player, transient network errors are not treated as dead qualities.
      return "unknown";
    }
  }

  async filterAvailableVideoSources(sources) {
    const results = await Promise.all(sources.map((source) => this.probeVideoSource(source)));
    const available = sources.filter((_, index) => results[index] !== "dead");
    if (!available.length) throw new Error("No working quality URL was found for this Blakite embed.");
    return available;
  }

  async findEpisodeServer(episode, server) {
    const embedURL = String(episode && (episode.url || episode.id) || "").trim();
    if (!embedURL) throw new Error("Episode does not contain a Blakite embed URL.");

    try {
      const response = await this.request(embedURL, `${this.base}/`, "text/html,application/xhtml+xml,*/*;q=0.8");
      const config = this.extractCFG(await response.text());
      if (config.err) throw new Error(String(config.err));

      const videoSources = await this.filterAvailableVideoSources(this.buildVideoSources(config));
      return {
        server: server || "Blakite",
        headers: { Referer: `${this.base}/` },
        videoSources,
      };
    } catch (error) {
      console.error("[Blakite] Stream resolution failed:", error && error.message || error);
      throw error;
    }
  }
}
