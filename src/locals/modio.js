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

/* 聊天抽屉的真实根（登录态实点取证）：role=menu 的浮层，稳定类是
 *   tw-fixed / tw-bg-dark-3 / mod-util-scrollbar（还带 tw-z-22）。
 * 只取 role 与这三个稳定类，**不取 z-index 与主题色类**，换主题/层级时不至于失配。 */
const MODIO_CHAT_DRAWER = 'div[role="menu"].tw-fixed.tw-bg-dark-3.mod-util-scrollbar';

/* ---- 排序枚举（站方受控词表，v1.0.18）----
 * 实机 2026-12-11（bsk，/g 与 /g/cyberpunk-2077/m）：
 *   · 排序控件**不是原生 select**：`<button aria-label="Sort by Trending">Trending</button>` 打开一个
 *     `div[role="dialog"][aria-modal="true"][aria-labelledby]` 菜单，标题 `<h2>Sort by</h2>`、
 *     一个 `Close` 按钮、选项行 `<li><button class="tw-flex tw-items-center tw-justify-between
 *     tw-w-full tw-px-6 tw-py-3">Trending</button></li>`（Trending / Recently added / Last updated /
 *     Most popular / Most subscribers / Highest rated / Total mods / Alphabetical，全英文）。
 *     点 "Most popular" 后 URL 变 `?_sort=-downloads_total`，触发器文案同步变 Most popular。
 *   · 上线时间/我的库/平台是原生 `<select>`（label 已由本脚本的 select option 规则中文化，
 *     `value` 仍是 Today / Last week …，选中后 URL 变 `?timespan=Today`）。
 * 两套控件共用这一份译法，同一选项在任何控件里写法一致。 */
const MODIO_SORT_ZH = Object.freeze({
    'Trending': '热门趋势',
    'Recently added': '最近添加',
    'Last updated': '最后更新',
    'Most popular': '最受欢迎',
    'Most subscribers': '订阅最多',
    'Highest rated': '评分最高',
    'Total mods': '模组总数',
    'Alphabetical': '按名称排序',
});

/* ---- 相对时间缩写与复合形态（v1.0.16）----
 * 实页取证见 docs/evidence/modio-v116-probe.md §5（headless Playwright 真实 DOM）：
 *   容器 div.tw-relative.tw-w-fit.tw-inline-block，实取值 27m ago / 1h ago / 2h ago /
 *   6mo ago / 1d ago / 1w ago / 1y ago；依赖卡片里是拆分形态
 *   「Updated + <div>2y 6mo</div> + ago」（ago 是下一个文本节点）。
 * 站点用缩写单位（s/m/h/d/w/mo/y），v1.0.15 之前的 patterns 只认全拼（minute(s) ago 等），
 * 因此这些值全部漏译。这里只把「数字 + 单位」序列整串消化掉，任何未预期的残渣都原样返回。 */
const MI_REL_UNITS = Object.freeze({ s: '秒', m: '分钟', h: '小时', d: '天', w: '周', mo: '个月', y: '年' });

function miRelTime(all, body, ago) {
    const re = /(\d+)\s*(mo|[smhdwy])/gi;
    const parts = [];
    let consumed = 0;
    let hit;
    while ((hit = re.exec(body))) {
        const unit = MI_REL_UNITS[hit[2].toLowerCase()];
        if (!unit) return all;
        parts.push(hit[1] + ' ' + unit);
        consumed += hit[0].replace(/\s+/g, '').length;
    }
    /* 必须整串被消化：还剩没认出来的字符就不翻（宁可漏译也不改写未知文本） */
    if (!parts.length || consumed !== body.replace(/\s+/g, '').length) return all;
    return parts.join(' ') + (ago ? '前' : '');
}

const MI_REL_PATTERNS = [
    [/^((?:\d+\s*(?:mo|[smhdwy])\s*)+)\s*(ago)?$/i, miRelTime],
];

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
    alias: { collection: 'game', mods: 'game' },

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
        /* 游戏内模组列表 https://mod.io/g/<game>/m（无 slug 段）：v1.0.13 及以前落到 global 页型，
         * 结果原生筛选（上线时间 / 平台 / 排序）与区块标题一条词库都没装载，整页仍是英文。
         * 这是独立页型（mods），词库 alias 到 game，筛选枚举与区块标题在下面的 scoped 规则里
         * 显式带上本页型；带 slug 的详情页仍由下一条规则判成 mod（不在本次改动范围）。
         * v1.0.15：Add 菜单实链实测 Guides 落 /g/<game>/r、Collections 落 /g/<game>/c，
         * 两者与 /g/<game>/m 是同一套列表外壳（同样的结果计数、筛选面板与卡片），
         * 因此**列表层**一并判成 mods；详情层（/g/<game>/r/<slug>、/g/<game>/c/<slug>）
         * 本轮显式不扩，仍落到 global，避免把未取证的详情结构当成已适配。 */
        if (/^\/g\/[^/]+\/(?:m|r|c)\/?$/.test(path)) return 'mods';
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
            /* 游戏页工具栏的「Link account」（真实 DOM 2026-12-11，/g/cyberpunk-2077/m）：
             *   <button class="… mod-btn-secondary …"><div…><span>Link account</span></div></button>
             * 站点自己的中文界面没有本地化这条按钮；它落在筛选工具栏，不在卡片/UGC 区。 */
            'Link account': '关联账户',
            'Manage your settings': '管理你的设置',
            'Essential Only': '仅必要项',
            'Allow All': '全部允许',
            'Previous': '上一页',
            'Next': '下一页',
            /* 聊天抽屉（Chat / You do not have any messages）**不进 global**：
             * 抽屉结构已取证，规则按 role=menu 的浮层根定域（见下面 MODIO_CHAT_DRAWER 两条
             * scoped 规则），不会按部分类名或 body 翻别处同名的标签与 UGC。 */

            /* ---------------- 门户与站点的真实控件（v1.0.13 实机复验） ----------------
             * 实机取样（2026-12，未登录 Chromium）：
             *   · 官网顶栏「Studios」列下是 <button>Integrate a game</button>（落地页入口）
             *   · 门户 /g 的搜索框是 <input class="… mod-placeholder-input" placeholder="Search games (Ctrl+K)">
             *     游戏页同一个控件是 placeholder="Search  (Ctrl+K)"（站点原文两个空格，归一化后同键）
             *   · 顶栏通知按钮的文字是 You have unread notifications（未读时有角标，读屏文本不变）
             *   · 页脚栏目：Resources / Case studies / Legal（Case studies 下列的是游戏名，UGC 不动）
             *   · 门户与游戏页的筛选条是三组原生 <select>（见下面的取值），站方维护的固定枚举
             *   · 游戏页标签页在窄屏下渲染成 <button><span class="sr-only">About and support</span></button>
             * 以上都是站方固定文案，与模组名/作者/描述/标签无关。 */
            'Integrate a game': '接入游戏',
            'About and support': '关于与支持',
            'Search games (Ctrl+K)': '搜索游戏（Ctrl+K）',
            'Search (Ctrl+K)': '搜索（Ctrl+K）',
            'You have unread notifications': '你有未读通知',
            'Resources': '资源',
            'Case studies': '案例研究',
            'Legal': '法律',
            'ISO 27001 certified': 'ISO 27001 认证',

            /* ---------------- 门户筛选枚举（v1.0.13） ----------------
             * 上线时间 / 排序 / 两组 All 的取值是站方受控枚举，但**只属于筛选控件**：它们现在挂在
             * `select option` 的 scoped 规则里（见文件末尾「门户 / 游戏页 / 合集页的筛选枚举」），
             * 不再进 global。否则社区自由标签、文档与法律正文、普通用户内容里恰好写成
             * Last week / Trending / All 的短词会被连带翻译。 */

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

            /* ---------------- 首页固定段落 / 特性列表 / 分步文案（v1.0.13 实机复验） ----------------
             * 全部取自 2026-12 未登录 Chromium 的 mod.io 首页 DOM（`bsk get-html` 后的真实节点），
             * 只收站方自己写的营销文案；游戏名（Baldur's Gate 3 / SnowRunner / Crypt of the NecroDancer）、
             * 品牌（mod.io / Unreal / Unity / SDK / SSO / UGC / PC / VR / ISO 27001）、数字与百分比
             * （3.5B+ / 90%↑ / 1500% / 2%）一个字节都不动。
             * 站点把部分大标题按 <br> 拆成两个文本节点（`Cross-platform UGC on` + <br> +
             * ` all systems & stores`），因此个别标题按**片段**登记，拼起来才是完整中文句子；
             * 拆法与实机 DOM 一致，见 test/modio.test.mjs 的首页夹具。 */
            'mod.io provides a trusted solution for the delivery of user generated content & mods in-game on PC, Console, Mobile & VR':
                'mod.io 为 PC、主机、移动端与 VR 平台上的用户生成内容与游戏内模组提供可靠的分发方案',
            'White label integration in-game & out': '游戏内外白标集成',
            'End-to-end content management': '端到端内容管理',
            'Live metrics & insights dashboards': '实时指标与洞察仪表盘',
            'Premium UGC Monetization solutions': '高级 UGC 变现方案',
            'Share your UGC goals with us. Plan UGC into your roadmap. Forecast UGC impact on revenue':
                '与我们分享你的 UGC 目标，把 UGC 写进路线图，并预测 UGC 对收入的影响',
            'Address UGC loading in engine. Integrate mod.io SDK & plugins. Confirm mod.io service tier':
                '在引擎内接入 UGC 加载，集成 mod.io SDK 与插件，确认 mod.io 服务档位',
            'Confirm & endorse creation tools. Onboard & activate creators. Launch your custom UGC portal':
                '确认并认可创作工具，引入并激活创作者，上线你的定制 UGC 门户',
            'Release UGC on all systems. Monitor engagement & activity. Retain (90%↑) & sell more (23%↑)':
                '在所有平台发布 UGC，监测互动与活跃度，留住玩家（90%↑）并提升销量（23%↑）',
            /* 分节标签在实机里是独立的大写节点（<p class="tw-w-fit tw-text-md">ENABLE</p>） */
            'ENABLE': '接入',
            'CREATE': '创作',
            'PLAY': '畅玩',
            /* <br> 拆分的三段标题：Cross-platform UGC on ⏎ all systems & stores */
            'Cross-platform UGC on': '跨平台 UGC',
            'all systems & stores': '覆盖所有平台与商店',
            "The revolution isn't coming, it's already here. Be a UGC pioneer with mod.io.":
                '变革已经到来，不必再等。与 mod.io 一起做 UGC 的先行者。',
            'No matter the size of studio or publisher, we offer the best-in-class solution for implementing UGC & mods. From a no-lift web solution to a bespoke white-label experience, we have all angles covered.':
                '无论工作室或发行商规模大小，我们都提供一流的 UGC 与模组落地方案。从无需改造的网页方案到量身定制的白标体验，各种场景都已覆盖。',
            /* 工具包标题是 <p>The total UGC & mod toolkit for <i>all</i> games</p>：三段分别登记 */
            'The total UGC & mod toolkit for': 'UGC 与模组工具包，覆盖',
            'all': '所有',
            'games': '游戏',
            'End to end content management, integrated in-game and out, powered by easy to use dashboards, SDKs, and plugins. Backed by bleeding edge features and moderation tools.':
                '游戏内外一体化的端到端内容管理，由易用的仪表盘、SDK 与插件驱动，背后是前沿功能与审核工具。',
            'The solution for all engines': '适用于所有引擎的方案',
            "Whether you're using Unreal, Unity, or a custom engine, our plugins and SDKs have you covered. We make integration quick and easy.":
                '无论你使用 Unreal、Unity 还是自研引擎，我们的插件与 SDK 都能覆盖，让集成又快又简单。',
            'White Label': '白标',
            'Features including custom SSO and an Embedded UGC Hub on your site give you control over all touch points and branding.':
                '自定义 SSO 与嵌入你站点的 UGC 中心等功能，让你掌控所有触点与品牌呈现。',
            'Modular In-Game UI': '模块化游戏内界面',
            "Use our pre-built customizable modular in-game UIs for Unity and Unreal to easily showcase your community's creativity.":
                '使用我们为 Unity 与 Unreal 预置的可定制模块化游戏内界面，轻松展示社区的创造力。',
            'Targeted releases & moderation': '定向发布与审核',
            'Per-platform Moderation allows for easy version control and targeted releases across PC, console, and mobile.':
                '按平台分别审核，便于版本控制，并可在 PC、主机与移动端定向发布。',
            'UGC Monetization Solutions': 'UGC 变现方案',
            'A turnkey UGC monetization functionality': '开箱即用的 UGC 变现能力',
            /* 变现段里有内联链接（contact us）：文本节点在链接前断开，按前缀整节点登记，
             * 链接文字单独一条（同一段里的固定 UI），句末标点由站点自己的节点保留。 */
            'Cross-platform & secured premium UGC Marketplace, adaptable for any game; with a partner program, creator self onboard, customizable revenue share, and creator payouts. For more information,':
                '跨平台、安全的高级 UGC 市场，适配任何游戏；含合作伙伴计划、创作者自助入驻、可定制分成与创作者结算。如需了解更多，',
            'contact us': '联系我们',
            /* <br> 拆分的信任段：The trusted platform for ⏎ top publishers and studios */
            'The trusted platform for': '顶级发行商与',
            'top publishers and studios': '工作室共同信赖的平台',
            /* 统计条：数字在 <p class="tw-font-bold tw-text-5xl">，标签是 tw-uppercase 的大写文本 */
            'Downloads': '下载量',
            'Monthly active users': '月活跃用户',
            'UGC creators': 'UGC 创作者',
            'Live games': '在线游戏',
            /* <br> 拆分的 CREATE 段标题：Build and engage with your ⏎ community in a safe space */
            'Build and engage with your': '与你的社区在安全空间中',
            'community in a safe space': '共同构建与互动',
            /* 该段说明里有粗体 your 与后续节点：三段分别登记，数字与标点保持原样 */
            'Drive sales and push retention with a content pipeline that never runs dry; focused on quality, safety, and':
                '以永不枯竭的内容管线拉动销量与留存；聚焦质量、安全与',
            'your': '你的',
            'brand.': '品牌。',
            'Powerful Moderation Tools': '强大的审核工具',
            'All content passes through four levels of checks, giving you peace-of-mind that your community and brand are in safe hands.':
                '所有内容都要经过四层检查，让你的社区与品牌安全无忧。',
            'Accessible Dashboards': '易用的仪表盘',
            'From community managers to devs and data analysts, our powerful and intuitive dashboards allow your team to easily get what they need. Safely share access using multiple permission tiers.':
                '从社区经理到开发与数据分析人员，强大而直观的仪表盘让团队随手拿到所需数据，还可通过多级权限安全地共享访问。',
            'In-game discovery': '游戏内内容发现',
            'Make UGC available in-game, out of the box. Fully branded menus, console compliant, and memory efficient.':
                '开箱即可在游戏内提供 UGC：品牌化菜单、符合主机规范，且内存占用低。',
            'Community Engagement': '社区运营',
            'Run themed events and contests to engage top creators, providing a steady flow of content post-launch. Spotlight events and content to guide lulls in your marketing calendar.':
                '举办主题活动与赛事来激活头部创作者，让上线后的内容稳定产出；用专题活动与内容填补营销节奏的空档。',
            'Rules Engine Moderation': '规则引擎审核',
            'Scalable, smart moderation that you control. Define automated rules and actions, and hook into AI or other external tools.':
                '由你掌控的可扩展智能审核：自定义自动化规则与处置动作，并可对接 AI 或其它外部工具。',
            'Advanced Metrics': '进阶指标',
            'Measure the impact, health, acquisition and retention of your content. Highlight trends, identify top creators, and export actionable insights.':
                '衡量内容的影响、健康度、获取与留存；发现趋势、识别头部创作者，并导出可执行的洞察。',
            'Insider Invite': '内测邀请',
            'Give selected creators from your community Early Access to test and create before taking integration live, ensuring a wealth of content on day one.':
                '让社区中的精选创作者提前拿到访问权限进行测试与创作，上线首日就有丰富内容。',
            /* <br> 拆分的 PLAY 段标题 */
            'Unlimited content: in-game & out': '内容无限：游戏内与站外',
            'Easily accessible UGC & mods for all your players - in-game and on your website. Drive sales and keep your community invested.':
                '让所有玩家都能轻松获取 UGC 与模组 —— 游戏内与你的网站上都是如此；拉动销量，让社区持续投入。',
            'Keep them coming back': '让玩家持续回归',
            'Provide content to drive longtail retention. Games live with mod.io for over two years have maintained daily concurrent user counts within 50% of their peak on average.':
                '用内容驱动长尾留存：接入 mod.io 两年以上的游戏，日均同时在线人数与峰值的差距平均不超过 50%。',
            'Feed your hungry community': '满足渴望内容的社区',
            'Everyone wants more content. Always. Providing in-game UGC & mods, compared to a third-party source, increases the consumption of UGC by 1500%.':
                '每个人都想要更多内容，永远如此。与第三方来源相比，在游戏内提供 UGC 与模组可让 UGC 消费量提升 1500%。',
            'Give them what they want': '给他们想要的',
            'Alongside a built-in search engine and filtering, our algorithms automatically surface the highest quality content for your community. Use these insights into trending content to drive future development decisions or marketing strategy.':
                '除内置搜索与筛选外，我们的算法会自动为你的社区呈现最高质量的内容；再借助热门内容洞察来指导后续开发决策或营销策略。',
            'Lead the way on console': '在主机平台抢占先机',
            'Providing mods & UGC to your console community is the natural evolution when it comes to content. Under 2% of games on console support UGC. Console communities on mod.io explore five times as much content as their PC counter-parts.':
                '为主机社区提供模组与 UGC 是内容演进的自然一步：主机游戏中支持 UGC 的不足 2%，而 mod.io 上的主机社区浏览内容的量是 PC 同行的五倍。',
            'Trusted and chosen by industry leaders': '行业领袖的选择与信赖',
            /* 案例卡：标题是游戏名（UGC/品牌，保持原文），只有站方写的说明句进词库 */
            "A critical success for official mod-support! How Baldur's Gate 3 mod support is built using mod.io white-label & cross-platform solutions.":
                "官方模组支持的口碑成功案例！Baldur's Gate 3 的模组支持如何基于 mod.io 白标与跨平台方案构建。",
            "How SnowRunner's cross-platform mod support contributed to a longer lifecycle, and increased player engagement & conversion.":
                'SnowRunner 的跨平台模组支持如何延长产品生命周期，并提升玩家互动与转化。',
            'Brace Yourself Games & Vortex Buffer pioneer work to bring cross-platform multiplayer mods, including scripting, from PC to consoles & mobile phones.':
                'Brace Yourself Games 与 Vortex Buffer 的开创性工作：把含脚本的跨平台多人模组从 PC 带到主机与手机。',
            /* 页尾独立 CTA 推广块（广告净化会隐藏整块，汉化仍要能翻：
             * cleanup.js 的 modioHomeCtaBlock 按中英双态比对这两句，改动时两边同步） */
            "Let's unlock your game's community potential": '释放你的游戏社区潜力',
            'Want to know more about what we can do for your game or a demo?':
                '想进一步了解我们能为你的游戏做些什么，或者看看演示吗？',
        },

        /* ---------------- 游戏门户列表 https://mod.io/g ---------------- */
        /* 实测：标题 h5 "Games"；卡片统计 "Total mods" / "Total dowloads"（站点原文少一个 n）/
         * "Today's downloads"；顶部结果数 "356 Games shown"；筛选区标签 "Platforms:" / "Date live:"；
         * 分页 "Page 1…"。筛选**取值**（含两组 All 与 Last day …）都在原生 <select> 的 option 里，
         * 走的是文件末尾那条 `select option` 的 scoped 规则，这里不再登记页面级的通用短键。 */
        games: {
            'Games': '游戏',
            'Total mods': '模组总数',
            'Total dowloads': '总下载量',
            "Today's downloads": '今日下载量',
            'Platforms:': '平台：',
            'Date live:': '上线时间：',
        },

        /* ---------------- 游戏页 https://mod.io/g/<game> ---------------- */
        /* 实测：标签 Featured / Mods / Collections / Guides / About & support；
         * 排序 Trending 在筛选条的第三条原生 <select> 里（与门户同一个组件，走文件末尾的
         * `select option` 规则，不在本页型登记页面级短键）；卡片统计 Total downloads / Filesize /
         * Today's downloads；订阅按钮 Subscribe / Subscribed；合集按钮 Add to collection。 */
        game: {
            'Featured': '精选',
            'Mods': '模组',
            'Collections': '合集',
            'Guides': '指南',
            'About & support': '关于与支持',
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
        /* ---------------- 门户 / 游戏页 / 合集页的筛选枚举（v1.0.13，定点修正） ----------------
         * 实机是**原生 <select>**（2026-12 抓取 https://mod.io/g 与 /g/snowrunner，见
         * docs/evidence/modio-2026-12.md §8.2）：<select class="tw-flex tw-flex-1 …">
         *   <option value="">All</option> …
         *   平台（全是品牌/系统名，一个字节都不翻）：All / Windows / Mac / Linux / Android / iOS /
         *         XBOX One / XBOX Series X/S / PlayStation 4 / PlayStation 5 / Nintendo Switch /
         *         Nintendo Switch 2 / Oculus
         *   上线时间：All("") / All(-1) / Last day / Last week / Last month / Last 3 months / Last year
         *   排序：Trending / Recently added / Last updated / Most popular / Total mods / Alphabetical
         * 这些是站方维护、跨游戏一致的受控枚举，但**只在真实 <select> 的 option 里**生效：
         * 社区自由标签（SnowRunner 的 Truck / Car / 4x4 / Vehicle Tweak …）、docs 文档正文、
         * 法律/条款正文与普通用户内容里恰好写成 All / Trending / Last week 的短词都不会被连带翻译。
         * option 的 value 属性一个字节都不动（引擎只改文本节点）。 */
        {
            /* v1.0.14 增补（实机 https://mod.io/g/snowrunner/m，独立干净 Chromium，200）：
             * 游戏内模组列表页有三组原生 <select>，实机取值为
             *   上线时间 All / Today / Last week / Last month / Last 3 months / Last year
             *   排序     Trending / Recently added / Last updated / Most popular /
             *            Most subscribers / Highest rated / Alphabetical
             * 因此把 `mods` 页型一并纳入本规则，并补 Today / Most subscribers / Highest rated 三条；
             * option 的 value 属性（all / today / trending …）一个字节都不动。 */
            pages: ['games', 'game', 'collection', 'mods'],
            selector: 'select option',
            dict: {
                'All': '全部',
                'Today': '今天',
                'Last day': '最近一天',
                'Last week': '最近一周',
                'Last month': '最近一月',
                'Last 3 months': '最近三个月',
                'Last year': '最近一年',
                /* 排序枚举与自定义排序菜单共用同一份译法（v1.0.18，见文件头 MODIO_SORT_ZH） */
                ...MODIO_SORT_ZH,
            },
        },
        {
            /* ---- v1.0.18：自定义排序菜单的选项行（实机 2026-12-11，/g 与 /g/cyberpunk-2077/m）----
             *   <div role="dialog" aria-modal="true" aria-labelledby="input114">
             *     <li><button class="tw-flex tw-items-center tw-justify-between tw-w-full tw-px-6 tw-py-3">
             *       Trending</button></li> …
             * 只认这一层行按钮（选择器含完整类名串），标题/关闭按钮在下一个带 include 的规则里。
             * 打开是纯客户端状态切换，没有 URL 之外的副作用；词表与原生 select 同源。 */
            pages: ['games', 'game', 'mods', 'collection'],
            selector: 'div[role="dialog"] button.tw-flex.tw-items-center.tw-justify-between.tw-w-full.tw-px-6.tw-py-3',
            dict: MODIO_SORT_ZH,
        },
        {
            /* ---- 同一菜单的标题与关闭按钮 ----
             * 用 include 锚点（菜单里必须有归一化文本为 "Sort by" 的标题）定域，别的 dialog 不进来；
             * 标题是 h2（站点 ignore 里有 h1-h3），因此 allow 只放行这一层 h2 与按钮。 */
            pages: ['games', 'game', 'mods', 'collection'],
            selector: 'div[role="dialog"]',
            include: 'Sort by',
            allow: 'div[role="dialog"] h2, div[role="dialog"] button',
            dict: {
                'Sort by': '排序依据',
                'Close': '关闭',
            },
        },
        {
            /* ---- 排序触发器：可见的当前值 + 读屏标签 ----
             *   <button aria-label="Sort by Recently added">Recently added</button>
             * 可见文本按 MODIO_SORT_ZH 翻；aria-label 用函数模式只换尾部，未知取值原样保留。 */
            pages: ['games', 'game', 'mods', 'collection'],
            selector: 'button[aria-label^="Sort by" i]',
            dict: MODIO_SORT_ZH,
            patterns: [
                [/^Sort by (.+)$/, (all, tail) => '排序依据：' + (MODIO_SORT_ZH[tail] || tail)],
            ],
        },
        /* ============== v1.0.15 实机补采（https://mod.io/g/drg/m，独立干净 Chromium） ==============
         * 下面这一组规则全部来自实页 DOM（结构见 docs/evidence/modio-2026-12.md §10）：
         * 结果计数、筛选条前缀、筛选面板折叠组与选项、卡片徽标与溢出计数、Add 菜单、页脚法务链接。
         * 共同口径：只认**真实结构锚点**（引擎的 include 锚点只支持 summary / [aria-label] /
         * h1-h4 / legend，span 标题用不了），词表只收站方受控文案，用户内容与同名自由标签保持原文。 */
        {
            /* 结果计数：实机 div.tw-w-full.tw-justify-end > div.tw-mr-auto.tw-whitespace-nowrap
             *   > p.tw-text-md.tw-font-medium.tw-truncate   ->   "5,155 mods"
             * 数字、千分位与 K/M/B 原样，只换计数词；没有数字前缀的同形节点不命中。
             * 只装在列表页型（mods），正文里的 "5,155 mods" 不翻。 */
            pages: ['mods'],
            selector: 'div.tw-w-full.tw-justify-end p.tw-text-md.tw-font-medium.tw-truncate',
            patterns: [[/^([\d,.]+[KMB]?)\s+mods?$/i, '$1 个模组']],
        },
        {
            /* 筛选条标签：实机 div.mod-bg-input-hover > span.mod-text-p-xs.tw-text-nowrap，
             * 节点里是「固定前缀 + 站点当前选中值」的**混态**文本（"Date live: Today" /
             * "Sort: Recently added"；选中值被 select 的 option 规则翻过之后变成 "Sort: 最近添加"）。
             * 因此用 rawPatterns（按原始文本、不归一化空白）**只替换前缀**，选中值逐字节保留；
             * 不用全局 /^Sort: / 前缀正则 —— UGC 里以 "Sort:" 开头的正文一个字节都不能动。
             * pages: 'all'：同一组件也出现在 /g/drg/r、/g/drg/c 与 /library（截图 My library 同族标签），
             * 结构锚点本身已经把范围限死在筛选条这一层。 */
            pages: 'all',
            selector: 'div.mod-bg-input-hover > span.mod-text-p-xs.tw-text-nowrap',
            rawPatterns: [
                [/^Date live:\s*/, () => '上线时间：'],
                [/^Sort:\s*/, () => '排序：'],
                [/^My library:\s*/, () => '我的库：'],
                [/^Platforms:\s*/, () => '平台：'],
                [/^Type:\s*/, () => '类型：'],
                [/^Verified:\s*/, () => '验证状态：'],
                [/^Game [Vv]ersion:\s*/, () => '游戏版本：'],
                [/^Tags?:\s*/, () => '标签：'],
            ],
        },
        {
            /* 筛选面板的折叠组标题：实机 div.mod-border-theme-1 > div
             *   > button.tw-w-full.tw-text-left.tw-p-4 > div.tw-justify-between > span.tw-font-medium
             * （同级还有折叠箭头 svg；标题在 span 里，引擎 include 锚点认不到 span，故用结构定域）。
             * 实页三组标题的真实字面：Approval Category / Type / Game Version（首轮 diff 审查修正：
             * 第一组不是 Verified —— Verified 是 Approval Category 组里的一个**选项值**）。 */
            pages: ['mods', 'game', 'collection'],
            selector: 'div.mod-border-theme-1 > div > button.tw-w-full.tw-text-left.tw-p-4 ' +
                '> div.tw-justify-between > span.tw-font-medium',
            dict: {
                'Approval Category': '批准类别',
                'Type': '类型',
                'Game Version': '游戏版本',
                /* v1.0.16：实页第四组标题 Required（组序 Game Version / Approval Category / Type / Required，
                 * 见 docs/evidence/modio-v116-probe.md §1）。 */
                'Required': '必需',
                /* v1.0.18：游戏页的分类树（真实 DOM 2026-12-11，/g/cyberpunk-2077/m）用同一套
                 * 折叠组外壳，组标题是游戏自己的顶级分类：Gameplay / Characters / Weapons /
                 * Vehicles / Other。组名属站方受控分类词表，与下方 Type 枚举同译。 */
                'Gameplay': '玩法',
                'Characters': '角色',
                'Weapons': '武器',
                'Vehicles': '载具',
                'Other': '其它',
            },
        },
        {
            /* 验证状态选项：实机组内 label.mod-input--text-size > input + span，
             * 取值 Verified / Approved / Sandbox。 */
            pages: ['mods', 'game', 'collection'],
            selector: 'div.mod-border-theme-1 label.mod-input--text-size span',
            dict: {
                'Verified': '已验证',
                'Approved': '已批准',
                'Sandbox': '沙盒',
                /* v1.0.16：Required 组两个选项（实页原样 RequiredByAll / Optional）。
                 * 实页 DOM（docs/evidence/modio-v116-probe.md §1）里选项名与计数是**两个独立 span**：
                 *   <span style="word-break: break-word;">RequiredByAll</span>
                 *   <span class="tw-ml-auto tw-pl-1 tw-text-right tw-opacity-50">364</span>
                 * 视觉上贴在一起（截图 RequiredByAll364），但逐节点翻译时只需精确命中名称，
                 * 计数节点是纯数字、不参与任何规则，一位不动。 */
                'RequiredByAll': '全部必需',
                'Optional': '可选',
            },
        },
        {
            /* 类型选项：同组 label.mod-button-transition > input + span，
             * 取值 Cosmetic / Audio / Framework / Gameplay / QoL / Visual / Tools。
             * Game Version 组用的是同一层 label，但文本是版本号（1.39.0 …），不在词表里，原样保留。
             * 社区自由标签（Truck / Car / 4x4 / Vehicle Tweak …）不在词表内，落在同名结构也不翻。 */
            pages: ['mods', 'game', 'collection'],
            selector: 'div.mod-border-theme-1 label.mod-button-transition span',
            dict: {
                'Cosmetic': '外观',
                'Audio': '音频',
                'Framework': '框架',
                'Gameplay': '玩法',
                'QoL': '体验优化',
                'Visual': '视觉',
                'Tools': '工具',
                /* v1.0.16：Type 组实页新增两项（计数同样是独立 span，见上一条注释） */
                'Auto-Verified': '自动验证',
                'Animation': '动画',
                /* v1.0.18：游戏页分类树的**分类项**（真实 DOM 2026-12-11，/g/cyberpunk-2077/m）。
                 * 结构与筛选面板同款：label.mod-button-transition > input + span（勾选框）+ span（名称）
                 * + span.tw-ml-auto（计数，纯数字不参与）。名称是站方受控分类，不是社区自由标签；
                 * 站点自己在中文界面下用的就是下面这套写法（取同一批词，保证两种语言下一致）。
                 * 未收录的分类名保持原文——词表只收有实测证据的词。 */
                'Combat': '战斗',
                'Quickhacking': '快速破解',
                'Cyberware': '义体',
                'Mods and Attachments': '模组和插件',
                'Other Gameplay': '其它玩法',
                'Visual Effects and Graphics': '视觉效果和图形',
                'Models and Textures': '模型和纹理',
                'Lighting and Weather': '光照和天气',
                'Character Customization': '人物自定义',
                'Hair': '发型',
                'Clothes': '服装',
                'Faces': '面部',
                'Cosmetic Cyberware': '外观义体',
                'Eyes': '眼睛',
                'Other Customization': '其它自定义',
                'Handguns': '手枪',
                'Two-Handed': '双手枪械',
                'Melee': '近战',
                'Other Weapons': '其它武器',
                'Cars': '车辆',
                'Bikes': '摩托车',
                'New Content': '新内容',
                'Cheats': '作弊',
                'UI Panels': 'UI 面板',
                'Immersion': '沉浸',
                'Apartments and Locations': '公寓和位置',
                'Photo Mode': '照片模式',
                'Available on Console': '主机可用',
                'Requires Phantom Liberty': '需要《往日之影》',
                'Languages': '语言',
                /* v1.0.18：同一棵分类树里其余实测项（站方中文界面原样，2026-12-11 抓取，
                 * 依次为 Animations / Sound / Cyberpunk: Edgerunners / Show mature content
                 * 与人物分类）。人物分类是**站方分类键**，不是作者内容；同名的模组标题落在
                 * a[href*="/m/"] 与 h2/h3 的 UGC 保护里，本规则只认筛选面板 label 这一层。 */
                'Animations': '动画',
                'Sound': '声音',
                'Cyberpunk: Edgerunners': '《赛博朋克：边缘行者》',
                'Show mature content': '显示成人内容',
                'Other Characters': '其他人物',
                'Songbird': '百灵鸟',
                'Johnny Silverhand': '强尼·银手',
                'Judy Alvarez': '朱迪·阿尔瓦雷兹',
                'Panam Palmer': '帕南·帕尔默',
                'River Ward': '瑞弗·沃德',
                'Kerry Eurodyne': '克里·欧罗迪恩',
                'Goro Takemura': '竹村五郎',
                'Rogue Amendiares': '罗格·阿曼迪亚斯',
                'Jackie Welles': '杰克·威尔斯',
                'Viktor Vektor': '维克多·维克托',
                'Evelyn Parker': '艾芙琳·帕克',
            },
        },
        {
            /* 卡片分类徽标：实机在 a[href*="/m/"] 卡片锚点内
             *   <button class="… tw-rounded-full tw-bg-dark-1 …"><p class="tw-line-clamp-1
             *     tw-text-ellipsis">…</p></button>
             * 卡片默认整棵保护（标题/作者/描述/评论都可能是同名文本），这里用 allow 只放行
             * 这一层真实徽标结构。词表只收站方受控的 Type 枚举（与上面类型选项同译）。
             * 首轮 diff 审查修正：受控类型徽标**目前只在 DRG 取证**（其它社区的同形结构里可能是
             * 该社区自己的自由分类），因此再用「列表页型 + DRG 落点前缀」双重限定：
             * pages:['mods'] 且 a[href^="/g/drg/m/"]。其它社区（如 /g/snowrunner/m/…）的同结构
             * 同名文本一律保持原文（test/modio.test.mjs 有 SnowRunner 反例）。 */
            pages: ['mods'],
            selector: 'a[href^="/g/drg/m/"] button.tw-rounded-full.tw-bg-dark-1 ' +
                '> p.tw-line-clamp-1.tw-text-ellipsis',
            allow: 'a[href^="/g/drg/m/"] button.tw-rounded-full.tw-bg-dark-1',
            dict: {
                'Cosmetic': '外观',
                'Audio': '音频',
                'Framework': '框架',
                'Gameplay': '玩法',
                'QoL': '体验优化',
                'Visual': '视觉',
                'Tools': '工具',
            },
        },
        {
            /* 卡片溢出计数：实机 a[href*="/m/"] 内 div.tw-min-h-5.tw-justify-between
             *   > div.tw-relative.tw-hidden > span.tw-text-right.tw-text-nowrap  ->  "+ 3 more"
             * 站点两种写法都出现（"+ 3 more" 与 "+3 more"），同一条正则覆盖，数字原样。
             * 同样只 allow 这一个真实节点：卡片标题恰好写 "+ 3 more" 时不翻。 */
            pages: 'all',
            selector: 'a[href*="/m/"] div.tw-min-h-5.tw-justify-between ' +
                '> div.tw-relative.tw-hidden > span.tw-text-right.tw-text-nowrap',
            allow: 'a[href*="/m/"] div.tw-min-h-5.tw-justify-between ' +
                '> div.tw-relative.tw-hidden > span.tw-text-right.tw-text-nowrap',
            patterns: [[/^\+\s*(\d+)\s+more$/i, '还有 $1 个']],
        },
        {
            /* 卡片统计的悬停浮层（登录态实点取证）：实机结构
             *   div.tw-relative                                   ← 触发器（祖父）
             *     > div.tw-fixed.tw-pointer-events-none           ← 定位层
             *       > div.tw-rounded.tw-shadow-md.tw-font-normal  ← 真气泡（无 role、无 title）
             * 气泡里是站方固定标签：Total downloads / Today’s downloads（弯撇号 U+2019）/
             * Filesize / Last updated / Notifications。浮层可能挂在卡片锚点内，因此保留 allow
             * 穿透 a[href*="/m/"] 的默认保护；但只放行这一个气泡结构，卡片标题/作者/描述/评论
             * 与自由标签照旧不动。
             * 主题色类（tw-bg-primary / tw-text-primary-text）**不进选择器**：换主题时不至于失配。
             * 直撇号与弯撇号两种形态都登记（同一站点两种都出现过）。 */
            pages: 'all',
            selector: 'div.tw-relative > div.tw-fixed.tw-pointer-events-none ' +
                '> div.tw-rounded.tw-shadow-md.tw-font-normal',
            allow: 'div.tw-relative > div.tw-fixed.tw-pointer-events-none ' +
                '> div.tw-rounded.tw-shadow-md.tw-font-normal',
            dict: {
                'Total downloads': '总下载量',
                "Today's downloads": '今日下载量',
                'Today\u2019s downloads': '今日下载量',
                'Filesize': '文件大小',
                'Last updated': '最后更新',
                'Notifications': '通知',
                /* 聊天入口按钮的悬停提示与统计气泡同一套结构，只是主题色类换成
                 * tw-bg-primary-hover / tw-text-primary-hover-text；选择器不限定主题色，因此同一条规则覆盖。 */
                'Chat': '聊天',
                /* v1.0.16：左轨头像的悬停提示与 Notifications / Chat 是同一个 TooltipHover 气泡结构，
                 * 依据是登录态截图（匿名 headless 左轨只有 Log in，取不到头像）。 */
                'My account': '我的账户',
            },
        },
        {
            /* 聊天抽屉标题（登录态实点取证）：实机
             *   div[role=menu] > div.mod-text-theme > div.tw-h-14.tw-flex.tw-justify-between
             *     > h6.tw-font-bold.tw-text-h6   ->  "Chat"
             * 只认这一条标题链：抽屉里的消息预览同样可能叫 Chat（站内其它 UGC 一样走
             * .mod-content 渲染），不能按抽屉根整棵翻。h6 不在站点 ignore（只忽略 h1-h3），
             * 因此本条不需要 allow。 */
            pages: 'all',
            selector: MODIO_CHAT_DRAWER + ' div.mod-text-theme > div.tw-h-14.tw-flex.tw-justify-between ' +
                '> h6.tw-font-bold.tw-text-h6',
            dict: { 'Chat': '聊天' },
        },
        {
            /* 聊天抽屉空态：实机 div[role=menu] 内
             *   div.mod-text-theme > div.mod-util-scrollbar.tw-overflow-y-auto.mod-input--text-size
             *     > div.tw-px-4.tw-space-x-2.tw-text-xs > span   ->  "You do not have any messages"
             * 只认这条链，不按部分类名或 role=menu 整棵翻。 */
            pages: 'all',
            selector: MODIO_CHAT_DRAWER + ' div.mod-text-theme > div.mod-util-scrollbar' +
                '.tw-overflow-y-auto.mod-input--text-size > div.tw-px-4.tw-space-x-2.tw-text-xs > span',
            dict: { 'You do not have any messages': '你没有任何消息' },
        },
        {
            /* ---- 账户抽屉（左轨头像弹层，登录态实取 DOM）----
             * 依据：docs/evidence/modio-v116-probe.md 新增一节「账户抽屉（登录态实取）」——
             * 登录态 BSK Chrome 实取 HTML + 用户截图；匿名 headless 左轨只有 Log in，头像与抽屉都不出现。
             * 实机结构（原样）：
             *   <div role="menu">
             *     <div class="tw-p-5 md:tw-pt-8">
             *       <a href="/u/<name>">                       ← 头像链接
             *         <p class="tw-font-bold tw-text-md tw-truncate tw-max-w-40">用户名（UGC）</p>
             *         <p class="tw-font-normal tw-opacity-70">View profile</p>
             *       <ul class="tw-w-full tw-mb-6 tw-font-medium tw-space-y-3">
             *         <li><p class="tw-uppercase tw-font-normal tw-opacity-50 tw-mb-6">My account</p></li>
             *         <li><a href="/me/account">General settings</a></li>
             *         <li><a href="/me/privacy">Privacy</a></li>
             *         <li><a href="/me/access">Access</a></li>
             *       </ul>
             *       <button> Log out </button>
             * 定域：selector 取抽屉根 div[role="menu"]（与聊天抽屉同一套语义根）；抽屉在任何页面都可能打开，
             * 因此 pages: 'all'。词表只收抽屉自己的固定文案；用户名节点由 exclude 显式挡掉
             * （p.tw-truncate.tw-max-w-40 与 img），且用户名本来也不在词表里。
             * 头像链接命中站点 ignore 的 a[href*="/u/"]，所以 View profile 用 allow 只放行
             * 抽屉内那一个 p.tw-font-normal.tw-opacity-70；其余 /u/ 链接与卡片锚点照旧整棵保护。 */
            pages: 'all',
            /* 抽屉根仍是 div[role="menu"]，但**必须再加一条结构标记**：聊天抽屉同为 role=menu，
             * 里面的消息预览是 UGC（聊天内容里恰好写 Privacy 时不得翻译，v1.0.15 用例锁定）。
             * 账户抽屉独有 profileNavigation 列表 ul.tw-w-full.tw-mb-6.tw-font-medium.tw-space-y-3，
             * 用它 :has() 定域；角色抽屉（左轨公司/法务）的 ul 没有 tw-mb-6，不会误命中。 */
            selector: 'div[role="menu"]:has(ul.tw-w-full.tw-mb-6.tw-font-medium.tw-space-y-3)',
            /* allow 必须与 selector 带同一条结构限定（code review N6）：
             * 引擎只做 el.closest(rule.allow)，不看 rule.selector，而聊天抽屉同为 role=menu，
             * 只写 'div[role="menu"] p.tw-font-normal.tw-opacity-70' 会连聊天抽屉里的
             * 同结构段落一起放行（聊天消息预览是 UGC）。 */
            allow: 'div[role="menu"]:has(ul.tw-w-full.tw-mb-6.tw-font-medium.tw-space-y-3) p.tw-font-normal.tw-opacity-70',
            exclude: 'p.tw-truncate.tw-max-w-40, img, [class*="mod-content"], [class*="mod-view-text"]',
            dict: {
                /* DOM 文本是 Title Case（My account），抽屉标题的 MY ACCOUNT 是 CSS uppercase */
                'My account': '我的账户',
                'MY ACCOUNT': '我的账户',
                'View profile': '查看个人资料',
                'General settings': '常规设置',
                'Privacy': '隐私',
                'Purchases': '购买记录',
                'Access': '访问权限',
                'Log out': '退出登录',
                'Monetization': '变现',
                'Dashboard': '仪表盘',
                'Sales history': '销售记录',
                'How it works': '运作方式',
            },
        },
        {
            /* Add 菜单（登录态实点取证）：body 直属浮层
             *   <div class="tw-fixed tw-flex tw-flex-col tw-text-left tw-bg-dark-1
             *               mod-global--border-radius tw-shadow-lg tw-z-40">
             *     <button class="mod-btn tw-text-white">Mod</button>          ← 三个按钮都没有 role
             *     <button class="mod-btn tw-text-white">Guide</button>
             *     <button class="mod-btn tw-text-white">Collection</button>
             *   </div>
             * 只改按钮里的文本节点：按钮元素、class、点击行为一个字节不动。
             * 选择器钉浮层的完整类名组合，不用「含 dropdown / chat 之类的部分类名」宽泛写法。 */
            pages: 'all',
            selector: 'div.tw-fixed.tw-flex.tw-flex-col.tw-text-left.tw-bg-dark-1' +
                '.mod-global--border-radius.tw-shadow-lg.tw-z-40 > button.mod-btn.tw-text-white',
            dict: {
                'Mod': '模组',
                'Guide': '指南',
                'Collection': '合集',
            },
        },
        {
            /* 公司 / 法务链接标签：**在左轨底部的导航抽屉里，不是页脚**（v1.0.15 宽屏实页复验：
             * 1510x950 视口下 https://mod.io/g/drg/m 点左轨底部按钮弹出 role=menu 浮层，实取 DOM）：
             *   div[role="menu"].tw-fixed.tw-bg-dark-3
             *     > div.mod-util-scrollbar.mod-text-theme.tw-overflow-x-hidden
             *       > ul.tw-w-full.tw-font-medium.tw-space-y-3
             *         > li > p.tw-uppercase.tw-font-normal      ← 分组标题（DOM 文本 Company / Studios，CSS 大写）
             *         > li > a.mod-button-transition            ← 链接标签（文本在内联 span 里）
             * 实测链接落点：Add your game /g/add/、Terms /terms、Acceptable Use /aup、Privacy /privacy、
             * Refund /refund、Monetization /monetization、Bug Bounty /bugbounty、Trademarks /trademarks、
             * DMCA /report/dmca。Newsletter 只有截图、DOM 未取到独立节点，按同一容器的词表一并覆盖。
             * 只取这条链上的 `p` 与 `a`（不是整个 menu）：抽屉里的其它区块/消息不在本规则内。
             * 文本节点在内联 span 上也能命中 —— lookupScoped 走 `el.closest(selector)`，`a` 是祖先即算。
             * 页脚规则保留（`footer` 元素 + `mod-footer` 类兜底），其它页型仍按页脚翻。
             */
            pages: 'all',
            selector: 'footer, [class*="mod-footer"], ' +
                'div[role="menu"].tw-fixed.tw-bg-dark-3 > div.mod-util-scrollbar.mod-text-theme' +
                '.tw-overflow-x-hidden > ul.tw-w-full.tw-font-medium.tw-space-y-3 > li > p.tw-uppercase' +
                '.tw-font-normal, ' +
                'div[role="menu"].tw-fixed.tw-bg-dark-3 > div.mod-util-scrollbar.mod-text-theme' +
                '.tw-overflow-x-hidden > ul.tw-w-full.tw-font-medium.tw-space-y-3 > li > a.mod-button-transition',
            dict: {
                'COMPANY': '公司',
                'Company': '公司',
                'STUDIOS': '工作室',
                'Studios': '工作室',
                'Newsletter': '订阅通讯',
                'Add your game': '添加你的游戏',
                'Terms': '条款',
                'Acceptable Use': '可接受使用',
                'Privacy': '隐私',
                'Refund': '退款',
                'Monetization': '变现',
                'Bug Bounty': '漏洞赏金',
                'Trademarks': '商标',
                /* DMCA 是法务缩写，保持原文（与页脚断言一致），只登记落点，不进词表 */
            },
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
                /* PLATFORMS 分组下的两个平台页（v1.0.13 实机侧栏：PC / Console / VR / Mobile）。
                 * PC、VR 与 REST API / C++ SDK / Unreal / Unity / Discord 一样是品牌或代号，保持原文；
                 * Console / Mobile 是站方固定分类名，翻成「主机」「移动端」。 */
                'Console': '主机',
                'Mobile': '移动端',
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
        /* ---------------- 顶栏导航 / 平台折叠 / 区块标题 / 移动菜单（v1.0.14） ----------------
         * 实机来源：https://mod.io/g/snowrunner 与 https://mod.io/g/snowrunner/m
         * （独立干净 Chromium，v1.0.13 对照，这些文案仍是英文）。 */
        {
            /* 顶栏三项：<a class="mod-button-transition tw-group" href="/g">…Browse games</a>
             * （/library → My library，/content → My content）。选择器钉在这三个站内落点上，
             * 词库只有这三条固定标签；用户自己的收藏/内容列表标题、模组名不受影响。 */
            pages: 'all',
            selector: 'a.mod-button-transition[href="/g"], a.mod-button-transition[href="/library"], ' +
                'a.mod-button-transition[href="/content"]',
            dict: {
                'Browse games': '浏览游戏',
                'My library': '我的库',
                'My content': '我的内容',
            },
        },
        {
            /* 平台折叠按钮的读屏标签：实机 <button aria-expanded class="… tw-cursor-default"
             * aria-label="3 more platforms">。只翻这个固定模板，数字原样保留。 */
            pages: 'all',
            selector: 'button[aria-expanded].tw-cursor-default',
            patterns: [[/^(\d+) more platforms$/, '还有 $1 个平台']],
        },
        {
            /* 固定区块链接标题：<a href="/g/<game>/m?sort=trending">
             *   <h6 class="tw-text-h6 tw-font-bold">Trending</h6></a>
             * 实机同屏五条：Trending / Recently added / Top rated / Most popular / Last updated。
             * 模组卡片的 /m/<slug> 链接是 UGC（ignore 里整棵保护），这里只认区块链接的 `?` 形态。 */
            pages: ['game', 'mods', 'collection'],
            selector: 'a[href*="/m?"] h6',
            dict: {
                'Trending': '热门趋势',
                'Recently added': '最近添加',
                'Top rated': '评分最高',
                'Most popular': '最受欢迎',
                'Last updated': '最后更新',
            },
        },
        {
            /* 移动端菜单触发按钮（游戏页与模组详情页各一处）：
             *   <a class="tw-size-7 mod-button-transition …" href="#" title="mobile menu trigger">
             * 选择器用**稳定结构**（mod-button-transition + tw-size-7 + href="#"），不用 title：
             * title 被翻成中文后拿它当锚点会失配。词库只登记精确原文这一条。 */
            pages: 'all',
            selector: 'a.mod-button-transition.tw-size-7[href="#"]',
            dict: { 'mobile menu trigger': '打开移动端菜单' },
        },
        /* ============== v1.0.16 实页补采（/g/drg/m 与详情页 tab，headless Playwright） ==============
         * 结构与原文见 docs/evidence/modio-v116-probe.md。下面每条都钉在实页取回的真实结构上；
         * UGC（标题 / 作者 / 描述 / 评论正文）继续由站点 ignore 与 .mod-content 保护，一个字节都不动。 */
        {
            /* ---- 详情页右栏分组标题 ----
             * 实页：
             *   <header class="tw-pt-2 tw-px-4 mod-category-tag">
             *     <div class="tw-flex tw-justify-between tw-items-center"><span>Creators</span></div>
             *   </header>
             * DOM 文本是 Title Case（Tags / Creators / Download files manually），
             * 截图里的 TAGS / CREATORS / DOWNLOAD FILES MANUALLY 是站点 CSS 转的大写，
             * 两种写法都登记（同一键两种形态 → 同译）。栏内的用户名、版本号、文件大小不在词表里。 */
            pages: ['mod'],
            selector: 'header.mod-category-tag',
            dict: {
                'Tags': '标签',
                'TAGS': '标签',
                'Creators': '创作者',
                'CREATORS': '创作者',
                'Download files manually': '手动下载文件',
                'DOWNLOAD FILES MANUALLY': '手动下载文件',
            },
        },
        {
            /* ---- 依赖页说明句 ----
             * 依赖页**没有独立 URL**（/g/<game>/m/<slug>/dependencies 直接访问 404），
             * 是详情页点 Dependencies 标签页切出来的内容区，因此按内容区里的排版容器定域：
             *   <div class="mod-text-p-md">All dependencies need to be installed for this mod to work.</div>
             * 词条是整句精确命中，模组描述里恰好出现的半句不在 mod-text-p-md 里也不成整句，不会被牵连。 */
            pages: ['mod'],
            /* 去掉元素名（code review N2）：两份取证文件对这条说明句的标签互相矛盾——
             * modio-v116-probe.md 记作 p.mod-text-p-md，modio-2026-12.md 记作 div.mod-text-p-md。
             * 类名是站方语义类，标签名不是；只按类名定域，两种写法都命中，且词条是整句精确命中。 */
            selector: '.mod-text-p-md',
            dict: {
                'All dependencies need to be installed for this mod to work.':
                    '本模组的全部依赖项都必须安装才能生效。',
            },
        },
        {
            /* ---- 依赖页排序下拉 ----
             * 实页是**原生 <select>**（appearance-none 自定义外观），前缀 "Sort:" 已被筛选条前缀规则
             * 翻成「排序：」；枚举实取 Date updated / Most popular / Highest rated / Filesize / Alphabetical
             * （注意是 Filesize 一个词）。容器链：
             *   div.mod-text-theme.tw-relative.tw-block.tw-w-full.md:tw-w-52
             *     > div.tw-group.tw-flex.tw-flex-col > div > div.mod-bg-input-hover > select
             * 只钉 mod-bg-input-hover 里的 select（站点输入框外观组件），option 的 value 属性不动。 */
            pages: ['mod'],
            selector: 'div.mod-bg-input-hover > select',
            dict: {
                'Date updated': '更新日期',
                'Most popular': '最受欢迎',
                'Highest rated': '评分最高',
                'Filesize': '文件大小',
                'Alphabetical': '按名称排序',
            },
        },
        {
            /* ---- 相对时间：缩写 / 复合形态 ----
             * 容器取自实页 div.tw-relative.tw-w-fit.tw-inline-block（评论 meta 与依赖卡片时间同款）。
             * allow：依赖卡片的时间节点在 a[href*="/m/"] 卡片锚点里（卡片默认整棵保护），
             * 这里只放行这一个时间容器；卡片标题、作者、描述、自由标签照旧不动。
             * 模板见 MI_REL_PATTERNS（Nm / Nh / Nd / Nw / Nmo / Ny 与复合 2y 6mo）。
             * 评论正文 div.mod-content.mod-view-text 不在本容器内，也不会被本规则翻到。 */
            pages: 'all',
            selector: 'div.tw-relative.tw-w-fit.tw-inline-block',
            /* exclude 显式挡住 UGC 正文容器（code review N4）：不要只依赖「正文恰好不在
             * 时间容器里」这一条取证结论——一旦站点把时间挪进评论正文的外壳，
             * allow 就会连正文里的同形片段一起放行。 */
            exclude: '[class*="mod-content"], [class*="mod-view-text"]',
            allow: 'div.tw-relative.tw-w-fit.tw-inline-block',
            dict: { 'just now': '刚刚' },
            patterns: MI_REL_PATTERNS,
        },
        {
            /* ---- 依赖卡片「Updated … ago」的前后缀 ----
             * 实页（依赖卡片）：
             *   <span class="tw-text-nowrap tw-text-dark-text tw-opacity-70 tw-text-xs"> Updated
             *     <div class="tw-relative tw-w-fit tw-inline-block">2y 6mo</div> ago </span>
             * Updated 与 ago 是独立文本节点，时间本体由上面那条规则翻成「2 年 6 个月」，
             * 这里只换这两个固定词（rawPatterns 按原始文本匹配、保留前后空白不误伤其它文本），
             * 拼起来读作「更新于 2 年 6 个月前」。 */
            pages: 'all',
            selector: 'span.tw-text-nowrap.tw-text-dark-text.tw-opacity-70.tw-text-xs',
            allow: 'span.tw-text-nowrap.tw-text-dark-text.tw-opacity-70.tw-text-xs',
            rawPatterns: [
                [/^\s*Updated\s*$/, ' 更新于 '],
                [/^\s*ago\s*$/, '前'],
            ],
        },
        {
            /* ---- 讨论区输入框占位文案 ----
             * 站点 i18n 词表键 add_comment:"Add a comment..."（frontend bundle 实证），
             * 登录态截图显示为评论输入框的 placeholder；匿名 headless 只能看到
             * 「Log in to join the discussion!」，取不到输入框 DOM，因此按语义元素 textarea 定域
             * （本站讨论区之外没有同名占位文案）。
             * 走属性通道（placeholder 在引擎 ATTRS 白名单里）：只改属性值，不动 DOM 结构、不碰用户输入；
             * 评论正文由 contenteditable / div.mod-content 保护。 */
            pages: ['mod'],
            /* 选择器取"任何带 placeholder 的元素"：登录态取页时只确认了文案与属性通道，
             * 没有确认输入框标签名（textarea / input 皆可能），词表只有这一条精确文案。 */
            selector: 'textarea, [placeholder]',
            /* allow 只点名「带 placeholder 的元素」，不写裸 textarea：
             * 规则 allow 会并进全局 allow 选择器（engine 的 scopedAllowSelector），
             * 写裸 textarea 等于让站点**所有** textarea 变成可放行区，而 textarea
             * 属引擎 SKIP_TAGS（用户输入区）——这是 code review B2 指出的越界。
             * 带 placeholder 的元素天然包含讨论框本身（placeholder 就是这条规则的
             * 作用对象），保护面不缩水，放行面收窄到「确实有占位文案的控件」。 */
            allow: '[placeholder]',
            dict: { 'Add a comment...': '添加评论…' },
        },
        {
            /* ---- 评论动作 Reply ----
             * 依据：登录态截图（每条评论下方 Report / Reply）+ 站点 i18n 词表键 reply:"Reply"。
             * 评论组件是懒加载 chunk，匿名 headless 只渲染出 Report，拿不到动作行的稳定类名，
             * 因此按**语义元素 button** 定域，并显式排除三类容器：
             *   · 评论 / 描述正文（[class*="mod-content"] / [class*="mod-view-text"]，UGC）
             *   · 弹层（[role="dialog"] / [role="menu"]：加入合集弹层里是用户的合集名）
             * 卡片锚点 a[href*="/m/"] 内的按钮由站点 ignore 挡着（本规则没有 allow），不受影响。
             * 词表只有 Reply（Report 等其余动作已在 mod 页词库里）。 */
            pages: ['mod'],
            selector: 'button',
            exclude: '[class*="mod-content"], [class*="mod-view-text"], [role="dialog"], [role="menu"]',
            dict: { 'Reply': '回复' },
        },
        {
            /* ---- 未登录讨论区提示 ----
             * 实页匿名可见（docs/evidence/modio-v116-probe.md §4）：
             *   <div class="tw-relative"><span>Log in to join the discussion!</span><button>Log in</button></div>
             * 只收这一整句（精确命中），页面其它地方的 tw-relative 容器里的同形片段不会被牵连。 */
            pages: ['mod'],
            selector: 'div.tw-relative',
            dict: { 'Log in to join the discussion!': '登录后即可参与讨论！' },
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
