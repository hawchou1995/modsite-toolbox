/* =============================================================================
 * community-section.js —— Thunderstore 社区页 / 作者列表页默认分区选 All
 *
 * 站点现状（2026-12-07 实测 SSR，见 docs/evidence/thunderstore-section-2026-12-07.md）：
 *   · /c/<社区>/ 与 /c/<社区>/p/<作者>/ 都有 <details><summary>Sections</summary>
 *     里的 Radix 单选组 div[role="radiogroup"].radio-group（侧栏 + drawer 各一份）：
 *       <label class="radio-group__label …">
 *         <button role="radio" aria-checked="true|false" data-state="checked|unchecked" value="all|uuid">
 *         <input type="radio" value="all|uuid">All
 *   · 不带 section 参数时服务端默认选**第一个真实分区**（gtfo / riskofrain2 都是
 *     「Mods (excluding AI)」），All 是固定哨兵 value="all"（= 含 AI 的全部包）。
 *   · 分类是真·多选，走 URL 的 includedCategories / excludedCategories（可重复、数值或 uuid），
 *     与单选的 section 完全不同轴；「默认 All」**不等于**抹掉分类。
 *
 * 机制：一次 location.replace（只追加 section=all，raw query 与 hash 原样保留 → 分类不受影响）。
 *   · /c/<社区>/?section=all 与 /c/<社区>/p/<作者>/?section=all 均为 HTTP 200 且 SSR 里 All
 *     就是选中项 → 不依赖客户端水合，列表由后端真实渲染。
 *   · 不用 synthetic click（SSR 未水合时可能假成功，也赌不起 Radix 是否保留其它参数）；
 *     不写 history.pushState/replaceState 伪造 URL，不 patch fetch/XHR/定时器，不新增 @grant。
 *   · replace 是整篇文档导航：新文档 URL 自带 section=all，本模块在新文档里不再改写。
 *
 * 闪烁修复（v1.0.10）：replace 从解析期到新文档首帧之间，旧文档会继续显示「第一分区」的
 * 内容（实测 GTFO / Kaldea 各 60 帧）。因此本模块在**解析期**就做两件事：
 *   1. 确认「目标路由 + 无 section + 无真实手选」后立即注入条件 CSS
 *      （`html[data-modszh-section-guard]`），只隐藏会显示错误状态的三类节点：
 *      计数（`.package-search__results`）、列表/空态（`.package-search__packages` /
 *      `.no-result`）、被选中的非 All 分区单选（含标签，侧栏与 drawer 两份都命中）。
 *      不隐藏头部、筛选器外壳、布局与抽屉开关，不做整页白屏/骨架/动画。
 *   2. document 级 MutationObserver 在解析期直接判定：分区组一解析出来就决定，
 *      不再等 DOMContentLoaded 与 160ms 静默期，二次导航更早发起。
 *   遮挡有界：already-all / 显式 section / 真实手选 / 无分区 / 失败 / 超时 / 切路由 /
 *   pagehide / bfcache 恢复都会解除；发起 replace 后另有 2.5s 兜底上限。
 *   站点 SSR 的侧栏与 drawer 分区组都排在 `.package-search__search-params`（计数）之前，
 *   因此「计数容器已出现但仍无分区组」= 本页确实没有分区：立刻解除遮挡、不做导航。
 *
 * 手选记忆（v1.0.10，按社区，文档内）：
 *   · 只有**真实交互**才算手选：分区单选上的 click（读控件 value）与选择类按键（方向键/Home/
 *     End/Enter/Space）。脚本自己补的 `section=all` 只是「默认」，永远不算手选。
 *   · URL 里出现「非 all 的显式 section」（历史条目、分享链接、书签）按显式选择记账，优先保留。
 *   · 手选分区（含手选回第一档——站点会把 section 参数删掉）在该社区之后的返回/切页里保留，
 *     不再被改写成 All；清除手选（选 All，或在筛选区交互后 URL 既无 section 也无分类）恢复默认 All。
 *   · 记忆按社区 slug 存，跨社区不串；不按 pathname 永久钉死，所以回到裸 URL 不会只剩站方默认。
 *
 * 依赖列表（/c/<社区>/p/<作者>/<包>/dependants/）：站点同样默认第一档（排除 AI），?section=all 也是
 * HTTP 200 且 SSR 两组控件都选中 All。这一页 head 的 canonical 是所属包详情（parent），因此：
 *   · 目标路径只额外放行 …/dependants/（parent 正则得出，别的子路由一律不算）；
 *   · canonical 判定额外接受「同包 parent」，跨包/跨社区仍判 stale（旧树）；
 *   · 手选记忆按 `dependants:<parent>` 单独记账，不与社区页、其它包互串。
 * ========================================================================== */

const SECTION_KEY = 'section';
const SECTION_CATEGORY_KEYS = ['includedcategories', 'excludedcategories'];
/* SPA 后的 DOM 静默期（解析期不走这条）。可被 window 覆盖：时序测试要证明
 * 「解析期没走静默期」，若阈值与被测量是同一个常量，断言就没有余量，
 * 机器负载一抖就误报。测试把它放大到 1000ms，再用远小于它的上限断言。 */
const SECTION_QUIET_MS = (() => {
    try {
        const v = Number(window.__MODS_ZH_SECTION_QUIET_MS__);
        if (v >= 0) return v;
    } catch (e) { /* 无 window */ }
    return 160;
})();
/* 「本页没有分区组」的确认窗口：SPA 从模组详情页返回社区时，站点分阶段渲染
 * （先出列表外壳与卡片，分区组稍后才挂上）。只凭「外壳已出现」就定论会把这种
 * 中间态误判成 no-sections，而 no-sections 一旦写进 decided 就永久放弃改写，
 * 结果是返回社区后仍按站点默认的第一档（Mods (excluding AI)）展示。
 * 因此「无分区」必须同时满足：文档已加载完成 + 外壳出现后再等这么久仍无分区组。 */
const SECTION_NO_SECTIONS_GRACE_MS = (() => {
    try {
        const v = Number(window.__MODS_ZH_SECTION_NO_SECTIONS_MS__);
        if (v >= 0) return v;
    } catch (e) { /* 无 window */ }
    return 900;
})();
const SECTION_SUMMARY_TEXT = /^(?:sections|分区)$/i;

/* 遮挡（只在「已确认要改写成 All」时使用） */
const SECTION_GUARD_ATTR = 'data-modszh-section-guard';
const SECTION_GUARD_STYLE_ID = 'mods-zh-section-guard';
/* 遮挡的两个上限；测试/调试可用 window.__MODS_ZH_SECTION_GUARD_{TTL,NAV}_MS__ 覆盖 */
const SECTION_GUARD_TTL_MS = (() => {
    try {
        const v = Number(window.__MODS_ZH_SECTION_GUARD_TTL_MS__);
        if (v > 0) return v;
    } catch (e) { /* 无 window */ }
    return 1500;                      // 等待判定时的上限
})();
const SECTION_GUARD_NAV_MS = (() => {
    try {
        const v = Number(window.__MODS_ZH_SECTION_GUARD_NAV_MS__);
        if (v > 0) return v;
    } catch (e) { /* 无 window */ }
    return 2500;                      // 已发起 replace 后的兜底上限
})();
const SECTION_GUARD_SELECTORS = [
    '.package-search__results',        // 计数：<p class="package-count">1-20 of 750 results</p>
    '.package-search__packages',       // 实际列表（.package-search__grid）与空态外壳
    '.no-result',                      // 空态
    '[role="radiogroup"] > label.radio-group__label--selected:not(:has(input[value="all"]))',
];
/* 站点 SSR 里侧栏/drawer 两个分区组都排在计数容器之前：计数已出现而仍无分区组 = 没有分区 */
const SECTION_SHELL_SELECTOR = '.package-search__search-params, .package-search__results';
/* 筛选区（分区 + 分类 + 其它筛选）：在此交互后若 URL 变空，视为用户清除了手选 */
const SECTION_FILTER_SELECTOR = '.package-search__filters';

/* 单条 identity 的等待预算；测试/调试可用 window.__MODS_ZH_SECTION_BUDGET_MS__ 覆盖
 * （与引擎的 __MODS_ZH_FORCE_SITE__ 同一调试约定）。生产默认 15s，到点即停。 */
const SECTION_BUDGET_MS = (() => {
    try {
        const v = Number(window.__MODS_ZH_SECTION_BUDGET_MS__);
        if (v > 0) return v;
    } catch (e) { /* 无 window */ }
    return 15000;
})();

const CommunitySectionState = {
    site: null,
    enabled: true,
    /** 本文档是否已做过一次目标路由判定（false = 冷启动解析期） */
    attempted: false,
    /** @type {Map<string, number>} identity -> 首次观察到「只有外壳、没有分区组」的时间 */
    shellSeenAt: new Map(),
    /** @type {Map<string, {section: string, reason: string, target: string}>} 已判定过的 identity
     *  -> 终态。存终态而不是只存一个集合：700ms 的 watchUrl tick 会反复调用本函数，
     *  若命中后只回一个通用的 done，no-sections / already-all 这类结论会被覆盖成 done，
     *  状态就再也读不回来了（测试与诊断都受影响）。 */
    decided: new Map(),
    /** @type {Map<string, string>} 社区 slug -> 真实手选的分区 value（'' = 第一档，站点删掉了参数） */
    manualSections: new Map(),
    /** 最近一次筛选区交互发生在哪个社区（清空筛选时只清该社区的手选记忆） */
    filterTouchKey: '',
    observer: null,
    timer: 0,
    deadline: 0,
    lastPath: '',
    navigating: false,      // 已发起 replace、等新文档接管（此时遮挡要继续）
    replaced: '',           // 最近一次发起 replace 的目标 URL（诊断用）
    status: { section: 'idle', reason: '', path: '', target: '' },
};

/** 记录某个 identity 的终态结论。700ms 的 watchUrl tick 会反复调用
 *  sectionAttempt，命中后必须原样回报这条结论，不能退化成一个通用的 done。 */
function sectionDecide(identity, section, reason, target) {
    CommunitySectionState.decided.set(identity, {
        section: section,
        reason: reason,
        target: target || '',
    });
}

const SectionGuard = {
    style: null,
    applied: false,
    timer: 0,
    reason: '',
    entry: '',      // 已经为哪个 identity 遮挡过（到点解除后不再为同一条目重复遮挡）
};

/* ---------------------------------------------------------------- URL 判定 */

/** 依赖列表 /c/<社区>/p/<作者>/<包>/dependants/：返回所属包详情 parent 路径，否则 ''。
 *  站点 head 的 canonical 指向 parent，所以只额外放行这一个路由。 */
function sectionDependantsParent(pathname) {
    const m = /^(\/c\/[^/]+\/p\/[^/]+\/[^/]+)\/dependants\/?$/.exec(typeof pathname === 'string' ? pathname : '');
    return m ? m[1] : '';
}

/** 只有社区首页 /c/<社区>/、作者列表 /c/<社区>/p/<作者>/ 与依赖列表 …/dependants/ 是目标列表 */
function sectionTargetPath(pathname) {
    const p = typeof pathname === 'string' ? pathname : '';
    if (/^\/c\/[^/]+\/?$/.test(p)) return p;
    if (/^\/c\/[^/]+\/p\/[^/]+\/?$/.test(p)) return p;
    if (sectionDependantsParent(p)) return p;   // 仅 dependants：默认分区与社区页同为第一档，?section=all 也是 200
    return '';
}

/** 社区 slug（/c/<slug>/…）：手选记忆的作用域 */
function sectionCommunityKey(path) {
    const m = /^\/c\/([^/]+)/.exec(typeof path === 'string' ? path : '');
    return m ? m[1] : '';
}

/** 手选记忆的键：普通列表按社区 slug；dependants 页按所属包详情单独记账，
 *  既不串社区页，也不串别的包。 */
function sectionManualKey(path) {
    const parent = sectionDependantsParent(path);
    if (parent) return 'dependants:' + parent;
    return sectionCommunityKey(path);
}

/**
 * 解析查询串。
 * @returns {{section: string|null, hasCategories: boolean}} section: null=没有该键，
 *          ''=空显式参数（?section=），否则为解码后的值
 */
function sectionParseSearch(search) {
    let s = typeof search === 'string' ? search : '';
    if (s.charAt(0) === '?') s = s.slice(1);
    const out = { section: null, hasCategories: false };
    if (!s) return out;
    for (const part of s.split('&')) {
        if (!part) continue;
        const eq = part.indexOf('=');
        const rawKey = (eq === -1 ? part : part.slice(0, eq)).replace(/\+/g, ' ');
        const rawVal = eq === -1 ? '' : part.slice(eq + 1).replace(/\+/g, ' ');
        let key = rawKey;
        let val = rawVal;
        try { key = decodeURIComponent(rawKey); } catch (e) { key = rawKey; }
        try { val = decodeURIComponent(rawVal); } catch (e) { val = rawVal; }
        const lower = key.toLowerCase();
        if (lower === SECTION_KEY) {
            // 重复项：只要出现过就以第一次为准（与站点读取第一个值的口径一致）
            if (out.section === null) out.section = val;
            continue;
        }
        if (SECTION_CATEGORY_KEYS.indexOf(lower) !== -1) out.hasCategories = true;
    }
    return out;
}

/** 目标 URL：追加 section=all，raw query（含分类/重复项/空值）与 hash 逐字保留。
 *  排序默认值（ordering=last-updated）由 community-order 提供片段：两个默认值合成**一次**导航，
 *  避免「先补分区、再补排序」的两次整页加载。片段是纯 URL + 存储判定，不依赖 DOM。 */
function sectionTargetUrl() {
    const raw = location.search || '';
    let search;
    if (!raw || raw === '?') search = '?' + SECTION_KEY + '=all';
    else search = raw + '&' + SECTION_KEY + '=all';
    let extra = '';
    try {
        if (typeof orderFragmentFor === 'function') {
            extra = orderFragmentFor(location.pathname, raw) || '';
        }
    } catch (e) { extra = ''; }
    return location.pathname + search + extra + (location.hash || '');
}

/** 历史条目标识：React Router 每个历史条目都会写 state.key */
function sectionEntryKey() {
    try {
        const st = history.state;
        if (st && typeof st === 'object' && typeof st.key === 'string') return st.key;
    } catch (e) { /* 跨 realm 读不到 state */ }
    return '';
}

function sectionIdentity(path) {
    const key = sectionEntryKey();
    if (key) return path + '|' + key;
    const search = sectionLiveSearch();
    let hash = '';
    try { hash = String(location.hash || ''); } catch (e) { hash = ''; }
    return path + '|' + (search === null ? '' : search) + hash;
}

/* 文档还活着吗：卸载中（含 jsdom 的 window.close()）location 会被拆掉，
 * 定时器与 MutationObserver 仍可能被回调一次，裸读 location 会抛
 * 「Cannot read properties of null (reading '_location')」。返回 null = 文档已不可用。 */
function sectionLivePath() {
    try {
        if (typeof location === 'undefined' || !location) return null;
        return sectionTargetPath(location.pathname);
    } catch (e) { return null; }
}

function sectionLiveSearch() {
    try {
        if (typeof location === 'undefined' || !location) return null;
        return String(location.search || '');
    } catch (e) { return null; }
}

/* ---------------------------------------------------------------- DOM 判定 */

/** 分区单选组的标题锚点：<details> 里 <summary> 的文本必须是 Sections（或已被本脚本译成 分区） */
function sectionIsSectionsGroup(group) {
    let details = null;
    try { details = group.closest ? group.closest('details') : null; } catch (e) { details = null; }
    if (!details) return false;
    let summary = null;
    try { summary = details.querySelector('summary'); } catch (e) { summary = null; }
    if (!summary) return false;
    const text = String(summary.textContent || '').replace(/\s+/g, ' ').trim();
    return SECTION_SUMMARY_TEXT.test(text);
}

/** All 选项：button[role="radio"]（Radix 的真实控件），退化到隐藏 input */
function sectionAllOption(group) {
    let buttons = [];
    try { buttons = group.querySelectorAll('button[role="radio"][value="all"]'); } catch (e) { buttons = []; }
    for (const el of buttons) return el;
    let inputs = [];
    try { inputs = group.querySelectorAll('input[type="radio"][value="all"]'); } catch (e) { inputs = []; }
    for (const el of inputs) return el;
    return null;
}

/** 找当前页的分区单选组：有 value="all" 选项 + Sections 标题锚点 */
function sectionFindGroup() {
    let groups = [];
    try { groups = document.querySelectorAll('div[role="radiogroup"]'); } catch (e) { return null; }
    for (const group of groups) {
        if (!sectionAllOption(group)) continue;
        if (!sectionIsSectionsGroup(group)) continue;
        return group;
    }
    return null;
}

/** 当前选中的选项 value；拿不到（既没有 checked 按钮也没有 checked input）返回 null */
function sectionCheckedValue(group) {
    let el = null;
    try { el = group.querySelector('button[role="radio"][aria-checked="true"]'); } catch (e) { el = null; }
    if (!el) {
        try { el = group.querySelector('button[role="radio"][data-state="checked"]'); } catch (e) { el = null; }
    }
    if (el) return String(el.getAttribute('value') || '');
    let input = null;
    try { input = group.querySelector('input[type="radio"][checked]'); } catch (e) { input = null; }
    if (input) return String(input.getAttribute('value') || '');
    return null;
}

/** 页面 head 的 canonical pathname：证明 head 里挂的确实是当前路由的文档。
 *  没有 canonical（站点改版/测试夹具）时返回 null，由其余判定兜底。 */
function sectionCanonicalPath() {
    let link = null;
    try { link = document.querySelector('link[rel="canonical"]'); } catch (e) { return null; }
    if (!link) return null;
    const href = link.getAttribute('href') || '';
    if (!href) return null;
    try { return new URL(href, location.href).pathname; } catch (e) { return null; }
}

function sectionSamePath(a, b) {
    const norm = (p) => String(p || '').replace(/\/+$/, '');
    return norm(a) === norm(b);
}

/** canonical 是否属于当前文档：同路径，或 dependants 页的所属包详情（parent）。
 *  跨包、跨社区仍不匹配 → 调用方判 stale（旧树）。没有 canonical 时由其余判定兜底。 */
function sectionCanonicalMatches(canonical, path) {
    if (!canonical) return true;
    if (sectionSamePath(canonical, path)) return true;
    const parent = sectionDependantsParent(path);
    return !!parent && sectionSamePath(canonical, parent);
}

/** 列表外壳（计数/结果容器）是否已经解析出来：用于「本页没有分区」的早判 */
function sectionListingShellSeen() {
    try { return !!document.querySelector(SECTION_SHELL_SELECTOR); } catch (e) { return false; }
}

/* ---------------------------------------------------------------- 遮挡（闪烁） */

function sectionGuardCss() {
    const gate = 'html[' + SECTION_GUARD_ATTR + '] ';
    return SECTION_GUARD_SELECTORS.map((sel) => gate + sel + '{visibility:hidden !important;}').join('\n');
}

function sectionGuardArm(ms) {
    if (SectionGuard.timer) { clearTimeout(SectionGuard.timer); SectionGuard.timer = 0; }
    SectionGuard.timer = setTimeout(() => {
        SectionGuard.timer = 0;
        sectionGuardRelease('expiry');
        /* 到点解除的同时清掉 entry：慢页面上分区组可能在 TTL 之后才渲染，
         * 那时还要能凭同一个 identity 重新遮挡，否则 v1.0.10 修的闪烁会在这里复发。 */
        SectionGuard.entry = '';
    }, ms);
}

/** 安装/续期遮挡：只在「确认要改写成 All」的路径上调用；没有根元素时等下一次回调。
 *  entry 用来防重复：某条历史条目的遮挡到点解除后，不再为同一条目反复遮挡。 */
function sectionGuardInstall(reason, entry) {
    try {
        const id = entry || '';
        if (!SectionGuard.applied && id && SectionGuard.entry === id) return false;
        const root = document.documentElement;
        if (!root) return false;
        if (id) SectionGuard.entry = id;
        if (!SectionGuard.style) {
            const head = document.head || root;
            const style = document.createElement('style');
            style.id = SECTION_GUARD_STYLE_ID;
            style.textContent = sectionGuardCss();
            if (head.firstChild) head.insertBefore(style, head.firstChild);
            else head.appendChild(style);
            SectionGuard.style = style;
        }
        if (!SectionGuard.applied) root.setAttribute(SECTION_GUARD_ATTR, '1');
        SectionGuard.applied = true;
        SectionGuard.reason = reason || 'parse';
        sectionGuardArm(SECTION_GUARD_TTL_MS);
        return true;
    } catch (e) {
        return false;
    }
}

/** 解除遮挡：属性与样式表一起撤掉，绝不留下长久遮挡 */
function sectionGuardRelease(reason) {
    if (SectionGuard.timer) { clearTimeout(SectionGuard.timer); SectionGuard.timer = 0; }
    try {
        const root = document.documentElement;
        if (root) root.removeAttribute(SECTION_GUARD_ATTR);
    } catch (e) { /* 文档已卸载 */ }
    if (SectionGuard.style) {
        try { SectionGuard.style.remove(); } catch (e) { /* 已卸载 */ }
        SectionGuard.style = null;
    }
    if (SectionGuard.applied) SectionGuard.reason = reason || 'release';
    SectionGuard.applied = false;
}

/* ---------------------------------------------------------------- 手选记忆 */

function sectionManualGet(key) {
    return CommunitySectionState.manualSections.has(key)
        ? CommunitySectionState.manualSections.get(key)
        : null;
}

function sectionManualSet(key, value) {
    if (!key) return;
    CommunitySectionState.manualSections.set(key, String(value || ''));
}

function sectionManualClear(key) {
    if (!key) return;
    CommunitySectionState.manualSections.delete(key);
}

/* ---------------------------------------------------------------- 状态与调度 */

function sectionStatus(section, reason, path, target) {
    CommunitySectionState.status = {
        section,
        reason,
        path: path || '',
        target: target || '',
    };
    return CommunitySectionState.status;
}

function sectionClearTimer() {
    if (CommunitySectionState.timer) { clearTimeout(CommunitySectionState.timer); CommunitySectionState.timer = 0; }
}

function sectionStop() {
    sectionClearTimer();
    if (CommunitySectionState.observer) {
        try { CommunitySectionState.observer.disconnect(); } catch (e) { /* 已卸载 */ }
        CommunitySectionState.observer = null;
    }
}

/** document 级观察：解析期就能拿到分区组（body 还不存在时也有效） */
function sectionObserve() {
    if (CommunitySectionState.observer || typeof MutationObserver !== 'function') return;
    CommunitySectionState.observer = new MutationObserver(() => {
        // 卸载中的回调一律就地停掉，不抛错、不重排
        try {
            if (!CommunitySectionState.enabled) return;
            const path = sectionLivePath();
            if (path === null) { sectionStop(); sectionGuardRelease('unload'); return; }
            if (!path) return;
            const search = sectionLiveSearch();
            if (search === null) { sectionStop(); sectionGuardRelease('unload'); return; }
            if (Date.now() > CommunitySectionState.deadline) {
                sectionStop();
                sectionGuardRelease('expiry');
                return;
            }
            // 解析期：直接判定（不等静默期）；之后（SPA 切换）才走 160ms 静默
            if (document.readyState === 'loading') sectionAttempt();
            else sectionSchedule();
        } catch (e) {
            sectionStop();
            sectionGuardRelease('unload');
        }
    });
    try { CommunitySectionState.observer.observe(document, { childList: true, subtree: true }); } catch (e) {
        CommunitySectionState.observer = null;
    }
}

/** SPA 后 DOM 静默再判定：旧树先到，等新树落地 */
function sectionSchedule() {
    if (CommunitySectionState.timer) return;
    CommunitySectionState.timer = setTimeout(() => {
        try { sectionAttempt(); } catch (e) { sectionStop(); sectionGuardRelease('unload'); }
    }, SECTION_QUIET_MS);
}

/* ---------------------------------------------------------------- 判定与执行 */

/**
 * 一次判定。四条互斥出口：显式 section / 已是 All / 真实手选 / 改写为 All。
 * @returns {{section:string, reason:string, path:string, target:string}}
 */
function sectionAttempt() {
    CommunitySectionState.timer = 0;
    if (!CommunitySectionState.enabled) return sectionStatus('off', '模块已关闭', '');

    const path = sectionLivePath();
    if (path === null) { sectionStop(); sectionGuardRelease('unload'); return sectionStatus('unsupported', 'document 已卸载', ''); }
    if (!path) {
        sectionStop();
        sectionGuardRelease('route');
        return sectionStatus('unsupported', '不是社区页/作者列表路径', '');
    }
    const search = sectionLiveSearch();
    if (search === null) { sectionStop(); sectionGuardRelease('unload'); return sectionStatus('unsupported', 'document 已卸载', ''); }

    const key = sectionManualKey(path);
    const parsed = sectionParseSearch(search);
    const identity = sectionIdentity(path);

    /* ① 显式非 all 的 section：历史条目/链接/书签优先，原样保留并记为显式选择 */
    if (parsed.section !== null && parsed.section !== '' && parsed.section !== 'all') {
        sectionManualSet(key, parsed.section);
        sectionDecide(identity, 'explicit', 'URL 已有显式分区，保持原样', path);
        sectionStop();
        sectionGuardRelease('explicit-section');
        return sectionStatus('explicit', 'URL 已有显式分区，保持原样', path);
    }
    /* ② 空显式参数（?section=）：同样视为显式，不改写 */
    if (parsed.section === '') {
        sectionDecide(identity, 'explicit', 'URL 有空显式 section 参数，保持原样', path);
        sectionStop();
        sectionGuardRelease('explicit-empty');
        return sectionStatus('explicit', 'URL 有空显式 section 参数，保持原样', path);
    }
    /* ③ 已经是 section=all（本模块签名或用户选择）：默认态，不动 */
    if (parsed.section === 'all') {
        sectionDecide(identity, 'already-all', 'URL 已是 section=all，不改', path);
        sectionStop();
        sectionGuardRelease('already-all');
        return sectionStatus('already-all', 'URL 已是 section=all，不改', path);
    }
    /* ④ 有真实手选：保留（含手选回第一档后站点删掉参数的情况） */
    if (sectionManualGet(key) !== null) {
        sectionDecide(identity, 'manual', '本社区有真实手选，保持原样', path);
        sectionStop();
        sectionGuardRelease('manual-section');
        return sectionStatus('manual', '本社区有真实手选，保持原样', path);
    }
    const prior = CommunitySectionState.decided.get(identity);
    if (prior) {
        sectionStop();
        /* 已经发起 replace 时保持遮挡（导航还在路上）；否则这条历史条目无事可做，解除遮挡。
         * 回报的是当初记下的终态：no-sections / already-all 这类结论必须可重复读回，
         * 不能被后续 tick 覆盖成 done（否则测试与诊断都看不到真实结论）。 */
        /* reason 字段只记录「遮挡的生命周期原因」；终态名留在 status.section 里，
         * 否则 guard.reason 会混装安装原因与终态名，答不出「为什么现在被遮着」。 */
        if (!CommunitySectionState.navigating) sectionGuardRelease('decided');
        return sectionStatus(prior.section, prior.reason, path, prior.target);
    }
    if (Date.now() > CommunitySectionState.deadline) {
        sectionDecide(identity, 'timeout', '等待超时（DOM 没有出现可判定的分区组）', path);
        sectionStop();
        sectionGuardRelease('timeout');
        return sectionStatus('timeout', '等待超时（DOM 没有出现可判定的分区组）', path);
    }

    /* 遮挡时机分两种：
     *   · 冷启动解析期（readyState=loading）：目标路由已确定无 section、无手选，SSR 里
     *     第一档就是错的，立刻遮挡避免露出错误列表 —— 这是 v1.0.10 的闪烁修复。
     *   · SPA 中间态（readyState 已完成）：分区组可能只是还没渲染，此时页面未必错，
     *     遮挡会把正确内容藏起来。等到分区组出现、确认选中项不是 All 再挂。 */
    /* 冷启动 = 本文档第一次判定目标路由。SPA 返回/切换时已判定过，分区组可能只是还没
     * 渲染完，那种情况下不能提前遮挡（否则会把本来就正确的列表藏起来）。 */
    const coldStart = !CommunitySectionState.attempted;
    CommunitySectionState.attempted = true;
    if (coldStart) sectionGuardInstall('parse', identity);
    if (!document.body) return sectionStatus('waiting', 'document.body 未就绪', path);

    /* 旧 DOM 竞态守卫，必须在任何「选中值」判定之前：
     * head 的 canonical 指向别的路由 = 当前 DOM 还是上一次路由的树。
     * dependants 页的 canonical 是所属包详情（parent），两种都算「本文档」；跨包/跨社区仍判 stale。 */
    const canonical = sectionCanonicalPath();
    if (!sectionCanonicalMatches(canonical, path)) {
        /* 旧树竞态：URL 已经是目标路由，但 DOM 还是上一次路由的树。
         * 这种情况下我们**已经确定**要改写成 All（目标路由无 section、无手选），
         * 旧树里的列表不该被看到，因此照旧遮挡；只是还没法判定选中项。 */
        sectionGuardInstall('stale', identity);
        sectionSchedule();
        return sectionStatus('stale', 'DOM 仍属于上一个路由（canonical 不匹配），等待新树', path);
    }

    const group = sectionFindGroup();
    if (!group) {
        /* 没有分区组。SSR 冷启动时两个分区组都排在计数容器之前，所以「外壳已出现」
         * 曾经足以定论；但 SPA 从模组详情页返回社区是分阶段渲染的——外壳与卡片先到、
         * 分区组后到，那时若立刻判 no-sections，decided 会把它钉死，返回后的列表就
         * 停在站点默认的第一档（Mods (excluding AI)）。
         * 现在要求「文档加载完成 + 外壳出现后再过 SECTION_NO_SECTIONS_GRACE_MS 仍无分区组」
         * 才认定为确实没有分区；中间态一律继续等待，且不写 decided。 */
        if (!sectionListingShellSeen()) {
            CommunitySectionState.shellSeenAt.delete(identity);
            sectionSchedule();
            return sectionStatus('waiting', '本页还没有带 All 的分区单选组', path);
        }
        const seenAt = CommunitySectionState.shellSeenAt.get(identity) || 0;
        if (!seenAt) {
            CommunitySectionState.shellSeenAt.set(identity, Date.now());
            sectionSchedule();
            return sectionStatus('waiting', '列表外壳已出现，等待分区组渲染', path);
        }
        /* 文档加载完成是「页面不会再长出分区组」的最强信号；但站点存在长轮询/长连接页面，
         * readyState 可能长时间停在 interactive。因此加载完成只是充分条件之一，
         * 不是必要条件：确认窗口过完、且已等满三倍窗口，同样定论（否则会一路耗到预算超时，
         * 期间遮挡一直挂着）。 */
        const elapsed = Date.now() - seenAt;
        const settled = elapsed >= SECTION_NO_SECTIONS_GRACE_MS &&
            (document.readyState === 'complete' || elapsed >= SECTION_NO_SECTIONS_GRACE_MS * 3);
        if (settled) {
            CommunitySectionState.shellSeenAt.delete(identity);
            sectionDecide(identity, 'no-sections', '本页确实没有分区组（外壳出现后确认窗口内仍无），不改', path);
            sectionStop();
            sectionGuardRelease('no-sections');
            return sectionStatus('no-sections', '本页确实没有分区组（外壳出现后确认窗口内仍无），不改', path);
        }
        sectionSchedule();
        return sectionStatus('waiting', '分区组可能还在渲染，继续等待', path);
    }
    /* 分区组出现了：清掉「只有外壳」的观察起点 */
    CommunitySectionState.shellSeenAt.delete(identity);
    const checked = sectionCheckedValue(group);
    if (checked === null) {
        sectionSchedule();
        return sectionStatus('waiting', '分区单选组还没有选中项（等待解析完成）', path);
    }
    if (checked === 'all') {
        sectionDecide(identity, 'already-all', '默认已经是 All，不改', path);
        sectionStop();
        sectionGuardRelease('already-all');
        return sectionStatus('already-all', '默认已经是 All，不改', path);
    }

    /* 到这里才确定「当前是站点默认的第一档，需要改写成 All」：此刻挂遮挡，
     * 把会显示错误状态的计数/列表/非 All 选中标签藏到 replace 生效为止。
     * 放在这里而不是更早，是为了避免在「分区组还没渲染出来」的中间态遮挡正确内容。 */
    sectionGuardInstall('parse', identity);

    /* 动手前最后一次核对：这期间站点/用户可能已经改了 URL 或换了节点 */
    const nowPath = sectionLivePath();
    const nowSearch = sectionLiveSearch();
    if (nowPath === null || nowSearch === null) {
        sectionStop();
        sectionGuardRelease('unload');
        return sectionStatus('unsupported', 'document 已卸载', path);
    }
    if (nowPath !== path) return sectionStatus('stale', '路径已变化，放弃本次', path);
    const nowParsed = sectionParseSearch(nowSearch);
    if (nowParsed.section !== null) {
        sectionDecide(identity, 'explicit', '出现显式 section 参数，放弃本次', path);
        sectionStop();
        sectionGuardRelease('explicit');
        return sectionStatus('explicit', '出现显式 section 参数，放弃本次', path);
    }
    if (sectionManualGet(key) !== null) {
        sectionDecide(identity, 'manual', '判定期间出现真实手选，放弃本次', path);
        sectionStop();
        sectionGuardRelease('manual-section');
        return sectionStatus('manual', '判定期间出现真实手选，放弃本次', path);
    }
    if (!group.isConnected) {
        sectionSchedule();
        return sectionStatus('waiting', '分区单选组已从 DOM 移除', path);
    }

    // 一次性：先记账再导航，失败也不重试，避免任何形式的循环
    let target = '';
    try {
        target = sectionTargetUrl();
    } catch (e) {
        sectionGuardRelease('failed');
        return sectionStatus('failed', '读取 location 失败：' + String((e && e.message) || e), path);
    }
    /* 终态必须在 replace **成功之后**才记为 applied：replace 可能抛错（被拦、
     * 文档已卸载），若先记 applied，后续 tick 会一直回报「已改写」而 URL 从未变过，
     * 且 decided 命中后不再重试，状态与事实脱节。 */
    CommunitySectionState.replaced = target;
    CommunitySectionState.navigating = true;
    sectionStop();
    /* 发起导航后继续遮挡，但只留一个兜底上限：导航若被取消（beforeunload 等）也会解除 */
    sectionGuardInstall('navigating', identity);
    sectionGuardArm(SECTION_GUARD_NAV_MS);
    try {
        location.replace(target);
    } catch (e) {
        CommunitySectionState.navigating = false;
        sectionGuardRelease('failed');
        return sectionStatus('failed', 'replace 失败：' + String((e && e.message) || e), path, target);
    }
    sectionDecide(identity, 'applied', '已发起一次 replace，只追加 section=all（保留分类等查询值与 hash）', target);
    return sectionStatus('applied', '已发起一次 replace，只追加 section=all（保留分类等查询值与 hash）', path, target);
}

/** 路由变化入口（bootstrap 的 watchUrl tick 调用；测试也可直接调用） */
function communitySectionSync() {
    if (!CommunitySectionState.enabled) return sectionStatus('off', '模块已关闭', '');
    if (!(State.site && State.site.id === 'thunderstore')) {
        sectionStop();
        sectionGuardRelease('site');
        return sectionStatus('unsupported', '不是 Thunderstore', '');
    }
    const path = sectionLivePath();
    if (path === null) { sectionStop(); sectionGuardRelease('unload'); return sectionStatus('unsupported', 'document 已卸载', ''); }
    if (!path) {
        sectionStop();
        sectionGuardRelease('route');
        return sectionStatus('unsupported', '不是社区页/作者列表路径', '');
    }
    const search = sectionLiveSearch();
    if (search === null) { sectionStop(); sectionGuardRelease('unload'); return sectionStatus('unsupported', 'document 已卸载', ''); }

    /* 清空筛选 = 恢复默认：本次路由变化由筛选区交互引起，且 URL 既无 section 也无分类 */
    const touchKey = CommunitySectionState.filterTouchKey;
    if (touchKey) {
        CommunitySectionState.filterTouchKey = '';
        const parsed = sectionParseSearch(search);
        if (parsed.section === null && !parsed.hasCategories) sectionManualClear(touchKey);
    }

    // 新的目标路径：重开等待预算 + 观察者（同一路径的 query tick 不延长预算）
    if (CommunitySectionState.lastPath !== path) {
        CommunitySectionState.lastPath = path;
        CommunitySectionState.navigating = false;
        CommunitySectionState.deadline = Date.now() + SECTION_BUDGET_MS;
    }
    sectionObserve();
    return sectionAttempt();
}

/** 启动：解析期就开始工作（document-start 时 body/根元素可能都还没有） */
function communitySectionBoot() {
    CommunitySectionState.site = State.site ? State.site.id : '';
    if (!(State.site && State.site.id === 'thunderstore')) {
        return sectionStatus('unsupported', '不是 Thunderstore', '');
    }
    sectionWatchInteractions();
    sectionWatchLifecycle();
    return communitySectionSync();
}

function communitySectionStatus() {
    const st = CommunitySectionState.status;
    return {
        section: st.section,
        reason: st.reason,
        path: st.path,
        target: st.target,
        replaced: CommunitySectionState.replaced,
        manualSections: Array.from(CommunitySectionState.manualSections.entries()),
        decided: Array.from(CommunitySectionState.decided.keys()),
        guard: { applied: SectionGuard.applied, reason: SectionGuard.reason },
        enabled: CommunitySectionState.enabled,
    };
}

/* ---------------------------------------------------------------- 交互捕获 */

/* 生命周期：离开页面 / bfcache 恢复都解除遮挡并停止观察，回到前台按当前 URL 重新判定。
 * 只挂在 window 上，不改站点对象。 */
function sectionWatchLifecycle() {
    if (sectionWatchLifecycle.done) return;
    sectionWatchLifecycle.done = true;
    window.addEventListener('pagehide', () => {
        CommunitySectionState.navigating = false;
        sectionStop();
        sectionGuardRelease('pagehide');
    });
    window.addEventListener('pageshow', (ev) => {
        if (!ev || !ev.persisted) return;
        CommunitySectionState.navigating = false;
        sectionStop();
        sectionGuardRelease('bfcache');
        SectionGuard.entry = '';      // 恢复的是一条新机会：允许重新遮挡
        /* bfcache 恢复的文档可能仍停在「要改写」的路径上：重置冷启动标记，
         * 让它像冷启动一样立刻遮挡，而不是等分区组渲染完才遮。 */
        CommunitySectionState.attempted = false;
        communitySectionSync();
    });
}

/* 真实手选：只有分区单选上的 click 与选择类按键才算；脚本自己补的 section=all 不算。
 * 分类（多选）不写进手选记忆——它由 URL 承载，且默认 All 不得抹掉它。 */
function sectionWatchInteractions() {
    if (sectionWatchInteractions.done) return;
    sectionWatchInteractions.done = true;

    /* 键与判定同口径：dependants 页按所属包详情单独记账，其它页仍是社区 slug */
    const keyNow = () => sectionManualKey(sectionLivePath() || '');

    const onPick = (ev) => {
        try {
            const target = ev && ev.target;
            if (!target || typeof target.closest !== 'function') return;
            let group = null;
            try { group = target.closest('[role="radiogroup"]'); } catch (e) { group = null; }
            if (!group || !sectionIsSectionsGroup(group)) return;
            const key = keyNow();
            if (!key) return;
            /* 点分区 = 自己的语义，顺手作废之前可能挂着的「清空筛选」标记 */
            CommunitySectionState.filterTouchKey = '';
            const value = String((ev.target.getAttribute && ev.target.getAttribute('value')) || '');
            if (ev.type === 'keydown') {
                /* 方向键/Home/End/Enter/Space 会改变 Radix 选中项，但此时还读不到目标值：
                 * 先记为「手选、值未知」（''），下一轮若 URL 出现非 all 的 section 会被更正。 */
                if (!/^(ArrowUp|ArrowDown|ArrowLeft|ArrowRight|Home|End|Enter| )$/.test(String(ev.key || ''))) return;
                sectionManualSet(key, sectionManualGet(key) || '');
                sectionStop();
                sectionGuardRelease('manual-key');
                sectionStatus('manual', '键盘操作过分区组，本条路径不再改写', sectionLivePath() || '');
                return;
            }
            if (value === 'all') {
                // 选 All = 回到默认：清掉手选记忆，让默认逻辑生效
                sectionManualClear(key);
                sectionStatus('default', '用户选择了 All，恢复默认', sectionLivePath() || '');
            } else {
                sectionManualSet(key, value);
                sectionStop();
                sectionGuardRelease('manual-click');
                sectionStatus('manual', '用户手动选择了分区，本条路径不再改写', sectionLivePath() || '');
            }
        } catch (e) {
            sectionStop();   // 卸载中的事件回调：就地停掉
            sectionGuardRelease('unload');
        }
    };

    /* 筛选区交互：只用来识别「清空筛选」。分区组本身也在筛选区里，但分区单选有自己的语义
     * （见 onPick），绝不能把「点分区」当成「清空筛选」，否则手选会被立刻清掉。 */
    const onFilter = (ev) => {
        try {
            const target = ev && ev.target;
            if (!target || typeof target.closest !== 'function') return;
            let inFilters = null;
            try { inFilters = target.closest(SECTION_FILTER_SELECTOR); } catch (e) { inFilters = null; }
            if (!inFilters) return;
            let inRadios = null;
            try { inRadios = target.closest('[role="radiogroup"]'); } catch (e) { inRadios = null; }
            if (inRadios) return;
            const key = keyNow();
            if (!key) return;
            CommunitySectionState.filterTouchKey = key;
        } catch (e) { /* 卸载中 */ }
    };

    document.addEventListener('click', onPick, true);
    document.addEventListener('keydown', onPick, true);
    document.addEventListener('click', onFilter, true);
}
