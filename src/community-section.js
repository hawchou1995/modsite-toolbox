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
const SECTION_QUIET_MS = 160;         // SPA 后的 DOM 静默期（解析期不走这条）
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
    /** @type {Set<string>} 已判定过的 identity（pathname|history.state.key） */
    decided: new Set(),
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

/** 目标 URL：只追加 section=all，raw query（含分类/重复项/空值）与 hash 逐字保留 */
function sectionTargetUrl() {
    const raw = location.search || '';
    let search;
    if (!raw || raw === '?') search = '?' + SECTION_KEY + '=all';
    else search = raw + '&' + SECTION_KEY + '=all';
    return location.pathname + search + (location.hash || '');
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
        CommunitySectionState.decided.add(identity);
        sectionStop();
        sectionGuardRelease('explicit-section');
        return sectionStatus('explicit', 'URL 已有显式分区，保持原样', path);
    }
    /* ② 空显式参数（?section=）：同样视为显式，不改写 */
    if (parsed.section === '') {
        CommunitySectionState.decided.add(identity);
        sectionStop();
        sectionGuardRelease('explicit-empty');
        return sectionStatus('explicit', 'URL 有空显式 section 参数，保持原样', path);
    }
    /* ③ 已经是 section=all（本模块签名或用户选择）：默认态，不动 */
    if (parsed.section === 'all') {
        CommunitySectionState.decided.add(identity);
        sectionStop();
        sectionGuardRelease('already-all');
        return sectionStatus('already-all', 'URL 已是 section=all，不改', path);
    }
    /* ④ 有真实手选：保留（含手选回第一档后站点删掉参数的情况） */
    if (sectionManualGet(key) !== null) {
        CommunitySectionState.decided.add(identity);
        sectionStop();
        sectionGuardRelease('manual-section');
        return sectionStatus('manual', '本社区有真实手选，保持原样', path);
    }
    if (CommunitySectionState.decided.has(identity)) {
        sectionStop();
        /* 已经发起 replace 时保持遮挡（导航还在路上）；否则这条历史条目无事可做，解除遮挡 */
        if (!CommunitySectionState.navigating) sectionGuardRelease('done');
        return sectionStatus('done', '本历史条目已判定过，不改', path);
    }
    if (Date.now() > CommunitySectionState.deadline) {
        CommunitySectionState.decided.add(identity);
        sectionStop();
        sectionGuardRelease('timeout');
        return sectionStatus('timeout', '等待超时（DOM 没有出现可判定的分区组）', path);
    }

    /* 走到这里才确定「要改写成 All」：先上遮挡，再判定 */
    sectionGuardInstall('parse', identity);
    if (!document.body) return sectionStatus('waiting', 'document.body 未就绪', path);

    /* 旧 DOM 竞态守卫，必须在任何「选中值」判定之前：
     * head 的 canonical 指向别的路由 = 当前 DOM 还是上一次路由的树。
     * dependants 页的 canonical 是所属包详情（parent），两种都算「本文档」；跨包/跨社区仍判 stale。 */
    const canonical = sectionCanonicalPath();
    if (!sectionCanonicalMatches(canonical, path)) {
        sectionSchedule();
        return sectionStatus('stale', 'DOM 仍属于上一个路由（canonical 不匹配），等待新树', path);
    }

    const group = sectionFindGroup();
    if (!group) {
        /* 计数容器已出现而仍无分区组：本页确实没有分区（站点 SSR 两个分区组都排在它之前） */
        if (sectionListingShellSeen()) {
            CommunitySectionState.decided.add(identity);
            sectionStop();
            sectionGuardRelease('no-sections');
            return sectionStatus('no-sections', '本页没有分区组，不改', path);
        }
        sectionSchedule();
        return sectionStatus('waiting', '本页还没有带 All 的分区单选组', path);
    }
    const checked = sectionCheckedValue(group);
    if (checked === null) {
        sectionSchedule();
        return sectionStatus('waiting', '分区单选组还没有选中项（等待解析完成）', path);
    }
    if (checked === 'all') {
        CommunitySectionState.decided.add(identity);
        sectionStop();
        sectionGuardRelease('already-all');
        return sectionStatus('already-all', '默认已经是 All，不改', path);
    }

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
        CommunitySectionState.decided.add(identity);
        sectionStop();
        sectionGuardRelease('explicit');
        return sectionStatus('explicit', '出现显式 section 参数，放弃本次', path);
    }
    if (sectionManualGet(key) !== null) {
        CommunitySectionState.decided.add(identity);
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
    CommunitySectionState.decided.add(identity);
    CommunitySectionState.replaced = target;
    CommunitySectionState.navigating = true;
    sectionStop();
    /* 发起导航后继续遮挡，但只留一个兜底上限：导航若被取消（beforeunload 等）也会解除 */
    sectionGuardInstall('navigating', identity);
    sectionGuardArm(SECTION_GUARD_NAV_MS);
    sectionStatus('applied', '已发起一次 replace，只追加 section=all（保留分类等查询值与 hash）', path, target);
    try {
        location.replace(target);
    } catch (e) {
        sectionGuardRelease('failed');
        return sectionStatus('failed', 'replace 失败：' + String((e && e.message) || e), path, target);
    }
    return CommunitySectionState.status;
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
        decided: Array.from(CommunitySectionState.decided),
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
