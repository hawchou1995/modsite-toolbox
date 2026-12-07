/* =============================================================================
 * community-section.js —— Thunderstore 社区页 / 作者列表页默认分区选 All
 *
 * 站点现状（2026-12-07 实测 SSR，见 docs/evidence/thunderstore-section-2026-12-07.md）：
 *   · /c/<社区>/ 与 /c/<社区>/p/<作者>/ 都有 <details><summary>Sections</summary>
 *     里的 Radix 单选组 div[role="radiogroup"].radio-group：
 *       <label class="radio-group__label …">
 *         <button role="radio" aria-checked="true|false" data-state="checked|unchecked" value="all|uuid">
 *         <input type="radio" value="all|uuid">All
 *   · 不带 section 参数时服务端默认选**第一个真实分区**（gtfo / riskofrain2 都是
 *     「Mods (excluding AI)」），All 是固定哨兵 value="all"（= 含 AI 的全部包）。
 *   · 官方 PackageSearchLogic 在**手选第一个分区**后会删掉 section 参数，
 *     因此「URL 没有 section」既可能是首次进入，也可能是用户手选回了第一分区。
 *
 * 机制：一次 location.replace（只追加 section=all，raw query 与 hash 原样保留）。
 *   · 服务端已实测 /c/<社区>/?section=all 与 /c/<社区>/p/<作者>/?section=all 均为
 *     HTTP 200 且 SSR 里 All 就是选中项 → 不依赖客户端水合，列表由后端真实渲染。
 *   · 不用 synthetic click：SSR 尚未水合时点原生控件可能什么都不发生（假成功），
 *     也不想赌 Radix 的点击会保留其它查询参数与 hash。replace 是**显式一次**的导航，
 *     不写 history.pushState/replaceState 伪造 URL，不 patch fetch/XHR/定时器，
 *     不新增任何权限层钩子。
 *   · replace 是整篇文档导航：新文档 URL 自带 section=all，本模块在新文档里什么都不做，
 *     因此不可能形成导航循环。
 *
 * 记账（都在**当前文档**内）：
 *   · identity = pathname + '|' + history.state.key —— 一个 identity 只判定一次；
 *     React Router 每推进一个历史条目都会给 state.key，所以「重新点进同一个作者」是新 identity，
 *     而「同一次进入里的 query tick」不是。没有 state.key 时退化为整条 URL。
 *   · userChosen = 已经带显式 section（含空显式参数/重复项）或用户手动点过分区组的 pathname：
 *     这些路径一律不再碰。这样「手选第一分区 → section 被站点删掉」不会被重新改写成 All。
 *   · 每条路径的等待预算有上限（默认 15s），到点即停并记账，静态无分区页不会一直轮询。
 *
 * 只处理「确有 All 选项且当前默认不是 All」的列表；包详情页、404、没有分区组的社区、
 * 其他站点、URL 已带 section 的页面一律不改。
 * ========================================================================== */

const SECTION_KEY = 'section';
const SECTION_QUIET_MS = 160;         // DOM 静默期：连续变更停止后再判定
const SECTION_SUMMARY_TEXT = /^(?:sections|分区)$/i;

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
    /** @type {Set<string>} 已由 URL 明确或用户手选过的 pathname：不再改写 */
    userChosen: new Set(),
    observer: null,
    timer: 0,
    deadline: 0,
    lastPath: '',
    replaced: '',           // 最近一次发起 replace 的目标 URL（诊断用）
    status: { section: 'idle', reason: '', path: '', target: '' },
};

/* ---------------------------------------------------------------- URL 判定 */

/** 只有社区首页 /c/<社区>/ 与作者列表 /c/<社区>/p/<作者>/ 是目标列表 */
function sectionTargetPath(pathname) {
    const p = typeof pathname === 'string' ? pathname : '';
    if (/^\/c\/[^/]+\/?$/.test(p)) return p;
    if (/^\/c\/[^/]+\/p\/[^/]+\/?$/.test(p)) return p;
    return '';
}

/** 查询串里是否存在 section 键：含空显式参数（?section=）、重复项与百分号编码形态。
 *  存在即视为用户/站点的显式选择，本模块一律不动。 */
function sectionExplicit(search) {
    let s = typeof search === 'string' ? search : '';
    if (s.charAt(0) === '?') s = s.slice(1);
    if (!s) return false;
    for (const part of s.split('&')) {
        if (!part) continue;
        const eq = part.indexOf('=');
        const raw = (eq === -1 ? part : part.slice(0, eq)).replace(/\+/g, ' ');
        let key = raw;
        try { key = decodeURIComponent(raw); } catch (e) { key = raw; }
        if (key === SECTION_KEY) return true;
    }
    return false;
}

/** 目标 URL：只追加 section=all，raw query（含重复项/空值）与 hash 逐字保留 */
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
 *  没有 canonical（站点改版/测试夹具）时返回 null，由静默期与其余判定兜底。 */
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

function sectionObserve() {
    if (CommunitySectionState.observer || typeof MutationObserver !== 'function') return;
    if (!document.body) return;
    CommunitySectionState.observer = new MutationObserver(() => {
        // 卸载中的回调一律就地停掉，不抛错、不重排
        try {
            if (!CommunitySectionState.enabled) return;
            const path = sectionLivePath();
            if (path === null) { sectionStop(); return; }
            if (!path || CommunitySectionState.userChosen.has(path)) return;
            const search = sectionLiveSearch();
            if (search === null) { sectionStop(); return; }
            if (sectionExplicit(search)) return;
            if (Date.now() > CommunitySectionState.deadline) { sectionStop(); return; }
            sectionSchedule();
        } catch (e) {
            sectionStop();
        }
    });
    CommunitySectionState.observer.observe(document.body, { childList: true, subtree: true });
}

/** DOM 静默后再判定：SPA 切换时旧树先到，等新树落地 */
function sectionSchedule() {
    if (CommunitySectionState.timer) return;
    CommunitySectionState.timer = setTimeout(() => {
        try { sectionAttempt(); } catch (e) { sectionStop(); }
    }, SECTION_QUIET_MS);
}

/* ---------------------------------------------------------------- 判定与执行 */

/**
 * 一次判定：条件全满足才发起一次 location.replace。
 * @returns {{section:string, reason:string, path:string, target:string}}
 */
function sectionAttempt() {
    CommunitySectionState.timer = 0;
    if (!CommunitySectionState.enabled) return sectionStatus('off', '模块已关闭', '');

    const path = sectionLivePath();
    if (path === null) { sectionStop(); return sectionStatus('unsupported', 'document 已卸载', ''); }
    if (!path) { sectionStop(); return sectionStatus('unsupported', '不是社区页/作者列表路径', ''); }
    if (CommunitySectionState.userChosen.has(path)) {
        sectionStop();
        return sectionStatus('user-choice', '本条路径已有显式分区或用户手选，保持原样', path);
    }
    const search = sectionLiveSearch();
    if (search === null) { sectionStop(); return sectionStatus('unsupported', 'document 已卸载', ''); }
    if (sectionExplicit(search)) {
        // 显式 section（含空值/重复项）：记账后彻底放手，用户之后再手选回第一分区也不会被改写
        CommunitySectionState.userChosen.add(path);
        sectionStop();
        return sectionStatus('explicit', 'URL 已有显式 section 参数，保持原样', path);
    }

    const identity = sectionIdentity(path);
    if (CommunitySectionState.decided.has(identity)) {
        sectionStop();
        return sectionStatus('done', '本历史条目已判定过，不改', path);
    }
    if (Date.now() > CommunitySectionState.deadline) {
        // 预算到点：记账并停，不保留观察者，静态无分区页不会一直轮询
        CommunitySectionState.decided.add(identity);
        sectionStop();
        return sectionStatus('timeout', '等待超时（DOM 没有出现可判定的分区组）', path);
    }
    if (!document.body) { sectionStop(); return sectionStatus('waiting', 'document.body 未就绪', path); }

    const group = sectionFindGroup();
    if (!group) {
        sectionSchedule();
        return sectionStatus('waiting', '本页还没有带 All 的分区单选组', path);
    }
    /* 旧 DOM 竞态守卫，必须在任何「选中值」判定之前：
     * head 的 canonical 指向别的路由 = 当前 DOM 还是上一次路由的树。
     * 反例（真实存在的顺序）：从 /c/A/?section=all 跳到 /c/B/ 时旧树仍在，All 仍是选中项；
     * 若不先验 canonical，就会把 B 判成 already-all 并记账，B 的真 DOM 到来后也不再处理。 */
    const canonical = sectionCanonicalPath();
    if (canonical && !sectionSamePath(canonical, path)) {
        sectionSchedule();
        return sectionStatus('stale', 'DOM 仍属于上一个路由（canonical 不匹配），等待新树', path);
    }
    const checked = sectionCheckedValue(group);
    if (checked === null) {
        sectionSchedule();
        return sectionStatus('waiting', '分区单选组还没有选中项（等待解析完成）', path);
    }
    if (checked === 'all') {
        CommunitySectionState.decided.add(identity);
        sectionStop();
        return sectionStatus('already-all', '默认已经是 All，不改', path);
    }
    /* 动手前最后一次核对：这期间站点可能已经自己改过 URL 或换了节点 */
    const nowPath = sectionLivePath();
    const nowSearch = sectionLiveSearch();
    if (nowPath === null || nowSearch === null) {
        sectionStop();
        return sectionStatus('unsupported', 'document 已卸载', path);
    }
    if (nowPath !== path) return sectionStatus('stale', '路径已变化，放弃本次', path);
    if (sectionExplicit(nowSearch)) {
        CommunitySectionState.userChosen.add(path);
        sectionStop();
        return sectionStatus('explicit', '出现显式 section 参数，放弃本次', path);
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
        return sectionStatus('failed', '读取 location 失败：' + String((e && e.message) || e), path);
    }
    CommunitySectionState.decided.add(identity);
    CommunitySectionState.replaced = target;
    sectionStop();
    sectionStatus('applied', '已发起一次 replace，只追加 section=all（保留其它查询值与 hash）', path, target);
    try {
        location.replace(target);
    } catch (e) {
        return sectionStatus('failed', 'replace 失败：' + String((e && e.message) || e), path, target);
    }
    return CommunitySectionState.status;
}

/** 路由变化入口（bootstrap 的 watchUrl tick 调用；测试也可直接调用） */
function communitySectionSync() {
    if (!CommunitySectionState.enabled) return sectionStatus('off', '模块已关闭', '');
    if (!(State.site && State.site.id === 'thunderstore')) {
        sectionStop();
        return sectionStatus('unsupported', '不是 Thunderstore', '');
    }
    const path = sectionLivePath();
    if (path === null) { sectionStop(); return sectionStatus('unsupported', 'document 已卸载', ''); }
    if (!path) { sectionStop(); return sectionStatus('unsupported', '不是社区页/作者列表路径', ''); }
    if (CommunitySectionState.userChosen.has(path)) {
        sectionStop();
        return sectionStatus('user-choice', '本条路径已有显式分区或用户手选，保持原样', path);
    }
    const search = sectionLiveSearch();
    if (search === null) { sectionStop(); return sectionStatus('unsupported', 'document 已卸载', ''); }
    if (sectionExplicit(search)) {
        CommunitySectionState.userChosen.add(path);
        sectionStop();
        return sectionStatus('explicit', 'URL 已有显式 section 参数，保持原样', path);
    }
    // 新的目标路径：重开等待预算 + 观察者（同一路径的 query tick 不延长预算）
    if (CommunitySectionState.lastPath !== path) {
        CommunitySectionState.lastPath = path;
        CommunitySectionState.deadline = Date.now() + SECTION_BUDGET_MS;
    }
    sectionObserve();
    return sectionAttempt();
}

/** 启动：document-start 时 body 可能还没解析出来，等到 DOMContentLoaded 再判定 */
function communitySectionBoot() {
    CommunitySectionState.site = State.site ? State.site.id : '';
    if (State.site && State.site.id === 'thunderstore') sectionWatchUserChoice();
    if (document.body) { return communitySectionSync(); }
    document.addEventListener('DOMContentLoaded', () => { communitySectionSync(); }, { once: true });
    return sectionStatus('waiting', '等待 DOMContentLoaded', '');
}

function communitySectionStatus() {
    const st = CommunitySectionState.status;
    return {
        section: st.section,
        reason: st.reason,
        path: st.path,
        target: st.target,
        replaced: CommunitySectionState.replaced,
        userChosen: Array.from(CommunitySectionState.userChosen),
        decided: Array.from(CommunitySectionState.decided),
        enabled: CommunitySectionState.enabled,
    };
}

/* 用户手选保护：分区组里的真实点击/键盘操作即视为「用户自己选了」，该 pathname 之后一律不改写。
 * 本模块自己不合成点击（走 replace），因此这里收到的都是用户或站点自己的交互。 */
function sectionWatchUserChoice() {
    if (sectionWatchUserChoice.done) return;
    sectionWatchUserChoice.done = true;
    const onUserPick = (ev) => {
        try {
            const target = ev && ev.target;
            if (!target || typeof target.closest !== 'function') return;
            let group = null;
            try { group = target.closest('[role="radiogroup"]'); } catch (e) { group = null; }
            if (!group || !sectionIsSectionsGroup(group)) return;
            const path = sectionLivePath();
            if (!path) return;
            CommunitySectionState.userChosen.add(path);
            sectionStop();
            sectionStatus('user-choice', '用户手动操作过分区组，本条路径不再改写', path);
        } catch (e) {
            sectionStop();   // 卸载中的事件回调：就地停掉
        }
    };
    document.addEventListener('click', onUserPick, true);
    document.addEventListener('keydown', onUserPick, true);
}
