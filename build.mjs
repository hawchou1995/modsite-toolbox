#!/usr/bin/env node
/* build.mjs —— 把 src/ 拼成单文件 userscript
 *
 * 产物：dist/mods-zh.user.js（Greasyfork 与 GitHub Release 都用这一份）
 * 约定：版本号唯一来源是 package.json，userscript 头部与运行时 VERSION 都从它派生
 */

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));

const PARTS = [
    'src/locals/_registry.js',
    'src/locals/thunderstore.js',
    'src/locals/nexus.js',
    'src/locals/modio.js',
    'src/engine.js',
    'src/community-prefs.js',
    'src/community-section.js',
    'src/community-order.js',
    'src/cleanup.js',
    'src/bootstrap.js',
];

const HEADER = `// ==UserScript==
// @name         模组站工具箱
// @name:en      Mod Site Toolbox
// @namespace    https://github.com/hawchou1995/mods-zh
// @version      ${pkg.version}
// @description  中文化 Thunderstore、Nexus Mods 与 mod.io 的界面元素：导航、按钮、筛选器、分类、语言、排序、下载区、面包屑、相对时间与日期。含可独立开关的广告净化与广告拦截检测兼容（不伪造 Premium、不改下载地址）。不翻译模组名称、作者、描述与评论。问题反馈：https://qingju.me/
// @description:en  Localize Thunderstore, Nexus Mods and mod.io UI into Simplified Chinese. Includes separately switchable ad cleanup and adblock-detection compatibility (no fake Premium, no download URL changes, no speed promise). Mod names, authors and descriptions stay untranslated. Feedback: https://qingju.me/
// @author       hawchou1995
// @license      GPL-3.0
// @icon         https://www.google.com/s2/favicons?sz=64&domain=thunderstore.io
// @match        https://thunderstore.io/*
// @match        https://www.nexusmods.com/*
// @match        https://nexusmods.com/*
// @match        https://users.nexusmods.com/*
// @match        https://forums.nexusmods.com/*
// @match        https://help.nexusmods.com/*
// @match        https://wiki.nexusmods.com/*
// @match        https://api-docs.nexusmods.com/*
// @match        https://next.nexusmods.com/*
// @match        https://mod.io/*
// @match        https://docs.mod.io/*
// @run-at       document-start
// @grant        GM_registerMenuCommand
// @grant        GM_unregisterMenuCommand
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_openInTab
// @grant        unsafeWindow
// @homepageURL  https://github.com/hawchou1995/modsite-toolbox
// @supportURL   https://github.com/hawchou1995/modsite-toolbox/issues
// @downloadURL  https://raw.githubusercontent.com/hawchou1995/modsite-toolbox/main/dist/mods-zh.user.js
// @updateURL    https://raw.githubusercontent.com/hawchou1995/modsite-toolbox/main/dist/mods-zh.user.js
// ==/UserScript==
`;

function read(rel) {
    const p = resolve(ROOT, rel);
    if (!existsSync(p)) throw new Error('缺少源文件：' + rel);
    return readFileSync(p, 'utf8').replace(/\s+$/, '');
}

const body = PARTS.map(read).join('\n\n');

const out = [
    HEADER,
    '(function () {',
    "    'use strict';",
    '',
    '    const VERSION = ' + JSON.stringify(pkg.version) + ';',
    '',
    body,
    '})();',
    '',
].join('\n');

const distDir = join(ROOT, 'dist');
mkdirSync(distDir, { recursive: true });
const distPath = join(distDir, 'mods-zh.user.js');
writeFileSync(distPath, out, 'utf8');

const lines = out.split('\n').length;
console.log('built  ' + distPath);
console.log('bytes  ' + Buffer.byteLength(out, 'utf8'));
console.log('lines  ' + lines);
console.log('version ' + pkg.version);
