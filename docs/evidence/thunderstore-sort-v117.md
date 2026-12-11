# Thunderstore 排序下拉与默认排序（v1.0.17 取证）

取证时间：2026-12-10。方法：curl 抓 SSR + headless Chrome（无扩展）打开真实页面并点开下拉 + 站点 bundle 文本分析。

## 1. 用户报告的两个问题

1. 社区列表排序触发器与下拉里的 `Trending` 没有汉化。
2. 排序选项里出现「最新最热」，怀疑是本脚本改的。

## 2. 「最新最热」不是本脚本产物

- `git grep 最新最热`（`src/`、`test/`、`dist/`）→ 0 命中；
- `git log --all -S 最新最热` → 0 命中（历史上从未出现过）；
- 引擎只写文本节点 `nodeValue` 与 `placeholder` / `aria-label` / `title` 三个属性，
  全仓没有 `createElement` / `appendChild` / `insertBefore` / `removeChild` / `innerHTML` 写入，
  不可能新增、删除或重排下拉选项；
- 站点回写逻辑（见 §4）也不会改选项顺序。

结论：那一行是**用户浏览器里的第三方翻译扩展**把 `New & Trending` 机器翻译的结果，
不是本脚本产生的。本轮补上该键后，本脚本会统一译作「最新与热门趋势」。

## 3. 实页 DOM（headless Chrome，https://thunderstore.io/c/gtfo/）

触发器（当前值是夹在两个 `<svg>` 之间的**裸文本节点**）：

```html
<button type="button" id="packageOrder" aria-haspopup="menu" aria-expanded="false" data-state="closed"
        class="button button--variant--secondary button--size--medium select__trigger select__trigger--variant--default select__trigger--size--medium">
  <svg data-icon="arrow-trend-up" …></svg>Trending<svg data-icon="caret-down" …></svg>
</button>
```

菜单（点开才由 Radix portal 挂到 body）：

```html
<div data-radix-popper-content-wrapper>
  <div role="menu" data-radix-menu-content class="dropdown dropdown--variant--primary select"
       aria-labelledby="radix-…">
    <div role="group" class="dropdown__radio-group">
      <button role="menuitemradio" aria-checked="true" data-state="checked"
              class="dropdown__item dropdown__item--variant--primary select__option">Trending</button>
      … New &amp; Trending / Last updated / Newest / Most downloaded / Top rated
    </div>
  </div>
</div>
```

实测选项共 6 个，顺序：`Trending` / `New & Trending` / `Last updated` / `Newest` / `Most downloaded` / `Top rated`。

页面覆盖（`select__trigger` 计数）：

| 页面 | `#packageOrder` | `select__trigger` |
|---|---|---|
| 社区列表 `/c/gtfo/` | 有（主区 + 抽屉各一） | 2 |
| 作者列表 `/c/gtfo/p/BepInEx/` | 有 | 1 |
| 依赖列表 `…/BepInExPack_GTFO/dependants/` | 有（触发器文本 `Trending`） | 1 |
| 包详情页 | 无 | 0 |
| 首页 `/` | 无 | 0 |
| 社区总览 `/communities/` | 无（另一个排序控件，见 §5） | 1 |

## 4. 站点 bundle 事实（`/assets/PackageSearch-*.js`）

```js
var T = (t => (t.Created="newest", t.Downloaded="most-downloaded", t.NewAndTrending="new-and-trending",
               t.Rated="top-rated", t.Trending="trending", t.Updated="last-updated"))(T||{});
const Yt = ["new-and-trending", "trending"];
function Pe(t){ return Object.values(T).includes(t) ? Z() || !Yt.includes(t) : false }
function V(){ return Z() ? "trending" : "last-updated" }          // 站点默认排序
function fs(t){ const s = t.get("ordering"); return s && Pe(s) ? s : V() }
```

- 参数名是 **`ordering`**（不是 `order`）：`?order=last-updated` 无效（触发器仍是 `Trending`），
  `?ordering=last-updated` 有效（HTTP 200，SSR 触发器文本为 `Last updated`）。
- 页面环境 `VITE_ENABLE_TRENDING_SORT: "true"` ⇒ `Z()` 为真 ⇒ **站点默认排序就是 Trending**。
- 回写：`g !== s.order && (s.order === undefined || s.order === V() ? t.delete("ordering") : t.set("ordering", s.order))`
  ⇒ 用户选中「站点默认值」时，站点会把 `ordering` 从 URL 里**删掉**。
  因此「URL 没有 ordering」既可能是没选过，也可能是用户明确选了 Trending —— 手选必须单独记账。

## 5. 社区总览的排序控件（另一组选项）

```html
<button aria-label="Sort communities by" class="… select__trigger …"><svg data-icon="fire"/>Popular</button>
```

选项：`Name` / `Latest` / `Popular`（`role=menuitemradio`）。锚点就是被翻译的 `aria-label`，规则写双态。

## 6. 本轮实现

- 汉化：`TS_SORT_ZH`（6 项）+ `TS_COMMUNITIES_SORT_ZH`（4 项），
  受限规则锚在 `#packageOrder` 与 `[role="menuitemradio"][class*="select__option"]`，
  页型限定 `community` / `author` / `package`（依赖列表页同属 `package`，包详情页整页无 select）。
  术语表新增 `'New & Trending': '最新与热门趋势'`；`Trending` 沿用三站统一的「热门趋势」。
- 默认排序：`src/community-order.js` —— 无 `ordering` 且无手选时补 `ordering=last-updated`；
  显式参数不动；真实点击菜单项记为手选（sessionStorage + 6 小时 TTL，按社区/依赖页分键）；
  与分区默认值**合成一次导航**（`sectionTargetUrl()` 调 `orderFragmentFor()`）；
  自己发起导航前必须有 `#packageOrder` 证据；补过之后站点若把参数删掉，防循环标记命中就不再补。

## 7. 未验证 / 残留

- 站点若关闭 `VITE_ENABLE_TRENDING_SORT`，`ordering=trending` 会被判非法并回落到站点默认（last-updated），
  此时「手选 Trending」不会被站点保留——本模块仍按手选记账，行为一致但站点侧会改写。
- 手选识别按菜单项**文本**（英文或本脚本译文）反查枚举值；若站点改用图标或改文案，需要同步 `ORDER_OPTION_VALUES`。
- 排序模块的等待上限默认 4 秒：分区模块迟迟不定论时，排序会自己导航（可能两次整页加载）。
