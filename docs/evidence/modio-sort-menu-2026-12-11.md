# mod.io 排序/筛选控件实测（2026-12-11，bsk 实机）

目的：F4 复核——用户截图里「点开后的菜单」到底是原生 `<select>` 还是站方自定义浮层。
结论：**排序是自定义 `role="dialog"` 菜单（英文，未被本脚本覆盖）**；**上线时间/我的库/平台是原生
`<select>`（label 已被 `select option` 规则中文化，`value` 仍英文）**。

页面：`https://mod.io/g/cyberpunk-2077/m`、`https://mod.io/g`。
`<html lang="en">`；本机浏览器里 `document.getElementById('mods-zh-cleanup')` 存在（脚本在跑），
`window.__MODS_ZH__` 在页面主世界不可见（脚本在 userscript 沙箱里，调试出口未透出）。

## 1. 原生 select（上线时间 / 我的库 / 平台）

```
div.tw-flex … mod-input--height-small
  └ span.tw-flex … mod-text-p-xs        我的库：
  └ select#input289  placeholder="All"  aria-describedby="input289Help"
      option[disabled][selected][value=""]  全部
      option.tw-hidden[value="My subscriptions"]  My subscriptions
div … 上线时间：
  └ select#input293
      option 全部 = (空)
      option 全部 = -1
      option 今天 = Today
      option 最近一周 = Last week
      option 最近一月 = Last month
      option 最近三个月 = Last 3 months
      option 最近一年 = Last year
```

- `getComputedStyle(select).appearance = none`、`offsetParent === null`：select 本身被站点样式化隐藏，
  点击目标是被包在 `tw-flex tw-group … mod-bg-input-hover` 外壳里的可见值；
  **弹出层是浏览器原生 popup**，DOM 里没有对应节点，无法截图取 DOM。
- label 中文、`value` 英文 ⇒ 文本通道翻译生效、`option.value` 一位未改。
- 实际改变筛选：把 `select#input293` 设为 `Today` 并派发 `input`/`change`（`bsk select` 因
  「target is not visible」无法直接操作这个零尺寸控件，改为页内等值操作）：
  - 之前 `https://mod.io/g/cyberpunk-2077/m?_sort=-downloads_total`
  - 之后 `https://mod.io/g/cyberpunk-2077/m?_sort=-downloads_total&timespan=Today`
  - 控件 `value = "Today"`，可见文本仍是 `今天`
- 失败尝试记录：`bsk select --selector "select#input293" --value "Today"` →
  `error: the selected target is not currently actionable / details: The action target is not visible`。

## 2. 自定义排序菜单（/g 与 /g/cyberpunk-2077/m 同一套）

触发器：

```
<button id="input148" type="button" aria-label="Sort by Recently added" …>Recently added</button>
```

点击后（`bsk click "#input148"`）出现的浮层：

```
<div role="dialog" aria-modal="true" aria-labelledby="input151" tabindex="-1" class="tw-absolute …">
  <div id="input151"><h2 class="tw-text-h6 tw-font-bold">Sort by</h2></div>
  <button class="tw-flex tw-items-center tw-overflow-hidden …">Close</button>
  <ul>
    <li><button class="tw-flex tw-items-center tw-justify-between tw-w-full tw-px-6 tw-py-3">Trending</button></li>
    <li><button …>Recently added</button></li>
    <li><button …>Last updated</button></li>
    <li><button …>Most popular</button></li>
    <li><button …>Most subscribers</button></li>
    <li><button …>Highest rated</button></li>
    <li><button …>Alphabetical</button></li>
  </ul>
</div>
```

- 浮层在 `document` 里（不是 iframe、不是 portal 到别的宿主），打开后 `document.activeElement`
  就是该 `div[role="dialog"]`。
- `/g`（门户）同样：`button[aria-label="Sort by Trending"]`，菜单 7 行（无 `Most subscribers` /
  `Highest rated`），结构类名一致。
- 打开时**全是英文**——`Total mods` 一行为 `模组总数`，因为该键在站点级词库里、正好命中；
  其余键只存在于 `select option` 的 scoped 规则里，够不到这个菜单。这就是截图里菜单漏翻的原因。
- 实际改变排序（页内点击 `Most popular` 行）：
  - 之前 `…/m?_sort=-date_live` → 之后 `…/m?_sort=-downloads_total`
  - 触发器同步变 `aria-label="Sort by Most popular"` / 文本 `Most popular`
  - 说明这是纯客户端菜单 + URL 参数切换，翻译文本不影响参数（参数来自组件内部状态，不读文本）。

## 3. 落地规则（src/locals/modio.js）

| 规则 | 定域 | 词表 |
| --- | --- | --- |
| 排序行 | `div[role="dialog"] button.tw-flex.tw-items-center.tw-justify-between.tw-w-full.tw-px-6.tw-py-3` | `MODIO_SORT_ZH` |
| 菜单标题/关闭 | `div[role="dialog"]` + `include: 'Sort by'` + `allow: 'div[role="dialog"] h2, div[role="dialog"] button'` | `Sort by` / `Close` |
| 触发器 | `button[aria-label^="Sort by" i]` | `MODIO_SORT_ZH` + `/^Sort by (.+)$/` 函数模式 |
| 原生 select option | `select option`（既有） | 改为展开 `MODIO_SORT_ZH`，与上面同源 |

## 4. 未证 / 边界

- 菜单打开后的**关闭动画**、移动端抽屉形态（`tw-inset-x-0 tw-bottom-0`）未逐项验证；规则只认类名串，
  与断点无关，但移动端未在本轮实机点开。
- `/g` 与 `/g/cyberpunk-2077/m` 之外的游戏页未逐一取样本；结构来自同一组件。
- 未改动任何账号级设置（语言、地区、收藏）。
