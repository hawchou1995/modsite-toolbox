/* =============================================================================
 * cleanup.js —— 广告净化与广告拦截检测兼容（独立于汉化总开关）
 *
 * 设计约束与取证明细见 docs/adr/0004-ad-cleanup.md、docs/evidence/ads-and-detect-2026-11-18.md：
 *   1. 只动自己的样式表、仅自己写入的属性、以及页面同一 realm 的布尔标记；
 *      不删除 React 节点（删了会被框架重建，形成循环），不 mock fetch/XHR/定时器，
 *      不碰登录、Cloudflare 挑战、下载 API 与下载 CDN。
 *   2. 每条规则都对应一条已采证的真实 DOM；没有实证的容器一律不写规则，
 *      [class*="ad"] 这类会命中 header / download 的粗暴选择器禁止使用。
 *   3. 关闭时逐条还原：移除本模块注入的 <style>、属性写回原值、检测标记写回原值；
 *      无法在本次页面内彻底撤销的（框架可能复用旧值）在 status().needsReload 中如实标注。
 *   4. 三个开关各自持久化、互不替代：汉化总开关不影响本模块，
 *      本模块的两个开关也不触碰 State.enabled。
 * ========================================================================== */

const CLEANUP_KEY = 'modsZh.cleanup';
const DETECT_KEY = 'modsZh.detectCompat';
const CLEANUP_STYLE_ID = 'mods-zh-cleanup';
const CLEANUP_MARK_ATTR = 'data-modszh-cleanup';
const DETECT_MARK_ATTR = 'data-modszh-detect';

/* ------------------------------------------------------------------ 持久化 */

/* 与汉化开关同一条读取链路：GM_getValue 优先，localStorage 兜底。
 * 存储异常时返回 fallback，绝不让脚本因为存储不可用而启动失败。 */
function cleanupStoreGet(key, fallback) {
    try {
        if (typeof GM_getValue === 'function') {
            const v = GM_getValue(key, fallback);
            return v === undefined ? fallback : !!v;
        }
    } catch (e) { /* 无 GM 环境 */ }
    try {
        const v = localStorage.getItem(key);
        return v === null ? fallback : v === '1';
    } catch (e) { /* 隐私模式 */ }
    return fallback;
}

function cleanupStoreSet(key, on) {
    try {
        if (typeof GM_setValue === 'function') { GM_setValue(key, on); return; }
    } catch (e) { /* ignore */ }
    try { localStorage.setItem(key, on ? '1' : '0'); } catch (e) { /* ignore */ }
}

/* ------------------------------------------------------------------ 规则表 */

/* ---- Nexus Mods ----
 * 取证：2026-11-18 旧文件页 /<game>/mods/<id>?tab=files 的槽位清单
 *   .ads-holder.ads-top / .ads-holder.ads-bottom 内
 *   #billboard_top #video_top #vertical_sticky_left #vertical_sticky_right
 *   #billboard_bottom #mpu_bottom #mobile_mpu_bottom。
 * 无来源的空槽位（如旧笔记里的 #adBanner）不再写规则。
 * 站点 CSS 目前自己把它们压成 display:none（高度 0）；用户关掉自己的广告插件后
 * 这些槽位会被站点脚本重新展开——本模块只在开启时把槽位收成 0 高度，
 * 关闭即移除样式表，回到站点原状。 */
const NX_AD_SELECTORS = [
    '.ads-holder',
    '#billboard_top',
    '#billboard_bottom',
    '#video_top',
    '#mpu_top',
    '#mpu_bottom',
    '#mobile_mpu_bottom',
    '#vertical_sticky_left',
    '#vertical_sticky_right',
];

/* Nexus 营销条（用户要求的「去广告」范围：Premium 促销条、反拦截替代的升级横幅）。
 * 来源与证据（docs/evidence/ads-and-detect-2026-11-18.md）：
 *   · #adBlockingBanner —— 旧文件页「检测到你拦截广告」提示，原文写 1.5MB/s
 *   · #nonPremiumBanner / #freeTrialBanner —— 旧站会员促销条（3 MB/s / Try Premium free）
 *   · 新前端促销文本容器 p[class~="min-w-0"][class~="text-neutral-moderate"] ——
 *     生产 chunk 里就是 "Try Premium free - unlock faster downloads & 1-click installs"
 * 只隐藏这些「整段固定促销」的容器与其中的 CTA；账号菜单、下载选项、正文一律不动。 */
const NX_PROMO_SELECTORS = [
    '#adBlockingBanner',
    '#nonPremiumBanner',
    '#freeTrialBanner',
    '[data-e2eid="adblocking-banner"]',
    '[data-e2eid="non-premium-banner"]',
    'p[class~="min-w-0"][class~="text-neutral-moderate"]',
];
const NX_PROMO_CTA_SELECTORS = [
    'p[class~="min-w-0"][class~="text-neutral-moderate"] a',
    'p[class~="min-w-0"][class~="text-neutral-moderate"] button',
    '#nonPremiumBanner a',
    '#freeTrialBanner a',
    '#adBlockingBanner a',
];
/* Nexus 2026 新前端的会员促销外壳（实测：Skyrim SE 浏览页顶部仍会出「免费试用」CTA）。
 * 实测祖先链（协调者在真实浏览页给出，见 docs/evidence/ads-and-detect-2026-11-18.md 增补）：
 *   a.nxm-button.nxm-button-sm.nxm-button-secondary-filled-strong.mr-auto
 *     -> div.flex.min-w-0.flex-wrap.items-center.gap-x-6.gap-y-2
 *       -> div.flex.min-w-0.flex-1.gap-x-2
 *         -> div.relative.flex.justify-between.gap-3.bg-premium-weak.px-3.py-2.5
 * 只用 CSS 类名或文案都不够：bg-premium-weak 是会员专用底色（可作为外壳标识），但必须先确认
 * 外壳里挂着**官方会员/注册落点**的 nxm-button CTA 才隐藏——账号菜单、普通按钮、
 * 站内导航链接哪怕同底色也不动。因此这条走 guarded 规则：选择器只负责定位候选外壳，
 * 是否真的隐藏由 require(el) 逐条判定（CSS 侧只隐藏打过标记的节点）。 */
const NX_PREMIUM_SHELL_SELECTOR = 'div.bg-premium-weak';
/* CTA 落点必须是 Nexus 官方域 + 会员/注册语义路径，不硬编码具体 URL */
const NX_PREMIUM_CTA_PATH = /\/(?:premium|register|upgrade|checkout|subscription|plans)(?:\/|$|[?#])/i;

function nxOfficialPremiumHref(href) {
    if (!href) return false;
    let u = null;
    try { u = new URL(href, location.href); } catch (e) { return false; }
    if (!/(^|\.)nexusmods\.com$/i.test(u.hostname)) return false;
    return NX_PREMIUM_CTA_PATH.test(u.pathname + (u.search || ''));
}

/* 外壳判定：会员色外壳 + 里面确实有一个指向官方会员/注册页的 nxm-button CTA */
function nxPremiumPromoShell(el) {
    if (!el || !el.classList || !el.classList.contains('bg-premium-weak')) return false;
    let links = [];
    try { links = el.querySelectorAll('a.nxm-button[href]'); } catch (e) { return false; }
    for (const a of links) {
        if (nxOfficialPremiumHref(a.getAttribute('href'))) return true;
    }
    return false;
}

/* Nexus 页脚「支持 NEXUS MODS」独立块里的会员试用邀请（v1.0.14 实测，协调者 get-html 原样）：
 *   <div class="… col-span-2 mt-4 mb-10 w-full space-y-4 sm:mt-0 sm:ml-auto sm:max-w-xs">
 *     <div class="text-left">
 *       <h3 class="text-title-sm text-neutral-strong mb-1">支持 NEXUS MODS</h3>
 *       <a class="nxm-button nxm-button-premium w-full"
 *          href="https://users.nexusmods.com/account/billing/premium"><svg …/><span>免费试用高级版</span></a>
 *     </div>
 *     …站点数据 / 服务器信息…                    ← 同一祖父节点里，不能整块隐藏
 *   </div>
 * 祖父节点还挂着站点数据与服务器信息，因此只标记 div.text-left 这一小块；判定逐条要求
 *   ① 在 <footer> 内，且节点本身是 div.text-left；
 *   ② 直接子标题 h1-h6.text-title-sm，文案是支撑栏标题（中英双态，汉化后为「支持 NEXUS MODS」）；
 *   ③ 直接子 CTA 是 a.nxm-button.nxm-button-premium，落点为官方账单会员页（pathname 精确）；
 *   ④ CTA 可见文案是实测试用标签（中英双态，汉化后为「免费试用高级版」）；
 *   ⑤ 整块去掉标题与 CTA 之后不剩任何文字——多一个字的块（账单控件、说明正文）一律不动。
 * 汉化与本规则互不影响：判定按中英双态比对，翻译开关任意状态下结论一致。 */
const NX_FOOTER_PREMIUM_SHELL_SELECTOR = 'footer div.text-left';
const NX_FOOTER_PREMIUM_HEADINGS = ['support nexus mods', '支持 nexus mods'];
const NX_FOOTER_PREMIUM_LABELS = ['try premium for free', '免费试用高级版'];
const NX_BILLING_PREMIUM_PATH = '/account/billing/premium';

function nxCleanText(el) {
    return (el && el.textContent ? el.textContent : '').replace(/\s+/g, ' ').trim();
}

/* 官方账单会员页：只认 https + users.nexusmods.com 这一台主机 + 精确 pathname；
 * query/hash 不参与判定。其它 nexusmods.com 子域即使拼出同名路径也不算官方落点。 */
function nxBillingPremiumHref(href) {
    if (!href) return false;
    let u = null;
    try { u = new URL(href, location.href); } catch (e) { return false; }
    if (u.protocol !== 'https:') return false;
    if (String(u.hostname || '').toLowerCase() !== 'users.nexusmods.com') return false;
    return u.pathname.replace(/\/+$/, '') === NX_BILLING_PREMIUM_PATH;
}

function nxFooterPremiumBlock(el) {
    if (!el || el.tagName !== 'DIV' || !el.classList) return false;
    if (!el.classList.contains('text-left')) return false;
    try { if (!el.closest('footer')) return false; } catch (e) { return false; }
    /* 直接子节点就两个：h3 标题 + 会员 CTA。多一个直接子（账单控件、数据列表、按钮）就不动。 */
    if (!el.children || el.children.length !== 2) return false;
    let heading = null;
    let cta = null;
    for (const child of el.children) {
        if (!heading && child.tagName === 'H3' && child.classList &&
            child.classList.contains('text-title-sm')) heading = child;
        if (!cta && child.tagName === 'A' && child.classList &&
            child.classList.contains('nxm-button') && child.classList.contains('nxm-button-premium')) cta = child;
    }
    if (!heading || !cta) return false;
    const headingText = nxCleanText(heading).toLowerCase();
    if (NX_FOOTER_PREMIUM_HEADINGS.indexOf(headingText) === -1) return false;
    if (!nxBillingPremiumHref(cta.getAttribute('href'))) return false;
    /* CTA 自身必须带可见试用文案：只有图标的同形按钮不算促销块，避免误隐藏功能控件 */
    const label = nxCleanText(cta).toLowerCase();
    if (NX_FOOTER_PREMIUM_LABELS.indexOf(label) === -1) return false;
    const rest = nxCleanText(el).toLowerCase()
        .replace(headingText, '')
        .replace(label, '')
        .replace(/\s+/g, '');
    return rest === '';
}


/* ---- Nexus Steam 联盟卡（v1.0.15，真实 DOM 2026-12）----
 *   <section class="flex flex-col flex-wrap justify-between …">
 *     <div class="flex flex-col gap-2 rounded-sm bg-surface-translucent-low backdrop-blur-xs">
 *       <div class="flex items-center gap-2">
 *         <a class="nxm-button nxm-button-secondary-filled-strong"
 *            href="https://www.instant-gaming.com/en/9575-buy-helldivers-2-pc-game-steam-europe-and-us-and-canada/">
 *           <span>Buy now</span></a>
 *       </div>
 *       <p>Affiliate link</p>
 *     </div>
 *   </section>
 * 三项同时成立才隐藏整张卡（只标记这一块 DIV，节点不删，关闭即还原）：
 *   ① 结构：DIV 带 bg-surface-translucent-low，祖先 section 同时带 flex-wrap 与 justify-between；
 *   ② 落点：卡内有 a.nxm-button[href]，是 https + instant-gaming.com（或其子域）+
 *      "/<语言>/<商品号>-buy-…" 商品页（实测 Helldivers 2 那条真实 URL 满足该形态）；
 *   ③ 联盟标志：卡内文本含 Affiliate link / 联盟链接（中英双态，汉化开关任意状态都命中）。
 * Vortex 卡（同一段的另一张卡）没有即时游戏落点，因此不隐藏；
 * 账号菜单、下载选项、模组正文一律不动。 */
const NX_STEAM_CARD_SELECTOR = 'section[class~="flex-wrap"] div[class~="bg-surface-translucent-low"]';
/* 联盟标志是卡内**独立的** <p>Affiliate link</p>（汉化后为「联盟链接」）：
 * 只认整段精确文本，避免卡里任意句子提到 affiliate 就被判成联盟卡。 */
const NX_STEAM_AFFILIATE_LABELS = ['affiliate link', '联盟链接'];
const NX_STEAM_PRODUCT_PATH = /^\/[a-z]{2}\/\d+-buy-/i;
/* 实测组件类：rounded-sm + backdrop-blur-xs 是这张卡的固定组合，
 * 与 bg-surface-translucent-low 一起才构成候选外壳。 */
const NX_STEAM_CARD_CLASSES = ['bg-surface-translucent-low', 'rounded-sm', 'backdrop-blur-xs'];

function nxSteamBuyHref(href) {
    if (!href) return false;
    let u = null;
    try { u = new URL(href, location.href); } catch (e) { return false; }
    if (u.protocol !== 'https:') return false;
    /* 实测落点就是 www.instant-gaming.com 这一台主机；子域/近似域名（evil-instant-gaming.com、
     * shop.instant-gaming.com 之类）一律不算官方落点。 */
    if (String(u.hostname || '').toLowerCase() !== 'www.instant-gaming.com') return false;
    return NX_STEAM_PRODUCT_PATH.test(u.pathname);
}

function nxSteamAffiliateCard(el) {
    if (!el || el.tagName !== 'DIV' || !el.classList) return false;
    for (const cls of NX_STEAM_CARD_CLASSES) {
        if (!el.classList.contains(cls)) return false;
    }
    let section = null;
    try { section = el.closest('section'); } catch (e) { return false; }
    if (!section || !section.classList) return false;
    if (!section.classList.contains('flex-wrap') || !section.classList.contains('justify-between')) return false;
    let links = [];
    try { links = el.querySelectorAll('a.nxm-button[href]'); } catch (e) { return false; }
    let buy = false;
    for (const a of links) {
        if (nxSteamBuyHref(a.getAttribute('href'))) { buy = true; break; }
    }
    if (!buy) return false;
    /* 联盟标志必须是卡内某个 <p> 的整段文本（精确匹配），不接受「文本里含这个词」。 */
    let paragraphs = [];
    try { paragraphs = el.querySelectorAll('p'); } catch (e) { return false; }
    for (const p of paragraphs) {
        if (NX_STEAM_AFFILIATE_LABELS.indexOf(nxCleanText(p).toLowerCase()) !== -1) return true;
    }
    return false;
}

/* ---- Nexus Premium 大图卡（v1.0.15，真实 DOM 2026-12）----
 *   <section class="flex items-center justify-center">
 *     <div class="w-full space-y-8 rounded-lg border border-premium-moderate bg-center p-6">
 *       <div class="flex flex-col items-start gap-6">
 *         <div class="flex flex-col gap-y-3">
 *           <div class="flex flex-col gap-y-2">
 *             <p class="text-body-xl text-translucent-moderate">Try Premium free to …</p>
 *       … CTA: <a class="nxm-button …" href="https://users.nexusmods.com/account/billing/premium">
 *                <span>Start free trial</span></a>
 * 判定逐条：
 *   ① 结构：DIV 带 border-premium-moderate，祖先 section 同时带 items-center 与 justify-center；
 *   ② 落点：卡内有 a[href] 指向官方账单会员页（https + users.nexusmods.com + 精确 pathname），
 *      且该 CTA 可见文案是 Start free trial / 开始免费试用；
 *   ③ 文案：卡内含实测营销句（Try Premium free to… / Get fast downloads with premium，中英双态）。
 * 旧窄条（div.bg-premium-weak）与页脚试用邀请块各有既有规则，互不替代；
 * 试用取消/到期与功能性下载控件不在卡内，不被标记。 */
const NX_PREMIUM_HERO_SELECTOR = 'section[class~="justify-center"] div[class~="border-premium-moderate"]';
/* CTA 标签中英双态：英文原文 + 本站词库的唯一译法（browse 页与两处外壳的 Start free trial
 * 都译作「免费试用」，见 nexus.js:1011 与 :2025）。汉化开启后判定仍要成立。
 * 注：运行时先 .toLowerCase() 再 indexOf，所以本数组的英文项必须全小写。 */
const NX_PREMIUM_HERO_LABELS = ['start free trial', '免费试用'];
const NX_PREMIUM_HERO_TEXTS = [
    'try premium free to',
    'get fast downloads with premium',
    'get fast downloads with',
    '免费试用 premium',
    '开通会员',
];

function nxPremiumHeroCard(el) {
    if (!el || el.tagName !== 'DIV' || !el.classList) return false;
    if (!el.classList.contains('border-premium-moderate')) return false;
    let section = null;
    try { section = el.closest('section'); } catch (e) { return false; }
    if (!section || !section.classList) return false;
    if (!section.classList.contains('items-center') || !section.classList.contains('justify-center')) return false;
    let links = [];
    try { links = el.querySelectorAll('a[href]'); } catch (e) { return false; }
    let cta = false;
    for (const a of links) {
        if (!nxBillingPremiumHref(a.getAttribute('href'))) continue;
        const label = nxCleanText(a).toLowerCase();
        if (NX_PREMIUM_HERO_LABELS.indexOf(label) === -1) continue;
        cta = true;
        break;
    }
    if (!cta) return false;
    const text = nxCleanText(el).toLowerCase();
    for (const t of NX_PREMIUM_HERO_TEXTS) {
        if (text.indexOf(t) !== -1) return true;
    }
    return false;
}

/* ---- Thunderstore ----
 * 取证：GTFO 社区页 /c/gtfo/
 *   · .ad-container[data-cid^="nimbus-v2-"] —— NitroPay 广告位（React 渲染，禁止删除）
 *   · 其内部的 .ad-container__fallback —— 「请为广告放行」兜底文案
 *   · #nimbus-v2-floating-video（同 .layout__floating-video-anchor）—— 悬浮视频广告位，
 *     inline 300x169，是实测唯一仍然可见的广告单元
 *   · .layout__ads-stack —— 侧栏广告堆栈容器
 * 全部是 nitro 专用命名，不会命中 header / 下载按钮 / 包卡片。
 * 站方推广条（非广告网络）：.community-promo —— 由站点自己的 CommunityPromo 组件渲染，
 * 结构是 <a class="link community-promo community-promo--bar" rel="… sponsored">
 * <span class="community-promo__label">AD</span> + 文案 + 折扣 tag（实测 valheim 社区 / DatHost）。
 * 该组件只有 community-promo 这一个根类名，bar / pill 两种变体都带；没有其它广告语义的
 * 推广容器被观测到，因此只加这一条，不猜选择器。 */
const TS_AD_SELECTORS = [
    '#nimbus-v2-floating-video',
    '.layout__floating-video-anchor',
    '.ad-container[data-cid^="nimbus-v2-"]',
    '.layout__ads-stack',
];
const TS_PROMO_SELECTORS = [
    '.community-promo',
];

/* ---- mod.io ----
 * 取证：2026-12 https://mod.io/ 官方首页页尾的独立站方推广块（组件结构 + 文案 + 落点三重标识）。
 * 实机 DOM（剥离 Twind 动画类后原样保留类名层级）：
 *   <main>
 *     <div class="mod-homepage-width tw-text-center">                      ← 候选外壳（父节点是 MAIN）
 *       <p class="mod-h2 tw-max-w-lg tw-mx-auto tw-mb-4 sm:tw-mb-8">Let's unlock your game's community potential</p>
 *       <p class="mod-text-p-h6 tw-mb-4 sm:tw-mb-8">Want to know more about what we can do for your game or a demo?</p>
 *       <div class="tw-flex …">
 *         <button …><span class="tw-transform …">Get started</span></button>
 *         <a class="… mod-btn mod-btn-secondary …" href="/contact">Chat to our team</a>
 *       </div>
 *     </div>
 * 只看类名不够：首屏 hero 也是 <div class="mod-homepage-width tw-relative …">（另一段，内含
 * 同文案的 Get started / Chat to our team），nav 与页脚里的 Contact 是站点正常联系入口。
 * 因此这里走 guarded 规则，选择器只负责定位候选外壳，是否真隐藏由 modioHomeCtaBlock 逐条判定：
 *   ① 组件结构：MAIN 的直接子 + p.mod-h2 与 p.mod-text-p-h6 两段子标题 + 一个真实 button；
 *   ② 文案：块内有实测的 demo 问句；
 *   ③ 落点：块内有指向 mod.io 站内 /contact、文字为 Chat to our team 的 CTA。
 * 三项同时成立才隐藏整块；关闭开关时只移除标记属性与样式表，块内节点一个都不删。
 * 页面其它区域（首屏、游戏卡、Cookie 选择、导航/页脚联系入口）都不匹配，也不会被标记。
 * 判定要能扛住本脚本自己的汉化：CTA 文字被翻成「联系我们团队」后仍需命中，
 * 因此标签按中英双态比对（`Chat to our team` / 汉化后的固定译法），href 与结构不受汉化影响。 */
const MODIO_HOME_CTA_SELECTOR = 'div.mod-homepage-width.tw-text-center';
/* CTA 标签中英双态：英文原文 + 本站词库里 Chat to our team 的固定译法。
 * 汉化开启后（cleanupBoot 先跑，翻译后观察器还会重判）CTA 文字可能已经是中文，
 * 只认英文会让「关闭再打开」时判定失败。 */
const MODIO_HOME_CTA_LABELS = ['chat to our team', '联系我们团队'];
/* demo 问句同样按中英双态比对。v1.0.13 起这句进了 mod.io 首页词库（翻成
 * 「想进一步了解我们能为你的游戏做些什么，或者看看演示吗？」），汉化开启后块内文本已是中文，
 * 只认英文会让「关闭净化再打开」时判定失败。中文串必须与 src/locals/modio.js 里
 * 'Want to know more about what we can do for your game or a demo?' 的译法逐字一致
 * （test/modio.test.mjs 的「页尾 CTA 判定双态」用例锁死这一点：汉化开/关两种状态都必须命中）。 */
const MODIO_HOME_CTA_QUESTIONS = [
    'Want to know more about what we can do for your game or a demo?',
    '想进一步了解我们能为你的游戏做些什么，或者看看演示吗？',
];

function modioDirectChild(el, tag, cls) {
    if (!el || !el.children) return false;
    for (const child of el.children) {
        if (child.tagName !== tag) continue;
        if (!cls || (child.classList && child.classList.contains(cls))) return true;
    }
    return false;
}

function modioHomeCtaBlock(el) {
    if (!el || el.tagName !== 'DIV' || !el.classList) return false;
    if (!el.classList.contains('mod-homepage-width') || !el.classList.contains('tw-text-center')) return false;
    if (!el.parentElement || el.parentElement.tagName !== 'MAIN') return false;
    /* ① 组件结构：大标题 + 副标题两段，且带真实按钮控件 */
    if (!modioDirectChild(el, 'P', 'mod-h2')) return false;
    if (!modioDirectChild(el, 'P', 'mod-text-p-h6')) return false;
    let hasButton = false;
    try { hasButton = !!el.querySelector('button'); } catch (e) { hasButton = false; }
    if (!hasButton) return false;
    /* ② 文案：整块文本里必须有实测的 demo 问句（英文原文或本站词的固定译文） */
    const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
    let questionHit = false;
    for (const q of MODIO_HOME_CTA_QUESTIONS) {
        if (text.indexOf(q.replace(/\s+/g, ' ').trim()) !== -1) { questionHit = true; break; }
    }
    if (!questionHit) return false;
    /* ③ 落点：块内的 CTA 必须指向 mod.io 站内 /contact，文案与实测一致 */
    let links = [];
    try { links = el.querySelectorAll('a[href]'); } catch (e) { return false; }
    for (const a of links) {
        const label = (a.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
        if (MODIO_HOME_CTA_LABELS.indexOf(label) === -1) continue;
        let u = null;
        try { u = new URL(a.getAttribute('href'), location.href); } catch (e) { u = null; }
        if (!u || !/(^|\.)mod\.io$/i.test(u.hostname)) continue;
        if (u.pathname.replace(/\/+$/, '') !== '/contact') continue;
        return true;
    }
    return false;
}

const CLEANUP_RULES = {
    nexus: {
        ads: NX_AD_SELECTORS.concat(NX_PROMO_SELECTORS, NX_PROMO_CTA_SELECTORS),
        /* guarded：选择器只定位候选外壳，require 逐条判定（见上面的会员促销外壳说明） */
        guarded: [
            { selector: NX_PREMIUM_SHELL_SELECTOR, require: nxPremiumPromoShell, why: 'premium-promo-shell' },
            { selector: NX_FOOTER_PREMIUM_SHELL_SELECTOR, require: nxFooterPremiumBlock, why: 'footer-premium-block' },
            /* 两张实测营销卡：Steam 联盟卡（购买落点 + 联盟标志）与 Premium 大图卡（官方账单落点 + 试用文案）。
             * 都走 guarded：CSS 只隐藏打上标记的节点，判定不通过的候选一个字节都不动。 */
            { selector: NX_STEAM_CARD_SELECTOR, require: nxSteamAffiliateCard, why: 'steam-affiliate-card' },
            { selector: NX_PREMIUM_HERO_SELECTOR, require: nxPremiumHeroCard, why: 'premium-hero-card' },
        ],
        banners: [],
    },
    thunderstore: { ads: TS_AD_SELECTORS.concat(TS_PROMO_SELECTORS), guarded: [], banners: [] },
    modio: {
        /* 未观测到第三方广告网络单元，因此不写任何宽泛选择器；只有一条 guarded 的站方推广块，
         * 判定全部在 modioHomeCtaBlock 里（结构 + 文案 + 落点三重标识）。 */
        ads: [],
        guarded: [{ selector: MODIO_HOME_CTA_SELECTOR, require: modioHomeCtaBlock, why: 'homepage-cta' }],
        banners: [],
    },
};

/* 样式表内容：每个选择器单独一条，便于在测试里逐条核对；
 * 兜底文案单独一条，保证容器被站点重新展开时里面的「请放行广告」文字也不显示。
 * guarded 规则（如 Nexus 会员促销外壳）无法用 CSS 表达祖先内容条件，
 * 因此只给「判定通过并打过标记」的节点一条属性规则，判定全在 JS 里。 */
function cleanupCss(site) {
    const rules = CLEANUP_RULES[site && site.id];
    if (!rules) return '';
    const decl = 'display:none !important;height:0 !important;min-height:0 !important;' +
        'width:0 !important;min-width:0 !important;margin:0 !important;padding:0 !important;' +
        'border:0 !important;visibility:hidden !important;pointer-events:none !important;';
    const lines = [];
    for (const sel of rules.ads) lines.push(sel + '{' + decl + '}');
    // 兜底文案只在 Thunderstore 存在（服务端渲染进 .ad-container），其他站点不写空规则
    if (site && site.id === 'thunderstore') lines.push('.ad-container__fallback{' + decl + '}');
    // guarded 命中后才打的标记：只有真的被判为促销外壳的节点才会命中这条
    if (rules.guarded && rules.guarded.length) {
        lines.push('[' + CLEANUP_MARK_ATTR + '="ad"]{' + decl + '}');
    }
    return lines.join('\n');
}

/* ------------------------------------------------------------------ 反拦截弹窗（原生关闭） */

/* 用户口径（v1.0.18）：只关「Disable your Adblocker and double your download speed」这一个
 * 视觉弹窗，而且必须走**它自己的关闭动作**（原生 ×）。旧做法把容器压成 display:none 之后，
 * 站点同时挂上的遮罩与 body 滚动锁还留着，页面滚不动。
 *
 * 审查 F3 之后的收紧口径（宁可不动，也不猜）：
 *   ① 只认**站方 modal 外壳**：role="dialog" / <dialog> / aria-modal="true" / 类名含
 *      modal|dialog|popup / 站方 data-e2eid 或 id 带 adblock。作者描述、正文段落里
 *      无论是否出现这句文案都不进候选——**正文子串一律不认**。
 *   ② 判定用**标题全文相等**：外壳里所有 h1-h6 / [role="heading"] 的文本按 DOM 顺序拼起来，
 *      归一化后与站方整句逐字相等（标题被拆成多行 / 多个节点也成立），不做 includes。
 *   ③ 关闭控件必须是**该外壳内部**唯一一个可见的原生关闭控件。0 个或 >1 个都算歧义，
 *      直接退出（不猜哪一个）。
 *   ④ 永不代点「Allow ads」、购买、会员、试用一类动作（文案与落点双重排除）。
 *   ⑤ 关闭后**不改 html/body 的 overflow / position**：遮罩与滚动锁必须由站方自己的关闭流程
 *      解除；本模块没有「这层锁属于这个弹窗」的证据就不动它。
 *   ⑥ 焦点只在「关闭前焦点在弹窗之外、且节点仍挂在文档上」时还原，永不把焦点送回弹窗内部。
 *   ⑦ 找不到唯一关闭控件时**什么都不做**：不打标记、不隐藏、不解锁，留给用户自己点。
 * 弹窗每次重新挂出都是新节点，因此会再关一次（按节点记录，不按文案去重）。 */
const NX_ADBLOCK_NOTICE_TEXT = 'Disable your Adblocker and double your download speed';
const NX_ADBLOCK_NOTICE_NORM = NX_ADBLOCK_NOTICE_TEXT
    .replace(/[’']/g, "'").replace(/\s+/g, ' ').trim().toLowerCase();
const NX_ADBLOCK_SHELL_SELECTOR = [
    '[role="dialog"]',
    'dialog',
    '[aria-modal="true"]',
    '[class*="modal" i]',
    '[class*="dialog" i]',
    '[class*="popup" i]',
    '[data-e2eid*="adblock" i]',
    '[id*="adBlock" i]',
    '[id*="adblock" i]',
].join(',');
const NX_ADBLOCK_HEADING_SELECTOR = 'h1, h2, h3, h4, h5, h6, [role="heading"]';
const NX_ADBLOCK_ACTION_DENY = /(allow|ads?\b|advert|buy|purchase|premium|trial|upgrade|subscribe|donate)/i;
const NX_ADBLOCK_CLOSE_SELECTOR = [
    'button[aria-label*="close" i]',
    'button[title*="close" i]',
    '[data-e2eid*="close" i]',
    'button[class*="close" i]',
    'button[class*="dismiss" i]',
].join(',');
/* 关闭词的整词表（英/中）：引擎会把 `aria-label="Close"` 翻成「关闭」，
 * 站点上也有直接写「关闭」的按钮，还有只靠 `<i class="material-icons">close</i>` 字形表达的 X。
 * 因此判定不能只看英文子串——三路都认，且必须是**整词相等**，不做子串匹配。 */
const NX_ADBLOCK_CLOSE_WORDS = /^(?:close|dismiss|关闭|关闭弹窗|关闭对话框|关闭窗口|×|✕|x)$/i;

/* 标题全文：外壳内所有标题节点的文本按 DOM 顺序拼接（标题被拆行也成立）。 */
function nxShellHeadingText(shell) {
    if (!shell || !shell.querySelectorAll) return '';
    let nodes = [];
    try { nodes = shell.querySelectorAll(NX_ADBLOCK_HEADING_SELECTOR); } catch (e) { nodes = []; }
    let text = '';
    for (const n of nodes) text += ' ' + (n.textContent || '');
    return text.replace(/[’']/g, "'").replace(/\s+/g, ' ').trim().toLowerCase();
}

/* 可见性判定（F3 收尾）：优先用**可靠的 computed style + 祖先隐藏 + disabled**，
 * 只有在文档确实有布局（真实浏览器）时才用零尺寸判空；jsdom 这类没有布局的环境
 * （<body> 的 boundingRect 恒为 0×0）退回纯样式/属性判定，保证测试能力不丢。 */
function nxHasLayout() {
    const body = document.body;
    if (!body || typeof body.getBoundingClientRect !== 'function') return false;
    let r = null;
    try { r = body.getBoundingClientRect(); } catch (e) { r = null; }
    return !!(r && (r.width || r.height));
}

function nxLooksShown(el, shell) {
    let node = el;
    while (node && node !== shell.parentElement) {
        if (node.nodeType === 1) {
            if (node.hasAttribute && node.hasAttribute('hidden')) return false;
            if (node.getAttribute && node.getAttribute('aria-hidden') === 'true') return false;
            const view = node.ownerDocument && node.ownerDocument.defaultView;
            let cs = null;
            try { cs = view && view.getComputedStyle ? view.getComputedStyle(node) : null; } catch (e) { cs = null; }
            if (cs) {
                if (/^none$/i.test(String(cs.display || ''))) return false;
                if (/^(hidden|collapse)$/i.test(String(cs.visibility || ''))) return false;
                if (String(cs.opacity || '1') === '0') return false;
                if (/^none$/i.test(String(cs.pointerEvents || ''))) return false;
            }
        }
        node = node.parentElement;
    }
    if (el.disabled === true) return false;
    if (el.getAttribute && el.getAttribute('aria-disabled') === 'true') return false;
    if (nxHasLayout() && typeof el.getClientRects === 'function') {
        let rects = null;
        try { rects = el.getClientRects(); } catch (e) { rects = null; }
        if (!rects || !rects.length) return false;          // 真实布局下确实不占位
    }
    return true;                                           // 无布局信息（jsdom）：样式层面没被隐藏就放行
}

/* 候选外壳：标题全文相等的 modal 外壳；嵌套时只留最外层（内层同样命中的不算第二个候选）。 */
function nxAdblockShells() {
    let found = [];
    try { found = document.querySelectorAll(NX_ADBLOCK_SHELL_SELECTOR); } catch (e) { return []; }
    const list = [];
    for (const el of found) {
        if (nxShellHeadingText(el) !== NX_ADBLOCK_NOTICE_NORM) continue;
        if (cleanupInHardUgc(el)) continue;                // 作者正文 / 描述里的同形结构不进
        list.push(el);
    }
    return list.filter(el => !list.some(other => other !== el && other.contains(el)));
}

/* 候选必须是**真实可用的关闭控件**（主审收口，窄口径）：
 *   · 元素必须是 `<button>` 或 `role="button"`；站点也有拿 `<a>` 当关闭按钮的，见下一条；
 *   · `<a>` 只允许**没有 href 属性**或**明确的 `#`**（`href=""` 会重载页面，同样算真实跳转）；
 *     会员、购买、注册、站外落点一并排除，落点属性一个字节也不改；
 *   · 位于**真实跳转锚点内**的控件（`role="button"` 放在 `<a href>` 里）同样排除；
 *   · 表单关联按钮：用 DOM 归一的 `ctl.form`（覆盖 `<button form="id">`）判定，
 *     只允许 `ctl.type === 'button'`——`ctl.type` 已经把「缺省 / 无效 type」归成 `submit`，
 *     所以 `type="foo"` 这类无效值也不会被当成安全按钮；无表单关联时只排显式 `type="submit"`；
 *   · `:disabled`（含 `<fieldset disabled>` 继承）与 `aria-disabled="true"` 排除。 */
function nxCloseControlUsable(ctl) {
    if (!ctl || ctl.nodeType !== 1) return false;
    const tag = String(ctl.tagName || '').toUpperCase();
    let role = '';
    try { role = String(ctl.getAttribute('role') || '').toLowerCase(); } catch (e) { role = ''; }
    if (tag === 'A') {
        let has = false;
        let href = '';
        try {
            has = ctl.hasAttribute('href');
            href = String(ctl.getAttribute('href') || '').trim();
        } catch (e) { has = false; href = ''; }
        if (has && href !== '#') return false;            // 含 href=""（重载页面）与一切真实跳转
    } else if (tag !== 'BUTTON' && role !== 'button') {
        return false;                                     // 光有 aria-label / title / close 类名不算控件
    }
    /* 控件本身位于真实跳转锚点内：不点 */
    let anchor = null;
    try { anchor = ctl.closest('a[href]'); } catch (e) { anchor = null; }
    if (anchor) {
        let href = '';
        try { href = String(anchor.getAttribute('href') || '').trim(); } catch (e) { href = ''; }
        if (href !== '#') return false;
    }
    if (tag === 'BUTTON') {
        let form = null;
        try { form = ctl.form; } catch (e) { form = null; }   // 含 form="id" 关联；不是 closest('form')
        if (form) {
            if (String(ctl.type || '').toLowerCase() !== 'button') return false;
        } else {
            let rawType = '';
            try { rawType = String(ctl.getAttribute('type') || '').toLowerCase(); } catch (e) { rawType = ''; }
            if (rawType === 'submit') return false;           // 无表单关联：只排显式 submit
        }
    }
    let disabled = false;
    try { disabled = typeof ctl.matches === 'function' && ctl.matches(':disabled'); } catch (e) { disabled = false; }
    if (disabled || ctl.disabled === true) return false;      // :disabled 覆盖 fieldset 继承
    let ariaDisabled = '';
    try { ariaDisabled = String(ctl.getAttribute('aria-disabled') || '').toLowerCase(); } catch (e) { ariaDisabled = ''; }
    if (ariaDisabled === 'true') return false;
    return true;
}

/* 外壳内部的唯一可见原生关闭控件；0 个或 >1 个都返回 null（歧义：退出）。
 * 候选三路：① 结构选择器（类名 / data-e2eid / 英文 aria-label）② 可见文案、aria-label、
 * title 是关闭整词（中英双态，覆盖被引擎翻译成「关闭」之后的状态）③ 图标字形 text 就是 close。
 * 缺了 ②③ 的话，引擎一旦先把 aria-label 翻成中文，这一轮之后再也匹配不到控件——
 * 这正是「先渲染标题、后插按钮」时永远关不掉的原因。三路之后还要过 nxCloseControlUsable：
 * 只有真按钮 / role=button（或无跳转的关闭锚点）才算候选。 */
function nxAdblockCloseControl(shell) {
    let pool = [];
    try {
        pool = shell.querySelectorAll('button, [role="button"], [aria-label], [title], [class*="close" i], [class*="dismiss" i]');
    } catch (e) { return null; }
    const ok = [];
    for (const ctl of pool) {
        let structural = false;
        try { structural = ctl.matches(NX_ADBLOCK_CLOSE_SELECTOR); } catch (e) { structural = false; }
        const labels = [
            nxCleanText(ctl),
            ctl.getAttribute('aria-label') || '',
            ctl.getAttribute('title') || '',
        ].map(s => String(s).replace(/\s+/g, ' ').trim()).filter(Boolean);
        let glyph = '';
        try {
            const icon = ctl.querySelector('i, [class*="material-icons"], [class*="material-symbols"]');
            glyph = icon ? String(icon.textContent || '').trim() : '';
        } catch (e) { glyph = ''; }
        const worded = labels.some(l => NX_ADBLOCK_CLOSE_WORDS.test(l)) ||
            NX_ADBLOCK_CLOSE_WORDS.test(glyph);
        if (!structural && !worded) continue;
        if (!nxCloseControlUsable(ctl)) continue;                        // 真按钮/role=button、无跳转、非 submit、非 disabled
        if (!nxLooksShown(ctl, shell)) continue;
        if (labels.some(l => NX_ADBLOCK_ACTION_DENY.test(l))) continue;   // 放行广告 / 购买一律不点
        if (ok.indexOf(ctl) === -1) ok.push(ctl);
    }
    return ok.length === 1 ? ok[0] : null;
}

function nxDismissAdblockNotices() {
    if (!CleanupState.enabled) return 0;
    if (!CleanupState.site || CleanupState.site.id !== 'nexus') return 0;
    /* 窗口已卸载（pagehide / 测试里 window.close 之后）：观察器回调可能再跑一次 */
    let doc = null;
    try { doc = typeof document !== 'undefined' ? document : null; } catch (e) { doc = null; }
    if (!doc || !doc.body) return 0;
    const shells = nxAdblockShells();
    if (shells.length !== 1) return 0;                      // 0 个或 >1 个：不猜
    const shell = shells[0];
    if (CleanupState.dismissed.has(shell)) return 0;
    const closer = nxAdblockCloseControl(shell);
    if (!closer) {
        /* 找不到唯一关闭控件（0 个或 >1 个候选）：**不动作、也不记账**。
         * 站点常常先渲染标题、稍后才把关闭按钮插进来，或者把控件分两批挂载——
         * 一旦在这里写进 dismissed，同一个 shell 之后长出按钮也永远不会复查。
         * 因此只有「真的点到了」才记账（下面一行），其余情况留给下一批 DOM 变化复核。 */
        return 0;
    }
    const active = doc.activeElement;
    const focusInside = !!(active && shell.contains(active));
    try { closer.click(); } catch (e) { return 0; }
    CleanupState.dismissed.add(shell);
    /* 焦点还原：只在「原本焦点在弹窗之外」且节点仍在文档上时做；永不送回弹窗内部。 */
    if (!focusInside && active && active !== doc.body && doc.contains(active)) {
        try { active.focus({ preventScroll: true }); } catch (e) { try { active.focus(); } catch (e2) { /* ignore */ } }
    }
    return 1;
}

/* ------------------------------------------------------------------ 广告净化 */

const CleanupState = {
    site: null,
    enabled: false,
    applied: false,
    observer: null,
    style: null,
    touched: [],            // [{ el, attr, value }]：本模块写过、关闭时要还原的属性
    dismissed: new WeakSet(), // 已处理过的反拦截提示节点（同一节点只关一次，不无限点）
    status: { ads: 'idle', reason: '' },
};

function cleanupInjectedStyle() {
    if (CleanupState.style) return CleanupState.style;
    const doc = document;
    const existing = doc.querySelector('style#' + CLEANUP_STYLE_ID);
    if (existing) { CleanupState.style = existing; return existing; }
    const style = doc.createElement('style');
    style.id = CLEANUP_STYLE_ID;
    style.appendChild(doc.createTextNode(cleanupCss(CleanupState.site)));
    (doc.head || doc.documentElement).appendChild(style);
    CleanupState.style = style;
    return style;
}

/* Marking: 仅对规则命中的节点打标记，用于状态展示与测试核对。
 * 所有属性写入都进 touched，关闭时逐条还原到原值（原先没有该属性就移除）。 */
function cleanupInHardUgc(el) {
    /* 硬 UGC（模组描述/README/代码）即使恰好套用了促销容器的样式类，也不隐藏、不标识 */
    let ugc = null;
    try { ugc = State.site && State.site.hardUgc ? State.site.hardUgc : null; } catch (e) { ugc = null; }
    if (!ugc) return false;
    try { return !!el.closest(ugc); } catch (e) { return false; }
}

function cleanupMarkOne(el) {
    if (!el || el.getAttribute(CLEANUP_MARK_ATTR) === 'ad') return false;
    if (cleanupInHardUgc(el)) return false;
    CleanupState.touched.push({ el, attr: CLEANUP_MARK_ATTR, value: el.getAttribute(CLEANUP_MARK_ATTR) });
    el.setAttribute(CLEANUP_MARK_ATTR, 'ad');
    return true;
}

function cleanupMarkNodes() {
    const rules = CLEANUP_RULES[CleanupState.site && CleanupState.site.id];
    if (!rules) return 0;
    let n = 0;
    for (const sel of rules.ads) {
        let list;
        try { list = document.querySelectorAll(sel); } catch (e) { continue; }
        for (const el of list) {
            if (cleanupMarkOne(el)) n++;
        }
    }
    /* guarded：选择器只负责定位候选外壳，是否真的是广告/促销由 require(el) 逐条判定。
     * 判定不通过的节点一个字节都不动（不打标记、不隐藏）。 */
    for (const g of rules.guarded || []) {
        let list;
        try { list = document.querySelectorAll(g.selector); } catch (e) { continue; }
        for (const el of list) {
            if (el.getAttribute(CLEANUP_MARK_ATTR) === 'ad') continue;
            let ok = false;
            try { ok = !!g.require(el); } catch (e) { ok = false; }
            if (!ok) continue;
            if (cleanupMarkOne(el)) n++;
        }
    }
    return n;
}

function cleanupApply() {
    if (!CleanupState.site || !CLEANUP_RULES[CleanupState.site.id]) {
        CleanupState.status = { ads: 'unsupported', reason: '站点没有已取证的广告规则' };
        return CleanupState.status;
    }
    cleanupInjectedStyle();
    const n = cleanupMarkNodes();
    /* 反拦截弹窗单独走「原生关闭」，不并入 CSS 隐藏（见 nxDismissAdblockNotices 的边界说明） */
    const dismissed = nxDismissAdblockNotices();
    CleanupState.applied = true;
    CleanupState.status = {
        ads: 'on',
        reason: '已注入样式，标记 ' + n + ' 个广告位' +
            (dismissed ? '，关闭 ' + dismissed + ' 个反拦截弹窗' : ''),
    };
    return CleanupState.status;
}

function cleanupRevert() {
    // 页面卸载（pagehide）后 document 可能已不可用：只清状态，不抛错
    if (CleanupState.style && typeof CleanupState.style.remove === 'function') {
        try { CleanupState.style.remove(); } catch (e) { /* document 已卸载 */ }
    }
    CleanupState.style = null;
    // 逆序还原：同一元素多次写入时，最后一次记录的原值才是「本模块之前」的值
    for (let i = CleanupState.touched.length - 1; i >= 0; i--) {
        const t = CleanupState.touched[i];
        try {
            if (t.value === null || t.value === undefined) t.el.removeAttribute(t.attr);
            else t.el.setAttribute(t.attr, t.value);
        } catch (e) { /* 节点已卸载 */ }
    }
    CleanupState.touched = [];
    CleanupState.applied = false;
    CleanupState.status = { ads: 'off', reason: '样式与属性已还原' };
    return CleanupState.status;
}

function cleanupStartObserver() {
    if (CleanupState.observer || typeof MutationObserver !== 'function') return;
    if (!document.body) return;
    CleanupState.observer = new MutationObserver(() => {
        if (!CleanupState.enabled) return;
        // 广告位由 React 动态挂载：补打标记；站点重写 head 时把样式表补回
        cleanupMarkNodes();
        // 反拦截弹窗若在站点脚本之后才挂出，这里补一次原生关闭
        nxDismissAdblockNotices();
        if (CleanupState.applied) cleanupInjectedStyle();
    });
    CleanupState.observer.observe(document.body, { childList: true, subtree: true });
}

function cleanupStopObserver() {
    if (CleanupState.observer) { CleanupState.observer.disconnect(); CleanupState.observer = null; }
}

/**
 * 广告净化开关。与汉化总开关 State.enabled 完全无关。
 * @param {boolean} on
 * @returns {{ads:string, reason:string}}
 */
function setCleanupEnabled(on) {
    CleanupState.enabled = !!on;
    if (CleanupState.enabled) {
        if (document.body) { cleanupApply(); cleanupStartObserver(); }
        else document.addEventListener('DOMContentLoaded', () => {
            if (!CleanupState.enabled) return;
            cleanupApply(); cleanupStartObserver();
        }, { once: true });
    } else {
        cleanupStopObserver();
        cleanupRevert();
    }
    return CleanupState.status;
}

function cleanupStatus() {
    return {
        ads: CleanupState.status.ads,
        enabled: CleanupState.enabled,
        applied: CleanupState.applied,
        marked: CleanupState.touched.length,
        styleId: CLEANUP_STYLE_ID,
        reason: CleanupState.status.reason,
        needsReload: false,
    };
}

/* ------------------------------------------------------------------ 反拦截检测兼容 */

/* ---------------------------------------------------------------------------
 * 已取证的旧站检测 writer（源码原文见 docs/evidence/ads-and-detect-2026-11-18.md，
 * 动态函数名每次加载随机，因此按**源码形态**识别，不硬编码名字）：
 *
 *   window.blockingAds = false;
 *   function <随机名>(blocking = false) {
 *       window.blockingAds = blocking;              // ① 写全局
 *       const isBlocked = blocking;
 *       var currentStoredStatus = Cookies.get('ab'); // ② 读探测 cookie
 *       ... 计算 newStatus / expiry（now + mins*60）
 *       if (NexusConsent.get().preferences) {
 *           Cookies.set('ab', newStatus + '|' + expiry, { expires: days }); // ③ 写探测 cookie
 *       }
 *   }
 *   function areAdsBlocked(){ return window.blockingAds; }
 *
 * 已知事实（同账号同文件同一入口的 1 组 200 对照）：
 *   ab 不存在        -> SSR `download-speed="reduced"`
 *   ab=0|<exp>       -> SSR `download-speed="standard"`
 * 所以「让 writer 以 false 走一遍」是已批准、可载明的客户端兼容层。
 *
 * 只改 `window.blockingAds` 的 getter 没有用：writer 的局部参数 blocking / isBlocked
 * 仍然是 true，cookie 会被写成 1。必须沿真实 writer 处理：
 *   · 识别：函数源码同时含 window.blockingAds 赋值、Cookies.get('ab')、Cookies.set('ab')
 *   · 包装：收到 true 时改为调用原函数 false（保留原 expiry / consent / 写入分支、其余参数与 this）
 *   · 更新当前状态：调用已识别的原函数(false)，由原 NexusConsent 门禁决定是否真的写 cookie
 *
 * 随机 probe（/api/scripts/adsservice.js 的 `window.<token> = true`）：源码只说明「脚本已执行」，
 * **不**代表「判定为拦截」。本模块不设置、不删除、不改写任何 token，保持页面原样。
 * adShieldActive（灰度总开关）与新前端 React context 的 adsBlockedByUser 同样不改写。
 *
 * 不做：不整体 patch Cookies / fetch / XHR / 定时器，不伪造 Premium，不改 download-url /
 * download-speed DOM，不阻断任何请求。
 * --------------------------------------------------------------------------- */

/* 把 ab 写回「开启前读到的原值」。两种情形分开处理：
 *   · 开启时不存在（undefined）→ 删除该键（不续命、不留残留）
 *   · 开启时存在 → 原样写回原字符串（首段 0/1/2 与 expiry 都不变），expiry 取**原值自带的**
 *     时间戳；若原值已过期就按已过期写回（不延长期限），不做任何"续命"。
 * 只用站点自己的 Cookies 接口，不解析 document.cookie，不碰其它 cookie。 */
function detectRestoreAb(win, original) {
    let cookies = null;
    try { cookies = win.Cookies; } catch (e) { cookies = null; }
    if (!cookies || typeof cookies.set !== 'function') return 'skipped:no-cookies-api';
    if (original === undefined || original === null) {
        try {
            if (typeof cookies.remove === 'function') cookies.remove('ab');
            return 'removed';
        } catch (e) { return 'failed'; }
    }
    const text = String(original);
    const parts = text.split('|');
    // 只认 writer 产物的形态（数字|秒级时间戳）；其它形态一律原样写回也不再推断过期
    const expiryOk = parts.length === 2 && /^\d+$/.test(parts[1]);
    try {
        let current = null;
        try { current = cookies.get('ab'); } catch (e) { current = undefined; }
        if (current === text) return 'unchanged';
        const opts = expiryOk ? { expires: new Date(Number(parts[1]) * 1000) } : {};
        cookies.set('ab', text, opts);
        return 'restored';
    } catch (e) {
        return 'failed';
    }
}

const DETECT_WRITER_SOURCE = {
    flagWrite: /window\.blockingAds\s*=/,
    read: /Cookies\.get\(\s*['"]ab['"]\s*\)/,
    write: /Cookies\.set\(\s*['"]ab['"]\s*,/,
};

/* 识别窗口的上界：只在 document-start 之后的有限时间内轮询 + DOMContentLoaded/load 各查一次 */
const DETECT_SCAN_INTERVAL = 400;
const DETECT_SCAN_BUDGET = 20000;

const DetectState = {
    site: null,
    enabled: false,
    applied: false,
    /** @type {Array<{name:string, orig:Function, wrapped:Function}>} 已包装的 writer */
    writers: [],
    /** @type {Array<{obj:object, prop:string, desc:object|null}>} 已改写的 areAdsBlocked 等 */
    records: [],
    /** @type {Map<string, object>} 已识别但未被包装的函数（诊断用，不留改写） */
    seen: new Map(),
    /* 首次识别 writer 时读到的 ab 原值（仅这一个非凭据键，用站点自己的 Cookies 接口读） */
    originalAb: null,
    abRestore: 'untouched',
    timer: 0,
    scanStartedAt: 0,
    observer: null,
    status: {
        detect: 'idle', reason: '', writer: 'unknown', serverState: 'pending',
        failed: false, partial: false, error: '', needsReload: false,
    },
};

/* 页面主 realm：优先 unsafeWindow；直连页面 window 要求 document.defaultView === window */
function detectPageWindow() {
    try {
        if (typeof unsafeWindow !== 'undefined' && unsafeWindow && unsafeWindow.document) return unsafeWindow;
    } catch (e) { /* 未授权 unsafeWindow */ }
    try {
        const w = typeof window !== 'undefined' ? window : null;
        if (!w || !w.document) return null;
        if (w.document.defaultView === w) return w;
    } catch (e) { /* 跨 realm 访问抛错 */ }
    return null;
}

function snapshotDescriptor(obj, prop) {
    try { return Object.getOwnPropertyDescriptor(obj, prop) || null; } catch (e) { return null; }
}

function restoreDescriptor(obj, prop, desc) {
    try {
        if (desc) Object.defineProperty(obj, prop, desc);
        else delete obj[prop];
        return true;
    } catch (e) { return false; }
}

/* 源码形态识别：必须三条原文同时命中，且不是已经包装过的函数 */
function detectIsWriterFn(win, fn) {
    if (typeof fn !== 'function') return false;
    if (fn.__modszhWriter) return false;
    let src = '';
    try { src = Function.prototype.toString.call(fn); } catch (e) { return false; }
    if (src.indexOf('window.blockingAds') === -1) return false;
    if (!DETECT_WRITER_SOURCE.read.test(src)) return false;
    if (!DETECT_WRITER_SOURCE.write.test(src)) return false;
    // 只认窗口上挂着的函数（writer 是全局声明），排除原型/闭包里的同名形
    try {
        if (win[fn.name] !== fn) return false;
    } catch (e) { return false; }
    return true;
}

/* 广告检测参数固定为 false 的 wrapper：保留 this 与其余参数（writer 只有第一个参数是检测标志） */
function detectMakeWrapper(orig) {
    const wrapped = function (blocking) {
        const rest = Array.prototype.slice.call(arguments, 1);
        return orig.apply(this, [false].concat(rest));
    };
    wrapped.__modszhWriter = true;
    wrapped.__modszhOrig = orig;
    try {
        Object.defineProperty(wrapped, 'name', { value: orig.name, configurable: true });
    } catch (e) { /* name 只读：不影响识别（识别用 __modszhWriter 标记） */ }
    return wrapped;
}

function detectPatchProp(win, prop, value, kind) {
    const desc = snapshotDescriptor(win, prop);
    if (desc && desc.configurable === false) return { ok: false, reason: 'non-configurable:' + prop };
    try {
        Object.defineProperty(win, prop, {
            configurable: true,
            enumerable: desc ? !!desc.enumerable : true,
            get() { return value; },
            set() { /* 站点回写检测结果：吞掉，保持「未拦截」 */ },
        });
        DetectState.records.push({ obj: win, prop, desc, kind });
        return { ok: true };
    } catch (e) {
        return { ok: false, reason: prop + ':' + String((e && e.message) || e) };
    }
}

/* 有界识别：轮询 + DOMContentLoaded/load 各一次；超时即停，不留计时器 */
function detectStartScan() {
    if (detectStartScan.started) return;
    detectStartScan.started = true;
    DetectState.scanStartedAt = Date.now();
    /* 单一循环：每轮都尝试识别，直到命中（写状态并停）或超预算。
     * 命中前即使 status 被别处改写也不会漏扫 —— 只有 writers 非空才算完成。 */
    const tick = () => {
        DetectState.timer = 0;
        if (!DetectState.enabled) return;
        detectScanOnce();
        if (DetectState.writers.length) {
            detectStopScan();
            detectUpdateServerState();
            detectFinish();
            return;
        }
        if (Date.now() - DetectState.scanStartedAt > DETECT_SCAN_BUDGET) {
            detectStopScan();
            detectFinish();
            return;
        }
        DetectState.timer = setTimeout(tick, DETECT_SCAN_INTERVAL);
    };
    DetectState.timer = setTimeout(tick, 0);
    try {
        document.addEventListener('DOMContentLoaded', () => { if (DetectState.enabled) detectScanOnce(); }, { once: true });
        window.addEventListener('load', () => { if (DetectState.enabled) detectScanOnce(); }, { once: true });
    } catch (e) { /* document 不可用时只靠轮询 */ }
}

function detectStopScan() {
    if (DetectState.timer) { clearTimeout(DetectState.timer); DetectState.timer = 0; }
}

/* 扫描并包装：每命中一个 writer 就包装一次；不会重复包装（__modszhWriter 标记） */
function detectScanOnce() {
    const win = detectPageWindow();
    if (!win) return 0;
    let n = 0;
    let names = [];
    try { names = Object.getOwnPropertyNames(win); } catch (e) { return 0; }
    for (const name of names) {
        let fn;
        try { fn = win[name]; } catch (e) { continue; }
        if (!detectIsWriterFn(win, fn)) continue;
        try { win[name] = detectMakeWrapper(fn); } catch (e) { continue; }
        DetectState.writers.push({ name, orig: fn, wrapped: win[name] });
        DetectState.seen.set(name, { wrapped: true });
        if (DetectState.originalAb === null) {
            // 只读这一个非凭据键，用于关闭时按站点契约写回；不做任何解析
            try {
                const c = win.Cookies && typeof win.Cookies.get === 'function' ? win.Cookies.get('ab') : undefined;
                DetectState.originalAb = c === undefined ? undefined : c;
            } catch (e) { DetectState.originalAb = undefined; }
        }
        n++;
    }
    // 旧站的 areAdsBlocked 只读 window.blockingAds：一并改成恒 false（可逆）
    if (n || DetectState.writers.length) {
        let hasFn = false;
        try { hasFn = typeof win.areAdsBlocked === 'function' && !DetectState.records.some(r => r.prop === 'areAdsBlocked'); } catch (e) { hasFn = false; }
        if (hasFn) {
            let src = '';
            try { src = Function.prototype.toString.call(win.areAdsBlocked); } catch (e) { src = ''; }
            if (/window\.blockingAds/.test(src)) {
                const d = snapshotDescriptor(win, 'areAdsBlocked');
                if (d && d.configurable === false) {
                    // 不可配置就不尝试：不制造 partial，如实写进原因
                    DetectState.status.error = (DetectState.status.error ? DetectState.status.error + '; ' : '') +
                        'areAdsBlocked(non-configurable，未改写)';
                } else {
                    detectPatchProp(win, 'areAdsBlocked', function () { return false; }, 'areAdsBlocked');
                }
            }
        }
    }
    return n;
}

/* 让 writer 以 false 走一遍：由原函数自己的 NexusConsent 门禁决定是否写 ab。
 * 返回 serverState：pending（未拿到 cookie 偏好，未写）/ attempted（已调用）。 */
function detectUpdateServerState() {
    const win = detectPageWindow();
    if (!win || !DetectState.writers.length) return DetectState.status.serverState;
    const w = DetectState.writers[DetectState.writers.length - 1];
    try {
        // 调用**原函数**（不是 wrapper）并显式传 false：保持它自己的 expiry/consent/写入逻辑
        w.orig.call(win, false);
    } catch (e) {
        DetectState.status.error = 'writer-call:' + String((e && e.message) || e);
        return DetectState.status.serverState;
    }
    let consent = null;
    try {
        consent = win.NexusConsent && typeof win.NexusConsent.get === 'function' ? win.NexusConsent.get() : null;
    } catch (e) { consent = null; }
    if (consent && consent.preferences) {
        DetectState.status.serverState = 'attempted';
        DetectState.status.reason = 'writer(false) 已执行，ab 由站点 NexusConsent 门禁写入';
    } else {
        DetectState.status.serverState = 'pending';
        DetectState.status.reason = 'writer(false) 已执行，但未取得 cookie 偏好（NexusConsent 未就绪）→ 未写 ab';
    }
    return DetectState.status.serverState;
}

/* 一次性状态汇总：识别结果 / 是否接管 / serverState */
function detectFinish() {
    if (!DetectState.writers.length) {
        if (!DetectState.status.error) {
            DetectState.status = {
                detect: 'unsupported',
                reason: '未识别到已取证 writer（本页没有旧站检测脚本）',
                writer: 'none',
                serverState: 'unsupported',
                failed: false,
                partial: false,
                error: '',
                needsReload: false,
            };
        }
        return;
    }
    DetectState.applied = true;
    DetectState.status = {
        detect: 'on',
        reason: DetectState.status.reason || 'writer 已包装（检测参数固定 false）',
        writer: 'wrapped:' + DetectState.writers.map(w => w.name).join(','),
        serverState: DetectState.status.serverState || 'pending',
        failed: false,
        partial: !!DetectState.status.error,
        error: DetectState.status.error || '',
        // 已经渲染的 SSR 档位不会在本页面内改变：恢复需要 reload，本模块不改 DOM 伪装成功
        needsReload: true,
    };
}

/* 完全回滚：还原 writer 名称、areAdsBlocked 等描述符、停扫描 */
function detectRollbackAll() {
    const win = detectPageWindow();
    let failed = 0;
    if (win) {
        for (let i = DetectState.writers.length - 1; i >= 0; i--) {
            const w = DetectState.writers[i];
            try {
                const cur = win[w.name];
                if (cur === w.wrapped || (typeof cur === 'function' && cur.__modszhOrig === w.orig)) {
                    win[w.name] = w.orig;
                } else if (cur === w.orig) {
                    // 已经是原函数（页面自己覆盖回来了）：无需还原
                } else {
                    failed++;
                }
            } catch (e) { failed++; }
        }
    }
    for (let i = DetectState.records.length - 1; i >= 0; i--) {
        const r = DetectState.records[i];
        if (!restoreDescriptor(r.obj, r.prop, r.desc)) failed++;
    }
    DetectState.writers = [];
    DetectState.records = [];
    detectStopScan();
    // 按 writer 自己的契约把 ab 写回开启前读到的值（同一作用域、同一过期时间）
    let ab = 'skipped';
    if (win && DetectState.originalAb !== null) {
        try { ab = detectRestoreAb(win, DetectState.originalAb); } catch (e) { ab = 'failed'; }
    }
    DetectState.originalAb = null;
    DetectState.abRestore = ab;
    if (DetectState.observer) {
        try { DetectState.observer.disconnect(); } catch (e) { /* ignore */ }
        DetectState.observer = null;
    }
    DetectState.applied = false;
    return failed;
}

/* 开关排队：连续点击串行执行，关闭后不会被排队中的开启改回 */
let detectPending = Promise.resolve();

function setDetectCompatEnabled(on) {
    const next = !!on;
    detectPending = detectPending.then(() => detectToggleNow(next), () => detectToggleNow(next));
    return detectPending;
}

function detectToggleNow(on) {
    if (!on) {
        const had = DetectState.writers.length + DetectState.records.length;
        const failed = detectRollbackAll();
        detectStartScan.started = false;
        DetectState.enabled = false;
        DetectState.status = {
            detect: failed ? 'failed' : 'off',
            reason: had ? 'writer 已还原为原函数（' + had + ' 处）' : '未改写（关闭状态）',
            writer: had ? 'restored' : 'none',
            serverState: 'pending',
            failed: failed > 0,
            partial: failed > 0 && failed < had,
            error: failed ? failed + ' 处无法还原' : '',
            // 已写过的 ab 与已渲染的档位不在本页面内回滚
            needsReload: had > 0,
            ab: DetectState.abRestore || 'untouched',
        };
        return Promise.resolve(DetectState.status);
    }
    const win = detectPageWindow();
    if (!win) {
        DetectState.enabled = false;
        DetectState.status = {
            detect: 'unsupported', reason: 'no-page-window', writer: 'unknown', serverState: 'unsupported',
            failed: false, partial: false,
            error: '拿不到页面主 realm（需 @grant unsafeWindow 或直连页面 window）', needsReload: false,
        };
        return Promise.resolve(DetectState.status);
    }
    DetectState.enabled = true;
    DetectState.status = {
        detect: 'pending', reason: '等待旧站 writer 出现', writer: 'scanning', serverState: 'pending',
        failed: false, partial: false, error: '', needsReload: false,
    };
    // 同步先扫一次：writer 已经在 document-start 之后定义时立刻命中
    detectScanOnce();
    if (DetectState.writers.length) {
        detectUpdateServerState();
        detectFinish();
        return Promise.resolve(DetectState.status);
    }
    // 开启/重开都要重新计时（之前可能已经用掉过预算或残留 started 标记）
    detectStartScan.started = false;
    detectStartScan();
    return Promise.resolve(DetectState.status);
}

function detectCompatibilityStatus() {
    const st = DetectState.status;
    return {
        detect: st.detect,
        enabled: DetectState.enabled,
        applied: DetectState.applied,
        writer: st.writer,
        writers: DetectState.writers.length,
        ab: DetectState.abRestore || 'untouched',
        serverState: st.serverState,
        reason: st.reason,
        failed: !!st.failed,
        partial: !!st.partial,
        error: st.error || '',
        needsReload: !!st.needsReload,
    };
}

/* 页面卸载：撤掉包装并停扫描（BFCache 恢复时按当前开关重建） */
function detectHandlePageHide() {
    detectStopScan();
    if (DetectState.applied) detectRollbackAll();
}

/* 只有已取证的站点才允许跑检测兼容：不在任意域名扫描或写全局 */
function cleanupSiteAllowed() {
    const id = CleanupState.site && CleanupState.site.id;
    return id === 'nexus' || id === 'thunderstore';
}

/* ------------------------------------------------------------------ 启动 */

function cleanupBootDetectOnly() {
    if (!cleanupSiteAllowed()) {
        DetectState.status = {
            detect: 'unsupported', reason: 'site-not-supported', writer: 'none', serverState: 'unsupported',
            failed: false, partial: false, error: '', needsReload: false,
        };
        return;
    }
    // 默认：旧 Nexus 上开（用户本轮明确要检测处理）；其他站点默认关，由菜单打开
    const fallback = !!(DetectState.site && DetectState.site.id === 'nexus');
    try {
        if (cleanupStoreGet(DETECT_KEY, fallback)) {
            setDetectCompatEnabled(true).catch(() => { /* 失败已回滚，状态在 status 里 */ });
        }
    } catch (e) {
        DetectState.status = {
            detect: 'failed', reason: 'boot', writer: 'unknown', serverState: 'pending',
            failed: true, partial: false, error: String((e && e.message) || e), needsReload: false,
        };
        detectRollbackAll();
    }
}

function cleanupBoot(site) {
    CleanupState.site = site;
    DetectState.site = site;
    cleanupBootDetectOnly();
    /* 生命周期只挂一次：pagehide 撤掉全部改写与扫描；
     * pageshow.persisted（BFCache 恢复）时按当前开关重新应用。 */
    if (!cleanupBoot.lifecycle) {
        cleanupBoot.lifecycle = true;
        window.addEventListener('pagehide', () => {
            detectHandlePageHide();
            cleanupStopObserver();
            cleanupRevert();
        });
        window.addEventListener('pageshow', (ev) => {
            if (!ev || !ev.persisted) return;
            if (DetectState.enabled) setDetectCompatEnabled(true).catch(() => { });
            if (CleanupState.enabled) setCleanupEnabled(true);
        });
    }
    setCleanupEnabled(cleanupStoreGet(CLEANUP_KEY, true));
}
