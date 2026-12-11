/* community-order.test.mjs —— Thunderstore 列表页默认排序 = 最后更新（jsdom，真实 DOM）
 *
 * 站点事实（2026-12-10 取证，docs/evidence/thunderstore-sort-v117.md）：
 *   · 排序参数是 `ordering`；站点默认 V() = trending（VITE_ENABLE_TRENDING_SORT=true）。
 *   · 站点回写时若状态值等于站点默认值，会把 ordering 从 URL 里删掉。
 * 覆盖：
 *   · 无 ordering → 补 ordering=last-updated（只导航一次）
 *   · 显式 ordering（含空显式参数）→ 一个字节都不动
 *   · 分区模块要改写时，两个默认值合成**一次**导航
 *   · 真实手选（点击菜单项）按社区记忆，裸 URL 进来按手选恢复；手选后不再补默认
 *   · 防循环：我们加过参数、站点又删掉 → 不再补
 *   · 关闭开关 / 非目标路由 / 没有排序控件 → 不导航
 */

import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert';
import { JSDOM, VirtualConsole } from 'jsdom';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CODE = readFileSync(join(ROOT, 'dist', 'mods-zh.user.js'), 'utf8');

/* ---------------- 夹具 ---------------- */

const SECTIONS = [
    { value: 'all', label: 'All' },
    { value: '01a1bcb5-f7fc-71bd-2ea9-171a774865a5', label: 'Mods (excluding AI)' },
];

function radios(list, checkedValue) {
    return list.map((o) => {
        const checked = o.value === checkedValue;
        const state = checked ? 'checked' : 'unchecked';
        const sel = checked ? 'selected' : 'unselected';
        return '<label class="radio-group__label radio-group__label--' + sel + '">' +
            '<button type="button" role="radio" aria-checked="' + (checked ? 'true' : 'false') + '"' +
            ' data-state="' + state + '" value="' + o.value + '" class="radio-group__radio" tabindex="-1"' +
            ' data-radix-collection-item=""></button>' +
            '<input type="radio" aria-hidden="true" tabindex="-1" ' + (checked ? 'checked="" ' : '') +
            'value="' + o.value + '"/>' + o.label + '</label>';
    }).join('');
}

function filtersMarkup(checkedValue) {
    return '<div class="package-search__filters"><details class="collapsible" open="">' +
        '<summary class="button collapsible__header">Sections</summary>' +
        '<div class="collapsible__content"><div role="radiogroup" aria-required="false" dir="ltr"' +
        ' class="radio-group" tabindex="-1">' + radios(SECTIONS, checkedValue) + '</div></div></details></div>';
}

function sortMarkup() {
    return '<div class="package-search__listing-actions"><div class="package-search__sorting">' +
        '<button type="button" id="packageOrder" aria-haspopup="menu" aria-expanded="false" data-state="closed"' +
        ' class="button button--variant--secondary select__trigger select__trigger--variant--default">' +
        '<svg data-icon="arrow-trend-up" class="icon" aria-hidden="true"></svg>Trending' +
        '<svg data-icon="caret-down" class="icon" aria-hidden="true"></svg></button></div></div>';
}

function shellMarkup() {
    return '<div class="package-search__search-params"><div class="package-search__results">' +
        '<p class="package-count"><b>1-20 </b> of <b>750</b> results</p></div></div>' +
        '<div class="package-search__packages"><div class="package-search__grid">' +
        '<div class="card-package"><a class="card-package__media" href="/c/gtfo/p/BepInEx/Pack/">P</a></div>' +
        '</div></div>';
}

function pageHtml(o) {
    const opt = o || {};
    return '<!DOCTYPE html><html><head>' +
        (opt.canonical ? '<link rel="canonical" href="' + opt.canonical + '"/>' : '') +
        '<title>community</title></head><body><main><div class="package-search">' +
        (opt.sections ? filtersMarkup(opt.sections) : '') +
        (opt.sort === false ? '' : sortMarkup()) +
        shellMarkup() +
        '</div></main></body></html>';
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let passed = 0;
const failures = [];
const liveEnvs = [];

async function test(name, fn) {
    try {
        await fn();
        passed++;
        console.log('  ok   ' + name);
    } catch (e) {
        failures.push({ name, error: e });
        console.log('  FAIL ' + name + '\n       ' + String(e && e.message ? e.message : e).split('\n').join('\n       '));
    }
}

/** 可注入的存储：跨 env 共享，用来验证「手选/已补过」这类跨文档记忆 */
function makeStore() {
    const map = new Map();
    return {
        getItem: (k) => (map.has(k) ? map.get(k) : null),
        setItem: (k, v) => { map.set(k, String(v)); },
        removeItem: (k) => { map.delete(k); },
        _map: map,
    };
}

function makeEnv(opts) {
    const o = opts || {};
    const nav = [];
    const vc = new VirtualConsole();
    vc.on('jsdomError', (e) => {
        const msg = String((e && e.message) || e);
        if (msg.indexOf('navigation') !== -1) nav.push(msg);
    });
    const dom = new JSDOM(pageHtml(o), {
        url: o.url,
        runScripts: 'outside-only',
        pretendToBeVisual: true,
        virtualConsole: vc,
    });
    const w = dom.window;
    if (o.store) w.__MODS_ZH_ORDER_STORE__ = o.store;
    if (o.wait !== undefined) w.__MODS_ZH_ORDER_WAIT_MS__ = o.wait;
    if (o.defaultValue !== undefined) w.__MODS_ZH_ORDER_DEFAULT__ = o.defaultValue;
    w.eval(CODE);
    const env = { dom, w, d: w.document, nav };
    liveEnvs.push(env);
    return env;
}

const status = (env) => env.w.__MODS_ZH__.order();

async function until(fn, ms) {
    const end = Date.now() + ms;
    while (Date.now() < end) {
        if (fn()) return true;
        await wait(20);
    }
    return !!fn();
}

/** 往 body 挂一个 Radix 菜单项（真实结构：button[role=menuitemradio].select__option） */
function appendOption(env, label) {
    const d = env.d;
    const wrap = d.createElement('div');
    wrap.setAttribute('data-radix-popper-content-wrapper', '');
    const content = d.createElement('div');
    content.setAttribute('role', 'menu');
    content.className = 'dropdown dropdown--variant--primary select';
    const group = d.createElement('div');
    group.setAttribute('role', 'group');
    group.className = 'dropdown__radio-group';
    const b = d.createElement('button');
    b.type = 'button';
    b.setAttribute('role', 'menuitemradio');
    b.setAttribute('aria-checked', 'false');
    b.className = 'dropdown__item dropdown__item--variant--primary select__option';
    b.appendChild(d.createTextNode(label));
    group.appendChild(b);
    content.appendChild(group);
    wrap.appendChild(content);
    d.body.appendChild(wrap);
    return b;
}

console.log('[jsdom · Thunderstore 默认排序]');

await test('社区页无 ordering：补 ordering=last-updated，只导航一次', async () => {
    const env = makeEnv({
        url: 'https://thunderstore.io/c/gtfo/',
        canonical: 'https://thunderstore.io/c/gtfo/',
        sections: 'all',            // 分区已是 All → 分区模块定论不导航
        wait: 0,
    });
    assert.ok(await until(() => env.nav.length === 1, 800), '应发起一次导航（实际 ' + env.nav.length + ' 次）');
    await wait(120);
    assert.strictEqual(env.nav.length, 1, '只应导航一次，实际 ' + env.nav.length);
    assert.strictEqual(status(env).order, 'applied');
    assert.strictEqual(status(env).target, '/c/gtfo/?ordering=last-updated');
    env.dom.window.close();
});

await test('作者页与依赖列表页同样补默认排序', async () => {
    const author = makeEnv({
        url: 'https://thunderstore.io/c/gtfo/p/BepInEx/',
        canonical: 'https://thunderstore.io/c/gtfo/p/BepInEx/',
        sections: 'all',
        wait: 0,
    });
    assert.ok(await until(() => author.nav.length === 1, 800), '作者页应导航');
    assert.strictEqual(status(author).target, '/c/gtfo/p/BepInEx/?ordering=last-updated');
    author.dom.window.close();

    const dep = makeEnv({
        url: 'https://thunderstore.io/c/gtfo/p/BepInEx/BepInExPack/dependants/',
        canonical: 'https://thunderstore.io/c/gtfo/p/BepInEx/BepInExPack/',
        sections: 'all',
        wait: 0,
    });
    assert.ok(await until(() => dep.nav.length === 1, 800), '依赖列表页应导航');
    assert.strictEqual(status(dep).target, '/c/gtfo/p/BepInEx/BepInExPack/dependants/?ordering=last-updated');
    dep.dom.window.close();
});

await test('URL 已有 ordering（显式选择）：一个字节都不动', async () => {
    for (const url of [
        'https://thunderstore.io/c/gtfo/?ordering=trending',
        'https://thunderstore.io/c/gtfo/?ordering=',
        'https://thunderstore.io/c/gtfo/?ordering=newest&page=2',
    ]) {
        const env = makeEnv({ url, canonical: 'https://thunderstore.io/c/gtfo/', sections: 'all', wait: 0 });
        await wait(200);
        assert.strictEqual(env.nav.length, 0, url + ' 不应导航');
        assert.strictEqual(status(env).order, 'explicit');
        env.dom.window.close();
    }
});

await test('分区要改写时，两个默认值合成一次导航（不二次加载）', async () => {
    const env = makeEnv({
        url: 'https://thunderstore.io/c/gtfo/?includedCategories=3031&page=2#mods',
        canonical: 'https://thunderstore.io/c/gtfo/',
        sections: '01a1bcb5-f7fc-71bd-2ea9-171a774865a5',   // 站点默认第一档 → 分区模块要补 All
        /* 这里必须给等待预算：排序模块要等分区模块定论，等不到才自己导航 */
        wait: 3000,
    });
    assert.ok(await until(() => env.nav.length === 1, 1200), '应发起一次导航（实际 ' + env.nav.length + ' 次）');
    await wait(300);
    assert.strictEqual(env.nav.length, 1, '只应导航一次（分区 + 排序合成），实际 ' + env.nav.length);
    const sec = env.w.__MODS_ZH__.section();
    assert.strictEqual(sec.target,
        '/c/gtfo/?includedCategories=3031&page=2&section=all&ordering=last-updated#mods',
        '分区目标应同时带上排序片段，实际 ' + sec.target);
    env.dom.window.close();
});

await test('真实手选：点菜单项后裸 URL 按手选恢复，且不再补默认', async () => {
    const store = makeStore();
    const first = makeEnv({
        url: 'https://thunderstore.io/c/gtfo/?ordering=last-updated',
        canonical: 'https://thunderstore.io/c/gtfo/',
        sections: 'all',
        store,
        wait: 0,
    });
    await wait(120);
    const opt = appendOption(first, 'Newest');
    opt.dispatchEvent(new first.w.MouseEvent('click', { bubbles: true }));
    await wait(60);
    assert.deepStrictEqual(JSON.parse(JSON.stringify(status(first).manual)), [['gtfo', 'newest']], '手选未记账');
    first.dom.window.close();

    const second = makeEnv({
        url: 'https://thunderstore.io/c/gtfo/',
        canonical: 'https://thunderstore.io/c/gtfo/',
        sections: 'all',
        store,
        wait: 0,
    });
    assert.ok(await until(() => second.nav.length === 1, 800), '裸 URL 应按手选恢复');
    assert.strictEqual(status(second).target, '/c/gtfo/?ordering=newest', '应恢复手选值而不是默认值');
    second.dom.window.close();

    /* 另一个社区不受影响：仍是默认 */
    const other = makeEnv({
        url: 'https://thunderstore.io/c/valheim/',
        canonical: 'https://thunderstore.io/c/valheim/',
        sections: 'all',
        store,
        wait: 0,
    });
    assert.ok(await until(() => other.nav.length === 1, 800), '别的社区应补默认');
    assert.strictEqual(status(other).target, '/c/valheim/?ordering=last-updated');
    other.dom.window.close();
});

await test('手选中文标签同样识别（本脚本会把菜单项译成中文）', async () => {
    const store = makeStore();
    const env = makeEnv({
        url: 'https://thunderstore.io/c/gtfo/?ordering=last-updated',
        canonical: 'https://thunderstore.io/c/gtfo/',
        sections: 'all',
        store,
        wait: 0,
    });
    await wait(120);
    const opt = appendOption(env, '热门趋势');
    opt.dispatchEvent(new env.w.MouseEvent('click', { bubbles: true }));
    await wait(60);
    assert.deepStrictEqual(JSON.parse(JSON.stringify(status(env).manual)), [['gtfo', 'trending']], '中文标签未识别为 trending');
    env.dom.window.close();
});

await test('防循环：我们补过、站点又把参数删掉 → 不再补', async () => {
    const store = makeStore();
    store.setItem('modsZh.orderApplied', JSON.stringify({ p: '/c/gtfo/', v: 'last-updated', t: Date.now() }));
    const env = makeEnv({
        url: 'https://thunderstore.io/c/gtfo/',
        canonical: 'https://thunderstore.io/c/gtfo/',
        sections: 'all',
        store,
        wait: 0,
    });
    await wait(250);
    assert.strictEqual(env.nav.length, 0, '已补过又被站点删掉时不得再补（会死循环）');
    assert.strictEqual(status(env).order, 'off');
    env.dom.window.close();
});

await test('关闭开关 / 非目标路由 / 没有排序控件 → 不导航', async () => {
    const off = makeEnv({
        url: 'https://thunderstore.io/c/gtfo/',
        canonical: 'https://thunderstore.io/c/gtfo/',
        sections: 'all',
        defaultValue: '',
        wait: 0,
    });
    await wait(200);
    assert.strictEqual(off.nav.length, 0, '关闭开关后不应导航');
    off.dom.window.close();

    const detail = makeEnv({
        url: 'https://thunderstore.io/c/gtfo/p/BepInEx/BepInExPack/',
        canonical: 'https://thunderstore.io/c/gtfo/p/BepInEx/BepInExPack/',
        wait: 0,
    });
    await wait(200);
    assert.strictEqual(detail.nav.length, 0, '包详情页不应导航');
    assert.strictEqual(status(detail).order, 'unsupported');
    detail.dom.window.close();

    const noControl = makeEnv({
        url: 'https://thunderstore.io/c/gtfo/',
        canonical: 'https://thunderstore.io/c/gtfo/',
        sections: 'all',
        sort: false,
        wait: 0,
    });
    await wait(250);
    assert.strictEqual(noControl.nav.length, 0, '没有排序控件的页面不得盲塞 ordering');
    assert.strictEqual(status(noControl).order, 'no-control');
    noControl.dom.window.close();
});

console.log('\n' + passed + ' passed, ' + failures.length + ' failed');
if (failures.length) {
    for (const f of failures) console.error('\n--- ' + f.name + '\n' + (f.error && f.error.stack || f.error));
    process.exit(1);
}
