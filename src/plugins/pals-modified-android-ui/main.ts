function init() {
    $ui.register((ctx) => {
        ctx.dom.onReady(async () => {
            const head = await ctx.dom.queryOne("head");
            if (!head) return;
            const script = await ctx.dom.createElement("script");
            script.setText(`
                (function seanimeMobileUI() {
                    'use strict';
                    var STYLE_ID = '__seanime_mobile_ui_styles';
                    var NAV_ID = '__seanime_mobile_ui_nav';
                    var DRAWER_ID = '__seanime_mobile_ui_drawer';
                    var mobileQuery = window.matchMedia('(max-width: 767px) and (pointer: coarse)');
                    var ua = navigator.userAgent || '';
                    var mobileUA = /iPhone|iPod|Mobile|Windows Phone|IEMobile/i.test(ua) || (/Android/i.test(ua) && Math.min(window.innerWidth || 9999, window.screen && window.screen.width || 9999) <= 767);
                    function isMobile() { return window.innerWidth <= 767 && (mobileUA || mobileQuery.matches); }
                    if (!isMobile()) return;
                    if (window.__seanimeMobileUiStarted) return;
                    window.__seanimeMobileUiStarted = true;

                    var css = \`
                      @media (max-width: 767px) {
                        html { -webkit-text-size-adjust:100%; }
                        body { padding-bottom: calc(76px + env(safe-area-inset-bottom)) !important; }
                        [data-main-layout-content="true"] { padding-bottom:4.5rem !important; }
                        body[data-scrolling="true"] [data-media-entry-card-body="true"] img { transition:none !important; }
                        .UI-AppSidebar__sidebar, .UI-AppSidebarTrigger__trigger { display:none !important; }
                        [data-seanime-donate="true"] { display:none !important; }
                        [data-media-entry-card-container="true"][class*="basis-[200px]"],
                        [data-media-entry-card-container="true"][class*="basis-[250px]"] {
                          flex: 0 0 160px !important; width:160px !important; min-width:160px !important; max-width:160px !important;
                          margin-inline: .4rem !important;
                        }
                        [data-media-entry-card-title-section-title="true"] { font-size:.78rem !important; line-height:1.3 !important; }
                        [data-media-entry-card-title-section-year-season="true"] { font-size:.7rem !important; }
                        [data-media-page-header-entry-details="true"] { gap:.75rem !important; align-items:flex-start !important; }
                        [data-media-page-header-entry-details="true"] img { max-width:34vw !important; height:auto !important; border-radius:12px !important; }
                        [data-media-page-header-entry-details="true"] h1 { font-size:1.15rem !important; line-height:1.25 !important; }
                        [data-media-entry-genres-list="true"] { flex-wrap:nowrap !important; overflow-x:auto !important; }
                        [data-anime-character-card="true"] { width:calc(50% - .5rem) !important; }
                        [data-seanime-mobile-carousel="true"] { display:flex !important; flex-wrap:nowrap !important; overflow-x:auto !important; overscroll-behavior-x:contain; scroll-snap-type:x proximity; scrollbar-width:none; }
                        [data-seanime-mobile-carousel="true"] > * { flex-shrink:0 !important; scroll-snap-align:start; }
                        html, body { overflow-x:hidden !important; width:100% !important; max-width:100vw !important; }
                        [data-page-wrapper="true"] { padding-top:1.5rem !important; overflow-x:hidden !important; max-width:100vw !important; }
                        [data-library-header-container="true"] { height:14rem !important; }
                        [data-library-header-banner-bottom-gradient="true"] { height:8rem !important; }
                        [data-layout-header-background-gradient="true"] { height:4rem !important; }
                        [data-library-toolbar-top-padding="true"].h-28 { height:4rem !important; }
                        [data-top-menu="true"], [data-top-navbar-content-separator="true"] { display:none !important; }
                        [data-library-collection-list-item-media-card-lazy-grid] { min-width:0 !important; max-width:100vw !important; width:100% !important; overflow:hidden !important; }
                        [data-library-collection-list-item-media-card-lazy-grid][data-list-type="CURRENT"][data-view-mode="grid"] [data-media-card-grid="true"] { display:flex !important; flex-flow:row nowrap !important; overflow-x:auto !important; overflow-y:hidden !important; -webkit-overflow-scrolling:touch !important; scroll-snap-type:x mandatory !important; gap:.65rem !important; padding:.5rem 1rem 1.5rem !important; width:auto !important; max-width:100% !important; scrollbar-width:none !important; }
                        [data-library-collection-list-item-media-card-lazy-grid][data-list-type="CURRENT"][data-view-mode="grid"] [data-media-entry-card-container="true"] { flex:0 0 135px !important; width:135px !important; scroll-snap-align:start !important; }
                        [data-episode-card-subtitle="true"] { font-size:.78rem !important; }
                        [data-episode-card-title="true"] { font-size:.92rem !important; width:100% !important; }
                        .UI-StaticTabs__trigger { height:2.2rem !important; padding:0 .85rem !important; font-size:.82rem !important; }
                        [data-media-page-header-entry-details-cover-image-container="true"] { flex:0 0 140px !important; width:140px !important; min-width:140px !important; max-width:140px !important; margin:0 !important; }
                        [data-media-page-header-entry-details-content="true"] { flex:1 !important; min-width:0 !important; overflow:hidden !important; }
                        [data-media-page-header-entry-details-title-container="true"] .font-bold, [data-media-page-header-entry-details-title-container="true"] .font-bold > div { font-size:.88rem !important; line-height:1.25 !important; text-align:left !important; white-space:nowrap !important; overflow:hidden !important; text-overflow:ellipsis !important; display:block !important; max-width:100% !important; }
                        [data-media-page-header-entry-details-title-container="true"] h4 { text-align:left !important; font-size:.68rem !important; white-space:nowrap !important; overflow:hidden !important; text-overflow:ellipsis !important; }
                        [data-media-page-header-entry-details-date-container="true"] { justify-content:flex-start !important; font-size:.78rem !important; flex-wrap:wrap !important; gap:.4rem !important; }
                        [data-media-page-header-entry-details-more-info="true"] { justify-content:flex-start !important; gap:.5rem !important; flex-wrap:wrap !important; }
                        [data-media-entry-characters-section-grid="true"] { grid-template-columns:repeat(2,minmax(0,1fr)) !important; }
                        [data-media-entry-characters-section-grid-item-container="true"] { gap:.5rem !important; padding:.5rem .5rem .5rem 0 !important; }
                        [data-media-entry-characters-section-grid-item-image-container="true"] { width:3rem !important; height:3rem !important; min-width:3rem !important; min-height:3rem !important; }
                        [data-media-entry-characters-section-grid-item-content="true"] p.text-lg { font-size:.8rem !important; line-height:1.1rem !important; }
                        [data-media-entry-characters-section-grid-item-content="true"] p.text-sm { font-size:.7rem !important; }
                        [data-media-entry-characters-section-grid-item-content="true"] p.text-xs { font-size:.65rem !important; }
                        [data-media-card-grid="true"][data-seanime-entry-carousel="true"], [data-manga-library-view-collection-lists-container="true"] [data-media-card-grid="true"] { display:flex !important; flex-flow:row nowrap !important; overflow-x:auto !important; overflow-y:visible !important; gap:.65rem !important; padding:.5rem .25rem 1rem !important; -webkit-overflow-scrolling:touch !important; scroll-snap-type:x mandatory !important; scrollbar-width:none !important; }
                        [data-media-card-grid="true"][data-seanime-entry-carousel="true"] > .col-span-1 { flex:0 0 180px !important; width:180px !important; scroll-snap-align:start !important; }
                        [data-manga-library-view-collection-lists-container="true"] { overflow:visible !important; }
                        [data-manga-library-view-collection-lists-container="true"] [data-media-card-grid="true"] > div { flex:0 0 38vw !important; width:38vw !important; min-width:38vw !important; max-width:38vw !important; scroll-snap-align:start !important; }
                        .UI-Modal__content { padding:3.5rem .75rem 1rem !important; max-height:100svh !important; overflow:auto !important; width:100% !important; max-width:100vw !important; box-sizing:border-box !important; -webkit-overflow-scrolling:touch !important; }
                        .UI-Modal__content > div { max-width:100% !important; min-width:0 !important; }
                        .UI-Modal__content .absolute.opacity-30 { height:7rem !important; top:1rem !important; }
                        .UI-Modal__content [data-media-page-header-entry-details-cover-image-container="true"] { width:110px !important; min-width:110px !important; max-width:110px !important; }
                        .UI-Modal__content [data-media-page-header-entry-details-title-container="true"] { flex:1 1 auto !important; min-width:0 !important; overflow:hidden !important; }
                        .UI-Modal__content [data-media-page-header-entry-details-title-container="true"] div.font-bold { font-size:1.15rem !important; white-space:nowrap !important; overflow:hidden !important; text-overflow:ellipsis !important; }
                        .UI-Modal__content [data-media-card-grid="true"] { display:flex !important; flex-flow:row nowrap !important; overflow-x:auto !important; gap:.75rem !important; padding:.5rem 0 1.5rem !important; scrollbar-width:none !important; -webkit-overflow-scrolling:touch !important; }
                        .UI-Modal__content [data-media-card-grid="true"] > * { flex:0 0 125px !important; width:125px !important; max-width:125px !important; scroll-snap-align:start !important; }
                        .UI-Modal__content .media-entry-card__body { aspect-ratio:2/3 !important; }
                        .UI-Modal__content [data-media-page-header-entry-details="true"] ~ div.mt-6 { display:flex !important; flex-wrap:wrap !important; gap:.5rem !important; }
                        [data-open-issue-recorder-button="true"] { transform:none !important; transition:background-color .2s ease,box-shadow .2s ease !important; }
                        .UI-Card__content .pb-3.flex.gap-2 { flex-wrap:wrap !important; overflow:hidden !important; }
                        .UI-Card__content .pb-3.flex.gap-2 button { flex-shrink:1 !important; min-width:0 !important; max-width:100% !important; }
                        [data-seanime-mobile-entry="true"] [data-anime-meta-section-rankings-container="true"], [data-seanime-mobile-entry="true"] [data-media-entry-genres-list="true"], [data-seanime-mobile-entry="true"] [data-media-entry-audience-score="true"], [data-seanime-mobile-entry="true"] [data-anime-entry-studio-badge="true"], [data-seanime-mobile-entry="true"] [data-media-page-header-details-description-trigger="true"] { display:none !important; }
                        #__seanime_mobile_moreinfo { width:100%; margin-top:.75rem; display:flex; flex-direction:column; align-items:center; gap:.5rem; }
                        #__seanime_mobile_moreinfo button { padding:.3rem .8rem; border:1px solid rgba(255,255,255,.1); border-radius:999px; color:rgba(255,255,255,.65); background:rgba(255,255,255,.05); font-size:.75rem; }
                        #__seanime_mobile_moreinfo [data-panel] { display:none; width:100%; text-align:center; color:rgba(255,255,255,.65); font-size:.78rem; line-height:1.5; }
                        #__seanime_mobile_moreinfo[data-open="true"] [data-panel] { display:block; }
                        [data-torrent-preview-item="true"][data-seanime-mobile-torrent="true"] { padding:0 !important; border-radius:12px !important; overflow:hidden !important; min-height:72px !important; position:relative !important; }
                        [data-torrent-preview-item="true"][data-seanime-mobile-torrent="true"] [data-torrent-preview-item-image-container="true"] { position:absolute !important; inset:0 !important; width:100% !important; max-width:none !important; opacity:.15 !important; }
                        [data-torrent-preview-item="true"][data-seanime-mobile-torrent="true"] [data-torrent-preview-item-content="true"] { position:relative !important; z-index:2 !important; display:flex !important; flex-direction:row !important; align-items:center !important; padding:10px 48px 10px 12px !important; min-height:72px !important; }
                        [data-torrent-preview-item="true"][data-seanime-mobile-torrent="true"] [data-torrent-preview-item-release-info-container="true"], [data-torrent-preview-item="true"][data-seanime-mobile-torrent="true"] [data-torrent-preview-item-subtitle="true"], [data-torrent-preview-item="true"][data-seanime-mobile-torrent="true"] [data-torrent-preview-item-subcontent="true"] { display:none !important; }
                        [data-torrent-preview-item="true"][data-seanime-mobile-torrent="true"] [data-torrent-preview-item-metadata="true"] { display:flex !important; flex-direction:column !important; min-width:0 !important; width:100% !important; }
                        [data-torrent-preview-item="true"][data-seanime-mobile-torrent="true"] [data-torrent-preview-item-title="true"] { font-size:.9rem !important; font-weight:600 !important; line-height:1.3 !important; overflow:hidden !important; }
                        [data-torrent-preview-item="true"][data-is-selected="true"][data-seanime-mobile-torrent="true"] { border-color:rgba(99,102,241,.55) !important; background:rgba(99,102,241,.07) !important; }
                        [data-torrent-preview-item="true"][data-is-best-release="true"][data-seanime-mobile-torrent="true"] { border-color:rgba(34,197,94,.4) !important; }
                        [data-seanime-mobile-torrent-stats] { display:flex; align-items:center; gap:6px; overflow:hidden; margin-top:4px; white-space:nowrap; font-size:.65rem; color:rgba(255,255,255,.65); }
                        [data-seanime-mobile-torrent-file] { font-size:.62rem; color:rgba(255,255,255,.35); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
                        [data-vc-element="mobile-control-bar-top-section"], [data-vc-element="mobile-control-bar-bottom-section"] { transition:transform .25s ease !important; }
                        .smui-seek-feedback { position:absolute; top:50%; transform:translateY(-50%); width:110px; height:190px; display:flex; align-items:center; justify-content:center; border-radius:999px; background:rgba(255,255,255,.18); z-index:99999; color:white; font-weight:700; pointer-events:none; animation:smuiFade .8s ease forwards; }
                        @keyframes smuiFade { 0%,70%{opacity:1}100%{opacity:0} }
                        .seanime-dual-mode-active [data-chapter-vertical-reader-inner-container="true"] { display:grid !important; grid-template-columns:1fr 1fr !important; direction:rtl !important; column-gap:0 !important; row-gap:0 !important; }
                        .seanime-dual-mode-active [data-chapter-vertical-reader-inner-container="true"] > * { direction:ltr !important; margin:0 !important; }
                        .seanime-dual-mode-active [data-chapter-page-container="true"] { height:100vh !important; display:flex !important; justify-content:center !important; align-items:center !important; }
                        .seanime-dual-mode-active [data-chapter-page-container="true"] img { max-height:100vh !important; width:auto !important; object-fit:contain !important; }
                        .seanime-dual-mode-active [data-chapter-vertical-reader-inner-container-spacer="true"] { display:none !important; }
                        #__seanime_mobile_ui_nav {
                          position:fixed; z-index:2147483000; left:0; right:0; bottom:0;
                          display:grid; grid-template-columns:repeat(5,minmax(0,1fr));
                          padding:8px 5px calc(8px + env(safe-area-inset-bottom));
                          background:rgba(12,12,18,.88); border-top:1px solid rgba(255,255,255,.10);
                          -webkit-backdrop-filter:blur(18px); backdrop-filter:blur(18px);
                          font:500 10px/1.1 system-ui,sans-serif; color:#a7a7b4;
                        }
                        #__seanime_mobile_ui_nav a, #__seanime_mobile_ui_nav button { min-width:0; min-height:48px; display:flex; flex-direction:column; align-items:center; justify-content:center; gap:4px; border:0; background:transparent; color:inherit; text-decoration:none; font:inherit; -webkit-tap-highlight-color:transparent; }
                        #__seanime_mobile_ui_nav svg { width:21px; height:21px; display:block; }
                        #__seanime_mobile_ui_nav [aria-current="page"] { color:#fff; }
                        #__seanime_mobile_ui_drawer { position:fixed; inset:0; z-index:2147483001; background:rgba(0,0,0,0); display:none; transition:background .2s ease; }
                        #__seanime_mobile_ui_drawer[data-open="true"] { display:block; background:rgba(0,0,0,.58); }
                        #__seanime_mobile_ui_drawer .smui-panel { position:absolute; right:0; top:0; bottom:0; width:min(82vw,340px); overflow:auto; padding:calc(20px + env(safe-area-inset-top)) 16px calc(20px + env(safe-area-inset-bottom)); background:rgba(15,15,22,.97); border-left:1px solid rgba(255,255,255,.1); transform:translateX(100%); transition:transform .24s cubic-bezier(.4,0,.2,1); -webkit-backdrop-filter:blur(20px); backdrop-filter:blur(20px); }
                        #__seanime_mobile_ui_drawer[data-open="true"] .smui-panel { transform:translateX(0); }
                        #__seanime_mobile_ui_drawer .smui-title { font:700 18px system-ui,sans-serif; color:#fff; margin:4px 8px 18px; }
                        #__seanime_mobile_ui_drawer .smui-item { width:100%; display:flex; align-items:center; text-align:left; padding:14px 12px; margin:3px 0; border:0; border-radius:10px; color:rgba(255,255,255,.85); background:transparent; text-decoration:none; font:500 15px system-ui,sans-serif; }
                        #__seanime_mobile_ui_drawer .smui-item:active { background:rgba(255,255,255,.1); }
                      }
                    \`;
                    var style = document.createElement('style'); style.id = STYLE_ID; style.textContent = css; document.head.appendChild(style);

                    var icons = {
                      home:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/></svg>',
                      lists:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16M4 12h16M4 19h16M2 5h.01M2 12h.01M2 19h.01"/></svg>',
                      discover:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/></svg>',
                      search:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="10.8" cy="10.8" r="7"/><path d="m16 16 5 5"/></svg>',
                      more:'<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="19" cy="12" r="1.7"/></svg>'
                    };
                    var items = [{id:'home',label:'Home',href:'/',icon:icons.home},{id:'lists',label:'My Lists',href:'/lists',icon:icons.lists},{id:'discover',label:'Discover',href:'/discover',icon:icons.discover},{id:'search',label:'Search',href:'/search',icon:icons.search}];
                    var NAV_PREF='__seanime_mobile_ui_nav_v1';
                    function loadNavPrefs(){try{var p=JSON.parse(localStorage.getItem(NAV_PREF)||'null');if(!p)return;var rank={};(p.order||[]).forEach(function(id,i){rank[id]=i;});items.sort(function(a,b){return (rank[a.id]??99)-(rank[b.id]??99);});items.forEach(function(i){i.hidden=(p.hidden||[]).indexOf(i.id)!==-1;});}catch(e){}}
                    function saveNavPrefs(){try{localStorage.setItem(NAV_PREF,JSON.stringify({order:items.map(function(i){return i.id;}),hidden:items.filter(function(i){return i.hidden;}).map(function(i){return i.id;})}));}catch(e){}}
                    loadNavPrefs();
                    function refreshActive() {
                      var path = window.location.pathname;
                      document.querySelectorAll('#'+NAV_ID+' a').forEach(function(a) {
                        var active = (a.getAttribute('href') === '/' && path === '/') || (a.getAttribute('href') !== '/' && path.indexOf(a.getAttribute('href')) === 0);
                        if (active) a.setAttribute('aria-current','page'); else a.removeAttribute('aria-current');
                      });
                    }
                    function openDrawer() { var d=document.getElementById(DRAWER_ID); if(d) d.setAttribute('data-open','true'); }
                    function closeDrawer() { var d=document.getElementById(DRAWER_ID); if(d) d.setAttribute('data-open','false'); }
                    function buildDrawer() {
                      var old=document.getElementById(DRAWER_ID); if(old) old.remove();
                      var backdrop=document.createElement('div'); backdrop.id=DRAWER_ID; backdrop.setAttribute('data-open','false');
                      backdrop.addEventListener('click',function(e){if(e.target===backdrop)closeDrawer();});
                      var panel=document.createElement('div'); panel.className='smui-panel';
                      var title=document.createElement('div'); title.className='smui-title'; title.textContent='Seanime'; panel.appendChild(title);
                      var customize=document.createElement('button');customize.type='button';customize.className='smui-item';customize.textContent='Customize navigation';
                      customize.addEventListener('click',function(){var old=panel.querySelector('[data-nav-editor]');if(old){old.remove();return;}var editor=document.createElement('div');editor.setAttribute('data-nav-editor','true');editor.style.cssText='padding:8px;border-top:1px solid rgba(255,255,255,.1);';
                        function draw(){editor.innerHTML='';items.forEach(function(it,index){var row=document.createElement('div');row.style.cssText='display:flex;align-items:center;gap:5px;padding:5px 0;color:white;font:13px system-ui;';var label=document.createElement('span');label.textContent=it.label;label.style.flex='1';row.appendChild(label);['↑','↓'].forEach(function(t,offset){var b=document.createElement('button');b.type='button';b.textContent=t;b.style.cssText='padding:5px 8px;color:white;background:#252530;border:0;border-radius:5px;';b.disabled=offset===0?index===0:index===items.length-1;b.addEventListener('click',function(){var j=index+(offset===0?-1:1),tmp=items[index];items[index]=items[j];items[j]=tmp;saveNavPrefs();draw();mount();});row.appendChild(b);});var hide=document.createElement('button');hide.type='button';hide.textContent=it.hidden?'Show':'Hide';hide.style.cssText='padding:5px 8px;color:white;background:#252530;border:0;border-radius:5px;';hide.addEventListener('click',function(){it.hidden=!it.hidden;saveNavPrefs();draw();mount();});row.appendChild(hide);editor.appendChild(row);});var reset=document.createElement('button');reset.type='button';reset.textContent='Reset to defaults';reset.style.cssText='width:100%;padding:9px;margin-top:8px;color:white;background:#292936;border:0;border-radius:7px;';reset.addEventListener('click',function(){localStorage.removeItem(NAV_PREF);items.forEach(function(x){x.hidden=false;});items.sort(function(a,b){return ['home','lists','discover','search'].indexOf(a.id)-['home','lists','discover','search'].indexOf(b.id);});mount();});editor.appendChild(reset);}
                        draw();panel.appendChild(editor);});panel.appendChild(customize);
                      var side=document.querySelector('.UI-AppSidebar__sidebar');backdrop.setAttribute('data-waiting-sidebar',side?'false':'true');
                      var seen={};
                      if(side) {
                        side.querySelectorAll('a[href],button[data-vertical-menu-item-button]').forEach(function(original){
                          var label=(original.innerText||original.getAttribute('aria-label')||'').trim().replace(/\\s+/g,' ');
                          var href=original.getAttribute('href');
                          if(!label || seen[label] || items.some(function(i){return i.label.toLowerCase()===label.toLowerCase();})) return;
                          seen[label]=true;
                          var entry=href ? document.createElement('a') : document.createElement('button');
                          entry.className='smui-item';
                          var icon=document.createElement('span');icon.style.cssText='display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;flex:0 0 20px;opacity:.7;';var svg=original.querySelector('svg');if(svg){var clone=svg.cloneNode(true);clone.setAttribute('width','20');clone.setAttribute('height','20');icon.appendChild(clone);}entry.appendChild(icon);
                          var caption=document.createElement('span');caption.textContent=label;caption.style.cssText='overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';entry.appendChild(caption);
                          if(href) { entry.href=href; var u=new URL(href,location.href);if(u.pathname===location.pathname)entry.setAttribute('aria-current','page'); } else { entry.type='button'; entry.addEventListener('click',function(){original.click(); closeDrawer();}); }
                          if(href) entry.addEventListener('click',closeDrawer);
                          panel.appendChild(entry);
                        });
                      }
                      backdrop.appendChild(panel); document.body.appendChild(backdrop);
                    }
                    function mount() {
                      if(!isMobile()) return;
                      var nav=document.getElementById(NAV_ID);
                      if(!nav){nav=document.createElement('nav');nav.id=NAV_ID;nav.setAttribute('aria-label','Mobile navigation');document.body.appendChild(nav);}
                      nav.innerHTML='';
                      items.filter(function(item){return !item.hidden;}).forEach(function(item){var a=document.createElement('a');a.href=item.href;a.innerHTML=item.icon+'<span>'+item.label+'</span>';nav.appendChild(a);});
                      var more=document.createElement('button');more.type='button';more.innerHTML=icons.more+'<span>More</span>';more.addEventListener('click',openDrawer);nav.appendChild(more);refreshActive();
                      if(!document.getElementById(DRAWER_ID)) buildDrawer();
                    }
                    function onEntry() { return /^\\/entry(?:\\/|$)/.test(location.pathname) && !!new URLSearchParams(location.search).get('id'); }
                    function decorateEntry() {
                      if(!isMobile() || !onEntry()) return;
                      document.body.setAttribute('data-seanime-mobile-entry','true');
                      document.querySelectorAll('[data-media-card-grid="true"]:not([data-seanime-entry-carousel])').forEach(function(g){g.setAttribute('data-seanime-entry-carousel','true');});
                      var badge=document.querySelector('[data-media-page-header-score-badge="true"]'), status=document.querySelector('[data-media-page-header-entry-details-status="true"]');
                      if(badge && status && status.parentElement && !badge.hasAttribute('data-seanime-mobile-moved')) { status.parentElement.insertBefore(badge,status.nextSibling); badge.setAttribute('data-seanime-mobile-moved','true'); }
                      if(document.getElementById('__seanime_mobile_moreinfo')) return;
                      var row=document.querySelector('[data-media-page-header-entry-details="true"]');
                      if(!row || !row.parentElement) return;
                      var values=[];
                      ['[data-media-page-header-details-description-trigger="true"]','[data-media-entry-audience-score="true"]','[data-anime-entry-studio-badge="true"]','[data-anime-meta-section-rankings-container="true"]','[data-media-entry-genres-list="true"]'].forEach(function(sel){var e=document.querySelector(sel);if(e){var t=(e.innerText||e.textContent||'').trim();if(t)values.push(t);}});
                      if(!values.length)return;
                      var w=document.createElement('div');w.id='__seanime_mobile_moreinfo';
                      var b=document.createElement('button');b.type='button';b.textContent='More info';
                      var panel=document.createElement('div');panel.setAttribute('data-panel','true');panel.textContent=values.join(' · ');
                      b.addEventListener('click',function(){w.setAttribute('data-open',w.getAttribute('data-open')==='true'?'false':'true');});
                      w.appendChild(b);w.appendChild(panel);row.parentElement.insertBefore(w,row.nextSibling);
                    }
                    function decorateDiscover() {
                      if(!isMobile() || !/^\\/discover/.test(location.pathname))return;
                      document.querySelectorAll('[class*="basis-[200px]"],[class*="basis-[250px]"]').forEach(function(el){if(el.closest('[data-discover-section]')||el.closest('[class*="overflow-x-auto"]')||el.hasAttribute('data-media-entry-card-container')){['flex-basis','width','min-width','max-width'].forEach(function(k){el.style.setProperty(k,'160px','important');});}});
                    }
                    function decorateTorrents(root) {
                      if(!isMobile())return;
                      (root||document).querySelectorAll('[data-torrent-preview-item="true"]:not([data-seanime-mobile-torrent])').forEach(function(card){
                        var meta=card.querySelector('[data-torrent-preview-item-metadata="true"]');if(!meta)return;
                        card.setAttribute('data-seanime-mobile-torrent','true');
                        var vals=[];['[data-torrent-item-resolution-badge="true"]','[data-torrent-item-seeders-badge="true"]'].forEach(function(sel){var el=card.querySelector(sel);if(el){var t=(el.innerText||el.textContent||'').trim();if(t)vals.push(t);}});
                        var size='';card.querySelectorAll('p,span').forEach(function(el){if(!size&&/\\d+(?:\\.\\d+)?\\s*(?:GiB|MiB|MB|GB)/i.test(el.textContent))size=el.textContent.trim();});
                        var stats=document.createElement('div');stats.setAttribute('data-seanime-mobile-torrent-stats','true');stats.textContent=[card.dataset.releaseGroup||'',...vals,size].filter(Boolean).join(' · ');meta.appendChild(stats);
                        if(card.dataset.torrentName){var fn=document.createElement('div');fn.setAttribute('data-seanime-mobile-torrent-file','true');fn.textContent=card.dataset.torrentName;meta.appendChild(fn);}
                      });
                    }
                    function decorateSettings() {
                      if(!isMobile() || !/^\\/settings/.test(location.pathname)) { document.querySelectorAll('.smui-settings-shell').forEach(function(e){e.remove();});document.querySelectorAll('.smui-settings-action-source').forEach(function(e){e.classList.remove('smui-settings-action-source');e.style.removeProperty('visibility');e.style.removeProperty('pointer-events');});var oldNav=document.querySelector('.overflow-x-none.overflow-y-hidden');if(oldNav){['position','top','left','visibility','pointer-events'].forEach(function(k){oldNav.style.removeProperty(k);});}return; }
                      if(document.querySelector('.smui-settings-shell'))return;
                      var nav=document.querySelector('.overflow-x-none.overflow-y-hidden'), triggers=document.querySelectorAll('.UI-Tabs__trigger');
                      if(!nav || !triggers.length)return;
                      nav.style.setProperty('position','fixed','important');nav.style.setProperty('top','-9999px','important');nav.style.setProperty('left','-9999px','important');nav.style.setProperty('visibility','hidden','important');var shell=document.createElement('div');shell.className='smui-settings-shell';shell.style.cssText='position:fixed;inset:0;z-index:2147482000;pointer-events:none;';
                      var tab=document.createElement('button');tab.type='button';tab.textContent='›';tab.setAttribute('aria-label','Open settings sections');tab.style.cssText='position:fixed;left:0;top:50%;pointer-events:auto;z-index:2;width:24px;height:56px;border:1px solid rgba(255,255,255,.14);border-left:0;border-radius:0 8px 8px 0;background:rgba(20,20,28,.9);color:white;';
                      var backdrop=document.createElement('div');backdrop.style.cssText='position:absolute;inset:0;background:rgba(0,0,0,.55);opacity:0;pointer-events:none;transition:opacity .2s;';
                      var panel=document.createElement('div');panel.style.cssText='position:absolute;top:0;bottom:0;left:0;width:min(75vw,300px);overflow:auto;transform:translateX(-100%);transition:transform .25s;background:rgba(10,10,15,.96);backdrop-filter:blur(20px);pointer-events:auto;padding:calc(18px + env(safe-area-inset-top)) 12px 20px;';
                      var title=document.createElement('div');title.textContent='Settings';title.style.cssText='font-weight:700;color:white;padding:10px 12px 18px;';panel.appendChild(title);
                      triggers.forEach(function(real){var b=document.createElement('button');b.type='button';b.textContent=(real.innerText||real.textContent||'').trim();b.style.cssText='display:block;width:100%;padding:13px;text-align:left;border:0;border-left:3px solid '+(real.getAttribute('data-state')==='active'?'var(--brand,#818cf8)':'transparent')+';color:'+(real.getAttribute('data-state')==='active'?'white':'rgba(255,255,255,.65)')+';background:transparent;';b.addEventListener('click',function(){try{real.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,cancelable:true}));real.dispatchEvent(new MouseEvent('mousedown',{bubbles:true,cancelable:true}));real.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,cancelable:true}));real.dispatchEvent(new MouseEvent('mouseup',{bubbles:true,cancelable:true}));real.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));}catch(e){real.click();}close();});panel.appendChild(b);});
                      var settingsOpen=false;function open(){settingsOpen=true;panel.style.transform='translateX(0)';backdrop.style.opacity='1';backdrop.style.pointerEvents='auto';tab.textContent='‹';} function close(){settingsOpen=false;panel.style.transform='translateX(-100%)';backdrop.style.opacity='0';backdrop.style.pointerEvents='none';tab.textContent='›';}
                      tab.addEventListener('click',function(){settingsOpen?close():open();});backdrop.addEventListener('click',close);shell.append(backdrop,panel,tab);document.body.appendChild(shell);
                      var act=null;document.querySelectorAll('div.flex.justify-between').forEach(function(d){var bs=Array.from(d.querySelectorAll('button'));var reset=bs.find(function(b){return b.textContent.trim()==='Reset all'}),save=bs.find(function(b){return b.textContent.trim()==='Save'});if(reset&&save)act={d:d,reset:reset,save:save};});
                      var donate=document.createElement('a');donate.href='https://github.com/sponsors/5rahim';donate.target='_blank';donate.rel='noopener noreferrer';donate.textContent='Donate';donate.style.cssText='display:block;padding:14px 12px;margin-top:14px;border-top:1px solid rgba(255,255,255,.1);color:rgba(255,255,255,.75);text-decoration:none;';panel.appendChild(donate);
                      if(act){act.d.classList.add('smui-settings-action-source');act.d.style.setProperty('visibility','hidden','important');act.d.style.setProperty('pointer-events','none','important');var bar=document.createElement('div');bar.style.cssText='position:fixed;z-index:2147482001;left:0;right:0;bottom:calc(76px + env(safe-area-inset-bottom));display:flex;justify-content:space-between;padding:8px 14px;pointer-events:none;';[['Reset all',act.reset],['Save',act.save]].forEach(function(pair){var b=document.createElement('button');b.type='button';b.textContent=pair[0];b.style.cssText='pointer-events:auto;padding:10px 18px;border-radius:10px;border:1px solid rgba(255,255,255,.16);background:'+(pair[0]==='Save'?'#166534':'rgba(16,16,22,.95)')+';color:white;font-weight:600;';b.addEventListener('click',function(){if(pair[0]==='Save'){var f=act.save.closest('form');if(f&&f.requestSubmit)f.requestSubmit(act.save);else act.save.click();}else act.reset.click();});bar.appendChild(b);});document.body.appendChild(bar);shell.appendChild(bar);}
                    }
                    function decorateVideo() {
                      if(!isMobile() || !onEntry())return;
                      var container=document.querySelector('[data-vc-element="container"]'), video=document.querySelector('video');if(!container||!video||container.__smuiVideo)return;container.__smuiVideo=true;
                      var tap=null,timer=null,hideTimer=null,scrubbing=false;
                      function bars(){return [document.querySelector('[data-vc-element="mobile-control-bar-top-section"]'),document.querySelector('[data-vc-element="mobile-control-bar-bottom-section"]')];}
                      function show(){var p=bars();if(p[0])p[0].style.transform='translateY(0px)';if(p[1])p[1].style.transform='translateY(0px)';scheduleHide();}
                      function hide(){if(scrubbing)return;var p=bars();if(p[0])p[0].style.transform='translateY(-100%)';if(p[1])p[1].style.transform='translateY(100%)';}
                      function scheduleHide(){clearTimeout(hideTimer);if(!scrubbing)hideTimer=setTimeout(hide,3000);}
                      function progress(el){return !!(el&&el.closest('[role="slider"],[role="progressbar"],input[type="range"],[data-vc-element*="progress"],[data-vc-element*="seek"],[data-vc-element="time-range"]'));}
                      container.addEventListener('pointerdown',function(e){if(progress(e.target)){scrubbing=true;clearTimeout(hideTimer);show();}},{capture:true,passive:true});
                      ['pointerup','pointercancel'].forEach(function(t){document.addEventListener(t,function(){if(scrubbing){scrubbing=false;scheduleHide();}},{capture:true,passive:true});});
                      container.addEventListener('pointerup',function(e){if(!isMobile()||!onEntry())return;var t=e.target;if(t.closest('button,[role="slider"],[role="progressbar"],input,[data-vc-element*="progress"],[data-vc-element*="seek"]'))return;var r=container.getBoundingClientRect(),side=e.clientX<r.left+r.width/2?'left':'right',now=Date.now();if(tap&&tap.side===side&&now-tap.time<280){clearTimeout(timer);video.currentTime=Math.max(0,Math.min(video.duration||Infinity,video.currentTime+(side==='right'?10:-10)));var f=document.createElement('div');f.className='smui-seek-feedback';f.textContent=side==='right'?'+10s':'−10s';f.style[side]='0';container.appendChild(f);setTimeout(function(){f.remove();},850);tap=null;show();}else{tap={side:side,time:now};timer=setTimeout(function(){tap=null;var p=bars();if(!p[0]||!p[1])return;var hidden=p[0].style.transform.indexOf('-100%')!==-1;if(hidden)show();else scheduleHide();},280);}},true);
                      container.addEventListener('dblclick',function(e){e.preventDefault();e.stopPropagation();},true);scheduleHide();
                    }
                    function decorateReader(){if(!isMobile())return;var dbl=document.querySelector('button[value="double-page"]');if(dbl&&!dbl.dataset.smuiDual){dbl.dataset.smuiDual='true';var label=dbl.closest('label.UI-RadioGroup__itemContainer');if(label){var text=label.querySelector('span > span:last-child');if(text)text.textContent='Double Page (Landscape)';label.addEventListener('click',function(e){if(e.target.closest('button[value="double-page"]')){e.preventDefault();e.stopPropagation();localStorage.setItem('customDualMode','true');document.body.classList.add('seanime-dual-mode-active');}},true);}}['paged','long-strip'].forEach(function(v){var b=document.querySelector('button[value="'+v+'"]');if(b&&!b.dataset.smuiDual){b.dataset.smuiDual='true';var l=b.closest('label.UI-RadioGroup__itemContainer');if(l)l.addEventListener('click',function(){localStorage.setItem('customDualMode','false');document.body.classList.remove('seanime-dual-mode-active');},true);}});var pages=document.querySelector('[data-chapter-page-container="true"]');if(pages&&localStorage.getItem('customDualMode')==='true')document.body.classList.add('seanime-dual-mode-active');if(!pages)document.body.classList.remove('seanime-dual-mode-active');}
                    function addRuntimeHints(){
                      if(!isMobile()||window.__smuiRuntimeHints)return;window.__smuiRuntimeHints=true;
                      var pre=['https://s4.anilist.co','https://img.anili.st','https://anilist.co','https://graphql.anilist.co'];var dns=['https://s4.anilist.co','https://cdn.myanimelist.net'];pre.forEach(function(url){if(!document.querySelector('link[rel="preconnect"][href="'+url+'"]')){var l=document.createElement('link');l.rel='preconnect';l.href=url;l.crossOrigin='anonymous';document.head.appendChild(l);}});dns.forEach(function(url){if(!document.querySelector('link[rel="dns-prefetch"][href="'+url+'"]')){var l=document.createElement('link');l.rel='dns-prefetch';l.href=url;document.head.appendChild(l);}});
                      function imgs(root){var list=Array.from((root||document).querySelectorAll('img'));if(root&&root.matches&&root.matches('img'))list.unshift(root);list.forEach(function(img){if(!img.hasAttribute('loading')&&!img.closest('[data-library-header-container="true"]'))img.loading='lazy';if(!img.hasAttribute('decoding'))img.decoding='async';if(img.matches('[data-media-page-header-entry-details-cover-image="true"],img[alt="banner image"]')){img.setAttribute('fetchpriority','high');img.loading='eager';}});}imgs(document);
                      var io=new MutationObserver(function(ms){ms.forEach(function(m){m.addedNodes.forEach(function(n){if(n.nodeType===1)imgs(n);});});});if(document.body)io.observe(document.body,{childList:true,subtree:true});
                      var rm=window.matchMedia('(prefers-reduced-motion: reduce)');if(rm.matches){var rs=document.createElement('style');rs.id='__smui_reduced_motion';rs.textContent='*,*::before,*::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important;scroll-behavior:auto!important}';document.head.appendChild(rs);}
                      function setHidden(){var id='__smui_page_pause';var existing=document.getElementById(id);if(document.hidden&&!existing){var st=document.createElement('style');st.id=id;st.textContent='*,*::before,*::after{animation-play-state:paused!important;transition:none!important}';document.head.appendChild(st);}else if(!document.hidden&&existing)existing.remove();}document.addEventListener('visibilitychange',setHidden);setHidden();
                      ['[data-main-layout-content="true"]','.overflow-y-auto','.overflow-x-auto','body'].forEach(function(sel){document.querySelectorAll(sel).forEach(function(el){el.style.willChange='scroll-position';});});
                      var promote=['[data-media-entry-card-body="true"]','#__seanime_mobile_ui_nav','[data-media-page-header-entry-details-cover-image-container="true"]'];function promoteIn(root){promote.forEach(function(sel){root.querySelectorAll&&root.querySelectorAll(sel).forEach(function(el){el.style.willChange='transform';el.style.transform='translateZ(0)';});if(root.matches&&root.matches(sel)){root.style.willChange='transform';root.style.transform='translateZ(0)';}});}promoteIn(document);var po=new MutationObserver(function(ms){ms.forEach(function(m){m.addedNodes.forEach(function(n){if(n.nodeType===1)promoteIn(n);});});});if(document.body)po.observe(document.body,{childList:true,subtree:true});
                      var scrollTimer=null;window.addEventListener('scroll',function(){document.body.dataset.scrolling='true';clearTimeout(scrollTimer);scrollTimer=setTimeout(function(){delete document.body.dataset.scrolling;},150);},{passive:true});
                    }
                    addRuntimeHints();
                    function syncNavVisibility(){var nav=document.getElementById(NAV_ID);if(!nav)return;var blocked=!!document.querySelector('[data-manga-reader-bar="true"],[data-vaul-drawer][data-state="open"],.UI-Drawer__content[data-state="open"],.UI-Modal__overlay[data-state="open"],.UI-Modal__content[data-state="open"]');nav.style.display=blocked?'none':'grid';}
                    function applyPatches(){if(!isMobile())return;if(!onEntry()){document.body.removeAttribute('data-seanime-mobile-entry');var more=document.getElementById('__seanime_mobile_moreinfo');if(more)more.remove();document.querySelectorAll('[data-seanime-entry-carousel]').forEach(function(e){e.removeAttribute('data-seanime-entry-carousel');});}document.querySelectorAll('button').forEach(function(b){if(b.dataset.seanimeOwned==='true')return;if((b.innerText||'').trim()==='Donate')b.setAttribute('data-seanime-donate','true');});decorateEntry();decorateDiscover();decorateTorrents();decorateSettings();decorateVideo();decorateReader();syncNavVisibility();}
                    mount(); applyPatches();
                    var applyTimer=null;
                    window.addEventListener('popstate',function(){refreshActive();applyPatches();});
                    ['pushState','replaceState'].forEach(function(name){var original=history[name];history[name]=function(){var result=original.apply(this,arguments);setTimeout(function(){refreshActive();applyPatches();},0);return result;};});
                    function clearMobileUI(){
                      [NAV_ID,DRAWER_ID,STYLE_ID,'__seanime_mobile_moreinfo'].forEach(function(id){var e=document.getElementById(id);if(e)e.remove();});
                      document.querySelectorAll('.smui-settings-shell').forEach(function(e){e.remove();});
                      document.querySelectorAll('.smui-settings-action-source').forEach(function(e){e.classList.remove('smui-settings-action-source');e.style.removeProperty('visibility');e.style.removeProperty('pointer-events');});
                      var originalSettingsNav=document.querySelector('.overflow-x-none.overflow-y-hidden');if(originalSettingsNav)['position','top','left','visibility','pointer-events'].forEach(function(k){originalSettingsNav.style.removeProperty(k);});
                      document.body.removeAttribute('data-seanime-mobile-entry');document.querySelectorAll('[data-seanime-entry-carousel]').forEach(function(e){e.removeAttribute('data-seanime-entry-carousel');});
                      document.querySelectorAll('[data-seanime-mobile-torrent]').forEach(function(card){card.removeAttribute('data-seanime-mobile-torrent');card.querySelectorAll('[data-seanime-mobile-torrent-stats],[data-seanime-mobile-torrent-file]').forEach(function(e){e.remove();});});
                      document.querySelectorAll('[data-seanime-donate="true"]').forEach(function(e){e.removeAttribute('data-seanime-donate');});
                      window.__seanimeMobileUiStarted=false;
                    }
                    window.addEventListener('resize',function(){if(isMobile())mount();else clearMobileUI();});
                    var observer = new MutationObserver(function(mutations){
                      if(!isMobile()) return;
                      var dr=document.getElementById(DRAWER_ID);if(dr&&dr.getAttribute('data-waiting-sidebar')==='true'&&document.querySelector('.UI-AppSidebar__sidebar'))buildDrawer();
                      if(applyTimer) return;
                      applyTimer=setTimeout(function(){applyTimer=null;applyPatches();},100);
                    });
                    if(document.body) observer.observe(document.body,{childList:true,subtree:true});
                })();
            `);
            head.append(script);
        });
    });
}
