# mod.io 实页结构取证（v1.0.16，headless Playwright 真实 DOM）

采集方式：Chrome 158 headless，`https://mod.io/g/drg/m` → 详情页点 tab。
脚本：`$PI_SCRATCH_DIR/mo-probe-v116b.mjs`，原始输出 `mo-v116b.json`。

> **部分结论已被后续取证修正**（v1.0.16 code review N3）：
> 本文件是首轮 headless 取页的原始记录，其中
> §1「计数与标签在同一文本节点」、§3「自定义 div 下拉，不是 `<select>`」、
> 依赖说明句标签名记作 `p.mod-text-p-md` 三处，均已被
> [`docs/evidence/modio-2026-12.md`](modio-2026-12.md) §11 的复测推翻
> （实为两个独立 span / 原生 `<select>` / 标签名待定）。
> **以 `modio-2026-12.md` §11 为准**，本文件仅作为首轮采集记录保留。

## 1. 筛选面板组与选项

容器：`div.mod-border-theme-1 > div`（每组一个）
组标题：`button > div.tw-justify-between > span.tw-font-medium`
选项 label 两种形态：
- `label.mod-input--text-size`（Game Version / Approval Category / Required）
- `label.mod-button-transition`（Type）

实页组顺序与选项文本（计数与标签在同一文本节点）：

| 组标题 | 选项（原样） |
|---|---|
| `Game Version` | `1.35.69455325` / `1.36824` / `1.371,231` / `1.381,719` / `1.392,385` / `1.401,170` |
| `Approval Category` | `Verified1,917` / `Approved1,100` / `Sandbox224` |
| `Type` | `Cosmetic551` / `Audio2,397` / `Framework46` / `Gameplay1,322` / `QoL913` / `Visual1,057` / `Tools163` / `Auto-Verified1,601` / `Animation94` |
| `Required` | `RequiredByAll364` / `Optional2,735` |

→ `Required` 组标题、`RequiredByAll`、`Optional`、`Auto-Verified`、`Animation`、`QoL` 全部需补。
→ 计数与标签**无空格**相连，必须用 `rawPatterns`（`^([A-Za-z][\w-]*)\(?([\d,]+)\)?$` 一类）拆开，不能靠 dict 精确命中。

## 2. 列表页排序与时间范围是原生 `<select>`

`select` 只有两个，class 均为 `tw-flex tw-flex-1 tw-border-none tw-outline-none tw-max-w-full tw-bg-t...`：

- 时间范围：`All` / `All` / `Today` / `Last week` / `Last month` / `Last 3 months` / `Last year`
- 排序：`Trending` / `Recently added` / `Last updated` / `Most popular` / `Most subscribers` / `Highest rated` / `Alphabetical`

现有规则 `select option` 已存在（`src/locals/modio.js:422`），需确认上述枚举是否全部覆盖。

## 3. 依赖页（详情页点 `Dependencies` tab 进入，**不是独立 URL**）

`/g/drg/m/rebindable-perks/dependencies` 直接访问 → `Sorry, page not found!`。
必须点 tab 切换。

- 说明句：`p.mod-text-p-md` → `All dependencies need to be installed for this mod to work.`
- 排序控件（**自定义 div 下拉，不是 `<select>`**）：
  容器 `div.mod-text-theme.tw-relative.tw-block.tw-w-full.md:tw-w-52`
  前缀 `span.tw-flex.tw-h-full.tw-items-center.tw-ml-3.-tw-mr-2.tw-text-nowrap.mod-text-p-xs` → `Sort:`
  当前值 + 选项：`Date updated` / `Most popular` / `Highest rated` / `Filesize` / `Alphabetical`
  （注意是 `Filesize` 一个词，不是 `File size`）
- 依赖卡片：`DRGLib` / `samamstar • Updated 2y 6mo ago` / `2.51 MB` / `Subscribe`

## 4. 详情页 tabs 与动作条

tabs 是 `button`，label span class `hover:tw-text-primary focus:tw-text-primary tw-opacity-70 ...`，
计数 span class `tw-leading-none tw-px-1 tw-h-4 tw-min-w-2 tw-box-content tw-text-center ...`：

- `Description`
- `Discussion` + `6`
- `Dependencies` + `1`

动作条：`Subscribe` / `Add to collection` / `Share` / `Report` / `Previous` / `Next`
未登录讨论区：`Log in to join the discussion!` + `Log in`

## 5. 评论与相对时间

- 评论正文（**UGC，必须保护**）：`div.mod-content.mod-view-text`
- 作者：`span.tw-font-medium`
- 分隔点：`span.tw-opacity-70` → `•`
- **相对时间容器：`div.tw-relative.tw-w-fit.tw-inline-block`**
- 实页值：`27m ago` / `1h ago` / `2h ago` / `Updated 2y 6mo ago`
- 依赖页同样出现 `Updated 2y 6mo ago`

→ 现有正则只认全拼（`minute(s)? ago` 等），缩写全部漏。需要覆盖
`Nm / Nh / Nd / Nw / Nmo / Ny`，以及组合形态 `2y 6mo ago`。

## 6. 账户抽屉（未取到）

headless 匿名会话左轨只有 `Log in` 按钮，无头像，抽屉不出现。
用户截图为登录态。抽屉结构按截图 + 语义容器定域：
`[role="menu"]` 内的 `MY ACCOUNT` / `General settings` / `Privacy` / `Access` / `Log out`，
以及 `View profile`；左轨头像 tooltip `My account`。
→ 规则必须用 `[role="menu"]` / `[role="dialog"]` 语义容器定域，并注明"依据为登录态截图，匿名 headless 不可复现"。

## 7. 账户抽屉（登录态实取）

**来源**：登录态 Chrome（用户截图 + 运营侧实取 HTML）。匿名 headless（Playwright 干净会话）左轨只有
`Log in` 按钮，没有头像 → 抽屉与 tooltip 都取不到，因此本节的依据是**登录态截图 + 登录态实取 HTML**。

```html
<div role="menu">
  <div class="tw-p-5 md:tw-pt-8">
    <a href="/u/<name_id>">
      <img alt="User avatar">
      <div>
        <p class="tw-font-bold tw-text-md tw-truncate tw-max-w-40">用户名（UGC）</p>
        <p class="tw-font-normal tw-opacity-70">View profile</p>
      </div>
    </a>
    <ul class="tw-w-full tw-mb-6 tw-font-medium tw-space-y-3">
      <li><p class="tw-uppercase tw-font-normal tw-opacity-50 tw-mb-6">My account</p></li>
      <li><a href="/me/account">General settings</a></li>
      <li><a href="/me/privacy">Privacy</a></li>
      <li><a href="/me/access">Access</a></li>
    </ul>
    <button> Log out </button>
  </div>
</div>
```

- 抽屉标题在 DOM 里是 `My account`（Title Case），截图里的 `MY ACCOUNT` 是 CSS uppercase → 两种写法都登记。
- 定域（`src/locals/modio.js`）：`selector: 'div[role="menu"]:has(ul.tw-w-full.tw-mb-6.tw-font-medium.tw-space-y-3)'`。
  **为什么必须加 `:has()`**：聊天抽屉同为 `div[role="menu"]`，聊天消息预览是 UGC（消息里恰好写
  `Privacy` / `My account` 时不得翻译，v1.0.15 用例锁定）；账户抽屉独有 profileNavigation 列表
  `ul.tw-w-full.tw-mb-6…`（左轨公司/法务抽屉的 ul 没有 `tw-mb-6`），用它区分。
- 用户名节点（`p.tw-truncate.tw-max-w-40`）由 `exclude` 显式挡掉，且用户名本来也不在词表里。
- 头像链接命中站点 ignore 的 `a[href*="/u/"]`，所以 `View profile` 需要 `allow`，只放行
  `div[role="menu"] p.tw-font-normal.tw-opacity-70` 这一个节点。
- 左轨头像 tooltip `My account`：与 `Notifications` / `Chat` 同一套 TooltipHover 气泡结构
  （`div.tw-relative > div.tw-fixed.tw-pointer-events-none > div.tw-rounded.tw-shadow-md.tw-font-normal`），
  词条并进那条气泡规则。
- 词表：`My account / MY ACCOUNT → 我的账户`、`View profile → 查看个人资料`、`General settings → 常规设置`、
  `Privacy → 隐私`、`Access → 访问权限`、`Log out → 退出登录`（另附 `Purchases` / `Monetization` /
  `Dashboard` / `Sales history` / `How it works`，来自同一份 profileNavigation 数据）。
- 回归：`test/modio.test.mjs` 的「mod.io v1.0.16 账户抽屉」用例（正例 + 用户名反例 + 开关还原）。
