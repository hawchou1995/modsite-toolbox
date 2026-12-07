/* community-section.test.mjs —— Thunderstore 社区/作者列表默认分区 = All（jsdom，真实 DOM + 真实 MutationObserver）
 *
 * 覆盖：
 *   · 冷启动：社区首页 /c/<社区>/ 与作者列表 /c/<社区>/p/<作者>/ → 一次 replace（只追加 section=all）
 *   · 其它查询值（含重复键）与 hash 逐字保留；显式 section（含空值/重复项/编码键）一律不动
 *   · 已 All、无分区组、包详情、404 形状、其它站点：不导航；无分区页到预算即停（不无限轮询）
 *   · SPA 跨路径；旧 DOM 竞态（canonical 不匹配时等待新树，含「旧树里 All 已选中」的负例）；
 *     手选保护与前进后退；不写 history.pushState/replaceState
 *
 * 夹具按 2026-12-07 实测 SSR 结构抄录（Radix radio-group：button[role="radio"] + 隐藏 input）。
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

/* 与实机一致：Sections 单选组在 <details><summary>Sections</summary> 里 */
function filtersMarkup(sections) {
    if (!sections) return '';
    return '<div class="package-search__filters"><details class="collapsible" open="">' +
        '<summary class="button button--variant--secondary collapsible__header">Sections</summary>' +
        '<div class="collapsible__content"><div role="radiogroup" aria-required="false" dir="ltr"' +
        ' class="radio-group" tabindex="-1">' + radios(sections) + '</div></div></details></div>';
}

function bodyMarkup(opts) {
    const o = opts || {};
    return '<header aria-label="Header"><a class="link" href="/">Thunderstore</a></header>' +
        '<main><div class="package-search">' + filtersMarkup(o.sections) +
        '<div class="package-card"><a class="package-card__name" href="/c/gtfo/p/BepInEx/">BepInEx</a></div>' +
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

function boot(opts) {
    const o = opts || {};
    const nav = [];
    const vc = new VirtualConsole();
    vc.on('jsdomError', (e) => {
        const msg = String((e && e.message) || e);      // jsdom 不做真导航，只记录「发起过一次导航」
        if (msg.indexOf('navigation') !== -1) nav.push(msg);
    });
    const dom = new JSDOM(htmlPage(o), {
        url: o.url,
        runScripts: 'outside-only',
        pretendToBeVisual: true,
        virtualConsole: vc,
    });
    if (o.budget) dom.window.__MODS_ZH_SECTION_BUDGET_MS__ = o.budget;
    dom.window.eval(CODE);
    const env = { dom, w: dom.window, d: dom.window.document, nav };
    liveEnvs.push(env);
    return env;
}

/** 只换路由与页面（body 元素本身保留，观察者不失效）：模拟 SPA 渲染完成后的新树 */
function render(env, opts) {
    env.d.head.innerHTML = headMarkup(opts);
    env.d.body.innerHTML = bodyMarkup(opts);
}

/**
 * SPA 跳转：先 pushState（触发本脚本的 tick），再渲染新树。
 * renderAfterMs > 0 时故意制造「URL 已变、DOM 还是旧树」的竞态。
 */
async function navigate(env, opts, renderAfterMs) {
    env.w.history.pushState(opts.state || { key: 'k' + Math.random().toString(36).slice(2), idx: 1 }, '', opts.url);
    if (!renderAfterMs) render(env, opts);
    env.w.dispatchEvent(new env.w.PopStateEvent('popstate'));
    await wait(renderAfterMs ? renderAfterMs : 220);
    if (renderAfterMs) {
        render(env, opts);
        await wait(500);
    }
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

console.log('[jsdom · Thunderstore 默认分区 All]');

await test('冷启动社区页：无 section 参数 → 一次 replace，只追加 section=all', async () => {
    const env = boot({ url: 'https://thunderstore.io/c/gtfo/', canonical: 'https://thunderstore.io/c/gtfo/', sections: GTFO_SECTIONS });
    const st = status(env);
    assert.strictEqual(st.section, 'applied', '状态应为 applied，实际 ' + st.section + ' / ' + st.reason);
    assert.strictEqual(st.target, '/c/gtfo/?section=all', '目标 URL 不对：' + st.target);
    assert.strictEqual(env.nav.length, 1, '应恰好发起 1 次导航，实际 ' + env.nav.length);
    // 没有伪造 URL：jsdom 里导航未实现，location 必须保持原样
    assert.strictEqual(env.w.location.pathname, '/c/gtfo/');
    assert.strictEqual(env.w.location.search, '');
});

await test('冷启动作者列表：/c/<社区>/p/<作者>/ → 一次 replace', async () => {
    const url = 'https://thunderstore.io/c/riskofrain2/p/xiaoyao/';
    const env = boot({ url, canonical: url, sections: ROR2_SECTIONS });
    const st = status(env);
    assert.strictEqual(st.section, 'applied', '状态 ' + st.section + ' / ' + st.reason);
    assert.strictEqual(st.target, '/c/riskofrain2/p/xiaoyao/?section=all');
    assert.strictEqual(env.nav.length, 1);
});

await test('无尾斜杠的社区路径同样生效', async () => {
    const env = boot({ url: 'https://thunderstore.io/c/gtfo', canonical: 'https://thunderstore.io/c/gtfo/', sections: GTFO_SECTIONS });
    const st = status(env);
    assert.strictEqual(st.section, 'applied', '状态 ' + st.section + ' / ' + st.reason);
    assert.strictEqual(st.target, '/c/gtfo?section=all');
});

await test('其它查询值与 hash 逐字保留（含重复键）', async () => {
    const url = 'https://thunderstore.io/c/gtfo/?includedCategories=abc&a=1&a=2#mods';
    const env = boot({ url, canonical: 'https://thunderstore.io/c/gtfo/', sections: GTFO_SECTIONS });
    const st = status(env);
    assert.strictEqual(st.section, 'applied', '状态 ' + st.section + ' / ' + st.reason);
    assert.strictEqual(st.target, '/c/gtfo/?includedCategories=abc&a=1&a=2&section=all#mods');
    assert.strictEqual(env.nav.length, 1);
});

await test('显式 section（all / uuid / 空值 / 重复项 / 编码键）一律不动', async () => {
    const cases = [
        { url: 'https://thunderstore.io/c/gtfo/?section=all', sections: allChecked(GTFO_SECTIONS) },
        { url: 'https://thunderstore.io/c/gtfo/?section=01a1bcb5-f7fc-71bd-2ea9-171a774865a5', sections: GTFO_SECTIONS },
        { url: 'https://thunderstore.io/c/gtfo/?section=', sections: GTFO_SECTIONS },
        { url: 'https://thunderstore.io/c/gtfo/?section=a&section=b', sections: GTFO_SECTIONS },
        { url: 'https://thunderstore.io/c/gtfo/?%73ection=all', sections: allChecked(GTFO_SECTIONS) },
    ];
    for (const c of cases) {
        const env = boot({ url: c.url, canonical: 'https://thunderstore.io/c/gtfo/', sections: c.sections });
        const st = status(env);
        assert.strictEqual(st.section, 'explicit', c.url + ' 应为 explicit，实际 ' + st.section);
        assert.strictEqual(env.nav.length, 0, c.url + ' 不应导航');
        assert.strictEqual(st.target, '', c.url + ' 不应有目标 URL');
    }
});

await test('默认已经是 All（无 section 参数）→ 不导航', async () => {
    const env = boot({ url: 'https://thunderstore.io/c/valheim/', canonical: 'https://thunderstore.io/c/valheim/', sections: allChecked(VALHEIM_SECTIONS) });
    const st = status(env);
    assert.strictEqual(st.section, 'already-all', '状态 ' + st.section + ' / ' + st.reason);
    assert.strictEqual(env.nav.length, 0);
});

await test('没有分区组的社区：先 waiting，到预算即停（不无限轮询）', async () => {
    const env = boot({ url: 'https://thunderstore.io/c/gtfo/', canonical: 'https://thunderstore.io/c/gtfo/', sections: null, budget: 300 });
    assert.strictEqual(env.nav.length, 0);
    await wait(900);
    const st = status(env);
    assert.strictEqual(st.section, 'timeout', '超预算后应为 timeout，实际 ' + st.section + ' / ' + st.reason);
    await wait(500);
    assert.strictEqual(status(env).section, 'timeout', '停表后不应自己复活');
    assert.strictEqual(env.nav.length, 0);
});

await test('包详情页即使带分区组也不动', async () => {
    const url = 'https://thunderstore.io/c/gtfo/p/BepInEx/BepInExPack/';
    const env = boot({ url, canonical: url, sections: GTFO_SECTIONS });
    assert.strictEqual(status(env).section, 'unsupported');
    assert.strictEqual(env.nav.length, 0);
});

await test('/c/<社区>/packages 等非首页形状不动', async () => {
    const env = boot({ url: 'https://thunderstore.io/c/gtfo/packages/', canonical: 'https://thunderstore.io/c/gtfo/packages/', sections: GTFO_SECTIONS });
    assert.strictEqual(status(env).section, 'unsupported');
    assert.strictEqual(env.nav.length, 0);
});

await test('其它站点（Nexus）：同名结构也不动', async () => {
    const env = boot({ url: 'https://www.nexusmods.com/games/skyrimspecialedition/mods/', sections: GTFO_SECTIONS });
    assert.strictEqual(status(env).section, 'unsupported');
    assert.strictEqual(env.nav.length, 0);
});

await test('SPA 跨路径：社区 A → 社区 B，各一次 replace', async () => {
    const env = boot({ url: 'https://thunderstore.io/c/gtfo/', canonical: 'https://thunderstore.io/c/gtfo/', sections: GTFO_SECTIONS });
    assert.strictEqual(env.nav.length, 1, '首次应导航');
    await navigate(env, { url: '/c/valheim/', canonical: 'https://thunderstore.io/c/valheim/', sections: VALHEIM_SECTIONS });
    assert.strictEqual(env.nav.length, 2, '换社区后应再导航一次，实际 ' + env.nav.length);
    assert.strictEqual(status(env).target, '/c/valheim/?section=all');
});

await test('SPA 从社区页回到社区总览：不导航', async () => {
    const env = boot({ url: 'https://thunderstore.io/c/gtfo/', canonical: 'https://thunderstore.io/c/gtfo/', sections: GTFO_SECTIONS });
    await navigate(env, { url: '/communities/', canonical: 'https://thunderstore.io/communities/', sections: GTFO_SECTIONS });
    assert.strictEqual(env.nav.length, 1, '只有首屏那一次');
    assert.strictEqual(status(env).section, 'unsupported');
});

await test('旧 DOM 竞态：canonical 仍是上一个路由时不导航，新树落地后只导航一次', async () => {
    const env = boot({ url: 'https://thunderstore.io/c/gtfo/', canonical: 'https://thunderstore.io/c/gtfo/', sections: GTFO_SECTIONS });
    assert.strictEqual(env.nav.length, 1);
    await navigate(env, { url: '/c/valheim/', canonical: 'https://thunderstore.io/c/valheim/', sections: VALHEIM_SECTIONS }, 400);
    assert.strictEqual(env.nav.length, 2, '新树落地后应恰好再导航一次，实际 ' + env.nav.length);
    assert.strictEqual(status(env).target, '/c/valheim/?section=all');
});

await test('旧 JSON 竞态负例：旧树里 All 已选中，也不得把新路由判成 already-all', async () => {
    // 从 /c/gtfo/?section=all 跳到 /c/valheim/，但新树还没渲染（旧树里 All 是选中项）
    const env = boot({ url: 'https://thunderstore.io/c/gtfo/?section=all', canonical: 'https://thunderstore.io/c/gtfo/', sections: allChecked(GTFO_SECTIONS) });
    assert.strictEqual(env.nav.length, 0);
    env.w.history.pushState({ key: 'to-valheim', idx: 3 }, '', '/c/valheim/');
    env.w.dispatchEvent(new env.w.PopStateEvent('popstate'));
    await wait(340);
    assert.strictEqual(status(env).section, 'stale', '旧树应判 stale，实际 ' + status(env).section + ' / ' + status(env).reason);
    assert.strictEqual(env.nav.length, 0, '旧树不应触发导航');
    // 新树落地：All 未选中 → 应正常导航
    render(env, { canonical: 'https://thunderstore.io/c/valheim/', sections: VALHEIM_SECTIONS });
    await wait(520);
    assert.strictEqual(env.nav.length, 1, 'B 的真 DOM 到来后应导航一次，实际 ' + env.nav.length);
    assert.strictEqual(status(env).target, '/c/valheim/?section=all');
});

await test('手选保护：用户点过分区后，站点删掉 section 也不会被改回 All', async () => {
    const env = boot({ url: 'https://thunderstore.io/c/gtfo/', canonical: 'https://thunderstore.io/c/gtfo/', sections: GTFO_SECTIONS });
    assert.strictEqual(env.nav.length, 1);
    const first = env.d.querySelector('button[role="radio"][value="01a1bcb5-f7fc-71bd-2ea9-171a774865a5"]');
    assert.ok(first, '夹具里应有第一分区按钮');
    first.dispatchEvent(new env.w.MouseEvent('click', { bubbles: true, cancelable: true }));
    await wait(60);
    assert.strictEqual(status(env).section, 'user-choice');
    // 站点按官方逻辑删掉 section 参数（同一 pathname 的新历史条目）
    env.w.history.pushState({ key: 'manual-1', idx: 2 }, '', '/c/gtfo/');
    env.w.dispatchEvent(new env.w.PopStateEvent('popstate'));
    await wait(320);
    assert.strictEqual(env.nav.length, 1, '手选之后不应再导航，实际 ' + env.nav.length);
    assert.strictEqual(status(env).section, 'user-choice');
});

await test('replace 之后的新文档（?section=all）：不导航，之后的同路径条目也不改', async () => {
    const url = 'https://thunderstore.io/c/gtfo/?section=all';
    const env = boot({ url, canonical: 'https://thunderstore.io/c/gtfo/', sections: allChecked(GTFO_SECTIONS) });
    assert.strictEqual(status(env).section, 'explicit');
    assert.strictEqual(env.nav.length, 0);
    // 用户手选第一分区 → 站点删掉 section → 本条路径已被记为显式选择
    await navigate(env, { url: '/c/gtfo/', canonical: 'https://thunderstore.io/c/gtfo/', sections: GTFO_SECTIONS, state: { key: 'back-to-default', idx: 1 } });
    assert.strictEqual(env.nav.length, 0, '不应在无 section 的旧条目上重新导航');
    assert.strictEqual(status(env).section, 'user-choice');
});

await test('重复 tick / popstate 幂等：只导航一次', async () => {
    const env = boot({ url: 'https://thunderstore.io/c/gtfo/', canonical: 'https://thunderstore.io/c/gtfo/', sections: GTFO_SECTIONS });
    for (let i = 0; i < 5; i++) {
        env.w.dispatchEvent(new env.w.PopStateEvent('popstate'));
        env.w.dispatchEvent(new env.w.HashChangeEvent('hashchange'));
    }
    await wait(900);
    assert.strictEqual(env.nav.length, 1, '实际导航次数 ' + env.nav.length);
});

await test('不写 history：本模块全程不调用 pushState / replaceState', async () => {
    const env = boot({ url: 'https://thunderstore.io/c/gtfo/', canonical: 'https://thunderstore.io/c/gtfo/', sections: GTFO_SECTIONS });
    let pushes = 0;
    let replaces = 0;
    const push = env.w.history.pushState;
    const replace = env.w.history.replaceState;
    env.w.history.pushState = function () { pushes++; return push.apply(this, arguments); };
    env.w.history.replaceState = function () { replaces++; return replace.apply(this, arguments); };
    env.w.dispatchEvent(new env.w.PopStateEvent('popstate'));
    await wait(400);
    assert.strictEqual(pushes, 0, 'pushState 调用次数 ' + pushes);
    assert.strictEqual(replaces, 0, 'replaceState 调用次数 ' + replaces);
});

await test('作者列表页的 Sections 已被译成「分区」时仍然命中', async () => {
    const url = 'https://thunderstore.io/c/riskofrain2/p/Kaldea/';
    const env = boot({ url, canonical: url, sections: ROR2_SECTIONS });
    const summary = env.d.querySelector('summary');
    assert.ok(summary, '夹具应有 summary');
    assert.ok(/^(sections|分区)$/i.test(summary.textContent.trim()), '实际 summary: ' + summary.textContent);
    assert.strictEqual(status(env).section, 'applied', '状态 ' + status(env).section + ' / ' + status(env).reason);
    assert.strictEqual(status(env).target, '/c/riskofrain2/p/Kaldea/?section=all');
});

console.log('');
console.log(passed + ' passed, ' + failures.length + ' failed');
if (failures.length) {
    for (const f of failures) console.log('FAILED: ' + f.name + '\n  ' + ((f.error && f.error.stack) || f.error));
    process.exit(1);
}
process.exit(0);
