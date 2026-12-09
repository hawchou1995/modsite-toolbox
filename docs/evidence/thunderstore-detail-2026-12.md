# Thunderstore 详情/卡片/上传页/页脚取证（2026-12，v1.0.11）

抓取方式：匿名 `Invoke-WebRequest -UseBasicParsing`（无登录态、无浏览器凭据），
SSR HTML 与线上 public bundle 各存一份到临时目录，下面是逐字摘录。
bundle 指 `/assets/thunderstore-cyberstorm-<hash>.js`（本轮为 `thunderstore-cyberstorm-BdSUK0tG.js`）
与 `/assets/root-BocLeyYI.js`；CSS 指 `/assets/style-BzTxay6d.css`。

## 1. 上传页 /package/create/（匿名 SSR 200）

`<section class="form-section">` 六条说明全部是
`.form-section__header-texts .form-section__description`：

```
1  Upload your package as a ZIP file.
2  Select the team you want your package to be associated with.
3  Select communities you want your package to be listed under.
4  Select descriptive categories to help people discover your package.
5  Select if your package contains NSFW material. An "NSFW" -tag will be applied to your package.
6  Double-check your selections and hit "Submit" when you're ready!
```

同区块标题（`h3.heading`）依次是 Upload file / Team / Communities / Categories /
Contains NSFW content / Submit。

ignore 冲突：站点全局 ignore 含 `[class*="description"]`，这六条一直整棵被跳过；
放行点必须精准到 `.form-section__header-texts .form-section__description`，
不能放开 `[class*="description"]`（README 预览、卡片描述都在同一族 class 里）。

## 2. 卡片更新时间（/c/gtfo/ 列表 SSR，`<time>` 文本逐条统计）

```
last month ×2      9 months ago ×1    3 hours ago ×1    8 hours ago ×1
13 hours ago ×1    yesterday ×2      2 days ago ×4     3 days ago ×2
4 days ago ×1      last week ×4      2 weeks ago ×1
```

DOM（卡片）：

```html
<span class="card-package__updated" aria-label="Last Updated" data-state="closed">
  <svg class="fa-clock-rotate-left"></svg>
  <time datetime="2026-10-31T20:08:37.633Z"> <!-- -->last month</time>
</span>
```

bundle 里的相对时间表（humanize，`numeric:'auto'` 语义；`l<=1` 时用 past 词）：

```js
[{max:276e4,value:6e4,name:"minute",past:"a minute ago",future:"in a minute"},
 {max:72e6,value:36e5,name:"hour",past:"an hour ago",future:"in an hour"},
 {max:5184e5,value:864e5,name:"day",past:"yesterday",future:"tomorrow"},
 {max:24192e5,value:6048e5,name:"week",past:"last week",future:"in a week"},
 {max:28512e6,value:2592e6,name:"month",past:"last month",future:"in a month"}]
// < 6e4 → "just now"；否则 N minutes/hours/days/weeks/months/years ago；year past = "last year"
```

渲染组件（`Jm`）：`<time dateTime={iso} title={...}>`，卡片与详情侧栏都用它 ——
所以无数字变体的锚点取 `time[datetime]`，不做全局替换。

## 3. 卡片统计悬浮/focus 提示（Radix Tooltip portal）

卡片（`CardPackage`）：

```js
c.jsx(ee,{tooltipText:`${Ne(t.download_count,"standard")} Downloads`, …})
c.jsx(ee,{tooltipText:`${Ne(t.rating_count,"standard")} Likes`, …})
```

`Ne(x,"standard")` 是带千分位的完整数字（截图里的 `6,685 Downloads` / `0 Likes`），
`0` 与 `1` 也用复数。

社区卡片（`CardCommunity`）：

```js
c.jsx(ee,{tooltipText:`${Ne(t.total_package_count,"standard")} Packages`, …})
c.jsx(ee,{tooltipText:`${Ne(t.total_download_count,"standard")} Downloads`, …})
```

详情侧栏侧（`PackageMeta`，全小写且真的区分单复数，数字不补千分位）：

```js
function J(n){const a=n.download_count===1?"download":"downloads";return `${n.download_count} ${a}`}
function Q(n){const a=n.rating_count===1?"like":"likes";return `${n.rating_count} ${a}`}
```

Tooltip 组件（`Al`）把 `tooltipText` 当纯文本塞进 Radix Content：

```js
c.jsxs(S0,{className:"tooltip",sideOffset:…,children:[t,c.jsx(E0,{className:"__arrow"})]})
```

CSS：`.tooltip{…}`、`.tooltip[data-state=delayed-open][data-side=top]{…}`；
portal 挂在 `body` 下的 `[data-radix-popper-content-wrapper]` 里，只在悬浮/focus 时才出现
（SSR 里没有，只需按 `div.tooltip` 锚定 + MutationObserver 接管）。

## 4. 详情页 /c/gtfo/p/NAinfini/ForgeCore/（匿名 SSR）

侧栏（有两套响应式副本，DOM 相同）：

```html
<div class="package-listing-sidebar__item">
  <div class="package-listing-sidebar__label">Last Updated</div>
  <div class="package-listing-sidebar__content"></div>      <!-- 值由客户端补 <time> -->
</div>
<div class="package-listing-sidebar__item">
  <div class="package-listing-sidebar__label">Dependants</div>
  <div class="package-listing-sidebar__content">
    <a class="link" href="/c/gtfo/p/NAinfini/ForgeCore/dependants/" data-discover="true">14<!-- --> other mods</a>
  </div>
</div>
<div class="package-listing-sidebar__item"><div class="package-listing-sidebar__label">Downloads</div>
  <div class="package-listing-sidebar__content"><span data-state="closed">2.2K</span></div></div>
```

`14<!-- --> other mods` 是**两个文本节点**（`"14"` 与 `" other mods"`）。
站方模板 `children:[n.dependant_count," other mods"]` 固定用复数，0/1 也不换词。

官方分类标签（侧栏 Categories）：

```html
<div class="package-categories-and-tags"><div class="package-categories-and-tags__section">
  <h4 class="heading heading--variant--primary heading--size--4">Categories</h4>
  <div class="package-categories-and-tags__body">
    <a class="tag tag--variant--primary tag--size--small tag--hoverable" href="/c/gtfo/?includedCategories=2988">AI Generated</a>
    <a class="tag tag--variant--primary tag--size--small tag--hoverable" href="/c/gtfo/?includedCategories=48">Libraries</a>
  </div>
</div></div>
```

详情页时间值：`e.jsx(re,{tooltipText:new Date(h).toUTCString(),children:e.jsx("span",{children:e.jsx(ie,{time:h,disableTitle:!0})})})`
→ 侧栏里也是 `<time dateTime>`，文本同样是 `last month` 这类相对时间。

## 5. 顶栏用户 / 团队菜单（root-BocLeyYI.js）

```js
// 头像项
n.jsxs(m,{primitiveType:"cyberstormLink",linkId:"Settings",rootClasses:"dropdown__item navigation-header__avatar",children:[
  n.jsx(ye,{…}),
  n.jsxs("span",{className:"navigation-header__dropdown-details",children:[
    n.jsx("span",{className:"navigation-header__dropdown-name",children:t.username}),      // 用户名
    n.jsx("span",{className:"navigation-header__dropdown-profile",children:"My profile"})   // 固定 UI
  ]})
]})
// 团队二级菜单（communityId 存在时）
n.jsxs(ei,{rootClasses:"navigation-header__teams-dropdown",children:[
  o?n.jsx("div",{role:"presentation",className:"navigation-header__teams-filter",children:
      n.jsx(ti,{placeholder:"Filter teams...","aria-label":"Filter teams",…})}):null,
  n.jsx(C,{asChild:!0,children:n.jsxs(m,{primitiveType:"cyberstormLink",linkId:"Teams",
      rootClasses:"dropdown__item navigation-header__dropdown-item",children:[…,"All Teams"]})}),
  n.jsx("div",{className:"navigation-header__teams-list",children:l.map(s=>n.jsxs(m,{
      primitiveType:"link",href:`/c/${i}/p/${s}/`,
      rootClasses:"dropdown__item navigation-header__dropdown-item",children:[…,s]}))})
]})
// staff 专属
n.jsxs(m,{primitiveType:"link",href:"/djangoadmin/",rootClasses:"dropdown__item navigation-header__dropdown-item",children:[…,"Admin"]})
// 移动端
n.jsxs("nav",{className:"mobile-navigation__popover","aria-label":"Mobile user menu",children:[
  …, n.jsx("span",{className:"mobile-navigation__user-name",children:t.username}),
  n.jsx("span",{className:"mobile-navigation__user-profile",children:"My profile"}),
  n.jsxs(m,{primitiveType:"cyberstormLink",linkId:"Teams",rootClasses:"mobile-navigation__popover-item mobile-navigation__popover--thick",
      children:[…,i?"All Teams":"Teams"]}),
  n.jsx("span",{className:"mobile-navigation__popover-text",children:teamName})   // 团队名（UGC）
]})
```

关键点：`All Teams` 与团队名**同类名**（`dropdown__item navigation-header__dropdown-item`），
只有链接不同——固定项的链接是 `/settings/teams/`（`linkId:"Teams"` → `Sa()` 映射），
团队项是 `/c/<社区>/p/<团队>/`。因此锚点用 `a:not([href*="/p/"])`，
真的叫 `All Teams` 的团队（`/c/gtfo/p/All Teams/`）不会被翻。

## 6. 页脚版权行（全站 footer，SSR 逐字）

```html
<div class="footer-copyright__footnote">© 2026 Thunderstore and contributors.<!-- --> <span>This page is<!-- --> <a href="https://github.com/thunderstore-io/thunderstore-ui/" aria-label="This page is open source, link to Thunderstore UIs Github page" class="link footer-link footer-link--secondary">open-source ❤</a></span></div>
```

- 版权行是**一个**文本节点（`© ${year} <主体> and contributors.`），年份与主体是插值；
- 用户截图里主体是 `Overwolf Ltd`，SSR 是 `Thunderstore` —— 两种都必须原样保留，只换模板词尾；
- `This page is` 与内联链接 `open-source ❤` 是两个节点（中间还夹一个空格节点），
  链接的 `href`、`aria-label` 宿主、`❤` 图标都在同一个 `<a>` 上，不能重建节点；
- React 水合可能把年份提出来拆成 `"© " + "2026" + " <主体> and contributors."`（甚至带末尾空格），
  所以模板词尾的替换按「节点文本以 `and contributors.` 结尾」判定，保留前缀与空白。

## 7. 落在本轮修复之外的观测（未改）

- 卡片更新时间 tooltip 是 `tooltipText` 的绝对时间（`new Date(h).toUTCString()`），属日期格式，不在本轮范围。
- 详情侧栏两套响应式副本内容一致，规则按 DOM 锚点生效，天然覆盖两份。
