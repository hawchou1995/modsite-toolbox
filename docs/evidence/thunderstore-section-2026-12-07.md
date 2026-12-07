# Thunderstore 分区默认值取证（2026-12-07）

采集方式：未登录的普通 HTTP GET（无 cookie、无浏览器会话），只取公开 SSR HTML 与站点自己的公开
静态 chunk；本文只保留结构与固定枚举，不含本机路径、账号、cookie 或原始浏览器数据。

## 1. 分区单选组结构（`/c/<社区>/` 与 `/c/<社区>/p/<作者>/` 一致）

```html
<div class="package-search__filters">
  <details class="collapsible" open="">
    <summary class="button button--variant--secondary button--ghost collapsible__header">Sections</summary>
    <div class="collapsible__content">
      <div role="radiogroup" aria-required="false" dir="ltr" class="radio-group" tabindex="-1">
        <label class="radio-group__label radio-group__label--unselected">
          <button type="button" role="radio" aria-checked="false" data-state="unchecked" value="all"
                  class="radio-group__radio" tabindex="-1" data-radix-collection-item=""></button>
          <input type="radio" aria-hidden="true" tabindex="-1" value="all"/>All
        </label>
        <div class="radio-group__divider" role="presentation"></div>
        <label class="radio-group__label radio-group__label--selected">
          <button type="button" role="radio" aria-checked="true" data-state="checked" value="<uuid>"
                  class="radio-group__radio" tabindex="-1" data-radix-collection-item=""></button>
          <input type="radio" aria-hidden="true" tabindex="-1" checked="" value="<uuid>"/>Mods (excluding AI)
        </label>
        …
      </div>
    </div>
  </details>
</div>
```

- 真实控件是 `button[role="radio"]`（Radix），`input[type="radio"]` 是隐藏的镜像。
- 选中态：`aria-checked="true"` + `data-state="checked"` + label 上的 `radio-group__label--selected`。
- 分区组与分类组（`checkbox-list`）在同一层 `<details>` 里，只能靠 `<summary>` 文本区分（`Sections`）。

## 2. 默认值（无 `section` 参数）

| 页面 | 分区数 | 无参数时的选中项 |
| --- | --- | --- |
| `/c/gtfo/` | 6 | `Mods (excluding AI)`（uuid，非 All） |
| `/c/riskofrain2/p/xiaoyao/` | 4 | `Mods (excluding AI)`（uuid，非 All） |
| `/c/riskofrain2/p/Kaldea/` | 4 | `Mods (excluding AI)`（uuid，非 All） |
| `/c/valheim/?section=all` | 4 | `All`（`value="all"`） |

`gtfo` 的分区顺序（原样）：`All` / `Mods (excluding AI)` / `Mods (including AI)` / `Rundowns` /
`Modpacks` / `Developer Tools`；`riskofrain2`：`All` / `Mods (excluding AI)` / `Mods (including AI)` /
`Modpacks`；`valheim`：`All` / `Mods` / `Deep North Update` / `Modpacks`。
即 `All` 是固定的 `value="all"` 哨兵（= 含 AI 的全部包），不带参数时默认落在第一个**真实**分区上。

## 3. `section=all` 的可用性

| URL | HTTP | 说明 |
| --- | --- | --- |
| `/c/gtfo/?section=all` | 200 | SSR 里 All 为选中项（`data-state="checked"`、`input checked`） |
| `/c/riskofrain2/p/Kaldea/?section=all` | 200 | 同上 |
| `/c/valheim/?section=all` | 200 | 同上 |
| `/c/gtfo/p/BepInEx/BepInExPack/`（包详情，错误作者路径） | 404 | 包详情不在本模块范围 |

作者列表页与社区首页的单选组结构、`value` 语义完全一致，因此同一套判定可以覆盖两者。

## 4. head 的 canonical（旧 DOM 竞态守卫的来源）

三个页面都有 `<link rel="canonical" href="https://thunderstore.io/c/<社区>/"/>`（作者页为
`/c/<社区>/p/<作者>/`），**不含查询串**。SPA 切换路由时它随 head 一起更新，因此
「canonical 的 pathname ≠ 当前 `location.pathname`」可以作为「DOM 仍属于上一个路由」的判据。

## 5. 站方推广条（Thunderstore）

站点自己的 chunk `assets/CommunityPromo-*.js`（公开）里只有一份映射：

```js
const s = { valheim: {
  bar:  { href: "https://dathost.com/r/thunderstore2026/valheim?c=…", copy: "DatHost | Best Valheim Server Host for Modding", tag: "30% off" },
  pill: { href: "https://dathost.com/r/thunderstore2026/valheim?c=…", copy: "DatHost Valheim hosting", tag: "30% off" }
} };
```

渲染结果（`/c/valheim/?section=all` 实测）：

```html
<a href="https://dathost.com/r/thunderstore2026/valheim?c=…" target="_blank" rel="noopener noreferrer sponsored"
   class="link community-promo community-promo--bar">
  <span class="community-promo__label">AD</span>
  <span class="community-promo__copy">DatHost | Best Valheim Server Host for Modding</span>
  <div class="tag tag--variant--green tag--size--xsmall community-promo__deal">30% off</div>
</a>
```

- 同轮抓取的 `/`、`/c/gtfo/`、`/c/riskofrain2/p/xiaoyao/`、`/c/lethal-company/p/BepInEx/BepInExPack/`
  里 `community-promo` 出现 0 次、`rel="… sponsored"` 出现 0 次：站方推广条当前只对 valheim 投放。
- `community-promo` 是组件根类名，`--bar` / `--pill` 是变体；本轮只实测到 `--bar` 的渲染，
  `--pill` 的 DOM 未出现在采样页面里（规则按根类名写，不猜变体结构）。
- NitroPay 广告位在 `/` 上是**客户端插入**（SSR 里 `ad-container` 为 0），社区页/包详情页是 SSR 直出；
  既有规则 `.ad-container[data-cid^="nimbus-v2-"]` 对两者都生效。

## 6. 本轮未验证 / 不承诺

- 官方 `PackageSearchLogic` 源码未在本轮重新拉取：「手选第一个分区后删除 `section` 参数」沿用
  协调者的实机结论，本仓库据此把「URL 无 `section`」视为**既可能首次进入、也可能手选回第一分区**。
- 未用真实 Chromium 验证 replace 之后的落屏效果（本轮只有 jsdom + SSR 结构）；见
  `docs/verification.md` 的 v1.0.9 小节里的手工复验步骤。
- Nexus 浏览页在本机未登录隔离环境返回 HTTP 403，本轮**没有**再次抓取；Nexus 侧规则依据协调者给出的
  真实 DOM 祖先链与 v1.0.8 已有取证。
