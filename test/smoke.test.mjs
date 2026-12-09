/* smoke.test.mjs —— 构建产物冒烟测试
 *
 * 断言四类东西：
 *   1. 词条库完整性：键数达标、跨页型同键不同译视为冲突
 *   2. 引擎行为：命中字典 / 命中正则 / UGC 区域不动 / 属性翻译
 *   3. 开关：关闭后原文逐字还原
 *   4. 产物：dist 文件存在且能通过语法解析（由 vm 加载本身证明）
 *
 * 运行：npm test（需先 npm run build）
 */

import { readFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import assert from 'node:assert';
import { createDocument, mount, Element, MutationObserverStub } from './fake-dom.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist', 'mods-zh.user.js');

let passed = 0;
const failures = [];

function test(name, fn) {
    try {
        fn();
        passed++;
        console.log('  ok   ' + name);
    } catch (e) {
        failures.push({ name, error: e });
        console.log('  FAIL ' + name + ' -> ' + e.message);
    }
}

/* ---------------------------------------------------------------- 1. 词条库审计 */

function auditLocals() {
    const ctx = vm.createContext({ console });
    for (const rel of ['src/locals/_registry.js', 'src/locals/thunderstore.js', 'src/locals/nexus.js', 'src/locals/modio.js']) {
        vm.runInContext(readFileSync(join(ROOT, rel), 'utf8'), ctx, { filename: rel });
    }
    return vm.runInContext('SITES.map(s => ({ id: s.id, dict: s.dict, patterns: s.patterns || [], ignore: s.ignore || "", scoped: s.scoped || [], hosts: s.hosts || [], skipPages: s.skipPages || [], alias: s.alias || {} }))', ctx);
}

const sites = auditLocals();

/* ---------------------------------------------------------------- 2. 运行时夹具 */

function loadBundle(hostname, pathname) {
    const doc = createDocument();
    const sandbox = {
        console,
        document: doc,
        location: { hostname, pathname, href: 'https://' + hostname + pathname },
        history: { pushState() { }, replaceState() { } },
        MutationObserver: MutationObserverStub,
        addEventListener() { }, removeEventListener() { },
        setTimeout, clearTimeout,
        setInterval: () => 0, clearInterval: () => { },
        alert: () => { },
    };
    sandbox.window = sandbox;
    sandbox.globalThis = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(readFileSync(DIST, 'utf8'), sandbox, { filename: 'mods-zh.user.js' });
    return { sandbox, doc, api: sandbox.__MODS_ZH__ };
}

function buildTree(doc, spec) {
    const root = new Element('div');
    for (const item of spec) {
        if (typeof item === 'string') { root.addText(item); continue; }
        const el = new Element(item.tag, item.attrs);
        if (item.text) el.addText(item.text);
        root.appendChild(el);
    }
    return mount(doc.body, root, doc);
}

/* ---------------------------------------------------------------- 3. 测试 */

console.log('\n[词条库]');
test('三站点均已注册且带正则组', () => {
    const ids = sites.map(s => s.id);
    assert.strictEqual(sites.map(s => s.id).join(','), 'thunderstore,nexus,modio');
    assert.ok(sites.every(s => s.patterns.length > 0));
});
test('Thunderstore 动态长文本正则均完整锚定', () => {
    const ts = sites.find(s => s.id === 'thunderstore');
    assert.ok(ts);
    const unanchored = ts.patterns.filter(([re]) => !re.source.startsWith('^') || !re.source.endsWith('$'));
    assert.strictEqual(unanchored.length, 0, '长正则必须完整锚定，避免改写正文片段');
});
test('Nexus 动态界面规则均完整锚定', () => {
    const nx = sites.find(s => s.id === 'nexus');
    assert.ok(nx);
    const unanchored = nx.patterns.filter(([re]) => !re.source.startsWith('^') || !re.source.endsWith('$'));
    assert.strictEqual(unanchored.length, 0, 'Nexus 动态规则必须完整锚定');
});
test('词条总数 >= 200（去重后）', () => {
    let total = 0;
    for (const s of sites) {
        const keys = new Set();
        for (const group of Object.values(s.dict)) for (const k of Object.keys(group)) keys.add(k);
        total += keys.size;
    }
    assert.ok(total >= 200, '实际 ' + total);
});
test('Nexus audited route dictionaries and forum UGC guards are registered', () => {
    const nx = sites.find(s => s.id === 'nexus');
    assert.ok(nx, 'Nexus site registration');
    for (const page of ['home', 'games', 'game', 'browse', 'mod', 'collection', 'media', 'news', 'forums', 'support', 'account']) {
        assert.ok(nx.dict[page], `missing Nexus dictionary group: ${page}`);
    }
    assert.strictEqual(nx.dict.collection.Miscellaneous, '杂项');
    assert.strictEqual(nx.dict.media.Funny, '搞笑');
    assert.strictEqual(nx.dict.mod['File information'], '文件信息');
    assert.strictEqual(nx.dict.account['Email or Username'], '邮箱或用户名');
    for (const selector of ['.ipsType_richText', '.ipsDataItem_lastPoster', '.ipsDataItem_lastPoster__title', 'a.ipsDataItem_title[href*="/topic/"]']) {
        assert.ok(nx.ignore.includes(selector), `missing forum UGC guard: ${selector}`);
    }
});
test('Nexus 上下文规则（scoped）：页型受限、选择器非空、正则完整锚定、译文不等于原文', () => {
    const nx = sites.find(s => s.id === 'nexus');
    assert.ok(Array.isArray(nx.scoped) && nx.scoped.length > 0, '缺少 scoped 上下文规则');
    const pages = new Set(['global', 'home', 'games', 'game', 'browse', 'mod', 'collection', 'media', 'news', 'forums', 'support', 'account']);
    for (const rule of nx.scoped) {
        assert.ok(rule.selector && rule.selector.trim(), '上下文规则缺 selector');
        assert.ok(rule.pages === 'all' || (Array.isArray(rule.pages) && rule.pages.length > 0),
            "上下文规则必须声明 pages（页型数组或显式 'all'），避免溢出到别的页型");
        if (Array.isArray(rule.pages)) for (const p of rule.pages) assert.ok(pages.has(p), '未知页型：' + p);
        for (const [k, v] of Object.entries(rule.dict || {})) {
            assert.notStrictEqual(k, v, '上下文词条译文等于原文：' + k);
        }
        const unanchored = (rule.patterns || []).filter(([re]) => !re.source.startsWith('^') || !re.source.endsWith('$'));
        assert.strictEqual(unanchored.length, 0,
            '上下文正则必须完整锚定：' + unanchored.map(x => x[0].source).join(', '));
        const rawUnanchored = (rule.rawPatterns || []).filter(([re]) => !re.source.startsWith('^') || !re.source.endsWith('$'));
        assert.strictEqual(rawUnanchored.length, 0,
            '上下文 raw 正则必须完整锚定：' + rawUnanchored.map(x => x[0].source).join(', '));
    }

    // 与 mod 标题/作者/描述可能同形的分类与时间枚举，只允许待在上下文规则里
    const globalKeys = new Set();
    for (const group of Object.values(nx.dict)) for (const k of Object.keys(group)) globalKeys.add(k);
    for (const key of ['Avatars', 'Cheats', 'Creatures', 'Environment', 'Items - Food', 'Items and Loot',
        'Maps', 'Prefabs', 'Quests', 'Vehicles', 'XML Edits', 'Zombies', '24 Hours', '28 Days', '1 Year', 'Clear all']) {
        assert.ok(!globalKeys.has(key), key + ' 不得进全局词库（会与 mod 标题/作者/描述同形）');
    }
});

test('同站跨页型同键不得给出不同译法', () => {
    for (const s of sites) {
        const seen = new Map();
        for (const [page, group] of Object.entries(s.dict)) {
            for (const [k, v] of Object.entries(group)) {
                if (seen.has(k)) {
                    assert.strictEqual(seen.get(k), v,
                        s.id + ' 的 "' + k + '" 在 ' + page + ' 与其它页型译法不一致');
                } else {
                    seen.set(k, v);
                }
            }
        }
    }
});
test('词条值不含英文 UI 原文（未翻译残留的显式占位除外）', () => {
    const allowSame = new Set(['API', 'WIKI', 'VORTEX', 'DMCA', 'Discord', 'Wiki', 'GitHub', 'NPC', 'VR',
        'BepInEx', 'MelonLoader', 'NEXUS MODS', 'Vortex']);
    for (const s of sites) {
        for (const group of Object.values(s.dict)) {
            for (const [k, v] of Object.entries(group)) {
                if (allowSame.has(k)) continue;
                assert.notStrictEqual(k, v, s.id + ' 词条 "' + k + '" 译文等于原文');
            }
        }
    }
});

console.log('\n[Thunderstore 引擎]');
test('社区页导航与分类命中', () => {
    const { doc, api } = loadBundle('thunderstore.io', '/c/lethal-company/');
    const root = buildTree(doc, [
        { tag: 'a', text: 'Communities' },
        { tag: 'button', text: 'Upload package' },
        { tag: 'div', text: 'Sections' },
        { tag: 'div', text: 'All' },
        { tag: 'div', text: 'Asset Replacements' },
        { tag: 'div', text: 'Modpacks' },
        { tag: 'div', text: 'Tweaks & Quality Of Life' },
        { tag: 'div', text: 'Filters' },
    ]);
    api.rescan();
    const t = root.textContent;
    assert.ok(t.includes('社区'), 'Communities');
    assert.ok(t.includes('上传包'), 'Upload package');
    assert.ok(t.includes('分区'), 'Sections');
    assert.ok(t.includes('资源替换'), 'Asset Replacements');
    assert.ok(t.includes('整合包'), 'Modpacks');
    assert.ok(t.includes('调整与体验优化'), 'Tweaks & Quality Of Life');
});
test('作者列表页复用社区列表词条并命中页头前缀', () => {
    const { doc, api } = loadBundle('thunderstore.io', '/c/gtfo/p/Kaldea/');
    assert.strictEqual(api.page, 'author');
    const root = buildTree(doc, [
        { tag: 'div', text: 'Sections' },
        { tag: 'div', text: 'All' },
        { tag: 'div', text: 'Mods uploaded by' },
        { tag: 'div', text: 'Cards' },
        { tag: 'div', text: 'View' },
    ]);
    api.rescan();
    const t = root.textContent;
    assert.ok(t.includes('分区'), t);
    assert.ok(t.includes('全部'), t);
    assert.ok(t.includes('上传者'), t);
    assert.ok(t.includes('卡片'), t);
    assert.ok(t.includes('视图'), t);
});
test('结果计数与相对时间走正则', () => {
    const { doc, api } = loadBundle('thunderstore.io', '/c/lethal-company/');
    const root = buildTree(doc, [
        { tag: 'div', text: '1-20 of 19588 results' },
        { tag: 'div', text: '4 weeks ago' },
        { tag: 'div', text: '2 hours ago' },
        { tag: 'div', text: '30 days ago' },
        { tag: 'div', text: '1 of 1 result' },
        { tag: 'div', text: '21 of 21 results' },
    ]);
    api.rescan();
    const t = root.textContent;
    assert.ok(t.includes('1-20，共 19588 条结果'), t);
    assert.ok(t.includes('1，共 1 条结果'), '单结果计数（无区间）未翻译：' + t);
    assert.ok(t.includes('21，共 21 条结果'), '末页单结果计数未翻译：' + t);
    assert.ok(t.includes('4 周前'), t);
    assert.ok(t.includes('2 小时前'), t);
    assert.ok(t.includes('30 天前'), t);
});
test('UGC 区域（描述）保持原文', () => {
    const { doc, api } = loadBundle('thunderstore.io', '/c/lethal-company/');
    buildTree(doc, [{
        tag: 'div', attrs: { class: 'package-description' },
        text: 'A simple and easy to use mod manager for many games using Thunderstore',
    }]);
    api.rescan();
    const desc = doc.body.querySelectorAll('[class*="description"]')[0];
    assert.ok(desc.textContent.startsWith('A simple'), desc.textContent);
});
test('placeholder 属性被翻译', () => {
    const { doc, api } = loadBundle('thunderstore.io', '/c/lethal-company/');
    buildTree(doc, [{ tag: 'input', attrs: { placeholder: 'Search' } }]);
    api.rescan();
    const input = doc.body.querySelectorAll('[placeholder]')[0];
    assert.strictEqual(input.getAttribute('placeholder'), '搜索');
});
test('包详情页专有词条生效', () => {
    const { doc, api } = loadBundle('thunderstore.io', '/c/lethal-company/p/BepInEx/BepInExPack/');
    const root = buildTree(doc, [
        { tag: 'button', text: 'Install with App' },
        { tag: 'div', text: 'Latest version' },
        { tag: 'div', text: 'Dependants' },
        { tag: 'div', text: 'Required (0)' },
        { tag: 'a', text: 'Changelog' },
    ]);
    api.rescan();
    const t = root.textContent;
    assert.ok(t.includes('使用 App 安装'), t);
    assert.ok(t.includes('最新版本'), t);
    assert.ok(t.includes('被依赖'), t);
    assert.ok(t.includes('必需依赖（0）'), t);
    assert.ok(t.includes('更新日志'), t);
});

console.log('\n[Nexus Mods 引擎]');
test('全站导航与详情页标签命中', () => {
    const { doc, api } = loadBundle('www.nexusmods.com', '/skyrimspecialedition/mods/266');
    const root = buildTree(doc, [
        { tag: 'a', text: 'MODS' },
        { tag: 'div', text: 'Endorsements' },
        { tag: 'div', text: 'Unique DLs' },
        { tag: 'div', text: 'Virus scan' },
        { tag: 'div', text: 'Safe to use' },
        { tag: 'a', text: 'Requirements' },
        { tag: 'a', text: 'Permissions and credits' },
    ]);
    api.rescan();
    const t = root.textContent;
    assert.ok(t.includes('模组'), 'MODS');
    assert.ok(t.includes('认可数'), 'Endorsements');
    assert.ok(t.includes('独立下载'), 'Unique DLs');
    assert.ok(t.includes('病毒扫描'), 'Virus scan');
    assert.ok(t.includes('可安全使用'), 'Safe to use');
    assert.ok(t.includes('前置要求'), 'Requirements');
    assert.ok(t.includes('权限与致谢'), 'Permissions and credits');
});
test('浏览页筛选器与分类命中', () => {
    const { doc, api } = loadBundle('www.nexusmods.com', '/games/skyrimspecialedition/mods');
    const root = buildTree(doc, [
        { tag: 'div', text: 'Hide filters' },
        { tag: 'div', text: 'CATEGORY' },
        { tag: 'div', text: 'Armour' },
        { tag: 'div', text: 'Body, Face, and Hair' },
        { tag: 'div', text: 'LANGUAGE SUPPORT' },
        { tag: 'div', text: 'Simplified Chinese' },
        { tag: 'div', text: 'Show only adult content' },
        { tag: 'div', text: 'No min' },
        { tag: 'div', text: '122,730 results' },
    ]);
    api.rescan();
    const t = root.textContent;
    assert.ok(t.includes('收起筛选'), 'Hide filters');
    assert.ok(t.includes('分类'), 'CATEGORY');
    assert.ok(t.includes('护甲'), 'Armour');
    assert.ok(t.includes('身体、面部与头发'), 'Body, Face, and Hair');
    assert.ok(t.includes('语言支持'), 'LANGUAGE SUPPORT');
    assert.ok(t.includes('简体中文'), 'Simplified Chinese');
    assert.ok(t.includes('仅显示成人内容'), 'Show only adult content');
    assert.ok(t.includes('无下限'), 'No min');
    assert.ok(t.includes('共 122,730 条结果'), t);
});
test('两种日期格式转换', () => {
    const { doc, api } = loadBundle('www.nexusmods.com', '/skyrimspecialedition/mods/266');
    const root = buildTree(doc, [
        { tag: 'div', text: '20 Oct 2026' },
        { tag: 'div', text: '06 September 2026, 6:22AM' },
        { tag: 'div', text: '36 minutes ago' },
    ]);
    api.rescan();
    const t = root.textContent;
    assert.ok(t.includes('2026年10月20日'), t);
    assert.ok(t.includes('2026年9月6日 06:22'), t);
    assert.ok(t.includes('36 分钟前'), t);
});
test('aria-label 属性被翻译', () => {
    const { doc, api } = loadBundle('www.nexusmods.com', '/games/skyrimspecialedition/mods');
    buildTree(doc, [{ tag: 'button', attrs: { 'aria-label': 'Show search' } }]);
    api.rescan();
    const btn = doc.body.querySelectorAll('[aria-label]')[0];
    assert.strictEqual(btn.getAttribute('aria-label'), '显示搜索');
});
test('Cookiebot 弹窗整棵子树跳过', () => {
    const { doc, api } = loadBundle('www.nexusmods.com', '/skyrimspecialedition/mods/266');
    const wrap = new Element('div', { id: 'CybotCookiebotDialog' });
    wrap.addText('Accept all');
    mount(doc.body, wrap, doc);
    api.rescan();
    assert.strictEqual(wrap.textContent, 'Accept all');
});

console.log('\n[元数据与作用域]');
test('@match 清单是显式维护的完整集合（不随站点新增自动放宽）', () => {
    const header = readFileSync(DIST, 'utf8').split('// ==/UserScript==')[0];
    const matches = (header.match(/^\/\/ @match\s+(\S+)$/gm) || []).map(l => l.replace(/^\/\/ @match\s+/, ''));
    assert.deepStrictEqual(matches, [
        'https://thunderstore.io/*',
        'https://www.nexusmods.com/*',
        'https://nexusmods.com/*',
        'https://users.nexusmods.com/*',
        'https://forums.nexusmods.com/*',
        'https://help.nexusmods.com/*',
        'https://wiki.nexusmods.com/*',
        'https://api-docs.nexusmods.com/*',
        'https://next.nexusmods.com/*',
        'https://mod.io/*',
        'https://docs.mod.io/*',
    ], '不在白名单里的 @match 会让一方域名外的页面也被注入');
});
test('元数据 reachability：每个站点声明的 hosts 与 @match 双向一致', () => {
    const header = readFileSync(DIST, 'utf8').split('// ==/UserScript==')[0];
    const matched = new Set((header.match(/^\/\/ @match\s+https:\/\/([^/]+)\/\*$/gm) || [])
        .map(l => l.replace(/^\/\/ @match\s+https:\/\//, '').replace(/\/\*$/, '')));
    const declared = new Set();
    for (const site of sites) {
        assert.ok(site.hosts.length > 0, site.id + ' 未声明 hosts，元数据可达性无法核对');
        for (const host of site.hosts) {
            assert.ok(matched.has(host), site.id + ' 声明的 ' + host + ' 没有对应 @match');
            declared.add(host);
        }
    }
    for (const host of matched) {
        assert.ok(declared.has(host), '@match 主机 ' + host + ' 不属于任何站点的 hosts 声明');
    }
});
test('mod.io 页型判定：主站/docs/非 HTML 各自归类，skipPages 覆盖 asset', () => {
    const modio = sites.find(s => s.id === 'modio');
    assert.ok(modio, 'mod.io 未注册');
    assert.strictEqual(modio.skipPages.join(','), 'asset');
    const ctx = vm.createContext({ console });
    for (const rel of ['src/locals/_registry.js', 'src/locals/thunderstore.js', 'src/locals/nexus.js', 'src/locals/modio.js']) {
        vm.runInContext(readFileSync(join(ROOT, rel), 'utf8'), ctx, { filename: rel });
    }
    const detect = vm.runInContext('SITES.find(s => s.id === "modio").detect', ctx);
    const cases = [
        ['/', 'mod.io', 'home'],
        ['/g', 'mod.io', 'games'],
        ['/g/drg', 'mod.io', 'game'],
        ['/g/drg/m/cosmetic-restriction-remover', 'mod.io', 'mod'],
        ['/g/drg/collections', 'mod.io', 'collection'],
        ['/api/games/drg/mods', 'mod.io', 'asset'],
        ['/static/js/index.8b182f6d01.js', 'mod.io', 'asset'],
        ['/download/12345.zip', 'mod.io', 'asset'],
        ['/', 'docs.mod.io', 'docs'],
        ['/api/rest-api/overview', 'docs.mod.io', 'docs'],
        ['/assets/js/main.js', 'docs.mod.io', 'asset'],
        ['/search-index/docusaurus.json', 'docs.mod.io', 'asset'],
        ['/', 'www.nexusmods.com', 'home'],
        ['/api/files/1/download', 'next.nexusmods.com', 'asset'],
        ['/upload', 'next.nexusmods.com', 'global'],
    ];
    for (const [path, host, expected] of cases) {
        assert.strictEqual(detect(path, host), expected, host + path + ' 页型判定错误');
    }
});
test('广告净化：mod.io 只加一条 guarded 的站方 CTA 规则；检测兼容仍不扩到 mod.io', () => {
    const cleanup = readFileSync(join(ROOT, 'src', 'cleanup.js'), 'utf8');
    /* 检测兼容沿的是站点自己的检测 writer，mod.io 没有已取证 writer：作用域必须保持两站 */
    assert.ok(cleanup.includes("return id === 'nexus' || id === 'thunderstore';"),
        'cleanupSiteAllowed 白名单被改动，检测兼容的作用域必须保持两站');
    /* mod.io 的规则只能是 guarded：选择器锁定实机结构，ads 列表必须为空（禁用宽泛全站选择器） */
    assert.ok(cleanup.includes("const MODIO_HOME_CTA_SELECTOR = 'div.mod-homepage-width.tw-text-center';"),
        'mod.io CTA 规则的选择器必须锁定实机结构');
    assert.ok(/modio:\s*\{[\s\S]{0,500}?ads:\s*\[\]/.test(cleanup),
        'mod.io 规则不能有宽泛广告选择器（ads 必须为空数组）');
    assert.ok(/function modioHomeCtaBlock\s*\(/.test(cleanup), '缺少 mod.io CTA 的逐条判定函数');
    assert.ok(/guarded:\s*\[\{[^}]*require:\s*modioHomeCtaBlock[^}]*\}\]/.test(cleanup),
        'mod.io 规则必须走 guarded（结构 + 文案 + 落点逐条判定）');
    assert.ok(cleanup.includes("const MODIO_HOME_CTA_LABELS = ['chat to our team', '联系我们团队'];"),
        'CTA 标签必须中英双态，否则汉化开启后判定会失效');
});

console.log('\n[开关]');
test('关闭后逐字还原原文', () => {
    const { doc, api } = loadBundle('thunderstore.io', '/communities/');
    const root = buildTree(doc, [
        { tag: 'a', text: 'Communities' },
        { tag: 'div', text: 'See all' },
        { tag: 'input', attrs: { placeholder: 'Search' } },
    ]);
    api.rescan();
    assert.ok(root.textContent.includes('社区'));
    api.setEnabled(false);
    assert.strictEqual(root.textContent.trim(), 'CommunitiesSee all');
    assert.strictEqual(doc.body.querySelectorAll('[placeholder]')[0].getAttribute('placeholder'), 'Search');
    api.setEnabled(true);
    assert.ok(root.textContent.includes('社区'));
});

/* ---------------------------------------------------------------- 4. 汇总 */

console.log('\n' + passed + ' passed, ' + failures.length + ' failed');
if (failures.length) {
    for (const f of failures) {
        console.error('\n--- ' + f.name + '\n' + (f.error && f.error.stack || f.error));
    }
    process.exit(1);
}
if (!existsSync(DIST)) {
    console.error('缺少产物：' + DIST);
    process.exit(1);
}
