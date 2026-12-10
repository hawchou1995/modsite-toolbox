# Nexus 浏览页固定 UI 实页取证（v1.0.16，登录态 Chrome + BSK）

采集：Chrome 158 登录态（bsk browser `71802be5`），页面 `https://www.nexusmods.com/games/escapefromduckov/mods`。
原始 HTML：`$PI_SCRATCH_DIR/nx-browse.html`、`nx-perpage.html`、`nx-perpage2.html`。

> 与 v1.0.15 的差别：本轮拿到了**登录态**真实 DOM（此前匿名 403，只能靠已观测 DOM 回放）。

## 1. 分类过滤树 `[data-e2eid="category-filter"]`

每个选项结构（实页原样）：

```html
<div class="group/checkbox flex gap-x-2 cursor-pointer ...">
  <span role="checkbox" data-e2eid="checkbox-filter-gameplay" ...></span>
  <label><p class="text-body-md flex gap-x-1">
    <span class="truncate text-neutral-moderate ...">玩法</span>
    <span class="text-neutral-subdued">(35)</span>
  </p></label>
</div>
```

**分类名与计数是两个相邻 span**，不是同一文本节点。
Escape from Duckov 实页 4 条：`玩法 (35)` / `杂项 (20)` / **`Quality of life (12)`** / `实用工具 (4)`。

→ `Quality of life` 在分类树里是**英文原文**（未翻译），已确认是真实漏译。
→ 现有 `nxCategoryCounted` 正则 `^(.+) \(([\d,]+)\)$` 匹配的是**拼接后的整段**，但真实节点已拆分，
   所以该正则对分类树实际不生效；必须改成按 `span.truncate` 单节点 dict 命中。
→ 其他游戏社区的分类（`Character Preset` / `Utilities for Players` / `Visual Effects/Particles` /
   `Lighting` / `Translation` / `User Interface` / `Pornographic` / `Sexualised` / `Cheating` /
   `Performance Optimization` / `AI Assisted` / `AI Media` / `AI-Generated Content`）来自用户截图与
   Nexus 官方分类枚举，本轮 Duckov 页未出现全部，但同属分类树词表，必须一次补全。

## 2. 排序按钮当前值（真实漏译根因）

```html
<button aria-label="排序依据" data-e2eid="select-sort-by"
        id="headlessui-listbox-button-_r_c2_" aria-haspopup="listbox" aria-expanded="false">
  <span class="text-body-lg sm:text-body-md grow truncate text-left">Last Updated</span>
  <svg ...></svg>
</button>
```

→ `Last Updated` 就在**触发按钮的 span 里**，不在 `[id^="headlessui-listbox-options"]` 面板内。
  现有规则只钉了面板与 `div[role="listbox"].z-dropdown`，所以按钮值一直是英文。
→ 正确锚点：`[data-e2eid="select-sort-by"]`（同时 `[data-e2eid="select-sort-direction"]`、
  `[data-e2eid="select-mods-per-page"]`、`[data-e2eid="select-display"]` 同族）。
→ 时间范围按钮是 `button[aria-label="时间"]`，当前值 `所有时间`（已翻）。

## 3. 每页项数下拉 + Premium 推广卡

面板 `[id^="headlessui-listbox-options"]`，`role="listbox"`。
选项实页（已全部翻译，`每页 20 项` / `每页 40 项` / `每页 60 项` / `每页 80 项`），
即 `^([\d,]+)\s+items?$` 规则有效，锁定项也走同一条，**无需新增**。

Premium 卡（真实漏译，`md:block` 分支）：

```html
<div class="mt-1.5 hidden border-t border-stroke-weak px-3 pt-3.5 pb-1.5 md:block">
  <div class="flex items-center justify-between gap-x-4">
    <p class="text-heading-xs text-neutral-strong">
      <span>Get more</span><span class="block text-premium-strong">with Premium</span>
    </p>
    <img class="shrink-0 shrink-0 size-12" src=".../premium.svg">
  </div>
  <p class="text-body-sm text-translucent-moderate mt-2.5 mb-4">
    View more results for mods,<br> collections and media everywhere.
  </p>
  <a class="nxm-button nxm-button-sm nxm-button-secondary-filled-strong justify-self-start"
     href="https://www.nexusmods.com/premium"><span>Go Premium</span><svg ...></svg></a>
</div>
```

关键事实：
- `Get more` 与 `with Premium` 是**两个 span**（现词表只有 `Learn more` / `with premium`，小写 p，对不上）。
- 说明句含 `<br>`，文本节点被拆成 `View more results for mods,` + ` collections and media everywhere.`，
  现有整句 dict 命中不了 → 需 `rawPatterns` 分别匹配两个片段。
- `Go Premium` 是链接内 span，`href` 指向 `/premium`，**必须保留 href 与点击行为**。

## 4. 卡片分类元数据

`a[data-e2eid="mod-tile-category"]`，实页 `dir="ltr" lang="zh-Hans"` 且文本已是 `生活质量`
（说明该路径已被现有规则覆盖，v1.0.15 生效）。`href` 含 `?categoryName=Quality+of+life`，**href 不动**。

## 5. 其他已确认的实页固定 UI（已翻译，无需改动）

- 页头导航：`游戏` / `模组` / `合集` / `媒体` / `社区` / `支持` / `上传` / `搜索`
- 面包屑：`首页` / `模组`
- 筛选面板按钮：`收起筛选` / `分类` / `标签`
- 标签组：`包含` / `排除`
- 时间按钮：`所有时间`
- 卡片时间：`1 周前`、`2026年12月3日`
- 模态按钮：`Mod options`（`aria-label`，仍英文，属可补项）

## 6. 未取到（保持 v1.0.15 结论）

- Nexus 举报模态正文（需登录后点举报触发，本轮未做）
- 部分自定义排序菜单在特定社区下的变体
