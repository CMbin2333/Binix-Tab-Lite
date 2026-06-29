/**
 * Binix Tab Lite - 极致性能优化版
 * 新增功能：磁贴自由拖拽、垃圾桶删除、位置记忆、自定义右键菜单、上传磁贴
 */
(function () {
    'use strict';

    const perfStart = performance.now();

    /* ===== 自动聚焦：“狸猫换太子”法 =====
     * 原理：chrome_url_overrides 覆盖的新标签页受 Chrome 焦点限制，
     * 通过 chrome.tabs.create 创建的普通标签页不受限制，可以正常 focus()。
     * 检测当前页是否为新标签页覆盖页（URL 不含 ?focus 参数），
     * 若是则创建普通标签页并关闭当前受限页，用 ?focus 参数防止无限循环。
     */
    try {
        const raw = localStorage.getItem('tabpage_auto_focus');
        const autoFocusEnabled = raw !== null ? JSON.parse(raw) : false;
        if (autoFocusEnabled && !window.location.search.includes('focus')) {
            if (typeof chrome !== 'undefined' && chrome.tabs && chrome.tabs.create) {
                chrome.tabs.create({ url: 'index.html?focus' });
                window.close();
            }
        }
    } catch (e) {}

    /* ===== 聚焦过渡：标记 body ===== */
    if (window.location.search.includes('focus')) {
        document.body.classList.add('focus-transition');
    }

    /* ===== DOM 缓存 ===== */
    const $ = (sel) => document.querySelector(sel);
    const $$ = (sel) => document.querySelectorAll(sel);

    const dom = {
        container: $('.container'),
        timeDisplay: $('#timeDisplay'),
        timeMain: $('#timeMain'),
        dateDisplay: $('#dateDisplay'),
        searchContainer: $('#searchContainer'),
        searchInput: $('#searchInput'),
        searchButton: $('#searchButton'),
        engineSelector: $('#engineSelector'),
        currentEngine: $('#currentEngine'),
        engineDropdown: $('#engineDropdown'),
        tilesContainer: $('#tilesContainer'),
        hiddenMessage: $('#hiddenMessage'),
        trashBin: $('#trashBin'),
        contextMenu: $('#contextMenu'),
        blankContextMenu: $('#blankContextMenu'),
        settingsBtn: $('#settingsBtn'),
        modalOverlay: $('#modalOverlay'),
        tileModal: $('#tileModal'),
        modalTitle: $('#modalTitle'),
        modalClose: $('#modalClose'),
        modalCancel: $('#modalCancel'),
        modalSave: $('#modalSave'),
        faGroup: $('#faGroup'),
        imageGroup: $('#imageGroup'),
        emojiGroup: $('#emojiGroup'),
        faInput: $('#faInput'),
        imageInput: $('#imageInput'),
        imageUploadArea: $('#imageUploadArea'),
        imagePreview: $('#imagePreview'),
        emojiInput: $('#emojiInput'),
        labelInput: $('#labelInput'),
        urlInput: $('#urlInput'),
        colorInput: $('#colorInput'),
        faPreview: $('#faPreview'),
        bgContainer: $('#bgContainer'),
        bgImage: $('#bgImage'),
        bgVideo: $('#bgVideo'),
        bgOverlay: $('#bgOverlay'),
        bgInput: $('#bgInput'),
        pageIndicator: $('#pageIndicator'),
        pageName: $('#pageName'),
        pageInfo: $('#pageInfo'),
        prevPage: $('#prevPage'),
        nextPage: $('#nextPage'),
        autoFocusText: $('#autoFocusText'),
        categoryMemoryText: $('#categoryMemoryText'),
        catRow: $('#catRow'),
        catRowText: $('#catRowText'),
        videoFpsSlider: $('#videoFpsSlider'),
        importInput: $('#importInput')
    };

    /* ===== 状态管理 ===== */
    const state = {
        hidden: false,
        currentEngine: 'google',
        engineUrl: 'https://www.google.com/search?q=',
        lastMinute: -1,
        lastDate: '',
        dragging: null,
        dragStartX: 0,
        dragStartY: 0,
        dragOffsetX: 0,
        dragOffsetY: 0,
        dragOver: null,
        contextMenuTarget: null,
        editingTile: null,
        iconType: 'fa',
        imageFile: null,
        searchHistory: [],
        suggestionsVisible: false,
        selectedSuggestionIndex: -1,
        currentPage: 0,
        totalPages: 1,
        pageNames: ['第1页'],
        pageTransition: false
    };

    /* ===== 本地存储 ===== */
    const storage = {
        get(key, fallback) {
            try {
                const raw = localStorage.getItem('tabpage_' + key);
                return raw !== null ? JSON.parse(raw) : fallback;
            } catch {
                return fallback;
            }
        },
        set(key, value) {
            try {
                localStorage.setItem('tabpage_' + key, JSON.stringify(value));
            } catch { /* 静默失败 */ }
        },
        clear(key) {
            try {
                localStorage.removeItem('tabpage_' + key);
            } catch { }
        }
    };

    /* ===== 默认磁贴数据（外置到 defaults.json，首次拉取后 localStorage 缓存） ===== */
    const _defaultsCacheKey = 'tabpage_defaults_cached';
    const getDefaultPagesData = async () => {
        // 优先从 localStorage 读取缓存的默认数据
        try {
            const cached = localStorage.getItem(_defaultsCacheKey);
            if (cached) return JSON.parse(cached);
        } catch (_) {}

        const now = Date.now();
        const makeTile = (label, url, idx) => ({
            id: 'tile_' + now + '_' + idx,
            label: label,
            url: url,
            type: 'fa',
            icon: 'fas fa-globe',
            color: '#4a9eff',
            position: idx
        });

        let categoryNames, pages;
        try {
            let url;
            if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.getURL) {
                url = chrome.runtime.getURL('defaults.json');
            } else {
                url = 'defaults.json';
            }
            const resp = await fetch(url);
            const data = await resp.json();
            categoryNames = data.categoryNames;
            pages = data.pages;
        } catch (_) {
            // 回退：内联精简版
            categoryNames = ["常用", "AI", "视频", "社交", "开发", "设计", "学习", "工具", "购物", "音乐", "资讯"];
            pages = {"常用":[{"name":"Google","url":"https://www.google.com"},{"name":"GitHub","url":"https://github.com"},{"name":"哔哩哔哩","url":"https://www.bilibili.com"},{"name":"ChatGPT","url":"https://chatgpt.com"},{"name":"DeepSeek","url":"https://chat.deepseek.com"},{"name":"知乎","url":"https://www.zhihu.com"}],"AI":[{"name":"ChatGPT","url":"https://chatgpt.com"},{"name":"Claude","url":"https://claude.ai"},{"name":"Gemini","url":"https://gemini.google.com"},{"name":"DeepSeek","url":"https://chat.deepseek.com"},{"name":"Kimi","url":"https://kimi.moonshot.cn"},{"name":"豆包","url":"https://www.doubao.com"}],"视频":[{"name":"哔哩哔哩","url":"https://www.bilibili.com"},{"name":"YouTube","url":"https://www.youtube.com"},{"name":"抖音","url":"https://www.douyin.com"},{"name":"Netflix","url":"https://www.netflix.com"},{"name":"腾讯视频","url":"https://v.qq.com"},{"name":"爱奇艺","url":"https://www.iqiyi.com"}],"社交":[{"name":"微博","url":"https://weibo.com"},{"name":"知乎","url":"https://www.zhihu.com"},{"name":"小红书","url":"https://www.xiaohongshu.com"},{"name":"X (Twitter)","url":"https://x.com"},{"name":"Instagram","url":"https://www.instagram.com"},{"name":"Reddit","url":"https://www.reddit.com"}],"开发":[{"name":"GitHub","url":"https://github.com"},{"name":"MDN Web Docs","url":"https://developer.mozilla.org"},{"name":"Stack Overflow","url":"https://stackoverflow.com"},{"name":"力扣","url":"https://leetcode.cn"},{"name":"Vercel","url":"https://vercel.com"},{"name":"npm","url":"https://www.npmjs.com"}],"设计":[{"name":"Figma","url":"https://www.figma.com"},{"name":"Pinterest","url":"https://www.pinterest.com"},{"name":"Behance","url":"https://www.behance.net"},{"name":"Dribbble","url":"https://dribbble.com"},{"name":"Canva","url":"https://www.canva.com"},{"name":"Iconfont","url":"https://www.iconfont.cn"}],"学习":[{"name":"菜鸟教程","url":"https://www.runoob.com"},{"name":"中国大学MOOC","url":"https://www.icourse163.org"},{"name":"Coursera","url":"https://www.coursera.org"},{"name":"Wikipedia","url":"https://www.wikipedia.org"},{"name":"DeepL 翻译","url":"https://www.deepl.com"},{"name":"arXiv","url":"https://arxiv.org"}],"工具":[{"name":"Notion","url":"https://www.notion.so"},{"name":"百度网盘","url":"https://pan.baidu.com"},{"name":"Google Drive","url":"https://drive.google.com"},{"name":"iLovePDF","url":"https://www.ilovepdf.com"},{"name":"草料二维码","url":"https://cli.im"},{"name":"Excalidraw","url":"https://excalidraw.com"}],"购物":[{"name":"淘宝","url":"https://www.taobao.com"},{"name":"京东","url":"https://www.jd.com"},{"name":"拼多多","url":"https://www.pinduoduo.com"},{"name":"什么值得买","url":"https://www.smzdm.com"},{"name":"eBay","url":"https://www.ebay.com"},{"name":"AliExpress","url":"https://www.aliexpress.com"}],"音乐":[{"name":"网易云音乐","url":"https://music.163.com"},{"name":"QQ音乐","url":"https://y.qq.com"},{"name":"Spotify","url":"https://open.spotify.com"},{"name":"Apple Music","url":"https://music.apple.com"},{"name":"SoundCloud","url":"https://soundcloud.com"},{"name":"猫耳FM","url":"https://www.missevan.com"}],"资讯":[{"name":"Hacker News","url":"https://news.ycombinator.com"},{"name":"Product Hunt","url":"https://www.producthunt.com"},{"name":"36氪","url":"https://36kr.com"},{"name":"虎嗅","url":"https://www.huxiu.com"},{"name":"今日头条","url":"https://www.toutiao.com"},{"name":"少数派","url":"https://sspai.com"}]};
        }

        let globalIdx = 0;
        const result = categoryNames.map((catName, pageIdx) => {
            const catTiles = pages[catName] || [];
            return {
                id: 'page_' + pageIdx,
                name: catName,
                tiles: catTiles.map((item, idx) => makeTile(item.name, item.url, globalIdx++))
            };
        });

        // 缓存到 localStorage
        try { localStorage.setItem(_defaultsCacheKey, JSON.stringify(result)); } catch (_) {}
        return result;
    };

    const getDefaultPageNames = () => ["常用", "AI", "视频", "社交", "开发", "设计", "学习", "工具", "购物", "音乐", "资讯"];

    /* ===== 搜索引擎配置 ===== */
    const engines = {
        google: { icon: 'fab fa-google', name: 'Google', url: 'https://www.google.com/search?q=' },
        baidu: { icon: 'fab fa-baidu', name: '百度', url: 'https://www.baidu.com/s?wd=' },
        bing: { icon: 'fab fa-microsoft', name: 'Bing', url: 'https://www.bing.com/search?q=' },
        duckduckgo: { icon: 'fas fa-search', name: 'DuckDuckGo', url: 'https://duckduckgo.com/?q=' },
        yahoo: { icon: 'fab fa-yahoo', name: 'Yahoo', url: 'https://search.yahoo.com/search?p=' }
    };

    /* ===== 页面管理 ===== */
    const pageManager = {
        load() {
            const pagesData = storage.get('pages', getDefaultPagesData());
            const pageNames = storage.get('page_names', getDefaultPageNames());
            
            state.totalPages = pagesData.length;
            state.pageNames = pageNames;
            
            return pagesData;
        },

        save(pagesData) {
            storage.set('pages', pagesData);
            storage.set('page_names', state.pageNames);
            state.totalPages = pagesData.length;
        },

        getCurrentPageData(pagesData) {
            return pagesData[state.currentPage] || pagesData[0];
        },

        updateCurrentPage(pagesData, tiles) {
            if (pagesData[state.currentPage]) {
                pagesData[state.currentPage].tiles = tiles;
            } else {
                pagesData[state.currentPage] = {
                    id: 'page_' + state.currentPage,
                    name: state.pageNames[state.currentPage] || `第${state.currentPage + 1}页`,
                    tiles: tiles
                };
            }
            return pagesData;
        },

        addPage(pagesData) {
            const newPageId = 'page_' + state.totalPages;
            const newPageName = `第${state.totalPages + 1}页`;
            
            pagesData.push({
                id: newPageId,
                name: newPageName,
                tiles: []
            });
            
            state.pageNames.push(newPageName);
            state.totalPages++;
            return pagesData;
        },

        removePage(pagesData, pageIndex) {
            if (state.totalPages <= 1) return pagesData;
            pagesData.splice(pageIndex, 1);
            state.pageNames.splice(pageIndex, 1);
            state.totalPages--;
            
            if (state.currentPage >= state.totalPages) {
                state.currentPage = state.totalPages - 1;
            }
            return pagesData;
        },

        renamePage(pageIndex, newName) {
            if (pageIndex >= 0 && pageIndex < state.pageNames.length) {
                state.pageNames[pageIndex] = newName;
            }
        }
    };

    /* ===== 磁贴管理 ===== */
    const tileManager = {
        pagesData: [],
        currentTiles: [],

        load() {
            this.pagesData = pageManager.load();
            
            // 自动迁移旧数据：将浏览器已保存的“地球图标”统一转换为“自动获取网站图标”
            let needSave = false;
            this.pagesData.forEach(page => {
                if (page.tiles) {
                    page.tiles.forEach(tile => {
                        if (tile.type === 'fa' && tile.icon === 'fas fa-globe') {
                            tile.type = 'favicon';
                            tile.icon = '';
                            needSave = true;
                        }
                    });
                }
            });
            if (needSave) pageManager.save(this.pagesData);
            
            this.updateCurrentTiles();
        },

        updateCurrentTiles() {
            const pageData = pageManager.getCurrentPageData(this.pagesData);
            this.currentTiles = pageData.tiles || [];
            this.sortByPosition();
        },

        save() {
            this.pagesData = pageManager.updateCurrentPage(this.pagesData, this.currentTiles);
            pageManager.save(this.pagesData);
        },

        add(tile) {
            const newTile = {
                ...tile,
                id: 'tile_' + Date.now() + '_' + Math.random().toString(36).substr(2, 9),
                position: this.currentTiles.length
            };
            this.currentTiles.push(newTile);
            this.save();
            return newTile;
        },

        remove(tileId) {
            const index = this.currentTiles.findIndex(t => t.id === tileId);
            if (index > -1) {
                this.currentTiles.splice(index, 1);
                this.save();
                return true;
            }
            return false;
        },

        update(tileId, updates) {
            const tile = this.currentTiles.find(t => t.id === tileId);
            if (tile) {
                Object.assign(tile, updates);
                this.save();
                return true;
            }
            return false;
        },

        reorder(fromIndex, toIndex) {
            if (fromIndex === toIndex) return;
            const [moved] = this.currentTiles.splice(fromIndex, 1);
            this.currentTiles.splice(toIndex, 0, moved);
            this.save();
        },

        sortByPosition() {
            this.currentTiles.sort((a, b) => a.position - b.position);
        },

        // 页面切换相关方法
        changePage(pageIndex) {
            if (pageIndex < 0 || pageIndex >= state.totalPages) return false;
            
            // 保存当前页面的磁贴
            this.save();
            
            // 切换页面
            state.currentPage = pageIndex;
            this.updateCurrentTiles();
            
            // 保存分类记忆
            if (storage.get('category_memory', false)) {
                storage.set('last_page', pageIndex);
            }
            
            // 更新UI
            updatePageIndicator();
            return true;
        },

        addNewPage() {
            this.save(); // 保存当前页
            this.pagesData = pageManager.addPage(this.pagesData);
            pageManager.save(this.pagesData);
            
            // 切换到新页面
            state.currentPage = state.totalPages - 1;
            this.currentTiles = [];
            updatePageIndicator();
        },

        removeCurrentPage() {
            if (state.totalPages <= 1) return false;
            
            this.pagesData = pageManager.removePage(this.pagesData, state.currentPage);
            pageManager.save(this.pagesData);
            
            // 更新当前磁贴
            this.updateCurrentTiles();
            updatePageIndicator();
            refreshCatRowIfVisible();
            return true;
        },

        renameCurrentPage(newName) {
            pageManager.renamePage(state.currentPage, newName);
            this.pagesData[state.currentPage].name = newName;
            pageManager.save(this.pagesData);
            updatePageIndicator();
            refreshCatRowIfVisible();
        }
    };

    /* ===== 磁贴渲染 ===== */
    function renderTiles() {
        dom.tilesContainer.innerHTML = '';
        const frag = document.createDocumentFragment();

        tileManager.currentTiles.forEach((tile, index) => {
            const a = document.createElement('a');
            a.className = 'tile';
            a.href = tile.url;
            a.target = '_blank';
            a.rel = 'noopener noreferrer';
            a.title = tile.label;
            a.dataset.tileId = tile.id;
            a.dataset.index = index;
            a.style.gridArea = 'auto';
            a.draggable = false; // 禁止浏览器默认的拖拽链接行为，防止干扰

            const iconWrap = document.createElement('div');
            iconWrap.className = 'tile-icon-wrap';

            if (tile.type === 'fa') {
                const i = document.createElement('i');
                i.className = tile.icon;
                iconWrap.appendChild(i);
            } else if (tile.type === 'image' && tile.imageData) {
                const img = document.createElement('img');
                img.className = 'tile-img';
                img.src = tile.imageData;
                iconWrap.appendChild(img);
            } else if (tile.type === 'emoji' && tile.icon) {
                const span = document.createElement('span');
                span.className = 'tile-emoji';
                span.textContent = tile.icon;
                iconWrap.appendChild(span);
            } else {
                // 默认使用 favicon
                const img = document.createElement('img');
                img.className = 'tile-img';
                iconWrap.appendChild(img);
                
                // 使用全新的持久化缓存加载函数
                loadFavicon(tile.url, img, iconWrap);
            }

            const label = document.createElement('span');
            label.className = 'tile-label';
            label.textContent = tile.label;

            a.appendChild(iconWrap);
            a.appendChild(label);
            a.style.setProperty('--tile-color', tile.color || '#4a9eff');

            frag.appendChild(a);
        });

        dom.tilesContainer.appendChild(frag);
        setupTileDragAndDrop();
    }

    /* ===== 页面切换功能 ===== */
    function updatePageIndicator() {
        const currentName = state.pageNames[state.currentPage] || `${state.currentPage + 1}`;
        dom.pageName.textContent = currentName;
        
        // 更新按钮状态
        dom.prevPage.disabled = state.currentPage <= 0;
        dom.nextPage.disabled = state.currentPage >= state.totalPages - 1;

        // 同步更新分类按钮行
        updateCatRowActive();
    }

    function renderCatRow() {
        if (!dom.catRow) return;
        dom.catRow.innerHTML = state.pageNames.map(function(name, idx) {
            var cls = idx === state.currentPage ? 'cat-btn active' : 'cat-btn';
            return '<button class="' + cls + '" data-page="' + idx + '">' + name + '</button>';
        }).join('');
    }

    function updateCatRowActive() {
        if (!dom.catRow || !dom.catRow.classList.contains('visible')) return;
        var btns = dom.catRow.querySelectorAll('.cat-btn');
        btns.forEach(function(btn, idx) {
            btn.classList.toggle('active', idx === state.currentPage);
        });
    }

    function refreshCatRowIfVisible() {
        if (dom.catRow && dom.catRow.classList.contains('visible')) {
            renderCatRow();
        }
    }

    function changePageWithAnimation(newPage) {
        if (newPage < 0 || newPage >= state.totalPages) return;
        if (newPage === state.currentPage) return;
        
        // 添加过渡动画
        state.pageTransition = true;
        dom.tilesContainer.classList.add('page-transition');
        
        setTimeout(() => {
            tileManager.changePage(newPage);
            renderTiles();
            
            // 移除过渡动画
            setTimeout(() => {
                dom.tilesContainer.classList.remove('page-transition');
                state.pageTransition = false;
            }, 50);
        }, 150);
    }

    // 滚轮累积值，避免灵敏度过低和过高
    let wheelAccumulator = 0;
    const WHEEL_THRESHOLD = 25; // 累积到 25px 触发一次翻页，适配鼠标滚轮和触控板滑动
    const WHEEL_COOLDOWN = 350; // 翻页后 350ms 内不再触发，防止连翻
    let lastWheelPageTime = 0;

    function handleWheelScroll(e) {
        if (state.pageTransition) return;
        
        // 防止页面滚动
        e.preventDefault();
        
        const delta = e.deltaY || e.deltaX || 0;
        if (delta === 0) return;
        
        // 方向翻转时重置累积器
        if ((delta > 0 && wheelAccumulator < 0) || (delta < 0 && wheelAccumulator > 0)) {
            wheelAccumulator = 0;
        }
        wheelAccumulator += delta;
        
        const now = Date.now();
        if (now - lastWheelPageTime < WHEEL_COOLDOWN) return;
        
        if (wheelAccumulator > WHEEL_THRESHOLD) {
            wheelAccumulator = 0;
            if (state.currentPage < state.totalPages - 1) {
                lastWheelPageTime = now;
                changePageWithAnimation(state.currentPage + 1);
            }
        } else if (wheelAccumulator < -WHEEL_THRESHOLD) {
            wheelAccumulator = 0;
            if (state.currentPage > 0) {
                lastWheelPageTime = now;
                changePageWithAnimation(state.currentPage - 1);
            }
        }
    }

    function handlePageNameClick() {
        const currentName = state.pageNames[state.currentPage] || `${state.currentPage + 1}`;
        const newName = prompt('请输入页面名称：', currentName);
        if (newName && newName.trim() && newName !== currentName) {
            tileManager.renameCurrentPage(newName.trim());
        }
    }

    function addNewPage() {
        tileManager.addNewPage();
        renderTiles();
    }

    function removeCurrentPage() {
        if (state.totalPages <= 1) {
            alert('至少需要保留一个页面！');
            return;
        }
        
        if (confirm(`确定要删除"${state.pageNames[state.currentPage]}"吗？`)) {
            tileManager.removeCurrentPage();
            renderTiles();
        }
    }

    /* ===== IndexedDB favicon 缓存 (LRU 上限200) ===== */
    const FAVICON_LRU_MAX = 200;
    let faviconDB = null;

    function openFaviconDB() {
        return new Promise((resolve, reject) => {
            const req = indexedDB.open('TabPageFaviconDB', 1);
            req.onupgradeneeded = (e) => {
                const db = e.target.result;
                if (!db.objectStoreNames.contains('favicons')) {
                    const store = db.createObjectStore('favicons', { keyPath: 'domain' });
                    store.createIndex('lastAccess', 'lastAccess', { unique: false });
                }
            };
            req.onsuccess = (e) => { faviconDB = e.target.result; resolve(faviconDB); };
            req.onerror = (e) => reject(e.target.error);
        });
    }

    function getFaviconFromDB(domain) {
        return new Promise((resolve) => {
            if (!faviconDB) return resolve(null);
            try {
                const tx = faviconDB.transaction('favicons', 'readwrite');
                const store = tx.objectStore('favicons');
                const getReq = store.get(domain);
                getReq.onsuccess = () => {
                    if (getReq.result) {
                        store.put({ domain, dataUrl: getReq.result.dataUrl, lastAccess: Date.now() });
                        resolve(getReq.result.dataUrl);
                    } else {
                        resolve(null);
                    }
                };
                getReq.onerror = () => resolve(null);
            } catch { resolve(null); }
        });
    }

    function setFaviconInDB(domain, dataUrl) {
        if (!faviconDB) return;
        try {
            const tx = faviconDB.transaction('favicons', 'readwrite');
            const store = tx.objectStore('favicons');
            store.put({ domain, dataUrl, lastAccess: Date.now() });
            tx.oncomplete = () => {
                const countReq = faviconDB.transaction('favicons', 'readonly').objectStore('favicons').count();
                countReq.onsuccess = () => {
                    if (countReq.result > FAVICON_LRU_MAX) {
                        const delTx = faviconDB.transaction('favicons', 'readwrite');
                        const delStore = delTx.objectStore('favicons');
                        const idx = delStore.index('lastAccess');
                        const cursorReq = idx.openCursor();
                        let toDelete = countReq.result - FAVICON_LRU_MAX;
                        cursorReq.onsuccess = (e) => {
                            const cursor = e.target.result;
                            if (cursor && toDelete > 0) {
                                cursor.delete();
                                toDelete--;
                                cursor.continue();
                            }
                        };
                    }
                };
            };
        } catch { /* 静默失败 */ }
    }

    /* ===== 网站图标加载（IndexedDB 缓存 + LRU） ===== */
    function loadFavicon(url, imgElement, iconWrap) {
        try {
            const urlObj = new URL(url);
            const domain = urlObj.hostname;
            const apiUrl = 'https://api.xinac.net/icon/?url=' + domain;

            // 1. 优先从 IndexedDB 读取缓存
            getFaviconFromDB(domain).then(cached => {
                if (cached && cached.startsWith('data:image')) {
                    imgElement.src = cached;
                    return;
                }
                // 2. 无缓存，使用 API 加载
                imgElement.src = apiUrl;
            });

            imgElement.onerror = () => {
                imgElement.src = '';
                const fallback = document.createElement('i');
                fallback.className = 'fas fa-question';
                iconWrap.innerHTML = '';
                iconWrap.appendChild(fallback);
            };

            // 3. 后台下载并存入 IndexedDB
            fetch(apiUrl)
                .then(response => response.blob())
                .then(blob => {
                    if (!blob.type.startsWith('image/')) return;
                    const reader = new FileReader();
                    reader.onloadend = () => {
                        setFaviconInDB(domain, reader.result);
                    };
                    reader.readAsDataURL(blob);
                })
                .catch(() => { /* 忽略失败 */ });
        } catch {
            const fallback = document.createElement('i');
            fallback.className = 'fas fa-question';
            iconWrap.innerHTML = '';
            iconWrap.appendChild(fallback);
        }
    }

    /* ===== 拖拽功能 ===== */
    function setupTileDragAndDrop() {
        const tiles = $$('.tile');
        tiles.forEach(tile => {
            tile.addEventListener('mousedown', startDrag);
            tile.addEventListener('touchstart', startDragTouch);
            tile.addEventListener('contextmenu', showContextMenu);
            tile.addEventListener('click', function(e) {
                if (state.dragMoved) {
                    e.preventDefault();
                    state.dragMoved = false;
                }
            });
        });
    }

    function startDrag(e) {
        state.dragMoved = false;
        if (e.button !== 0) return; // 只响应左键

        const tile = e.currentTarget;
        state.dragging = tile;
        state.dragStartX = e.clientX;
        state.dragStartY = e.clientY;
        
        const rect = tile.getBoundingClientRect();
        state.dragOffsetX = e.clientX - rect.left;
        state.dragOffsetY = e.clientY - rect.top;

        document.addEventListener('mousemove', doDrag);
        document.addEventListener('mouseup', stopDrag);
    }

    function startDragTouch(e) {
        state.dragMoved = false;
        const touch = e.touches[0];
        const tile = e.currentTarget;

        state.dragging = tile;
        state.dragStartX = touch.clientX;
        state.dragStartY = touch.clientY;
        
        const rect = tile.getBoundingClientRect();
        state.dragOffsetX = touch.clientX - rect.left;
        state.dragOffsetY = touch.clientY - rect.top;

        document.addEventListener('touchmove', doDragTouch, { passive: false });
        document.addEventListener('touchend', stopDragTouch);
    }

    function doDrag(e) {
        if (!state.dragging) return;
        
        if (!state.dragMoved) {
            const moveX = Math.abs(e.clientX - state.dragStartX);
            const moveY = Math.abs(e.clientY - state.dragStartY);
            if (moveX < 5 && moveY < 5) return; // 移动超过阈值才触发拖拽
            
            state.dragMoved = true;
            const tile = state.dragging;
            
            const rect = tile.getBoundingClientRect();
            tile.style.left = rect.left + 'px';
            tile.style.top = rect.top + 'px';
            
            tile.classList.add('dragging');
            tile.style.position = 'fixed';
            tile.style.zIndex = '1000';
            tile.style.pointerEvents = 'none';
            
            dom.trashBin.classList.add('show');
        }

        const tile = state.dragging;
        const x = e.clientX - state.dragOffsetX;
        const y = e.clientY - state.dragOffsetY;

        tile.style.left = x + 'px';
        tile.style.top = y + 'px';

        // 检查是否拖到垃圾桶上方
        const trashRect = dom.trashBin.getBoundingClientRect();
        const isOverTrash = e.clientX >= trashRect.left && e.clientX <= trashRect.right &&
                           e.clientY >= trashRect.top && e.clientY <= trashRect.bottom;
        dom.trashBin.classList.toggle('active', isOverTrash);

        // 检查是否拖到其他磁贴上方
        const tiles = $$('.tile:not(.dragging)');
        let dragOver = null;

        tiles.forEach(otherTile => {
            const rect = otherTile.getBoundingClientRect();
            if (e.clientX > rect.left && e.clientX < rect.right &&
                e.clientY > rect.top && e.clientY < rect.bottom) {
                dragOver = otherTile;
                otherTile.classList.add('drag-over');
            } else {
                otherTile.classList.remove('drag-over');
            }
        });

        state.dragOver = dragOver;
    }

    function doDragTouch(e) {
        if (!state.dragging) return;
        
        const touch = e.touches[0];
        
        if (!state.dragMoved) {
            const moveX = Math.abs(touch.clientX - state.dragStartX);
            const moveY = Math.abs(touch.clientY - state.dragStartY);
            if (moveX < 5 && moveY < 5) return;
            
            state.dragMoved = true;
            const tile = state.dragging;
            
            const rect = tile.getBoundingClientRect();
            tile.style.left = rect.left + 'px';
            tile.style.top = rect.top + 'px';
            
            tile.classList.add('dragging');
            tile.style.position = 'fixed';
            tile.style.zIndex = '1000';
            tile.style.pointerEvents = 'none';
            
            dom.trashBin.classList.add('show');
        }

        e.preventDefault(); // 防止拖动时页面滚动
        
        const tile = state.dragging;
        const x = touch.clientX - state.dragOffsetX;
        const y = touch.clientY - state.dragOffsetY;

        tile.style.left = x + 'px';
        tile.style.top = y + 'px';

        const trashRect = dom.trashBin.getBoundingClientRect();
        const isOverTrash = touch.clientX >= trashRect.left && touch.clientX <= trashRect.right &&
                           touch.clientY >= trashRect.top && touch.clientY <= trashRect.bottom;
        dom.trashBin.classList.toggle('active', isOverTrash);

        const elementUnderFinger = document.elementFromPoint(touch.clientX, touch.clientY);
        const dragOverTile = elementUnderFinger ? elementUnderFinger.closest('.tile:not(.dragging)') : null;

        $$('.tile').forEach(t => {
            if (t === dragOverTile) {
                t.classList.add('drag-over');
            } else {
                t.classList.remove('drag-over');
            }
        });

        state.dragOver = dragOverTile;
    }

    function stopDrag(e) {
        if (!state.dragging) return;

        const tile = state.dragging;
        
        if (state.dragMoved) {
            tile.classList.remove('dragging');
            tile.style.position = '';
            tile.style.zIndex = '';
            tile.style.left = '';
            tile.style.top = '';
            tile.style.pointerEvents = '';

            const trashRect = dom.trashBin.getBoundingClientRect();
            const isOverTrash = e.clientX >= trashRect.left && e.clientX <= trashRect.right &&
                               e.clientY >= trashRect.top && e.clientY <= trashRect.bottom;

            $$('.tile').forEach(t => t.classList.remove('drag-over'));
            dom.trashBin.classList.remove('show');
            dom.trashBin.classList.remove('active');

            if (isOverTrash) {
                const tileId = tile.dataset.tileId;
                if (tileId && confirm('确定要删除这个磁贴吗？')) {
                    setTimeout(() => {
                        tileManager.remove(tileId);
                        renderTiles();
                    }, 0);
                }
            } else if (state.dragOver) {
                const fromIndex = parseInt(tile.dataset.index);
                const toIndex = parseInt(state.dragOver.dataset.index);
                tileManager.reorder(fromIndex, toIndex);
                renderTiles();
            }
        }

        state.dragging = null;
        state.dragOver = null;

        document.removeEventListener('mousemove', doDrag);
        document.removeEventListener('mouseup', stopDrag);
    }

    function stopDragTouch(e) {
        if (!state.dragging) return;

        const tile = state.dragging;
        
        if (state.dragMoved) {
            tile.classList.remove('dragging');
            tile.style.position = '';
            tile.style.zIndex = '';
            tile.style.left = '';
            tile.style.top = '';
            tile.style.pointerEvents = '';

            dom.trashBin.classList.remove('show');
            dom.trashBin.classList.remove('active');
            $$('.tile').forEach(t => t.classList.remove('drag-over'));

            const changedTouch = e.changedTouches[0];
            if (changedTouch) {
                const trashRect = dom.trashBin.getBoundingClientRect();
                const isOverTrash = changedTouch.clientX >= trashRect.left && changedTouch.clientX <= trashRect.right &&
                                   changedTouch.clientY >= trashRect.top && changedTouch.clientY <= trashRect.bottom;

                if (isOverTrash) {
                    const tileId = tile.dataset.tileId;
                    if (tileId && confirm('确定要删除这个磁贴吗？')) {
                        setTimeout(() => {
                            tileManager.remove(tileId);
                            renderTiles();
                        }, 0);
                    }
                } else if (state.dragOver) {
                    const fromIndex = parseInt(tile.dataset.index);
                    const toIndex = parseInt(state.dragOver.dataset.index);
                    tileManager.reorder(fromIndex, toIndex);
                    renderTiles();
                }
            }
        }
        
        state.dragging = null;
        state.dragOver = null;

        document.removeEventListener('touchmove', doDragTouch);
        document.removeEventListener('touchend', stopDragTouch);
    }

    /* ===== 右键菜单功能 ===== */
    function showContextMenu(e) {
        e.preventDefault();
        e.stopPropagation();

        const tile = e.currentTarget;
        state.contextMenuTarget = tile;

        const rect = tile.getBoundingClientRect();
        dom.contextMenu.style.left = e.clientX + 'px';
        dom.contextMenu.style.top = e.clientY + 'px';
        dom.contextMenu.classList.add('visible');

        // 点击其他地方关闭菜单
        setTimeout(() => {
            document.addEventListener('click', hideContextMenu, { once: true });
        }, 0);
    }

    function showBlankContextMenu(e) {
        e.preventDefault();
        e.stopPropagation();

        // 确保不是点击在磁贴上
        if (e.target.closest('.tile')) {
            return;
        }

        // 先显示以获取菜单实际尺寸
        dom.blankContextMenu.classList.add('visible');
        const menuRect = dom.blankContextMenu.getBoundingClientRect();
        const vw = window.innerWidth;
        const vh = window.innerHeight;

        let posX = e.clientX + 8;
        let posY = e.clientY + 8;

        // 右边界溢出则向左翻转
        if (posX + menuRect.width > vw - 8) {
            posX = e.clientX - menuRect.width - 8;
        }
        // 下边界溢出则向上翻转
        if (posY + menuRect.height > vh - 8) {
            posY = e.clientY - menuRect.height - 8;
        }
        // 防负坐标
        posX = Math.max(8, posX);
        posY = Math.max(8, posY);

        dom.blankContextMenu.style.left = posX + 'px';
        dom.blankContextMenu.style.top = posY + 'px';

        // 点击其他地方关闭菜单
        setTimeout(() => {
            document.addEventListener('click', hideBlankContextMenu, { once: true });
        }, 0);
    }

    function hideContextMenu() {
        dom.contextMenu.classList.remove('visible');
        state.contextMenuTarget = null;
    }

    function hideBlankContextMenu() {
        dom.blankContextMenu.classList.remove('visible');
    }

    function handleContextMenuAction(action) {
        if (!state.contextMenuTarget) return;

        const tileId = state.contextMenuTarget.dataset.tileId;
        const tile = tileManager.currentTiles.find(t => t.id === tileId);

        if (!tile) {
            hideContextMenu();
            return;
        }

        switch (action) {
            case 'edit':
                openEditModal(tile);
                break;
            case 'delete':
                if (confirm(`确定要删除 "${tile.label}" 吗？`)) {
                    tileManager.remove(tileId);
                    renderTiles();
                }
                break;
            case 'upload':
                openUploadModal();
                break;
        }

        hideContextMenu();
    }

    function handleBlankMenuAction(action) {
        switch (action) {
            case 'refresh':
                location.reload();
                break;
            case 'addTile':
                openUploadModal();
                break;
            case 'uploadBg':
                dom.bgInput.click();
                break;
            case 'resetBg':
                bgManager.reset();
                break;
            case 'themeAuto':
                state.themeMode = 'auto';
                localStorage.setItem('tabpage_theme', 'auto');
                updateTextColors();
                break;
            case 'themeLight':
                state.themeMode = 'light';
                localStorage.setItem('tabpage_theme', 'light');
                applyLightTheme();
                break;
            case 'themeDark':
                state.themeMode = 'dark';
                localStorage.setItem('tabpage_theme', 'dark');
                applyDarkTheme();
                break;
            case 'toggleAutoFocus':
                const isAutoFocus = storage.get('auto_focus', false);
                storage.set('auto_focus', !isAutoFocus);
                if (dom.autoFocusText) {
                    dom.autoFocusText.textContent = !isAutoFocus ? '自动聚焦：开' : '自动聚焦：关';
                }
                break;
            case 'toggleCategoryMemory':
                const isCategoryMemory = storage.get('category_memory', false);
                storage.set('category_memory', !isCategoryMemory);
                if (dom.categoryMemoryText) {
                    dom.categoryMemoryText.textContent = !isCategoryMemory ? '分类记忆：开' : '分类记忆：关';
                }
                // 开启时立即保存当前页码
                if (!isCategoryMemory) {
                    storage.set('last_page', state.currentPage);
                }
                break;
            case 'toggleCatRow':
                const isCatRow = storage.get('cat_row', false);
                storage.set('cat_row', !isCatRow);
                if (dom.catRowText) {
                    dom.catRowText.textContent = !isCatRow ? '分类按钮：开' : '分类按钮：关';
                }
                if (!isCatRow) {
                    renderCatRow();
                    dom.catRow.classList.add('visible');
                } else {
                    dom.catRow.classList.remove('visible');
                }
                break;
            case 'exportData':
                exportBackupData();
                break;
            case 'importData':
                dom.importInput.click();
                break;
        }
        hideBlankContextMenu();
    }

    /* ===== 弹窗功能 ===== */
    function openUploadModal() {
        state.editingTile = null;
        dom.modalTitle.textContent = '上传磁贴';
        dom.faInput.value = '';
        dom.labelInput.value = '';
        dom.urlInput.value = 'https://';
        dom.colorInput.value = '#4a9eff';
        dom.emojiInput.value = '🚀';
        dom.imagePreview.classList.add('hidden');
        state.imageFile = null;

        updateIconType('fa');
        updateFaPreview();

        dom.modalOverlay.classList.add('visible');
    }

    function openEditModal(tile) {
        state.editingTile = tile;
        dom.modalTitle.textContent = '编辑磁贴';
        dom.labelInput.value = tile.label;
        dom.urlInput.value = tile.url;
        dom.colorInput.value = tile.color || '#4a9eff';

        if (tile.type === 'fa') {
            dom.faInput.value = tile.icon;
            updateIconType('fa');
            updateFaPreview();
        } else if (tile.type === 'image' && tile.imageData) {
            dom.imagePreview.src = tile.imageData;
            dom.imagePreview.classList.remove('hidden');
            updateIconType('image');
        } else if (tile.type === 'emoji') {
            dom.emojiInput.value = tile.icon;
            updateIconType('emoji');
        } else {
            // 如果是 favicon 类型，清空输入框并切换到 fa 选项卡
            dom.faInput.value = '';
            updateIconType('fa');
            updateFaPreview();
        }

        dom.modalOverlay.classList.add('visible');
    }

    function closeModal() {
        dom.modalOverlay.classList.remove('visible');
        state.editingTile = null;
        state.imageFile = null;
    }

    function updateIconType(type) {
        state.iconType = type;

        // 更新标签页状态
        $$('.icon-type-tab').forEach(tab => {
            tab.classList.toggle('active', tab.dataset.type === type);
        });

        // 显示/隐藏对应组
        dom.faGroup.classList.toggle('hidden', type !== 'fa');
        dom.imageGroup.classList.toggle('hidden', type !== 'image');
        dom.emojiGroup.classList.toggle('hidden', type !== 'emoji');
    }

    function updateFaPreview() {
        const iconClass = dom.faInput.value.trim();
        if (iconClass) {
            dom.faPreview.innerHTML = `<i class="${iconClass}"></i>`;
        } else {
            dom.faPreview.innerHTML = '<span style="font-size:12px;color:var(--text-secondary)">自动获取网站图标</span>';
        }
    }

    function saveTile() {
        const label = dom.labelInput.value.trim();
        const url = dom.urlInput.value.trim();
        const color = dom.colorInput.value;

        if (!label || !url) {
            alert('请填写名称和网址');
            return;
        }

        if (!url.startsWith('http://') && !url.startsWith('https://')) {
            alert('网址必须以 http:// 或 https:// 开头');
            return;
        }

        const tileData = {
            label,
            url,
            color,
            type: state.iconType
        };

        if (state.iconType === 'fa') {
            const iconVal = dom.faInput.value.trim();
            if (iconVal) {
                tileData.icon = iconVal;
            } else {
                tileData.type = 'favicon';
                tileData.icon = '';
            }
        } else if (state.iconType === 'emoji') {
            tileData.icon = dom.emojiInput.value.trim() || '📌';
        } else if (state.iconType === 'image' && state.imageFile) {
            const reader = new FileReader();
            reader.onload = function(e) {
                tileData.imageData = e.target.result;
                tileData.icon = '';
                completeSave(tileData);
            };
            reader.readAsDataURL(state.imageFile);
            return;
        } else if (state.iconType === 'image' && state.editingTile && state.editingTile.imageData) {
            tileData.imageData = state.editingTile.imageData;
            tileData.icon = '';
        } else {
            tileData.icon = 'fas fa-question';
        }

        completeSave(tileData);
    }

    function completeSave(tileData) {
        if (state.editingTile) {
            tileManager.update(state.editingTile.id, tileData);
        } else {
            tileManager.add(tileData);
        }

        renderTiles();
        closeModal();
    }

    /* ===== 时间更新 ===== */
    function updateTime() {
        const now = new Date();
        const minute = now.getMinutes();
        const hour = now.getHours();

        if (minute !== state.lastMinute) {
            state.lastMinute = minute;
            const hh = String(hour).padStart(2, '0');
            const mm = String(minute).padStart(2, '0');
            dom.timeMain.textContent = hh + ':' + mm;
        }

        const dateStr = now.getFullYear() + '年' + (now.getMonth() + 1) + '月' + now.getDate() + '日';
        if (dateStr !== state.lastDate) {
            state.lastDate = dateStr;
            const weekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
            dom.dateDisplay.textContent = dateStr + ' ' + weekdays[now.getDay()];
        }

        requestAnimationFrame(updateTime);
    }

    /* ===== 切换隐藏状态 ===== */
    function toggleHidden() {
        state.hidden = !state.hidden;
        dom.container.classList.toggle('hide-elements', state.hidden);
        storage.set('hidden_state', state.hidden);
    }

    /* ===== 工具 ===== */
    function escapeHtml(str) {
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

        /* ===== 数据备份导出 ===== */
        async function exportBackupData() {
            const pagesData = storage.get('pages', await getDefaultPagesData());
            const pageNames = storage.get('page_names', getDefaultPageNames());
            
            const exportObj = {
                version: 1,
                timestamp: Date.now(),
                pages: pagesData,
                pageNames: pageNames
            };
            
            const dataStr = JSON.stringify(exportObj, null, 2);
            const blob = new Blob([dataStr], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            
            const a = document.createElement('a');
            a.href = url;
            const dateStr = new Date().toISOString().split('T')[0];
            a.download = `BinixTab_Backup_${dateStr}.json`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
        }

    /* ===== 背景管理 ===== */
    const bgManager = {
        load() {
            const bgData = storage.get('bg', null);
            if (!bgData) return;
            this.apply(bgData);
        },

        apply(bgData) {
            dom.bgImage.src = '';
            dom.bgVideo.src = '';
            dom.bgImage.style.display = 'none';
            dom.bgVideo.style.display = 'none';

            if (bgData.type === 'image') {
                dom.bgImage.src = bgData.data;
                dom.bgImage.style.display = 'block';
            } else if (bgData.type === 'video') {
                dom.bgVideo.src = bgData.data;
                dom.bgVideo.style.display = 'block';
            }
        },

        save(bgData) {
            storage.set('bg', bgData);
        },

        reset() {
            dom.bgImage.src = '';
            dom.bgVideo.src = '';
            dom.bgImage.style.display = 'none';
            dom.bgVideo.style.display = 'none';
            storage.clear('bg');
        },

        upload(file) {
            const reader = new FileReader();
            reader.onload = (e) => {
                const bgData = {
                    type: file.type.startsWith('video/') ? 'video' : 'image',
                    data: e.target.result
                };
                this.save(bgData);
                this.apply(bgData);
            };
            reader.readAsDataURL(file);
        }
    };

    /* ===== 搜索 ===== */
    function loadSearchHistory() {
        state.searchHistory = storage.get('search_history', []);
    }

    function saveSearchHistory() {
        storage.set('search_history', state.searchHistory);
    }

    function addSearchHistory(term) {
        if (!term) return;
        state.searchHistory = state.searchHistory.filter(t => t !== term);
        state.searchHistory.unshift(term);
        if (state.searchHistory.length > 20) {
            state.searchHistory = state.searchHistory.slice(0, 20);
        }
        saveSearchHistory();
    }

    function removeSearchHistory(term) {
        state.searchHistory = state.searchHistory.filter(t => t !== term);
        saveSearchHistory();
    }

    function getTileSuggestions(query) {
        const q = query.toLowerCase();
        const results = [];
        tileManager.currentTiles.forEach(tile => {
            const labelLower = tile.label.toLowerCase();
            if (labelLower.includes(q)) {
                results.push({ type: 'tile', text: tile.url, label: tile.label, url: tile.url, icon: tile.icon, iconType: tile.type, imageData: tile.imageData });
            }
        });
        return results;
    }

    function buildSuggestions(query) {
        const suggestions = [];
        const q = query.trim().toLowerCase();

        if (q) {
            // 输入时：过滤历史 + 匹配磁贴
            const historyMatches = state.searchHistory.filter(t => t.toLowerCase().includes(q));
            historyMatches.forEach(t => {
                suggestions.push({ type: 'history', text: t, label: t });
            });
            const tileMatches = getTileSuggestions(q);
            suggestions.push(...tileMatches);
        } else {
            // 空输入：显示最近历史
            const recent = state.searchHistory.slice(0, 10);
            recent.forEach(t => {
                suggestions.push({ type: 'history', text: t, label: t });
            });
            // 显示所有磁贴作为快捷入口
            tileManager.currentTiles.forEach(tile => {
                suggestions.push({ type: 'tile', text: tile.url, label: tile.label, url: tile.url, icon: tile.icon, iconType: tile.type, imageData: tile.imageData });
            });
        }
        return suggestions;
    }

    // ===== 新增：网络联想词获取机制 =====
    let jsonpCallbackIndex = 0;
    let suggestionDebounce = null;

    function fetchOnlineSuggestions(query, callback) {
        // 使用返回纯 JSON 数组的 Bing API，格式极简且稳定，无需正则解析
        // 例如返回格式: ["搜索词", ["联想词1", "联想词2", ...]]
        const url = `https://api.bing.com/osjson.aspx?query=${encodeURIComponent(query)}`;

        fetch(url)
            .then(res => res.json())
            .then(data => {
                // 确保数据结构是我们预期的数组格式
                if (Array.isArray(data) && Array.isArray(data[1])) {
                    callback(data[1]);
                } else {
                    callback([]);
                }
            })
            .catch(err => {
                // 打印错误到控制台，方便排查是否是权限拦截
                console.error("网络联想词获取失败:", err);
                callback([]);
            });
    }

    function renderSuggestions() {
        const query = dom.searchInput.value;
        const suggestions = buildSuggestions(query);
        
        // 1. 先立即渲染本地的历史记录和书签
        updateSuggestionDOM(suggestions, query);

        const q = query.trim().toLowerCase();
        if (q) {
            // 2. 延迟请求真正的网络联想词（防抖处理，避免输入太快导致卡顿）
            clearTimeout(suggestionDebounce);
            suggestionDebounce = setTimeout(() => {
                fetchOnlineSuggestions(q, (onlineWords) => {
                    // 将网络热词追加到本地建议后面，并去重
                    const merged = [...suggestions];
                    const existingTexts = new Set(merged.map(s => s.text.toLowerCase()));
                    
                    onlineWords.forEach(word => {
                        if (!existingTexts.has(word.toLowerCase())) {
                            merged.push({ type: 'online', text: word, label: word });
                            existingTexts.add(word.toLowerCase());
                        }
                    });
                    // 重新渲染加入了网络联想词的列表
                    updateSuggestionDOM(merged, query);
                });
            }, 150); 
        }
    }

    function updateSuggestionDOM(suggestions, query) {
        // 优先根据 class 查找，兼容不同写法
        let panel = document.querySelector('.search-suggestions') || document.getElementById('searchSuggestions');
        let list = document.querySelector('.suggestions-list') || document.getElementById('suggestionsList');
        let header = document.querySelector('.suggestions-header') || document.getElementById('suggestionsHeader');
        let footer = document.querySelector('.suggestions-footer') || document.getElementById('suggestionsFooter');

        // 核心修复：如果用户的 HTML 里面压根没写这些节点，自动在内存中动态创建它们！
        if (!panel) {
            panel = document.createElement('div');
            panel.className = 'search-suggestions';
            
            header = document.createElement('div');
            header.className = 'suggestions-header';
            
            list = document.createElement('div');
            list.className = 'suggestions-list';
            
            footer = document.createElement('div');
            footer.className = 'suggestions-footer';
            
            panel.append(header, list, footer);
            if (dom.searchContainer) dom.searchContainer.appendChild(panel);
            else return;
        }

        list.innerHTML = '';
        state.selectedSuggestionIndex = -1;

        if (suggestions.length === 0) {
            panel.classList.remove('visible');
            state.suggestionsVisible = false;
            return;
        }

        const q = query.trim().toLowerCase();
        if (q) {
            header.textContent = '搜索建议';
        } else {
            header.textContent = '最近搜索';
        }

        footer.textContent = '';

        const frag = document.createDocumentFragment();
        suggestions.forEach((sug, index) => {
            const div = document.createElement('div');
            div.className = 'suggestion-item';
            div.dataset.index = index;

            if (sug.type === 'history') {
                div.innerHTML = '<i class="fas fa-history"></i><span>' + escapeHtml(sug.label) + '</span>';
            } else if (sug.type === 'online') {
                // 网络联想词的专属放大镜图标
                div.innerHTML = '<i class="fas fa-search"></i><span>' + escapeHtml(sug.label) + '</span>';
            } else {
                let iconHtml = '';
                if (sug.iconType === 'fa') {
                    iconHtml = '<i class="' + escapeHtml(sug.icon) + '"></i>';
                } else if (sug.iconType === 'emoji') {
                    iconHtml = '<span style="font-size:14px">' + escapeHtml(sug.icon) + '</span>';
                } else if (sug.iconType === 'image' && sug.imageData) {
                    iconHtml = '<img src="' + sug.imageData + '" style="width:16px;height:16px;border-radius:2px">';
                } else {
                    iconHtml = '<i class="fas fa-link"></i>';
                }
                div.innerHTML = iconHtml + '<span>' + escapeHtml(sug.label) + '</span><span style="margin-left:auto;color:var(--text-tertiary);font-size:var(--font-size-xs)">打开</span>';
            }

            div.addEventListener('mousedown', (e) => {
                e.preventDefault();
                applySuggestion(sug);
            });

            frag.appendChild(div);
        });

        list.appendChild(frag);

        // 底部清除历史按钮（仅在无输入且无历史时隐藏）
        if (!q && state.searchHistory.length > 0) {
            footer.innerHTML = '<span style="cursor:pointer;color:var(--accent-primary)">清除搜索历史</span>';
            footer.querySelector('span').addEventListener('click', () => {
                state.searchHistory = [];
                saveSearchHistory();
                renderSuggestions();
                dom.searchInput.focus();
            });
        }

        panel.classList.add('visible');
        state.suggestionsVisible = true;
    }

    function hideSuggestions() {
        const panel = document.querySelector('.search-suggestions') || document.getElementById('searchSuggestions');
        if (panel) {
            panel.classList.remove('visible');
        }
        state.suggestionsVisible = false;
        state.selectedSuggestionIndex = -1;
    }

    function updateActiveSuggestion() {
        const items = $$('.suggestion-item');
        items.forEach((item, i) => {
            item.classList.toggle('active', i === state.selectedSuggestionIndex);
        });
        // 滚动到可视
        if (state.selectedSuggestionIndex >= 0 && items[state.selectedSuggestionIndex]) {
            items[state.selectedSuggestionIndex].scrollIntoView({ block: 'nearest' });
        }
    }

    function applySuggestion(sug) {
        if (sug.type === 'tile') {
            window.open(sug.url, '_blank', 'noopener,noreferrer');
            dom.searchInput.value = '';
            hideSuggestions();
            dom.searchInput.blur();
        } else {
            dom.searchInput.value = sug.text;
            hideSuggestions();
            doSearch();
        }
    }

    function doSearch() {
        const query = dom.searchInput.value.trim();
        if (!query) {
            dom.searchInput.focus();
            return;
        }
        addSearchHistory(query);
        hideSuggestions();
        window.location.href = state.engineUrl + encodeURIComponent(query);
    }

    function initEngine() {
        const saved = storage.get('engine', 'google');
        setEngine(saved, false);
    }

    function setEngine(key, save = true) {
        const eng = engines[key];
        if (!eng) return;
        state.currentEngine = key;
        state.engineUrl = eng.url;
        dom.currentEngine.innerHTML = `<i class="${eng.icon}"></i><span>${eng.name}</span><i class="fas fa-chevron-down"></i>`;
        if (save) storage.set('engine', key);
        $$('.engine-option').forEach((opt) => {
            opt.classList.toggle('active', opt.dataset.engine === key);
        });
    }

    function toggleEngineDropdown() {
        if (dom.engineDropdown.classList.contains('visible')) {
            hideEngineDropdown();
        } else {
            showEngineDropdown();
        }
    }

    function showEngineDropdown() {
        const rect = dom.engineSelector.getBoundingClientRect();
        dom.engineDropdown.style.left = rect.left + 'px';
        dom.engineDropdown.style.top = rect.bottom + 6 + 'px';
        dom.engineDropdown.classList.add('visible');
        dom.engineSelector.classList.add('active');
    }

    function hideEngineDropdown() {
        dom.engineDropdown.classList.remove('visible');
        dom.engineSelector.classList.remove('active');
    }

    /* ===== 事件绑定 ===== */
    function bindEvents() {
        // 分类按钮行点击翻页
        if (dom.catRow) {
            dom.catRow.addEventListener('click', (e) => {
                const btn = e.target.closest('.cat-btn');
                if (btn) {
                    const pageIdx = parseInt(btn.dataset.page, 10);
                    if (!isNaN(pageIdx)) changePageWithAnimation(pageIdx);
                }
            });
        }

        // 点击时间切换隐藏
        dom.timeDisplay.addEventListener('click', toggleHidden);

        // 页面切换事件
        dom.prevPage.addEventListener('click', () => {
            changePageWithAnimation(state.currentPage - 1);
        });
        
        dom.nextPage.addEventListener('click', () => {
            changePageWithAnimation(state.currentPage + 1);
        });
        
        dom.pageName.addEventListener('click', handlePageNameClick);
        
        // 滚轮切换页面
        dom.tilesContainer.addEventListener('wheel', handleWheelScroll, { passive: false });
        
        // 空白区域右键菜单添加页面管理选项
        dom.blankContextMenu.addEventListener('click', (e) => {
            const item = e.target.closest('.context-menu-item');
            if (item) {
                const action = item.dataset.action;
                if (action === 'addPage') {
                    addNewPage();
                    hideBlankContextMenu();
                } else if (action === 'removePage') {
                    removeCurrentPage();
                    hideBlankContextMenu();
                } else {
                    handleBlankMenuAction(action);
                }
            }
        });

        // 搜索引擎选择器
        dom.engineSelector.addEventListener('click', (e) => {
            e.stopPropagation();
            toggleEngineDropdown();
        });

        dom.engineDropdown.addEventListener('click', (e) => {
            const option = e.target.closest('.engine-option');
            if (option) {
                setEngine(option.dataset.engine);
                hideEngineDropdown();
            }
        });

        document.addEventListener('click', (e) => {
            if (!e.target.closest('.search-engine-selector') && !e.target.closest('.engine-dropdown')) {
                hideEngineDropdown();
            }
            // 点击外部关闭建议
            if (!e.target.closest('.search-container')) {
                hideSuggestions();
            }
        });

        // 搜索按钮
        dom.searchButton.addEventListener('click', doSearch);
        dom.searchInput.addEventListener('keydown', handleSearchKeydown);
        dom.searchInput.addEventListener('input', handleSearchInput);
        dom.searchInput.addEventListener('focus', handleSearchFocus);
        dom.searchInput.addEventListener('blur', handleSearchBlur);

        // 键盘快捷键
        document.addEventListener('keydown', (e) => {
            // 1. 按 '/' 键聚焦搜索框
            if (e.key === '/' && document.activeElement !== dom.searchInput && !state.hidden) {
                e.preventDefault();
                dom.searchInput.focus();
            }
            
            // 2. 按 Esc 键：关闭菜单/弹窗，并让搜索框失去焦点
            if (e.key === 'Escape') {
                e.preventDefault();
                hideEngineDropdown(); // 隐藏搜索引擎下拉框
                hideSuggestions();    // 隐藏联想词弹窗
                if (document.activeElement === dom.searchInput) {
                    dom.searchInput.blur(); // 退出搜索框焦点
                }
            }

            // 3. 焦点不在输入框时（比如刚按完 Esc），按数字键 1~5 切换引擎
            if (document.activeElement !== dom.searchInput && !state.hidden) {
                const num = parseInt(e.key);
                const engineKeys = Object.keys(engines);
                
                if (num >= 1 && num <= engineKeys.length) {
                    e.preventDefault();
                    setEngine(engineKeys[num - 1]); // 数组索引从 0 开始，所以 num - 1
                    dom.searchInput.focus();        // 切换完自动对焦搜索框，无缝衔接打字
                }
            }

            // 4. 【进阶】不管焦点在哪，直接按 Alt + 1~5 强制切换引擎 (可选)
            if (e.altKey && e.key >= '1' && e.key <= '5') {
                e.preventDefault();
                const num = parseInt(e.key);
                const engineKeys = Object.keys(engines);
                
                if (num >= 1 && num <= engineKeys.length) {
                    setEngine(engineKeys[num - 1]);
                    dom.searchInput.focus(); 
                }
            }
        });

        // 添加磁贴按钮 - 已移除，改为右键空白区域
        // dom.addTileBtn.addEventListener('click', openUploadModal);

        // 右键菜单 (磁贴)
        dom.contextMenu.addEventListener('click', (e) => {
            const item = e.target.closest('.context-menu-item');
            if (item) {
                handleContextMenuAction(item.dataset.action);
            }
        });

        // 弹窗事件
        dom.modalClose.addEventListener('click', closeModal);
        dom.modalCancel.addEventListener('click', closeModal);
        dom.modalSave.addEventListener('click', saveTile);

        // 图标类型切换
        $$('.icon-type-tab').forEach(tab => {
            tab.addEventListener('click', () => {
                updateIconType(tab.dataset.type);
                if (tab.dataset.type === 'fa') {
                    updateFaPreview();
                }
            });
        });

        // Font Awesome 图标输入
        dom.faInput.addEventListener('input', updateFaPreview);

        // 图片上传
        dom.imageUploadArea.addEventListener('click', () => {
            dom.imageInput.click();
        });

        dom.imageInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file && file.type.startsWith('image/')) {
                state.imageFile = file;
                const reader = new FileReader();
                reader.onload = function(e) {
                    dom.imagePreview.src = e.target.result;
                    dom.imagePreview.classList.remove('hidden');
                };
                reader.readAsDataURL(file);
            }
        });

        // 阻止页面默认右键菜单
        document.addEventListener('contextmenu', (e) => {
            if (e.target.closest('.tile')) {
                // 磁贴右键菜单
                e.preventDefault();
            } else if (!e.target.closest('.search-container') && !e.target.closest('.engine-selector')) {
                // 空白区域右键菜单
                e.preventDefault();
                showBlankContextMenu(e);
            }
        });

        // 设置按钮点击（手机用户入口）
        dom.settingsBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const rect = dom.settingsBtn.getBoundingClientRect();
            const fakeEvent = {
                clientX: rect.right - 10,
                clientY: rect.bottom + 8,
                target: dom.settingsBtn,
                preventDefault: () => {},
                stopPropagation: () => {}
            };
            showBlankContextMenu(fakeEvent);
        });

        // 背景文件上传
        dom.bgInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (!file) return;
            if (file.type.startsWith('image/') || file.type.startsWith('video/')) {
                bgManager.upload(file);
            } else {
                alert('请选择图片或视频文件');
            }
            dom.bgInput.value = '';
        });

        // 遮罩透明度滑块初始化
        const savedOpacity = storage.get('overlay_opacity', 0);
        dom.bgOverlay.style.opacity = savedOpacity / 100;
        const overlaySlider = document.getElementById('overlayOpacitySlider');
        if (overlaySlider) {
            overlaySlider.value = savedOpacity;
            overlaySlider.addEventListener('input', function(e) {
                const val = parseInt(this.value) / 100;
                dom.bgOverlay.style.opacity = val;
                storage.set('overlay_opacity', this.value);
            });
            overlaySlider.addEventListener('click', function(e) {
                e.stopPropagation();
            });
            overlaySlider.addEventListener('mousedown', function(e) {
                e.stopPropagation();
            });
        }

        // 时间大小滑块初始化
        const savedTimeSize = storage.get('time_size', 85);
        document.documentElement.style.setProperty('--time-scale', savedTimeSize / 100);
        const timeSizeSlider = document.getElementById('timeSizeSlider');
        if (timeSizeSlider) {
            timeSizeSlider.value = savedTimeSize;
            timeSizeSlider.addEventListener('input', function(e) {
                document.documentElement.style.setProperty('--time-scale', this.value / 100);
                storage.set('time_size', this.value);
            });
            timeSizeSlider.addEventListener('click', function(e) {
                e.stopPropagation();
            });
            timeSizeSlider.addEventListener('mousedown', function(e) {
                e.stopPropagation();
            });
        }

        // 视频帧率滑块初始化
        const savedFps = storage.get('video_fps', 30);
        const videoFpsSlider = document.getElementById('videoFpsSlider');
        if (videoFpsSlider) {
            videoFpsSlider.value = savedFps;
            videoFpsSlider.addEventListener('input', function(e) {
                const fps = parseInt(this.value);
                storage.set('video_fps', fps);
                // playbackRate = fps / 30，0 为暂停
                if (dom.bgVideo) {
                    dom.bgVideo.playbackRate = fps > 0 ? fps / 30 : 0;
                    if (fps === 0) dom.bgVideo.pause();
                    else if (dom.bgVideo.paused && dom.bgVideo.src) dom.bgVideo.play();
                }
            });
            videoFpsSlider.addEventListener('click', function(e) {
                e.stopPropagation();
            });
            videoFpsSlider.addEventListener('mousedown', function(e) {
                e.stopPropagation();
            });
        }

        // 数据备份导入
        if (dom.importInput) {
            dom.importInput.addEventListener('change', (e) => {
                const file = e.target.files[0];
                if (!file) return;
                
                const reader = new FileReader();
                reader.onload = (event) => {
                    try {
                        const data = JSON.parse(event.target.result);
                        if (data && data.pages && Array.isArray(data.pages)) {
                            if (confirm('导入备份将覆盖当前所有的磁贴和页面配置，确定继续吗？')) {
                                storage.set('pages', data.pages);
                                storage.set('page_names', data.pageNames || ['第1页']);
                                tileManager.load();
                                renderTiles();
                                updatePageIndicator();
                                alert('备份导入成功！');
                            }
                        } else {
                            alert('无效的备份文件格式！');
                        }
                    } catch (err) {
                        alert('读取文件失败，请确保选择的是有效的 JSON 配置文件！');
                    }
                    dom.importInput.value = ''; // 清空 value，以便下次能重复导入同名文件
                };
                reader.readAsText(file);
            });
        }
    }

    /* ===== 搜索事件处理 ===== */
    function handleSearchKeydown(e) {
        if (e.key === 'Enter') {
            doSearch();
            return;
        }
        if (!state.suggestionsVisible) return;
        const items = $$('.suggestion-item');
        if (items.length === 0) return;
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            state.selectedSuggestionIndex = (state.selectedSuggestionIndex + 1) % items.length;
            updateActiveSuggestion();
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            state.selectedSuggestionIndex = (state.selectedSuggestionIndex - 1 + items.length) % items.length;
            updateActiveSuggestion();
        } else if (e.key === 'Escape') {
            e.preventDefault();
            hideSuggestions();
            dom.searchInput.blur();
        } else if (e.key === 'Tab') {
            e.preventDefault();
            if (state.selectedSuggestionIndex >= 0 && items[state.selectedSuggestionIndex]) {
                const sug = buildSuggestions(dom.searchInput.value)[state.selectedSuggestionIndex];
                if (sug) applySuggestion(sug);
            }
        }
    }

    function handleSearchInput() {
        renderSuggestions();
    }

    function handleSearchFocus() {
        renderSuggestions();
    }

    function handleSearchBlur() {
        setTimeout(() => {
            if (!document.activeElement.closest('.suggestion-item')) {
                hideSuggestions();
            }
        }, 200);
    }

    let cachedMediaBrightness = null;
    let lastMediaSrc = '';

    /* ===== 颜色自动适配 ===== */
    function getBackgroundBrightness() {
        let mediaBrightness = 0.05; // 默认深色
        const hasBgImage = dom.bgImage.style.display !== 'none' && dom.bgImage.src;
        const hasBgVideo = dom.bgVideo.style.display !== 'none' && dom.bgVideo.src;
        
        let activeMedia = null;
        if (hasBgImage) activeMedia = dom.bgImage;
        else if (hasBgVideo) activeMedia = dom.bgVideo;
        
        if (activeMedia) {
            let isReady = true;
            if (activeMedia.tagName === 'VIDEO' && activeMedia.readyState < 2) isReady = false;
            if (activeMedia.tagName === 'IMG' && (!activeMedia.complete || activeMedia.naturalWidth === 0)) isReady = false;

            // 使用 Canvas 对画面进行精准像素采样，计算真实的平均亮度
            if (isReady && activeMedia.src !== lastMediaSrc) {
                try {
                    const canvas = document.createElement('canvas');
                    canvas.width = 32;
                    canvas.height = 32;
                    const ctx = canvas.getContext('2d', { willReadFrequently: true });
                    ctx.drawImage(activeMedia, 0, 0, 32, 32);
                    const data = ctx.getImageData(0, 0, 32, 32).data;
                    let r = 0, g = 0, b = 0, count = 0;
                    for (let i = 0; i < data.length; i += 4) {
                        r += data[i];
                        g += data[i+1];
                        b += data[i+2];
                        count++;
                    }
                    // 根据人眼感知的光度学公式得出视觉亮度 (0~1)
                    cachedMediaBrightness = ((r / count) * 299 + (g / count) * 587 + (b / count) * 114) / 1000 / 255;
                    lastMediaSrc = activeMedia.src;
                } catch (e) {
                    // 发生跨域或绘制错误时忽略
                }
            }
            
            if (cachedMediaBrightness !== null) {
                mediaBrightness = cachedMediaBrightness;
            } else {
                mediaBrightness = 0.5; // 未加载好时给予中间值
            }
        } else {
            cachedMediaBrightness = null;
            lastMediaSrc = '';
            // 没有壁纸时，根据纯色背景提取亮度
            const rootBg = window.getComputedStyle(document.body).backgroundColor;
            const match = rootBg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
            if (match) {
                mediaBrightness = (parseInt(match[1]) * 299 + parseInt(match[2]) * 587 + parseInt(match[3]) * 114) / 1000 / 255;
            }
        }
        
        // 计算半透明遮罩层（Overlay）对最终亮度的变暗影响
        let overlayOpacity = 0;
        if (dom.bgOverlay) {
            const opacityStr = window.getComputedStyle(dom.bgOverlay).opacity;
            overlayOpacity = parseFloat(opacityStr);
            if (isNaN(overlayOpacity)) overlayOpacity = 0;
        }
        
        // 遮罩层自身是深色渐变，平均 Alpha 约为 0.8
        const effectiveOverlayAlpha = overlayOpacity * 0.8;
        const overlayBrightness = 0.06; // 约等于暗色 RGB(15,15,15)

        // 返回真实图像亮度和遮罩层暗度的叠加混合值！
        return mediaBrightness * (1 - effectiveOverlayAlpha) + overlayBrightness * effectiveOverlayAlpha;
    }

    function shouldUseLightText() {
        const brightness = getBackgroundBrightness();
        // 视觉亮度阈值调整为 0.55，高于此值判定为“亮背景”，则强行切换至深色文字
        return brightness < 0.55;
    }

    function applyLightTheme() {
        document.documentElement.style.setProperty('--text-primary', '#0f0f0f');
        document.documentElement.style.setProperty('--text-secondary', '#404040');
        document.documentElement.style.setProperty('--text-tertiary', '#707070');
        document.documentElement.style.setProperty('--border-color', 'rgba(0, 0, 0, 0.1)');
        document.documentElement.style.setProperty('--glass-bg', 'rgba(0, 0, 0, 0.06)');
        document.documentElement.style.setProperty('--glass-border', 'rgba(0, 0, 0, 0.08)');
        document.documentElement.style.setProperty('--bg-primary', '#f0f0f0');
        document.documentElement.style.setProperty('--bg-secondary', 'rgba(255, 255, 255, 0.85)');
        document.documentElement.style.setProperty('--bg-tertiary', 'rgba(245, 245, 245, 0.8)');
        dom.timeMain.style.backgroundImage = 'linear-gradient(135deg, #0f0f0f 0%, #404040 100%)';
    }

    function applyDarkTheme() {
        document.documentElement.style.setProperty('--text-primary', '#f0f0f0');
        document.documentElement.style.setProperty('--text-secondary', '#b0b0b0');
        document.documentElement.style.setProperty('--text-tertiary', '#707070');
        document.documentElement.style.setProperty('--border-color', 'rgba(255, 255, 255, 0.1)');
        document.documentElement.style.setProperty('--glass-bg', 'rgba(255, 255, 255, 0.06)');
        document.documentElement.style.setProperty('--glass-border', 'rgba(255, 255, 255, 0.08)');
        document.documentElement.style.setProperty('--bg-primary', '#0f0f0f');
        document.documentElement.style.setProperty('--bg-secondary', 'rgba(30, 30, 30, 0.85)');
        document.documentElement.style.setProperty('--bg-tertiary', 'rgba(45, 45, 45, 0.8)');
        dom.timeMain.style.backgroundImage = 'linear-gradient(135deg, #ffffff 0%, #d0d0d0 100%)';
    }

    function updateTextColors() {
        if (state.themeMode === 'light') {
            applyLightTheme();
            return;
        }
        if (state.themeMode === 'dark') {
            applyDarkTheme();
            return;
        }

        const useLightText = shouldUseLightText();

        if (useLightText) {
            // 深色背景，使用浅色文字
            document.documentElement.style.setProperty('--text-primary', '#f0f0f0');
            document.documentElement.style.setProperty('--text-secondary', '#b0b0b0');
            document.documentElement.style.setProperty('--text-tertiary', '#707070');
            document.documentElement.style.setProperty('--border-color', 'rgba(255, 255, 255, 0.1)');
            document.documentElement.style.setProperty('--glass-bg', 'rgba(255, 255, 255, 0.06)');
            document.documentElement.style.setProperty('--glass-border', 'rgba(255, 255, 255, 0.08)');
            document.documentElement.style.setProperty('--bg-primary', '#0f0f0f');
            document.documentElement.style.setProperty('--bg-secondary', 'rgba(30, 30, 30, 0.85)');
            document.documentElement.style.setProperty('--bg-tertiary', 'rgba(45, 45, 45, 0.8)');
        } else {
            // 浅色背景，使用深色文字
            document.documentElement.style.setProperty('--text-primary', '#0f0f0f');
            document.documentElement.style.setProperty('--text-secondary', '#404040');
            document.documentElement.style.setProperty('--text-tertiary', '#707070');
            document.documentElement.style.setProperty('--border-color', 'rgba(0, 0, 0, 0.1)');
            document.documentElement.style.setProperty('--glass-bg', 'rgba(0, 0, 0, 0.06)');
            document.documentElement.style.setProperty('--glass-border', 'rgba(0, 0, 0, 0.08)');
            document.documentElement.style.setProperty('--bg-primary', '#f0f0f0');
            document.documentElement.style.setProperty('--bg-secondary', 'rgba(255, 255, 255, 0.85)');
            document.documentElement.style.setProperty('--bg-tertiary', 'rgba(245, 245, 245, 0.8)');
        }
        
        // 更新时间显示颜色
        const timeGradient = useLightText 
            ? 'linear-gradient(135deg, #ffffff 0%, #d0d0d0 100%)'
            : 'linear-gradient(135deg, #0f0f0f 0%, #404040 100%)';
        dom.timeMain.style.backgroundImage = timeGradient;
    }

    function observeBackgroundChanges() {
        // 观察背景变化
        const observer = new MutationObserver(() => {
            setTimeout(updateTextColors, 100); // 延迟一点确保背景已加载
        });
        
        observer.observe(dom.bgImage, { attributes: true, attributeFilter: ['style', 'src'] });
        observer.observe(dom.bgVideo, { attributes: true, attributeFilter: ['style', 'src'] });
        observer.observe(dom.bgOverlay, { attributes: true, attributeFilter: ['style'] });
        
        // 确保背景图片/视频实际解析完毕后，主动触发一次颜色适配以获取精准像素
        dom.bgImage.addEventListener('load', updateTextColors);
        dom.bgVideo.addEventListener('loadeddata', updateTextColors);

        // 背景上传时也更新
        dom.bgInput.addEventListener('change', () => {
            setTimeout(updateTextColors, 500); // 给背景加载时间
        });
        
        // 初始更新
        updateTextColors();
    }
    async function boot() {
        initEngine();
        openFaviconDB();
        await tileManager.load();
        loadSearchHistory();
        bgManager.load();
        renderTiles();
        updatePageIndicator();

        // 恢复隐藏状态
        const savedHidden = storage.get('hidden_state', false);
        if (savedHidden) {
            state.hidden = true;
            dom.container.classList.add('hide-elements');
        }

        // 读取主题模式
        const savedTheme = localStorage.getItem('tabpage_theme');
        if (savedTheme === 'light' || savedTheme === 'dark' || savedTheme === 'auto') {
            state.themeMode = savedTheme;
        }

        // 初始化自动聚焦菜单文本，并触发常规聚焦（作为双保险防遗漏）
        const autoFocusOn = storage.get('auto_focus', false);
        if (dom.autoFocusText) {
            dom.autoFocusText.textContent = autoFocusOn ? '自动聚焦：开' : '自动聚焦：关';
        }
        if (autoFocusOn) {
            setTimeout(() => { if (dom.searchInput) dom.searchInput.focus(); }, 150);
        }

        // 初始化分类记忆菜单文本，并恢复上次分类
        const categoryMemoryOn = storage.get('category_memory', false);
        if (dom.categoryMemoryText) {
            dom.categoryMemoryText.textContent = categoryMemoryOn ? '分类记忆：开' : '分类记忆：关';
        }
        if (categoryMemoryOn) {
            const lastPage = storage.get('last_page', 0);
            if (lastPage >= 0 && lastPage < state.totalPages) {
                state.currentPage = lastPage;
                tileManager.updateCurrentTiles();
                updatePageIndicator();
            }
        }

        // 初始化分类按钮行
        const catRowOn = storage.get('cat_row', false);
        if (dom.catRowText) {
            dom.catRowText.textContent = catRowOn ? '分类按钮：开' : '分类按钮：关';
        }
        if (catRowOn) {
            renderCatRow();
            dom.catRow.classList.add('visible');
            dom.pageIndicator.style.display = 'none';
        }

        observeBackgroundChanges();
        bindEvents();
        updateTime();

        const loadTime = (performance.now() - perfStart).toFixed(2);
        console.log('%c[TabPage] %cLoaded in ' + loadTime + 'ms',
            'color:#4a9eff;font-weight:bold', 'color:#b0b0b0');

        // 聚焦过渡：页面就绪后提前触发淡出
        var overlay = document.getElementById('focusOverlay');
        if (overlay && document.body.classList.contains('focus-transition')) {
            overlay.classList.add('ready');
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot);
    } else {
        boot();
    }
})();
