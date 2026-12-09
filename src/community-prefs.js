/* =============================================================================
 * community-prefs.js —— 社区主页真实筛选偏好的跨文档记忆（与视觉 guard 分离）
 *
 * 目标：用户在 **社区主页 /c/<社区>/** 上真实选择过分区（单选 `section`）或分类
 * （多选 `includedCategories` / `excludedCategories`）之后，同一标签页里以「裸主页」
 * 再次进入（详情 → 裸主页的整页新文档、详情 → 主页的 SPA 返回）时恢复这次真实选择。
 *
 * 记录的是**状态**而不是「URL 变了」：
 *   mode: 'all'   默认 All（没有选具体分区；分类可以同时存在）
 *         'first' 手选回第一档（站方因此删掉了 section 参数）
 *         'uuid'  具体分区
 *   include[] / exclude[] 分类（保持原顺序与重复项）
 * 规则：
 *   · 「All + 分类」是合法状态：选 All 不会清掉仍在 URL 里的分类。
 *   · 「第一档 + 无分类/有分类」也是合法状态：从 All 手选第一档不会被当成「清空」。
 *   · 只有「All 且没有任何分类」，或用户从未真实筛选过，才等于默认（不保存 / 删除）。
 *   · 只有真实分区单选 / 分类控件上的 click / 选择类键盘才算手选；普通点击、显式分享链接
 *     不会变成长期手选（显式链接只是「这次按链接来」）。
 *   · 恢复只作用于社区主页；离开主页（如作者页）时立即解除为了主页而注入的「已手选」抑制，
 *     不会把同社区作者页永久锁在默认 All 之外。
 *   · 「活动手选」按具体页面归属：默认模块的手选记忆按社区分键（主页与同社区作者页共用），
 *     这里额外记住这条手选是在哪个具体页面（主页 / 某个作者页）上做的，路由切到别的具体页面
 *     时先收回它 —— 作者页 / 另一个作者页因此回到独立默认 All，主页偏好仍按存储恢复。
 *   · 恢复只重写 section / includedCategories / excludedCategories，其它参数与 hash 原样保留。
 *   · 存储按标签页（sessionStorage）+ 社区分键，条数与 TTL 有上限；跨社区不串。
 * ========================================================================== */

const PREF_PREFIX = 'modsZh.pref.';
const PREF_INDEX = 'modsZh.prefIndex';
const PREF_MAX = 8;
const PREF_TTL_MS = 6 * 60 * 60 * 1000;   // 6 小时
const PREF_KEY_SECTION = 'section';
const PREF_KEY_INCLUDE = 'includedcategories';
const PREF_KEY_EXCLUDE = 'excludedcategories';
const PREF_SUMMARY_TEXT = /^(?:sections|分区)$/i;

const CommunityPrefsState = {
    /** @type {{slug:string, kind:'section'|'category', at:number}|null} 最近一次真实筛选交互 */
    pending: null,
    /** @type {{slug:string, value:string}|null} 我们为了主页而注入的「已手选」抑制 */
    suppressed: null,
    restored: '',         // 最近一次恢复的目标 URL（诊断）
    status: { prefs: 'idle', reason: '', target: '' },
};

/** 活动手选的具体页面归属：slug -> { path, value }。默认模块的手选 map 按社区分键，
 *  主页与同社区作者页共用一条，所以这里额外记住它是在哪个具体页面上做出来的。 */
const PrefScope = { marks: new Map() };

function prefStatus(prefs, reason, target) {
    CommunityPrefsState.status = { prefs, reason: reason || '', target: target || '' };
    return CommunityPrefsState.status;
}

/* ---------------------------------------------------------------- 存储 */

/** 存储区：优先 sessionStorage（本身就是按标签页）；测试可用 window.__MODS_ZH_PREFS_STORE__ 注入 */
function prefArea() {
    try {
        const injected = typeof window !== 'undefined' ? window.__MODS_ZH_PREFS_STORE__ : null;
        if (injected && typeof injected.getItem === 'function' && typeof injected.setItem === 'function') return injected;
    } catch (e) { /* ignore */ }
    try {
        const s = window.sessionStorage;
        if (!s) return null;
        const probe = '__modszh_pref_probe__';
        s.setItem(probe, '1');
        s.removeItem(probe);
        return s;
    } catch (e) { return null; }
}

function prefReadJson(key, fallback) {
    const area = prefArea();
    if (!area) return fallback;
    try {
        const raw = area.getItem(key);
        if (!raw) return fallback;
        const v = JSON.parse(raw);
        return v === null || v === undefined ? fallback : v;
    } catch (e) { return fallback; }
}

function prefWriteJson(key, value) {
    const area = prefArea();
    if (!area) return;
    try {
        if (value === null || value === undefined) area.removeItem(key);
        else area.setItem(key, JSON.stringify(value));
    } catch (e) { /* 配额/隐私模式 */ }
}

function prefIndexRead() {
    const list = prefReadJson(PREF_INDEX, []);
    return Array.isArray(list) ? list.filter((x) => typeof x === 'string' && x) : [];
}

function prefIndexTouch(slug) {
    const list = prefIndexRead().filter((x) => x !== slug);
    list.push(slug);
    while (list.length > PREF_MAX) prefWriteJson(PREF_PREFIX + list.shift(), null);
    prefWriteJson(PREF_INDEX, list);
}

function prefIndexDrop(slug) {
    prefWriteJson(PREF_INDEX, prefIndexRead().filter((x) => x !== slug));
}

/** 读取并归一化：兼容旧格式 { s, i, e }（s='' 视为第一档，s 为 uuid 视为具体分区） */
function prefRead(slug) {
    if (!slug) return null;
    const v = prefReadJson(PREF_PREFIX + slug, null);
    if (!v || typeof v !== 'object') return null;
    const at = Number(v.t || 0);
    if (!(Date.now() - at <= PREF_TTL_MS)) { prefClear(slug); return null; }
    const include = Array.isArray(v.i) ? v.i.map(String) : [];
    const exclude = Array.isArray(v.e) ? v.e.map(String) : [];
    let mode = '';
    let value = '';
    if (v.m === 'all' || v.m === 'first' || v.m === 'uuid') {
        mode = v.m;
        value = v.m === 'uuid' ? String(v.s || '') : '';
    } else if (Object.prototype.hasOwnProperty.call(v, 's')) {
        if (v.s) { mode = 'uuid'; value = String(v.s); }
        else mode = 'first';
    }
    if (!mode) return null;
    if (mode === 'uuid' && !value) return null;
    return { mode, value, include, exclude, at };
}

/**
 * 保存状态。空状态（All 且没有任何分类）等于默认 → 删除。
 * @param {{mode:'all'|'first'|'uuid', value?:string, include?:string[], exclude?:string[]}} state
 */
function prefSaveState(slug, state) {
    if (!slug || !state) return;
    const include = (state.include || []).map(String);
    const exclude = (state.exclude || []).map(String);
    const mode = state.mode;
    if (mode === 'all' && !include.length && !exclude.length) return prefClear(slug);
    if (mode === 'uuid' && !state.value) return prefClear(slug);
    prefWriteJson(PREF_PREFIX + slug, {
        m: mode,
        s: mode === 'uuid' ? String(state.value) : '',
        i: include,
        e: exclude,
        t: Date.now(),
    });
    prefIndexTouch(slug);
}

function prefClear(slug) {
    if (!slug) return;
    prefWriteJson(PREF_PREFIX + slug, null);
    prefIndexDrop(slug);
}

/* ---------------------------------------------------------------- URL */

/** 社区主页 slug：只有 /c/<社区>/ 算主页（作者页 /c/<社区>/p/<作者>/ 不算） */
function prefHomeSlug(pathname) {
    const m = /^\/c\/([^/]+)\/?$/.exec(typeof pathname === 'string' ? pathname : '');
    return m ? m[1] : '';
}

/** 社区 slug（/c/<slug>/ 或 /c/<slug>/p/<作者>/）：活动手选的作用域 */
function prefCommunitySlug(pathname) {
    const m = /^\/c\/([^/]+)/.exec(typeof pathname === 'string' ? pathname : '');
    return m ? m[1] : '';
}

/** 解析查询串：section（null=没有），include[] / exclude[]（保持原顺序与重复项） */
function prefParse(search) {
    let s = typeof search === 'string' ? search : '';
    if (s.charAt(0) === '?') s = s.slice(1);
    const out = { section: null, include: [], exclude: [], hasFilter: false };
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
        if (lower === PREF_KEY_SECTION) { if (out.section === null) out.section = val; continue; }
        if (lower === PREF_KEY_INCLUDE) { out.include.push(val); continue; }
        if (lower === PREF_KEY_EXCLUDE) { out.exclude.push(val); continue; }
    }
    out.hasFilter = out.section !== null || out.include.length > 0 || out.exclude.length > 0;
    return out;
}

/** 恢复目标：只重写 section / includedCategories / excludedCategories，其它参数与 hash 原样保留 */
function prefBuildUrl(sectionValue, include, exclude) {
    const keep = [];
    const raw = location.search || '';
    if (raw && raw !== '?') {
        for (const part of raw.slice(1).split('&')) {
            if (!part) continue;
            const rawKey = (part.split('=')[0] || '').replace(/\+/g, ' ');
            let key = rawKey;
            try { key = decodeURIComponent(rawKey); } catch (e) { key = rawKey; }
            const lower = key.toLowerCase();
            if (lower === PREF_KEY_SECTION || lower === PREF_KEY_INCLUDE || lower === PREF_KEY_EXCLUDE) continue;
            keep.push(part);                                   // 无关参数原样保留（含原始编码）
        }
    }
    if (sectionValue) keep.push('section=' + encodeURIComponent(sectionValue));
    for (const v of include || []) keep.push('includedCategories=' + encodeURIComponent(v));
    for (const v of exclude || []) keep.push('excludedCategories=' + encodeURIComponent(v));
    if (!keep.length) return '';
    return location.pathname + '?' + keep.join('&') + (location.hash || '');
}

/* ---------------------------------------------------------------- 真实选择 */

/** 分区单选组：<details> 的 <summary> 是 Sections（或已被脚本译成 分区） */
function prefIsSectionGroup(group) {
    try {
        const details = group.closest ? group.closest('details') : null;
        if (!details) return false;
        const summary = details.querySelector('summary');
        if (!summary) return false;
        return PREF_SUMMARY_TEXT.test(String(summary.textContent || '').replace(/\s+/g, ' ').trim());
    } catch (e) { return false; }
}

/** 当前真正选中的分区值（读控件本身，而不是猜 URL）：'all' | uuid | null */
function prefDomSection() {
    let groups = [];
    try { groups = document.querySelectorAll('[role="radiogroup"]'); } catch (e) { return null; }
    for (const group of groups) {
        if (!prefIsSectionGroup(group)) continue;
        let el = null;
        try { el = group.querySelector('button[role="radio"][aria-checked="true"]'); } catch (e) { el = null; }
        if (!el) { try { el = group.querySelector('input[type="radio"][checked]'); } catch (e) { el = null; } }
        if (!el) continue;
        return String(el.getAttribute('value') || '');
    }
    return null;
}

/** 事件目标落在哪个分区选项上（点击 label 文本时回溯到同 label 的 input） */
function prefOptionValue(target) {
    let el = null;
    try { el = target.closest ? target.closest('button[role="radio"], input[type="radio"]') : null; } catch (e) { el = null; }
    if (el) return String(el.getAttribute('value') || '');
    let label = null;
    try { label = target.closest ? target.closest('label') : null; } catch (e) { label = null; }
    if (label) {
        try {
            const inner = label.querySelector('button[role="radio"], input[type="radio"]');
            if (inner) return String(inner.getAttribute('value') || '');
        } catch (e) { /* ignore */ }
    }
    return '';
}

/**
 * 一次交互 → 状态。分区交互以**控件当前选中值**为准（点击瞬间的 URL 还是旧值）；
 * 分类交互只更新分类，不动分区模式。
 */
function prefStateFrom(pending, parsed) {
    const include = parsed.include;
    const exclude = parsed.exclude;
    const domSection = prefDomSection();

    if (pending.kind === 'section') {
        const picked = pending.value;
        if (picked === 'all') return { mode: 'all', include, exclude };
        if (picked) return { mode: 'uuid', value: picked, include, exclude };
        /* 键盘选择：读不到点击值 → 用控件当前选中值 */
        if (domSection === 'all') return { mode: 'all', include, exclude };
        if (domSection) return { mode: 'uuid', value: domSection, include, exclude };
        /* 站方把 section 参数删掉了（手选第一档） */
        if (parsed.section === null) return { mode: 'first', include, exclude };
        if (parsed.section && parsed.section !== 'all') return { mode: 'uuid', value: parsed.section, include, exclude };
        return { mode: 'all', include, exclude };
    }

    /* 分类交互：分区模式沿用当前真实状态（DOM 优先，其次 URL） */
    if (domSection === 'all') return { mode: 'all', include, exclude };
    if (domSection) return { mode: 'uuid', value: domSection, include, exclude };
    if (parsed.section === null) {
        /* 没有 section 参数且读不到控件：沿用此前的模式，没有就按第一档（站方默认） */
        const prev = prefRead(pending.slug);
        if (prev) return { mode: prev.mode, value: prev.value, include, exclude };
        return { mode: 'first', include, exclude };
    }
    if (parsed.section === 'all') return { mode: 'all', include, exclude };
    return { mode: 'uuid', value: parsed.section, include, exclude };
}

/* ---------------------------------------------------------------- 与默认模块的抑制 */

/**
 * 为「主页恢复」临时把该社区标记为已手选，避免默认模块在本文件里补 All。
 * 只在当前值本来就是「没有手选」时接管；离开主页或文档结束会还原（见 prefReleaseManual）。
 */
function prefMarkManual(slug, value) {
    if (!slug) return;
    const val = value === null || value === undefined ? '' : String(value);
    if (CommunityPrefsState.suppressed && CommunityPrefsState.suppressed.slug === slug
        && CommunityPrefsState.suppressed.value === val) return;
    prefReleaseManual();
    let prev = null;
    try { prev = (typeof sectionManualGet === 'function') ? sectionManualGet(slug) : null; } catch (e) { prev = null; }
    if (prev !== null) return;               // 已有真实手选：不接管
    try {
        if (typeof sectionManualSet === 'function') sectionManualSet(slug, val);
    } catch (e) { return; }
    try { if (typeof sectionStop === 'function') sectionStop(); } catch (e) { /* ignore */ }
    CommunityPrefsState.suppressed = { slug, value: val };
    try {
        const path = String(location.pathname || '');
        if (prefCommunitySlug(path) === slug) PrefScope.marks.set(slug, { path: path, value: val });
    } catch (e) { /* ignore */ }
}

/** 还原我们注入的抑制（只清掉「我们写进去且之后没人改过」的值） */
function prefReleaseManual() {
    const s = CommunityPrefsState.suppressed;
    if (!s) return;
    CommunityPrefsState.suppressed = null;
    try {
        const cur = (typeof sectionManualGet === 'function') ? sectionManualGet(s.slug) : null;
        if (cur === null || cur !== s.value) return;   // 期间被清掉/被改写：不要动别人的结果
        if (typeof sectionManualClear === 'function') sectionManualClear(s.slug);
    } catch (e) { /* ignore */ }
}

/* ---------------------------------------------------------------- 具体页面隔离 */

/** 解除遮挡（默认分区模块的视觉 guard）：本文件在主页保持/恢复手选时不做改写，
 *  但路由切换时默认模块可能已经挂上遮挡，这里要主动撤掉，避免计数与列表一直藏着。 */
function prefGuardRelease(reason) {
    try {
        if (typeof sectionGuardRelease === 'function') sectionGuardRelease(reason || 'prefs');
    } catch (e) { /* ignore */ }
}

/**
 * 把「活动手选」归属到具体页面。
 * 默认模块的手选记忆按社区分键（主页与同社区各作者页共用一条），因此只收回「另一个具体页面
 * 留下的、且之后没人改过」的那一条：主页 → 作者页时收回主页的手选，作者页 A → 作者页 B 时
 * 收回 A 的手选，作者页于是回到独立默认 All。主页偏好本身存在 sessionStorage 里，回到裸主页
 * 按存储恢复，不受影响；带显式 section 的链接照旧原样尊重（本函数不改 URL）。
 * @returns {string} 收回之后当前页面上的活动手选（''=没有）
 */
function prefScopeCommit(pathname) {
    const path = typeof pathname === 'string' ? pathname : '';
    const slug = prefCommunitySlug(path);
    if (!slug) return '';
    let live = null;
    try { live = (typeof sectionManualGet === 'function') ? sectionManualGet(slug) : null; } catch (e) { live = null; }
    const mark = PrefScope.marks.get(slug) || null;
    if (live !== null && mark && mark.path && mark.path !== path && mark.value === live) {
        try { if (typeof sectionManualClear === 'function') sectionManualClear(slug); } catch (e) { /* ignore */ }
        live = null;
    }
    PrefScope.marks.set(slug, { path: path, value: live });
    while (PrefScope.marks.size > PREF_MAX) {
        const first = PrefScope.marks.keys().next();
        if (!first || first.done || first.value === slug) break;
        PrefScope.marks.delete(first.value);
    }
    return live === null ? '' : String(live);
}

/** 路由入口：bootstrap 的 pushState / replaceState 包装里同步调用（早于遮挡判定） */
function communityPrefsOnRoute() {
    try {
        if (!(State.site && State.site.id === 'thunderstore')) return '';
        return prefScopeCommit(String(location.pathname || ''));
    } catch (e) { return ''; }
}

/* ---------------------------------------------------------------- 记录 */

/** 真实交互：分区单选或分类/其它筛选控件上的 click / 选择类键盘 */
function prefWatchInteractions() {
    if (prefWatchInteractions.done) return;
    prefWatchInteractions.done = true;
    const mark = (ev) => {
        try {
            if (!(State.site && State.site.id === 'thunderstore')) return;
            const target = ev && ev.target;
            if (!target || typeof target.closest !== 'function') return;
            const slug = prefHomeSlug(location.pathname);
            if (!slug) return;
            let inFilters = null;
            try { inFilters = target.closest('.package-search__filters'); } catch (e) { inFilters = null; }
            if (!inFilters) return;
            if (ev.type === 'keydown') {
                const key = String(ev.key || '');
                if (!/^(ArrowUp|ArrowDown|ArrowLeft|ArrowRight|Home|End|Enter| )$/.test(key)) return;
            }
            let group = null;
            try { group = target.closest('[role="radiogroup"]'); } catch (e) { group = null; }
            const isSection = !!(group && prefIsSectionGroup(group));
            if (!isSection) {
                /* 只认分类/其它筛选的真控件：checkbox-list、checkbox、label */
                let cat = null;
                try { cat = target.closest('.checkbox-list, [role="checkbox"], input[type="checkbox"], label'); } catch (e) { cat = null; }
                if (!cat) return;
            }
            CommunityPrefsState.pending = {
                slug,
                kind: isSection ? 'section' : 'category',
                value: isSection ? prefOptionValue(target) : '',
                at: Date.now(),
            };
        } catch (e) { /* 卸载中 */ }
    };
    document.addEventListener('click', mark, true);
    document.addEventListener('keydown', mark, true);
}

/* ---------------------------------------------------------------- 同步 */

/** 一次同步：先消费交互（记录），再在主页按需恢复。 */
function communityPrefsSync(phase) {
    if (!(State.site && State.site.id === 'thunderstore')) return prefStatus('unsupported', 'not-thunderstore', '');
    let pathname = '';
    let search = '';
    try {
        pathname = String(location.pathname || '');
        search = String(location.search || '');
    } catch (e) {
        return prefStatus('unsupported', 'document-gone', '');
    }
    const slug = prefHomeSlug(pathname);

    /* ⓪ 活动手选按具体页面归属：切到别的具体页面（作者页 / 另一个作者页）时先收回上一页的手选，
     *    否则默认模块会以「本社区有真实手选」把作者页锁在第一档，遮挡也会因此被跳过。 */
    prefScopeCommit(pathname);

    /* ① 消费真实交互（此时站点已把 URL/选中态更新完毕） */
    const pending = CommunityPrefsState.pending;
    CommunityPrefsState.pending = null;
    let acted = false;
    if (pending && slug && pending.slug === slug && prefArea()) {
        acted = true;
        const parsed = prefParse(search);
        const state = prefStateFrom(pending, parsed);
        if (state.mode === 'uuid' && !state.value) prefClear(slug);
        else prefSaveState(slug, state);
    }

    /* ①·b 本 tick 刚由真实交互驱动：当前 URL 就是用户刚选好的最终状态，
     * 不再「恢复」（否则会为同一次选择多发起一次整页 replace）。 */
    if (acted) return prefStatus('recorded', 'just-interacted', '');

    /* ② 不在主页：解除仅为主页注入的抑制（作者页/详情页不该被锁在默认 All 之外） */
    if (!slug) {
        prefReleaseManual();
        return prefStatus('idle', 'not-community-home', '');
    }

    const parsed = prefParse(search);

    /* ③ 显式目标链接优先：URL 已带筛选 → 本次按链接来，不覆盖、也不写成长手选 */
    if (parsed.hasFilter) {
        prefReleaseManual();
        return prefStatus('explicit', 'url-has-explicit-filter', '');
    }

    /* ④ 没存过状态：什么都不做，交给默认模块（无真实手选 → 默认 All） */
    const stored = prefRead(slug);
    if (!stored) {
        prefReleaseManual();
        return prefStatus('default', 'no-stored-preference', '');
    }

    /* ⑤ 恢复：All 态只恢复分类（让默认模块补 section=all）；first/uuid 分别处理 */
    if (stored.mode === 'all' && !stored.include.length && !stored.exclude.length) {
        prefClear(slug);
        prefReleaseManual();
        return prefStatus('default', 'stored-state-was-empty', '');
    }

    let sectionValue = '';
    if (stored.mode === 'uuid') sectionValue = stored.value;
    if (stored.mode === 'all') sectionValue = '';          // 不写 section，让默认模块补 All
    if (stored.mode === 'first') sectionValue = '';

    /* 先抑制默认模块（无论后面是导航还是「只保留第一档」） */
    if (stored.mode === 'first') prefMarkManual(slug, '');
    else if (stored.mode === 'uuid') prefMarkManual(slug, stored.value);
    else prefMarkManual(slug, '');                        // all + 分类：本文件里由我们恢复，避免它只补 All 丢分类

    const target = prefBuildUrl(sectionValue, stored.include, stored.exclude);
    if (!target) {
        /* 不导航（例如手选回第一档）：本页由我们保持原样，遮挡不该继续藏着计数与列表 */
        prefGuardRelease('prefs-kept');
        return prefStatus('kept', 'nothing-to-restore', '');
    }

    CommunityPrefsState.restored = target;
    prefStatus('restored', phase || 'sync', target);
    try {
        location.replace(target);
    } catch (e) {
        prefReleaseManual();
        return prefStatus('failed', 'replace-failed:' + String((e && e.message) || e), target);
    }
    return CommunityPrefsState.status;
}

/** 启动：必须早于默认分区模块（bootstrap 里先调这个） */
function communityPrefsBoot() {
    if (!(State.site && State.site.id === 'thunderstore')) return prefStatus('unsupported', 'not-thunderstore', '');
    prefWatchInteractions();
    if (!communityPrefsBoot.lifecycle) {
        communityPrefsBoot.lifecycle = true;
        window.addEventListener('pagehide', () => { prefReleaseManual(); });
    }
    return communityPrefsSync('boot');
}

/** 路由变化入口（bootstrap 的 tick 调用，早于 communitySectionSync） */
function communityPrefsOnUrlChange() {
    return communityPrefsSync('nav');
}

function communityPrefsStatus() {
    const stored = (() => {
        try {
            const slug = prefHomeSlug(location.pathname);
            return slug ? prefRead(slug) : null;
        } catch (e) { return null; }
    })();
    return {
        prefs: CommunityPrefsState.status.prefs,
        reason: CommunityPrefsState.status.reason,
        target: CommunityPrefsState.status.target,
        restored: CommunityPrefsState.restored,
        stored,
        suppressed: CommunityPrefsState.suppressed ? CommunityPrefsState.suppressed.slug : '',
        scope: Array.from(PrefScope.marks.entries()).map((e) => [e[0], e[1].path, e[1].value]),
        index: prefIndexRead(),
        max: PREF_MAX,
        ttlMs: PREF_TTL_MS,
    };
}
