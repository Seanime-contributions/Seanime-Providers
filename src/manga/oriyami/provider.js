class Provider {
    constructor() {
        this.api = 'https://api.oriyami.com';
        this.site = 'https://oriyami.com';
        this.userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36';
    }

    getSettings() {
        return {
            supportsMultiLanguage: false,
            supportsMultiScanlator: false,
        };
    }

    requestHeaders(referer = `${this.site}/`) {
        return {
            Accept: 'application/json, text/html;q=0.9, */*;q=0.8',
            Referer: referer,
            'User-Agent': this.userAgent,
        };
    }

    async fetchText(url, referer = `${this.site}/`) {
        const response = await fetch(url, {
            headers: this.requestHeaders(referer),
            timeout: 35,
        });
        if (!response.ok) {
            throw new Error(`Request failed: ${response.status} ${response.statusText}`);
        }
        return response.text();
    }

    async fetchJSON(url, referer = `${this.site}/`) {
        const response = await fetch(url, {
            headers: this.requestHeaders(referer),
            timeout: 35,
        });
        if (!response.ok) {
            throw new Error(`Request failed: ${response.status} ${response.statusText}`);
        }
        return response.json();
    }

    decodeFlightChunks(html) {
        const chunks = [];
        const pattern = /self\.__next_f\.push\(\[1,"((?:\\[\s\S]|[^"\\])*)"\]\)/g;
        let match;
        while ((match = pattern.exec(html)) !== null) {
            try {
                chunks.push(JSON.parse('"' + match[1] + '"'));
            }
            catch (_) {
                // Ignore unrelated or malformed chunks and inspect the rest.
            }
        }
        return chunks;
    }

    extractJSONArray(text, start) {
        if (text[start] !== '[') return null;

        let depth = 0;
        let inString = false;
        let escaped = false;

        for (let i = start; i < text.length; i++) {
            const character = text[i];
            if (inString) {
                if (escaped) escaped = false;
                else if (character === '\\') escaped = true;
                else if (character === '"') inString = false;
                continue;
            }

            if (character === '"') inString = true;
            else if (character === '[') depth++;
            else if (character === ']') {
                depth--;
                if (depth === 0) {
                    try {
                        return JSON.parse(text.slice(start, i + 1));
                    }
                    catch (_) {
                        return null;
                    }
                }
            }
        }
        return null;
    }

    findFlightArray(html, property, isMatch) {
        const marker = `"${property}":[`;
        for (const chunk of this.decodeFlightChunks(html)) {
            let offset = 0;
            while ((offset = chunk.indexOf(marker, offset)) !== -1) {
                const start = offset + marker.length - 1;
                const value = this.extractJSONArray(chunk, start);
                if (Array.isArray(value) && (!isMatch || isMatch(value))) return value;
                offset = start + 1;
            }
        }
        return null;
    }

    async search(opts) {
        const query = String(opts?.query || '').trim();
        if (!query) return [];

        try {
            const params = new URLSearchParams({
                q: query,
                page: '1',
                page_size: '18',
            });
            const data = await this.fetchJSON(`${this.api}/api/mangas/browse/?${params}`);
            if (!Array.isArray(data?.results)) return [];

            return data.results
                .filter((manga) => manga && manga.slug && manga.title)
                .map((manga) => ({
                    id: String(manga.slug),
                    title: manga.title,
                    synonyms: undefined,
                    year: undefined,
                    image: manga.cover_url,
                }));
        }
        catch (error) {
            console.error('[Oriyami] Search failed:', error);
            return [];
        }
    }

    mangaURL(slug) {
        const value = String(slug || '').replace(/^\/+|\/+$/g, '');
        if (!/^[a-z0-9_-]+$/i.test(value)) return '';
        return `${this.site}/manga/${encodeURIComponent(value)}`;
    }

    async findChapters(mangaId) {
        try {
            const mangaURL = this.mangaURL(mangaId);
            if (!mangaURL) return [];

            const chaptersURL = `${mangaURL}/chapters`;
            const html = await this.fetchText(chaptersURL, chaptersURL);
            const records = this.findFlightArray(
                html,
                'chapters',
                (items) => items.some((item) => item && item.label !== undefined && typeof item.url === 'string'),
            );
            if (!records) {
                console.error('[Oriyami] Could not locate chapter data in the page.');
                return [];
            }

            const expectedSlug = String(mangaId);
            const chapters = records
                .filter((item) => item && item.label !== undefined && typeof item.url === 'string')
                .map((item, sourceIndex) => {
                    let url;
                    try {
                        url = new URL(item.url, `${this.site}/`).toString();
                    }
                    catch (_) {
                        return null;
                    }
                    const parsed = new URL(url);
                    if (parsed.origin !== this.site || !parsed.pathname.startsWith(`/manga/${expectedSlug}/chapter-`)) {
                        return null;
                    }

                    const label = String(item.label).trim();
                    const numberMatch = label.match(/\d+(?:\.\d+)?/);
                    const number = numberMatch ? numberMatch[0] : label;
                    return {
                        id: JSON.stringify({ slug: expectedSlug, label, url }),
                        url,
                        title: /^chapter\b/i.test(label) ? label : `Chapter ${label}`,
                        chapter: number,
                        index: sourceIndex,
                        updatedAt: item.published_at || item.created_at || undefined,
                        _sourceIndex: sourceIndex,
                    };
                })
                .filter(Boolean);

            const unique = Array.from(new Map(chapters.map((chapter) => [chapter.id, chapter])).values());
            unique.sort((a, b) => {
                const left = Number.parseFloat(a.chapter);
                const right = Number.parseFloat(b.chapter);
                if (Number.isFinite(left) && Number.isFinite(right) && left !== right) return left - right;
                return a._sourceIndex - b._sourceIndex;
            });
            return unique.map(({ _sourceIndex, ...chapter }, index) => ({ ...chapter, index }));
        }
        catch (error) {
            console.error('[Oriyami] Finding chapters failed:', error);
            return [];
        }
    }

    async findChapterPages(chapterId) {
        try {
            let details;
            try {
                details = JSON.parse(String(chapterId));
            }
            catch (_) {
                console.error('[Oriyami] Invalid chapter identifier.');
                return [];
            }

            const slug = String(details?.slug || '');
            const mangaURL = this.mangaURL(slug);
            if (!mangaURL || typeof details?.url !== 'string') return [];

            const url = new URL(details.url, `${this.site}/`).toString();
            const parsedURL = new URL(url);
            if (parsedURL.origin !== this.site || !parsedURL.pathname.startsWith(`${new URL(mangaURL).pathname}/chapter-`)) {
                return [];
            }

            const html = await this.fetchText(url, url);
            const records = this.findFlightArray(
                html,
                'pages',
                (items) => items.some((item) => item && typeof item.image_url === 'string'),
            );
            if (!records) {
                console.error('[Oriyami] Could not locate image data in the reader page.');
                return [];
            }

            const seen = new Set();
            return records
                .filter((item) => item && typeof item.image_url === 'string' && item.image_url)
                .filter((item) => {
                    if (seen.has(item.image_url)) return false;
                    seen.add(item.image_url);
                    return true;
                })
                .map((item, index) => ({
                    url: item.image_url,
                    index,
                    headers: {
                        Referer: url,
                        'User-Agent': this.userAgent,
                    },
                }));
        }
        catch (error) {
            console.error('[Oriyami] Finding chapter pages failed:', error);
            return [];
        }
    }
}
