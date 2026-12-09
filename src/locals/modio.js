/* =============================================================================
 * modio.js —— mod.io 词条（v1.0.12 新增，独立适配）
 *
 * 取证来源（2026-12 抓取，实机渲染后的 DOM 文本，见 docs/evidence/modio-2026-12.md）：
 *   官网首页      https://mod.io/                                   （Product/Studios/Company 营销站）
 *   游戏门户列表  https://mod.io/g                                  （分页 + Platforms/Date live 筛选）
 *   游戏页        https://mod.io/g/drg                               （Featured/Mods/Collections 标签 + 模组卡片）
 *   模组详情页    https://mod.io/g/drg/m/cosmetic-restriction-remover （Description/Discussion/Dependencies + 侧栏元数据）
 *
 * 站点是 Vue SPA，类名是 Tailwind 工具类（tw-flex / tw-text-xs …）+ 少量 mod-* 设计系统类。
 * 词条以「页型 + 精确整串」为主（只认完整文本，不做子串替换），另加两条 scoped 规则：
 * 模组卡片整张默认保护（`a[href*="/m/"]` 进 ignore），只有卡片里的真实控件（`button`）与
 * 统计标签（`span.sr-only`）用 allow 放行 —— 卡片标题是用户文本，可能正好等于界面词条。
 * 词条全部来自真实渲染文本；模组名/作者/描述/评论/文件名不进词表。
 * h1 整体忽略（游戏名、模组名都在 h1 上），因此恰好叫 Share / Collections 的模组名不会被翻。
 * ========================================================================== */

SITES.push({
    id: 'modio',
    name: 'mod.io',
    match: /(^|\.)mod\.io$/,
    /* 元数据可达性：一方网页主机两个 —— 主站（门户/游戏页/模组页/合集页/官网）与文档站。
     * 接口与 CDN 都不在这些主机上（api.mod.io / *.mod.io 的静态域不写 @match）。 */
    hosts: ['mod.io', 'docs.mod.io'],

    /* 忽略区域：
     *   · 代码块与输入框（用户内容）
     *   · h1/h2/h3：游戏名、模组名、详情页标题
     *   · 描述 / 评论 / 更新日志正文：站点统一用 .mod-content / .mod-view-text 渲染
     *   · 作者 / 用户链接：`a[href*="/u/"]`（形如 /g/<game>/u/<name>）
     *   · 模组卡片锚点 `a[href*="/m/"]`：**整张卡片默认保护**（v1.0.12 复验修正）
     * 实机结构（2026-12 抓取 https://mod.io/g/snowrunner，原文见 docs/evidence/modio-2026-12.md §8）：
     *   <a href="/g/snowrunner/m/<slug>" class="…">                                   ← 整张卡片
     *     <span class="tw-text-md tw-font-bold tw-line-clamp-2 tw-break-words">标题</span>   ← 用户文本
     *     <a href="/g/snowrunner/u/gaskellgames">Gaskellgames</a>                      ← 作者
     *     <span class="sr-only">Total downloads 9.5M</span><span>9.5M</span>           ← a11y 标签 + 可见值
     *     <button …><span class="tw-transform">Subscribe</span></button>                ← 真实控件
     *     <button …><span class="sr-only">Add to collection</span></button>
     *   </a>
     * 卡片标题是用户文本，完全可能正好叫 Subscribe / Collections / 甚至 "Total downloads 9.5M"，
     * 因此卡片锚点整体按「保护」处理：只有站点真实控件（button）与统计标签（span.sr-only）
     * 由下面两条 scoped 规则的 allow 放行，作者、图片 alt 与卡片里其它文字一个字节都不动。 */
    ignore: [
        'pre', 'code', 'kbd', 'textarea', '[contenteditable="true"]',
        'h1', 'h2', 'h3',
        '[class*="mod-content"]', '[class*="mod-view-text"]',
        'a[href*="/u/"]', 'a[href*="/m/"]',
        'script', 'style', 'noscript',
    ].join(','),

    /* 非 HTML 页型：@match 覆盖整个 mod.io / docs.mod.io 之后，接口/静态资源/下载流一律不启动引擎 */
    skipPages: ['asset'],

    /* 合集页与游戏页共用同一套标签与卡片外壳，词条直接复用 game 组 */
    alias: { collection: 'game' },

    detect(path, host) {
        /* 文档站（docs.mod.io，Docusaurus）：只装 docs 词条；静态资源与搜索索引不启动 */
        if (host && host.indexOf('docs.mod.io') === 0) {
            if (/^\/(?:assets|img|fonts|search-index|sitemap)/i.test(path)) return 'asset';
            if (/\.(?:json|js|mjs|css|map|png|jpe?g|webp|avif|gif|svg|ico|woff2?|xml|txt)$/i.test(path)) return 'asset';
            return 'docs';
        }
        if (path === '/' || path === '') return 'home';
        /* 接口、静态资源、下载流、图片/字体目录：不是 HTML 文档 */
        if (/^\/(?:api|static|images|fonts|videos|srv|assets|download)(?:\/|$)/i.test(path)) return 'asset';
        if (/\.(?:json|js|mjs|css|map|png|jpe?g|webp|avif|gif|svg|ico|woff2?|zip|7z|rar|dll)$/i.test(path)) return 'asset';
        if (/^\/g\/?$/.test(path)) return 'games';
        if (/^\/g\/[^/]+\/m\//.test(path)) return 'mod';
        if (/^\/g\/[^/]+\/collections(?:\/|$)/.test(path)) return 'collection';
        if (/^\/g\/[^/]+\/?$/.test(path)) return 'game';
        return 'global';
    },

    dict: {
        /* ---------------- 全站：官网顶栏 / 页脚 / 门户通用 ---------------- */
        /* 实测：首页 nav 为 Open game portal / Features / Status / Support / Documentation /
         * Repositories / Brand；页脚为 Terms of Use / Privacy Policy / Cookies / DMCA /
         * About / Blog / Careers / Contact。Previous / Next 是门户列表与卡片轮播的翻页按钮。 */
        global: {
            'Open game portal': '打开游戏门户',
            'Features': '功能',
            'Status': '运行状态',
            'Support': '支持',
            'Documentation': '文档',
            'Repositories': '代码仓库',
            'Brand': '品牌',
            'Terms of Use': '使用条款',
            'Privacy Policy': '隐私政策',
            'Cookies': 'Cookie 设置',
            'DMCA': 'DMCA',
            'About': '关于',
            'Blog': '博客',
            'Careers': '招聘',
            'Contact': '联系我们',
            /* 站点顶栏（实测 /g/snowrunner、/g/drg）：Recent / Add / Log in；
             * Cookie 同意条：Manage your settings / Essential Only / Allow All。 */
            'Recent': '最近',
            'Add': '添加',
            'Log in': '登录',
            'Log In': '登录',
            'Manage your settings': '管理你的设置',
            'Essential Only': '仅必要项',
            'Allow All': '全部允许',
            'Previous': '上一页',
            'Next': '下一页',
        },

        /* ---------------- 官网首页 https://mod.io/ ---------------- */
        /* 实测 main 文本：Product / Studios / Company / "Enable, Create, Play." / Get started /
         * Chat to our team / The trusted platform for top publishers and studios /
         * "Official mod & UGC support in 4 simple steps" / 步骤标题 Ideate-Enable-Create-Play。 */
        home: {
            'Product': '产品',
            'Studios': '工作室',
            'Company': '公司',
            'Enable, Create, Play.': '启用、创作、畅玩。',
            'Get started': '开始使用',
            'Chat to our team': '联系我们团队',
            'The trusted platform for top publishers and studios': '顶级发行商与工作室信赖的平台',
            'Official mod & UGC support in 4 simple steps': '四步实现官方模组与 UGC 支持',
            'Ideate': '构思',
            'Enable': '接入',
            'Create': '创作',
            'Play': '畅玩',
        },

        /* ---------------- 游戏门户列表 https://mod.io/g ---------------- */
        /* 实测：标题 h5 "Games"；卡片统计 "Total mods" / "Total dowloads"（站点原文少一个 n）/
         * "Today's downloads"；顶部结果数 "356 Games shown"；筛选区 "Platforms:" / "Date live:" /
         * 取值 All / Last day；分页 "Page 1…"。 */
        games: {
            'Games': '游戏',
            'Total mods': '模组总数',
            'Total dowloads': '总下载量',
            "Today's downloads": '今日下载量',
            'Platforms:': '平台：',
            'Date live:': '上线时间：',
            'All': '全部',
            'Last day': '最近一天',
        },

        /* ---------------- 游戏页 https://mod.io/g/<game> ---------------- */
        /* 实测：标签 Featured / Mods / Collections / Guides / About & support；
         * 排序 Trending；卡片统计 Total downloads / Filesize / Today's downloads；
         * 订阅按钮 Subscribe / Subscribed；合集按钮 Add to collection。 */
        game: {
            'Featured': '精选',
            'Mods': '模组',
            'Collections': '合集',
            'Guides': '指南',
            'About & support': '关于与支持',
            'Trending': '热门趋势',
            'Total downloads': '总下载量',
            'Filesize': '文件大小',
            "Today's downloads": '今日下载量',
            'Subscribe': '订阅',
            'Subscribed': '已订阅',
            'Add to collection': '加入合集',
        },

        /* ---------------- 模组详情页 https://mod.io/g/<game>/m/<slug> ---------------- */
        /* 实测：面包屑末段 Mods；标签 Description / Discussion / Dependencies；
         * 动作 Add to collection / Share / Report；订阅 Subscribe / Subscribed；
         * 评价标签 Overwhelmingly Positive；侧栏 Total downloads / Today's downloads /
         * Subscribers / Last updated / Date live / ID / Copy mod ID / TAGS。 */
        mod: {
            'Description': '描述',
            'Discussion': '讨论',
            'Dependencies': '依赖项',
            'Share': '分享',
            'Report': '举报',
            'Subscribers': '订阅者',
            'Last updated': '最后更新',
            'Date live': '上线日期',
            'Copy mod ID': '复制模组 ID',
            'TAGS': '标签',
            'Overwhelmingly Positive': '好评如潮',
            /* 详情页同样是这几个固定控件（game 词库不在本页型装载，故此处重复登记同译） */
            'Subscribe': '订阅',
            'Subscribed': '已订阅',
            'Add to collection': '加入合集',
            'Filesize': '文件大小',
            'Total downloads': '总下载量',
            "Today's downloads": '今日下载量',
        },
    },

    /* 官网首页大标题在 <h1> 里，而 h1 属于 UGC 保护（游戏名/模组名）：这条规则用 allow
     * 只在首页把 h1 放行，词表里只有站点自己的固定标语。 */
    scoped: [
        {
            pages: ['home'],
            selector: 'h1',
            allow: 'h1',
            dict: {
                'Enable, Create, Play.': '启用、创作、畅玩。',
            },
        },
        /* ---------------- 模组卡片：默认整张保护，只放行真实控件与统计标签 ----------------
         * 上面 ignore 已把 `a[href*="/m/"]` 整棵保护（卡片标题是用户文本）。这两条规则用 allow
         * 只穿透「卡片里的真实站点控件」：
         *   · 动作按钮：实机 <button …><span class="tw-transform">Subscribe</span></button>
         *     与 <button …><span class="sr-only">Add to collection</span></button>
         *   · 统计标签：实机 <span class="sr-only">Total downloads 9.5M</span>（可见值在旁边的
         *     <span>9.5M</span>，纯数值不会被任何词条/正则命中，原样保留）
         * pages: 'all'：卡片同时出现在游戏页、合集页、门户结果与模组页侧栏，锚点本身已经限定了范围，
         * 出了卡片锚点这两条选择器什么也不命中。标题既不在 button 里也不是 span.sr-only，
         * 所以标题恰好叫 Subscribe / Collections / "Total downloads 9.5M" 时保持原文。 */
        {
            pages: 'all',
            selector: 'a[href*="/m/"] button',
            allow: 'a[href*="/m/"] button',
            dict: {
                'Subscribe': '订阅',
                'Subscribed': '已订阅',
                'Add to collection': '加入合集',
            },
        },
        {
            pages: 'all',
            selector: 'a[href*="/m/"] span.sr-only',
            allow: 'a[href*="/m/"] span.sr-only',
            patterns: [
                [/^Total downloads (.+)$/, '总下载量 $1'],
                [/^Filesize (.+)$/, '文件大小 $1'],
                [/^Today's downloads (.+)$/, '今日下载量 $1'],
                [/^Subscribers (.+)$/, '订阅者 $1'],
                [/^Last updated (.+)$/, '最后更新 $1'],
                [/^Date live (.+)$/, '上线日期 $1'],
            ],
        },
        /* ---------------- docs.mod.io（Docusaurus 文档站） ----------------
         * 实机结构（2026-12 抓取 https://docs.mod.io/）：
         *   <a class="skipToContent_fXgn">Skip to main content</a>
         *   <nav class="menu thin-scrollbar menu_SIkG">           ← 左侧文档导航
         *     <a class="menu__link menu__link--sublist">Authentication</a> …
         *   <div class="tocCollapsible_ETCw theme-doc-toc-mobile"><button class="clean-btn tocCollapsibleButton_TO0P">On this page</button></div>
         *   <a class="theme-edit-this-page"><svg class="iconEdit_Z9Sw"/>Edit this page</a>
         *   <button class="clean-btn theme-back-to-top-button backToTopButton_sjWU" aria-label="Scroll back to top">
         *   <button class="DocSearch DocSearch-Button" aria-label="Search (Control+k)"><span class="DocSearch-Button-Placeholder">Search</span>
         * 正文（.theme-doc-markdown.markdown / .col.markdown / article）属于文档内容，不在任何规则里，
         * 因此不会被翻译；侧栏与工具条只按上面这些真实容器定域。 */
        {
            pages: ['docs'],
            selector: '[class*="skipToContent"]',
            dict: { 'Skip to main content': '跳到主要内容' },
        },
        {
            pages: ['docs'],
            selector: 'nav.menu',
            dict: {
                /* 分组标题在 DOM 里是 Title Case，CSS 只做 uppercase，因此两种写法都登记 */
                'Overview': '概览',
                'OVERVIEW': '概览',
                'Game Integration': '游戏集成',
                'GAME INTEGRATION': '游戏集成',
                'Platforms': '平台',
                'PLATFORMS': '平台',
                'Features': '功能',
                'FEATURES': '功能',
                'Support': '支持',
                'SUPPORT': '支持',
                'Welcome': '欢迎',
                'Getting Started': '快速开始',
                'Launch Checklist': '上线清单',
                'Terms & User Consent': '条款与用户同意',
                'Cloud Cooking': '云端打包',
                'Content Discovery': '内容发现',
                'Embed Hub': '嵌入式中心',
                'In-Game UI': '游戏内界面',
                'Moderation': '审核',
                'Monetization': '变现',
                'Multiplayer': '多人游戏',
                'Authentication': '身份验证',
                'Contact Us': '联系我们',
                /* 侧栏里与其它页型同名、但 docs 页型不装 game/mod 词库的条目（同键同译，见 smoke 冲突校验） */
                'Collections': '合集',
                'Dependencies': '依赖项',
                'Metrics': '指标',
                'Third Party Trademark Notices': '第三方商标声明',
            },
        },
        {
            pages: ['docs'],
            selector: '[class*="tableOfContents"], [class*="tocCollapsible"], [class*="tocMobile"]',
            dict: { 'On this page': '本页内容' },
        },
        {
            /* 回到顶部按钮：<button class="clean-btn theme-back-to-top-button backToTopButton_sjWU"
             * aria-label="Scroll back to top">（不在 ToC 容器里，单独一条） */
            pages: ['docs'],
            selector: '[class*="backToTopButton"]',
            dict: { 'Scroll back to top': '回到顶部' },
        },
        {
            pages: ['docs'],
            selector: '[class*="theme-edit-this-page"]',
            dict: { 'Edit this page': '编辑本页' },
        },
        {
            pages: ['docs'],
            selector: '[class*="DocSearch-Button"]',
            dict: {
                'Search (Control+k)': '搜索（Ctrl+K）',
                'Search (Control+K)': '搜索（Ctrl+K）',
                'Search': '搜索',
            },
        },
        {
            /* 文档页脚的分页导航：<nav class="pagination-nav"><a>…<div class="pagination-nav__label">Previous</div> */
            pages: ['docs'],
            selector: 'nav[class*="pagination-nav"]',
            dict: { 'Previous': '上一页', 'Next': '下一页' },
        },
    ],

    /* ---------------- 正则组（完整锚定） ----------------
     * 只收纯模板：数字原样保留，前后缀是固定词。
     *   356 Games shown  -> 356 款游戏
     *   Page 3           -> 第 3 页
     *   N days ago / N hours ago：与其余两站同样的相对时间口径。 */
    patterns: [
        [/^([\d,.]+[KMB]?) Games shown$/, '$1 款游戏'],
        [/^Page (\d+)$/, '第 $1 页'],
        /* 卡片统计在实机里是**一个文本节点**（标签 + 值连在一起，旁边还有一个 sr-only 的重复数值节点）：
         *   <span>Total downloads 9.5M</span><span>9.5M</span>
         * 值原样保留，只换标签；纯值节点不会被任何词条或正则命中，保持原样。 */
        [/^Total downloads (.+)$/, '总下载量 $1'],
        [/^Filesize (.+)$/, '文件大小 $1'],
        [/^Today's downloads (.+)$/, '今日下载量 $1'],
        [/^Subscribers (.+)$/, '订阅者 $1'],
        [/^Last updated (.+)$/, '最后更新 $1'],
        [/^Date live (.+)$/, '上线日期 $1'],
        [/^just now$/i, '刚刚'],
        [/^(\d+)\s*minute(s)? ago$/i, '$1 分钟前'],
        [/^(\d+)\s*hour(s)? ago$/i, '$1 小时前'],
        [/^(\d+)\s*day(s)? ago$/i, '$1 天前'],
        [/^(\d+)\s*month(s)? ago$/i, '$1 个月前'],
        [/^(\d+)\s*year(s)? ago$/i, '$1 年前'],
    ],
});
