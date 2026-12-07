# 0005 · Thunderstore 社区/作者列表默认分区选 All（一次性 replace）

## 状态

已采纳（v1.0.9）

## 背景

Thunderstore 的社区首页 `/c/<社区>/` 与作者列表 `/c/<社区>/p/<作者>/` 有一个 `Sections` 单选组，
`All`（`value="all"`，含 AI 的全部包）是第一个选项，但**不带 `section` 参数时服务端默认选中第一个
真实分区**（实测 gtfo / riskofrain2 都是 `Mods (excluding AI)`）。用户要求「新进入这类列表时默认选
All」，同时不能破坏手选、前进后退与包详情页。

难点：官方 `PackageSearchLogic` 在**手选第一个分区**后会把 `section` 参数删掉，因此「URL 没有
`section`」既可能是首次进入，也可能是用户刚刚手选回了第一分区——不能只看 URL 就改写。

## 决策

新增独立模块 `src/community-section.js`（`build.mjs` 里排在 `engine.js` 之后、`cleanup.js` 之前）：

1. **只处理两种路径形状**：`/c/<社区>/` 与 `/c/<社区>/p/<作者>/`。包详情、`/c/<社区>/packages`、
   404、其他站点一律不动。
2. **URL 带 `section` 就不碰**：显式参数（含 `?section=` 空值、重复项、百分号编码键）视为用户/站点的
   显式选择，并记进 `userChosen`。这样「手选第一分区 → 站点删掉 `section`」不会被改回 All。
3. **用户手选也算显式**：监听分区组上的 `click` / `keydown`（捕获阶段），命中即标 `userChosen`。
   本模块自己不合成点击，所以收到的一定是用户（或站点）的真实交互。
4. **一次 `location.replace`，只追加 `section=all`**：raw query（含重复项/空值）与 hash 逐字保留。
   不用 synthetic click——SSR 尚未水合时点原生控件可能什么都不发生（假成功），也赌不起 Radix 是否保留
   其它查询参数与 hash。`?section=all` 已实测 200 且 SSR 里 All 就是选中项，不依赖水合。
5. **记账按历史条目而不是 pathname**：`identity = pathname + '|' + history.state.key`（React Router
   每个历史条目都会写 `state.key`），一次只判定一次；没有 `state.key` 时退化为整条 URL。
   `userChosen` 按 pathname 记，优先级高于 identity。
6. **旧 DOM 竞态守卫**：`<link rel="canonical">` 的 pathname 必须等于当前 `location.pathname`
   （canonical 不含查询串、随 head 更新）。这条判定**必须在任何选中值判定之前**——否则从
   `/c/A/?section=all` 跳到 `/c/B/` 时，旧树里 All 是选中项，会把 B 误判成 already-all。
7. **有界**：每条路径的等待预算 15s（`window.__MODS_ZH_SECTION_BUDGET_MS__` 可覆盖，与引擎的
   `__MODS_ZH_FORCE_SITE__` 同一调试约定），到点即记账并断开 MutationObserver；静态无分区页不会一直轮询。
8. **不写 history**：不调用 `pushState` / `replaceState`，不 patch `fetch`/`XHR`/定时器，不新增
   `@grant` 或任何权限层钩子。replace 是整篇文档导航，新文档 URL 自带 `section=all`，不可能成环。

## 代价

- 首次进入这类列表会有一次整页导航（服务端渲染的列表），而不是纯前端切换。
- replace 之后的新文档里，该 pathname 已被记为「显式/用户选择」，同一文档内的 SPA 再进来不会再强制
  All（这是「保留手选」的代价，方向是宁可少改）。
- 依赖站点保留 `Sections` 单选组结构（Radix `button[role="radio"]` + `value="all"`）与 head 的
  canonical；站点改版会让模块停手（`waiting`/`timeout`/`stale`），不会乱改。
