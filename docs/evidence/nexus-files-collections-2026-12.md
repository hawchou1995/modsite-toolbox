# 取证：Nexus Mods 文件页 / 合集页（2026-12）

本轮补齐的是「文件页固定 UI」与「合集页页头/徽章」，并修正 `@match` 与真实一方 HTML 页面的可达性。

## 1. 旧文件页 `/skyrimspecialedition/mods/266?tab=files`

实机 DOM（浏览器渲染后 `getElementById('mod_files')` 子树，页面已加载本脚本，故个别文案是译文）：

```html
<div id="mod_files" class="container tab-files condensed fill-file-stats">
  <div class="tabbed-section tabbed-block files-tabs" id="file-container-main-files">
    <div class="file-category-header"><h2>Main files</h2></div>
    <div class="accordionitems"><dl class="accordion">
      <dt id="file-expander-header-850248" class="file-expander-header clearfix accopen"
          data-name="Unofficial Skyrim Special Edition Patch" …>
        <div style="display: flex;">
          <div class="result safe inline-flex">…</div>
          <p style="…">Unofficial Skyrim Special Edition Patch</p>     ← 文件名（UGC）
          <div class="file-download-stats clearfix"><ul class="stats">
            <li class="stat-uploaddate"><div class="statitem">
              <div class="titlestat">Date uploaded</div>
              <div class="stat"><time datetime="…">…</time></div>
            </div></li>
            …
```

文件卡片动作：

```html
<a class="btn-ajax-manifest" data-manifest-uri="…">Preview file contents</a>
<a href="/skyrimspecialedition/mods/266?tab=files&amp;version_history=850248">Version history</a>
<a href="/skyrimspecialedition/mods/266?tab=files&amp;file_id=…">File archive</a>
<mod-download-modal file="{…}" …>…</mod-download-modal>     ← 下载方式弹层（一方自定义元素）
```

分段标题集合来自站点模板：`Main files` / `Update files` / `Optional files` / `Old files` /
`Miscellaneous files` / `Archived files` / `Deleted files`（容器 id 形如
`file-container-<category>-files`，标题统一在 `.file-category-header h2`）。

`Version history` 在渲染上常被拆成两个文本节点（`Version` + `" history"`），
因此除词条外另加 `rawPatterns: [[/^\s+history$/, '历史']]`，拼成「版本历史」。

## 2. 新前端（/games/<game>/mods/<id>）公开 i18n 词表

页面 HTML 内联了站点自己的消息目录（ICU），本轮据此补：

```json
"file": { "categories": { "main": "Main", "optional": "Optional", "old": "Old", "update": "Update",
                          "miscellaneous": "Miscellaneous", "archived": "Archived", "deleted": "Deleted" },
          "versionHistory": "Version history", "previewContents": "View content", "sizeTooltip": "File size" },
"aiUsages": { "generated": "AI-Generated", "assisted": "AI Assisted", "media": "AI Media" }
```

`AI-Generated / AI Assisted / AI Media` 只放进 mod 页词库（例样模组未触发该声明，DOM 位置未验证）。

## 3. 合集页 `/games/skyrimspecialedition/collections`

```html
<h1 class="text-heading-md sm:text-heading-lg …"><span class="line-clamp-2 break-words">Skyrim Special Edition collections</span></h1>
<h3 class="text-body-lg text-neutral-subdued"><span>Install hundreds of mods with the click of a button. </span>
  <a rel="noreferrer" target="_blank" class="nxm-link nxm-link-variant-primary nxm-link-subdued"
     href="https://modding.wiki/en/nexusmods/collections/about">Learn more about collections</a><span>.</span></h3>
```

官方徽章（合集卡片/详情，数据侧 `badges: [{ name: "Easy install", description: "Highly reliable setup and install." }]`）：

```html
<p class="text-title-sm flex items-center gap-x-0.5 rounded-b px-1.5 py-1 bg-info-weak text-info-50 py-[5px]">
  <svg …/><span class="px-0.5 leading-5">Easy install</span></p>
```

列表页自身标题是 `All collections`（词条精确命中「所有合集」）；其余 `<游戏名> collections`
走后缀正则，游戏名一个字节不动。内联链接 href 含 `/collections/`、命中全局 ignore 的整族保护，
因此该 h3 规则显式 `allow` 自身（只放行这个说明行，不放开其它合集链接）。

## 4. `@match` 可达性修正

`detect()` 早已按主机区分 `forums.` / `help.` / `wiki.` / `api-docs.` / `users.` 与 `next.`，
但 userscript 元数据只覆盖了 4 个主机。本轮补齐为 8 个（`www` / `nexusmods.com` / `users` /
`forums` / `help` / `wiki` / `api-docs` / `next`），并用「hosts 声明 ↔ @match 双向一致」的
冒烟用例锁死清单。

`next.nexusmods.com` 是一方上传/管理应用：`/api/`、`/assets/`、`/_next/`、`/static/`、`/download…`
以及 json/js/css/图片/压缩包后缀一律判成 `asset`，引擎不启动（`siteSkipPage` + `document.contentType`
双重判定，判定发生在 `cleanupBoot` 之前），其余路径继续走原有页型判定，行为与放宽前一致。

## 5. UGC 保护与负例

- 文件名：`dt.file-expander-header p` 已加入 ignore（作者把文件命名为 `Manual download` 也不翻）。
- 描述正文：`[class*="mod-description"]` / `[class*="description-wrapper"]` / markdown 仍在 ignore；
  `Manual download`、`Optional files` 这类词只在 `.file-download-stats .titlestat`、`#mod_files a`、
  `mod-download-modal`、`.file-category-header h2` 四个容器里生效。
- 用例：`test/browser.test.mjs`「Nexus 旧文件页…作者文件名与描述同名保持原文」与
  「Nexus 合集页…All collections 与 UGC 标题不动」。

## 6. 未取到的项

`Preview file contents` 之外，本轮在旧文件页与合集页都没有命中 `Display changelog`、
`Utilities for Modders` 字样（页面 HTML 与站点 i18n 目录 grep 均为 0），因此没有写词条；
`Easy install` 的 tooltip 描述句只出现在接口数据里，按同一作用域预置。
