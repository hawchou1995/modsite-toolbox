/* community-section.test.mjs —— Thunderstore 社区/作者列表默认分区 = All（jsdom，真实 DOM + 真实 MutationObserver）
 *
 * 覆盖：
 *   · 冷启动：/c/<社区>/ 与 /c/<社区>/p/<作者>/ 一次 replace（只追加 section=all）
 *   · 闪烁遮挡：解析期就挂条件 CSS（计数 / 列表 / 空态 / 被选中的非 All 分区标签），
 *     解析期直接判定（不等 DCL 与静默期），有界解除（already-all / 显式 / 手选 / 无分区 / 超时 /
 *     切路由 / pagehide / bfcache / 导航兜底）
 *   · 手选记忆：真实手选（含手选回第一档、键盘）按社区保留；脚本补的 section=all 不算手选；
 *     选 All 或清空筛选恢复默认；跨社区不串；返回裸 URL 不会被永久钉死
 *   · 分类（includedCategories / excludedCategories 多选）不被默认 All 抹掉；显式 section 优先
 *   · 包详情 / /packages / 其它站点 / 旧 DOM 竞态 / 幂等 / 不写 history
 *   · 依赖列表 …/dependants/：head canonical 是所属包详情（parent），按 parent 放行；跨包/跨社区仍 stale；
 *     不依赖包详情页判定；手选按 dependants:<parent> 单独记账，不与社区页或别的包互串
 *
 * 夹具按 2026-12-07 实测 SSR 结构抄录（Radix radio-group：button[role="radio"] + 隐藏 input；
 * 侧栏与 drawer 各一份分区组；计数在 .package-search__results 的 <p class="package-count"> 里）。
 */

import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert';
import { JSDOM, VirtualConsole } from 'jsdom';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CODE = readFileSync(join(ROOT, 'dist', 'mods-zh.user.js'), 'utf8');

/* ---------------- 夹具 ---------------- */

const GTFO_SECTIONS = [
    { value: 'all', label: 'All' },
    { value: '01a1bcb5-f7fc-71bd-2ea9-171a774865a5', label: 'Mods (excluding AI)', checked: true },
    { value: '01a1bcb5-f80c-6821-7f65-1cadaccfebe4', label: 'Mods (including AI)' },
    { value: '01a1bcb5-f81f-f123-0b31-201918c496e2', label: 'Rundowns' },
    { value: '01a1bcb5-f838-791e-d34d-ae003a8153d1', label: 'Modpacks' },
    { value: '01a1bcb5-f84a-785a-f32a-e987510705cc', label: 'Developer Tools' },
];

const ROR2_SECTIONS = [
    { value: 'all', label: 'All' },
    { value: '017857cd-10d0-5372-c2de-7f75f6ca3e95', label: 'Mods (excluding AI)', checked: true },
    { value: '01a18fb6-adbb-bfd0-ec3e-c83e3a3e9137', label: 'Mods (including AI)' },
    { value: '017857cd-44c9-20b6-ed70-49838f2051e8', label: 'Modpacks' },
];

const VALHEIM_SECTIONS = [
    { value: 'all', label: 'All' },
    { value: '017857cf-0d10-bb46-28f5-131dfea27a4a', label: 'Mods', checked: true },
    { value: '01a08792-715e-e9e5-311b-99d5ed92848c', label: 'Deep North Update' },
    { value: '017857cf-8020-4e6a-fe2f-8622b6241886', label: 'Modpacks' },
];

const GTFO_EXCLUDING_AI = '01a1bcb5-f7fc-71bd-2ea9-171a774865a5';
const GTFO_RUNDOWNS = '01a1bcb5-f81f-f123-0b31-201918c496e2';

function allChecked(list) {
    return list.map((o) => ({ value: o.value, label: o.label, checked: o.value === 'all' }));
}

function radios(list) {
    return list.map((o) => {
        const state = o.checked ? 'checked' : 'unchecked';
        const sel = o.checked ? 'selected' : 'unselected';
        return '<label class="radio-group__label radio-group__label--' + sel + '">' +
            '<button type="button" role="radio" aria-checked="' + (o.checked ? 'true' : 'false') + '"' +
            ' data-state="' + state + '" value="' + o.value + '" class="radio-group__radio" tabindex="-1"' +
            ' data-radix-collection-item=""></button>' +
            '<input type="radio" aria-hidden="true" tabindex="-1" ' + (o.checked ? 'checked="" ' : '') +
            'value="' + o.value + '"/>' + o.label + '</label>';
    }).join('');
}

/* 与实机一致：分区单选组在 <details><summary>Sections</summary> 里；侧栏与 drawer 各一份 */
function filtersMarkup(sections, copy) {
    if (!sections) return '';
    const cls = copy === 'drawer' ? 'package-search__filters package-search__filters--drawer' : 'package-search__filters';
    return '<div class="' + cls + '" data-copy="' + (copy || 'sidebar') + '">' +
        '<details class="collapsible" open="">' +
        '<summary class="button button--variant--secondary collapsible__header">Sections</summary>' +
        '<div class="collapsible__content"><div role="radiogroup" aria-required="false" dir="ltr"' +
        ' class="radio-group" tabindex="-1">' + radios(sections) + '</div></div></details>' +
        '<details class="collapsible"><summary class="collapsible__header">Categories</summary>' +
        '<ol class="checkbox-list"><li><label class="checkbox-list__label"><span>Weapons</span></label></li></ol>' +
        '</details></div>';
}

function shellMarkup(opts) {
    const o = opts || {};
    if (!o.shell) return '';
    if (o.noResult) {
        return '<div class="package-search__search-params"><div class="package-search__results">' +
            '<p class="package-count"><b>0 </b> of <b>0</b> results</p></div></div>' +
            '<div class="package-search__packages"><div class="no-result">No packages found</div></div>';
    }
    const cards = (o.cards || 2);
    let grid = '';
    for (let i = 0; i < cards; i++) {
        grid += '<div class="card-package"><a class="card-package__media" href="/c/gtfo/p/BepInEx/Pack' + i + '/">P' + i + '</a></div>';
    }
    return '<div class="package-search__search-params"><div class="package-search__results">' +
        '<p class="package-count"><b>1-20 </b> of <b>750</b> result<!-- -->s</p></div></div>' +
        '<div class="package-search__packages"><div class="package-search__grid">' + grid + '</div></div>';
}

function bodyMarkup(opts) {
    const o = opts || {};
    const copies = o.sections
        ? filtersMarkup(o.sections, 'sidebar') + filtersMarkup(o.sections, 'drawer')
        : '';
    return '<header aria-label="Header"><a class="link" href="/">Thunderstore</a></header>' +
        '<main><div class="package-search">' + copies + shellMarkup(o) +
        '</div></main>';
}

function headMarkup(opts) {
    const o = opts || {};
    return (o.canonical ? '<link rel="canonical" href="' + o.canonical + '"/>' : '') +
        '<title>community</title>';
}

function htmlPage(opts) {
    return '<!DOCTYPE html><html><head>' + headMarkup(opts) + '</head><body>' +
        bodyMarkup(opts) + '</body></html>';
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let passed = 0;
let liveEnvs = [];
const failures = [];

function makeEnv(opts) {
    const o = opts || {};
    const nav = [];
    const vc = new VirtualConsole();
    vc.on('jsdomError', (e) => {
        const msg = String((e && e.message) || e);      // jsdom 不做真导航，只记录「发起过一次导航」
        if (msg.indexOf('navigation') !== -1) nav.push(msg);
    });
    const dom = new JSDOM(o.parse ? '<!DOCTYPE html><html><head>' + headMarkup(o) + '</head><body></body></html>' : htmlPage(o), {
        url: o.url,
        runScripts: 'outside-only',
        pretendToBeVisual: true,
        virtualConsole: vc,
    });
    const w = dom.window;
    if (o.budget) w.__MODS_ZH_SECTION_BUDGET_MS__ = o.budget;
    if (o.guardTtl) w.__MODS_ZH_SECTION_GUARD_TTL_MS__ = o.guardTtl;
    if (o.guardNav) w.__MODS_ZH_SECTION_GUARD_NAV_MS__ = o.guardNav;
    if (o.quiet !== undefined) w.__MODS_ZH_SECTION_QUIET_MS__ = o.quiet;
    if (o.noSections !== undefined) w.__MODS_ZH_SECTION_NO_SECTIONS_MS__ = o.noSections;
    /* 本文件只测分区：排序默认值（community-order）默认关掉，避免它的片段混进目标 URL 断言。
     * 「两个默认值合成一次导航」由 test/community-order.test.mjs 单独覆盖。 */
    if (!o.order) w.__MODS_ZH_ORDER_DEFAULT__ = '';
    w.eval(CODE);
    const env = { dom, w, d: w.document, nav };
    liveEnvs.push(env);
    return env;
}

/** 整页解析后再执行脚本（等价于「DOM 已就绪」的场景） */
function boot(opts) {
    return makeEnv(opts);
}

/** document-start：先执行脚本（body 为空），再注入解析结果 —— 用来验证解析期遮挡与早判定 */
function bootParse(opts) {
    const env = makeEnv(Object.assign({}, opts, { parse: true }));
    return env;
}

function inject(env, opts) {
    env.d.body.innerHTML = bodyMarkup(opts);
}

/** 只换路由与页面（body 元素本身保留）：模拟 SPA 渲染完成后的新树 */
function render(env, opts) {
    env.d.head.innerHTML = headMarkup(opts);
    env.d.body.innerHTML = bodyMarkup(opts);
}

/**
 * SPA 跳转：先 pushState（触发脚本 tick），再渲染新树。
 * renderAfterMs > 0 时故意制造「URL 已变、DOM 还是旧树」的竞态。
 */
async function navigate(env, opts, renderAfterMs) {
    env.w.history.pushState(opts.state || { key: 'k' + Math.random().toString(36).slice(2), idx: 1 }, '', opts.url);
    if (!renderAfterMs) render(env, opts);
    env.w.dispatchEvent(new env.w.PopStateEvent('popstate'));
    await wait(renderAfterMs ? renderAfterMs : 240);
    if (renderAfterMs) {
        render(env, opts);
        await wait(520);
    }
}

async function until(fn, ms) {
    const end = Date.now() + (ms || 400);
    while (Date.now() < end) {
        if (fn()) return true;
        await wait(5);
    }
    return fn();
}

async function test(name, fn) {
    try { await fn(); passed++; console.log('  ok   ' + name); }
    catch (e) { failures.push({ name, error: e }); console.log('  FAIL ' + name + ' -> ' + e.message); }
    finally {
        // jsdom 的 window 定时器会拖住进程：每个用例结束就关窗
        for (const env of liveEnvs) { try { env.dom.window.close(); } catch (e) { /* 已关闭 */ } }
        liveEnvs = [];
    }
}

function status(env) {
    return env.w.__MODS_ZH__.section();
}

// status() 里的 manualSections 由 jsdom realm 构造，原型与 Node 不同，
// 直接 deepStrictEqual 会因跨 realm 原型不等而失败；这里复制成 Node realm 的普通数组再比。
function manualSections(env) {
    return Array.from(status(env).manualSections, ([key, value]) => [key, value]);
}

function guardOn(env) {
    return env.d.documentElement.hasAttribute('data-modszh-section-guard');
}

function guardStyle(env) {
    return env.d.querySelector('style#mods-zh-section-guard');
}

console.log('[jsdom · Thunderstore 默认分区 All + 解析期遮挡]');

/* ---------------- 遮挡（闪烁） ---------------- */

await test('解析期：body 还没内容时就挂上条件遮挡，只隐藏计数/列表/空态/被选中的非 All 标签', async () => {
    const env = bootParse({ url: 'https://thunderstore.io/c/gtfo/', canonical: 'https://thunderstore.io/c/gtfo/' });
    assert.strictEqual(guardOn(env), true, 'document-start 就该有遮挡属性');
    const style = guardStyle(env);
    assert.ok(style, '缺少遮挡样式表');
    const css = style.textContent;
    assert.ok(css.includes('html[data-modszh-section-guard] .package-search__results'), '缺计数规则');
    assert.ok(css.includes('.package-search__packages'), '缺列表规则');
    assert.ok(css.includes('.no-result'), '缺空态规则');
    assert.ok(css.includes('label.radio-group__label--selected:not(:has(input[value="all"]))'), '缺错误分区标签规则');
    assert.ok(css.includes('visibility:hidden'), '必须用 visibility 隐藏（保布局）');
    assert.ok(!css.includes('display:none'), '不得用 display:none 改变布局');
    assert.ok(!/body\s*\{|\*\s*\{|\.layout\s*\{|header\s*\{/.test(css), '不得整页/头部遮挡');
    assert.strictEqual(status(env).guard.applied, true);
});

await test('解析期判定不等 DCL/静默期：分区组一出现就发起 replace，遮挡继续到导航', async () => {
    /* 阈值必须与被测量解耦：此前把上限写成 120ms、后来又改成 160ms（正好等于
     * SECTION_QUIET_MS 本身），等于用「静默期」当「没走静默期」的判据，机器负载
     * 一抖就误报（全量跑实测 134ms）。现在把静默期放大到 1000ms，再用 300ms 作
     * 上限——两个数差一个量级，断言只在「真的没走静默期」时成立。 */
    const env = bootParse({
        url: 'https://thunderstore.io/c/gtfo/',
        canonical: 'https://thunderstore.io/c/gtfo/',
        quiet: 1000,
    });
    // 把文档强制成「解析中」：此时观察者走快路径（直接判定），不排静默期
    Object.defineProperty(env.d, 'readyState', { get: () => 'loading', configurable: true });
    const t0 = Date.now();
    inject(env, { sections: GTFO_SECTIONS, shell: true });
    const ok = await until(() => env.nav.length === 1, 300);
    const cost = Date.now() - t0;
    assert.ok(ok, '解析期应在 300ms 内发起导航（实际 ' + env.nav.length + ' 次）');
    assert.ok(cost < 300, '不应等待静默期（已放大到 1000ms），实际耗时 ' + cost + 'ms');
    assert.strictEqual(status(env).target, '/c/gtfo/?section=all');
    assert.strictEqual(guardOn(env), true, '导航途中必须继续遮挡');
    assert.strictEqual(status(env).guard.reason, 'navigating');
});

await test('旧状态帧：错误分区（侧栏 + drawer）与计数/列表都在 DOM 里，但被条件遮挡', async () => {
    const env = bootParse({ url: 'https://thunderstore.io/c/gtfo/', canonical: 'https://thunderstore.io/c/gtfo/' });
    inject(env, { sections: GTFO_SECTIONS, shell: true });
    await until(() => env.nav.length === 1, 400);
    const selected = env.d.querySelectorAll('label.radio-group__label--selected');
    assert.strictEqual(selected.length, 2, '侧栏与 drawer 各一个选中标签，实际 ' + selected.length);
    for (const label of selected) {
        assert.ok(label.querySelector('input[value="all"]') === null, '选中项不是 All，应被遮挡规则命中');
        assert.strictEqual(label.isConnected, true, '不得删除站点节点');
    }
    assert.ok(env.d.querySelector('.package-search__results'), '计数节点应保留');
    assert.ok(env.d.querySelector('.package-search__packages'), '列表节点应保留');
    assert.strictEqual(guardOn(env), true);
});

await test('遮挡有界：发起 replace 后即使导航没完成，也在兜底上限解除', async () => {
    const env = boot({ url: 'https://thunderstore.io/c/gtfo/', canonical: 'https://thunderstore.io/c/gtfo/', sections: GTFO_SECTIONS, shell: true, guardNav: 120 });
    assert.strictEqual(status(env).section, 'applied');
    assert.strictEqual(guardOn(env), true, '刚发起导航时应遮挡');
    await wait(400);
    assert.strictEqual(guardOn(env), false, '超过兜底上限必须解除遮挡');
    assert.strictEqual(guardStyle(env), null, '样式表也要撤掉');
});

await test('遮挡有界：等待判定超时（无可判定分区组）也在 TTL 解除', async () => {
    const env = bootParse({ url: 'https://thunderstore.io/c/gtfo/', canonical: 'https://thunderstore.io/c/gtfo/', guardTtl: 150, budget: 3000 });
    assert.strictEqual(guardOn(env), true);
    await wait(420);
    assert.strictEqual(guardOn(env), false, 'TTL 到点必须解除');
    assert.strictEqual(env.nav.length, 0);
});

await test('慢页面回归：遮挡 TTL 到点后分区组才出现，仍要重新遮挡（不能露出错误列表）', async () => {
    /* 这条盯的是 SectionGuard.entry 的去重副作用：冷启动在解析期就用同一个
     * identity 装过遮挡，TTL 到点后 applied=false 但 entry 若不清，之后
     * 「分区组渲染出来、选中项不是 All」时再装遮挡会被去重挡回 false，
     * 旧的第一档列表就露到 location.replace 生效为止（v1.0.10 修过的闪烁复发）。 */
    const env = bootParse({
        url: 'https://thunderstore.io/c/gtfo/',
        canonical: 'https://thunderstore.io/c/gtfo/',
        guardTtl: 150,
        budget: 6000,
    });
    assert.strictEqual(guardOn(env), true, '冷启动解析期应先遮挡');
    await wait(300);
    assert.strictEqual(guardOn(env), false, 'TTL 到点必须解除遮挡');

    // 慢页面：外壳先到（仍无分区组），再过一会儿分区组才挂上，且选中第一档
    inject(env, { sections: null, shell: true });
    await wait(120);
    inject(env, { sections: GTFO_SECTIONS, shell: true });

    const ok = await until(() => env.nav.length === 1, 2500);
    assert.ok(ok, '分区组出现后应发起一次导航（实际 ' + env.nav.length + ' 次）');
    assert.strictEqual(status(env).target, '/c/gtfo/?section=all');
    assert.strictEqual(guardOn(env), true, '导航途中必须重新遮挡，不能露出旧列表');
});

await test('已经是 All / 显式分区：一开始就不遮挡（不会藏住正确状态）', async () => {
    const cases = [
        { url: 'https://thunderstore.io/c/gtfo/?section=all', sections: allChecked(GTFO_SECTIONS), shell: true, expect: 'already-all' },
        { url: 'https://thunderstore.io/c/gtfo/?section=' + GTFO_RUNDOWNS, sections: GTFO_SECTIONS, shell: true, expect: 'explicit' },
    ];
    for (const c of cases) {
        const env = boot({ url: c.url, canonical: 'https://thunderstore.io/c/gtfo/', sections: c.sections, shell: c.shell });
        assert.strictEqual(status(env).section, c.expect, c.url + ' 期望 ' + c.expect + '，实际 ' + status(env).section);
        assert.strictEqual(guardOn(env), false, c.url + ' 不应遮挡');
        assert.strictEqual(env.nav.length, 0, c.url + ' 不应导航');
    }
});

await test('无分区组：确认窗口内不导航，窗口过后定论 no-sections 且解除遮挡', async () => {
    /* SPA 从详情页返回社区是分阶段渲染的（外壳先到、分区组后到），所以「无分区」不能凭
     * 外壳出现就定论。冷启动仍会先挂遮挡（v1.0.10 的闪烁修复），但绝不导航；确认窗口过后
     * 若确实没有分区组，必须解除遮挡并停手。 */
    const env = boot({ url: 'https://thunderstore.io/c/gtfo/', canonical: 'https://thunderstore.io/c/gtfo/', sections: null, shell: true });
    assert.strictEqual(env.nav.length, 0, '确认窗口内不应导航');
    assert.ok(await until(() => status(env).section === 'no-sections', 2600),
        '确认窗口过后应定论 no-sections，实际 ' + status(env).section + ' / ' + status(env).reason);
    assert.strictEqual(env.nav.length, 0, '定论无分区后仍不应导航');
    assert.strictEqual(guardOn(env), false, '定论无分区后必须解除遮挡');
    assert.strictEqual(guardStyle(env), null, '样式表也要撤掉');
});

await test('长轮询页面（readyState 一直是 interactive）：确认窗口的三倍后仍要定论 no-sections', async () => {
    /* 站点存在长连接/长轮询页面，readyState 可能长时间停在 interactive。
     * 旧判定把 readyState === 'complete' 当必要条件，这类页面永远定不了论，
     * 于是一路耗到 15s 预算超时，期间遮挡一直挂着（用户看到空白/遮罩）。 */
    const env = boot({ url: 'https://thunderstore.io/c/gtfo/', canonical: 'https://thunderstore.io/c/gtfo/', sections: null, shell: true, noSections: 200, budget: 8000 });
    Object.defineProperty(env.d, 'readyState', { get: () => 'interactive', configurable: true });
    assert.strictEqual(env.d.readyState, 'interactive');
    assert.ok(await until(() => status(env).section === 'no-sections', 2400),
        'readyState 停在 interactive 时也必须在三倍窗口后定论，实际 ' + status(env).section + ' / ' + status(env).reason);
    assert.strictEqual(env.nav.length, 0, '无分区不得导航');
    assert.strictEqual(guardOn(env), false, '定论后必须解除遮挡');
});

await test('切路由 / pagehide / bfcache 都解除遮挡', async () => {
    // 1) SPA 切到非目标路由
    const env = boot({ url: 'https://thunderstore.io/c/gtfo/', canonical: 'https://thunderstore.io/c/gtfo/', sections: GTFO_SECTIONS, shell: true, guardNav: 5000 });
    assert.strictEqual(guardOn(env), true);
    await navigate(env, { url: '/communities/', canonical: 'https://thunderstore.io/communities/', sections: GTFO_SECTIONS, shell: true });
    assert.strictEqual(guardOn(env), false, '切到非目标路由应解除');
    // 2) pagehide
    const env2 = bootParse({ url: 'https://thunderstore.io/c/gtfo/', canonical: 'https://thunderstore.io/c/gtfo/', guardTtl: 5000 });
    assert.strictEqual(guardOn(env2), true);
    env2.w.dispatchEvent(new env2.w.PageTransitionEvent('pagehide', { persisted: true }));
    assert.strictEqual(guardOn(env2), false, 'pagehide 必须解除');
    assert.strictEqual(guardStyle(env2), null);
    // 3) bfcache 恢复：解除后按当前 URL 重新判定
    const env3 = bootParse({ url: 'https://thunderstore.io/c/gtfo/', canonical: 'https://thunderstore.io/c/gtfo/', guardTtl: 5000 });
    assert.strictEqual(guardOn(env3), true);
    env3.w.dispatchEvent(new env3.w.PageTransitionEvent('pageshow', { persisted: true }));
    assert.strictEqual(guardOn(env3), true, '恢复后仍在「要改写」的路径上，应重新遮挡');
    inject(env3, { sections: GTFO_SECTIONS, shell: true });
    assert.ok(await until(() => env3.nav.length === 1, 600), '恢复后应重新判定并导航');
});

/* ---------------- 基本行为（回归） ---------------- */

await test('冷启动社区页：无 section → 一次 replace，只追加 section=all', async () => {
    const env = boot({ url: 'https://thunderstore.io/c/gtfo/', canonical: 'https://thunderstore.io/c/gtfo/', sections: GTFO_SECTIONS, shell: true });
    const st = status(env);
    assert.strictEqual(st.section, 'applied', '状态 ' + st.section + ' / ' + st.reason);
    assert.strictEqual(st.target, '/c/gtfo/?section=all');
    assert.strictEqual(env.nav.length, 1);
    assert.strictEqual(env.w.location.pathname, '/c/gtfo/');
    assert.strictEqual(env.w.location.search, '');
});

await test('冷启动作者列表 + 无尾斜杠路径', async () => {
    const url = 'https://thunderstore.io/c/riskofrain2/p/Kaldea/';
    const env = boot({ url, canonical: url, sections: ROR2_SECTIONS, shell: true });
    assert.strictEqual(status(env).section, 'applied', status(env).reason);
    assert.strictEqual(status(env).target, '/c/riskofrain2/p/Kaldea/?section=all');
    const env2 = boot({ url: 'https://thunderstore.io/c/gtfo', canonical: 'https://thunderstore.io/c/gtfo/', sections: GTFO_SECTIONS, shell: true });
    assert.strictEqual(status(env2).target, '/c/gtfo?section=all');
});

await test('分类（多选）不被默认 All 抹掉：includedCategories 原样保留', async () => {
    const url = 'https://thunderstore.io/c/gtfo/?includedCategories=3031&includedCategories=3032&page=2#mods';
    const env = boot({ url, canonical: 'https://thunderstore.io/c/gtfo/', sections: GTFO_SECTIONS, shell: true });
    const st = status(env);
    assert.strictEqual(st.section, 'applied', st.reason);
    assert.strictEqual(st.target, '/c/gtfo/?includedCategories=3031&includedCategories=3032&page=2&section=all#mods');
});

await test('分类 + 显式分区：显式优先，不动也不遮挡', async () => {
    const url = 'https://thunderstore.io/c/gtfo/?includedCategories=3031&section=' + GTFO_RUNDOWNS;
    const env = boot({ url, canonical: 'https://thunderstore.io/c/gtfo/', sections: GTFO_SECTIONS, shell: true });
    assert.strictEqual(status(env).section, 'explicit');
    assert.strictEqual(env.nav.length, 0);
    assert.strictEqual(guardOn(env), false);
});

await test('显式 section 的各种形态：uuid / 空值 / 重复项 / 编码键', async () => {
    const cases = [
        { url: 'https://thunderstore.io/c/gtfo/?section=' + GTFO_RUNDOWNS, expect: 'explicit' },
        { url: 'https://thunderstore.io/c/gtfo/?section=', expect: 'explicit' },
        { url: 'https://thunderstore.io/c/gtfo/?section=a&section=b', expect: 'explicit' },
        { url: 'https://thunderstore.io/c/gtfo/?%73ection=' + GTFO_RUNDOWNS, expect: 'explicit' },
        { url: 'https://thunderstore.io/c/gtfo/?section=all', expect: 'already-all' },
        { url: 'https://thunderstore.io/c/gtfo/?%73ection=all', expect: 'already-all' },
    ];
    for (const c of cases) {
        const env = boot({ url: c.url, canonical: 'https://thunderstore.io/c/gtfo/', sections: GTFO_SECTIONS, shell: true });
        assert.strictEqual(status(env).section, c.expect, c.url + ' 期望 ' + c.expect + ' 实际 ' + status(env).section);
        assert.strictEqual(env.nav.length, 0, c.url + ' 不应导航');
    }
});

await test('默认已经是 All（无 section 参数）→ 不导航、不遮挡', async () => {
    const env = boot({ url: 'https://thunderstore.io/c/valheim/', canonical: 'https://thunderstore.io/c/valheim/', sections: allChecked(VALHEIM_SECTIONS), shell: true });
    assert.strictEqual(status(env).section, 'already-all');
    assert.strictEqual(env.nav.length, 0);
    assert.strictEqual(guardOn(env), false);
});

await test('包详情页 / /packages / Nexus：不遮挡不导航', async () => {
    const urls = [
        'https://thunderstore.io/c/gtfo/p/BepInEx/BepInExPack/',
        'https://thunderstore.io/c/gtfo/packages/',
        'https://www.nexusmods.com/games/skyrimspecialedition/mods/',
    ];
    for (const url of urls) {
        const env = boot({ url, sections: GTFO_SECTIONS, shell: true });
        assert.strictEqual(status(env).section, 'unsupported', url);
        assert.strictEqual(env.nav.length, 0, url);
        assert.strictEqual(guardOn(env), false, url);
    }
});

/* ---------------- 返回 / 手选 / 分类 ---------------- */

await test('返回裸 URL 不再被永久钉死：?section=all 之后回到 /c/gtfo/ 仍会补 All', async () => {
    const env = boot({ url: 'https://thunderstore.io/c/gtfo/?section=all', canonical: 'https://thunderstore.io/c/gtfo/', sections: allChecked(GTFO_SECTIONS), shell: true });
    assert.strictEqual(status(env).section, 'already-all');
    await navigate(env, {
        url: '/c/gtfo/', canonical: 'https://thunderstore.io/c/gtfo/', sections: GTFO_SECTIONS, shell: true,
        state: { key: 'return-home', idx: 2 },
    });
    assert.strictEqual(env.nav.length, 1, '回到裸 URL 应重新补 All，实际导航 ' + env.nav.length);
    assert.strictEqual(status(env).section, 'applied');
    assert.strictEqual(status(env).target, '/c/gtfo/?section=all');
});

await test('真实手选（uuid）保留：返回裸 URL 时不再改写，也不遮挡', async () => {
    const env = boot({ url: 'https://thunderstore.io/c/gtfo/', canonical: 'https://thunderstore.io/c/gtfo/', sections: GTFO_SECTIONS, shell: true });
    assert.strictEqual(env.nav.length, 1);
    const btn = env.d.querySelector('button[role="radio"][value="' + GTFO_RUNDOWNS + '"]');
    btn.dispatchEvent(new env.w.MouseEvent('click', { bubbles: true, cancelable: true }));
    await wait(40);
    assert.strictEqual(JSON.stringify(status(env).manualSections), JSON.stringify([['gtfo', GTFO_RUNDOWNS]]), '应记住真实手选');
    await navigate(env, {
        url: '/c/gtfo/', canonical: 'https://thunderstore.io/c/gtfo/', sections: GTFO_SECTIONS, shell: true,
        state: { key: 'back-1', idx: 2 },
    });
    assert.strictEqual(env.nav.length, 1, '手选之后不应再被改成 All');
    assert.strictEqual(status(env).section, 'manual');
    assert.strictEqual(guardOn(env), false);
});

await test('手选回第一档（站点删掉 section）也保留，不退回站方「不含 AI」也不再补 All', async () => {
    const env = boot({ url: 'https://thunderstore.io/c/gtfo/?section=' + GTFO_RUNDOWNS, canonical: 'https://thunderstore.io/c/gtfo/', sections: GTFO_SECTIONS, shell: true });
    // 站点自身的显式分区
    assert.strictEqual(status(env).section, 'explicit');
    const first = env.d.querySelector('button[role="radio"][value="' + GTFO_EXCLUDING_AI + '"]');
    first.dispatchEvent(new env.w.MouseEvent('click', { bubbles: true, cancelable: true }));
    await wait(40);
    assert.strictEqual(JSON.stringify(status(env).manualSections), JSON.stringify([['gtfo', GTFO_EXCLUDING_AI]]));
    // 站点按官方逻辑删掉 section 参数（同一 pathname 的新条目）
    await navigate(env, {
        url: '/c/gtfo/', canonical: 'https://thunderstore.io/c/gtfo/', sections: GTFO_SECTIONS, shell: true,
        state: { key: 'back-2', idx: 3 },
    });
    assert.strictEqual(env.nav.length, 0, '手选第一档之后不应补 All');
    assert.strictEqual(status(env).section, 'manual');
});

await test('键盘选择也算手选（不被改回 All）', async () => {
    const env = boot({ url: 'https://thunderstore.io/c/gtfo/', canonical: 'https://thunderstore.io/c/gtfo/', sections: GTFO_SECTIONS, shell: true });
    const btn = env.d.querySelector('button[role="radio"][value="' + GTFO_EXCLUDING_AI + '"]');
    btn.dispatchEvent(new env.w.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    await wait(40);
    assert.strictEqual(status(env).manualSections.length, 1);
    await navigate(env, { url: '/c/gtfo/', canonical: 'https://thunderstore.io/c/gtfo/', sections: GTFO_SECTIONS, shell: true, state: { key: 'kb-1', idx: 2 } });
    assert.strictEqual(env.nav.length, 1, '键盘手选后不应再导航');
});

await test('选 All 恢复默认：之后返回裸 URL 重新补 All', async () => {
    const env = boot({ url: 'https://thunderstore.io/c/gtfo/?section=' + GTFO_RUNDOWNS, canonical: 'https://thunderstore.io/c/gtfo/', sections: GTFO_SECTIONS, shell: true });
    assert.strictEqual(status(env).section, 'explicit');
    const allBtn = env.d.querySelector('button[role="radio"][value="all"]');
    allBtn.dispatchEvent(new env.w.MouseEvent('click', { bubbles: true, cancelable: true }));
    await wait(40);
    assert.strictEqual(status(env).manualSections.length, 0, '选 All 应清掉手选记忆');
    await navigate(env, {
        url: '/c/gtfo/', canonical: 'https://thunderstore.io/c/gtfo/', sections: GTFO_SECTIONS, shell: true,
        state: { key: 'after-all', idx: 2 },
    });
    assert.strictEqual(env.nav.length, 1, '清空手选后应恢复默认 All');
    assert.strictEqual(status(env).section, 'applied');
});

await test('清空筛选恢复默认：筛选区交互后 URL 变空 → 手选记忆清除并补 All', async () => {
    // 真实场景：手选过第一档（站点删掉参数）+ 选了分类 → URL 只剩分类；用户清掉分类 → URL 变空
    const env = boot({ url: 'https://thunderstore.io/c/gtfo/?includedCategories=3031&section=' + GTFO_RUNDOWNS, canonical: 'https://thunderstore.io/c/gtfo/', sections: GTFO_SECTIONS, shell: true });
    assert.strictEqual(status(env).section, 'explicit');
    const first = env.d.querySelector('button[role="radio"][value="' + GTFO_EXCLUDING_AI + '"]');
    first.dispatchEvent(new env.w.MouseEvent('click', { bubbles: true, cancelable: true }));
    await wait(40);
    assert.strictEqual(status(env).manualSections.length, 1);
    // 用户在筛选区（分类标签）做了一次交互，随后站点把 section 与分类一起去掉
    const cat = env.d.querySelector('.package-search__filters .checkbox-list__label');
    cat.dispatchEvent(new env.w.MouseEvent('click', { bubbles: true, cancelable: true }));
    await navigate(env, {
        url: '/c/gtfo/', canonical: 'https://thunderstore.io/c/gtfo/', sections: GTFO_SECTIONS, shell: true,
        state: { key: 'cleared', idx: 3 },
    });
    assert.strictEqual(status(env).manualSections.length, 0, '清空筛选应清掉手选记忆');
    assert.strictEqual(env.nav.length, 1, '恢复默认后应补 All，实际 ' + env.nav.length);
    assert.strictEqual(status(env).replaced, '/c/gtfo/?section=all');
});

await test('分类存在时不触发「清空筛选」：手选分区 + 分类仍保留', async () => {
    const url = 'https://thunderstore.io/c/gtfo/?includedCategories=3031&section=' + GTFO_RUNDOWNS;
    const env = boot({ url, canonical: 'https://thunderstore.io/c/gtfo/', sections: GTFO_SECTIONS, shell: true });
    const cat = env.d.querySelector('.package-search__filters .checkbox-list__label');
    cat.dispatchEvent(new env.w.MouseEvent('click', { bubbles: true, cancelable: true }));
    await navigate(env, {
        url: '/c/gtfo/?includedCategories=3031&section=' + GTFO_RUNDOWNS,
        canonical: 'https://thunderstore.io/c/gtfo/', sections: GTFO_SECTIONS, shell: true,
        state: { key: 'cat-keep', idx: 2 },
    });
    assert.strictEqual(env.nav.length, 0);
    assert.strictEqual(JSON.stringify(status(env).manualSections), JSON.stringify([['gtfo', GTFO_RUNDOWNS]]), '有分类时不得清除手选');
});

await test('跨社区不串：gtfo 的手选不影响 valheim，回到 gtfo 仍保留手选', async () => {
    const env = boot({ url: 'https://thunderstore.io/c/gtfo/', canonical: 'https://thunderstore.io/c/gtfo/', sections: GTFO_SECTIONS, shell: true });
    const btn = env.d.querySelector('button[role="radio"][value="' + GTFO_RUNDOWNS + '"]');
    btn.dispatchEvent(new env.w.MouseEvent('click', { bubbles: true, cancelable: true }));
    await wait(40);
    await navigate(env, {
        url: '/c/valheim/', canonical: 'https://thunderstore.io/c/valheim/', sections: VALHEIM_SECTIONS, shell: true,
        state: { key: 'to-valheim', idx: 2 },
    });
    assert.strictEqual(status(env).target, '/c/valheim/?section=all', 'valheim 没有手选，应补 All');
    await navigate(env, {
        url: '/c/gtfo/', canonical: 'https://thunderstore.io/c/gtfo/', sections: GTFO_SECTIONS, shell: true,
        state: { key: 'back-gtfo', idx: 3 },
    });
    assert.strictEqual(status(env).section, 'manual', 'gtfo 的手选应保留');
});

/* ---------------- SPA / 旧 DOM / 幂等 ---------------- */

await test('SPA 跨路径：社区 A → 社区 B，各一次 replace', async () => {
    const env = boot({ url: 'https://thunderstore.io/c/gtfo/', canonical: 'https://thunderstore.io/c/gtfo/', sections: GTFO_SECTIONS, shell: true, guardNav: 5000 });
    assert.strictEqual(env.nav.length, 1);
    await navigate(env, { url: '/c/valheim/', canonical: 'https://thunderstore.io/c/valheim/', sections: VALHEIM_SECTIONS, shell: true });
    assert.strictEqual(env.nav.length, 2, '实际 ' + env.nav.length);
    assert.strictEqual(status(env).target, '/c/valheim/?section=all');
});

await test('回归：从模组详情返回社区，分阶段渲染（外壳先到、分区组后到）仍补 section=all', async () => {
    /* v1.0.15 的真实缺陷：详情页 → 面包屑返回社区，站点先渲染列表外壳与卡片、稍后才挂分区组。
     * 旧判定「外壳已出现而仍无分区组 = 没有分区」在中间态成立，于是写下 decided 永久放弃改写，
     * 返回后的列表就停在站点默认的第一档（Mods (excluding AI)）。
     * 实机采样（headless Chrome，/c/gtfo/，三条返回路径一致）：t≈240ms 外壳已在、分区组 0 个；
     * t≈390ms 分区组到位且选中项是第一档。见 docs/evidence/thunderstore-back-nav-v116.md。 */
    const env = boot({ url: 'https://thunderstore.io/c/gtfo/?section=all', canonical: 'https://thunderstore.io/c/gtfo/', sections: allChecked(GTFO_SECTIONS), shell: true, guardNav: 5000 });
    assert.strictEqual(env.nav.length, 0, '已是 All 时不应导航');
    const before = env.nav.length;
    /* 进入详情页：不是目标路由，模块停手 */
    env.w.history.pushState({ key: 'detail-1', idx: 2 }, '', '/c/gtfo/p/BepInEx/BepInExPack_GTFO/');
    render(env, { canonical: 'https://thunderstore.io/c/gtfo/p/BepInEx/BepInExPack_GTFO/', shell: false });
    env.w.dispatchEvent(new env.w.PopStateEvent('popstate'));
    await wait(200);
    assert.strictEqual(status(env).section, 'unsupported', '详情页不应判定分区');
    /* 点面包屑返回社区：阶段 A 只有外壳与卡片，分区组还没渲染 */
    env.w.history.pushState({ key: 'back-1', idx: 3 }, '', '/c/gtfo/');
    render(env, { canonical: 'https://thunderstore.io/c/gtfo/', shell: true });
    env.w.dispatchEvent(new env.w.PopStateEvent('popstate'));
    await wait(220);
    assert.strictEqual(status(env).section, 'waiting',
        '中间态必须等待，不得判 no-sections，实际 ' + status(env).section + ' / ' + status(env).reason);
    assert.strictEqual(env.nav.length, before, '中间态不得导航');
    /* 阶段 B：分区组随后渲染，选中项是站点默认的第一档 */
    render(env, { canonical: 'https://thunderstore.io/c/gtfo/', sections: GTFO_SECTIONS, shell: true });
    assert.ok(await until(() => env.nav.length === before + 1, 900),
        '分区组到位后应补一次 section=all，实际导航 ' + (env.nav.length - before) + ' 次');
    assert.strictEqual(status(env).target, '/c/gtfo/?section=all');
});

/* 反证：把「无分区确认窗口」压到 0（等价 v1.0.15 的旧判定），同一个返回路径必须失败。
 * 没有这一条，上面那条用例只证明了「代码现在是这么写的」，不证明它挡住了真实缺陷。 */
await test('反证：确认窗口为 0（旧判定）时，返回社区的中间态会被误判 no-sections', async () => {
    const env = boot({ url: 'https://thunderstore.io/c/gtfo/?section=all', canonical: 'https://thunderstore.io/c/gtfo/', sections: allChecked(GTFO_SECTIONS), shell: true, guardNav: 5000, noSections: 0 });
    assert.strictEqual(env.nav.length, 0);
    env.w.history.pushState({ key: 'detail-r', idx: 2 }, '', '/c/gtfo/p/BepInEx/BepInExPack_GTFO/');
    render(env, { canonical: 'https://thunderstore.io/c/gtfo/p/BepInEx/BepInExPack_GTFO/', shell: false });
    env.w.dispatchEvent(new env.w.PopStateEvent('popstate'));
    await wait(200);
    const before = env.nav.length;
    env.w.history.pushState({ key: 'back-r', idx: 3 }, '', '/c/gtfo/');
    render(env, { canonical: 'https://thunderstore.io/c/gtfo/', shell: true });
    env.w.dispatchEvent(new env.w.PopStateEvent('popstate'));
    await wait(220);
    /* 旧判定在这里就写死 no-sections；随后分区组到来也不会再补 section=all */
    assert.strictEqual(status(env).section, 'no-sections',
        '旧判定应在此误判 no-sections（这条是反证的前提），实际 ' + status(env).section);
    render(env, { canonical: 'https://thunderstore.io/c/gtfo/', sections: GTFO_SECTIONS, shell: true });
    await wait(400);
    assert.strictEqual(env.nav.length, before,
        '旧判定下分区组到位也不应再导航——这正是用户看到的「停在模组（不含 AI）」');
});

await test('旧 DOM 竞态：canonical 仍是上一个路由时不导航，新树落地后只导航一次', async () => {
    const env = boot({ url: 'https://thunderstore.io/c/gtfo/', canonical: 'https://thunderstore.io/c/gtfo/', sections: GTFO_SECTIONS, shell: true, guardNav: 5000 });
    assert.strictEqual(env.nav.length, 1);
    await navigate(env, { url: '/c/valheim/', canonical: 'https://thunderstore.io/c/valheim/', sections: VALHEIM_SECTIONS, shell: true }, 260);
    assert.strictEqual(env.nav.length, 2, '新树落地后应恰好再导航一次，实际 ' + env.nav.length);
    assert.strictEqual(status(env).target, '/c/valheim/?section=all');
});

await test('旧 DOM 负例：旧树里 All 已选中，也不得把新路由判成 already-all', async () => {
    const env = boot({ url: 'https://thunderstore.io/c/gtfo/?section=all', canonical: 'https://thunderstore.io/c/gtfo/', sections: allChecked(GTFO_SECTIONS), shell: true, guardNav: 5000 });
    assert.strictEqual(env.nav.length, 0);
    env.w.history.pushState({ key: 'to-valheim-2', idx: 3 }, '', '/c/valheim/');
    env.w.dispatchEvent(new env.w.PopStateEvent('popstate'));
    await wait(260);
    assert.strictEqual(status(env).section, 'stale', '旧树应判 stale，实际 ' + status(env).section);
    assert.strictEqual(env.nav.length, 0);
    render(env, { canonical: 'https://thunderstore.io/c/valheim/', sections: VALHEIM_SECTIONS, shell: true });
    assert.ok(await until(() => env.nav.length >= 1, 600), 'B 的真 DOM 到来后应导航');
    assert.strictEqual(status(env).replaced, '/c/valheim/?section=all');
});

await test('重复 tick / popstate 幂等：只导航一次，且导航途中不解除遮挡', async () => {
    const env = boot({ url: 'https://thunderstore.io/c/gtfo/', canonical: 'https://thunderstore.io/c/gtfo/', sections: GTFO_SECTIONS, shell: true, guardNav: 5000 });
    for (let i = 0; i < 5; i++) {
        env.w.dispatchEvent(new env.w.PopStateEvent('popstate'));
        env.w.dispatchEvent(new env.w.HashChangeEvent('hashchange'));
    }
    await wait(600);
    assert.strictEqual(env.nav.length, 1, '实际导航次数 ' + env.nav.length);
    assert.strictEqual(guardOn(env), true, '导航途中重复 tick 不得解除遮挡');
});

await test('不写 history：本模块全程不调用 pushState / replaceState', async () => {
    const env = boot({ url: 'https://thunderstore.io/c/gtfo/', canonical: 'https://thunderstore.io/c/gtfo/', sections: GTFO_SECTIONS, shell: true });
    let pushes = 0;
    let replaces = 0;
    const push = env.w.history.pushState;
    const replace = env.w.history.replaceState;
    env.w.history.pushState = function () { pushes++; return push.apply(this, arguments); };
    env.w.history.replaceState = function () { replaces++; return replace.apply(this, arguments); };
    env.w.dispatchEvent(new env.w.PopStateEvent('popstate'));
    await wait(300);
    assert.strictEqual(pushes, 0, 'pushState 调用次数 ' + pushes);
    assert.strictEqual(replaces, 0, 'replaceState 调用次数 ' + replaces);
});

await test('作者列表页的 Sections 已被译成「分区」时仍然命中', async () => {
    const url = 'https://thunderstore.io/c/riskofrain2/p/Kaldea/';
    const env = boot({ url, canonical: url, sections: ROR2_SECTIONS, shell: true });
    const summary = env.d.querySelector('summary');
    assert.ok(summary, '夹具应有 summary');
    assert.ok(/^(sections|分区)$/i.test(summary.textContent.trim()), '实际 summary: ' + summary.textContent);
    assert.strictEqual(status(env).section, 'applied', status(env).reason);
    assert.strictEqual(status(env).target, '/c/riskofrain2/p/Kaldea/?section=all');
});

console.log('');
await test('真路径变化：pushState 返回时就已挂遮挡（不等 tick），查询变化不触发', async () => {
    const env = boot({ url: 'https://thunderstore.io/c/gtfo/?section=all', canonical: 'https://thunderstore.io/c/gtfo/', sections: allChecked(GTFO_SECTIONS), shell: true, guardNav: 5000 });
    assert.strictEqual(status(env).section, 'already-all');
    assert.strictEqual(guardOn(env), false, '起始页是 All，不应遮挡');
    // 同一 pathname 只改查询：不触发（避免每次筛选都遮挡）
    env.w.history.pushState({ key: 'q1', idx: 2 }, '', '/c/gtfo/?page=2');
    assert.strictEqual(guardOn(env), false, '查询变化不应挂遮挡');
    // 真路径变化（社区页 → 作者页）：pushState 返回的同一刻就必须有遮挡
    env.w.history.pushState({ key: 'nav1', idx: 3 }, '', '/c/gtfo/p/Kaldea/');
    assert.strictEqual(guardOn(env), true, 'pushState 返回时必须已挂遮挡，否则旧列表会露一帧');
    // 离开目标路由：同步撤掉
    env.w.history.pushState({ key: 'nav2', idx: 4 }, '', '/communities/');
    assert.strictEqual(guardOn(env), false, '离开目标路由应同步解除遮挡');
});

/* ---------------- 依赖列表 /c/<社区>/p/<作者>/<包>/dependants/ ---------------- */

const DEP_PARENT = '/c/gtfo/p/Dinorush/ThermalAlignFix';
const DEP_PATH = DEP_PARENT + '/dependants/';
const DEP_CANONICAL = 'https://thunderstore.io' + DEP_PARENT + '/';

await test('依赖列表：canonical 是所属包详情（parent）时照常补 All，两组控件都还是第一档', async () => {
    const env = boot({ url: 'https://thunderstore.io' + DEP_PATH, canonical: DEP_CANONICAL, sections: GTFO_SECTIONS, shell: true });
    const st = status(env);
    assert.strictEqual(st.section, 'applied', st.section + ' / ' + st.reason);
    assert.strictEqual(st.target, DEP_PATH + '?section=all');
    assert.strictEqual(env.nav.length, 1, '实际导航 ' + env.nav.length);
    // 侧栏 + drawer 两组控件都停在「排除 AI」：这一页默认就是第一档（与真实 SSR 一致）
    assert.strictEqual(env.d.querySelectorAll('label.radio-group__label--selected').length, 2);
    // 无尾斜杠的 dependants 同样放行，只追加 query
    const env2 = boot({
        url: 'https://thunderstore.io' + DEP_PARENT + '/dependants',
        canonical: DEP_CANONICAL, sections: GTFO_SECTIONS, shell: true,
    });
    assert.strictEqual(status(env2).section, 'applied', status(env2).reason);
    assert.strictEqual(status(env2).target, DEP_PARENT + '/dependants?section=all');
});

await test('依赖列表：canonical 是别的包 / 别的社区时判 stale，不导航且继续遮挡', async () => {
    const canonicals = [
        'https://thunderstore.io/c/gtfo/p/BepInEx/BepInExPack/',              // 别的包
        'https://thunderstore.io/c/riskofrain2/p/Dinorush/ThermalAlignFix/',  // 同包名、别的社区
    ];
    for (const canonical of canonicals) {
        const env = boot({ url: 'https://thunderstore.io' + DEP_PATH, canonical, sections: GTFO_SECTIONS, shell: true, guardTtl: 5000 });
        assert.strictEqual(status(env).section, 'stale', canonical + ' → ' + status(env).section);
        assert.strictEqual(env.nav.length, 0, canonical + ' 不应导航');
        assert.strictEqual(guardOn(env), true, canonical + ' 旧树仍应遮挡');
    }
});

await test('依赖列表：显式 section 优先（不补 All），分类/页码/hash 原样保留', async () => {
    const explicitUrl = 'https://thunderstore.io' + DEP_PATH + '?includedCategories=3031&section=' + GTFO_RUNDOWNS + '#list';
    const env = boot({ url: explicitUrl, canonical: DEP_CANONICAL, sections: GTFO_SECTIONS, shell: true });
    assert.strictEqual(status(env).section, 'explicit');
    assert.strictEqual(env.nav.length, 0);
    assert.strictEqual(guardOn(env), false);
    // 显式值按 dependants 路径记账，不写进社区键
    assert.deepStrictEqual(manualSections(env), [['dependants:' + DEP_PARENT, GTFO_RUNDOWNS]]);

    const plainUrl = 'https://thunderstore.io' + DEP_PATH + '?includedCategories=3031&page=2#mods';
    const env2 = boot({ url: plainUrl, canonical: DEP_CANONICAL, sections: GTFO_SECTIONS, shell: true });
    const st2 = status(env2);
    assert.strictEqual(st2.section, 'applied', st2.reason);
    assert.strictEqual(st2.target, DEP_PATH + '?includedCategories=3031&page=2&section=all#mods');
});

await test('依赖列表手选作用域：只影响该包 dependants，社区页与别的包照旧补 All', async () => {
    const env = boot({ url: 'https://thunderstore.io' + DEP_PATH, canonical: DEP_CANONICAL, sections: GTFO_SECTIONS, shell: true, guardNav: 5000 });
    assert.strictEqual(env.nav.length, 1);
    const btn = env.d.querySelector('button[role="radio"][value="' + GTFO_RUNDOWNS + '"]');
    btn.dispatchEvent(new env.w.MouseEvent('click', { bubbles: true, cancelable: true }));
    await wait(40);
    assert.deepStrictEqual(manualSections(env), [['dependants:' + DEP_PARENT, GTFO_RUNDOWNS]], '手选应按 dependants 路径记账');
    // 同一社区首页：键不同，照旧补 All
    await navigate(env, {
        url: '/c/gtfo/', canonical: 'https://thunderstore.io/c/gtfo/', sections: GTFO_SECTIONS, shell: true,
        state: { key: 'dep-home', idx: 2 },
    });
    assert.strictEqual(status(env).section, 'applied', status(env).reason);
    assert.strictEqual(env.nav.length, 2, '实际 ' + env.nav.length);
    // 同包 dependants：手选保留，不再改写
    await navigate(env, {
        url: DEP_PATH, canonical: DEP_CANONICAL, sections: GTFO_SECTIONS, shell: true,
        state: { key: 'dep-back', idx: 3 },
    });
    assert.strictEqual(status(env).section, 'manual', status(env).reason);
    assert.strictEqual(env.nav.length, 2, '手选的 dependants 不应再补 All，实际 ' + env.nav.length);
    // 别的包的 dependants：不同键，照旧补 All
    await navigate(env, {
        url: '/c/gtfo/p/BepInEx/BepInExPack/dependants/',
        canonical: 'https://thunderstore.io/c/gtfo/p/BepInEx/BepInExPack/',
        sections: GTFO_SECTIONS, shell: true, state: { key: 'dep-other', idx: 4 },
    });
    assert.strictEqual(status(env).section, 'applied', status(env).reason);
    assert.strictEqual(env.nav.length, 3, '实际 ' + env.nav.length);
    assert.strictEqual(status(env).target, '/c/gtfo/p/BepInEx/BepInExPack/dependants/?section=all');
    assert.deepStrictEqual(manualSections(env), [['dependants:' + DEP_PARENT, GTFO_RUNDOWNS]], '别的包不得串用该手选');
});

await test('依赖列表的详情/兄弟路由仍不是目标：包详情、versions、dependants/extra', async () => {
    const urls = [
        'https://thunderstore.io' + DEP_PARENT + '/',
        'https://thunderstore.io' + DEP_PARENT + '/versions/',
        'https://thunderstore.io' + DEP_PATH + 'extra/',
    ];
    for (const url of urls) {
        const env = boot({ url, canonical: url, sections: GTFO_SECTIONS, shell: true });
        assert.strictEqual(status(env).section, 'unsupported', url + ' → ' + status(env).section);
        assert.strictEqual(env.nav.length, 0, url);
        assert.strictEqual(guardOn(env), false, url);
    }
});

await test('真路径变化到 dependants：pushState 返回时已挂遮挡，离开即解除', async () => {
    const env = boot({ url: 'https://thunderstore.io/c/gtfo/?section=all', canonical: 'https://thunderstore.io/c/gtfo/', sections: allChecked(GTFO_SECTIONS), shell: true, guardNav: 5000 });
    assert.strictEqual(guardOn(env), false, '起始页是 All，不应遮挡');
    env.w.history.pushState({ key: 'to-dependants', idx: 2 }, '', DEP_PATH);
    assert.strictEqual(guardOn(env), true, 'pushState 返回时必须已挂遮挡（route 守卫覆盖新路由）');
    env.w.history.pushState({ key: 'to-detail', idx: 3 }, '', DEP_PARENT + '/');
    assert.strictEqual(guardOn(env), false, '离开目标路由应同步解除');
});

console.log(passed + ' passed, ' + failures.length + ' failed');
if (failures.length) {
    for (const f of failures) console.log('FAILED: ' + f.name + '\n  ' + ((f.error && f.error.stack) || f.error));
    process.exit(1);
}
process.exit(0);
