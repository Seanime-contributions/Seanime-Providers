class Provider {
    constructor() {
        this.api = 'https://www.zinmanga.net';
    }

    api = '';

    getSettings() {
        return {
            supportsMultiLanguage: false,
            supportsMultiScanlator: false,
        };
    }

    getMangaId(url) {
        if (typeof url !== 'string') return '';
        const match = url.match(/\/manga\/([^/?#]+)/i);
        if (!match) return '';
        try {
            return decodeURIComponent(match[1]);
        }
        catch (_) {
            return match[1];
        }
    }

    getChapterNumber(chapter) {
        const value = chapter?.chapter_num;
        if (value !== undefined && value !== null && Number.isFinite(Number(value))) {
            return String(value);
        }

        const text = `${chapter?.chapter_name || ''} ${chapter?.chapter_slug || ''}`;
        const match = text.match(/chapter[\s-]*(\d+(?:[.-]\d+)?)/i);
        return match ? match[1].replace('-', '.') : '0';
    }

    async search(opts) {
        const url = `${this.api}/?s=${encodeURIComponent(opts.query)}&post_type=wp-manga&op=&author=&artist=&release=&adult=`;

        try {
            const response = await fetch(url);
            if (!response.ok) return [];

            const doc = LoadDoc(await response.text());
            const mangas = [];
            const seen = new Set();

            doc('div.row.c-tabs-item__content').each((_, element) => {
                const titleElement = element.find('.post-title a').first();
                const title = titleElement.text().trim();
                const titleAttrs = titleElement.attrs() || {};
                const mangaId = this.getMangaId(titleAttrs.href);
                if (!title || !mangaId || seen.has(mangaId)) return;
                seen.add(mangaId);

                const imageElement = element.find('.tab-thumb img').first();
                const imageAttrs = imageElement.attrs() || {};
                const image = imageAttrs['data-src']
                    || imageAttrs['data-lazy-src']
                    || imageAttrs['data-backup']
                    || imageAttrs.src;

                const alternatives = element.find('.mg_alternative .summary-content').text();
                const synonyms = alternatives
                    ? alternatives.split(',').map(value => value.trim()).filter(Boolean)
                    : undefined;

                mangas.push({
                    id: mangaId,
                    title,
                    synonyms,
                    year: undefined,
                    image,
                });
            });

            return mangas;
        }
        catch (e) {
            console.error('ZinManga search error:', e);
            return [];
        }
    }

    async findChapters(mangaId) {
        const perPage = 50;
        const maxPages = 100;
        const chapters = [];

        try {
            for (let page = 1; page <= maxPages; page++) {
                const url = `${this.api}/api/comics/${encodeURIComponent(mangaId)}/chapters?page=${page}&per_page=${perPage}&order=desc`;
                const response = await fetch(url);
                if (!response.ok) break;

                const result = await response.json();
                const data = result?.data;
                if (!result?.success || !Array.isArray(data?.chapters)) break;

                data.chapters.forEach(chapter => {
                    const slug = chapter.chapter_slug;
                    if (typeof slug !== 'string' || !slug) return;

                    const number = this.getChapterNumber(chapter);
                    chapters.push({
                        id: `${mangaId}|${slug}`,
                        url: `${this.api}/manga/${encodeURIComponent(mangaId)}/${encodeURIComponent(slug)}`,
                        title: chapter.chapter_name || `Chapter ${number}`,
                        chapter: number,
                        index: 0,
                        updatedAt: chapter.updated_at,
                    });
                });

                const currentPage = Number(data.current_page) || page;
                const lastPage = Number(data.last_page);
                if (data.chapters.length === 0 || (lastPage > 0 && currentPage >= lastPage)) break;
                if (!(lastPage > 0) && data.chapters.length < perPage) break;
            }

            const unique = Array.from(new Map(chapters.map(chapter => [chapter.id, chapter])).values());
            unique.sort((a, b) => Number(a.chapter) - Number(b.chapter));
            unique.forEach((chapter, index) => {
                chapter.index = index;
            });
            return unique;
        }
        catch (e) {
            console.error('ZinManga chapters error:', e);
            return [];
        }
    }

    async findChapterPages(chapterId) {
        const separator = chapterId.lastIndexOf('|');
        if (separator < 1 || separator === chapterId.length - 1) {
            console.error('Invalid ZinManga chapter ID:', chapterId);
            return [];
        }

        const mangaId = chapterId.substring(0, separator);
        const chapterSlug = chapterId.substring(separator + 1);
        const url = `${this.api}/manga/${encodeURIComponent(mangaId)}/${encodeURIComponent(chapterSlug)}`;

        try {
            const response = await fetch(url);
            if (!response.ok) return [];

            const doc = LoadDoc(await response.text());
            const pages = [];
            const seen = new Set();

            doc('div.page-break img.wp-manga-chapter-img').each((_, element) => {
                const attrs = element.attrs() || {};
                const imageUrl = attrs['data-src'] || attrs.src;
                if (!imageUrl || seen.has(imageUrl)) return;
                seen.add(imageUrl);

                pages.push({
                    url: imageUrl,
                    index: pages.length,
                    headers: {
                        Referer: `${this.api}/`,
                    },
                });
            });

            return pages;
        }
        catch (e) {
            console.error('ZinManga pages error:', e);
            return [];
        }
    }
}
