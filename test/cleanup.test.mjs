/* cleanup.test.mjs —— 广告净化 / 反拦截检测兼容（jsdom，真实 DOM + 真实 MutationObserver）
 *
 * 覆盖：
 *   · Nexus 旧文件页广告槽位、TS nitro 广告位：隐藏用自有 <style>，关闭后节点与属性逐条还原
 *   · 不删除节点（React 重建循环）、不误伤 header / 下载按钮 / 卡片
 *   · 检测兼容：document-start 时页面脚本拿到的 adsBlockedByUser / blockingAds / areAdsBlocked()
 *     与随机 token 标记都变成「未拦截」；关闭后写回原值
 *   · 隔离 realm（fake DOM 里 window 与 document 不同源）时状态为 sandbox，不假成功
 *   · 三个开关互不替代、各自持久化、反复切换不累积菜单项
 */

import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert';
import { JSDOM } from 'jsdom';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CODE = readFileSync(join(ROOT, 'dist', 'mods-zh.user.js'), 'utf8');

/* ---------------- 夹具：结构与实机一致（广告槽位 id、nitro data-cid） ---------------- */

const NEXUS_FILE_HTML = `<!DOCTYPE html><html><head></head><body>
  <header aria-label="Header"><a href="/">Nexus Mods</a><button>Sign in</button></header>
  <div class="wrapper">
    <div class="ads-holder clearfix ads-top">
      <div class="ad ad-billboard" id="billboard_top"></div>
      <div class="ad ad-video" id="video_top"></div>
      <div class="ad-vertical_sticky_left" id="vertical_sticky_left"></div>
      <div class="ad-vertical_sticky_right" id="vertical_sticky_right"></div>
    </div>
    <div id="adBlockingBanner" style="display:none">We notice you are using an ad blocker. Downloads are limited to 1.5MB/s.</div>
    <div class="non-premium-banner">Download speed: 3 MB/s — Try Premium for uncapped downloads</div>
    <main>
      <h1>Some Mod</h1>
      <div class="mod-description">Use an adblock-friendly download manager if you like.</div>
      <a class="btn inline-flex" id="manual-download" href="/Core/Libs/Common/Widgets/DownloadPopUp?id=74231">Manual download</a>
      <button class="btn" id="vortex-download">Mod manager download</button>
      <div class="ads-holder clearfix ads-bottom">
        <div class="ad ad-billboard" id="billboard_bottom"></div>
        <div class="ad ad-mpu" id="mpu_bottom"></div>
      </div>
      <div id="adBanner"></div>
    </main>
  </div>
</body></html>`;

const TS_HTML = `<!DOCTYPE html><html><head></head><body>
  <header aria-label="Header"><a href="/">Thunderstore</a></header>
  <div class="layout__ads-stack"><div class="ad-container" data-cid="nimbus-v2-community-sidebar-300x250" data-size="display-300-250" id="rail-ad">
    <div class="ad-container__fallback"><span class="ad-container__fallback-text">Thunderstore development is made possible with ads. Please consider making an exception to your adblocker.</span></div>
  </div></div>
  <div id="nimbus-v2-floating-video" class="layout__floating-video-anchor nitro-floating-hidden" style="width: 300px; height: 169px;"><iframe title="ad"></iframe></div>
  <main class="package-search">
    <div class="package-card"><a class="package-card__name" href="/c/gtfo/p/BepInEx/">BepInEx</a><a class="button" id="install" href="/c/gtfo/p/BepInEx/versions/">Install with Mod Manager</a></div>
    <div class="empty-state">No packages found</div>
    <div class="readme">This package header requires an adblock-free experience.</div>
    <a id="download" class="button" href="/package/download/gtfo/BepInEx/1.0.0/">Manual Download</a>
  </main>
</body></html>`;

function boot(html, url, opts) {
    const options = Object.assign({ url, runScripts: 'outside-only', pretendToBeVisual: true }, opts || {});
    const dom = new JSDOM(html, options);
    if (!options.deferEval) dom.window.eval(CODE);
    return dom;
}

const wait = ms => new Promise(r => setTimeout(r, ms));
let passed = 0;
const failures = [];
async function test(name, fn) {
    try { await fn(); passed++; console.log('  ok   ' + name); }
    catch (e) { failures.push({ name, error: e }); console.log('  FAIL ' + name + ' -> ' + e.message); }
}

console.log('[jsdom · 广告净化与检测兼容]');

await test('Nexus：广告槽位被自有样式表压为 0 高度，节点仍在 DOM（不删 React 节点）', async () => {
    const dom = boot(NEXUS_FILE_HTML, 'https://www.nexusmods.com/helldivers2/mods/123?tab=files');
    const d = dom.window.document;
    await wait(80);
    const style = d.querySelector('style#mods-zh-cleanup');
    assert.ok(style, '没有注入净化样式表');
    const css = style.textContent;
    for (const sel of ['.ads-holder', '#billboard_top', '#video_top', '#mpu_bottom', '#adBlockingBanner']) {
        assert.ok(css.includes(sel), '样式表缺少规则 ' + sel);
    }
    for (const id of ['billboard_top', 'video_top', 'billboard_bottom', 'mpu_bottom']) {
        assert.ok(d.getElementById(id), '广告节点被删除：' + id);
    }
    assert.strictEqual(d.querySelector('#billboard_top').getAttribute('data-modszh-cleanup'), 'ad');
    // 正常下载按钮 / 头部不受影响
    assert.strictEqual(d.querySelector('#manual-download').getAttribute('data-modszh-cleanup'), null);
    assert.strictEqual(d.querySelector('#vortex-download').getAttribute('data-modszh-cleanup'), null);
    assert.strictEqual(d.querySelector('header').getAttribute('data-modszh-cleanup'), null);
    assert.ok(!css.includes('header'), '不得对 header 写规则');
    assert.ok(!css.includes('#manual-download'), '不得对下载按钮写规则');
    dom.window.close();
});

await test('Nexus：关闭净化后样式表移除、标记属性逐条还原', async () => {
    const dom = boot(NEXUS_FILE_HTML, 'https://www.nexusmods.com/helldivers2/mods/123?tab=files');
    const d = dom.window.document;
    await wait(80);
    const api = dom.window.__MODS_ZH__;
    assert.strictEqual(api.ads().ads, 'on');
    api.setCleanupEnabled(false);
    assert.strictEqual(d.querySelector('style#mods-zh-cleanup'), null, '样式表未移除');
    for (const el of d.querySelectorAll('[data-modszh-cleanup]')) {
        assert.fail('属性未还原：' + (el.id || el.className));
    }
    assert.strictEqual(api.ads().ads, 'off');
    // 再开启：恢复且计数不翻倍
    api.setCleanupEnabled(true);
    const marked = d.querySelectorAll('[data-modszh-cleanup="ad"]').length;
    assert.ok(marked >= 6, '重新开启后标记不足：' + marked);
    api.setCleanupEnabled(true);
    assert.strictEqual(d.querySelectorAll('[data-modszh-cleanup="ad"]').length, marked, '重复开启导致标记累积');
    dom.window.close();
});

await test('Thunderstore：nitro 广告位与兜底文案被隐藏规则覆盖，下载按钮/卡片不受影响', async () => {
    const dom = boot(TS_HTML, 'https://thunderstore.io/c/gtfo/');
    const d = dom.window.document;
    await wait(80);
    const css = d.querySelector('style#mods-zh-cleanup').textContent;
    assert.ok(css.includes('.ad-container[data-cid^="nimbus-v2-"]'), '缺少 nitro 广告位规则');
    assert.ok(css.includes('#nimbus-v2-floating-video'), '缺少悬浮视频广告规则');
    assert.ok(css.includes('.ad-container__fallback'), '缺少兜底文案规则');
    assert.ok(!/class\*="ad"/.test(css), '不得使用 class*=ad 这类粗暴规则');
    assert.ok(d.getElementById('rail-ad'), '广告容器被删除（React 会重建）');
    assert.ok(d.getElementById('nimbus-v2-floating-video'), '悬浮广告节点被删除');
    assert.strictEqual(d.querySelector('#install').hasAttribute('data-modszh-cleanup'), false);
    assert.strictEqual(d.querySelector('#download').hasAttribute('data-modszh-cleanup'), false);
    assert.strictEqual(d.querySelector('.package-card__name').textContent, 'BepInEx');
    dom.window.close();
});

await test('Thunderstore：关闭净化后隐藏规则全部撤除', async () => {
    const dom = boot(TS_HTML, 'https://thunderstore.io/c/gtfo/');
    const d = dom.window.document;
    await wait(80);
    dom.window.__MODS_ZH__.setCleanupEnabled(false);
    assert.strictEqual(d.querySelector('style#mods-zh-cleanup'), null);
    assert.strictEqual(d.querySelectorAll('[data-modszh-cleanup]').length, 0);
    assert.strictEqual(d.getElementById('nimbus-v2-floating-video').getAttribute('class'),
        'layout__floating-video-anchor nitro-floating-hidden', '悬浮广告 class 被改动');
    dom.window.close();
});

/* ---- 以下用例直接执行从真实页面源码摘出的旧站检测 writer（脱敏：随机函数名已换成固定串） ---- */

/* 与线上 f3 原文同构：window.blockingAds 赋值 + Cookies.get('ab') + Cookies.set('ab') + NexusConsent 门禁 */
const LEGACY_WRITER_SRC = `
window.blockingAds = false;
function detWriterProbe(blocking = false) {
    var mins = 5;
    var days = mins / ( 24 * 60 );
    window.blockingAds = blocking;
    const isBlocked = blocking;
    var currentStoredStatus = Cookies.get('ab');
    var newStatus = null;
    var skipWrite = false;
    if (currentStoredStatus === undefined) { newStatus = isBlocked ? 1 : 0; }
    else {
        var arrStoredStatus = currentStoredStatus.split("|");
        if (arrStoredStatus.length !== 2) { newStatus = isBlocked ? 1 : 0; }
        else {
            var numericStoredStatus = parseInt(arrStoredStatus[0]);
            if (numericStoredStatus === 0 && isBlocked === true) { newStatus = 2; }
            else if (numericStoredStatus === 1 && isBlocked !== true) { newStatus = 0; }
            else { newStatus = currentStoredStatus; skipWrite = true; }
        }
    }
    if (skipWrite !== true) {
        var now = Math.round(Date.now() / 1000);
        var secs = mins * 60;
        var expiry = now + secs;
        if (NexusConsent.get().preferences) {
            Cookies.set('ab', newStatus + '|' + expiry, { expires: days });
        }
    }
}
function areAdsBlocked(){ return window.blockingAds; }
`;

/* 极简 Cookies / NexusConsent：只实现 writer 用到的接口 */
function installSiteGlobals(win, opts) {
    const jar = new Map();
    const writes = [];
    win.Cookies = {
        get(k) { return jar.has(k) ? jar.get(k) : undefined; },
        set(k, v, o) { jar.set(k, v); writes.push({ k, v, o }); },
        remove(k) { jar.delete(k); },
    };
    win.NexusConsent = { get: () => ({ preferences: !!(opts && opts.consent) }) };
    return { jar, writes };
}

async function bootNexusFiles(extraHead, opts) {
    const head = (opts && opts.head) || '';
    // 用占位注释标出页面 inline 脚本位置：jsdom 不执行 inline script，下面按同样顺序手动 eval
    const dom = boot(NEXUS_FILE_HTML.replace('</head>', '<!--SITE_INLINE-->' + head + '</head>'),
        'https://www.nexusmods.com/helldivers2/mods/18959?tab=files', { deferEval: true });
    const win = dom.window;
    const g = installSiteGlobals(win, opts);
    win.GM_getValue = (k, d) => d;
    win.GM_setValue = () => { };
    win.GM_registerMenuCommand = () => 1;
    win.GM_unregisterMenuCommand = () => { };
    win.eval(LEGACY_WRITER_SRC);   // 页面自己的 inline 脚本（document-start 之后）
    win.eval(CODE);                // 用户脚本（模拟 document-start 之后立即执行）
    await wait(60);
    return { dom, win, ...g };
}

await test('writer：不经兼容时 call(true) 写 ab=1|<exp>；开启后同样调用写 0|<exp>，blockingAds=false（失败→通过）', async () => {
    // 基线：不开兼容（默认在旧 Nexus 上是开，这里先显式关掉）
    const base = await bootNexusFiles('', { consent: true });
    await base.win.__MODS_ZH__.setDetectCompatEnabled(false);
    base.win.detWriterProbe(true);
    assert.strictEqual(base.win.blockingAds, true, '基线 call(true) 应置 blockingAds=true');
    assert.ok(/^1\|\d+$/.test(base.win.Cookies.get('ab')), '基线应写 ab=1|<exp>，实际 ' + base.win.Cookies.get('ab'));
    base.dom.window.close();

    // 开启兼容后
    const { dom, win, jar } = await bootNexusFiles('', { consent: true });
    await win.__MODS_ZH__.setDetectCompatEnabled(true);
    const st = win.__MODS_ZH__.detect();
    assert.strictEqual(st.detect, 'on', JSON.stringify(st));
    assert.strictEqual(st.writers, 1, '未识别 writer：' + JSON.stringify(st));
    assert.strictEqual(st.serverState, 'attempted', JSON.stringify(st));
    win.detWriterProbe(true);
    assert.strictEqual(win.blockingAds, false, 'wrapper 后 blockingAds 仍被写成 true');
    assert.ok(/^0\|\d+$/.test(jar.get('ab')), 'wrapper 后应写 ab=0|<exp>，实际 ' + jar.get('ab'));
    // 站点自己的 areAdsBlocked 也必须读到「未拦截」
    assert.strictEqual(win.areAdsBlocked(), false, 'areAdsBlocked 仍返回 true');
    dom.window.close();
});

await test('writer：关闭后函数恢复原实现，再 call(true) 回到 ab=1|<exp>', async () => {
    const { dom, win, jar } = await bootNexusFiles('', { consent: true });
    await win.__MODS_ZH__.setDetectCompatEnabled(false);
    const original = win.detWriterProbe;          // 关闭后拿到的是页面原函数
    await win.__MODS_ZH__.setDetectCompatEnabled(true);
    assert.notStrictEqual(win.detWriterProbe, original, '开启后应换成 wrapper');
    win.detWriterProbe(true);
    assert.ok(/^0\|/.test(jar.get('ab')));
    const off = await win.__MODS_ZH__.setDetectCompatEnabled(false);
    assert.strictEqual(off.detect, 'off', JSON.stringify(off));
    assert.strictEqual(off.needsReload, true, '关闭后应提示需要刷新');
    assert.strictEqual(win.detWriterProbe, original, '关闭后未还原原函数');
    win.detWriterProbe(true);
    assert.strictEqual(win.blockingAds, true);
    assert.ok(/^1\|\d+$/.test(jar.get('ab')), '还原后 call(true) 应写 1|<exp>，实际 ' + jar.get('ab'));
    dom.window.close();
});

await test('writer：晚定义（document-start 之后）也被有限时序捕获；关闭后晚回调不再被重挂', async () => {
    const dom = boot(NEXUS_FILE_HTML, 'https://www.nexusmods.com/helldivers2/mods/18959?tab=files', { deferEval: true });
    const win = dom.window;
    const g = installSiteGlobals(win, { consent: true });
    win.GM_getValue = (k, d) => d;
    win.GM_registerMenuCommand = () => 1;
    win.eval(CODE);
    await win.__MODS_ZH__.setDetectCompatEnabled(false);
    // 重新给一个干净页面状态：删掉 writer / areAdsBlocked，模拟「脚本尚未定义 writer」
    win.eval('delete window.detWriterProbe; delete window.areAdsBlocked; try { delete window.blockingAds; } catch (e) {}');
    await win.__MODS_ZH__.setDetectCompatEnabled(true);
    assert.strictEqual(win.__MODS_ZH__.detect().detect, 'pending', '未出现 writer 时应为 pending');
    // 页面稍后才定义 writer（模拟 inline 脚本晚到 / 动态插入）
    win.eval(LEGACY_WRITER_SRC);
    win.detWriterProbe(true);
    await wait(1200);
    const st = win.__MODS_ZH__.detect();
    assert.strictEqual(st.detect, 'on', '晚定义 writer 未被捕获：' + JSON.stringify(st));
    assert.ok(/^0\|/.test(g.jar.get('ab')), '晚定义 writer 调用后应写 0|<exp>');
    // 关闭后不再扫描
    await win.__MODS_ZH__.setDetectCompatEnabled(false);
    const countBefore = win.__MODS_ZH__.detect().writers;
    assert.strictEqual(countBefore, 0);
    await wait(700);   // 超过一个轮询间隔，确认没有残留计时器重挂
    assert.strictEqual(win.__MODS_ZH__.detect().writers, 0, '关闭后仍被重新包装');
    dom.window.close();
});

await test('writer：NexusConsent.preferences=false 时原 helper 不写 cookie，状态为 pending（不报已恢复）', async () => {
    const { dom, win, jar } = await bootNexusFiles('', { consent: false });
    await win.__MODS_ZH__.setDetectCompatEnabled(true);
    const st = win.__MODS_ZH__.detect();
    assert.strictEqual(st.detect, 'on', JSON.stringify(st));
    assert.strictEqual(st.serverState, 'pending', '无 cookie 偏好时应为 pending：' + JSON.stringify(st));
    win.detWriterProbe(true);
    assert.strictEqual(jar.has('ab'), false, '无 cookie 偏好时不应写入 ab');
    assert.strictEqual(win.blockingAds, false, 'blockingAds 仍应被固定为 false');
    dom.window.close();
});

await test('范围：非 Nexus 域不跑检测兼容、不创建任何 window 属性', async () => {
    const dom = boot(TS_HTML, 'https://thunderstore.io/c/gtfo/', { deferEval: true });
    const win = dom.window;
    win.GM_getValue = (k, d) => (k === 'modsZh.detectCompat' ? true : d);   // 偏好为 true 也不能越界
    win.GM_registerMenuCommand = () => 1;
    win.eval(CODE);
    await wait(200);
    const st = win.__MODS_ZH__.detect();
    assert.notStrictEqual(st.detect, 'on', 'Thunderstore 不应跑旧 Nexus writer：' + JSON.stringify(st));
    for (const k of ['blockingAds', 'areAdsBlocked', 'adsBlockedByUser', 'adShieldActive', 'detWriterProbe']) {
        assert.strictEqual(Object.prototype.hasOwnProperty.call(win, k), false, '越界创建了 window.' + k);
    }
    // 完全未匹配站点（不属于任何已注册站点）同样不扫
    const dom2 = boot('<html><body><p>x</p></body></html>', 'http://localhost:9/demo.html', { deferEval: true });
    const w2 = dom2.window;
    w2.GM_getValue = (k, d) => (k === 'modsZh.detectCompat' ? true : d);
    w2.GM_registerMenuCommand = () => 1;
    w2.eval(CODE);
    await wait(120);
    const api2 = w2.__MODS_ZH__;
    assert.ok(api2, 'API 出口应存在（用于查看状态）');
    assert.notStrictEqual(api2.detect().detect, 'on', '未匹配站点不应跑检测兼容');
    for (const k of ['blockingAds', 'areAdsBlocked', 'adsBlockedByUser', 'adShieldActive']) {
        assert.strictEqual(Object.prototype.hasOwnProperty.call(w2, k), false, '未匹配站点创建了 window.' + k);
    }
    dom.window.close(); dom2.window.close();
});

await test('随机 probe 保持原样：adsservice 的 true 在开关前后都不被改成 false/undefined', async () => {
    const dom = boot(NEXUS_FILE_HTML, 'https://www.nexusmods.com/helldivers2/mods/18959?tab=files', { deferEval: true });
    const win = dom.window;
    const g = installSiteGlobals(win, { consent: true });
    win.GM_getValue = (k, d) => d;
    win.GM_registerMenuCommand = () => 1;
    win.eval("window.eSTdHLCPsMFO = true;" +
        "const blockElement=document.createElement('div');blockElement.id='eSTdHLCPsMFO';" +
        "blockElement.style.display='none';document.body.appendChild(blockElement);");
    win.eval(LEGACY_WRITER_SRC);
    win.eval(CODE);
    await win.__MODS_ZH__.setDetectCompatEnabled(true);
    await wait(120);
    assert.strictEqual(win.eSTdHLCPsMFO, true, '探针被改写（true -> ' + win.eSTdHLCPsMFO + '）');
    assert.ok(win.document.getElementById('eSTdHLCPsMFO'), 'advert6 的 div 被删除');
    await win.__MODS_ZH__.setDetectCompatEnabled(false);
    assert.strictEqual(win.eSTdHLCPsMFO, true, '关闭后探针值被改动');
    assert.ok(win.document.getElementById('eSTdHLCPsMFO'), '关闭后 div 丢失');
    dom.window.close();
});

await test('失败/部分失败不报全成功；识别不到 writer 时报 pending 而非 on', async () => {
    const dom = boot(NEXUS_FILE_HTML, 'https://www.nexusmods.com/helldivers2/mods/18959?tab=files', { deferEval: true });
    const win = dom.window;
    win.GM_getValue = (k, d) => d;
    win.GM_registerMenuCommand = () => 1;
    win.eval(CODE);
    await win.__MODS_ZH__.setDetectCompatEnabled(false);
    await win.__MODS_ZH__.setDetectCompatEnabled(true);
    assert.strictEqual(win.__MODS_ZH__.detect().detect, 'pending', '无 writer 时不能报 on');
    assert.notStrictEqual(win.__MODS_ZH__.detect().applied, true);
    dom.window.close();

    // 部分失败：识别到 writer，但 areAdsBlocked 不可配置 → 不改写它，仍可用 writer 的包装
    const b = await bootNexusFiles('', { consent: true });
    await b.win.__MODS_ZH__.setDetectCompatEnabled(false);
    b.win.eval('delete window.areAdsBlocked; Object.defineProperty(window, "areAdsBlocked", ' +
        '{ configurable: false, value: function () { return false; } });');
    await b.win.__MODS_ZH__.setDetectCompatEnabled(true);
    const st = b.win.__MODS_ZH__.detect();
    assert.strictEqual(st.detect, 'on', JSON.stringify(st));
    assert.strictEqual(st.writers, 1, 'writer 应仍被包装：' + JSON.stringify(st));
    // 不可配置的 areAdsBlocked 不尝试改写，也不因此谎报全量成功
    if (st.partial) assert.ok(/non-configurable/.test(st.error), '部分失败的说明：' + st.error);
    else assert.ok(/non-configurable/.test(st.reason) || st.error === '', '部分失败要显式可见：' + JSON.stringify(st));
    b.dom.window.close();
});

await test('三个开关互不替代', async () => {
    const store = new Map();
    const dom = boot(NEXUS_FILE_HTML, 'https://www.nexusmods.com/helldivers2/mods/123?tab=files', { deferEval: true });
    const win = dom.window;
    win.GM_getValue = (k, d) => (store.has(k) ? store.get(k) : d);
    win.GM_setValue = (k, v) => { store.set(k, v); };
    win.GM_registerMenuCommand = () => 1;
    win.GM_unregisterMenuCommand = () => { };
    win.eval(CODE);
    await wait(120);
    const api = win.__MODS_ZH__;
    assert.ok(api, 'API 未导出');

    api.setEnabled(false);
    assert.strictEqual(api.ads().enabled, true, '汉化开关影响了广告净化');
    api.setCleanupEnabled(false);
    assert.strictEqual(api.enabled, false, '净化开关影响了汉化');
    api.setEnabled(true);
    assert.strictEqual(api.ads().enabled, false, '汉化开关重开时错误地打开了广告净化');
    await api.setDetectCompatEnabled(true);
    assert.strictEqual(api.ads().enabled, false, '检测开关影响了广告净化');
    assert.strictEqual(api.detect().enabled, true);
    dom.window.close();
});

await test('菜单：三个开关各只注册一次，反复切换不累积菜单项', async () => {
    const store = new Map();
    let registered = [];
    const dom = boot(NEXUS_FILE_HTML, 'https://www.nexusmods.com/helldivers2/mods/123?tab=files', { deferEval: true });
    const win = dom.window;
    win.GM_getValue = (k, d) => (store.has(k) ? store.get(k) : d);
    win.GM_setValue = (k, v) => { store.set(k, v); };
    win.GM_registerMenuCommand = (label) => { registered.push(label); return registered.length; };
    win.GM_unregisterMenuCommand = (h) => { if (typeof h === 'number') registered[h - 1] = '<<removed>>'; };
    win.alert = () => { };
    win.eval(CODE);
    await wait(120);
    const api = win.__MODS_ZH__;
    // 记录菜单回调：管理器按注册顺序持有标签，这里模拟「点击第一项」的效果由 refreshSlot 重挂
    const countLive = (prefix) => registered.filter(l => l.startsWith(prefix)).length;
    assert.strictEqual(countLive('广告净化'), 1);
    assert.strictEqual(countLive('检测兼容'), 1);
    assert.strictEqual(countLive('界面中文化'), 1);
    const total = registered.length;
    for (let i = 0; i < 3; i++) {
        api.setCleanupEnabled(!api.ads().enabled);
        api.setEnabled(!api.enabled);
        await api.setDetectCompatEnabled(!api.detect().enabled);
    }
    // 直接调用 API 不经过菜单回调：注册表长度与只读标签数都不变（没有累积）
    assert.strictEqual(registered.length, total, '菜单条目被反复注册：' + JSON.stringify(registered));
    assert.strictEqual(countLive('广告净化'), 1);
    dom.window.close();
});

await test('广告净化状态对外可见：unsupported / on / off 与实际行为一致', async () => {
    const dom = boot(NEXUS_FILE_HTML, 'https://www.nexusmods.com/helldivers2/mods/123?tab=files');
    const win = dom.window;
    await wait(80);
    const api = win.__MODS_ZH__;
    const sample = api.ads();
    for (const key of ['ads', 'enabled', 'applied', 'marked', 'reason', 'needsReload']) {
        assert.ok(key in sample, '状态缺少字段 ' + key);
    }
    assert.strictEqual(sample.ads, 'on');
    assert.ok(sample.marked > 0);
    const det = api.detect();
    for (const key of ['detect', 'enabled', 'applied', 'writers', 'serverState', 'failed', 'partial', 'error', 'needsReload']) {
        assert.ok(key in det, '检测状态缺少字段 ' + key);
    }
    // 检测从未开启且从未关闭过：状态是 idle（不是『已处理』，也不是假的 off/on）
    assert.ok(['idle', 'off', 'pending'].includes(det.detect), '检测状态异常：' + det.detect);
    dom.window.close();
});

/* 营销条（截图里的紫色 Try Premium free 促销条 + 反拦截替代升级横幅）必须覆盖，
 * 但账号菜单 / 下载选项 / 正文里的同款容器不能被误伤。 */
await test('Nexus：Premium 促销条与升级横幅被隐藏（可逆），账号菜单/下载选项/正文不受影响', async () => {
    const html = `<!DOCTYPE html><html><body>
      <div id="nonPremiumBanner"><span>Download speed: 3 MB/s</span><a href="/premium">Try Premium free</a></div>
      <div id="freeTrialBanner"><span>Start free trial</span><a href="/premium">Go Premium</a></div>
      <div id="adBlockingBanner">We notice you are using an ad blocker. Downloads are limited to 1.5MB/s.</div>
      <p class="text-body-md text-neutral-moderate min-w-0"><span>Try Premium free</span> - unlock faster downloads &amp; 1-click installs</p>
      <div id="nonPremiumBanner-account-menu"><p class="min-w-0 text-neutral-moderate">Your plan: Member</p></div>
      <div class="account-menu"><p>My profile</p></div>
      <select id="download-options"><option>Slow download</option></select>
      <article class="mod-description"><p class="min-w-0 text-neutral-moderate">Author text mentioning Premium free</p></article>
    </body></html>`;
    const dom = boot(html, 'https://www.nexusmods.com/helldivers2/mods/18959?tab=files');
    const d = dom.window.document;
    await wait(80);
    const css = d.querySelector('style#mods-zh-cleanup').textContent;
    for (const sel of ['#nonPremiumBanner', '#freeTrialBanner', '#adBlockingBanner',
        'p[class~="min-w-0"][class~="text-neutral-moderate"]']) {
        assert.ok(css.includes(sel), '缺少营销条规则：' + sel);
    }
    for (const id of ['nonPremiumBanner', 'freeTrialBanner', 'adBlockingBanner']) {
        assert.strictEqual(d.getElementById(id).getAttribute('data-modszh-cleanup'), 'ad', '未标识：' + id);
    }
    assert.strictEqual(d.querySelector('.account-menu p').hasAttribute('data-modszh-cleanup'), false, '账号菜单被误伤');
    assert.strictEqual(d.querySelector('#download-options').hasAttribute('data-modszh-cleanup'), false, '下载选项被误伤');
    assert.strictEqual(d.querySelector('select').hasAttribute('data-modszh-cleanup'), false);
    assert.strictEqual(d.querySelector('#nonPremiumBanner a').getAttribute('data-modszh-cleanup'), 'ad', '促销 CTA 未标识');
    // 关闭即全部还原
    dom.window.__MODS_ZH__.setCleanupEnabled(false);
    assert.strictEqual(d.querySelectorAll('[data-modszh-cleanup]').length, 0, '关闭后仍有标识属性');
    assert.strictEqual(d.querySelector('style#mods-zh-cleanup'), null);
    dom.window.close();
});

await test('Nexus：无来源的空槽位规则不再写入（#adBanner 已移除）', async () => {
    const dom = boot(NEXUS_FILE_HTML, 'https://www.nexusmods.com/helldivers2/mods/18959?tab=files');
    await wait(60);
    const css = dom.window.document.querySelector('style#mods-zh-cleanup').textContent;
    assert.ok(!/#adBanner\b/.test(css), '仍存在无来源的 #adBanner 规则');
    assert.ok(!/adShieldActive/.test(css));
    dom.window.close();
});

/* ---- v1.0.9 新增规则：Thunderstore 站方推广条 / Nexus 新前端会员促销外壳 ---- */

const TS_PROMO_HTML = `<!DOCTYPE html><html><head></head><body>
  <header aria-label="Header"><a href="/">Thunderstore</a><a id="account" href="/settings/">Account</a></header>
  <a href="https://dathost.com/r/thunderstore2026/valheim?c=21631a00" target="_blank" rel="noopener noreferrer sponsored"
     class="link community-promo community-promo--bar" id="promo-bar">
    <span class="community-promo__label">AD</span>
    <span class="community-promo__copy">DatHost | Best Valheim Server Host for Modding</span>
    <div class="tag tag--variant--green tag--size--xsmall community-promo__deal">30% off</div></a>
  <div class="layout__ads-stack"><div class="ad-container" data-cid="nimbus-v2-community-sidebar-300x250" id="rail-ad"></div></div>
  <main class="package-search">
    <a class="button" id="upload" href="/package/create/">Upload package</a>
    <a class="button" id="install" href="/c/gtfo/p/BepInEx/versions/">Install with Mod Manager</a>
    <div class="package-card"><a class="package-card__name" href="/c/gtfo/p/BepInEx/">BepInEx</a></div>
    <div class="readme">This package readme mentions ads and promo codes in plain text.</div>
  </main>
</body></html>`;

await test('Thunderstore：站方推广条 .community-promo 被隐藏，账号/上传/Mod Manager/正文/卡片不动', async () => {
    const dom = boot(TS_PROMO_HTML, 'https://thunderstore.io/c/valheim/');
    const d = dom.window.document;
    await wait(80);
    const css = d.querySelector('style#mods-zh-cleanup').textContent;
    assert.ok(css.includes('.community-promo'), '缺少站方推广条规则');
    const promo = d.getElementById('promo-bar');
    assert.ok(promo, '推广条节点被删除（React 会重建）');
    assert.strictEqual(promo.getAttribute('data-modszh-cleanup'), 'ad', '推广条应被标记');
    assert.ok(d.getElementById('rail-ad').hasAttribute('data-modszh-cleanup'), 'nitro 广告位仍应被覆盖');
    for (const id of ['account', 'upload', 'install']) {
        assert.strictEqual(d.getElementById(id).hasAttribute('data-modszh-cleanup'), false, id + ' 不应被标记');
    }
    assert.strictEqual(d.querySelector('.package-card__name').hasAttribute('data-modszh-cleanup'), false);
    assert.strictEqual(d.querySelector('.readme').hasAttribute('data-modszh-cleanup'), false);
    dom.window.close();
});

await test('Thunderstore：SPA 动态插入推广条后补标，关闭净化后标记与样式一起撤除', async () => {
    const dom = boot(TS_HTML, 'https://thunderstore.io/c/gtfo/');
    const d = dom.window.document;
    await wait(80);
    const late = d.createElement('a');
    late.className = 'link community-promo community-promo--pill';
    late.id = 'late-promo';
    late.setAttribute('href', 'https://dathost.com/r/thunderstore2026/valheim?c=8913193b');
    d.body.appendChild(late);
    await wait(150);
    assert.strictEqual(d.getElementById('late-promo').getAttribute('data-modszh-cleanup'), 'ad', '动态插入的推广条应被补标');
    dom.window.__MODS_ZH__.setCleanupEnabled(false);
    assert.strictEqual(d.getElementById('late-promo').hasAttribute('data-modszh-cleanup'), false, '关闭后标记必须还原');
    assert.strictEqual(d.querySelector('#late-promo').isConnected, true, '节点不得被删除');
    assert.strictEqual(d.querySelector('style#mods-zh-cleanup'), null);
    dom.window.close();
});

/* 新前端会员促销外壳：真实祖先链（脱敏，URL 用官方域示例）+ 三个判定不通过的负例 */
const NEXUS_BROWSE_PROMO_HTML = `<!DOCTYPE html><html><head></head><body>
  <header aria-label="Header"><nav><a id="account-menu" href="https://users.nexusmods.com/account">Account</a></nav></header>
  <main>
    <div class="relative flex justify-between gap-3 bg-premium-weak px-3 py-2.5" id="promo-shell">
      <div class="flex min-w-0 flex-1 gap-x-2">
        <div class="flex min-w-0 flex-wrap items-center gap-x-6 gap-y-2">
          <p class="min-w-0 text-neutral-moderate">Try Premium free - unlock faster downloads &amp; 1-click installs</p>
          <a class="nxm-button nxm-button-sm nxm-button-secondary-filled-strong mr-auto" id="promo-cta"
             href="https://users.nexusmods.com/register?client_id=nexus&amp;premium=free-trial">Start free trial</a>
        </div>
      </div>
    </div>
    <div class="relative flex justify-between gap-3 bg-premium-weak px-3 py-2.5" id="premium-shell-no-cta">
      <a class="nxm-button nxm-button-sm mr-auto" id="nav-cta"
         href="https://www.nexusmods.com/games/skyrimspecialedition/mods/123">Browse mods</a>
    </div>
    <div class="relative flex justify-between gap-3 bg-premium-weak px-3 py-2.5" id="premium-shell-plain-link">
      <a id="plain-premium-link" href="https://www.nexusmods.com/premium">Go premium</a>
    </div>
    <div class="flex gap-3" id="non-premium-shell">
      <a class="nxm-button nxm-button-sm mr-auto" id="cta-outside-shell"
         href="https://users.nexusmods.com/register?premium=1">Start free trial</a>
    </div>
    <h1 class="mod-title">Some Mod</h1>
    <a class="btn" id="manual-download" href="/Core/Libs/Common/Widgets/DownloadPopUp?id=1">Manual download</a>
    <button class="btn" id="vortex">Mod manager download</button>
  </main>
</body></html>`;

await test('Nexus：会员促销外壳（bg-premium-weak + 官方 CTA）被隐藏，判定不通过的同底色容器与账号/下载不动', async () => {
    const dom = boot(NEXUS_BROWSE_PROMO_HTML, 'https://www.nexusmods.com/games/skyrimspecialedition/mods/');
    const d = dom.window.document;
    await wait(80);
    const css = d.querySelector('style#mods-zh-cleanup').textContent;
    assert.ok(css.includes('[data-modszh-cleanup="ad"]'), '缺少「只隐藏判定通过节点」的属性规则');
    // 不能只按会员底色 class 隐藏：候选选择器只在 JS 里定位，CSS 不得直接写 div.bg-premium-weak{…}
    assert.ok(!css.includes('div.bg-premium-weak{'), 'CSS 不得只按 bg-premium-weak 隐藏');
    assert.strictEqual(d.getElementById('promo-shell').getAttribute('data-modszh-cleanup'), 'ad', '官方 CTA 的会员外壳应被隐藏');
    for (const id of ['premium-shell-no-cta', 'premium-shell-plain-link', 'non-premium-shell',
        'promo-cta', 'nav-cta', 'account-menu', 'manual-download', 'vortex']) {
        assert.strictEqual(d.getElementById(id).hasAttribute('data-modszh-cleanup'), false, id + ' 不应被标记');
    }
    dom.window.__MODS_ZH__.setCleanupEnabled(false);
    assert.strictEqual(d.getElementById('promo-shell').hasAttribute('data-modszh-cleanup'), false, '关闭后标记必须还原');
    assert.strictEqual(d.querySelector('style#mods-zh-cleanup'), null);
    dom.window.close();
});

/* 页脚「支持 NEXUS MODS」独立块的会员试用邀请（v1.0.14）：只隐藏「h3 + 会员 CTA」两子块的
 * div.text-left；祖父节点里的站点数据/服务器信息、账单控件、无文字图标按钮、
 * 以及同名路径但非 users.nexusmods.com 的伪落点全部不动。 */
const NEXUS_FOOTER_PREMIUM_HTML = `<!DOCTYPE html><html><head></head><body>
  <header aria-label="Header"><nav><a id="account-menu" href="https://users.nexusmods.com/account">Account</a></nav></header>
  <main>
    <div class="mod-description" id="ugc-premium">Support Nexus Mods with a free trial if you like.</div>
  </main>
  <footer aria-label="Desktop footer">
    <div class="col-span-2 mt-4 mb-10 w-full space-y-4 sm:mt-0 sm:ml-auto sm:max-w-xs" id="footer-col">
      <div class="text-left" id="footer-promo">
        <h3 class="text-title-sm text-neutral-strong mb-1">Support Nexus Mods</h3>
        <a class="nxm-button nxm-button-premium w-full" id="footer-promo-cta"
           href="https://users.nexusmods.com/account/billing/premium?ref=footer"><svg></svg><span>Try premium for free</span></a>
      </div>
      <dl class="space-y-4" id="footer-data"><dt>NETWORK STATS</dt><dd>Members 79,608,318</dd><dt>Server info</dt><dd>EU</dd></dl>
    </div>
    <div class="text-left" id="footer-billing">
      <h3 class="text-title-sm text-neutral-strong mb-1">Support Nexus Mods</h3>
      <a class="nxm-button nxm-button-premium w-full" id="billing-cta"
         href="https://users.nexusmods.com/account/billing/premium"><svg></svg><span>Try premium for free</span></a>
      <button class="btn" id="manage-billing">Manage billing</button>
    </div>
    <div class="text-left" id="footer-lookalike">
      <h3 class="text-title-sm text-neutral-strong mb-1">Support Nexus Mods</h3>
      <a class="nxm-button nxm-button-premium w-full" id="lookalike-cta"
         href="https://evil.nexusmods.com/account/billing/premium"><svg></svg><span>Try premium for free</span></a>
    </div>
    <div class="text-left" id="footer-icononly">
      <h3 class="text-title-sm text-neutral-strong mb-1">Support Nexus Mods</h3>
      <a class="nxm-button nxm-button-premium w-full" id="icononly-cta"
         href="https://users.nexusmods.com/account/billing/premium"><svg></svg></a>
    </div>
    <div class="text-left" id="footer-plain">
      <h3 class="text-title-sm text-neutral-strong mb-1">Community links</h3>
      <a class="nxm-button nxm-button-premium w-full" id="plain-cta"
         href="https://users.nexusmods.com/account/billing/premium"><svg></svg><span>Try premium for free</span></a>
    </div>
  </footer>
</body></html>`;

await test('Nexus：页脚试用邀请独立块被隐藏，祖父数据块/账单控件/伪落点/无文字图标都不动，关闭即还原', async () => {
    const dom = boot(NEXUS_FOOTER_PREMIUM_HTML, 'https://www.nexusmods.com/games/skyrimspecialedition/mods/');
    const d = dom.window.document;
    await wait(80);
    const css = d.querySelector('style#mods-zh-cleanup').textContent;
    assert.ok(!css.includes('footer div.text-left{'), 'CSS 不得只按 footer div.text-left 直接隐藏');
    assert.strictEqual(d.getElementById('footer-promo').getAttribute('data-modszh-cleanup'), 'ad',
        '页脚 h3 + 会员 CTA 的独立块应被隐藏');
    for (const id of ['footer-col', 'footer-data', 'footer-billing', 'manage-billing',
        'footer-lookalike', 'footer-icononly', 'footer-plain', 'account-menu', 'ugc-premium']) {
        assert.strictEqual(d.getElementById(id).hasAttribute('data-modszh-cleanup'), false, id + ' 不应被标记');
    }
    for (const id of ['footer-promo-cta', 'billing-cta', 'lookalike-cta', 'icononly-cta', 'plain-cta']) {
        assert.strictEqual(d.getElementById(id).hasAttribute('data-modszh-cleanup'), false, id + ' CTA 自身不应被标记');
    }
    assert.strictEqual(d.getElementById('footer-promo').isConnected, true, '节点不得被删除');
    dom.window.__MODS_ZH__.setCleanupEnabled(false);
    assert.strictEqual(d.getElementById('footer-promo').hasAttribute('data-modszh-cleanup'), false, '关闭后标记必须还原');
    assert.strictEqual(d.querySelector('style#mods-zh-cleanup'), null);
    dom.window.close();
});

/* 关闭还原 ab 的三种原始状态（有效原值 / 已过期原值 / 原本不存在）
 * 用完整 served writer 原文的等价体（含 Cookies.get/set、expiry、NexusConsent 门禁）重放。 */
await test('ab 还原：有效原值 1|<exp> 在关闭后逐字节写回；过期原值不续命；原本不存在则删除', async () => {
    const futureExp = Math.floor(Date.now() / 1000) + 3600;
    const pastExp = Math.floor(Date.now() / 1000) - 3600;

    // (1) 有效原值：关闭后回到 1|<futureExp>，expiry 原样（不延长）
    {
        const { dom, win, jar } = await bootNexusFiles('', { consent: true });
        win.Cookies.set('ab', '1|' + futureExp, { expires: new Date(futureExp * 1000) });
        // 重新走一次「识别 → 记录原值」：关闭后再开启前设置为该原始状态
        await win.__MODS_ZH__.setDetectCompatEnabled(false);
        jar.set('ab', '1|' + futureExp);
        await win.__MODS_ZH__.setDetectCompatEnabled(true);
        win.detWriterProbe(true);                 // 站点自己写 0|<new exp>
        assert.strictEqual(jar.get('ab').split('|')[0], '0', '开启期间应为 0');
        const st = await win.__MODS_ZH__.setDetectCompatEnabled(false);
        assert.strictEqual(jar.get('ab'), '1|' + futureExp, '关闭后必须逐字节写回原值');
        assert.ok(/^(restored|unchanged)$/.test(st.ab), '状态应报告已还原，实际 ' + st.ab);
        dom.window.close();
    }

    // (2) 已过期原值：写回原字符串，但 expiry 必须是原来的（过去）时间，不能续命成未来
    {
        const { dom, win, jar } = await bootNexusFiles('', { consent: true });
        await win.__MODS_ZH__.setDetectCompatEnabled(false);
        jar.clear();
        jar.set('ab', '1|' + pastExp);
        // 注意：cleanup 会把 win.Cookies 解构到局部变量，替换 win.Cookies.set 抓不到调用；
        // 这里改为在 set 内部记录，再用「开启前最后一条记录」判定还原动作
        const rec = [];
        win.Cookies.set = function (k, v, o) { jar.set(k, String(v)); rec.push({ v: String(v), o: o || {} }); };
        await win.__MODS_ZH__.setDetectCompatEnabled(true);
        win.detWriterProbe(true);
        await win.__MODS_ZH__.setDetectCompatEnabled(false);
        assert.strictEqual(jar.get('ab'), '1|' + pastExp, '过期原值也必须原样写回');
        const last = rec[rec.length - 1];
        assert.ok(last, '应有写回动作');
        // 跨 realm：脚本产物里的 Date 属于 window realm，不能用 node 侧的 instanceof Date 判
        assert.ok(last.o.expires && typeof last.o.expires.getTime === 'function', '写回必须带 expires（尊重原过期时间）');
        assert.ok(last.o.expires.getTime() <= Date.now(), '过期原值不得被续命：' + last.o.expires.toISOString());
        dom.window.close();
    }

    // (3) 原本不存在：关闭后删除该键，不留下 0/false
    {
        const { dom, win, jar } = await bootNexusFiles('', { consent: true });
        await win.__MODS_ZH__.setDetectCompatEnabled(false);
        jar.clear();
        await win.__MODS_ZH__.setDetectCompatEnabled(true);
        win.detWriterProbe(true);
        assert.ok(jar.has('ab'), '开启期间站点应写入 ab');
        await win.__MODS_ZH__.setDetectCompatEnabled(false);
        assert.strictEqual(jar.has('ab'), false, '原本不存在时关闭后必须删除 ab，实际 ' + jar.get('ab'));
        dom.window.close();
    }
});

/* ---- v1.0.15：Steam 联盟卡与 Premium 大图卡（真实 DOM 结构 + 判定不通过的负例） ---- */

const NEXUS_CARDS_HTML = `<!DOCTYPE html><html><head></head><body>
  <header aria-label="Header"><nav><a id="account-menu" href="https://users.nexusmods.com/account">Account</a></nav></header>
  <main>
    <section class="flex flex-col flex-wrap justify-between gap-3" id="buy-row">
      <div class="flex flex-col gap-2 rounded-sm bg-surface-translucent-low backdrop-blur-xs" id="steam-card">
        <div class="flex items-center gap-2">
          <a class="nxm-button nxm-button-secondary-filled-strong" id="steam-buy"
             href="https://www.instant-gaming.com/en/9575-buy-helldivers-2-pc-game-steam-europe-and-us-and-canada/"><span>Buy now</span></a>
        </div>
        <p class="text-body-sm" id="steam-affiliate">Affiliate link</p>
      </div>
      <div class="flex flex-col gap-2 rounded-sm bg-surface-translucent-low backdrop-blur-xs" id="vortex-card">
        <p class="text-body-sm">The powerful open-source mod manager from Nexus Mods.</p>
        <button class="nxm-button nxm-button-secondary">Learn more</button>
      </div>
      <div class="flex flex-col gap-2 rounded-sm bg-surface-translucent-low backdrop-blur-xs" id="steam-foreign-host">
        <a class="nxm-button nxm-button-secondary-filled-strong" id="steam-foreign-buy"
           href="https://www.instant-gaming.example/en/9575-buy-helldivers-2-pc-game/">Buy now</a>
        <p>Affiliate link</p>
      </div>
      <div class="flex flex-col gap-2 rounded-sm bg-surface-translucent-low backdrop-blur-xs" id="steam-plain-http">
        <a class="nxm-button nxm-button-secondary-filled-strong" id="steam-http-buy"
           href="http://www.instant-gaming.com/en/9575-buy-helldivers-2-pc-game/">Buy now</a>
        <p>Affiliate link</p>
      </div>
      <div class="flex flex-col gap-2 rounded-sm bg-surface-translucent-low backdrop-blur-xs" id="steam-prose-only">
        <a class="nxm-button nxm-button-secondary-filled-strong" id="steam-prose-buy"
           href="https://www.instant-gaming.com/en/9575-buy-helldivers-2-pc-game/">Buy now</a>
        <p>Affiliate links are used across this page.</p>
      </div>
      <div class="flex flex-col gap-2 rounded-sm bg-surface-translucent-low" id="steam-missing-class">
        <a class="nxm-button nxm-button-secondary-filled-strong" id="steam-missing-buy"
           href="https://www.instant-gaming.com/en/9575-buy-helldivers-2-pc-game/">Buy now</a>
        <p>Affiliate link</p>
      </div>
    </section>
    <section class="flex items-center justify-center">
      <div class="w-full space-y-8 rounded-lg border border-premium-moderate bg-center p-6" id="premium-hero">
        <div class="flex flex-col items-start gap-6">
          <div class="flex flex-col gap-y-3">
            <div class="flex flex-col gap-y-2">
              <p class="text-body-xl text-translucent-moderate">Try Premium free to auto-install collections, get uncapped download speeds and browse ad-free.</p>
            </div>
            <div><a class="nxm-button" id="hero-cta" href="https://users.nexusmods.com/account/billing/premium"><span>Start free trial</span></a></div>
          </div>
        </div>
      </div>
    </section>
    <section class="flex items-center justify-center">
      <div class="w-full space-y-8 rounded-lg border border-premium-moderate bg-center p-6" id="hero-lookalike-host">
        <p class="text-body-xl text-translucent-moderate">Try Premium free to auto-install collections</p>
        <a class="nxm-button" id="hero-lookalike-cta" href="https://www.nexusmods.com/account/billing/premium"><span>Start free trial</span></a>
      </div>
    </section>
    <section class="flex items-center justify-center">
      <div class="w-full space-y-8 rounded-lg border border-premium-moderate bg-center p-6" id="hero-other-label">
        <p class="text-body-xl text-translucent-moderate">Try Premium free to auto-install collections</p>
        <a class="nxm-button" id="hero-other-cta" href="https://users.nexusmods.com/account/billing/premium"><span>Go premium</span></a>
      </div>
    </section>
    <section class="flex items-center">
      <div class="w-full space-y-8 rounded-lg border border-premium-moderate bg-center p-6" id="hero-not-centered">
        <p class="text-body-xl text-translucent-moderate">Try Premium free to auto-install collections</p>
        <a class="nxm-button" id="hero-not-centered-cta" href="https://users.nexusmods.com/account/billing/premium"><span>Start free trial</span></a>
      </div>
    </section>
    <div class="mod-description" id="ugc-ads">Buy now and Affiliate link appear in the author description.</div>
  </main>
</body></html>`;

await test('Nexus Steam 联盟卡：真实落点 + 联盟标志 + 实测组件类才标记，Vortex 卡与近似/缺项候选不动', async () => {
    const dom = boot(NEXUS_CARDS_HTML, 'https://www.nexusmods.com/games/helldivers2/mods/10652');
    const d = dom.window.document;
    await wait(80);
    const css = d.querySelector('style#mods-zh-cleanup').textContent;
    assert.ok(!css.includes('bg-surface-translucent-low{'), 'CSS 不得只按卡片底色类隐藏');
    assert.strictEqual(d.getElementById('steam-card').getAttribute('data-modszh-cleanup'), 'ad',
        '真实 Steam 联盟卡应被标记');
    assert.strictEqual(d.getElementById('steam-card').isConnected, true, '节点不得被删除（React 会重建）');
    for (const id of ['vortex-card', 'steam-foreign-host', 'steam-plain-http', 'steam-prose-only',
        'steam-missing-class', 'account-menu', 'ugc-ads', 'steam-buy', 'steam-affiliate']) {
        assert.strictEqual(d.getElementById(id).hasAttribute('data-modszh-cleanup'), false, id + ' 不应被标记');
    }
    dom.window.__MODS_ZH__.setCleanupEnabled(false);
    assert.strictEqual(d.getElementById('steam-card').hasAttribute('data-modszh-cleanup'), false,
        '关闭净化后标记必须还原');
    assert.strictEqual(d.querySelector('style#mods-zh-cleanup'), null);
    const href = d.getElementById('steam-buy').getAttribute('href');
    assert.strictEqual(href,
        'https://www.instant-gaming.com/en/9575-buy-helldivers-2-pc-game-steam-europe-and-us-and-canada/',
        '还原后购买链接必须原样');
    dom.window.close();
});

await test('Nexus Premium 大图卡：官方账单落点 + 试用标签 + 营销句才标记，落点/标签/居中结构不符的候选不动', async () => {
    const dom = boot(NEXUS_CARDS_HTML, 'https://www.nexusmods.com/helldivers2/mods/10652');
    const d = dom.window.document;
    await wait(80);
    assert.strictEqual(d.getElementById('premium-hero').getAttribute('data-modszh-cleanup'), 'ad',
        'Premium 大图卡应被标记');
    for (const id of ['hero-lookalike-host', 'hero-other-label', 'hero-not-centered',
        'hero-cta', 'hero-lookalike-cta', 'hero-other-cta', 'hero-not-centered-cta', 'ugc-ads']) {
        assert.strictEqual(d.getElementById(id).hasAttribute('data-modszh-cleanup'), false, id + ' 不应被标记');
    }
    assert.strictEqual(d.getElementById('hero-cta').getAttribute('href'),
        'https://users.nexusmods.com/account/billing/premium', '官方账单落点不得被改动');
    dom.window.__MODS_ZH__.setCleanupEnabled(false);
    assert.strictEqual(d.getElementById('premium-hero').hasAttribute('data-modszh-cleanup'), false,
        '关闭净化后标记必须还原');
    assert.strictEqual(d.getElementById('premium-hero').isConnected, true, '节点不得被删除');
    assert.strictEqual(d.querySelector('style#mods-zh-cleanup'), null);
    dom.window.close();
});

await test('Nexus 两张营销卡：汉化开启后（CTA/联盟标志已是中文）判定仍然成立', async () => {
    const dom = boot(NEXUS_CARDS_HTML, 'https://www.nexusmods.com/games/helldivers2/mods/10652');
    const d = dom.window.document;
    await wait(120);
    /* 汉化开启时本站词库会把 Affiliate link / Buy now 等写成中文；判定必须按中英双态比对。 */
    assert.strictEqual(d.getElementById('steam-affiliate').textContent === 'Affiliate link' ||
        d.getElementById('steam-affiliate').textContent === '联盟链接', true,
        '联盟标志既非原文也非译文：' + d.getElementById('steam-affiliate').textContent);
    assert.strictEqual(d.getElementById('steam-card').getAttribute('data-modszh-cleanup'), 'ad',
        '汉化状态下 Steam 联盟卡仍应被标记');
    assert.strictEqual(d.getElementById('premium-hero').getAttribute('data-modszh-cleanup'), 'ad',
        '汉化状态下 Premium 大图卡仍应被标记');
    dom.window.__MODS_ZH__.setCleanupEnabled(false);
    dom.window.__MODS_ZH__.setCleanupEnabled(true);
    assert.strictEqual(d.getElementById('steam-card').getAttribute('data-modszh-cleanup'), 'ad',
        '关闭再开启后 Steam 联盟卡应重新标记');
    assert.strictEqual(d.getElementById('premium-hero').getAttribute('data-modszh-cleanup'), 'ad',
        '关闭再开启后 Premium 大图卡应重新标记');
    dom.window.close();
});

function bootLate(html, url) {
    const dom = boot(html, url, { deferEval: true });
    const win = dom.window;
    win.GM_getValue = (k, v) => v;
    win.GM_setValue = () => { };
    win.GM_registerMenuCommand = () => 1;
    win.GM_unregisterMenuCommand = () => { };
    return dom;
}

/* 站方弹窗夹具：modal 外壳（role=dialog + aria-modal + 类名）+ 遮罩 + body 滚动锁。
 * 关闭控件与「站方自己的关闭流程」由各用例自己接，用来证明**遮罩与锁是被站方流程解掉的**，
 * 而不是被本脚本全局改写 overflow。 */
function nxAdblockPage(opts) {
    const o = opts || {};
    const heading = o.heading || '<h2>Disable your Adblocker and double your download speed</h2>';
    const close = o.close === undefined
        ? '<button aria-label="Close" class="nx-modal__close" id="ab-x" type="button">x</button>'
        : o.close;
    const shell = o.noShell ? '' :
        '<div class="nx-modal adblock-modal" role="dialog" aria-modal="true" id="ab-shell">' +
        '<div class="nx-modal__body">' + heading +
        '<p>Ads let us keep the servers running.</p>' +
        '<a class="nxm-button" id="allow-ads" href="https://users.nexusmods.com/account/billing/premium">Allow ads</a>' +
        close + '</div></div>';
    return '<!DOCTYPE html><html><head></head><body style="overflow:hidden">' +
        '<header aria-label="Header"><a id="focus-target" href="/helldivers2/mods">Mods</a></header>' +
        '<div class="nx-modal-backdrop" id="ab-backdrop"></div>' +
        shell + (o.extra || '') +
        '<div class="normal-modal" role="dialog" id="normal-shell">' +
        '<h2>Confirm download</h2><button aria-label="Close" id="normal-x">x</button></div>' +
        '</body></html>';
}

/* 站方原生关闭：移除外壳与遮罩、解除它自己加的滚动锁 */
function wireNativeClose(d, counter) {
    const x = d.getElementById('ab-x');
    if (!x) return;
    x.addEventListener('click', () => {
        counter.n++;
        const shell = x.closest('.nx-modal');
        if (shell) shell.remove();
        const backdrop = d.getElementById('ab-backdrop');
        if (backdrop) backdrop.remove();
        d.body.style.overflow = '';
    });
}

await test('反拦截弹窗：原生关闭解掉站方遮罩与滚动锁；Allow ads 与并存的普通 modal 都不碰', async () => {
    const dom = bootLate(nxAdblockPage({}), 'https://www.nexusmods.com/helldivers2/mods/18959?tab=files');
    const win = dom.window;
    const d = win.document;
    const counter = { n: 0 };
    let allowClicks = 0;
    let normalClicks = 0;
    wireNativeClose(d, counter);
    d.getElementById('allow-ads').addEventListener('click', () => { allowClicks++; });
    d.getElementById('normal-x').addEventListener('click', () => { normalClicks++; });
    d.getElementById('focus-target').focus();
    win.eval(CODE);
    await wait(80);
    assert.strictEqual(counter.n, 1, '应点击弹窗自己的关闭控件，实际 ' + counter.n);
    assert.strictEqual(allowClicks, 0, '不得点击 Allow ads');
    assert.strictEqual(normalClicks, 0, '不得触碰并存的普通 modal');
    assert.ok(!d.getElementById('ab-backdrop'), '站方关闭流程应移除遮罩');
    assert.strictEqual(d.body.style.overflow, '', '站方关闭流程应解除滚动锁');
    assert.strictEqual(d.activeElement, d.getElementById('focus-target'), '焦点应还原到弹窗之外的元素');
    dom.window.close();
});

await test('反拦截弹窗：作者正文/描述里的同形标题与正文子串都不进候选（不点、不改锁、不标记）', async () => {
    const extra = '<div class="mod-description" id="ugc">' +
        '<div class="modal-ugc" role="dialog"><h2>Disable your Adblocker and double your download speed</h2>' +
        '<button aria-label="Close" id="ugc-x">x</button></div>' +
        '<p>Disable your Adblocker and double your download speed</p></div>';
    const dom = bootLate(nxAdblockPage({ noShell: true, extra }),
        'https://www.nexusmods.com/helldivers2/mods/18959?tab=files');
    const win = dom.window;
    const d = win.document;
    let ugcClicks = 0;
    d.getElementById('ugc-x').addEventListener('click', () => { ugcClicks++; });
    win.eval(CODE);
    await wait(80);
    assert.strictEqual(ugcClicks, 0, '作者正文里的同形弹窗不得被点');
    assert.strictEqual(d.body.style.overflow, 'hidden', '没有可证外壳时不得改动页面滚动锁');
    assert.ok(d.querySelector('#ugc .modal-ugc'), '描述里的同形结构不得被隐藏');
    assert.strictEqual(d.querySelector('#ugc .modal-ugc').getAttribute('data-modszh-cleanup'), null,
        '不得给正文结构打净化标记');
    dom.window.close();
});

await test('反拦截弹窗：标题只是正文子串（不完整）时不命中', async () => {
    const dom = bootLate(nxAdblockPage({ heading: '<h2>Disable your Adblocker</h2>' }),
        'https://www.nexusmods.com/helldivers2/mods/18959?tab=files');
    const win = dom.window;
    const d = win.document;
    const counter = { n: 0 };
    wireNativeClose(d, counter);
    win.eval(CODE);
    await wait(80);
    assert.strictEqual(counter.n, 0, '标题不完整时不得点击任何控件');
    assert.strictEqual(d.body.style.overflow, 'hidden', '标题不完整时不得改动滚动锁');
    assert.ok(d.getElementById('ab-shell'), '标题不完整时不得移除弹窗');
    dom.window.close();
});

await test('反拦截弹窗：找不到唯一关闭控件（只有一个 Allow ads）时整条路径放弃', async () => {
    const dom = bootLate(nxAdblockPage({ close: '' }),
        'https://www.nexusmods.com/helldivers2/mods/18959?tab=files');
    const win = dom.window;
    const d = win.document;
    let allowClicks = 0;
    d.getElementById('allow-ads').addEventListener('click', () => { allowClicks++; });
    win.eval(CODE);
    await wait(80);
    assert.strictEqual(allowClicks, 0, '没有关闭控件时不得退化成点 Allow ads');
    assert.strictEqual(d.body.style.overflow, 'hidden', '没有关闭控件时不得改动滚动锁');
    assert.ok(d.getElementById('ab-shell'), '没有关闭控件时不得移除或隐藏弹窗');
    assert.strictEqual(d.getElementById('ab-shell').getAttribute('data-modszh-cleanup'), null,
        '没有关闭控件时不得打净化标记（标记也挡不住遮罩）');
    dom.window.close();
});

await test('反拦截弹窗：两个同标题外壳（歧义）时不猜，一个都不点', async () => {
    const second = '<div class="modal adblock-copy" role="dialog" aria-modal="true" id="ab-shell2">' +
        '<h2>Disable your Adblocker and double your download speed</h2>' +
        '<button aria-label="Close" id="ab-x2">x</button></div>';
    const dom = bootLate(nxAdblockPage({ extra: second }),
        'https://www.nexusmods.com/helldivers2/mods/18959?tab=files');
    const win = dom.window;
    const d = win.document;
    let clicks = 0;
    d.getElementById('ab-x').addEventListener('click', () => { clicks++; });
    d.getElementById('ab-x2').addEventListener('click', () => { clicks++; });
    win.eval(CODE);
    await wait(80);
    assert.strictEqual(clicks, 0, '出现两个同标题外壳时不得猜一个去点');
    assert.strictEqual(d.body.style.overflow, 'hidden', '歧义时不得改动滚动锁');
    dom.window.close();
});

await test('反拦截弹窗：标题被拆成多行/多节点仍按全文相等命中；重新挂出的新弹窗会再关一次', async () => {
    const split = '<h2><span>Disable your Adblocker</span>\n<span>and double your download speed</span></h2>';
    const dom = bootLate(nxAdblockPage({ heading: split }),
        'https://www.nexusmods.com/helldivers2/mods/18959?tab=files');
    const win = dom.window;
    const d = win.document;
    const counter = { n: 0 };
    wireNativeClose(d, counter);
    win.eval(CODE);
    await wait(80);
    assert.strictEqual(counter.n, 1, '拆行标题应命中并关闭，实际 ' + counter.n);
    /* 站方再次挂出同一条弹窗：新节点，应再关一次 */
    const again = d.createElement('div');
    again.className = 'nx-modal adblock-modal';
    again.setAttribute('role', 'dialog');
    again.setAttribute('aria-modal', 'true');
    again.innerHTML = '<h2>Disable your Adblocker and double your download speed</h2>' +
        '<button aria-label="Close" id="ab-x-again">x</button>';
    d.body.appendChild(again);
    again.querySelector('#ab-x-again').addEventListener('click', () => { counter.n++; again.remove(); });
    await wait(120);
    assert.strictEqual(counter.n, 2, '重复挂出的新弹窗应再关一次，实际 ' + counter.n);
    dom.window.close();
});

await test('反拦截弹窗：同一外壳后长出关闭按钮时，下一批 DOM 变化仍会关掉它（缺按钮不记账）', async () => {
    const dom = bootLate(nxAdblockPage({ close: '' }),
        'https://www.nexusmods.com/helldivers2/mods/18959?tab=files');
    const win = dom.window;
    const d = win.document;
    win.eval(CODE);
    await wait(90);
    const shell = d.getElementById('ab-shell');
    assert.ok(shell, '没有关闭控件时不得移除弹窗');
    /* 站点随后把关闭按钮插进来（真实站点的常见顺序：先渲染标题，再挂控件） */
    let clicks = 0;
    const late = d.createElement('button');
    late.setAttribute('aria-label', 'Close');
    late.addEventListener('click', () => { clicks++; shell.remove(); });
    shell.appendChild(late);
    await wait(140);
    assert.strictEqual(clicks, 1, '后插入的关闭按钮应被下一批变化捕到并点击，实际 ' + clicks);
    assert.strictEqual(d.body.style.overflow, 'hidden',
        '本模块不得自行改滚动锁（夹具没有站方解锁流程）');
    dom.window.close();
});

await test('反拦截弹窗：关闭控件被 display:none 隐藏时不点，显示出来后下一批变化再关', async () => {
    const dom = bootLate(nxAdblockPage({ close: '' }),
        'https://www.nexusmods.com/helldivers2/mods/18959?tab=files');
    const win = dom.window;
    const d = win.document;
    const shell = d.getElementById('ab-shell');
    const wrap = d.createElement('div');
    wrap.style.display = 'none';
    let clicks = 0;
    const btn = d.createElement('button');
    btn.setAttribute('aria-label', 'Close');
    btn.addEventListener('click', () => { clicks++; shell.remove(); });
    wrap.appendChild(btn);
    shell.appendChild(wrap);
    win.eval(CODE);
    await wait(90);
    assert.strictEqual(clicks, 0, '被隐藏的关闭控件不得被点');
    wrap.style.display = '';
    d.body.appendChild(d.createElement('span'));          // 制造一批 DOM 变化
    await wait(140);
    assert.strictEqual(clicks, 1, '显示出来后应被关掉，实际 ' + clicks);
    dom.window.close();
});

await test('反拦截弹窗：关闭类名/名称的会员跳转链接不点；同外壳有真按钮时只点按钮', async () => {
    const premium = '<a class="nx-modal__close" id="ab-x-premium" aria-label="Close" ' +
        'href="https://users.nexusmods.com/account/billing/premium">×</a>';
    const url = 'https://www.nexusmods.com/helldivers2/mods/18959?tab=files';
    /* 只有会员跳转链接：一个候选都不该有 → 不点、外壳保留 */
    const only = bootLate(nxAdblockPage({ close: premium }), url);
    const d1 = only.window.document;
    let premiumClicks = 0;
    d1.getElementById('ab-x-premium').addEventListener('click', () => { premiumClicks++; });
    only.window.eval(CODE);
    await wait(90);
    assert.strictEqual(premiumClicks, 0, '会员跳转链接伪装成关闭按钮时不得点击');
    assert.ok(d1.getElementById('ab-shell'), '不应移除弹窗');
    assert.strictEqual(d1.body.style.overflow, 'hidden', '不得改动滚动锁');
    only.window.close();

    /* 会员链接 + 真按钮：唯一候选是真按钮 */
    const both = bootLate(nxAdblockPage({
        close: premium + '<button type="button" class="nx-modal__close" aria-label="Close" id="ab-x-real">x</button>',
    }), url);
    const d2 = both.window.document;
    let premium2 = 0;
    let real = 0;
    const shell2 = d2.getElementById('ab-shell');
    d2.getElementById('ab-x-premium').addEventListener('click', () => { premium2++; });
    d2.getElementById('ab-x-real').addEventListener('click', () => { real++; shell2.remove(); });
    both.window.eval(CODE);
    await wait(90);
    assert.strictEqual(premium2, 0, '会员跳转链接不得被点');
    assert.strictEqual(real, 1, '真按钮应被点一次，实际 ' + real);
    both.window.close();
});

await test('反拦截弹窗：关闭锚点只允许无 href / 纯 #；submit 与 disabled 一律不点', async () => {
    const url = 'https://www.nexusmods.com/helldivers2/mods/18959?tab=files';
    /* 纯 # 锚点：允许（站方常这么写关闭） */
    const hash = bootLate(nxAdblockPage({
        close: '<a class="nx-modal__close" href="#" aria-label="Close" id="ab-hash">×</a>',
    }), url);
    const d1 = hash.window.document;
    const shell1 = d1.getElementById('ab-shell');
    let hashClicks = 0;
    d1.getElementById('ab-hash').addEventListener('click', () => { hashClicks++; shell1.remove(); });
    hash.window.eval(CODE);
    await wait(90);
    assert.strictEqual(hashClicks, 1, '纯 # 关闭锚点应被点一次，实际 ' + hashClicks);
    hash.window.close();

    /* submit 按钮：排除（默认会提交表单）；同外壳再放一个 disabled 真按钮也排除 */
    const sub = bootLate(nxAdblockPage({
        close: '<form><button class="nx-modal__close" type="submit" aria-label="Close" id="ab-submit">x</button></form>' +
            '<button type="button" class="nx-modal__close" aria-label="Close" id="ab-disabled" disabled>x</button>',
    }), url);
    const d2 = sub.window.document;
    let subClicks = 0;
    let disClicks = 0;
    d2.getElementById('ab-submit').addEventListener('click', (ev) => { ev.preventDefault(); subClicks++; });
    d2.getElementById('ab-disabled').addEventListener('click', () => { disClicks++; });
    sub.window.eval(CODE);
    await wait(90);
    assert.strictEqual(subClicks, 0, 'submit 按钮不得被点（会提交表单）');
    assert.strictEqual(disClicks, 0, 'disabled 按钮不得被点');
    assert.ok(d2.getElementById('ab-shell'), '没有合格候选时不得移除弹窗');
    sub.window.close();
});

await test('反拦截弹窗：form 属性关联只放行 type=button；:disabled 继承 / href="" / 外链内控件都不点', async () => {
    const url = 'https://www.nexusmods.com/helldivers2/mods/18959?tab=files';

    /* 1) form 属性关联（form 在 shell 外，按钮用 form="id" 连过去）：
     *    无 type ⇒ DOM 归一为 submit → 不点；显式 type=button ⇒ 唯一候选，点一次 */
    const linked = bootLate(nxAdblockPage({
        extra: '<form id="ab-form" action="#"></form>',
        close: '<button form="ab-form" class="nx-modal__close" aria-label="Close" id="ab-formdefault">x</button>' +
            '<button form="ab-form" type="button" class="nx-modal__close" aria-label="Close" id="ab-formbutton">x</button>',
    }), url);
    const dl = linked.window.document;
    const shellL = dl.getElementById('ab-shell');
    let formDefault = 0;
    let formButton = 0;
    dl.getElementById('ab-formdefault').addEventListener('click', (ev) => { ev.preventDefault(); formDefault++; });
    dl.getElementById('ab-formbutton').addEventListener('click', () => { formButton++; shellL.remove(); });
    linked.window.eval(CODE);
    await wait(90);
    assert.strictEqual(formDefault, 0, 'form 关联且无 type 的按钮（默认 submit）不得被点');
    assert.strictEqual(formButton, 1, 'form 关联的 type=button 应被点一次，实际 ' + formButton);
    linked.window.close();

    /* 2) <fieldset disabled> 继承：type=button 也点不得 */
    const fieldset = bootLate(nxAdblockPage({
        close: '<fieldset disabled><button type="button" class="nx-modal__close" aria-label="Close" id="ab-fs">x</button></fieldset>',
    }), url);
    const df = fieldset.window.document;
    let fsClicks = 0;
    df.getElementById('ab-fs').addEventListener('click', () => { fsClicks++; });
    fieldset.window.eval(CODE);
    await wait(90);
    assert.strictEqual(fsClicks, 0, 'fieldset disabled 继承下的按钮不得被点');
    assert.ok(df.getElementById('ab-shell'), '不得移除弹窗');
    fieldset.window.close();

    /* 3) href=""（会重载页面）与 4) 真实外链内的 role=button：都不点 */
    const emptyHref = bootLate(nxAdblockPage({
        close: '<a href="" class="nx-modal__close" aria-label="Close" id="ab-empty">×</a>',
    }), url);
    const de = emptyHref.window.document;
    let emptyClicks = 0;
    de.getElementById('ab-empty').addEventListener('click', (ev) => { ev.preventDefault(); emptyClicks++; });
    emptyHref.window.eval(CODE);
    await wait(90);
    assert.strictEqual(emptyClicks, 0, 'href="" 的关闭锚点不得被点（会重载页面）');
    emptyHref.window.close();

    const inner = bootLate(nxAdblockPage({
        close: '<a href="https://www.nexusmods.com/users/someone"><span role="button" class="nx-modal__close" aria-label="Close" id="ab-inner">×</span></a>',
    }), url);
    const di = inner.window.document;
    let innerClicks = 0;
    di.getElementById('ab-inner').addEventListener('click', (ev) => { ev.preventDefault(); innerClicks++; });
    inner.window.eval(CODE);
    await wait(90);
    assert.strictEqual(innerClicks, 0, '位于真实跳转锚点内的 role=button 不得被点');
    assert.ok(di.getElementById('ab-shell'), '不得移除弹窗');
    inner.window.close();
});

const NL = String.fromCharCode(10);
console.log(NL + passed + ' passed, ' + failures.length + ' failed');
if (failures.length) {
    for (const f of failures) console.error(NL + '--- ' + f.name + NL + ((f.error && f.error.stack) || f.error));
    process.exit(1);
}
