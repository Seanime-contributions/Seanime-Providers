class Provider {
  constructor() {
    this.base = "https://www.animetoast.cc";
    this.userAgent =
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
  }

  getSettings() {
    return {
      episodeServers: ["voe", "byse", "vidmoly"],
      supportsDub: true,
    };
  }

  async search(query) {
    const url = `${this.base}/?s=${encodeURIComponent(query.query)}`;
    const res = await fetch(url);
    const html = await res.text();

    const results = [];
    const regex = /<div id="post-\d+"[^>]*>[\s\S]*?<h3><a[^>]*href="([^"]+)"[^>]*>([^<]+)<\/a>/g;
    let match;

    while ((match = regex.exec(html)) !== null) {
      const resultUrl = match[1];
      const rawTitle = match[2];
      const cleanedTitle = rawTitle.replace(/\s*Ger\s*(Sub|Dub)\s*/gi, "").trim();
      const id = resultUrl.replace(this.base, "").replace(/^\//, "").replace(/\/$/, "");
      const isDub = rawTitle.toLowerCase().includes("dub");

      results.push({
        id,
        title: cleanedTitle,
        url: resultUrl,
        subOrDub: isDub ? "dub" : "sub",
      });
    }

    if (!results.length) {
      throw new Error("No anime found");
    }

    if (query.dub) {
      results.sort((a, b) => {
        if (a.subOrDub === "dub" && b.subOrDub !== "dub") return -1;
        if (a.subOrDub !== "dub" && b.subOrDub === "dub") return 1;
        return 0;
      });
    }

    return results;
  }

  async findEpisodes(id) {
    try {
      const seriesUrl = `${this.base}/${String(id).replace(/^\/+|\/+$/g, "")}/`;
      console.log(`[AniToast] Fetching episode list for ${seriesUrl}`);
      const pageResponse = await fetch(seriesUrl, {
        headers: {
          Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          Referer: `${this.base}/`,
          "User-Agent": this.userAgent,
        },
        timeout: 35,
      });
      console.log(`[AniToast] Series page response: HTTP ${pageResponse.status} ${pageResponse.statusText || ""}`.trim());
      if (!pageResponse.ok) {
        throw new Error(`AniToast page request failed: ${pageResponse.status} ${pageResponse.statusText}`);
      }
      const pageHtml = await pageResponse.text();
      const metadata = this.parseSeriesMetadata(pageHtml, seriesUrl);
      const body = new URLSearchParams({
        action: "get_episode_data",
        title: metadata.title,
        server: "1",
        nonce: metadata.nonce,
      }).toString();
      console.log(`[AniToast] Requesting episode list via AJAX: server=1, title=${JSON.stringify(metadata.title)}`);
      const episodesResponse = await fetch(metadata.ajaxUrl, {
        method: "POST",
        headers: {
          Accept: "application/json, */*;q=0.8",
          "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
          Origin: new URL(this.base).origin,
          Referer: seriesUrl,
          "User-Agent": this.userAgent,
          "X-Requested-With": "XMLHttpRequest",
        },
        body,
        timeout: 35,
      });
      const episodesText = await episodesResponse.text();
      console.log(`[AniToast] Episode-list AJAX response: HTTP ${episodesResponse.status} ${episodesResponse.statusText || ""}; body length=${episodesText.length}`.trim());
      let episodesData;
      try {
        episodesData = JSON.parse(episodesText);
      } catch (error) {
        console.error(`[AniToast] Episode-list AJAX JSON parsing failed:`, error);
        throw new Error(`AniToast episode-list API returned invalid JSON (HTTP ${episodesResponse.status})`);
      }
      if (!episodesResponse.ok || episodesData?.success !== true || !Array.isArray(episodesData?.data?.episodes)) {
        const message = episodesData?.data?.message || episodesData?.message || episodesResponse.statusText || "episodes array missing";
        console.error(`[AniToast] Episode-list AJAX request failed: success=${String(episodesData?.success)}, message=${message}`);
        throw new Error(`AniToast episode-list request failed: ${message}`);
      }

      const seen = new Set();
      const episodes = episodesData.data.episodes.flatMap(item => {
        const number = Number(item?.number);
        if (!Number.isInteger(number) || number < 1 || seen.has(number)) return [];
        seen.add(number);
        const title = typeof item.title === "string" && item.title.trim()
          ? this.decodeHtmlEntities(item.title).trim()
          : `Episode ${number}`;
        return [{ id: `${id}-${number}`, title, number, url: seriesUrl }];
      });
      if (episodes.length === 0) {
        throw new Error("No episodes found");
      }

      console.log(`[AniToast] Found ${episodes.length} episodes via AJAX`);
      return episodes;
    } catch (error) {
      console.error(`[AniToast] findEpisodes failed for ${id}:`, error);
      throw new Error(`Failed to fetch episodes: ${error.message}`);
    }
  }

  async parseServerTabs(html) {
    const serverMap = {};
    const tabHeaderRegex = /<a[^>]*data-toggle="tab"[^>]*href="#multi_link_tab(\d+)"[^>]*>([^<]+)<\/a>/gi;
    let tabMatch;

    while ((tabMatch = tabHeaderRegex.exec(html)) !== null) {
      const tabId = parseInt(tabMatch[1], 10);
      const tabName = tabMatch[2].toLowerCase().trim();
      if (tabName.includes("mp4upload")) serverMap.mp4 = tabId;
    }

    return serverMap;
  }

  decodeHtmlEntities(value) {
    return String(value)
      .replace(/&#x([0-9a-f]+);/gi, (_match, code) => String.fromCharCode(parseInt(code, 16)))
      .replace(/&#(\d+);/g, (_match, code) => String.fromCharCode(parseInt(code, 10)))
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&amp;/g, "&");
  }

  parseSeriesMetadata(pageHtml, seriesUrl) {
    const loaderMatch = pageHtml.match(/(?:var|let|const)\s+iframe_loader\s*=\s*(\{[\s\S]*?\})\s*;/);
    if (!loaderMatch) {
      throw new Error("AniToast iframe_loader configuration not found");
    }

    let loaderConfig;
    try {
      loaderConfig = JSON.parse(loaderMatch[1]);
    } catch (_error) {
      throw new Error("AniToast iframe_loader configuration was invalid");
    }

    console.log(`[AniToast] Parsing series metadata from ${pageHtml.length} HTML characters`);
    const divTags = pageHtml.match(/<div\b[^>]*>/gi) || [];
    const playerTag = divTags.find(tag => {
      const classMatch = tag.match(/\bclass\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
      if (!classMatch) return false;
      const classValue = classMatch[1] ?? classMatch[2] ?? classMatch[3] ?? "";
      if (!classValue) return false;
      return /(?:^|\s)simple-iframe-player(?:\s|$)/.test(classValue);
    });
    const titleMatch = playerTag?.match(/\bdata-title\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
    const rawTitle = titleMatch ? (titleMatch.slice(1).find(value => value !== undefined) || "") : "";
    const title = this.decodeHtmlEntities(rawTitle).trim();
    const nonce = String(loaderConfig?.nonce || "").trim();
    console.log(`[AniToast] Player title scrape: player div=${playerTag ? "found" : "missing"}, data-title attribute=${titleMatch ? "found" : "missing"}`);
    if (playerTag && !titleMatch) {
      console.log(`[AniToast] Player div opening tag without a parsed data-title: ${playerTag.slice(0, 300)}`);
    }
    console.log(`[AniToast] Series metadata parsed: title=${title ? JSON.stringify(title) : "missing"}, nonce=${nonce ? "found" : "missing"}, AJAX endpoint=${loaderConfig.ajax_url || "default"}`);
    if (!title || !nonce) {
      throw new Error("AniToast episode title or nonce not found on series page");
    }

    const ajaxUrl = new URL(loaderConfig.ajax_url || `${this.base}/wp-admin/admin-ajax.php`, seriesUrl);
    if (ajaxUrl.origin !== new URL(this.base).origin) {
      throw new Error("AniToast AJAX endpoint was not on the expected site");
    }
    return { title, nonce, ajaxUrl: ajaxUrl.toString() };
  }

  seriesUrlForEpisode(episode) {
    const seriesUrl = episode?.url || "";
    if (seriesUrl) {
      const parsed = new URL(seriesUrl, this.base);
      if (parsed.origin !== new URL(this.base).origin) {
        throw new Error("Episode URL is not on AniToast");
      }
      return `${parsed.origin}${parsed.pathname.replace(/\/+$/, "")}/`;
    }

    const match = String(episode?.id || "").match(/^(.*)-(\d+)$/);
    if (!match || !match[1]) {
      throw new Error("Could not determine AniToast series URL from episode");
    }
    return `${this.base}/${match[1].replace(/^\/+|\/+$/g, "")}/`;
  }

  async findEpisodeServer(episode, server) {
    const requestedServer = String(server || "voe").trim().toLowerCase();
    console.log(`[AniToast] Resolving episode ${episode?.number ?? "?"} with requested server "${requestedServer}"`);
    const serverIds = { voe: "1", byse: "2", vidmoly: "3" };
    const serverId = serverIds[requestedServer];
    if (!serverId) {
      console.error(`[AniToast] Server "${requestedServer}" is not supported by the current resolver`);
      throw new Error(`Server ${server} is not supported`);
    }

    const episodeNumber = Number(episode?.number);
    if (!Number.isInteger(episodeNumber) || episodeNumber < 1) {
      throw new Error("Invalid episode number");
    }

    const seriesUrl = this.seriesUrlForEpisode(episode);
    console.log(`[AniToast] Fetching series page for episode ${episodeNumber}: ${seriesUrl}`);
    const pageResponse = await fetch(seriesUrl, {
      headers: {
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        Referer: `${this.base}/`,
        "User-Agent": this.userAgent,
      },
      timeout: 35,
    });
    console.log(`[AniToast] Series page response: HTTP ${pageResponse.status} ${pageResponse.statusText || ""}`.trim());
    if (!pageResponse.ok) {
      throw new Error(`AniToast page request failed: ${pageResponse.status} ${pageResponse.statusText}`);
    }
    const pageHtml = await pageResponse.text();

    const metadata = this.parseSeriesMetadata(pageHtml, seriesUrl);
    const { title, nonce } = metadata;
    const ajaxUrl = new URL(metadata.ajaxUrl);

    const body = new URLSearchParams({
      action: "get_episode_data",
      title,
      server: serverId,
      episode: String(episodeNumber),
      nonce,
    }).toString();
    console.log(`[AniToast] Requesting AJAX episode data: episode=${episodeNumber}, server=${serverId} (${requestedServer}), title=${JSON.stringify(title)}`);
    const ajaxResponse = await fetch(ajaxUrl.toString(), {
      method: "POST",
      headers: {
        Accept: "application/json, */*;q=0.8",
        "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
        Origin: new URL(this.base).origin,
        Referer: seriesUrl,
        "User-Agent": this.userAgent,
        "X-Requested-With": "XMLHttpRequest",
      },
      body,
      timeout: 35,
    });
    const ajaxText = await ajaxResponse.text();
    console.log(`[AniToast] AJAX response: HTTP ${ajaxResponse.status} ${ajaxResponse.statusText || ""}; body length=${ajaxText.length}`.trim());

    let ajaxData;
    try {
      ajaxData = JSON.parse(ajaxText);
    } catch (error) {
      console.error(`[AniToast] AJAX JSON parsing failed for episode ${episodeNumber}:`, error);
      throw new Error(`AniToast episode API returned invalid JSON (HTTP ${ajaxResponse.status})`);
    }
    if (!ajaxResponse.ok || ajaxData?.success !== true || !ajaxData?.data?.url) {
      const message = ajaxData?.data?.message || ajaxData?.message || ajaxResponse.statusText;
      console.error(`[AniToast] AJAX did not return a ${requestedServer} URL for episode ${episodeNumber}: success=${String(ajaxData?.success)}, message=${message || "none"}`);
      throw new Error(`AniToast could not resolve ${requestedServer} for episode ${episodeNumber}: ${message}`);
    }

    const embedUrl = new URL(String(ajaxData.data.url), this.base);
    console.log(`[AniToast] AJAX resolved ${requestedServer} embed: ${embedUrl.origin}${embedUrl.pathname}`);
    if (embedUrl.protocol !== "https:") {
      throw new Error(`AniToast returned an insecure ${requestedServer} URL`);
    }

    let videoSources = [];
    let playbackReferer = embedUrl.toString();
    if (requestedServer === "voe") {
      if (!/(^|\.)voe\.sx$/i.test(embedUrl.hostname)) {
        throw new Error("AniToast returned an unexpected Voe URL");
      }
      const voeResponse = await fetch(embedUrl.toString(), {
        headers: {
          Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          Referer: seriesUrl,
          "User-Agent": this.userAgent,
        },
        timeout: 35,
      });
      console.log(`[AniToast] Voe embed response: HTTP ${voeResponse.status} ${voeResponse.statusText || ""}`.trim());
      if (!voeResponse.ok) {
        throw new Error(`Voe request failed: ${voeResponse.status} ${voeResponse.statusText}`);
      }

      let readerHtml = await voeResponse.text();
      let readerUrl = voeResponse.url || embedUrl.toString();
      if (!/<script\b[^>]*type=["']application\/json["']/i.test(readerHtml)) {
        const redirectMatch = readerHtml.match(
          /(?:window\.)?location(?:\.href)?\s*=\s*(["'])(https?:\/\/[^"']+)\1/i,
        );
        if (!redirectMatch) {
          throw new Error("Voe redirect page did not contain a destination URL");
        }

        const redirectUrl = new URL(redirectMatch[2], embedUrl.toString());
        console.log(`[AniToast] Following Voe JavaScript redirect to ${redirectUrl.origin}${redirectUrl.pathname}`);
        if (redirectUrl.protocol !== "https:") {
          throw new Error("Voe redirect used an unsupported URL scheme");
        }
        const readerResponse = await fetch(redirectUrl.toString(), {
          headers: {
            Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            Referer: embedUrl.toString(),
            "User-Agent": this.userAgent,
          },
          timeout: 35,
        });
        console.log(`[AniToast] Voe reader response: HTTP ${readerResponse.status} ${readerResponse.statusText || ""}`.trim());
        if (!readerResponse.ok) {
          throw new Error(`Voe reader request failed: ${readerResponse.status} ${readerResponse.statusText}`);
        }
        readerHtml = await readerResponse.text();
        readerUrl = readerResponse.url || redirectUrl.toString();
      }

      try {
        videoSources = this.extractVoeSources(readerHtml);
      } catch (error) {
        console.error(`[AniToast] Voe payload extraction failed for episode ${episodeNumber}:`, error);
        throw error;
      }
      playbackReferer = readerUrl;
    } else if (requestedServer === "byse") {
      videoSources = await this.extractByseSources(embedUrl.toString());
    } else {
      const vidmolyResponse = await fetch(embedUrl.toString(), {
        headers: {
          Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          Referer: seriesUrl,
          "User-Agent": this.userAgent,
        },
        timeout: 35,
      });
      console.log(`[AniToast] Vidmoly embed response: HTTP ${vidmolyResponse.status} ${vidmolyResponse.statusText || ""}`.trim());
      if (!vidmolyResponse.ok) {
        throw new Error(`Vidmoly request failed: ${vidmolyResponse.status} ${vidmolyResponse.statusText}`);
      }
      videoSources = this.extractVidmolySources(await vidmolyResponse.text());
      playbackReferer = vidmolyResponse.url || embedUrl.toString();
    }

    console.log(`[AniToast] ${requestedServer} payload decoded: ${videoSources.length} playable source(s)${videoSources.length ? ` (${videoSources.map(source => source.type).join(", ")})` : ""}`);
    if (!videoSources.length) {
      console.error(`[AniToast] No playable source found for episode ${episodeNumber} on ${requestedServer}`);
      throw new Error(`${requestedServer} stream data could not be decoded`);
    }

    return {
      server: requestedServer,
      headers: {
        Referer: playbackReferer,
        "User-Agent": this.userAgent,
      },
      videoSources,
    };
  }

  padBase64(value) {
    const standard = value.replace(/-/g, "+").replace(/_/g, "/");
    return standard + "===".slice((standard.length + 3) % 4);
  }

  unpackVoe(packed) {
    let text = String(packed).replace(/[a-zA-Z]/g, (character) => {
      const base = character <= "Z" ? 65 : 97;
      return String.fromCharCode((character.charCodeAt(0) - base + 13) % 26 + base);
    });

    for (const marker of ["@$", "^^", "~@", "%?", "*~", "!!", "#&"]) {
      text = text.split(marker).join("");
    }

    const shifted = CryptoJS.enc.Latin1.stringify(
      CryptoJS.enc.Base64.parse(this.padBase64(text)),
    );
    let reversed = "";
    for (let index = shifted.length - 1; index >= 0; index--) {
      reversed += String.fromCharCode(shifted.charCodeAt(index) - 3);
    }
    return CryptoJS.enc.Utf8.stringify(
      CryptoJS.enc.Base64.parse(this.padBase64(reversed)),
    );
  }

  extractVoeSources(html) {
    const packedMatch = html.match(
      /<script\b[^>]*type=["']application\/json["'][^>]*>([\s\S]*?)<\/script>/i,
    );
    if (!packedMatch) {
      throw new Error("Voe application/json payload not found");
    }

    const packedValue = JSON.parse(packedMatch[1].trim());
    const packed = Array.isArray(packedValue) ? packedValue[0] : packedValue;
    if (typeof packed !== "string" || !packed) {
      throw new Error("Voe payload was empty or had an unexpected format");
    }

    const info = JSON.parse(this.unpackVoe(packed));
    if (typeof info?.source === "string" && info.source) {
      return [{
        url: info.source,
        type: "m3u8",
        quality: "auto",
        subtitles: [],
      }];
    }
    if (typeof info?.direct_access_url === "string" && info.direct_access_url) {
      return [{
        url: info.direct_access_url,
        type: "mp4",
        quality: "auto",
        subtitles: [],
      }];
    }
    return [];
  }

  async extractByseSources(embedUrl) {
    const match = String(embedUrl).match(/^(https?:\/\/[^/]+)\/[a-z]\/([A-Za-z0-9]+)/i);
    if (!match) {
      throw new Error("AniToast Byse URL did not match the expected /<letter>/<id> format");
    }

    const apiUrl = `${match[1]}/api/videos/${match[2]}`;
    console.log(`[AniToast] Requesting Byse playback API: ${match[1]}/api/videos/${match[2]}`);
    const response = await fetch(apiUrl, {
      headers: { "User-Agent": this.userAgent },
      timeout: 35,
    });
    console.log(`[AniToast] Byse API response: HTTP ${response.status} ${response.statusText || ""}`.trim());
    if (!response.ok) {
      throw new Error(`Byse API request failed: ${response.status} ${response.statusText}`);
    }

    const playback = response.json()?.playback;
    if (!playback || !Array.isArray(playback.key_parts) || !playback.iv || !playback.payload) {
      throw new Error("Byse playback API returned an incomplete payload");
    }

    const keyHex = this.byseKeyParts(playback).map(part => this.base64ToHex(part)).join("");
    const plain = this.decryptAesGcm(keyHex, this.base64ToHex(playback.iv), this.base64ToHex(playback.payload));
    if (!plain) {
      throw new Error("Byse playback payload could not be decrypted");
    }

    const decoded = JSON.parse(plain);
    const sources = Array.isArray(decoded.sources) ? decoded.sources : [];
    const videoSources = [];
    for (let index = 0; index < sources.length; index++) {
      const source = sources[index];
      if (!source || typeof source.url !== "string") continue;
      const quality = source.label || (source.height ? `${source.height}p` : `auto ${index + 1}`);
      const type = String(source.mime_type || "").includes("mpegurl") || /\.m3u8(?:$|[?#])/i.test(source.url) ? "m3u8" : "mp4";
      for (const edge of this.byseEdgeUrls(source.url)) {
        videoSources.push({ url: edge.url, type, quality: edge.label ? `${quality} (${edge.label})` : quality, subtitles: [] });
      }
    }
    console.log(`[AniToast] Byse decrypted ${videoSources.length} source(s)`);
    return videoSources;
  }

  extractVidmolySources(html) {
    const sourcesBlock = String(html).match(/\bsources\s*:\s*\[([\s\S]*?)\]/i);
    if (!sourcesBlock) {
      throw new Error("Vidmoly JWPlayer sources array not found");
    }

    const filePattern = /\bfile\s*:\s*(["'])(.*?)\1/g;
    const videoSources = [];
    let match;
    while ((match = filePattern.exec(sourcesBlock[1])) !== null) {
      const url = this.decodeHtmlEntities(match[2].replace(/\\\//g, "/"));
      if (!/^https?:\/\//i.test(url)) continue;
      const path = url.split(/[?#]/, 1)[0];
      const type = /\.m3u8$/i.test(path) ? "m3u8" : /\.mp4$/i.test(path) ? "mp4" : "unknown";
      videoSources.push({ url, type, quality: "auto", subtitles: [] });
    }
    if (!videoSources.length) {
      throw new Error("Vidmoly JWPlayer sources did not contain a playable file URL");
    }
    return videoSources;
  }

  padBase64(value) {
    const standard = String(value).replace(/-/g, "+").replace(/_/g, "/");
    return standard + "===".slice((standard.length + 3) % 4);
  }

  base64ToHex(value) {
    return CryptoJS.enc.Hex.stringify(CryptoJS.enc.Base64.parse(this.padBase64(value)));
  }

  decryptAesGcm(keyHex, ivHex, dataHex) {
    if (ivHex.length !== 24 || dataHex.length <= 32) return "";
    const key = CryptoJS.enc.Hex.parse(keyHex);
    const body = dataHex.slice(0, -32);
    let plain = "";
    for (let block = 0; block * 32 < body.length; block++) {
      const counter = ivHex + (`0000000${(block + 2).toString(16)}`).slice(-8);
      const iv = CryptoJS.enc.Hex.parse(this.xorHex(counter, "10101010101010101010101010101010"));
      const keystream = CryptoJS.AES.encrypt("", key, { iv }).toString(CryptoJS.enc.Hex);
      plain += this.xorHex(body.slice(block * 32, block * 32 + 32), keystream);
    }
    return CryptoJS.enc.Utf8.stringify(CryptoJS.enc.Hex.parse(plain));
  }

  xorHex(a, b) {
    let output = "";
    for (let index = 0; index < a.length; index += 2) {
      const byte = parseInt(a.slice(index, index + 2), 16) ^ parseInt(b.slice(index, index + 2), 16);
      output += (byte < 16 ? "0" : "") + byte.toString(16);
    }
    return output;
  }

  byseKeyParts(playback) {
    const parts = playback.key_parts;
    const version = String(playback.version || "").trim();
    const first = /^\d+$/.test(version) ? parseInt(version, 10) : 0;
    const second = 31 - first;
    if (first < 1 || first > 20 || first > parts.length || second > parts.length) return parts;
    return [parts[first - 1], parts[second - 1]];
  }

  byseEdgeUrls(url) {
    const fallback = "https://edge1-frankfurt-sprintcdn.owphbf24.com";
    const match = String(url).match(/^https?:\/\/[^/]+/);
    if (!match) return [{ url }];
    const path = String(url).slice(match[0].length);
    return [
      { url },
      ...(match[0] === fallback ? [] : [{ url: fallback + path, label: "Frankfurt" }]),
    ];
  }
}
