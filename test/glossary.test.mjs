/* glossary.test.mjs —— 跨站点术语一致性门禁
 *
 * 问题：三个站点模块各自维护词表，同一个英文词被译成两种写法（v1.0.16 审计出 31 组）。
 * 本测试把 src/locals/_glossary.js 的 CANONICAL / EXCEPTIONS 变成硬约束：
 *   ① CANONICAL 里的键，出现在任何站点文件里，值必须逐字等于术语表；
 *   ② 归一化后相同但译法不同的键，必须已在 EXCEPTIONS 里逐条登记理由；
 *   ③ 例外本身必须是「真的有两义」——只允许 EXCEPTIONS 声明的译法集合。
 *
 * 口径：直接扫描源码文本里的 '英文': '中文' 字面对（与 tools/coverage.mjs 同源，
 * 因为词表是深度嵌套在 SITES 对象里的，逐层走对象反而会漏掉 Object.assign 合并进来的词条）。
 * 扫描是**保守**的：键必须含 ASCII 字母、值必须含汉字，其余一律忽略。
 */

import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CANONICAL, EXCEPTIONS, normalizeTerm } from '../src/locals/_glossary.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DIR = join(ROOT, 'src', 'locals');

let passed = 0;
const failures = [];
function test(name, fn) {
    try {
        fn();
        passed++;
        console.log('  ok   ' + name);
    } catch (err) {
        failures.push({ name, message: err && err.message ? err.message : String(err) });
        console.log('  FAIL ' + name + '\n       ' + String(err && err.message).split('\n').join('\n       '));
    }
}

/* 与 _glossary.js 的 normalizeTerm 同口径，另加去尾省略号 */
/* 单行字面对：'英文': '中文' */
const PAIR = /(['"])((?:\\.|(?!\1)[^\n]){1,200})\1\s*:\s*(['"])((?:\\.|(?!\3)[^\n]){1,200})\3/g;
/* 跨行字面对：键独占一行（以冒号结尾），值在下一行。
 * 站点词表里有 44 处这种写法（长句营销文案、工具提示整句），只扫单行会漏掉，
 * 也就等于这些词条不受术语表约束。 */
const PAIR_MULTILINE =
    /(['"])((?:\\.|(?!\1)[^\n]){1,200})\1\s*:\s*\r?\n\s*(['"])((?:\\.|(?!\3)[^\n]){1,200})\3/g;

function collect() {
    const out = [];
    /* 两条正则分别计数：只统计总量时，一条正则坏掉另一条还能把总数顶过下限，
     * 于是门禁②③会静默跳过整类字面对（code review N12）。 */
    let single = 0;
    let multi = 0;
    const files = readdirSync(DIR).filter((f) => f.endsWith('.js') && !f.startsWith('_'));
    const lineOf = (text, index) => text.slice(0, index).split('\n').length;
    for (const f of files) {
        const text = readFileSync(join(DIR, f), 'utf8');
        const seen = new Set();
        const push = (en, zh, line) => {
            if (!/[A-Za-z]/.test(en)) return;
            if (!/[\u4e00-\u9fff]/.test(zh)) return;
            const key = line + '\\u0000' + en;
            if (seen.has(key)) return;
            seen.add(key);
            out.push({ file: f, line, en, zh });
        };
        for (const m of text.matchAll(PAIR)) { single++; push(m[2], m[4], lineOf(text, m.index)); }
        for (const m of text.matchAll(PAIR_MULTILINE)) { multi++; push(m[2], m[4], lineOf(text, m.index)); }
    }
    collect.single = single;
    collect.multi = multi;
    return out;
}

const PAIRS = collect();

/* 自检：扫描器本身必须真的扫到东西。
 * 这条是防假绿的——正则写坏时 PAIRS 会变空，②③ 两道门禁就会"全部通过"，
 * 看着全绿其实什么都没查。
 * 分别给两条正则设下限（实测 PAIR=1955、PAIR_MULTILINE=0：跨行写法其实已被
 * 单行正则覆盖，多行正则只是冗余兜底），这样任何一条坏掉都会立刻变红。 */
test('扫描器自检：字面对数量达到下限', () => {
    if (collect.single < 1800) {
        throw new Error('单行正则只扫到 ' + collect.single + ' 条（应 >= 1800），PAIR 可能失效');
    }
    if (PAIRS.length < 1500) {
        throw new Error('只扫到 ' + PAIRS.length + ' 条字面对（应 >= 1500），扫描正则可能失效');
    }
});

/* 归一化索引：术语表侧 */
const canonByNorm = new Map();
for (const [en, zh] of Object.entries(CANONICAL)) {
    const k = normalizeTerm(en);
    if (!canonByNorm.has(k)) canonByNorm.set(k, { zh: new Set(), raw: [] });
    canonByNorm.get(k).zh.add(zh);
    canonByNorm.get(k).raw.push(en);
}

/* ---- ① 术语表内的键必须自洽：归一化后同键的译法必须唯一 ---- */
test('术语表自洽：归一化同键只有一种译法', () => {
    const bad = [];
    for (const [k, v] of canonByNorm) {
        if (v.zh.size > 1) bad.push(k + ' -> ' + [...v.zh].join(' | '));
    }
    if (bad.length) throw new Error('术语表内部冲突:\n  ' + bad.join('\n  '));
});

/* ---- ② 站点文件里出现的术语表键，必须逐字等于术语表译法 ---- */
test('站点词表遵守术语表（CANONICAL 逐字一致）', () => {
    const bad = [];
    for (const p of PAIRS) {
        const k = normalizeTerm(p.en);
        const c = canonByNorm.get(k);
        if (!c) continue;
        if (c.zh.has(p.zh)) continue;
        /* 例外里显式放行的译法不算违规 */
        const ex = EXCEPTIONS[k];
        if (ex && ex.allow && Object.prototype.hasOwnProperty.call(ex.allow, p.zh)) continue;
        bad.push(
            p.file + ':' + p.line + '  ' + JSON.stringify(p.en) + ' => ' + JSON.stringify(p.zh) +
            '   术语表要求 ' + [...c.zh].map((z) => JSON.stringify(z)).join(' / ')
        );
    }
    if (bad.length) throw new Error('术语不一致 ' + bad.length + ' 处:\n  ' + bad.join('\n  '));
});

/* ---- ③ 未登记在术语表里的「同键多译」必须进 EXCEPTIONS 并写明理由 ---- */
test('同键多译必须登记在 EXCEPTIONS 且写明理由', () => {
    const groups = new Map();
    for (const p of PAIRS) {
        const k = normalizeTerm(p.en);
        if (!groups.has(k)) groups.set(k, new Map());
        const zhMap = groups.get(k);
        if (!zhMap.has(p.zh)) zhMap.set(p.zh, []);
        zhMap.get(p.zh).push(p.file + ':' + p.line);
    }
    const bad = [];
    for (const [k, zhMap] of groups) {
        if (zhMap.size < 2) continue;
        const ex = EXCEPTIONS[k];
        if (!ex || !ex.allow) {
            bad.push(
                JSON.stringify(k) + ' 未登记例外: ' +
                [...zhMap.entries()].map(([zh, locs]) => zh + ' [' + locs.join(',') + ']').join(' | ')
            );
            continue;
        }
        /* 例外里没声明的译法也是违规 */
        for (const zh of zhMap.keys()) {
            if (!Object.prototype.hasOwnProperty.call(ex.allow, zh)) {
                bad.push(JSON.stringify(k) + ' 的译法 ' + JSON.stringify(zh) + ' 未在 EXCEPTIONS 声明');
            }
        }
        /* 理由必须非空：不许用空字符串占位绕过 */
        for (const [zh, why] of Object.entries(ex.allow)) {
            if (!why || !String(why).trim()) {
                bad.push('EXCEPTIONS[' + JSON.stringify(k) + '][' + JSON.stringify(zh) + '] 缺理由');
            }
        }
    }
    if (bad.length) throw new Error('例外登记不完整 ' + bad.length + ' 处:\n  ' + bad.join('\n  '));
});

/* ---- ④ 反向：EXCEPTIONS 里声明但源码里已不存在的条目必须清理 ----
 * 这道闸原本只 console.log、不推 failures，等于永不失败（code review N12）：
 * 例外表会随源码演进不断积累僵尸条目，而僵尸条目会继续为「不存在的键」授权任意译法。
 * 现在改成硬失败。 */
test('EXCEPTIONS 无悬空条目', () => {
    const live = new Set(PAIRS.map((p) => normalizeTerm(p.en)));
    const dangling = Object.keys(EXCEPTIONS).filter((k) => !live.has(k));
    if (dangling.length) {
        throw new Error('悬空例外 ' + dangling.length + ' 条（源码里已无此键，请清理）: ' + dangling.join(', '));
    }
});

/* ---- ⑤ 术语表文件不得进入产物 ----
 * 只查两个标识符太弱：改名/压缩就会漏。这里查全部对外符号 + 文件路径名，
 * 并额外断言产物确实存在且非空（避免「读了空文件所以通过」）。 */
test('_glossary.js 不进入 dist 产物', () => {
    const dist = readFileSync(join(ROOT, 'dist', 'mods-zh.user.js'), 'utf8');
    if (!dist || dist.length < 100000) {
        throw new Error('dist/mods-zh.user.js 异常（长度 ' + dist.length + '），无法判定泄漏');
    }
    const leaks = ['CANONICAL', 'EXCEPTIONS', 'normalizeTerm', '_glossary'];
    const hit = leaks.filter((s) => dist.includes(s));
    if (hit.length) {
        throw new Error('术语表代码泄漏进 dist/mods-zh.user.js（检查 build.mjs 的 PARTS）: ' + hit.join(', '));
    }
});

/* ---- ⑥ 引擎里硬编码进站点 UI 的中文片段也必须与站点词表同源 ----
 * code review N12 第 4 条：术语表只扫 src/locals/*.js，engine.js 里那些硬编码在
 * 正则与拼接串里的中文（「个社区」「及贡献者。」「必需依赖」「，共 」「 条结果」）
 * 完全不受约束。它们不是词表条目，却是**真的写进站点 DOM** 的文案，
 * 一旦与站点词表分叉，用户会在同一页面看到两种写法。
 *
 * 作用域为什么只有 engine.js：bootstrap.js / cleanup.js / community-section.js
 * 里的中文字面量分两类，都不写进站点 UI——
 *   ① 浮动面板自述（tooltip、状态 reason、控制台调试）；
 *   ② 净化/分区判定用的**中英双态比对标签**（'start free trial' / '免费试用'），
 *      只参与 String.includes 比较，永不写入 DOM。
 * ② 类另有一道独立门禁（见下一条测试），这里不并入。 */
const ENGINE_FILE = 'src/engine.js';

function coreChineseRuns(text) {
    /* 去掉注释再取中文字面量/正则片段：注释里引用站点原文是正常的，不算硬编码文案 */
    let t = text.replace(/\/\*[\s\S]*?\*\//g, '');
    t = t.replace(/(^|[^:'"\\])\/\/[^\n]*/g, '$1');
    const runs = new Set();
    for (const m of t.matchAll(/(['"])((?:\\.|(?!\1)[^\\\n])*)\1/g)) {
        for (const r of m[2].matchAll(/[\u4e00-\u9fff]+/g)) runs.add(r[0]);
    }
    for (const m of t.matchAll(/\/((?:\\.|\[[^\]]*\]|[^\/\n])+)\/[gimsuy]*/g)) {
        for (const r of m[1].matchAll(/[\u4e00-\u9fff]+/g)) runs.add(r[0]);
    }
    return runs;
}

/* 站点词表的全部中文字面量（含 _ 前缀文件：_glossary.js 也是权威译法来源） */
function siteVocab() {
    const vocab = [];
    for (const f of readdirSync(DIR).filter((n) => n.endsWith('.js'))) {
        const text = readFileSync(join(DIR, f), 'utf8');
        for (const m of text.matchAll(/(['"])((?:\\.|(?!\1)[^\\\n])*)\1/g)) {
            if (/[\u4e00-\u9fff]/.test(m[2])) vocab.push(m[2]);
        }
    }
    return vocab;
}

test('引擎里硬编码进站点 UI 的中文片段与站点词表同源', () => {
    const vocab = siteVocab();
    if (vocab.length < 1000) {
        throw new Error('站点词表只取到 ' + vocab.length + ' 条中文字面量（应 >= 1000），扫描失效');
    }
    const bad = [];
    let checked = 0;
    for (const run of coreChineseRuns(readFileSync(join(ROOT, ENGINE_FILE), 'utf8'))) {
        checked++;
        if (!vocab.some((v) => v.includes(run))) bad.push(ENGINE_FILE + '  ' + JSON.stringify(run));
    }
    /* 自检：engine.js 实测 12 个片段。注释剥离一旦吃掉全部样本，这道闸就空转。 */
    if (checked < 10) {
        throw new Error('只校验到 ' + checked + ' 个引擎中文片段（应 >= 10），扫描或注释剥离失效');
    }
    if (bad.length) {
        throw new Error('引擎硬编码中文与词表分叉 ' + bad.length + ' 处:\n  ' + bad.join('\n  '));
    }
});

/* ---- ⑦ 双态比对标签里的中文必须仍是站点词表的译法 ----
 * cleanup.js 的 NX_PREMIUM_HERO_LABELS 等数组按「英文原文 + 汉化后译文」双态匹配，
 * 目的是让净化判定扛住本脚本自己的汉化。词表改了译法而这里没跟，双态就只剩英文态，
 * 汉化开启时判定会失败（关闭再打开净化的经典故障）。
 * 这里把每个 `const NAME = ['en', '中文', ...]` 里的中文逐个与词表比对。
 *
 * 比对必须大小写无关：这些数组的消费点统一是
 *   NX_..._LABELS.indexOf(nxCleanText(el).toLowerCase())
 * 即运行时先折叠大小写再 indexOf。所以词表里的 'Support Nexus Mods': '支持 NEXUS MODS'
 * 与标签里的 '支持 nexus mods' 是同一个译法；按大小写敏感比对会把正确写法报成分叉。
 * 同理 '免费试用 Premium'（nexus.js:757）与标签 '免费试用 premium' 同源。
 *
 * 混排标签（中文里嵌英文专名）在这一口径下自然成立，无需例外清单：
 * 只要站点词表里存在同一串（折叠大小写后）即为同源。 */
test('净化双态标签的中文仍是站点词表译法', () => {
    const vocab = siteVocab().map((v) => v.toLowerCase());
    const text = readFileSync(join(ROOT, 'src/cleanup.js'), 'utf8');
    const decls = [...text.matchAll(/const\s+(\w+)\s*=\s*\[([^\]]*)\]/g)];
    const bad = [];
    let checked = 0;
    for (const d of decls) {
        const items = [...d[2].matchAll(/(['"])((?:\\.|(?!\1)[^\\\n])*)\1/g)].map((m) => m[2]);
        if (!items.some((s) => /[A-Za-z]/.test(s))) continue;   // 不是中英双态数组
        for (const zh of items.filter((s) => /[\u4e00-\u9fff]/.test(s))) {
            checked++;
            const k = zh.toLowerCase();
            if (!vocab.some((v) => v.includes(k))) bad.push(d[1] + '  ' + JSON.stringify(zh));
        }
    }
    if (checked < 4) {
        throw new Error('只校验到 ' + checked + ' 个双态中文标签（应 >= 4），解析失效');
    }
    if (bad.length) {
        throw new Error('双态标签中文与词表分叉 ' + bad.length + ' 处（词表改了译法，净化判定会失效）:\n  ' +
            bad.join('\n  '));
    }
});
console.log('\n' + passed + ' passed, ' + failures.length + ' failed');
if (failures.length) {
    console.log('\n失败项:');
    for (const f of failures) console.log(' - ' + f.name + ': ' + f.message.split('\n')[0]);
    process.exit(1);
}
