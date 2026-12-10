# Thunderstore：从模组详情返回社区后停在「模组（不含 AI）」——根因与修复（v1.0.16）

症状（用户实测）：在雷电商城（Thunderstore）打开某个模组详情页，用页面面包屑或浏览器后退回到
社区列表 `/c/<slug>/`，列表按站点默认的第一档 **Mods (excluding AI) / 模组（不含 AI）** 展示，
而不是「全部」。汉化本身没有失效，失效的是「默认补 `section=all`」这条行为。

本文件记录取证链路、根因、修复与回归验证。所有命令均在本机执行，输出为实测。

---

## 1. 现象与影响面

- 受影响路径：`/c/<slug>/` 与 `/c/<slug>/p/<author>/`（社区列表、作者列表）。
- 不受影响：显式 `?section=<uuid>`、用户真实手选过的分区、包详情页与 `/packages`。
- 用户可见后果：返回社区后看到的是站点默认档位的子集列表（含 AI 生成内容被排除），
  与「默认 All」的产品承诺不一致；且不会自行恢复，需要手动点一次「全部」。

---

## 2. SSR 文档顺序（冷启动为什么曾经是对的）

`curl` 抓取 SSR HTML，统计关键节点在文档中的字节偏移：

```
$ curl -s https://thunderstore.io/c/gtfo/ -o ts-community.html -w '%{http_code} %{size_download}\n'
200 214840

$ node -e "…indexOf 各选择器…"
package-search__filters      26816
role=\"radiogroup\"           27403, 64582      ← 侧栏 + 抽屉，两组都在前面
package-search__results      84799
package-search__packages     84936
```

结论：SSR 冷启动时，两个分区单选组（`role="radiogroup"`）都排在列表外壳
（`.package-search__results` / `.package-search__packages`）**之前**。
因此「看到外壳却没有分区组」在冷启动语义下确实可以判定为「本页没有分区」。
这就是旧实现（v1.0.10 起）用 `sectionListingShellSeen()` 直接定论 `no-sections` 的依据，
在冷启动上一直是对的。

---

## 3. SPA 返回是分阶段渲染（缺陷真正发生的地方）

从模组详情返回社区走的是客户端路由，DOM 分阶段落地。用 headless Chrome 在真实站点上
对三条返回路径做时间采样（`repro-back-nav2.mjs`，采样间隔 50ms）：

| 返回方式 | t≈240ms | t≈390ms | 最终 URL |
|---|---|---|---|
| A 面包屑 `href="/c/gtfo/"` | `shell:true g:0` | `g:2`，选中 `模组（不含 AI）` | `/c/gtfo/` |
| B 浏览器后退（popstate） | `shell:true g:0` | `g:2`，选中 `模组（不含 AI）` | `/c/gtfo/` |
| C 冷启动详情页 → 面包屑 | `shell:true g:0` | `g:2`，选中 `模组（不含 AI）` | `/c/gtfo/` |

`g` = `document.querySelectorAll('[role="radiogroup"]').length`。

三条路径都出现同一个中间态：**外壳与卡片先到（~240ms），分区组后到（~390ms）**。
旧实现在 t≈240ms 就判 `no-sections` 并把结论写进 `decided`，此后再也不改写——
返回后的列表就永久停在站点默认档位。

> 为什么此前没被发现：`?section=all` 已经在 URL 上时，`stale`（canonical 不匹配）
> 分支会先返回，正好把误判挡住了。缺陷只在「head 的 canonical 已指向新路由」
> 且「中间态被 tick 抓到」时显形，所以 v1.0.15 的常规用例全绿。

---

## 4. 修复前的缺陷复现（对已发布产物）

用 jsdom 复刻同一时序，对 **已发布的 v1.0.15 产物** 与 **修复中的工作树** 各跑一遍，
脚本为参数化的 `tmp-repro-param.mjs`（先注入 `?section=all`，导航到详情，再 popstate
回 `/c/gtfo/`，先只渲染外壳，然后补上分区组）：

v1.0.15（`modsite-v115-final.user.js`）：

```
阶段A（仅外壳）: no-sections | reason: 本页没有分区组，不改
3. 返回社区    : no-sections | 新增导航: 0
RESULT: 返回时没有补 section=all  ← BUG 复现
```

当前工作树（`dist/mods-zh.user.js`）：

```
阶段A（仅外壳）: waiting | reason: 分区组可能还在渲染，继续等待
3. 返回社区    : applied   | 新增导航: 1
RESULT: 返回时补上了 section=all
```

同一份复现脚本、同一组时序，两个产物结论相反——这就是 before/after 证据。

---

## 5. 修复内容

`src/community-section.js`：

1. **`no-sections` 不再只看外壳**。新增 `SECTION_NO_SECTIONS_GRACE_MS`（默认 900ms，
   可被 `window.__MODS_ZH_SECTION_NO_SECTIONS_MS__` 覆盖）与
   `CommunitySectionState.shellSeenAt: Map<identity, number>`。
   判定条件变为：`document.readyState === 'complete'` **且** 外壳首次出现后已过确认窗口。
   中间态一律返回 `waiting`，**不写 `decided`**。
2. **遮挡只挂给「已知会错」的情形**。冷启动（`attempted === false`）与 `stale`
   （canonical 不匹配）立即挂遮挡；SPA 中间态等分区组出现、确认选中项不是 All 再挂，
   避免把本来就正确的内容藏起来。
3. **终态可重复读回**。`decided` 由 `Set<identity>` 改为
   `Map<identity, {section, reason, target}>`，新增 `sectionDecide()` 统一记录。
   原先 700ms 的 `watchUrl` tick 反复调用 `sectionAttempt`，命中 `decided` 后只回一个
   通用的 `done`，把 `no-sections` / `already-all` 这类结论覆盖掉；现在命中后原样回报
   当初记下的终态。`sectionStatus().decided` 相应改为 `Array.from(…keys())`。

`src/bootstrap.js` 无需改动：`watchUrl` tick 与 `pageshow`（bfcache）重置逻辑保持不变，
`pageshow` 同时重置 `attempted = false`，使 bfcache 恢复按冷启动处理。

---

## 6. 回归验证

新增用例（`test/community-section.test.mjs`）：

```
回归：从模组详情返回社区，分阶段渲染（外壳先到、分区组后到）仍补 section=all
```

用例起点为 `?section=all`，`pushState` 到详情页并渲染（`shell:false`），`popstate` 回社区；
断言：详情页判 `unsupported`；`pushState` 回 `/c/gtfo/` 且**只渲染外壳**时必须是 `waiting`
（不能是 `no-sections`）且不发起导航；补上分区组后恰好一次新导航，目标
`/c/gtfo/?section=all`。注释引用了本文件与 t≈240ms / t≈390ms 实测时刻。

另一条用例被改写并拆成两条，覆盖确认窗口的两个方向：

- `已经是 All / 显式分区：一开始就不遮挡（不会藏住正确状态）`
- `无分区组：确认窗口内不导航，窗口过后定论 no-sections 且解除遮挡`

时序断言的口径：`解析期判定不等 DCL/静默期` 原先用 120ms 作上限，单跑恒过、全量跑
（同进程已积累大量定时器）实测 134ms 会误报。上限改为 `SECTION_QUIET_MS` 本身（160ms）——
这条用例要证明的是「解析期不走 160ms 静默期」，不是「本机 jsdom 有多快」。

`npm run verify`：**250 passed / 0 failed**，退出码 0。

```
$ npm run verify
8 passed, 0 failed       ← 术语表/引擎硬编码/双态标签（含新增 ⑦）
24 passed, 0 failed      ← smoke
91 passed, 0 failed      ← browser（三站真实 DOM）
30 passed, 0 failed      ← mod.io
10 passed, 0 failed      ← Thunderstore 固定枚举
8 passed, 0 failed       ← Nexus 多游戏
40 passed, 0 failed      ← 社区默认分区 All（含本次 3 条新用例）
15 passed, 0 failed      ← 社区偏好
24 passed, 0 failed      ← 净化
verify exit=0
```

### 6.1 反证用例：证明这条回归断言有判别力

只写「中间态必须是 waiting」不能证明它挡住了真实缺陷——代码怎么写它就怎么过。
因此补了一条**反证**，把确认窗口压到 0（等价 v1.0.15 的旧判定），走同一条返回路径：

```
反证：确认窗口为 0（旧判定）时，返回社区的中间态会被误判 no-sections
```

它断言旧判定下 `status.section === 'no-sections'`，且**分区组随后到位也不再导航**——
这正是用户截图里「停在模组（不含 AI）」的等价状态。两条用例成对存在：
正例证明修复生效，反例证明缺陷可复现。

### 6.2 长轮询页面：`readyState` 不能当必要条件

code review N16：`document.readyState === 'complete'` 若被当作**必要**条件，
在长连接/长轮询页面上永远不成立，`no-sections` 定不了论，遮挡会一路挂到 15s 预算超时。
判定改为「确认窗口过完，且（加载完成 **或** 已等满三倍窗口）」：

```
长轮询页面（readyState 一直是 interactive）：确认窗口的三倍后仍要定论 no-sections
```

用例把 `document.readyState` 用 `Object.defineProperty` 钉在 `interactive`，
断言 `noSections: 200` 下 2.4s 内定论且解除遮挡。**反向验证**：把 `|| elapsed >= GRACE * 3`
去掉（退回必要条件），该用例报
`FAIL … 实际 waiting / 分区组可能还在渲染，继续等待`（39 passed, 1 failed）；
恢复后 40 passed / 0 failed。

`node --check` 通过；`git diff --check` 干净。

构建确定性（连续两次构建，同一工作树）：

```
build1=965a64043dd952cbc259edc38495550d662058da6ea97d97d4ae4fad4b4b4566
build2=965a64043dd952cbc259edc38495550d662058da6ea97d97d4ae4fad4b4b4566
size=429829
version=1.0.16
normalized=06b5c1d1d976848e4ea6570427ea5448faf3eb9e7a14c6c6694f3eefd6808aba
```

---

## 7. 未覆盖与残留

- 采样只覆盖 GTFO 社区与三条返回路径；其他社区的分区组数量不同（有的没有分区），
  但没有分区组的情形走的正是 `no-sections` 的确认窗口路径，已被单独用例覆盖。
- 确认窗口 900ms 是实测中间态（~240ms → ~390ms）的保守倍数；极慢设备上若分区组
  晚于 900ms 才到，仍会落到 `no-sections`。可用 `window.__MODS_ZH_SECTION_NO_SECTIONS_MS__`
  临时放大，真机长期观察后再决定是否调参。
- `no-sections` 的结论按 `identity`（`path|history.state.key`）缓存，浏览器前进/后退
  回到同一条历史条目不会重算；这是 v1.0.10 起的既有设计，本次未改。
- N16 的兜底是三倍窗口（默认 2700ms）。比这更慢的「外壳先到、分区组极晚」页面仍会被
  判成 no-sections；这是有意的取舍——无限等待会让遮挡一直挂着，比偶尔漏一次更难受。
- 确认窗口与兜底窗口都只按 `identity` 记账，同一路由的重复 tick 不会重置起点。
