# 取证：Thunderstore 作者 Manage Package 弹窗（2026-12）

本轮只翻「作者自己管理软件包」的固定 UI，不写入任何模组数据，不改动真实表单状态。

## 1. v2 生产前端（thunderstore.io 当前前端）

来源：包详情页 SSR 引用的 chunk `/assets/packageListing-CPND-PWj.js`（2026-12 抓取，公开资源）。
该 chunk 同时给出组件结构与全部字符串字面量：

```js
// 触发器（在 .package-listing__management 容器里）
<button><svg/>Manage Package</button>

// 弹窗：Radix Dialog
<Modal csSize="medium" titleContent="Manage Package">       → <div class="modal modal__content …" role="dialog">
                                                              → <h2 class="modal__title">Manage Package</h2>
  Body:
    <Alert variant="info">Changes might take several minutes to show publicly! Info shown below is always up to date.</Alert>
    <section class="manage-package__block">
      <p class="manage-package__label">Package status</p>
      <Tag variant={isDeprecated ? 'yellow' : 'green'}>{isDeprecated ? 'Deprecated' : 'Not deprecated'}</Tag>
    </section>
    <section class="manage-package__block">
      <p class="manage-package__label">Edit categories</p>
      <Multiselect placeholder={loading ? 'Loading categories…' : 'Select categories'} options={categoryOptions} value={selected} />
    </section>
    <section class="manage-package__block">
      <p class="manage-package__label">Listed</p>
      <p class="manage-package__description">Control if the package is listed on Thunderstore (in any community).</p>
      <Alert variant="danger">When you unlist the package, this page too will become unavailable.</Alert>
      <Button variant="danger">{isUnlisting ? 'Unlisting…' : confirming ? 'Confirm unlist' : 'Unlist'}</Button>
    </section>
  Footer:
    <button class="manage-package__deprecate-button">
      isToggling ? (isDeprecated ? 'Undeprecating…' : 'Deprecating…')
                 : confirming ? (isDeprecated ? 'Confirm undeprecate' : 'Confirm deprecate')
                              : (isDeprecated ? 'Undeprecate' : 'Deprecate')
    </button>
    hasCategoryChanges ? (isSaving ? 'Saving…' : 'Save changes') : <Button>Close</Button>
</Modal>
```

状态反馈（Toast，`addToast`，容器 `<div class="toast"><span class="toast__content">…`）：

- `Categories saved`
- `Package deprecated` / `Package undeprecated` / `Package unlisted`
- `Package approved` / `Package rejected`（审核流程复用同一个 Toast）

已弃用提示条（详情内容区，`.alert.alert--variant--warning`）：

> This package has been deprecated and may no longer be maintained. We recommend looking for an alternative.

分类枚举：多选项 label 是社区分类名（`Quality of Life`、`Libraries`、`Experimental` …），
与筛选侧栏、卡片徽标共用同一份服务端枚举，因此复用 `TS_ENUM_ZH`，不另写译文。

## 2. legacy 前端（上游公共 TS UI）

来源：`github.com/thunderstore-io/thunderstore` → `builder/src/components/PackageManagement/`
（`Modal.tsx` / `Panel.tsx` / `CategoriesSelect.tsx` / `Deprecation.tsx` / `PackageStatus.tsx`，公开仓库）：

```tsx
<div className="modal" role="dialog">            ← .modal > .modal-dialog > .modal-content
  <div className="modal-header"><div className="modal-title">Manage Package</div>
    <button className="close" aria-label="Close">×</button></div>
  <div className="modal-body">
    <div className="alert alert-primary">Changes might take several minutes to show publicly! …</div>
    <h6>Package Status</h6><PackageStatus/>        → "Deprecated" | "Active"
    <h6>Edit categories</h6><CategoriesSelect/>    → react-select 多选（label = 分类名）
    (SUBMITTING) <div className="alert alert-warning"><p>Saving...</p>
    (SUCCESS)    <div className="alert alert-success"><p>Changes saved successfully!</p>
  </div>
  <div className="modal-footer">
    <DeprecationForm/>                             → <input type="submit" value="deprecate|undeprecate|unlist" class="text-capitalize">
    <button className="btn btn-success">Save changes</button>
  </div>
</div>
<button className="btn btn-primary" aria-label="Manage Package"><span className="fa fa-cog"/> Manage Package</button>
```

## 3. 落地规则（`src/locals/thunderstore.js`）

| 规则 | 选择器 | 作用 |
| --- | --- | --- |
| 弹窗本体 | `.modal__content, .modal-content` + 标题锚点 `Manage Package` | 状态、分类、上架、弃用、保存、警告句 |
| 分类枚举 | 同上（同一锚点） | `dict: TS_ENUM_ZH`（已选 chip + 选项面板） |
| 管理入口 | `.package-listing__management` | 触发器、Review、两个 only-icon 管理入口的 aria-label |
| legacy 触发器 | `[aria-label="Manage Package"]` | legacy 按钮只有 aria-label，没有容器 |
| 已弃用提示 | `.package-listing__package-content-section .alert` | 提示条整句 |
| Toast | `.toast` | 六个状态句 |

锚点稳定性：标题本身会被本规则翻成「管理模组」，因此 `INCLUDE_TARGETS` 登记了
`['Manage Package', '管理模组']` 双态；`scopedIncludeHit` 先比对原文（`State.originals`），
再比对当前文本，所以首开、重开、二次扫描、站点原地改文案都不会丢锚点
（`test/browser.test.mjs`「标题已翻成…后锚点依然生效」用例）。

## 4. 口径与已知局限

- 弃用口径（协调者批准）：`Deprecate` = 「标记为已弃用」，`Undeprecate` = 「取消弃用标记」，
  与「下架（Unlist）」严格区分；`Deprecated` 仍是「已弃用」。
- 分类多选里的选项是站点分类枚举，不是 UGC；README、描述正文、卡片标题、作者名一律不动。
- 本轮采集的 bundle 里没有 `Update` / `Updating…` 字样（grep 结果为 0），
  按截图口径预置在弹窗作用域内（`Update` / `Updating…` / `Updating...`），不会外溢到页面其他位置。
- legacy 三个 `<input type="submit" value="deprecate">` 的可见文字来自 value + CSS `text-capitalize`；
  引擎只翻文本节点与 `placeholder`/`aria-label`/`title`，不碰 `input.value`，因此这三个按钮保持英文
  （已有用例锁死 `value` 不被改写）。要覆盖它们需要放开 value 属性，会误伤用户输入，本轮不做。
