/* =============================================================================
 * community-order.js —— Thunderstore 列表页默认排序 = 最后更新（last-updated）
 *
 * 站点现状（2026-12-10 实测 + bundle 取证，见 docs/evidence/thunderstore-sort-v117.md）：
 *   · 排序是 URL 参数 `ordering`（不是 `order`），枚举值见站点 bundle：
 *       T = { Created:"newest", Downloaded:"most-downloaded", NewAndTrending:"new-and-trending",
 *             Rated:"top-rated", Trending:"trending", Updated:"last-updated" }
 *   · 读取：fs(t){ const s = t.get("ordering"); return s && Pe(s) ? s : V() }
 *     默认值 V(){ return Z() ? "trending" : "last-updated" }，而页面环境里
 *     VITE_ENABLE_TRENDING_SORT=true ⇒ **站点默认排序就是 Trending**（不是本脚本改的）。
 *   · 回写：es() 里 `g !== s.order && (s.order === undefined || s.order === V()
 *     ? t.delete("ordering") : t.set("ordering", s.order))`
 *     ⇒ 用户选中「站点默认值」时站点会把 ordering 从 URL 里**删掉**；
 *       所以「URL 没有 ordering」既可能是「没选过」，也可能是「用户明确选了 Trending」。
 *   · SSR 验证：/c/gtfo/?ordering=last-updated → 200，触发器 #packageOrder 文本为 Last updated。
 *
 * 本模块口径：
 *   · 只在社区列表 /c/<社区>/、作者列表 /c/<社区>/p/<作者>/、依赖列表 …/dependants/ 生效
 *     （三者都实测有 #packageOrder；与 community-section 的路由口径一致）。
 *   · URL 已有 ordering → 显式选择，一个字节都不动。
 *   · 用户在排序菜单上真实点过某一项 → 记为手选（按社区/依赖页分键，sessionStorage + TTL），
 *     之后裸 URL 进来按手选恢复；手选值等于站点默认值时也照样写进 URL，
 *     否则站点会把参数删掉、我们的默认又会顶上去。
 *   · 其余情况补默认 ordering=last-updated。
 *   · **只发起一次导航**：分区模块要改写时由它带本模块的片段（sectionTargetUrl 调用
 *     orderFragmentFor），本模块只在分区模块已定论且不导航时才自己导航。
 *   · 防循环：我们加过参数后，若站点又把它删掉（值恰好等于站点默认值），
 *     记录在 sessionStorage 的 applied 标记命中同一路径就不再补。
 * ========================================================================== */

const ORDER_KEY = 'ordering';
const ORDER_DEFAULT_VALUE = 'last-updated';
const ORDER_VALID_VALUES = ['trending', 'new-and-trending', 'last-updated', 'newest', 'most-downloaded', 'top-rated'];
/* 菜单项没有 value 属性，只能按 label 反查；label 可能是原文，也可能是本脚本译过的中文 */
const ORDER_OPTION_VALUES = {
    'Trending': 'trending',
    '热门趋势': 'trending',
    'New & Trending': 'new-and-trending',
    '最新与热门趋势': 'new-and-trending',
    'Last updated': 'last-updated',
    '最后更新': 'last-updated',
    'Newest': 'newest',
    '最新发布': 'newest',
    'Most downloaded': 'most-downloaded',
    '下载量最多': 'most-downloaded',
    'Top rated': 'top-rated',
    '评分最高': 'top-rated',
};
const ORDER_STORE_PREFIX = 'modsZh.order.';
const ORDER_STORE_INDEX = 'modsZh.orderIndex';
const ORDER_STORE_APPLIED = 'modsZh.orderApplied';
const ORDER_MAX = 8;
const ORDER_TTL_MS = 6 * 60 * 60 * 1000;   // 6 小时，与社区偏好一致
/* 等分区模块定论的上限：超过就自己导航（宁可两次跳转，也不把页面卡在默认排序上） */
const ORDER_WAIT_MS = (() => {
    try {
        const v = Number(window.__MODS_ZH_ORDER_WAIT_MS__);
        if (v >= 0) return v;
    } catch (e) { /* 无 window */ }
    return 4000;
})();
const ORDER_TRIGGER_SELECTOR = '#packageOrder';
const ORDER_OPTION_SELECTOR = '[role="menuitemradio"][class*="select__option"]';

const CommunityOrderState = {
    /** 默认值；window.__MODS_ZH_ORDER_DEFAULT__ 设为 '' 或 false 即整体关闭 */
    defaultValue: (() => {
        try {
            const v = window.__MODS_ZH_ORDER_DEFAULT__;
            if (v === '' || v === false) return '';
            if (typeof v === 'string' && v) return v;
        } catch (e) { /* 无 window */ }
        return ORDER_DEFAULT_VALUE;
    })(),
    /** @type {Map<string, string>} 手选记忆（内存镜像，存储在 sessionStorage） */
    manual: new Map(),
    /** @type {Map<string, {order:string, reason:string, target:string}>} identity -> 终态 */
    decided: new Map(),
    waitingSince: 0,
    timer: 0,
    navigating: false,
    replaced: '',
    watching: false,
    status: { order: 'idle', reason: '', path: '', target: '' },
};

function orderStatus(order, reason, path, target) {
    CommunityOrderState.status = {
        order: order,
        reason: reason || '',
        path: path || '',
        target: target || '',
    };
    return CommunityOrderState.status;
}

/* ---------------------------------------------------------------- 存储 */

function orderArea() {
    try {
        const injected = typeof window !== 'undefined' ? window.__MODS_ZH_ORDER_STORE__ : null;
        if (injected && typeof injected.getItem === 'function' && typeof injected.setItem === 'function') return injected;
    } catch (e) { /* ignore */ }
    try {
        const s = window.sessionStorage;
        if (!s) return null;
        const probe = '__modszh_order_probe__';
        s.setItem(probe, '1');
        s.removeItem(probe);
        return s;
    } catch (e) { return null; }
}

function orderReadJson(key, fallback) {
    const area = orderArea();
    if (!area) return fallback;
    try {
        const raw = area.getItem(key);
        if (!raw) return fallback;
        const v = JSON.parse(raw);
        return v === null || v === undefined ? fallback : v;
    } catch (e) { return fallback; }
}

function orderWriteJson(key, value) {
    const area = orderArea();
    if (!area) return;
    try {
        if (value === null || value === undefined) area.removeItem(key);
        else area.setItem(key, JSON.stringify(value));
    } catch (e) { /* 配额/隐私模式 */ }
}

function orderIndexTouch(key) {
    const list = orderReadJson(ORDER_STORE_INDEX, []);
    const arr = Array.isArray(list) ? list.filter((x) => typeof x === 'string' && x) : [];
    const next = arr.filter((x) => x !== key);
    next.push(key);
    while (next.length > ORDER_MAX) orderWriteJson(ORDER_STORE_PREFIX + next.shift(), null);
    orderWriteJson(ORDER_STORE_INDEX, next);
}

function orderManualGet(key) {
    if (!key) return null;
    if (CommunityOrderState.manual.has(key)) return CommunityOrderState.manual.get(key);
    const v = orderReadJson(ORDER_STORE_PREFIX + key, null);
    if (!v || typeof v !== 'object') return null;
    const at = Number(v.t || 0);
    if (!(Date.now() - at <= ORDER_TTL_MS)) { orderWriteJson(ORDER_STORE_PREFIX + key, null); return null; }
    const value = typeof v.v === 'string' ? v.v : '';
    if (ORDER_VALID_VALUES.indexOf(value) === -1) return null;
    CommunityOrderState.manual.set(key, value);
    return value;
}

function orderManualSet(key, value) {
    if (!key || ORDER_VALID_VALUES.indexOf(value) === -1) return;
    CommunityOrderState.manual.set(key, value);
    orderWriteJson(ORDER_STORE_PREFIX + key, { v: value, t: Date.now() });
    orderIndexTouch(key);
    /* 用户真实选过之后，「我们加过参数」的防循环标记作废 */
    orderWriteJson(ORDER_STORE_APPLIED, null);
}

function orderAppliedMatches(path) {
    const v = orderReadJson(ORDER_STORE_APPLIED, null);
    if (!v || typeof v !== 'object') return false;
    if (v.p !== path) return false;
    const at = Number(v.t || 0);
    return Date.now() - at <= ORDER_TTL_MS;
}

function orderAppliedMark(path, value) {
    orderWriteJson(ORDER_STORE_APPLIED, { p: path, v: value, t: Date.now() });
}

/* ---------------------------------------------------------------- URL 判定 */

/** @returns {{ordering: string|null}} ordering: null=没有该键；否则为解码后的值（空串=空显式参数） */
function orderParseSearch(search) {
    let s = typeof search === 'string' ? search : '';
    if (s.charAt(0) === '?') s = s.slice(1);
    const out = { ordering: null };
    if (!s) return out;
    for (const part of s.split('&')) {
        if (!part) continue;
        const eq = part.indexOf('=');
        let key = eq === -1 ? part : part.slice(0, eq);
        let val = eq === -1 ? '' : part.slice(eq + 1);
        try { key = decodeURIComponent(key.replace(/\+/g, ' ')); } catch (e) { /* 原样 */ }
        try { val = decodeURIComponent(val.replace(/\+/g, ' ')); } catch (e) { /* 原样 */ }
        if (key === ORDER_KEY) {
            // 与站点 URLSearchParams.get 口径一致：重复项取第一次
            if (out.ordering === null) out.ordering = val;
        }
    }
    return out;
}

function orderLivePath() {
    try {
        if (typeof location === 'undefined' || !location) return null;
        return sectionTargetPath(location.pathname);
    } catch (e) { return null; }
}

function orderLiveSearch() {
    try {
        if (typeof location === 'undefined' || !location) return null;
        return String(location.search || '');
    } catch (e) { return null; }
}

function orderIdentity(path) {
    try { return sectionIdentity(path); } catch (e) { return path + '|' + (orderLiveSearch() || ''); }
}

function orderManualKey(path) {
    try { return sectionManualKey(path); } catch (e) { return ''; }
}

/**
 * 这次要不要补 ordering、补什么。
 * @returns {{value:string, mode:'manual'|'default'}|null} null = 不动
 */
function orderWanted(path, search) {
    const parsed = orderParseSearch(search);
    if (parsed.ordering !== null) return null;                 // 显式选择（含空显式参数）
    const key = orderManualKey(path);
    const manual = orderManualGet(key);
    if (manual) return { value: manual, mode: 'manual' };
    if (orderAppliedMatches(path)) return null;                // 我们加过、站点又删了 → 不再补
    if (!CommunityOrderState.defaultValue) return null;
    return { value: CommunityOrderState.defaultValue, mode: 'default' };
}

/**
 * 给其它模块（分区改写）拼进目标 URL 的查询片段。
 * 纯 URL + 存储判定，不依赖 DOM：分区模块在解析期就要用。
 */
function orderFragmentFor(pathname, search) {
    try {
        if (typeof pathname !== 'string' || !pathname) return '';
        const path = sectionTargetPath(pathname);
        if (!path) return '';
        const wanted = orderWanted(path, typeof search === 'string' ? search : '');
        if (!wanted) return '';
        return '&' + ORDER_KEY + '=' + encodeURIComponent(wanted.value);
    } catch (e) { return ''; }
}

function orderTargetUrl(path, search, value) {
    const raw = search || '';
    let out;
    if (!raw || raw === '?') out = '?' + ORDER_KEY + '=' + encodeURIComponent(value);
    else out = raw + '&' + ORDER_KEY + '=' + encodeURIComponent(value);
    return path + out + (location.hash || '');
}

/* ---------------------------------------------------------------- 交互：真实手选 */

function orderOptionValue(el) {
    try {
        const text = String(el.textContent || '').replace(/\s+/g, ' ').trim();
        if (Object.prototype.hasOwnProperty.call(ORDER_OPTION_VALUES, text)) return ORDER_OPTION_VALUES[text];
    } catch (e) { /* ignore */ }
    return '';
}

function orderOnInteraction(ev) {
    const target = ev && ev.target;
    if (!target || typeof target.closest !== 'function') return;
    let opt = null;
    try { opt = target.closest(ORDER_OPTION_SELECTOR); } catch (e) { opt = null; }
    if (!opt) return;
    const value = orderOptionValue(opt);
    if (!value) return;
    const path = orderLivePath();
    if (!path) return;
    orderManualSet(orderManualKey(path), value);
    /* 手选之后本模块不再对这条 identity 补默认 */
    CommunityOrderState.decided.set(orderIdentity(path), {
        order: 'manual',
        reason: '用户真实选择了排序项 ' + value,
        target: '',
    });
}

function orderWatchInteractions() {
    if (CommunityOrderState.watching) return;
    CommunityOrderState.watching = true;
    try {
        /* capture：Radix 菜单项可能被站点 stopPropagation，冒泡阶段收不到 */
        document.addEventListener('click', orderOnInteraction, true);
    } catch (e) { /* 沙箱只读 */ }
}

/* ---------------------------------------------------------------- 同步 */

function orderSectionPending(path) {
    try {
        const st = CommunitySectionState;
        if (!st || !st.status) return false;
        if (st.navigating) return true;                 // 分区模块正在导航（它的目标已带本片段）
        if (st.status.path && st.status.path !== path) return true;   // 分区模块还没看这条路径
        const s = st.status.section;
        return !s || s === 'idle' || s === 'waiting' || s === 'stale';
    } catch (e) { return false; }
}

/** 本页是否真的有排序控件（SSR 三类列表页都有 #packageOrder）。
 *  自己发起导航前必须有这个证据：没有控件的页面不该被塞 ordering 参数。 */
function orderControlSeen() {
    try {
        return !!(document.querySelector && document.querySelector(ORDER_TRIGGER_SELECTOR));
    } catch (e) { return false; }
}

function orderSchedule() {
    if (CommunityOrderState.timer) return;
    CommunityOrderState.timer = setTimeout(() => {
        CommunityOrderState.timer = 0;
        try { communityOrderSync(); } catch (e) { /* 模块未提供 */ }
    }, 250);
}

function communityOrderSync() {
    const path = orderLivePath();
    if (path === null) return orderStatus('unsupported', 'document 已卸载', '');
    if (!(State.site && State.site.id === 'thunderstore')) return orderStatus('unsupported', '不是 Thunderstore', '');
    if (!path) return orderStatus('unsupported', '不是社区页/作者列表/依赖列表路径', '');

    const search = orderLiveSearch();
    if (search === null) return orderStatus('unsupported', 'document 已卸载', '');

    const parsed = orderParseSearch(search);
    if (parsed.ordering !== null) {
        return orderStatus('explicit', 'URL 已有 ordering，保持原样', path);
    }

    const identity = orderIdentity(path);
    const prior = CommunityOrderState.decided.get(identity);
    if (prior) return orderStatus(prior.order, prior.reason, path, prior.target);

    const wanted = orderWanted(path, search);
    if (!wanted) {
        const reason = CommunityOrderState.defaultValue ? '本站点已补过 ordering（站点随后删除），不再补' : '模块已关闭';
        CommunityOrderState.decided.set(identity, { order: 'off', reason: reason, target: '' });
        return orderStatus('off', reason, path);
    }

    /* 没有排序控件：等一等（解析期可能还没到），等不到就定论不补，绝不盲塞参数 */
    if (!orderControlSeen()) {
        if (!CommunityOrderState.waitingSince) CommunityOrderState.waitingSince = Date.now();
        if (Date.now() - CommunityOrderState.waitingSince < ORDER_WAIT_MS) {
            orderSchedule();
            return orderStatus('waiting', '本页还没有排序控件 #packageOrder', path);
        }
        CommunityOrderState.waitingSince = 0;
        CommunityOrderState.decided.set(identity, {
            order: 'no-control',
            reason: '本页没有排序控件，不补 ordering',
            target: '',
        });
        return orderStatus('no-control', '本页没有排序控件，不补 ordering', path);
    }

    /* 分区模块还没定论：等它（它要改写时会带上本片段，避免两次整页加载） */
    if (orderSectionPending(path)) {
        if (!CommunityOrderState.waitingSince) CommunityOrderState.waitingSince = Date.now();
        if (Date.now() - CommunityOrderState.waitingSince < ORDER_WAIT_MS) {
            orderSchedule();
            return orderStatus('waiting', '等待分区模块定论（避免二次导航）', path);
        }
    }
    CommunityOrderState.waitingSince = 0;

    let target = '';
    try {
        target = orderTargetUrl(path, search, wanted.value);
    } catch (e) {
        return orderStatus('failed', '读取 location 失败：' + String((e && e.message) || e), path);
    }
    /* 先记防循环标记再导航：新文档里若站点把参数删掉，标记命中就不再补 */
    orderAppliedMark(path, wanted.value);
    CommunityOrderState.replaced = target;
    CommunityOrderState.navigating = true;
    try {
        location.replace(target);
    } catch (e) {
        CommunityOrderState.navigating = false;
        return orderStatus('failed', 'replace 失败：' + String((e && e.message) || e), path, target);
    }
    CommunityOrderState.decided.set(identity, {
        order: 'applied',
        reason: '已发起一次 replace，补 ' + ORDER_KEY + '=' + wanted.value + '（' + wanted.mode + '）',
        target: target,
    });
    return orderStatus('applied', '已发起一次 replace，补 ' + ORDER_KEY + '=' + wanted.value, path, target);
}

function communityOrderBoot() {
    if (!(State.site && State.site.id === 'thunderstore')) {
        return orderStatus('unsupported', '不是 Thunderstore', '');
    }
    orderWatchInteractions();
    return communityOrderSync();
}

function communityOrderStatus() {
    const st = CommunityOrderState.status;
    return {
        order: st.order,
        reason: st.reason,
        path: st.path,
        target: st.target,
        replaced: CommunityOrderState.replaced,
        defaultValue: CommunityOrderState.defaultValue,
        manual: Array.from(CommunityOrderState.manual.entries()),
        decided: Array.from(CommunityOrderState.decided.keys()),
        enabled: !!CommunityOrderState.defaultValue,
    };
}
