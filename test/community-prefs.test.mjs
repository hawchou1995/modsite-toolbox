/* community-prefs.test.mjs —— 社区主页真实筛选偏好的跨文档记忆（独立于视觉 guard）
 *
 * 覆盖（都是真实事件 + 最终 URL，不模拟结论）：
 *   · 主页「选 All 单选 + 两 include + 一 exclude」→ 记住 All+分类（旧实现会在这丢掉分类）
 *   · 从 All 手选第一档（站方删掉 section 参数、无分类）→ 仍然记住，不当作清空
 *   · 跨新 Document 恢复 section+include+exclude，保留无关参数与 hash
 *   · 显式分享链接不写成长手选；之后裸主页仍默认 All
 *   · 清除（选 All 且分类已移除）→ 删除，跨文档回到默认 All
 *   · 离开主页（作者页）立即解除为首页注入的抑制，不把作者页锁在默认 All 之外
 *   · 跨社区不串、普通点击不算手选、条数/TTL 有界
 *   · 具体页面隔离：主页真实手选 → 点击作者链接（站点 pushState）→ 作者页独立默认 All；
 *     作者 A → 作者 B 不串；返回裸主页仍按存储恢复手选（遮挡同步挂上，不等 tick）
 *
 * 存储注入：window.__MODS_ZH_PREFS_STORE__（与 __MODS_ZH_SECTION_BUDGET_MS__ 同一调试约定），
 * 测试用一个共享 Map 模拟「同一标签页的 sessionStorage」，从而真正跨两个 JSDOM 文档。
 */

import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert';
import { JSDOM, VirtualConsole } from 'jsdom';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CODE = readFileSync(join(ROOT, 'dist', 'mods-zh.user.js'), 'utf8');

const U1 = '01a1bcb5-f7fc-71bd-2ea9-171a774865a5';   // 页面上第一个真实分区（站点默认选中）
const U2 = '01a1bcb5-f81f-f123-0b31-201918c496e2';   // Rundowns

function makeStore() {
    const map = new Map();
    return {
        getItem: (k) => (map.has(String(k)) ? map.get(String(k)) : null),
        setItem: (k, v) => { map.set(String(k), String(v)); },
        removeItem: (k) => { map.delete(String(k)); },
        clear: () => map.clear(),
        key: (i) => Array.from(map.keys())[i] || null,
        get length() { return map.size; },
        dump: () => Object.fromEntries(map),
    };
}

/** 夹具：Sections 单选组（All / U1 / U2，U1 选中）+ Categories 多选 + 计数与列表外壳 */
function radios() {
    return [
        { value: 'all', label: 'All' },
        { value: U1, label: 'Mods (excluding AI)', checked: true },
        { value: U2, label: 'Rundowns' },
    ].map((o) => '<label class="radio-group__label radio-group__label--' + (o.checked ? 'selected' : 'unselected') + '">' +
        '<button type="button" role="radio" aria-checked="' + (o.checked ? 'true' : 'false') + '"' +
        ' data-state="' + (o.checked ? 'checked' : 'unchecked') + '" value="' + o.value + '" class="radio-group__radio"' +
        ' tabindex="-1"></button>' +
        '<input type="radio" aria-hidden="true" tabindex="-1" ' + (o.checked ? 'checked="" ' : '') +
        'value="' + o.value + '"/>' + o.label + '</label>').join('');
}

function pageHtml(opts) {
    const o = opts || {};
    return '<!DOCTYPE html><html><head>' + (o.canonical ? '<link rel="canonical" href="' + o.canonical + '"/>' : '') +
        '<title>community</title></head><body>' +
        '<header aria-label="Header"><a href="/">Thunderstore</a></header><main><div class="package-search">' +
        '<div class="package-search__filters"><details class="collapsible" open="">' +
        '<summary class="collapsible__header">Sections</summary><div class="collapsible__content">' +
        '<div role="radiogroup" class="radio-group" tabindex="-1">' + radios() + '</div></div></details>' +
        '<details class="collapsible"><summary class="collapsible__header">Categories</summary>' +
        '<ol class="checkbox-list"><li><label class="checkbox-list__label"><span>Weapons</span></label></li>' +
        '<li><label class="checkbox-list__label"><span>Maps</span></label></li></ol></details></div>' +
        '<div class="package-search__search-params"><div class="package-search__results">' +
        '<p class="package-count"><b>1-20 </b> of <b>750</b> results</p></div></div>' +
        '<div class="package-search__packages"><div class="package-search__grid">' +
        '<a class="card-package__title" href="/c/gtfo/p/FrameCheck/">FrameCheck</a>' +
        '<a class="card-package__title" href="/c/gtfo/p/BepInEx/">BepInEx</a>' +
        '</div></div>' +
        '</div></main></body></html>';
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let passed = 0;
const failures = [];
let live = [];

function boot(opts) {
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
    if (o.store) dom.window.__MODS_ZH_PREFS_STORE__ = o.store;
    /* 本文件只测手选偏好：排序默认值（community-order）关掉，避免它的片段混进目标 URL 断言。
     * 排序与分区的合成导航由 test/community-order.test.mjs 覆盖。 */
    if (!o.order) dom.window.__MODS_ZH_ORDER_DEFAULT__ = '';
    dom.window.eval(CODE);
    const env = { dom, w: dom.window, d: dom.window.document, nav };
    live.push(env);
    return env;
}

async function test(name, fn) {
    try { await fn(); passed++; console.log('  ok   ' + name); }
    catch (e) { failures.push({ name, error: e }); console.log('  FAIL ' + name + ' -> ' + e.message); }
    finally {
        for (const env of live) { try { env.dom.window.close(); } catch (e) { /* 已关闭 */ } }
        live = [];
    }
}

const prefs = (env) => env.w.__MODS_ZH__.prefs();
const section = (env) => env.w.__MODS_ZH__.section();

/** 真实点击某个分区选项 / 分类标签，然后让「站点」把 URL 更新到最终状态 */
async function clickAndGo(env, selector, url) {
    const target = env.d.querySelector(selector);
    assert.ok(target, '夹具缺少点击目标：' + selector);
    target.dispatchEvent(new env.w.MouseEvent('click', { bubbles: true, cancelable: true }));
    env.w.history.pushState({ key: 'k' + Math.random().toString(36).slice(2) }, '', url);
    await wait(90);
}

/** 站点 SPA 重渲染：head 的 canonical 换成新路由（真实站点换树后 canonical 一定跟着变）。
 *  不换 canonical 就是「URL 已变、DOM 还是旧树」的竞态，默认模块会一直按 stale 等新树。 */
function spaRender(env, canonicalUrl) {
    const link = env.d.querySelector('link[rel="canonical"]');
    if (link) link.setAttribute('href', canonicalUrl);
}

/** 轮询等待某个条件成立（返回真值即返回），超时返回最后一次取值 */
async function until(fn, ms) {
    const end = Date.now() + (ms || 1500);
    for (;;) {
        const v = fn();
        if (v) return v;
        if (Date.now() > end) return v;
        await wait(30);
    }
}

/** 站点（Radix 单选组）在真实点击后会同步改选中态：这里照做，避免 DOM 停留在旧选中项 */
function setChecked(env, value) {
    for (const btn of env.d.querySelectorAll('[role="radiogroup"] button[role="radio"]')) {
        const on = btn.getAttribute('value') === value;
        btn.setAttribute('aria-checked', on ? 'true' : 'false');
        btn.setAttribute('data-state', on ? 'checked' : 'unchecked');
    }
    for (const input of env.d.querySelectorAll('[role="radiogroup"] input[type="radio"]')) {
        if (input.getAttribute('value') === value) input.setAttribute('checked', '');
        else input.removeAttribute('checked');
    }
}

const CATS = '&includedCategories=3031&includedCategories=3032&excludedCategories=9';
const U1_CATS_URL = '/c/gtfo/?section=' + U1 + CATS;

console.log('[jsdom · 社区主页手选偏好的跨文档记忆]');

await test('分区交互：记录 section + 两个 include + 一个 exclude（顺序保留）', async () => {
    const store = makeStore();
    const env = boot({ url: 'https://thunderstore.io/c/gtfo/?section=all', store, canonical: 'https://thunderstore.io/c/gtfo/' });
    await clickAndGo(env, 'button[role="radio"][value="' + U1 + '"]', U1_CATS_URL);
    const stored = prefs(env).stored;
    assert.ok(stored, '应有已保存的偏好');
    assert.strictEqual(stored.mode, 'uuid');
    assert.strictEqual(stored.value, U1);
    assert.deepStrictEqual(Array.from(stored.include), ['3031', '3032']);
    assert.deepStrictEqual(Array.from(stored.exclude), ['9']);
});

await test('选 All 单选 + 两 include + 一 exclude：记住 All+分类（不丢分类），跨文档恢复仍含 section=all', async () => {
    const store = makeStore();
    const env = boot({ url: 'https://thunderstore.io/c/gtfo/', store, canonical: 'https://thunderstore.io/c/gtfo/' });
    // 真实操作：在 filters 里点 All，站点把 URL 变成 section=all + 两个 include + 一个 exclude
    await clickAndGo(env, 'button[role="radio"][value="all"]', '/c/gtfo/?section=all' + CATS);
    const stored = prefs(env).stored;
    assert.ok(stored, '选 All 且有分类时必须保留状态');
    assert.strictEqual(stored.mode, 'all');
    assert.deepStrictEqual(Array.from(stored.include), ['3031', '3032']);
    assert.deepStrictEqual(Array.from(stored.exclude), ['9']);

    // 新文档裸主页：恢复分类，section=all 由默认模块补上（默认 All + 分类，两者都在）
    const next = boot({ url: 'https://thunderstore.io/c/gtfo/', store, canonical: 'https://thunderstore.io/c/gtfo/' });
    assert.strictEqual(prefs(next).prefs, 'restored', '应恢复，实际 ' + prefs(next).prefs + ' / ' + prefs(next).reason);
    assert.strictEqual(prefs(next).target, '/c/gtfo/?includedCategories=3031&includedCategories=3032&excludedCategories=9');
    assert.strictEqual(section(next).section, 'manual', '本文件内先抑制默认模块，避免它只补 All 丢分类');
});

await test('从 All 手选第一档（站方删掉 section、无分类）→ 仍然记住，不当作清空', async () => {
    const store = makeStore();
    const env = boot({ url: 'https://thunderstore.io/c/gtfo/?section=all', store, canonical: 'https://thunderstore.io/c/gtfo/' });
    // 真实操作：点第一档；站方按官方逻辑删掉 section 参数
    await clickAndGo(env, 'button[role="radio"][value="' + U1 + '"]', '/c/gtfo/');
    const stored = prefs(env).stored;
    assert.ok(stored, '手选第一档必须被记住（旧实现会在这里清掉）');
    assert.ok(stored.mode === 'uuid' || stored.mode === 'first', '实际 ' + stored.mode);
    if (stored.mode === 'uuid') assert.strictEqual(stored.value, U1);

    // 新文档裸主页：不应补 All
    const next = boot({ url: 'https://thunderstore.io/c/gtfo/', store, canonical: 'https://thunderstore.io/c/gtfo/' });
    assert.notStrictEqual(prefs(next).prefs, 'default', '不能退化成默认 All');
    assert.strictEqual(section(next).section, 'manual', '默认模块不应再补 All');
});

await test('存的是「第一档」形态（mode=first）时：不导航，只阻止默认 All', async () => {
    const store = makeStore();
    store.setItem('modsZh.pref.gtfo', JSON.stringify({ m: 'first', s: '', i: [], e: [], t: Date.now() }));
    const env = boot({ url: 'https://thunderstore.io/c/gtfo/', store, canonical: 'https://thunderstore.io/c/gtfo/' });
    assert.strictEqual(prefs(env).prefs, 'kept', '第一档不产生导航，实际 ' + prefs(env).prefs);
    assert.strictEqual(env.nav.length, 0);
    assert.strictEqual(section(env).section, 'manual');
});

await test('跨新 Document：恢复 uuid + include/exclude，并保留无关参数与 hash', async () => {
    const store = makeStore();
    store.setItem('modsZh.pref.gtfo', JSON.stringify({ m: 'uuid', s: U1, i: ['3031', '3032'], e: ['9'], t: Date.now() }));
    const env = boot({ url: 'https://thunderstore.io/c/gtfo/?page=2#top', store, canonical: 'https://thunderstore.io/c/gtfo/' });
    assert.strictEqual(prefs(env).prefs, 'restored');
    assert.strictEqual(prefs(env).target, '/c/gtfo/?page=2&section=' + U1 + CATS + '#top');
    assert.strictEqual(env.nav.length, 1, '只应有一次导航');
});

await test('显式分享链接不写成长手选：之后裸主页仍默认 All', async () => {
    const store = makeStore();
    const env = boot({ url: 'https://thunderstore.io/c/gtfo/?section=' + U2 + '&includedCategories=777', store, canonical: 'https://thunderstore.io/c/gtfo/' });
    assert.strictEqual(prefs(env).prefs, 'explicit');
    assert.strictEqual(prefs(env).stored, null, '显式链接不得写入偏好');
    assert.strictEqual(env.nav.length, 0);
    const next = boot({ url: 'https://thunderstore.io/c/gtfo/', store, canonical: 'https://thunderstore.io/c/gtfo/' });
    assert.strictEqual(prefs(next).prefs, 'default');
    assert.strictEqual(section(next).section, 'applied');
    assert.strictEqual(section(next).target, '/c/gtfo/?section=all');
});

await test('清除：选 All 且分类已移除 → 删除偏好，跨文档回到默认 All', async () => {
    const store = makeStore();
    store.setItem('modsZh.pref.gtfo', JSON.stringify({ m: 'uuid', s: U1, i: ['3031'], e: [], t: Date.now() }));
    const env = boot({ url: 'https://thunderstore.io/c/gtfo/?section=' + U1 + '&includedCategories=3031', store, canonical: 'https://thunderstore.io/c/gtfo/' });
    assert.strictEqual(prefs(env).prefs, 'explicit');
    // 真实操作：点 All（站点同时清掉分类）
    await clickAndGo(env, 'button[role="radio"][value="all"]', '/c/gtfo/?section=all');
    assert.strictEqual(prefs(env).stored, null, '全部清空后偏好必须删除');
    const next = boot({ url: 'https://thunderstore.io/c/gtfo/', store, canonical: 'https://thunderstore.io/c/gtfo/' });
    assert.strictEqual(prefs(next).prefs, 'default');
    assert.strictEqual(section(next).section, 'applied');
});

await test('选 All 但分类仍在 URL：分类保留（mode=all + 分类）', async () => {
    const store = makeStore();
    store.setItem('modsZh.pref.gtfo', JSON.stringify({ m: 'uuid', s: U1, i: ['3031'], e: [], t: Date.now() }));
    const env = boot({ url: 'https://thunderstore.io/c/gtfo/?section=' + U1 + '&includedCategories=3031', store, canonical: 'https://thunderstore.io/c/gtfo/' });
    await clickAndGo(env, 'button[role="radio"][value="all"]', '/c/gtfo/?section=all&includedCategories=3031');
    const stored = prefs(env).stored;
    assert.ok(stored, '分类还在时不能删除状态');
    assert.strictEqual(stored.mode, 'all');
    assert.deepStrictEqual(Array.from(stored.include), ['3031']);
});

await test('离开主页（作者页）立即解除首页抑制，不把作者页锁在默认 All 之外', async () => {
    const store = makeStore();
    store.setItem('modsZh.pref.gtfo', JSON.stringify({ m: 'first', s: '', i: [], e: [], t: Date.now() }));
    const env = boot({ url: 'https://thunderstore.io/c/gtfo/', store, canonical: 'https://thunderstore.io/c/gtfo/' });
    assert.strictEqual(section(env).section, 'manual', '主页先按手选抑制 All');
    assert.strictEqual(prefs(env).suppressed, 'gtfo');
    // SPA 去同社区作者页：站点换 URL 之后会把 head 的 canonical 与列表换成作者页的树
    env.w.history.pushState({ key: 'author-1' }, '', '/c/gtfo/p/Kaldea/');
    spaRender(env, 'https://thunderstore.io/c/gtfo/p/Kaldea/');
    await wait(60);
    assert.strictEqual(prefs(env).suppressed, '', '离开主页必须释放抑制');
    // 抑制撤掉后，作者页回到默认模块自己的判定（默认 All）
    const st = await until(() => {
        const s = section(env);
        return s.section === 'applied' ? s : null;
    }, 1500);
    assert.ok(st, '作者页应恢复默认 All，实际 ' + section(env).section + ' / ' + section(env).reason);
    assert.strictEqual(st.target, '/c/gtfo/p/Kaldea/?section=all');
});

await test('跨社区不串：gtfo 的偏好不会在 valheim 上恢复', async () => {
    const store = makeStore();
    store.setItem('modsZh.pref.gtfo', JSON.stringify({ m: 'uuid', s: U1, i: ['3031'], e: [], t: Date.now() }));
    const env = boot({ url: 'https://thunderstore.io/c/valheim/', store, canonical: 'https://thunderstore.io/c/valheim/' });
    assert.strictEqual(prefs(env).prefs, 'default');
    assert.strictEqual(section(env).section, 'applied');
    assert.strictEqual(section(env).target, '/c/valheim/?section=all');
});

await test('详情页不记录也不恢复；详情 → 裸主页的 SPA 返回会恢复', async () => {
    const store = makeStore();
    store.setItem('modsZh.pref.gtfo', JSON.stringify({ m: 'uuid', s: U1, i: ['3031'], e: [], t: Date.now() }));
    const env = boot({ url: 'https://thunderstore.io/c/gtfo/p/BepInEx/BepInExPack/', store, canonical: 'https://thunderstore.io/c/gtfo/p/BepInEx/BepInExPack/' });
    assert.strictEqual(prefs(env).prefs, 'idle', '详情页不在主页范围，实际 ' + prefs(env).prefs);
    assert.strictEqual(env.nav.length, 0);
    env.w.history.pushState({ key: 'home-1' }, '', '/c/gtfo/');
    spaRender(env, 'https://thunderstore.io/c/gtfo/');
    await wait(90);
    assert.strictEqual(prefs(env).prefs, 'restored');
    assert.strictEqual(prefs(env).target, '/c/gtfo/?section=' + U1 + '&includedCategories=3031');
});

await test('普通点击（不在筛选区）不算手选', async () => {
    const store = makeStore();
    const env = boot({ url: 'https://thunderstore.io/c/gtfo/', store, canonical: 'https://thunderstore.io/c/gtfo/' });
    const header = env.d.querySelector('header a');
    header.dispatchEvent(new env.w.MouseEvent('click', { bubbles: true, cancelable: true }));
    env.w.history.pushState({ key: 'x1' }, '', '/c/gtfo/');
    await wait(90);
    assert.strictEqual(prefs(env).stored, null, '普通点击不得写入偏好');
});

await test('有界：条数上限与 TTL 通过状态暴露，index 只含已记录的社区', async () => {
    const store = makeStore();
    const env = boot({ url: 'https://thunderstore.io/c/gtfo/?section=all', store, canonical: 'https://thunderstore.io/c/gtfo/' });
    await clickAndGo(env, 'button[role="radio"][value="' + U1 + '"]', '/c/gtfo/?section=' + U1);
    const p = prefs(env);
    assert.strictEqual(p.max, 8);
    assert.ok(p.ttlMs > 0, 'TTL 必须为正');
    assert.deepStrictEqual(Array.from(p.index), ['gtfo']);
});

/* ---------------- 具体页面隔离：主页手选不得锁住作者页 ---------------- */

await test('真实点击 second → 站点 pushState → 点击作者链接：作者页独立回到默认 All，回主页仍复现手选', async () => {
    const store = makeStore();
    // 裸社区主页冷入口：现有默认模块先补 All（真实浏览器这里会整页跳到 ?section=all）
    const env = boot({ url: 'https://thunderstore.io/c/gtfo/', store, canonical: 'https://thunderstore.io/c/gtfo/' });
    assert.strictEqual(section(env).section, 'applied', '裸主页应先补 All，实际 ' + section(env).section);
    assert.strictEqual(section(env).target, '/c/gtfo/?section=all');

    // 真实点击非默认的第二档（站点同步改选中态，然后把 URL 换成 ?section=<uuid>）
    const second = env.d.querySelector('button[role="radio"][value="' + U2 + '"]');
    setChecked(env, U2);
    second.dispatchEvent(new env.w.MouseEvent('click', { bubbles: true, cancelable: true }));
    env.w.history.pushState({ key: 'pick-second' }, '', '/c/gtfo/?section=' + U2);
    spaRender(env, 'https://thunderstore.io/c/gtfo/?section=' + U2);
    await wait(90);
    assert.strictEqual(JSON.stringify(section(env).manualSections), JSON.stringify([['gtfo', U2]]),
        '真实手选应记录在现有默认模块的 manualSections 里');
    const stored = prefs(env).stored;
    assert.ok(stored, '真实手选也应由偏好模块记住');
    assert.strictEqual(stored.mode, 'uuid');
    assert.strictEqual(stored.value, U2);

    // 点击不带参数的作者链接：站点 history.pushState 之后再同步换 canonical 与 main
    const link = env.d.querySelector('a[href="/c/gtfo/p/FrameCheck/"]');
    assert.ok(link, '夹具缺少作者链接');
    link.dispatchEvent(new env.w.MouseEvent('click', { bubbles: true, cancelable: true }));
    env.w.history.pushState({ key: 'author-framecheck' }, '', '/c/gtfo/p/FrameCheck/');
    assert.strictEqual(section(env).guard.applied, true,
        'pushState 返回时必须已挂遮挡：同社区主页的手选不得让遮挡判定跳过');
    spaRender(env, 'https://thunderstore.io/c/gtfo/p/FrameCheck/');
    await wait(60);
    assert.strictEqual(prefs(env).prefs, 'idle', '作者页不恢复主页偏好，实际 ' + prefs(env).prefs);

    // 作者页：不应以「本社区有真实手选」保持第一档，而是独立补 All
    const st = await until(() => {
        const s = section(env);
        return s.target === '/c/gtfo/p/FrameCheck/?section=all' ? s : null;
    }, 1500);
    assert.ok(st, '作者页应独立回到默认 All，实际 ' + section(env).section + ' / ' + section(env).reason);

    // 作者 A → 作者 B：上一个作者页的手选同样不带过去
    const linkB = env.d.querySelector('a[href="/c/gtfo/p/BepInEx/"]');
    assert.ok(linkB, '夹具缺少第二个作者链接');
    linkB.dispatchEvent(new env.w.MouseEvent('click', { bubbles: true, cancelable: true }));
    env.w.history.pushState({ key: 'author-bepinex' }, '', '/c/gtfo/p/BepInEx/');
    spaRender(env, 'https://thunderstore.io/c/gtfo/p/BepInEx/');
    const st2 = await until(() => {
        const s = section(env);
        return s.target === '/c/gtfo/p/BepInEx/?section=all' ? s : null;
    }, 1500);
    assert.ok(st2, '作者 B 应独立回到默认 All，实际 ' + section(env).section + ' / ' + section(env).reason);

    // 回到裸主页：主页手选仍在，按存储恢复
    env.w.history.pushState({ key: 'back-home' }, '', '/c/gtfo/');
    spaRender(env, 'https://thunderstore.io/c/gtfo/');
    await wait(90);
    assert.strictEqual(prefs(env).prefs, 'restored', '返回裸主页应恢复主页手选，实际 ' +
        prefs(env).prefs + ' / ' + prefs(env).reason);
    assert.strictEqual(prefs(env).target, '/c/gtfo/?section=' + U2);
    assert.strictEqual(section(env).section, 'manual', '恢复期间默认模块不得改写');
});

await test('作者页之间不串：作者 A 上的真实手选不带进作者 B', async () => {
    const store = makeStore();
    const env = boot({
        url: 'https://thunderstore.io/c/gtfo/p/Kaldea/',
        store,
        canonical: 'https://thunderstore.io/c/gtfo/p/Kaldea/',
    });
    const st0 = await until(() => {
        const s = section(env);
        return s.section === 'applied' ? s : null;
    }, 1500);
    assert.ok(st0, '作者 A 冷启动应补 All，实际 ' + section(env).section + ' / ' + section(env).reason);
    assert.strictEqual(st0.target, '/c/gtfo/p/Kaldea/?section=all');
    assert.strictEqual(prefs(env).stored, null, '作者页不是主页，不写主页偏好');

    // 作者 A 上真实手选第二档
    const second = env.d.querySelector('button[role="radio"][value="' + U2 + '"]');
    setChecked(env, U2);
    second.dispatchEvent(new env.w.MouseEvent('click', { bubbles: true, cancelable: true }));
    env.w.history.pushState({ key: 'a-pick' }, '', '/c/gtfo/p/Kaldea/?section=' + U2);
    spaRender(env, 'https://thunderstore.io/c/gtfo/p/Kaldea/?section=' + U2);
    await wait(60);
    assert.strictEqual(JSON.stringify(section(env).manualSections), JSON.stringify([['gtfo', U2]]));
    assert.strictEqual(section(env).section, 'explicit');

    // 去作者 B：A 的手选不得把 B 锁在第一档
    const linkB = env.d.querySelector('a[href="/c/gtfo/p/BepInEx/"]');
    linkB.dispatchEvent(new env.w.MouseEvent('click', { bubbles: true, cancelable: true }));
    env.w.history.pushState({ key: 'author-bepinex' }, '', '/c/gtfo/p/BepInEx/');
    spaRender(env, 'https://thunderstore.io/c/gtfo/p/BepInEx/');
    const st = await until(() => {
        const s = section(env);
        return s.section === 'applied' ? s : null;
    }, 1500);
    assert.ok(st, '作者 B 应独立回到默认 All，实际 ' + section(env).section + ' / ' + section(env).reason);
    assert.strictEqual(st.target, '/c/gtfo/p/BepInEx/?section=all');
    assert.strictEqual(prefs(env).stored, null, '作者页的手选不得变成主页偏好');
});

console.log('');
console.log(passed + ' passed, ' + failures.length + ' failed');
if (failures.length) {
    for (const f of failures) console.log('FAILED: ' + f.name + '\n  ' + ((f.error && f.error.stack) || f.error));
    process.exit(1);
}
process.exit(0);
