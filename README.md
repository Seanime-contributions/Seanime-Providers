<p align="center">
  <img src="https://raw.githubusercontent.com/Pal-droid/Seanime-Android/main/images/seanime.png" width="100px"/>
</p>

<h1 align="center">Seanime Providers</h1>

<p align="center">
  <img src="https://img.shields.io/github/last-commit/Pal-droid/Seanime-Providers?logo=git&logoColor=white&labelColor=2d3748&color=805ad5&style=for-the-badge" />
  <img src="https://img.shields.io/github/license/Pal-droid/Seanime-Providers?style=for-the-badge" />
  <img src="https://img.shields.io/website?url=https://seanime-contributions.github.io/Seanime-Providers/&label=Marketplace&logoColor=white&color=2ea44f&style=for-the-badge" />
</p>

> [!IMPORTANT]
> This is **not** the official Seanime extensions repository. For the official marketplace, please consult **[this README](https://github.com/Seanime-contributions/Seanime-Providers/blob/main/marketplace%2FREADME.md)**.

<p align="center">
This repository contains custom <strong><a href="https://github.com/5rahim/seanime">Seanime</a></strong> plugins and extensions for adding support to various manga and anime sources.
</p>

<h3 align="center">Powered by:</h3>

<p align="center">
  <img src="https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white" />
  <img src="https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black" />
  <img src="https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white" />
  <img src="https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white" />
</p>

## Repository Structure

```
api/
└── check.js                     # Marketplace extension checker API
src/
├── anime/                       # Anime providers
│   ├── online-streaming-provider.d.ts
│   └── shiro/
│       ├── provider.js
│       └── manifest.json
└── manga/                       # Manga providers
    ├── manga-provider.d.ts
    └── mangafreak/
        ├── provider.js
        ├── README.md
        └── manifest.json
```

---

## Installation

1. Open Seanime.  
2. Go to the **Extensions** tab.

<img src="https://raw.githubusercontent.com/Pal-droid/Seanime-Providers/refs/heads/main/public/first_step.jpg"></img>

3. Select **Add extensions**.

<img src="https://raw.githubusercontent.com/Pal-droid/Seanime-Providers/refs/heads/main/public/second_step.jpg"></img>


4. Paste the **raw GitHub URL** of the desired `manifest.json` file, for example:

```
https://raw.githubusercontent.com/pal-droid/seanime-providers/main/src/manga/mangabuddy/manifest.json
```

<img src="https://raw.githubusercontent.com/Pal-droid/Seanime-Providers/refs/heads/main/public/last_step.jpg"></img>


5. Seanime will automatically fetch and register the provider.

---

## Where can I find the manifest URLs?

[Click here](https://seanime-contributions.github.io/Seanime-Providers/) to visit the extensions Marketplace

[Click here](https://github.com/Seanime-contributions/Seanime-Providers/blob/main/src/other/README.md) to see the full list of contributors-maintained external extensions.

---

## Test whether an extension works

<img src="https://raw.githubusercontent.com/Seanime-contributions/Seanime-Providers/refs/heads/main/public/uptime_preview.jpg" />

Use **[this page](https://seanime-contributions.github.io/Seanime-Providers/down-detector.html)** to test selected anime and manga extensions with a search query. Returns search, chapter/episodes & stream/page availability.

---

## Want to contribute?

See **[CONTRIBUTING.md](./CONTRIBUTING.md)** for provider and plugin guidelines, marketplace tags, testing commands, and pull request requirements.

---

### Want to suggest more providers?
> *PR's welcomed!*

[Open an issue](https://github.com/Pal-droid/Seanime-Providers/issues/new?template=provider_request.yml)

Or 

**[Hit me up on discord!](https://discord.com/users/1254072406667169855)**

---

### Credits ❤️

* [Seanime](https://github.com/5rahim/seanime) made by [5rahim](https://github.com/5rahim)

* [kRYstall9](https://github.com/kRYstall9) *(For the source code of [MangaWorldAdult](https://raw.githubusercontent.com/Pal-droid/Seanime-Providers/main/src/manga/MangaWorldAdult/manifest.json), [HentaiWorld](https://raw.githubusercontent.com/Pal-droid/Seanime-Providers/main/src/anime/hentaiworld/manifest.json), and [HentaiSaturn](https://raw.githubusercontent.com/Pal-droid/Seanime-Providers/main/src/anime/hentaisaturn/manifest.json))*

* [SyntaxSama / FracturedSora](https://github.com/syntaxsama) *(For the source code of the visual marketplace; Original owner of the Anime News, Always Advanced Search, Cookie clicker, Anti-Seeding plugins and Animepahe extension)*

* [Jabi.fx](https://github.com/9lfx/) *(Original author of the [Oneko](https://raw.githubusercontent.com/pal-droid/seanime-providers/main/src/plugins/oneko/manifest.json), [UI-Translation](https://raw.githubusercontent.com/pal-droid/seanime-providers/main/src/plugins/UI-Translation/manifest.json), [AnimeAV1](https://raw.githubusercontent.com/pal-droid/seanime-providers/main/src/anime/AnimeAV1/manifest.json) extensions & plugins.)*

* [Dantotsu](https://discord.gg/MSJvfJzS7R) *(The Anilist activity plugin is inspired by Dantotsu's stories feature.)*

* [EncDecEndpoints](https://github.com/smy778/EncDecEndpoints) — [By smy778](https://github.com/smy778) *(Used by the MegaPlay online streaming extension)*

### Contributors

<p align="center">
  <a href="https://github.com/yerasuu"><img src="https://avatars.githubusercontent.com/u/5020678?v=4" width="64" alt="yerasuu"></a>
  <a href="https://github.com/Ari-03"><img src="https://avatars.githubusercontent.com/u/64171580?v=4" width="64" alt="Ari-03"></a>
  <a href="https://github.com/Rafou376"><img src="https://avatars.githubusercontent.com/u/108695858?v=4" width="64" alt="Rafou376"></a>
  <a href="https://github.com/mohaisreal"><img src="https://avatars.githubusercontent.com/u/72509835?v=4" width="64" alt="mohaisreal"></a>
  <a href="https://github.com/dip-land"><img src="https://avatars.githubusercontent.com/u/82669765?v=4" width="64" alt="dip-land"></a>
  <a href="https://github.com/LostMorality"><img src="https://avatars.githubusercontent.com/u/187643700?v=4" width="64" alt="LostMorality"></a>
  <a href="https://github.com/animesfhd"><img src="https://avatars.githubusercontent.com/u/336853658?v=4" width="64" alt="animesfhd"></a>
  <a href="https://github.com/AbnormallyGrim"><img src="https://avatars.githubusercontent.com/u/344536500?v=4" width="64" alt="AbnormallyGrim"></a>
  <a href="https://github.com/TetraSsky"><img src="https://avatars.githubusercontent.com/u/145525993?v=4" width="64" alt="TetraSsky"></a>
</p>

---

### Extra info

- [License](./LICENSE)

### Other related projects

- [Seanime Mobile](https://github.com/Lampe332/seanime-mobile) *(Fork of the original [Seanime Android](https://github.com/Seanime-contributions/Seanime-Android) port)*

<img src="https://raw.githubusercontent.com/Lampe332/seanime-mobile/refs/heads/main/docs/images/readme/intro.gif" />
