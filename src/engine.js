/* =============================================================================
 * engine.js —— 文本驱动的界面中文化引擎
 *
 * 设计要点（与「只翻界面、不翻 UGC」的口径一致）：
 *   1. 按 hostname 选站点，按 pathname 选页型，合并 global + 页型 词条
 *   2. 遍历文本节点与白名单属性（placeholder / aria-label / title），
 *      命中字典或正则即替换
 *   3. 命中即停：译文本身不会再命中字典，因此重复扫描是幂等的，
 *      MutationObserver 不会被自身写入喂成死循环
 *   4. UGC 区域（描述、评论、代码、输入框）由站点 ignore 选择器整棵子树跳过
 *   5. 原文写入 WeakMap，支持一键还原
 * ========================================================================== */

const CONFIG = {
    MAX_LEN: 80,                                  // 默认正则长度门槛
    PATTERN_MAX_LEN: 240,                         // 动态界面模板专用上限
    ATTRS: ['placeholder', 'aria-label', 'title'], // 属性翻译白名单
    SKIP_TAGS: ['SCRIPT', 'STYLE', 'NOSCRIPT', 'CODE', 'PRE', 'KBD',
        'TEXTAREA', 'SVG', 'CANVAS', 'TEMPLATE', 'IFRAME'],
    /* 防抖窗口。可被 window 覆盖：时序测试要证明「首批翻译没等防抖」，
     * 若断言上限与被测量是同一个常量，机器一抖就误报。测试把它放大到 1000ms，
     * 再用远小于它的上限断言，余量才真实存在。 */
    DEBOUNCE: (() => {
        try {
            const v = Number(window.__MODS_ZH_DEBOUNCE_MS__);
            if (v >= 0) return v;
        } catch (e) { /* 无 window */ }
        return 80;
    })(),
    // 依赖「父容器完整文本」才能判定的条目：文本/属性就地改写时按最近的上下文容器补一次
    CONTEXT_SELECTOR: '.package-count, .result-count, .tabs-item, .page-header__heading, ' +
        '[class*="package-listing-sidebar__content"], .footer-copyright__footnote',
    CJK: /[\u4e00-\u9fff\u3040-\u30ff]/,
};

const State = {
    site: null,
    page: null,
    dict: new Map(),
    patterns: [],
    scoped: [],            // 页型上下文规则：只在该 DOM 上下文内查表（见 site.scoped）
    cache: new Map(),      // 原文 -> 译文（含 null，表示不翻）
    ignoreSelector: '',
    originals: new WeakMap(),     // 文本节点 -> 原文
    attrOriginals: new WeakMap(), // 元素 -> { 属性名: 原文 }，每个属性各自记录
    protectedNodes: new WeakSet(), // 动态名称文本节点（作者名等）：整节点不参与查表
    lastWritten: new WeakMap(),    // 文本节点 -> 本脚本最后写入的值（用于区分站点外写与自写）
    attrLastWritten: new WeakMap(), // 元素 -> { 属性名: 本脚本最后写入的值 }
    observer: null,
    /* 开放 shadow root：站点的一体化组件（<mod-download-modal> 这类 web component）把按钮
     * 文案画在自己的 shadow root 里，document 的 TreeWalker 看不到、document 级
     * MutationObserver 也收不到。这里只登记**能读到**的 open root，每个 root 一条记录：
     *   { ref: WeakRef<ShadowRoot>, obs: MutationObserver|null }
     * 观察器与被观察的 root 互相强引用，所以裁剪必须**连观察器一起断开**——只清 WeakRef
     * 会让 root 永远活着，弱引用也就永远裁不掉（v1.0.18 前的泄漏点，F1）。
     * closed root 读不到，脚本也不去猜。 */
    shadowRoots: [],
    handleRecords: null,
    timer: 0,
    enabled: true,
    writing: false,
    stats: { nodes: 0, attrs: 0 },
    bodyScanned: false,          // 解析期已整棵扫过 body：DOMContentLoaded 兜底不再重复扫描
};

/* ------------------------------------------------------------------ 词条装配 */

/* 页型上下文规则装配：site.scoped = [{ pages?, selector, exclude?, dict?, patterns? }]
 * 只装配当前页型声明的规则；dict 过滤掉空值与同值，patterns 沿用「完整锚定」约定。
 * 用途：同一串在不同 DOM 上下文里含义不同（分类标签 vs mod 标题、下拉枚举 vs UGC），
 * 上下文里才翻，出了上下文一个字节都不动。 */
function buildScopedRules(site, page) {
    const rules = [];
    for (const rule of site.scoped || []) {
        if (!rule || !rule.selector) continue;
        // pages: 'all' 表示站点级组件（横幅等）在所有页型生效；数组则按页型精确装配
        if (rule.pages && rule.pages !== 'all' && rule.pages.indexOf(page) === -1) continue;
        /* 与全局词库不同，上下文规则里的「同值键」必须保留：Thunderstore 的分区/分类里
         * Developer Tools、DataBlocks (MTFO)、BepInEx 这类品牌名译文就是原文本身，
         * 但它们在筛选组里**不能**再被别的规则或 UGC 处理影响；
         * 保留后 lookupScoped 命中即返回同值，translateTextNode 的 hit === key 分支会原样跳过。 */
        const dict = new Map();
        const source = rule.dict || {};
        for (const key of Object.keys(source)) {
            const val = source[key];
            if (typeof val === 'string' && val) dict.set(key, val);
        }
        rules.push({
            selector: rule.selector,
            exclude: rule.exclude || '',
            allow: rule.allow || '',
            // include：可选的上下文标题锚点。同一种容器（如 Thunderstore 的 <details>）
            // 承载多组枚举（Sections / Categories），光靠容器选择器分不开；只有容器内存在
            // 与 include 完全一致的标题元素时才启用本条规则，避免同名串跨组误翻。
            include: rule.include || '',
            dict,
            patterns: rule.patterns || [],
            // rawPatterns：按**原始文本**匹配（不归一化空白），用于"固定前缀 + 用户输入值"这类
            // 必须逐字节保留值的内容（如已选筛选 chip 的 "Title: <用户输入>"）。
            rawPatterns: rule.rawPatterns || [],
        });
    }
    return rules;
}

function buildDict(site, page) {
    const dict = new Map();
    // 站点可声明 alias：{ 页型: 共享页型 }，例如 Thunderstore 的作者列表页
    // 复用社区页的列表 UI 词条。共享页型先铺，本页型后铺，本页型优先。
    const alias = site.alias && site.alias[page];
    const groups = alias && site.dict[alias]
        ? [site.dict.global, site.dict[alias], site.dict[page]]
        : [site.dict.global, site.dict[page]];
    for (const group of groups) {
        if (!group) continue;
        for (const key of Object.keys(group)) {
            const val = group[key];
            if (typeof val === 'string' && val && val !== key) dict.set(key, val);
        }
    }
    State.dict = dict;
    State.patterns = site.patterns || [];
    State.scoped = buildScopedRules(site, page);
    State.cache.clear();
    // 页型级 ignore：只在某些页型成立的忽略选择器（Thunderstore 面包屑末段在
    // author/package/community 是动态名称，在社区总览/上传/工具页却是固定 UI）。
    // 与 alias 一样按页型装配，换页型时重建，保证不漏配也不残留。
    const pageIgnore = (site.ignorePages && site.ignorePages[page]) || '';
    State.ignoreSelector = [site.ignore, pageIgnore].filter(Boolean).join(',');
}

function detectSite() {
    const host = location.hostname;
    // 调试用：docs/demo/ 下的本地复现页没有真实域名，可用 window.__MODS_ZH_FORCE_SITE__ 指定站点 id
    const forced = (typeof window !== 'undefined' && window.__MODS_ZH_FORCE_SITE__) || '';
    for (const site of SITES) {
        if (forced && site.id === forced) return site;
        if (site.match.test(host)) return site;
    }
    return null;
}

function currentPage(site) {
    const forced = (typeof window !== 'undefined' && window.__MODS_ZH_FORCE_PAGE__) || '';
    return forced || site.detect(location.pathname, location.hostname);
}

/* ------------------------------------------------------------------ 文本翻译 */

function normalize(text) {
    return text.replace(/\s+/g, ' ').trim();
}

/**
 * 查表：精确命中优先，其次正则。
 * @param {string} key 归一化后的原文
 * @returns {string|null} 译文；无命中返回 null
 */
function lookup(key) {
    if (State.cache.has(key)) return State.cache.get(key);
    if (CONFIG.CJK.test(key)) { State.cache.set(key, null); return null; } // 已是中日文
    if (/^[\s\d.,:%+\-/()（）]+$/.test(key)) { State.cache.set(key, null); return null; } // 纯数字符号

    let result = null;
    if (State.dict.has(key)) {
        // 精确白名单允许长帮助句；动态正则须完整锚定并受长度上限约束。
        result = State.dict.get(key);
    } else if (key.length <= CONFIG.MAX_LEN ||
        (State.site && State.site.id === 'thunderstore' && key.length <= CONFIG.PATTERN_MAX_LEN)) {
        for (const [re, to] of State.patterns) {
            if (!re.test(key)) continue;
            const out = typeof to === 'function' ? key.replace(re, to) : key.replace(re, to);
            if (out && out !== key) { result = out; break; }
        }
    }
    State.cache.set(key, result);
    return result;
}

/**
 * 上下文 raw 规则：与 lookupScoped 同样是"只在 rule.selector 子树内"，但直接匹配
 * 文本节点的原始值（nodeValue），不做空白归一化、不做 CJK/纯符号跳过。
 * 用于固定前缀 + 动态值同节点、且值必须逐字节保留的场景（chip 的 "Title: <用户输入>"）。
 * 替换一律走函数形式，值里的 $1 / $& / $` 不会被 String.replace 当替换模式解释。
 * @returns {boolean} 是否已改写该节点
 */
/* 站点在原地改写同一节点（筛选条件变化、SPA 局部刷新）时，nodeValue/属性值会变成新的站点原文。
 * MutationObserver 的回调是异步的（微任务之后才到），State.writing 那时早已复位，
 * 因此不能靠同步标记区分「自写」和「站点外写」；这里用 lastWritten 记录本脚本最后写入的值：
 *   · 当前值 == lastWritten  -> 是自写（或未被改写），保持原原文不动；
 *   · 当前值 != lastWritten  -> 站点外写，把原文更新为站点当前值，避免关闭开关回滚旧值。
 * WeakMap 不持有节点，节点被销毁后自动释放。 */
function refreshOriginal(node, raw) {
    const written = State.lastWritten.get(node);
    if (written !== undefined) {
        if (written === raw) return;                 // 自写：原文不动
        State.originals.set(node, raw);              // 站点在开启状态下改写
        State.lastWritten.delete(node);
        return;
    }
    // lastWritten 缺失有两种来源：① 从没写过；② 上一次关闭时还原过并清掉了记录。
    // 无论哪种，只要当前值与已记录原文不同，就是站点在关闭期间改写了该节点，
    // 原文必须跟进——否则再次关闭会复活过期值。
    if (State.originals.has(node) && State.originals.get(node) !== raw) {
        State.originals.set(node, raw);
    }
}

function translateScopedRaw(node, el) {
    if (!State.scoped.length || !el || typeof el.closest !== 'function') return false;
    const raw = node.nodeValue;
    if (!raw) return false;
    refreshOriginal(node, raw);
    for (const rule of State.scoped) {
        if (!rule.rawPatterns.length) continue;
        let host = null;
        try { host = el.closest(rule.selector); } catch (e) { host = null; }
        if (!host) continue;
        if (rule.exclude) {
            let blocked = false;
            try { blocked = !!el.closest(rule.exclude); } catch (e) { blocked = false; }
            if (blocked) continue;
        }
        if (rule.include && !scopedIncludeHit(host, rule.include)) continue;
        /* 与 lookupScoped 同口径：落在 ignore 区时必须被 allow 点名，硬 UGC 永远优先。
         * 硬 UGC 判定放在 allow 之前——allow 不能穿透 UGC，这是全仓一致的原则。 */
        if (isIgnored(el)) {
            if (!rule.allow) continue;
            if (siteHardUgcHit(el)) continue;
            let ok = false;
            try { ok = !!el.closest(rule.allow); } catch (e) { ok = false; }
            if (!ok) continue;
        }
        for (const [re, to] of rule.rawPatterns) {
            if (!re.test(raw)) continue;
            const out = raw.replace(re, to);
            if (!out || out === raw) continue;
            if (!State.originals.has(node)) State.originals.set(node, raw);
            State.writing = true;
            node.nodeValue = out;
            State.writing = false;
            State.lastWritten.set(node, out);
            State.stats.nodes++;
            return true;
        }
    }
    return false;
}

/* include 锚点：宿主容器内必须有一个元素，其 aria-label（若有）或归一化文本
 * 与 rule.include 完全一致（Thunderstore 的 <summary class="collapsible__header">Sections</summary>）。
 * 找不到就不启用该规则——分区（Sections）与分类（Categories）共用同一层 <details>。
 * host 取自 closest(rule.selector)：普通场景返回第二个参数元素本身，
 * 因此这里按 Element 处理（querySelectorAll 必须有）。 */
const INCLUDED_ANCHOR = 'summary, [aria-label], h1, h2, h3, h4, legend, .collapsible__header, .modal__title, .modal-title';
/* 锚点的中英双态：include 写英文，但锚点标题本身会被**本条规则**翻译
 * （Manage Package → 管理模组，Sections → 分区）。scopedIncludeHit 已优先比对原文，
 * 这里再把译文登记一遍，保证标题先被写、原文丢失（或站点复写译文）时锚点依然成立。 */
const INCLUDE_TARGETS = [
    ['Sections', '分区'],
    ['Categories', '分类'],
    ['Other filters', '其他筛选'],
    ['Manage Package', '管理模组'],
];
/* 结构性锚点：容器自身就是稳定的 DOM 语义，没有可见标题可对照。
 *   CardPackageTags —— 卡片分类徽标容器（链接里带 includedCategories=<uuid>） */
const STRUCTURAL_INCLUDE = {
    CardPackageTags: (host) => !!host.querySelector && !!host.querySelector('a[href*="includedCategories="]'),
};
/* 锚点文本先看**本脚本记录过的原文**（State.originals），再看当前文本：
 * 标题本身也会被翻译（Sections → 分区），而逐节点扫描时锚点往往已经写过一遍，
 * 只看 textContent 会让二次扫描误判「找不到锚点」而丢规则。 */
function scopedIncludeHit(host, include) {
    if (!host || typeof host.querySelectorAll !== 'function') return false;
    if (STRUCTURAL_INCLUDE[include]) return STRUCTURAL_INCLUDE[include](host);
    const wanted = [include];
    for (const [en, zh] of INCLUDE_TARGETS) {
        if (include === en && zh !== en) { wanted.push(zh); break; }
    }
    const nodes = host.querySelectorAll(INCLUDED_ANCHOR);
    for (const node of nodes) {
        const aria = node.getAttribute && node.getAttribute('aria-label');
        const texts = [aria, node.textContent];
        const walker = node.nodeType === 1 && node.ownerDocument
            ? node.ownerDocument.createTreeWalker(node, 4 /* SHOW_TEXT */, null)
            : null;
        if (walker) {
            let n = walker.nextNode();
            while (n) { if (State.originals.has(n)) texts.push(State.originals.get(n)); n = walker.nextNode(); }
        }
        for (const raw of texts) {
            if (!raw) continue;
            const text = raw.replace(/\s+/g, ' ').trim();
            if (wanted.indexOf(text) !== -1) return true;
        }
    }
    return false;
}

/**
 * 页型上下文查表：只有当 rule.selector 命中 el 的祖先子树时才生效，命中即停。
 * 结果依赖上下文，因此不写 State.cache（缓存是「原文 -> 译文」的全局单值）。
 * allow：可选「放行选择器」。站点 ignore 把整个 /games/ 链接族保护起来后，
 * 固定导航/页脚里的同 href 链接也会被一起吞掉；规则声明 allow 时，命中 allow 的元素
 * 允许绕过 ignore（只用于这条规则自己的 selector 子树，ignore 本身不做任何删改）。
 * @param {Element|null} el 文本节点的父元素 / 属性宿主
 * @param {string} key 归一化后的原文
 * @param {boolean} mayIgnore 该节点是否已在 ignore 区（true 时只认带 allow 的规则）
 * @returns {string|null} 译文；无命中返回 null
 */
function lookupScoped(el, key, mayIgnore) {
    if (!State.scoped.length || !el || typeof el.closest !== 'function') return null;
    for (const rule of State.scoped) {
        let host = null;
        try { host = el.closest(rule.selector); } catch (e) { host = null; }
        if (!host) continue;
        if (mayIgnore) {
            if (!rule.allow) continue;
            // 硬 UGC（嵌套在容器里的 UGC 结构）永远优先：任何 allow 都不能穿过它
            if (siteHardUgcHit(el)) continue;
            let ok = false;
            try { ok = !!el.closest(rule.allow); } catch (e) { ok = false; }
            if (!ok) continue;
        }
        if (rule.exclude) {
            let blocked = false;
            try { blocked = !!el.closest(rule.exclude); } catch (e) { blocked = false; }
            if (blocked) continue;
        }
        if (rule.include && !scopedIncludeHit(host, rule.include)) continue;
        if (rule.dict.has(key)) return rule.dict.get(key);
        for (const [re, to] of rule.patterns) {
            if (!re.test(key)) continue;
            const out = key.replace(re, to);
            if (out && out !== key) return out;
        }
    }
    return null;
}

/* shadow 边界之上的宿主：el 若在开放 shadow root 里，ignore / SKIP_TAGS / contenteditable
 * 的判定还必须沿 root.host 往上问一层 —— closest() 只在自己的树里找，穿不过边界。
 * 这是「组件里能翻，但卡片/描述里的组件照样不翻」的唯一依据。 */
function shadowHostIgnored(el) {
    let node = el;
    for (let guard = 0; node && guard < 32; guard++) {
        let root = null;
        try { root = node.getRootNode ? node.getRootNode() : null; } catch (e) { root = null; }
        if (!root || root.nodeType !== 11 || !root.host) return false;
        const host = root.host;
        if (State.ignoreSelector && typeof host.closest === 'function') {
            try { if (host.closest(State.ignoreSelector)) return true; } catch (e) { /* 非法选择器 */ }
        }
        if (host.isContentEditable) return true;
        if (CONFIG.SKIP_TAGS.indexOf(host.tagName) !== -1) return true;
        node = host;
    }
    return false;
}

function isIgnored(el) {
    if (!el) return true;
    if (State.ignoreSelector) {
        try {
            if (el.closest(State.ignoreSelector)) return true;
        } catch (e) { /* 选择器非法时忽略该层保护 */ }
    }
    if (el.isContentEditable) return true;
    if (CONFIG.SKIP_TAGS.indexOf(el.tagName) !== -1) return true;
    if (shadowHostIgnored(el)) return true;
    return false;
}

/* 硬 UGC：这些结构无论在哪个固定 UI 容器里都保持原文。
 * 与站点 ignore 的区别：ignore 是「默认不翻」，allow 可以在已取证的固定容器里放行；
 * 硬 UGC 则**不可被 allow 穿透**（模组标题、作者链接、描述正文、文件名、代码）。
 * 由站点声明 site.hardUgc；未声明时为空（不影响任何既有站点行为）。 */
function siteHardUgcSelector() {
    return (State.site && State.site.hardUgc) || '';
}

function siteHardUgcHit(el) {
    const sel = siteHardUgcSelector();
    if (!sel || !el || typeof el.closest !== 'function') return false;
    try { return !!el.closest(sel); } catch (e) { return false; }
}

/* 站点声明 site.skipPages：该页型不是 HTML 文档（JSON 接口、下载流、静态资源），
 * 一律不启动引擎。用途是「@match 放宽到整个一方域名」之后仍不碰接口/下载/资源：
 * 只看 pathname 判定，不读 DOM、不改任何状态。 */

/* 内容类型兜底：@match 一旦覆盖到整个一方域名，非 HTML 文档（JSON 接口、图片、下载流）
 * 即使 URL 长得像页面也不能启动。document.contentType 在 document-start 就可用；
 * 取不到时（老引擎/特殊环境）返回 true，退回纯 pathname 判定。 */
function documentIsHtml() {
    let type = '';
    try { type = String(document.contentType || '').toLowerCase(); } catch (e) { type = ''; }
    if (!type) return true;
    return type.indexOf('html') !== -1 || type.indexOf('xml') !== -1;
}
function siteSkipPage(site, page) {
    if (!site || !site.skipPages) return false;
    return site.skipPages.indexOf(page) !== -1;
}

/* 所有带 allow 的上下文规则的放行选择器并集：文本节点是否落在「被显式放行的固定 UI」里。
 * 没有规则声明 allow 时返回空串，closest('') 会抛错，调用处按 try/catch 处理为不放行。 */
function scopedAllowSelector() {
    const list = [];
    for (const rule of State.scoped) if (rule.allow) list.push(rule.allow);
    return list.join(',');
}

function translateTextNode(node) {
    // 动态名称（作者/团队名）节点整节点跳过：名称可能正好等于某条界面词条
    if (State.protectedNodes.has(node)) return false;
    const raw = node.nodeValue;
    if (!raw) return false;
    // 站点外写（同一节点被改成新内容）时先刷新原文，再按新内容查表
    refreshOriginal(node, raw);
    const key = normalize(raw);
    if (!key) return false;

    const parent = node.parentElement;
    /* 硬闸：SKIP_TAGS（textarea / pre / code / kbd …）与可编辑区里的**文本节点**永不翻译。
     * 这些标签是用户输入区或代码区，站点规则里的 allow 只用于属性通道（例如讨论区
     * placeholder），不能把它变成「文本也能改」的通行证——否则某条规则写了
     * allow: 'textarea' 就会让全局 allow 并集覆盖所有 textarea，用户正在输入的草稿
     * 一旦与词库同形就被改写（v1.0.16 code review B2）。属性通道在 scanRoot 里单独
     * 走 textareaAllowHit，不受这里影响。 */
    if (parent && (parent.isContentEditable || CONFIG.SKIP_TAGS.indexOf(parent.tagName) !== -1)) return false;
    /* 上下文 raw 规则（固定前缀 + 需逐字节保留的值）优先。
     * ignore 区不再一律拒绝：与 lookupScoped 的 mayIgnore 分支保持同一口径——
     * 只有被该规则 allow 精确点名、且不在硬 UGC 里的节点才放行。否则像「依赖卡片
     * 的时间节点在 a[href*="/m/"] 卡片锚点内」这种情形，raw 规则会永远够不着，
     * allow 成了死配置（卡片上的 Updated / ago 会一直显示英文）。 */
    if (translateScopedRaw(node, parent)) return true;
    /* 顺序：上下文规则优先、全局词库兜底。同一串在固定 UI 容器里可能是站点枚举
     * （Thunderstore 分类 Cards → 卡牌），在别处是同形的展示控件 header（Cards → 卡片）；
     * 反过来先查全局字典会把枚举吃掉，前面的 scoped 规则就形同虚设。 */
    // ignore 区（导航/页脚被整族保护的 /games/ 链接）：只认规则显式放行的那一层
    const ignored = isIgnored(parent);
    let hit = lookupScoped(parent, key, ignored);
    if (!hit && !ignored) hit = lookup(key);
    let authorPrefix = false;

    // Thunderstore 的卡片常把静态 "by" 前缀包在 author 容器里；
    // 保留作者链接原文，只翻前缀，避免 ignore 规则连 UI 一起吞掉。
    if (State.site && State.site.id === 'thunderstore' && parent) {
        let authorContainer = null;
        try { authorContainer = parent.closest('[class*="author"],[class*="Author"]'); } catch (e) { /* ignore */ }
        if (authorContainer) {
            let authorLink = null;
            try { authorLink = parent.closest('a'); } catch (e) { /* ignore */ }
            if (authorLink) return false;
            const prefix = raw.match(/^(\s*)by(?=\s|$)/i);
            if (!prefix) return false;
            hit = prefix[1] + '作者' + raw.slice(prefix[0].length);
            authorPrefix = true;
        }
    }

    /* 这里已经覆盖「原文即译文」的全部情形（code review N10：原先下面还有一行
     * `if (State.scoped.length && hit === key) return false;` 永远不可达——
     * 非 authorPrefix 的 hit===key 在这里就被挡下，authorPrefix 的 hit 恒含「作者」
     * 不可能等于 key，已删除以免误以为它承担了该语义）。 */
    if (!hit || (!authorPrefix && hit === key)) return false;
    // 硬 UGC 无论是否在放行容器里都保持原文
    if (siteHardUgcHit(parent)) return false;
    // 放行只对带 allow 的上下文规则成立；其他情况仍按原 ignore 口径拒绝
    if (isIgnored(parent) && !authorPrefix) {
        let allowed = false;
        try { allowed = !!parent && !!parent.closest(scopedAllowSelector()); } catch (e) { allowed = false; }
        if (!allowed) return false;
    }

    if (!State.originals.has(node)) State.originals.set(node, raw);
    const lead = raw.match(/^\s*/)[0];
    const trail = raw.match(/\s*$/)[0];
    const next = authorPrefix ? hit : lead + hit + trail;
    State.writing = true;
    node.nodeValue = next;
    State.writing = false;
    State.lastWritten.set(node, next);
    State.stats.nodes++;
    return true;
}

function translateAttributes(el) {
    let changed = false;
    for (const attr of CONFIG.ATTRS) {
        const raw = el.getAttribute(attr);
        if (!raw) continue;
        // 同一元素的 placeholder / aria-label / title 各自记原文，还原时才不会互相覆盖
        let record = State.attrOriginals.get(el);
        if (!record) { record = {}; State.attrOriginals.set(el, record); }
        let written = State.attrLastWritten.get(el);
        if (!written) { written = {}; State.attrLastWritten.set(el, written); }
        // 站点原地改写该属性：原文换成站点当前值。这一句必须放在"是否需要翻译"之前——
        // 站点改成的新值可能压根没有词条，此时若不更新原文，关闭开关会把它冲回旧值。
        if (attr in written) {
            if (written[attr] !== raw) {
                record[attr] = raw;
                delete written[attr];
            }
        } else if ((attr in record) && record[attr] !== raw) {
            // 关闭期间站点改写：记录里还是上一次的原文，同样要跟进
            record[attr] = raw;
        }
        const key = normalize(raw);
        if (!key) continue;
        /* 硬 UGC 先行（code review N9）：文本通道在改写前无条件判 siteHardUgcHit，
         * 属性通道原本完全没有这一层——站点硬 UGC 元素上的 title / aria-label
         * （例如卡片标题链接）会被词库命中改写。这里与文本通道同口径挡下。 */
        if (siteHardUgcHit(el)) continue;
        /* 顺序与文本通道一致：上下文规则优先、全局兜底（原先反着写）。 */
        const hit = lookupScoped(el, key, false) || lookup(key);
        if (!hit || hit === key) continue;
        // Also honor ignore selectors on the attribute host itself, without suppressing textarea placeholders.
        if ((isIgnored(el) && el.tagName !== 'TEXTAREA') || isIgnored(el.parentElement)) continue;
        if (!(attr in record)) record[attr] = raw;
        el.setAttribute(attr, hit);
        written[attr] = hit;
        changed = true;
        State.stats.attrs++;
    }
    return changed;
}

/* 页头「固定前缀 + 动态名称」：Thunderstore 的真实形态是
 *   <h1 class="… page-header__heading">Mods uploaded by <!-- -->Misc</h1>
 * React 注释把前缀和作者/团队名拆成两个文本节点，而名称可能正好等于某条界面词条
 * （Misc / Tools / All / Libraries / Cards / View / Deprecated …），整节点查表会被误翻成“杂项”。
 * 这里只改前缀文本节点，同一页头里其余文本节点标记为受保护，名称一个字节都不动；
 * 单文本节点形态同理（只替换其中的前缀片段）。站点用 namePrefixes 声明规则。
 */
function translateHeaderNamePrefix(root) {
    const rules = (State.site && State.site.namePrefixes) || [];
    if (!rules.length || !root || !root.querySelectorAll) return;
    const doc = root.ownerDocument || root;

    for (const rule of rules) {
        const targets = [];
        if (root.matches && root.matches(rule.selector)) targets.push(root);
        for (const el of root.querySelectorAll(rule.selector)) targets.push(el);

        for (const el of targets) {
            if (!rule.re.test(normalize(el.textContent || ''))) continue;

            const walker = doc.createTreeWalker(el, 4 /* NodeFilter.SHOW_TEXT */, null);
            const nodes = [];
            let node = walker.nextNode();
            while (node) { nodes.push(node); node = walker.nextNode(); }

            let prefixNode = null;
            for (const textNode of nodes) {
                const raw = textNode.nodeValue || '';
                const at = raw.indexOf(rule.from);
                if (at === -1) continue;
                const value = raw.slice(0, at) + rule.to + raw.slice(at + rule.from.length);
                if (!State.originals.has(textNode)) State.originals.set(textNode, raw);
                State.writing = true;
                textNode.nodeValue = value;
                State.writing = false;
                State.lastWritten.set(textNode, value);
                State.stats.nodes++;
                prefixNode = textNode;
                break;
            }

            // 前缀之外的一切都是动态名称，整节点受保护（含重复扫描时的幂等路径）
            for (const textNode of nodes) {
                if (textNode !== prefixNode) State.protectedNodes.add(textNode);
            }
        }
    }
}

/* 统计文案常由数字节点和 React 注释拆开的文本组成。
 * 只在完整计数容器匹配时翻译分隔词，保留数字及其 DOM 结构。 */
/* 增量翻译的候选集合：root 自身 + 子孙元素。
 * scanRoot 的 querySelectorAll 不含 root 自己，而动态插入的节点往往就是「容器/控件本身」
 * （p.package-count 的一个计数节点、带 aria-label 的按钮），漏掉 root 会永远翻不到。 */
function elementDescendants(root) {
    const out = [];
    if (root && root.nodeType === 1) out.push(root);
    if (root && root.querySelectorAll) {
        for (const el of root.querySelectorAll('*')) out.push(el);
    }
    return out;
}

/* ------------------------------------------------------------------ 开放 shadow DOM */

/* root 之下（含 root 自己）所有**开放** shadow root。
 * closed root 的 el.shadowRoot 是 null，读不到就不碰——脚本不改站点的封装语义。 */
function shadowRootsUnder(root) {
    const out = [];
    if (!root) return out;
    if (root.nodeType === 11 && root.host) out.push(root);
    if (!root.querySelectorAll) return out;
    let list = [];
    try { list = root.querySelectorAll('*'); } catch (e) { list = []; }
    for (const el of list) {
        let sr = null;
        try { sr = el.shadowRoot; } catch (e) { sr = null; }
        if (sr) out.push(sr);
    }
    return out;
}

/* shadow root 的观察器与 document 级共用一个回调：节点在 shadow 树里，
 * translateSubtree 只按节点自身判定，不需要知道树在哪。 */
function observeShadowRoot(sr) {
    if (!sr || !State.handleRecords) return null;
    try {
        const obs = new MutationObserver(State.handleRecords);
        obs.observe(sr, {
            childList: true,
            subtree: true,
            characterData: true,
            attributes: true,
            attributeFilter: CONFIG.ATTRS,
        });
        return obs;
    } catch (e) { return null; } /* 老引擎不支持 shadow root 观察：退化为下一批全量扫描 */
}

/* 同时观察的开放 root 上限。SPA 里组件会反复挂载/卸载，登记表必须有界：
 * 超过上限时先淘汰**宿主已脱离文档**的记录，再从最旧的开始断开。 */
const SHADOW_ROOT_LIMIT = 24;

/* 一条登记是否还值得留着：root 没被回收，且它的宿主仍在文档里。
 * `host.isConnected` 是父会话复核补的一层——只靠 WeakRef 的话，组件被摘掉后
 * 观察器仍挂在它身上，直到 GC 才可能释放；文档里已经不显示的 root 没有继续翻译的意义。 */
function shadowRecordRoot(rec) {
    const sr = rec.ref.deref();
    if (!sr) return null;
    const host = sr.host;
    if (host && host.isConnected === false) return null;   // 宿主已卸载：断开观察器并丢弃
    return sr;
}

/* 裁剪登记表：**失效的 root 连观察器一起断开**再丢记录。
 * 这是 F1 的修正点——观察器强引用被观察的 root，只过滤 WeakRef 的话 root 会被观察器钉住，
 * 永远不回收，观察器数组也就只增不减。 */
function pruneShadowRoots() {
    if (!State.shadowRoots.length) return;
    const alive = [];
    for (const rec of State.shadowRoots) {
        if (shadowRecordRoot(rec)) { alive.push(rec); continue; }
        if (rec.obs) { try { rec.obs.disconnect(); } catch (e) { /* 已断开 */ } }
        rec.obs = null;
    }
    while (alive.length > SHADOW_ROOT_LIMIT) {
        const rec = alive.shift();
        if (rec.obs) { try { rec.obs.disconnect(); } catch (e) { /* 已断开 */ } }
        rec.obs = null;
    }
    State.shadowRoots = alive;
}

/* 登记 + 扫描一个 shadow root。同一 root 只登记一次（按 WeakRef 去重）。 */
function trackShadowRoot(sr) {
    if (!sr) return;
    pruneShadowRoots();
    for (const rec of State.shadowRoots) if (rec.ref.deref() === sr) return;
    State.shadowRoots.push({ ref: new WeakRef(sr), obs: observeShadowRoot(sr) });
    if (State.shadowRoots.length > SHADOW_ROOT_LIMIT) pruneShadowRoots();
}

function scanShadowRoot(sr) {
    if (!sr || !sr.ownerDocument) return;
    const walker = sr.ownerDocument.createTreeWalker(sr, 4 /* SHOW_TEXT */, null);
    let node = walker.nextNode();
    while (node) {
        translateTextNode(node);
        node = walker.nextNode();
    }
    const sel = CONFIG.ATTRS.map(a => '[' + a + ']').join(',');
    let els = [];
    try { els = sr.querySelectorAll(sel); } catch (e) { els = []; }
    for (const el of els) translateAttributes(el);
    translateSplitNavAction(sr);
}

/* 站点导航里「大写动词 + <strong> 名词」被拆成两个文本节点的动作标签：
 *   <a href="…"><div class="section-content"><i class="material-icons">cloud_upload</i>
 *     <span>UPLOAD A <strong>MOD</strong></span></div></a>
 * 逐节点翻译只能看到 "UPLOAD A"，整串永远拼不出来。判定全部按**结构**做，不按文本泛扫
 * （F2：上轮版本直接扫全站 span，作者正文里偶发的同形句子会被改）：
 *   ① span 唯一子元素是 <strong>，动词节点归一化后是全大写 UPLOAD A / UPLOAD AN / ADD A，
 *      strong 文本是 MOD / IMAGE / VIDEO 三者之一；
 *   ② span 必须落在 <a href> 里，且该链接的可见文案（剔除图标字形文本后）就等于这句动作标签；
 *   ③ 链接还必须落在已经取证的范围内：站方页头/导航地标、带 .section-content 的组件宿主、
 *      或已确认的上传/视频动作落点。
 * 中文语序直接黏合：「上传模组」而不是「上传 模组」。 */
const SPLIT_ACTION_VERBS = { 'UPLOAD A': '上传', 'UPLOAD AN': '上传', 'ADD A': '添加' };
const SPLIT_ACTION_NOUNS = { 'MOD': '模组', 'IMAGE': '图片', 'VIDEO': '视频' };

/* 锚点的可见文案（**去掉图标字形的连字文本**）：真实结构里
 *   <a href="…"><i class="material-icons">cloud_upload</i><span>UPLOAD A <strong>MOD</strong></span></a>
 * 的 textContent 是 "cloud_uploadUPLOAD A MOD"，与 span 的文本永远不相等，
 * 因此按「文本节点逐个收集、跳过图标元素」比对。 */
function anchorLabelText(anchor) {
    let out = '';
    let walker = null;
    try { walker = anchor.ownerDocument.createTreeWalker(anchor, 4 /* SHOW_TEXT */, null); } catch (e) { return ''; }
    let n = walker.nextNode();
    while (n) {
        const parent = n.parentElement;
        let icon = null;
        try { icon = parent && parent.closest('i, [class*="material-icons"], [class*="material-symbols"]'); } catch (e) { icon = null; }
        if (!icon) out += n.nodeValue || '';
        n = walker.nextNode();
    }
    return normalize(out);
}

/* 已确认的动作落点（站方固定目标，不靠文案）：站方页头的上传入口、模组视频添加 */
const SPLIT_ACTION_HREF = /^(?:https?:\/\/next\.nexusmods\.com(?:[/:?#]|$))|\/upload(?:\/|$|[?#])|\/videos\/add(?:\/|$|[?#])/i;

function splitActionAnchor(span) {
    let anchor = null;
    try { anchor = span.closest('a[href]'); } catch (e) { anchor = null; }
    if (!anchor) return null;
    /* 范围：只认三处已取证的容器——站方页头/导航地标、带 .section-content 的组件宿主、
     * 已确认的上传/视频动作落点。别处的 span 即便长成同一形状也不进这条通道。 */
    let inScope = false;
    try { inScope = !!anchor.closest('nav, header, [role="navigation"], [role="banner"], [data-nav-group]'); } catch (e) { inScope = false; }
    if (!inScope) { try { inScope = !!anchor.querySelector('.section-content'); } catch (e) { inScope = false; } }
    if (!inScope) inScope = SPLIT_ACTION_HREF.test(anchor.getAttribute('href') || '');
    if (!inScope) return null;
    /* 链接里不能再夹别的话：比对的是「剔除图标字形后的可见文案」，不是 raw textContent
     * （图标连字 cloud_upload 本身就在 textContent 里，等 raw 相等永远不会命中）。 */
    if (anchorLabelText(anchor) !== normalize(span.textContent || '')) return null;
    return anchor;
}

function writeSplitActionNode(node, value) {
    const raw = node.nodeValue || '';
    if (raw === value) return false;
    if (!State.originals.has(node)) State.originals.set(node, raw);
    State.writing = true;
    node.nodeValue = value;
    State.writing = false;
    State.lastWritten.set(node, value);
    State.stats.nodes++;
    return true;
}

function translateSplitNavAction(root) {
    if (!root || !root.querySelectorAll) return;
    let spans = [];
    try { spans = root.querySelectorAll('span'); } catch (e) { return; }
    let allowSel = '';
    try { allowSel = scopedAllowSelector(); } catch (e) { allowSel = ''; }
    for (const span of spans) {
        if (span.children.length !== 1) continue;
        const strong = span.children[0];
        if (!strong || strong.tagName !== 'STRONG') continue;
        const nounKey = normalize(strong.textContent || '');
        const noun = SPLIT_ACTION_NOUNS[nounKey];
        if (!noun) continue;
        let verbNode = null;
        for (const child of span.childNodes) {
            if (child.nodeType === 3 && normalize(child.nodeValue || '')) { verbNode = child; break; }
        }
        if (!verbNode) continue;
        const verb = SPLIT_ACTION_VERBS[normalize(verbNode.nodeValue || '')];
        if (!verb) continue;
        if (!splitActionAnchor(span)) continue;
        /* 硬 UGC 永远优先：作者正文里的同形结构一律不动 */
        if (siteHardUgcHit(span) || siteHardUgcHit(strong)) continue;
        /* 站点把动作链接整族放进 ignore（Nexus 的 a[href*="/videos/"]）时，
         * 只有被某条 scoped 规则 allow 精确点名才翻——与引擎其余通道同一口径。 */
        if (isIgnored(span)) {
            let allowed = false;
            if (allowSel) { try { allowed = !!span.closest(allowSel); } catch (e) { allowed = false; } }
            if (!allowed) continue;
        }
        const rawVerb = verbNode.nodeValue || '';
        const lead = rawVerb.match(/^\s*/)[0];
        writeSplitActionNode(verbNode, lead + verb);
        const nounNode = strong.firstChild;
        if (nounNode && nounNode.nodeType === 3 && normalize(nounNode.nodeValue || '') === nounKey) {
            const rawNoun = nounNode.nodeValue || '';
            writeSplitActionNode(nounNode, noun + rawNoun.match(/\s*$/)[0]);
        }
    }
}

function translateSplitResultCounter(root) {
    if (!root || !root.querySelectorAll) return;
    // 区间形态 1-20 of 868 results；末页 / 仅一条时不带区间：1 of 1 result、21 of 21 results
    const resultRe = /^[\d,]+(?:\s*-\s*[\d,]+)? of [\d,]+ results?$/i;
    const doc = root.ownerDocument || root;

    for (const el of elementDescendants(root)) {
        if (isIgnored(el) || !resultRe.test(normalize(el.textContent || ''))) continue;
        let nestedMatch = false;
        for (const child of el.children) {
            if (resultRe.test(normalize(child.textContent || ''))) { nestedMatch = true; break; }
        }
        if (nestedMatch) continue;

        const walker = doc.createTreeWalker(el, 4 /* NodeFilter.SHOW_TEXT */, null);
        const nodes = [];
        let node = walker.nextNode();
        while (node) { nodes.push(node); node = walker.nextNode(); }
        const write = (target, value, count = true) => {
            if (!target || target.nodeValue === value) return;
            if (!State.originals.has(target)) State.originals.set(target, target.nodeValue);
            State.writing = true;
            target.nodeValue = value;
            State.writing = false;
            State.lastWritten.set(target, value);
            if (count) State.stats.nodes++;
        };

        for (let i = 0; i < nodes.length; i++) {
            const textNode = nodes[i];
            const token = normalize(textNode.nodeValue || '').toLowerCase();
            if (token === 'of') {
                const previous = nodes[i - 1];
                if (previous && /^\s*[\d,]+(?:\s*-\s*[\d,]+)?\s*$/.test(previous.nodeValue || '')) {
                    write(previous, (previous.nodeValue || '').replace(/\s+$/, ''), false);
                }
                write(textNode, '，共 ');
            } else if (token === 'results') {
                write(textNode, ' 条结果');
            } else if (token === 'result') {
                write(textNode, ' 条结果');
                const suffix = nodes[i + 1];
                if (suffix && normalize(suffix.nodeValue || '').toLowerCase() === 's') {
                    write(suffix, '', false);
                    i++;
                }
            }
        }
    }
}

/* 上传成功摘要含动态数量和 React 拆开的 community / 冒号；
 * 仅在完整摘要容器匹配时修正，避免改写 UGC 标点。 */
function translateSplitPackageListingSummary(root) {
    if (!root || !root.querySelectorAll) return;
    const summaryRe = /^(?:The package is listed in|软件包已发布到)\s+[\d,]+\s+(?:communities|community|个社区)\s*[:：]\s*$/i;
    const doc = root.ownerDocument || root;

    for (const el of elementDescendants(root)) {
        if (isIgnored(el) || !summaryRe.test(normalize(el.textContent || ''))) continue;
        let nestedMatch = false;
        for (const child of el.children) {
            if (summaryRe.test(normalize(child.textContent || ''))) { nestedMatch = true; break; }
        }
        if (nestedMatch) continue;

        const walker = doc.createTreeWalker(el, 4 /* NodeFilter.SHOW_TEXT */, null);
        let node = walker.nextNode();
        while (node) {
            const raw = node.nodeValue || '';
            const value = raw
                .replace(/The package is listed in/i, '软件包已发布到')
                .replace(/\bcommunities?\b/i, '个社区')
                .replace(/:\s*$/, suffix => suffix.replace(':', '：'));
            if (value !== raw) {
                if (!State.originals.has(node)) State.originals.set(node, raw);
                State.writing = true;
                node.nodeValue = value;
                State.writing = false;
                State.lastWritten.set(node, value);
                State.stats.nodes++;
            }
            node = walker.nextNode();
        }
    }
}

/* 详情侧栏 Dependants 链接在 SSR / 水合后是「数字」+「 other mods」两个文本节点：
 *   <a class="link" href="…/dependants/">14<!-- --> other mods</a>
 * 站方模板固定用复数（0/1 也不换词），中文统一写成「<数字> 个其他模组」。
 * 只在 href 指向 /dependants 的链接里做；描述、README、评论里的同串一律不动。 */
function translateSplitOtherModsCounter(root) {
    if (!root || !root.querySelectorAll) return;
    const totalRe = /^\d[\d,]* other mods?$/i;
    const doc = root.ownerDocument || root;

    /* 只取目标链接本身，不为这一条遍历全站节点：
     * root 可能就是链接（动态插入），否则在子树里按 href 精确找。 */
    const links = [];
    if (root.nodeType === 1 && root.matches && root.matches('a[href*="/dependants"]')) links.push(root);
    for (const found of root.querySelectorAll('a[href*="/dependants"]')) links.push(found);
    if (!links.length) return;

    for (const el of links) {
        if (isIgnored(el)) continue;
        if (el.tagName !== 'A') continue;
        if (!totalRe.test(normalize(el.textContent || ''))) continue;
        let nestedMatch = false;
        for (const child of el.children) {
            if (totalRe.test(normalize(child.textContent || ''))) { nestedMatch = true; break; }
        }
        if (nestedMatch) continue;

        const walker = doc.createTreeWalker(el, 4 /* NodeFilter.SHOW_TEXT */, null);
        let node = walker.nextNode();
        while (node) {
            const raw = node.nodeValue || '';
            if (/^other mods?$/i.test(normalize(raw))) {
                const lead = raw.match(/^\s*/)[0];
                const trail = raw.match(/\s*$/)[0];
                const value = lead + '个其他模组' + trail;
                if (value !== raw) {
                    if (!State.originals.has(node)) State.originals.set(node, raw);
                    State.writing = true;
                    node.nodeValue = value;
                    State.writing = false;
                    State.lastWritten.set(node, value);
                    State.stats.nodes++;
                }
            }
            node = walker.nextNode();
        }
    }
}

/* 页脚版权行：SSR 是单个文本节点（"© 2026 Thunderstore and contributors."），
 * React 水合可能把年份 / 主体拆成多个节点（"© " + "2026" + " Thunderstore and contributors."）。
 * 年份与版权主体是插值，逐字节保留；只把模板词尾 "and contributors." 换成「及贡献者。」。
 * 只在 .footer-copyright__footnote 容器里做，且容器文本必须以 © + 年份开头，避免误伤别处。 */
function translateSplitCopyrightFootnote(root) {
    if (!root || !root.querySelectorAll) return;
    if (!State.site || State.site.id !== 'thunderstore') return;
    const targets = [];
    if (root.matches && root.matches('.footer-copyright__footnote')) targets.push(root);
    for (const el of root.querySelectorAll('.footer-copyright__footnote')) targets.push(el);
    if (!targets.length) return;
    const doc = root.ownerDocument || root;

    for (const host of targets) {
        if (isIgnored(host)) continue;
        const whole = normalize(host.textContent || '');
        if (!/^© \d{4} /.test(whole) || whole.indexOf('contributors') === -1) continue;

        const walker = doc.createTreeWalker(host, 4 /* NodeFilter.SHOW_TEXT */, null);
        let node = walker.nextNode();
        while (node) {
            const raw = node.nodeValue || '';
            let value = raw;
            /* 三种真实形态都只换模板词尾：
             *   ① 整句单节点 "© 2026 Thunderstore and contributors."（SSR 字符串模板）
             *   ② 年份拆开后的 " Thunderstore and contributors."（React 水合把 {year} 提出来）
             *   ③ 只剩 " and contributors." 的词尾节点
             * 前缀（©、年份、版权主体）逐字节保留。 */
            /* 末尾空白（水合后可能是 " Overwolf Ltd and contributors. "）也要逐字节保留 */
            const tail = raw.match(/and contributors\.(\s*)$/);
            if (tail) value = raw.slice(0, tail.index) + '及贡献者。' + tail[1];
            if (value !== raw) {
                if (!State.originals.has(node)) State.originals.set(node, raw);
                State.writing = true;
                node.nodeValue = value;
                State.writing = false;
                State.lastWritten.set(node, value);
                State.stats.nodes++;
            }
            node = walker.nextNode();
        }
    }
}

/* Required 计数在 React SSR 中被注释拆成 "Required (" / 数字 / ")"；
 * 仅在完整计数容器吻合时翻译，避免误碰 UGC 里的普通单词。 */
function translateSplitRequiredCounter(root) {
    if (!root || !root.querySelectorAll) return;
    const requiredRe = /^(?:Required|必需依赖)\s*\(\s*[\d,]+\s*\)$/i;
    const doc = root.ownerDocument || root;

    for (const el of elementDescendants(root)) {
        if (isIgnored(el) || !requiredRe.test(normalize(el.textContent || ''))) continue;
        let nestedMatch = false;
        for (const child of el.children) {
            if (requiredRe.test(normalize(child.textContent || ''))) { nestedMatch = true; break; }
        }
        if (nestedMatch) continue;

        const walker = doc.createTreeWalker(el, 4 /* NodeFilter.SHOW_TEXT */, null);
        const nodes = [];
        let node = walker.nextNode();
        while (node) { nodes.push(node); node = walker.nextNode(); }
        const write = (target, value) => {
            if (target.nodeValue === value) return;
            if (!State.originals.has(target)) State.originals.set(target, target.nodeValue);
            State.writing = true;
            target.nodeValue = value;
            State.writing = false;
            State.lastWritten.set(target, value);
            State.stats.nodes++;
        };

        for (const textNode of nodes) {
            const raw = textNode.nodeValue || '';
            const value = raw
                .replace(/\bRequired\b/i, '必需依赖')
                .replace(/(必需依赖)\s*\(/, '$1（')
                .replace(/\s*\)/g, '）');
            write(textNode, value);
        }

        // React 也可能把标签、空格与括号分成三个不同文本节点。
        for (let i = 0; i < nodes.length - 1; i++) {
            const left = nodes[i];
            const right = nodes[i + 1];
            if (/必需依赖\s+$/.test(left.nodeValue || '') && /^\s*（/.test(right.nodeValue || '')) {
                write(left, left.nodeValue.replace(/\s+$/, ''));
                write(right, right.nodeValue.replace(/^\s+/, ''));
            }
            if (/[\d,]+\s+$/.test(left.nodeValue || '') && /^\s*）/.test(right.nodeValue || '')) {
                write(left, left.nodeValue.replace(/\s+$/, ''));
                write(right, right.nodeValue.replace(/^\s+/, ''));
            }
        }
    }
}

/* ------------------------------------------------------------------ DOM 遍历 */

function scanRoot(root) {
    if (!root) return;
    const doc = root.ownerDocument || root;
    const walker = doc.createTreeWalker(root, 4 /* NodeFilter.SHOW_TEXT */, null);
    const batch = [];
    let n = walker.nextNode();
    while (n) {
        batch.push(n);
        n = walker.nextNode();
    }
    /* 动态插入的节点可能自己就带 placeholder / title / aria-label：querySelectorAll 不含 root 自身 */
    if (root.nodeType === 1 && !isIgnored(root)) translateAttributes(root);
    translateHeaderNamePrefix(root);
    for (const node of batch) translateTextNode(node);
    translateSplitResultCounter(root);
    translateSplitRequiredCounter(root);
    translateSplitPackageListingSummary(root);
    translateSplitOtherModsCounter(root);
    translateSplitCopyrightFootnote(root);
    translateSplitNavAction(root);

    /* 开放 shadow root：组件自己的树 document 看不到，这里单独走一遍。
     * 先按 host.isConnected 回收已卸载宿主（否则摘掉的组件永远留在登记表里），
     * 再登记/扫描；一次只走一遍，不给通用引擎加第二条扫描路径。 */
    pruneShadowRoots();
    for (const sr of shadowRootsUnder(root)) {
        trackShadowRoot(sr);
        scanShadowRoot(sr);
    }

    if (root.querySelectorAll) {
        const sel = CONFIG.ATTRS.map(a => '[' + a + ']').join(',');
        for (const el of root.querySelectorAll(sel)) {
            /* 默认整元素跳过（含 TEXTAREA）；唯一的例外是「站点规则显式 allow 了它」的 textarea：
             * 讨论区 / 评论框的占位文案是站方固定 UI（mod.io 的 Add a comment...），
             * 但 textarea 同时是用户输入区，所以只有规则用 allow 精确点名时才走属性通道，
             * 正文与 value 一个字节都不动。未点名的 textarea 仍整元素跳过（既有口径与用例不变）。 */
            if (isIgnored(el) && !(el.tagName === 'TEXTAREA' && textareaAllowHit(el))) continue;
            translateAttributes(el);
        }
    }
}

/* textarea 属性通道的放行判定：当前页型必须有一条 scoped 规则，同时满足
 *   ① 规则的 selector 命中该元素（说明这条规则就是为这个控件写的）；
 *   ② 规则声明了 allow 且该元素被 allow 点名（与 ignore 区的放行语义一致）。
 * 这样「讨论区占位文案」这类站方控件可以翻，站点其它 textarea（含弹层里的）依旧不动。 */
function textareaAllowHit(el) {
    if (!el || !State.scoped.length || typeof el.closest !== 'function') return false;
    for (const rule of State.scoped) {
        if (!rule.allow) continue;
        try {
            if (!el.closest(rule.selector)) continue;
            if (!el.closest(rule.allow)) continue;
        } catch (e) { continue; }
        return true;
    }
    return false;
}

function schedule() {
    if (!State.enabled) return;
    if (State.timer) return;
    State.timer = setTimeout(() => {
        State.timer = 0;
        if (!State.enabled) return;
        scanRoot(document.body);
        /* 已知的开放 shadow root 也补一遍：组件在 body 扫描之后才挂树时，
         * document 级观察器只看得到宿主元素，看不到它内部的改动。 */
        if (State.shadowRoots.length) {
            pruneShadowRoots();
            for (const rec of State.shadowRoots) scanShadowRoot(rec.ref.deref());
        }
    }, CONFIG.DEBOUNCE);
}

/* allow 宿主命中：节点自身 closest(allow 并集) 或后代 querySelector(同一并集) 命中。
 * 只用于「ignore 区里的动态节点到底要不要进 scanRoot」这一个判断；
 * hardUgc、可编辑区与 SKIP_TAGS 在这里先行挡下，避免 allow 把 UGC 结构带进扫描。 */
function allowHostHit(node) {
    const sel = scopedAllowSelector();
    if (!sel) return false;
    if (siteHardUgcHit(node)) return false;
    if (node.isContentEditable) return false;
    if (CONFIG.SKIP_TAGS.indexOf(node.tagName) !== -1) return false;
    try {
        if (node.closest(sel)) return true;
    } catch (e) { /* 选择器非法按未命中处理 */ }
    try {
        if (node.querySelector && node.querySelector(sel)) return true;
    } catch (e) { /* 同上 */ }
    return false;
}

/* Incremental translation for freshly parsed/inserted nodes.
 * This is what makes the first paint already Chinese: no DOMContentLoaded wait, no 80ms debounce.
 * Cost is proportional to the changed subtree; translation is idempotent, so React hydration
 * writing English back simply gets translated again on the next batch (no self-feeding loop). */
function translateSubtree(node) {
    if (!node) return;
    if (node.nodeType === 3) { translateTextNode(node); return; }
    if (node.nodeType !== 1) return;
    /* 落在 ignore 区里的动态节点：只有自身/后代命中某条 scoped allow 时才继续扫描。
     * 现状问题（mod.io 实页复现）：卡片锚点 a[href*="/m/"] 整棵忽略，hover 时才挂出的
     * tooltip 浮层即使被规则 allow 指向，也在这里被整批挡掉，永远等不到扫描。
     * 放宽只到「allow 宿主」这一层，保护口径全部保留：
     *   · hardUgc 不可被 allow 穿透，仍然整棵挡下
     *   · contenteditable 与 SKIP_TAGS（pre / code / kbd / textarea …）整棵挡下
     *   · 真正写不写仍由 lookupScoped 的 rule.allow / rule.exclude / hardUgc 判定
     * 不做全量 rescan，也不改站点 ignore 本身。 */
    if (isIgnored(node) && !allowHostHit(node)) return;
    scanRoot(node);
    /* Whole body already scanned: the DOMContentLoaded fallback can skip the full pass. */
    try {
        if (document.body && (node === document.body || node.contains(document.body))) State.bodyScanned = true;
    } catch (e) { /* cross-document node */ }
}

/* Context containers: these entries need the full parent text to decide
 * (split result counter / required counter / listing summary / page-header author prefix). */
function translateContext(el) {
    if (!el || el.nodeType !== 1 || isIgnored(el)) return;
    translateSplitResultCounter(el);
    translateSplitRequiredCounter(el);
    translateSplitPackageListingSummary(el);
    translateHeaderNamePrefix(el);
    translateSplitOtherModsCounter(el);
    translateSplitCopyrightFootnote(el);
}

function startObserver() {
    if (State.observer) return;
    /* 回调抽成具名函数：document 级与各开放 shadow root 共用同一套处理逻辑。
     * shadow 里的节点带着自己的树，translateSubtree 只看节点本身，不需要知道来源。 */
    State.handleRecords = (records) => {
        if (!State.enabled) return;
        const nodes = [];
        const attrs = [];
        for (const r of records) {
            if (r.type === 'characterData') { nodes.push(r.target); continue; }
            if (r.type === 'attributes') { attrs.push(r.target); continue; }
            if (r.addedNodes && r.addedNodes.length) {
                for (const n of r.addedNodes) nodes.push(n);
            }
        }
        if (!nodes.length && !attrs.length) return;
        /* Same batch containing an ancestor (e.g. body plus its children): scan the ancestor once. */
        const inBatch = new Set(nodes);
        for (const n of nodes) {
            let skip = false;
            let up = n.parentNode;
            while (up) {
                if (inBatch.has(up)) { skip = true; break; }
                up = up.parentNode;
            }
            if (!skip) translateSubtree(n);
        }
        /* In-place rewrites inside an existing container: top up the nearest context container. */
        for (const n of nodes) {
            const host = n.nodeType === 1 ? n : n.parentElement;
            let ctx = null;
            try { ctx = host && host.closest ? host.closest(CONFIG.CONTEXT_SELECTOR) : null; } catch (e) { ctx = null; }
            if (ctx) translateContext(ctx);
        }
        for (const el of attrs) {
            if (!el || el.nodeType !== 1 || isIgnored(el)) continue;
            translateAttributes(el);
        }
        /* Very large batches (whole-tree swaps) get one debounced full pass as a safety net. */
        if (nodes.length > 240) schedule();
    };
    State.observer = new MutationObserver(State.handleRecords);
    try {
        // document level: at document-start body does not exist yet, but html/head/body insertions are seen
        State.observer.observe(document, {
            childList: true,
            subtree: true,
            characterData: true,
            attributes: true,
            attributeFilter: CONFIG.ATTRS,
        });
    } catch (e) {
        /* Old engines cannot observe Document: fall back to body + debounce (previous behaviour). */
        State.observer = null;
        if (!document.body) return;
        State.observer = new MutationObserver((records) => {
            if (State.enabled && records.length) schedule();
        });
        State.observer.observe(document.body, {
            childList: true,
            subtree: true,
            characterData: true,
            attributes: true,
            attributeFilter: CONFIG.ATTRS,
        });
    }
}

function stopObserver() {
    if (State.observer) { State.observer.disconnect(); State.observer = null; }
    /* shadow 观察器逐条断开：登记表与观察器必须一起清，否则 root 被观察器钉住不回收 */
    for (const rec of State.shadowRoots) {
        if (!rec.obs) continue;
        try { rec.obs.disconnect(); } catch (e) { /* 已断开 */ }
        rec.obs = null;
    }
    State.shadowRoots.length = 0;
    if (State.timer) { clearTimeout(State.timer); State.timer = 0; }
}

/* ------------------------------------------------------------------ 开关 */

/* 还原一棵树（document.body 或某个开放 shadow root）。
 * 文本节点：只回写「本脚本最后写入、且之后没被站点改写」的节点。
 * 当前值与 lastWritten 不一致 ⇒ 站点（含关闭期间）已经改写，以站点当前值为准，
 * 把原文更新为它并跳过回写，避免关闭操作复活过期内容。 */
function restoreTree(root) {
    if (!root || !root.ownerDocument) return;
    const walker = root.ownerDocument.createTreeWalker(root, 4, null);
    let n = walker.nextNode();
    while (n) {
        const written = State.lastWritten.get(n);
        if (written !== undefined) {
            const current = n.nodeValue;
            if (current !== written) {
                State.originals.set(n, current);
            } else if (State.originals.has(n)) {
                n.nodeValue = State.originals.get(n);
            }
            State.lastWritten.delete(n);
        }
        n = walker.nextNode();
    }
    // 属性：逐元素逐属性还原，placeholder / aria-label / title 各自独立。
    // 只处理本脚本写过的属性；站点在关闭期间移除的不要复活，改写的以当前值为准。
    if (!root.querySelectorAll) return;
    const attrSelector = CONFIG.ATTRS.map(a => '[' + a + ']').join(',');
    for (const el of root.querySelectorAll(attrSelector)) {
        const record = State.attrOriginals.get(el);
        const written = State.attrLastWritten.get(el);
        if (!record || !written) continue;
        for (const attr of Object.keys(written)) {
            const current = el.getAttribute(attr);
            if (current === null) { delete record[attr]; continue; }              // 站点已移除：不复活
            if (current !== written[attr]) { record[attr] = current; continue; }  // 站点已改写：以当前值为准
            if (attr in record) el.setAttribute(attr, record[attr]);
        }
        State.attrLastWritten.delete(el);
    }
}

function restoreAll() {
    restoreTree(document.body);
    /* 开放 shadow root 里的写入同样要逐字还原（<mod-download-modal> 的按钮文案等）。
     * 两路取并集：登记表（含上限淘汰后仍挂着的那些由 DOM 现况补回来）——淘汰只是不再观察，
     * 不代表它从文档上消失了；只在文档上的 root 必须照样还原，否则关开关会留下中文残影。 */
    pruneShadowRoots();
    const done = new Set();
    const roots = [];
    for (const rec of State.shadowRoots) {
        const sr = rec.ref.deref();
        if (sr && !done.has(sr)) { done.add(sr); roots.push(sr); }
    }
    let live = [];
    try { live = shadowRootsUnder(document.body); } catch (e) { live = []; }
    for (const sr of live) {
        if (sr && !done.has(sr)) { done.add(sr); roots.push(sr); }
    }
    for (const sr of roots) restoreTree(sr);
}

function setEnabled(on) {
    State.enabled = !!on;
    if (State.enabled) {
        scanRoot(document.body);
        startObserver();
    } else {
        /* 先还原再停观察器：shadow root 的登记表在 stopObserver 里清空，
         * 反过来会让组件里的译文（Manual 等）关不掉。 */
        restoreAll();
        stopObserver();
    }
    return State.enabled;
}

/* ------------------------------------------------------------------ 生命周期 */

function onLocationChange() {
    if (!State.site) return;
    const page = currentPage(State.site);
    if (page === State.page) return;
    State.page = page;
    /* SPA 切到非 HTML 页型（接口/下载/资源）：撤掉观察与译文，一个字节都不留 */
    if (siteSkipPage(State.site, page)) {
        stopObserver();
        restoreAll();
        return;
    }
    buildDict(State.site, page);
    // 只重建「按页型装配」的东西（词条/正则/上下文规则/ignore，buildDict 内完成）与页头名称保护；
    // 原文容器必须保留：SPA 切页不销毁导航、筛选控件等节点，重建会让这些节点的原文丢失，
    // 关闭开关时无法逐字还原（originals / attrOriginals / lastWritten 均为 WeakMap，随节点回收）。
    State.protectedNodes = new WeakSet();
    /* 从 skip 页型切回正常页型时观察器已被 stopObserver 撤掉：这里必须补挂，
     * 否则 SPA 回到 HTML 路由后再插入的节点永远不会被翻译（startObserver 幂等）。 */
    if (State.enabled) { startObserver(); scanRoot(document.body); }
}

function boot() {
    State.site = detectSite();
    if (!State.site) return false;
    State.page = currentPage(State.site);
    /* 非 HTML 页型（JSON 接口 / 下载流 / 静态资源）：@match 放宽后仍不启动引擎 */
    if (siteSkipPage(State.site, State.page)) return false;
    buildDict(State.site, State.page);

    /* Start during parsing: document-level observer + in-place translation of new nodes
     * (no DOMContentLoaded wait, no 80ms debounce). At document-start body may not exist yet. */
    startObserver();
    if (document.body) {
        if (State.enabled) scanRoot(document.body);
    } else {
        // Safety net: one full pass when parsing finishes (already translated nodes are idempotent).
        document.addEventListener('DOMContentLoaded', () => {
            if (!State.enabled || !document.body) return;
            if (State.bodyScanned) return;        // parsing already scanned the whole body
            scanRoot(document.body);
        }, { once: true });
    }
    return true;
}

/* ------------------------------------------------------------------ 调试出口 */

const API = {
    get version() { return typeof VERSION !== 'undefined' ? VERSION : 'dev'; },
    get site() { return State.site ? State.site.id : null; },
    get page() { return State.page; },
    get stats() { return { nodes: State.stats.nodes, attrs: State.stats.attrs }; },
    get enabled() { return State.enabled; },
    /* 调试出口：开放 shadow root 的登记数与实际挂着观察器的条数。
     * 两者都应有界（≤ SHADOW_ROOT_LIMIT），组件反复挂载后不再增长。 */
    get shadow() {
        return {
            roots: State.shadowRoots.length,
            observers: State.shadowRoots.filter(rec => rec.obs).length,
        };
    },
    entries() { return State.dict.size; },
    setEnabled,
    rescan: () => scanRoot(document.body),
};
