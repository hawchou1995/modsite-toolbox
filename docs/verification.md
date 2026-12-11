# 验证记录

本文件记录 v1.0.0 首发、v1.0.1 GTFO 截图补漏与 v1.0.2 上传/详情补全的验证证据；没验证的如实写在这里。

## 1. 词条取证（真实页面，2026-10-20）

| 站点 | 页面 | 方式 | 落盘 |
| --- | --- | --- | --- |
| Thunderstore | `/`、`/communities/`、`/c/lethal-company/`、`/c/lethal-company/p/BepInEx/BepInExPack/`、`/c/gtfo/` | Anysearch 页面抽取 + HawChow 提供的 GTFO 已登录页截图交叉核对 | `docs/evidence/thunderstore.txt` |
| Nexus Mods | `/skyrimspecialedition/mods/266`（模组详情页）、`/games/skyrimspecialedition/mods`（浏览页） | Chromium 实机 DOM 读取（`innerText` + `placeholder` / `aria-label` 原值） | `docs/evidence/nexus.txt` |

Nexus 站点在抓取时经过 Cloudflare 校验，验证通过后取到的是 **2026 版新前端**页面（导航为 `GAMES / MODS / MOD UPDATES / COLLECTIONS / MEDIA / COMMUNITY / SUPPORT`）。旧版路径 `/<game>/mods/<id>` 仍可访问，字典对两套页面共用的文案一并覆盖，页型判定对两种 URL 都识别为 `mod`。

## 2. 词条覆盖率

```
$ npm run coverage
站点     : thunderstore   快照行数 : 203  命中 : 203 (100.0%)  未命中 : 0
站点     : nexus          快照行数 : 230  命中 : 230 (100.0%)  未命中 : 0
```

覆盖率的计算口径与运行期一致：跳过已是中文的行、跳过纯数字行，其余逐条走「精确字典 → 正则组」。任何一条未命中都会让命令 `exit 1`，所以在 CI 里它就是一道门禁。

## 3. 自动化测试

```
$ npm test
最小 DOM（test/smoke.test.mjs）：15 条，全通过
jsdom（test/browser.test.mjs）： 9 条，全通过
```

覆盖的行为：

| 项 | smoke | jsdom |
| --- | --- | --- |
| 词条总数 / 跨页型同键译法冲突 / 译文等于原文 | ✅ | |
| 字典命中（导航、分类、按钮、标签页） | ✅ | ✅ |
| 正则 / 上下文计数（结果计数、相对时间、两种日期、`Required (N)`、`Go to page N`） | ✅ | ✅ |
| UGC 区域保持原文（`.package-description`、`.mod-description`） | ✅ | ✅ |
| Cookiebot 弹窗整棵子树跳过 | ✅ | |
| 属性翻译（`placeholder` / `aria-label`） | ✅ | ✅ |
| 动态插入节点被 MutationObserver 接管 | | ✅ |
| 统计文案拆在 `<strong>` 与普通文本节点间仍能翻译，且保留数字加粗结构 | | ✅ |
| `by` 静态前缀翻译为“作者”，作者名链接保持原文 | | ✅ |
| 开关关闭后逐字还原原文 | ✅ | ✅ |
| 页型判定（`mod` / `browse` / `package`） | | ✅ |

jsdom 跑的是**同一份 `dist/mods-zh.user.js`**，不是源码 —— 产物本身被测到，构建管线断裂会被抓到。

## 4. 未验证 / 未覆盖（明确留口）

1. **未在真实浏览器里对线上页面注入本脚本人肉验收。** 计划用 PI 内置浏览器 + 油猴装载实测，但本轮执行时浏览器面板不可见（`Browser view did not become visible`），`bsk` 守护进程也无法在本机常驻（`os error 5`，Job Object 限制），因此退回到 jsdom 集成测试 + 覆盖率体检。**首次安装后建议人工看一眼**：Thunderstore 社区页、Nexus 模组详情页各扫一遍，缺词按 README 的流程补。
2. **`next.nexusmods.com`（Beta 前端）未纳入**：DOM 仍在变，暂不覆盖。
3. **Thunderstore 旧站（Legacy）未纳入**。
4. **登录态页面未取证**：上传包页（`/package/create/`）与 Nexus 账号页（`users.nexusmods.com`）的词条按页面语义编写，属**未取证补充**，数量 20 条以内（`upload` 5 条、`account` 9 条及少量 global），命中与否取决于真实文案，不影响其余 300+ 条已验证词条。
5. **Cookiebot 弹窗刻意不翻**：第三方组件，自带多语言且节点量巨大，翻了收益低、风险高。

## 5. 复现方式

```bash
git clone https://github.com/hawchou1995/mods-zh
cd mods-zh
npm install
npm run verify
```

## 6. v1.0.0 首发线上验收（历史记录）

| 项 | 首发结果 |
| --- | --- |
| GitHub 仓库 | https://github.com/hawchou1995/mods-zh （PUBLIC，默认分支 main） |
| raw 产物 | HTTP 200，39473 字节 |
| Greasyfork | https://greasyfork.org/zh-CN/scripts/601176 ，版本 1.0.0 |
| 首发代码回抓 | 1010 行；除 Greasyfork 重写 `@downloadURL` / `@updateURL` 外，其余与本地一致 |

## 7. v1.0.1 截图补漏与本地验收

依据 `https://thunderstore.io/c/gtfo/` 页面抽取与用户提供的已登录 GTFO 截图，补齐：`Developers`、`Switch to legacy`、`Get Manager`、`Upload`、`Teams`、`Log Out`、`Search Mods...`、`Last updated`，以及 GTFO 分类 `Client Mods` / `Dev Tools` / `Rundown Mods` / `Rundowns`。已存在的 `Settings`、`Sections`、`All`、`Libraries`、`Modpacks`、`Other filters`、`Deprecated`、`Pinned` 保持原词条。

截图里的 `1-20 of 868 results` 实际由加粗数字与普通文本节点拼成，整句正则单独匹配不到；v1.0.1 在完整计数容器确认匹配后，只改 `of` / `results` 文本节点，保留数字加粗结构。作者行只翻静态 `by` 前缀，作者名链接与模组描述仍原样。

- `npm run verify`：15 条 smoke、7 条 jsdom 全过；Thunderstore 91/91、Nexus 230/230 覆盖。
- README 和 userscript `@description` 加入青橘反馈链接 `https://qingju.me/`。
- 脚本介绍页已回读到该链接；当前显示版本 1.0.1，版本历史页包含 1.0.1。

## 8. v1.0.1 线上产物验收

| 项 | 结果 |
| --- | --- |
| GitHub raw | HTTP 200，42496 字节，SHA-256 `EA91B595493359767ECA3C1506F80956FD31E9E95D5377170F769A4447052A1F`；与本地产物一致 |
| Greasyfork 版本历史 | `1.0.1` 命中 |
| Greasyfork CDN | 42560 字节，版本 `1.0.1`，介绍含 `https://qingju.me/`；忽略站点重写的两条更新 URL 后，与本地产物逐行一致 |
| Greasyfork CDN SHA-256 | `69AE151610138D7F656B34A4FFCBCEF41AE51820B6F3D4085792C877FFB5C9AE`；比本地产物多的 64 字节来自 `@downloadURL` / `@updateURL` 的站点重写 |

更新通过已登录浏览器在既有脚本 `/zh-CN/scripts/601176/versions/new` 提交，走 `code_upload` 上传源码；更新说明为 v1.0.1，不新建脚本。

## 9. v1.0.2 上传页与 Required 漏译修复

- `/package/create/` 原始 DOM 取证覆盖帮助说明、三段内联链接、上传区、10GB 限制、Team/Communities/Categories 区块、NSFW 说明、No/Yes、Reset/Submit、占位符、ARIA 标签与页脚导航。
- 详情页源 HTML 的标签实际是 `Required (<!-- -->0<!-- -->)`：React 注释把标签、计数和括号拆成独立文本节点，导致整句正则和单词字典都可能漏掉。v1.0.2 在完整 `Required (N)` 容器匹配后改标签和括号，保留数字节点；`/required` 空态文案也一并翻译。
- `lookup()` 改为先查精确白名单、再对未知长文本应用长度门。已验证精确的 NSFW 帮助文案和页脚说明会翻译，未收录长句仍保持原文。
- `npm run verify`：15 条 smoke + 9 条 jsdom 全过；覆盖率 Thunderstore 203/203、Nexus 230/230。
- v1.0.2 已发布到既有 Greasyfork 脚本 601176；更新通过已登录浏览器在 `/zh-CN/scripts/601176/versions/new` 提交 `code_upload`，非新建脚本。线上回抓结果：
  - GitHub 代码提交：`d1bca55437c96275d8d84788e43bd3623d07e076`；raw 产物 HTTP 200 / 50322 B / SHA-256 `0EE17920EA2F5E7CD54068385EDDFE7E715472829EA69BC4ABBC6956655B5AFD`。
  - Greasyfork 版本历史命中 `1.0.2`，更新说明已显示；脚本页显示 1.0.2 且介绍包含 `https://qingju.me/`。
  - Greasyfork CDN 50386 B / SHA-256 `FC6813098546044DF3153ECF041D1CB43DDE3B4F38B721BFA6C5FACF13CACCE2`；移除 Greasyfork 自动改写的 `@downloadURL` / `@updateURL` 后，与本地源码逐行一致。

## 10. 实时动态筛选与分段结果计数补全（2026-10-20）

- 在真实浏览器检查 `https://thunderstore.io/c/lethal-company/` 与 `https://thunderstore.io/c/gtfo/`：展开 Filters 并打开排序菜单，核对 Lethal Company 分类、GTFO 分类、分页控件及 ARIA 标签。抓取的 UI-only 快照：`docs/evidence/thunderstore-dynamic.txt`。
- 新发现的词条补入全局/社区词典：`Close`、`Next`、`Pagination`、大小写不同的 `Last Updated`、`Card layout`、`Content width`、`Newest`、`Most downloaded`、`Top rated`。原有 `Asset Replacements`、`APIs & Libraries` 及 GTFO 分类词条已覆盖。
- 真实列表 DOM 为 `<p class="package-count"><b>1-20 </b>&nbsp;of&nbsp;<b>868</b>&nbsp;result<!-- -->s</p>`。引擎此前虽能匹配完整容器，却漏掉 React 注释拆开的 `result` / `s`，并保留范围数字后的空格；现改为输出 `1-20，共 868 条结果`，关闭中文化后精确恢复原始节点。
- 新增 jsdom 动态面板与计数回归；`npm run verify`：15 条 smoke、11 条 jsdom 全通过；Thunderstore 原快照 203/203、新增动态快照 54/54、Nexus 230/230。
- 2026-10-20 的未登录公开浏览器访问曾跳转登录页；2026-10-21 续测时用 bsk 登录 profile 打开上传页，完整结果见第11节。v1.0.2 的早期未登录限制已由后续实测补齐。
- 第10节编写时的二次补丁仍在本地，仓库发布版为 v1.0.2；后续发版状态见第11节。

## 11. bsk 登录态上传页动态控件与 ZIP 校验补全（2026-10-21）

- bsk `status --json` 确认 Chrome 扩展在线。曾列出一个 Thunderstore 用户标签，但借用时返回 `No tab with id`，随后列表中该标签消失；未伪称成功借用。改在同一已登录 Chrome profile 的 bsk Agent 标签打开 `https://thunderstore.io/package/create/`；页面 GET HTTP 200、标题 `Upload package | Thunderstore`，`/api/experimental/current-user/` 返回 HTTP 200。
- 从同源原始 HTML 读取确认静态英文；页面另有翻译扩展改写可见文字，因此精确动态原文以 HTTP 200 的 `upload-B0mDWrXl.js` 字符串为准。
- 实际展开 Team、Communities 与分类控件；GTFO 分类选择器显示 `Select categories`。未选分类。用 scratch 中仅含文本条目的临时 ZIP 在 bsk 表单触发客户端本地校验，实测缺少 `manifest.json`、`icon.png`、`README.md` 和 BepInEx / Assembly-CSharp / DLL 数量提示；`Submit` 始终禁用。
- bsk 网络增量只有静态 JS、页面与社区数据 GET，没有文件上传或包提交请求。未选择最终 Submit，未产生线上提交。
- ZIP 校验提示、上传进度/错误状态与成功摘要文案已补全；结果计数兼容 singular/plural，React 尾缀清理不误增计数，成功摘要全角冒号在分段 DOM 中正确处理。动态错误详情统一本地化，所有长文本模式由 smoke 门禁确认完整锚定。
- `docs/evidence/thunderstore-dynamic.txt` 保存 UI-only 快照和 bundle 字面文案；未触发的网络失败、提交后校验提示标注为源码已核对、未手动触发。
- 最终发布前验证：`npm run verify`，16 条 smoke、12 条 jsdom 全过；Thunderstore 原快照 203/203、新增动态与上传校验快照 100/100、Nexus 230/230。构建产物 58,947 B / 1,338 行，版本 `1.0.3`；GitHub 与 GreasyFork 推送待进行。

## 12. 作者列表页（/c/<社区>/p/<作者>/）固定 UI 漏翻修复（2026-10-26）

用户截图：Thunderstore 在 GTFO 中按作者 `Kaldea` + 弃用筛选后，页头 `Mods uploaded by Kaldea`、左侧筛选器（`Sections`/`All`/`Client Mods`/`Dev Tools`/`Libraries`/`Modpacks`/`Rundown Mods`/`Rundowns`/`Other filters`/`Deprecated`/`NSFW`）、展示控件下拉（`Cards`/`Grid`/`List` 与 `View`/`Compact`/`Wide`）以及卡片上的 `Deprecated` 徽标与 `Client Mods` 标签仍是英文，而 `Categories`、搜索、`Last updated` 等已翻译。

- **真实路由与取证**：`curl` 直取 `https://thunderstore.io/c/gtfo/p/Kaldea/?deprecated=true` 返回 HTTP 200，标题 `Mods uploaded by Kaldea | Thunderstore - The GTFO Mod Database`，页头 DOM 为 `<h1 class="… page-header__heading">Mods uploaded by <!-- -->Kaldea</h1>`（React 注释把前缀与作者名拆成两个文本节点）。展示控件是 Radix 菜单，点开才把 `display-controls__menu` 挂到 `body`；菜单文案取自同源 `assets/PackageSearch-*.js` 常量（`header:"Cards"`/`"View"`，选项 `Grid`/`List`、`Compact`/`Wide`）。快照落盘 `docs/evidence/thunderstore-author.txt`（28 行，UI-only）。
- **根因**：`src/locals/thunderstore.js` 的 `detect(path)` 只认 `/c/<社区>/` 与 `/c/<社区>/p/<作者>/<包名>`；作者列表页 `/c/<社区>/p/<作者>/` 落到 `global` 页型，于是只装配 global 词条。截图里已翻译的 `Categories`、`Search`、`Last updated` 恰好在 global 组，而 `Sections`/`All`/GTFO 分类/`Other filters`/`Deprecated`/`NSFW`/`Pinned`/`Card layout`/`Content width` 都在 community 组，于是整组缺席；`Cards`/`Grid`/`List`/`View`/`Compact`/`Wide` 与页头 `Mods uploaded by` 此前根本没有词条。
- **修复**：新增页型 `author`，并在站点对象声明 `alias: { author: 'community' }`；`engine.js` 的 `buildDict()` 支持 `alias`（先铺共享页型再铺本页型），无需复制整组词条。补词条 `Cards`/`Grid`/`List`/`View`/`Compact`/`Wide`（community 组）、`Mods uploaded by`（author 组）、搜索框 `aria-label` 的 `Search mods`；页头用完整锚定正则 `/^Mods uploaded by (.+)$/` 覆盖“单文本节点”形态，作者名始终保留原文。UGC 守卫补 `[class*="card-package__title"]`：模组名即使与界面词条同串（如模组就叫 `Libraries`）也不翻译。
- **回归测试**（本轮快照，第 13 节又加了 5 条）：修复前 smoke 18/1 失败、jsdom 24/3 失败（`page` 判成 `global`、`Cards` 未翻译、关闭后未还原），修复后 smoke 19 条、jsdom 27 条全通过。新增用例覆盖作者列表页固定 UI、弃用筛选已启用状态、下拉菜单动态挂载 + 关闭重开、卡片徽标/分类标签、作者名两个不同取值（`Kaldea`/`ebkr`）与模组名/描述/输入值保持原文、关闭中文化逐字还原。
- `npm run verify`：19 条 smoke + 27 条 jsdom 全过；覆盖率（当时 `tools/coverage.mjs` 只有“全部分组并集”口径）Thunderstore 203/203、动态 100/100、作者列表页 28/28、Nexus 230/230 与 210/210。**注意：并集口径的 28/28 不能证明 author 路由真的命中**，第 13 节已改为 `--page author` 页型门禁。产物 `dist/mods-zh.user.js` 75,094 B / 1,705 行，版本仍为 `1.0.4`（未升版本、未发布）。
- **未验证**：本轮未在真实浏览器里注入脚本验收（仅用 curl 取服务端 SSR HTML 与同源 bundle 文本、jsdom 复现真实 DOM 结构）；Radix 菜单的真实挂载点由 bundle 源码确定，测试用同结构节点模拟。

## 13. Code Review 修复：作者名保护、属性原文、空态补译、覆盖率口径（2026-10-26）

上一轮（第 12 节）作者页 alias 修好了漏翻，但 alias 引入 community 组后带来新回归；本轮按 Code Review 的四条实证问题修复。

- **A 作者名被当界面词条翻译**。真实 `https://thunderstore.io/c/riskofrain2/p/Misc/`（HTTP 200）的页头是 `<h1 class="… page-header__heading">Mods uploaded by <!-- -->Misc</h1>`，面包屑末段是非链接 `<span class="breadcrumbs__segment">…<span class="breadcrumbs__item-label">Misc</span></span>`。作者名 `Misc`/`Tools`/`All` 与社区组词条同串，整节点查表会变成“杂项”“工具”“全部”。修复：站点对象新增 `namePrefixes` 规则，引擎新增 `translateHeaderNamePrefix()`——**只替换页头里的前缀片段**，同一页头其余文本节点进 `State.protectedNodes` 整节点跳过（`translateTextNode()` 首行拦截），单文本节点形态只替换前缀、名称原字节保留；面包屑末段用 `span.breadcrumbs__segment` 整棵跳过（固定项 `Communities` 是 `<a>`，不受影响）。**注意：这条当时写进了全局 `ignore`，属于本条修复的过度收窄，已在第 15 节按页型收窄并补回归。**作者页仍整体翻译固定 UI，未做整页忽略。反向也验证过：Lethal Company 社区页的分类 `Misc`/`Tools` 照常翻成“杂项”“工具”。
- **B 同一元素多个属性的原文互相覆盖**。真实 `#searchInput` 同时有 `placeholder="Search Mods..."` 与 `aria-label="Search mods"`，旧实现 `State.originals` 按元素只存一个字符串，关闭后两属性都还原成 `Search Mods...`。修复：新增 `State.attrOriginals`（元素 → `{ 属性名: 原文 }`），`translateAttributes()` 逐属性记录，`restoreAll()` 逐属性还原；`onLocationChange()` 与菜单「重新扫描」一并重置。输入值与文本节点还原逻辑不变。
- **C 两种页头形态译法不一致**。拆节点形态输出「上传者 Kaldea」，单文本节点形态原为「Kaldea 上传的模组」。统一为「上传者 <名称>」，两条路径（`translateHeaderNamePrefix` 与 `^Mods uploaded by (.+)$` 正则）都只前置固定词，名称原字节返回；正则改用函数式替换，名称里的 `$` 不会被当成替换语法。
- **D 空态未翻译**。真实 `/c/riskofrain2/p/Misc/` 的空态为 `<p class="package-count">No results</p>` + `<span class="empty-state__title">It's empty in here</span>` + `<span class="empty-state__message">Team Misc hasn't uploaded any mods for this community yet.</span>`。补 `No results`、`It's empty in here`、`No results found`、`Clear all filters`、`Be the first to upload a mod!`、`Make sure all keywords are spelled correctly or try different search parameters.`（community 组，author 页经 alias 复用），团队提示走完整锚定正则 `^Team (.+) hasn['’]t uploaded any mods for this community yet\.$` → 「团队 <名称> 还没有为该社区上传任何模组。」，只换模板文字、团队名原样，未做全站无界替换。
- **E 覆盖率口径**。`tools/coverage.mjs` 原来把所有分组取并集，作者快照 28/28 不能证明 author 路由真的命中。现新增可选 `--page <页型>`：只装配运行期会加载的 `global + alias 共享页型 + 本页型`，`package.json` 的作者快照改为 `--page author` 门禁；默认（无参数）仍是并集口径，供找缺口用，工具未重构。真正端到端仍由 jsdom 集成测试保证：用例以 `https://thunderstore.io/c/riskofrain2/p/Misc/`、`https://thunderstore.io/c/gtfo/p/Kaldea/` 启动产物并断言 `__MODS_ZH__.page === 'author'` 与具体译文。
- **修复前负向记录**（先加测试后改代码，原始摘要）：jsdom `27 passed, 5 failed`，失败为 `上传者 杂项 !== 上传者 Misc`、`上传者 工具 !== 上传者 Tools`、`No results !== 没有结果`、`aria-label 还原成 'Search Mods...'`、SPA 切到作者页后标题仍被改写。
- **修复后**：`npm run verify` rc=0 —— smoke 19 条、jsdom 32 条全过；覆盖率 Thunderstore 203/203、动态 100/100、作者页 35/35（`--page author` 页型门禁）、Nexus 230/230 与 210/210；产物 80,636 B / 1,794 行，版本仍 `1.0.4`。
- **真实 SSR 复测**（curl HTTP 200 + jsdom 跑产物，非浏览器注入）：`/c/riskofrain2/p/Misc/` → 页型 `author`、h1「上传者 Misc」、面包屑 `["社区","Risk of Rain 2","Misc"]`、侧栏「分区/全部/模组/整合包」、`没有结果`、`空空如也`、`团队 Misc 还没有为该社区上传任何模组。`；`/p/Tools/`、`/p/All/` 同样保留名称；`/c/gtfo/p/Kaldea/` 与 `?deprecated=true` 维持上一轮结果且卡片标题/描述未变；`/c/lethal-company/` 分类 `Misc`→`杂项`；包详情页面包屑保留包名 `BepInExPack_GTFO`。**仍未在真实浏览器里注入脚本验收**。

## 14. 单结果计数（无区间）漏翻补齐（2026-10-26）

第 13 节复核真实作者页时发现：`/c/gtfo/p/Kaldea/` 只有 1 个结果时，计数仍是英文 `1 of 1 result` —— 这正是用户要求的“筛选后界面”漏翻，本轮补齐。

- **真实 DOM 结构**（curl HTTP 200，页面顶部与底部分页各一处，无 React 注释）：
  `<p class="package-count"><b>1 </b>\u00a0of\u00a0<b>1</b>\u00a0result</p>`。数字在 `<b>` 里且第一个 `<b>` 带尾随空格，`of` 与 `result` 各自是含不换行空格的独立文本节点，因此整句正则匹配不到、必须走分段计数处理器。
- **缺口根因**：`src/engine.js` 的 `translateSplitResultCounter()` 里 `resultRe` 原为强制区间 `^[\d,]+\s*-\s*[\d,]+ of [\d,]+ results?$`；页面总数为 1（或末页正好只剩 1 项）时 Thunderstore 的 PackageSearch 不输出 `-` 区间，于是整个计数容器不匹配，`of` / `result` 原样保留。单文本节点形态也缺词条，只剩 `^([\d,]+) results?$`（无 `of`）能命中。
- **最小修复**：`resultRe` 的区间段改为可选 `^[\d,]+(?:\s*-\s*[\d,]+)? of [\d,]+ results?$`；`of` 之前数字节点的尾随空格裁剪同样放宽到无区间形态（否则输出 `1 ，共 1 条结果`）；`patterns` 增补 `^([\d,]+|[\d,]+-[\d,]+) of (\d[\d,]*) results?$` 中无区间的一条 `^(\d[\d,]*) of (\d[\d,]*) results?$` → `$1，共 $2 条结果`（单文本节点形态）。数字原样保留，`result`/`results` 与拆开的 `s` 尾缀沿用原逻辑，未做任何无界替换。
- **回归**：先加测试跑负向 —— jsdom `32 passed, 1 failed`（`'1  of 1 result' !== '1，共 1 条结果'`）、smoke `18 passed, 1 failed`；修复后 jsdom 33 条、smoke 19 条全过。新用例覆盖 `<b>` 拆分 + 单文本 + 不换行空格差异、`1 of 1 result`/`21 of 21 results`/`1-3 of 3 results`、数字节点与加粗结构保留、关闭后逐字还原（含 `<b>` 尾随空格与 nbsp）、再开启、MutationObserver 动态插入；并断言用户描述里恰好是 `1 of 1 result` 时保持原文。
- **真实 SSR 复测**：`/c/gtfo/p/Kaldea/` 两处计数 → `1，共 1 条结果`，关闭后逐字回到 `1 \u00a0of\u00a01\u00a0result`，再开启复原，卡片标题/描述/作者与面包屑名称未变；`?deprecated=true` → `1-3，共 3 条结果`；`/c/gtfo/` → `1-20，共 887 条结果`；`/c/lethal-company/` → `1-20，共 19677 条结果`；`/c/riskofrain2/p/Misc/` → `没有结果`，均无回归。
- **验证**：`npm run verify` rc=0 —— smoke 19 条、jsdom 33 条全过；覆盖率 Thunderstore 203/203、动态 100/100、作者页 37/37（`--page author` 页型门禁）、Nexus 230/230 与 210/210；产物 80,948 B / 1,797 行，版本仍 `1.0.4`（未升版本、未发布）。

## 15. 面包屑保护过度收窄的回归修复（2026-10-26，独立定点复验）

第 13 节把 `span.breadcrumbs__segment` 写进了**全局** `ignore`。这个 class 同时承载两类内容：

| 页型 | 末段内容 | 期望 |
| --- | --- | --- |
| `author` `/c/<社区>/p/<作者>/` | 作者名（如 `Misc`/`Kaldea`） | 保持原文 |
| `package` `/c/<社区>/p/<作者>/<包名>/`（含 `/changelog/`、`/required/`） | 包名 | 保持原文 |
| `community` `/c/<社区>/` | 社区/游戏名 | 保持原文 |
| `communities` `/communities/` | 固定 UI `Communities` | **翻译成“社区”** |
| `upload` `/package/create/` | 固定 UI `Upload` | **翻译成“上传”** |
| `global` `/tools/markdown-preview/`、`/tools/manifest-v1-validator/` | 固定 UI `Markdown Preview` / `Manifest Validator` | **翻译成“Markdown 预览”/“清单校验器”** |

- **回归事实**（真实 SSR + HEAD/工作树对照，`git rev-parse HEAD = a7b7cb6`）：`/communities/` 面包屑由 `社区` 退回 `Communities`；`/package/create/` 由 `上传` 退回 `Upload`；`/tools/markdown-preview/` 由 `Markdown 预览` 退回 `Markdown Preview`；`/tools/manifest-v1-validator/` 由 `清单校验器` 退回 `Manifest Validator`。四页 h1 仍被翻译，只有面包屑退回——正是“全局 ignore 误伤固定 UI”的特征。
- **修复（按页型收窄，仍保留名称保护）**：站点对象新增 `ignorePages: { author, package, community: 'span.breadcrumbs__segment' }`；`src/engine.js` 的 `buildDict()` 改为 `State.ignoreSelector = [site.ignore, site.ignorePages[page]].filter(Boolean).join(',')`——与 `alias` 同为**按页型装配、换页型时重建**，既不漏配也不残留；全局 `ignore` 不再包含该选择器。页型边界经实站核对：`/c/<社区>/packages/` 返回 404（`community` 页型只有 `/c/<社区>/`），包子页 `/changelog/`、`/required/` 末段仍是包名，因此三类名称页型的保护无副作用。
- **回归测试（先负后正）**：新增 3 条 jsdom 用例 —— ①四个固定 UI 页（真实面包屑结构：Home `<a>` + 非链接 `span.breadcrumbs__segment`）面包屑与页头都要翻译、关闭后逐字还原、再开启复原；②名称保护不下降（包名 `Tools`、社区名 `Tools` 与界面词条同串时末段保持原文，同时详情页 `Changelog`→`更新日志` 照常）；③SPA 转换页型 `community → communities → author` 时保护随页型撤销/装配（社区总览末段要翻、作者名要保留）。负向记录：jsdom `34 passed, 2 failed`（`'Communities' !== '社区'` 与 SPA 后仍 `Communities`）；修复后 jsdom **36 passed / 0 failed**、smoke 19 passed / 0 failed。
- **真实 SSR 复测（10 个已抓页面，jsdom 跑产物）**：四个固定 UI 页面包屑恢复为 `社区`/`上传`/`Markdown 预览`/`清单校验器`，与 HEAD 逐项一致；作者页 `["社区","GTFO","Kaldea"]`、`["社区","Risk of Rain 2","Misc"]` 与 h1「上传者 …」不变；包详情（含 `/changelog/`、`/required/`）`["社区","GTFO","BepInExPack_GTFO"]` 且 `详情/必需依赖（0）/Wiki/更新日志` 照常；社区页 `["社区","GTFO"]`。全部页面“关闭 → 再开启”后与首次翻译结果逐字一致。
- **验证**：`npm run verify` rc=0 —— smoke 19 条 + jsdom 36 条全过；覆盖率不变（Thunderstore 203/203、动态 100/100、作者页 37/37 `--page author`、Nexus 230/230 与 210/210）；产物 82,136 B / 1,812 行，版本仍 `1.0.4`（未提交、未推送、未升版本、未发布）。

## 16. Nexus 浏览页（7 Days To Die）筛选分类、时间范围、页头固定 UI 漏翻修复（2026-10-27）

用户反馈 Nexus 仍有固定 UI 漏翻并附 `/games/7daystodie/mods`（endorsements + 28 天时间范围）截图。本轮新增证据快照 `docs/evidence/nexus-browse-2026-10-27.txt`。

- **取证（三路交叉，互不替代）**：
  1. **生产 JS chunk 原文**（实机页面内抓 40 个 `/_next/static` chunk，0 失败）：时间范围枚举 `All time` / `24 Hours` / `7 Days` / `14 Days` / `28 Days` / `1 Year`；页大小 `20 Items` / `40 Items` / `60 Items` / `80 Items`（**大写 I**）；chip 模板 `` `Time range: ${label}` ``（含 `custom` 兜底）；`Clear all`（`data-e2eid="remove-all-filters"`）；会员横幅两个子节点 `<span class="font-semibold …">Try Premium free</span>` + `" - unlock faster downloads & 1-click installs"`；CTA `Start free trial`。
  2. **SSR 原始 HTML**（页内同源 `fetch('/games/7daystodie/mods')`，124,566 B，无第三方翻译污染）：页头 `<h1 class="text-heading-md …"><span class="line-clamp-2 break-words">7 Days To Die mods</span></h1>`；`skyrimspecialedition/mods` 同构（`Skyrim Special Edition mods`）。
  3. **实机 DOM**（bsk Agent Window，真实 Chrome）：分类名与计数是**两个相邻 span**（`label > p > span.truncate` + `span.text-neutral-subdued`，计数形如 `(269)`）；卡片分类元数据是 `a[data-e2eid="mod-tile-category"]`，`href` 同时含 `/games/` 与 `?categoryName=`；时间范围是 HeadlessUI **Popover**（面板 `[id^="headlessui-popover-panel"]`，日期输入 `placeholder="From"/"To"`，另有 `From date` / `To date` 的 sr-only 文本与 `Go` 按钮）；chip 是 `button[data-e2eid^="remove-filter-time-range-"]`。
- **根因（三条，均由现场 DOM 与仓库代码证明，非推测）**：
  1. 计数正则 `^(.+) \(([\d,]+)\)$` 只认「同一文本节点」，实机却是「分类名 span + 计数 span」两个节点；分类名单独查表时又不在浏览页词库里 → `Avatars / Cheats / Creatures / Environment / Items - Food / Items and Loot / Maps / Prefabs / Quests / Vehicles / XML Edits / Zombies` 全部保持英文。
  2. `ignore` 里的 `[href*="/games/"]` 把卡片分类链接 `a[data-e2eid="mod-tile-category"]` 一并吞掉（其 `href` 同时含 `/games/` 与 `?categoryName=`）→ 卡片上的分类值（`Vehicles` / `Items and Loot` …）翻不出来。
  3. 页大小正则写成小写 `^([\d,]+) items$`，站点实际是 `20 Items`；时间范围枚举、`From`/`To`（此前只存在于 `news` 分组）、`Clear all`、chip 文案、横幅整句、`Start free trial` 既无词条也无规则。页头 `7 Days To Die mods` 同理（原注释也承认没处理）。
- **修复**：
  - `src/engine.js` 新增**上下文规则**能力：`buildScopedRules()`（按页型装配 `site.scoped`）+ `lookupScoped()`（`closest(rule.selector)` 判定，命中即停，结果不进全局缓存；文本节点与 `placeholder`/`aria-label`/`title` 属性都走同一入口）。
  - `src/locals/nexus.js` 用 5 条 `scoped` 规则（全部 `pages: ['browse']`）覆盖：分类筛选与卡片分类（含同节点计数形态 `Avatars (10)`）、时间 Popover（枚举 + `From/To` + `From date/To date` + `Go`）、选择器当前值（`[class~="group/select"]`）、chip 与 `Clear all`、页头固定 `mods` 后缀（`^(.+?) mods$` → `$1 模组`，游戏名原样）。
  - `ignore`：`[href*="/games/"]` 收窄为 `[href*="/games/"]:not([data-e2eid="mod-tile-category"])`；补 2026 新前端 UGC 守卫 `[data-e2eid="mod-tile-title"]` / `[data-e2eid="mod-tile-summary"]` / `[data-e2eid="user-link"]`。
  - 页大小正则改 `^([\d,]+)\s+items?$/i`（大小写/单复数变体，数字原样保留）；会员横幅第二节点加完整锚定规则 `^([-\u2013\u2014])?\s*unlock faster downloads\s*&\s*1-click installs$`。
  - 与 UGC 可能同形的串（分类枚举、时间枚举、`Clear all`、`20 Items`）**不进**全局 `dict`/`patterns`，只待在 `scoped` 里；`test/smoke.test.mjs` 增加门禁断言（scoped 必须声明 `pages`、selector 非空、正则完整锚定、译文≠原文，且这批键不得出现在全局词库）。
- **回归测试（先负后正）**：新增 9 条 jsdom + 1 条 smoke 词库审计。负向记录：jsdom `37 passed, 8 failed`（分类未翻译、卡片分类未翻译、页头未替换、横幅未翻译、时间选项只命中 `All time`、chip/页大小失败、开关还原失败、SPA 动态插入未翻译）+ smoke `19 passed`；修复后 jsdom **45 passed / 0 failed**、smoke **20 passed / 0 failed**。用例覆盖：拆分节点与同节点计数、卡片分类 vs 同名 UGC（标题 `Vehicles` / `Gameplay`、作者 `Avatars` / `28 Days`、摘要含 `Avatars (10)`）、页头只换后缀且 mod 页 `<h1>` 不受影响、横幅整句、时间下拉首次打开/关闭后重新插入/关闭开关后属性逐字还原、chip 与 `Clear all`、页大小大小写变体、SPA 跨游戏切换、以及「上下文不溢出到 mod 详情页」。
- **覆盖率（page-aware，静态口径）**：新快照 60 行。修前 `node tools/coverage.mjs nexus docs/evidence/nexus-browse-2026-10-27.txt --page browse` → `15/60 (25.0%)`，未命中 45 条（与截图清单逐项对应）；修后 `60/60 (100.0%)`。`tools/coverage.mjs` 同步支持 `scoped`（按页型装配），输出多一行「上下文规则 N 条」，避免上下文词条被误算成缺口。**`60/60` 只说明"按页型装配后能产出译文"，不验证 selector 是否命中、ignore 是否生效、真实 DOM/弹层是否出现**（见第 18 节的口径更正）；运行期证明是本节下面的真实浏览器注入复验与 jsdom 用例。
- **真实浏览器（bsk Agent Window + 真实 Chrome）**：脚本以 base64 分块注入页面（非扩展安装、未改扩展设置、未复制 Cookie、未碰用户标签页），`/games/7daystodie/mods` 实测：
  - 分类筛选 21 项全部中文且计数原样：`头像 (269)`、`作弊 (99)`、`生物 (130)`、`环境 (139)`、`物品 - 食品 (212)`、`物品和战利品 (782)`、`地图 (202)`、`预制建筑 (660)`、`任务 (101)`、`载具 (370)`、`XML 修改 (484)`、`僵尸 (195)` …
  - 卡片分类 `Vehicles` → `载具`，同卡片标题 `Vehicles`、作者 `28 Days`、摘要原文不变（合成卡片节点复验：`载具` / `Vehicles` / `28 Days` / `Avatars (10) and Cheats in 20 Items.`）。
  - 时间 Popover：`From`/`To` 的 placeholder 与 `From date`/`To date` → `起始日期`/`截止日期`，选项 `所有时间 / 24 小时 / 7 天 / 14 天 / 28 天 / 1 年`，`Go` → `跳转`；选择器当前值 `28 Days` → `28 天`。
  - 合成节点（走真实 MutationObserver 路径）：`Time range: 7 Days` → `时间范围：7 天`、`Clear all` → `全部清除`、`20 Items` → `每页 20 项`、横幅 → `免费试用 Premium - 解锁更快的下载速度与一键安装`、`Skyrim Special Edition mods` → `Skyrim Special Edition 模组`。
  - 关闭开关：上述文本逐字回到英文（`Time range: 7 Days` / `Try Premium free - unlock faster downloads & 1-click installs` / `20 Items` / `Vehicles` / `Skyrim Special Edition mods`），两个日期占位符各自独立还原（`from=From`、`to=To`），再开启恢复。
  - 会话用完后 `bsk session stop axwo`，`bsk session list` 为空。
- **限制（明确留口）**：同一浏览器里还有第三方翻译扩展在运行（DOM 上可见 `read-frog` 标记，只能证明"它在该页运行过"，不能逐条证明某段文案的归属）。因此**页头、页大小、真实 chip 文本、横幅**在实机上已有中文时无法判定是谁写的，改用「真实 DOM 结构 + 合成节点 + 关闭/再开启逐字还原」取证；能确证归属的是本脚本独有格式的项（`24 小时` 带空格、`起始日期`、`28 天`）。凡实机文本与本脚本规则输出不一致时，一律按"非本脚本所为"处理，不把第三方扩展的改写当成自己的效果。
- **验证**：`npm run verify` rc=0 —— smoke 20 条 + jsdom 45 条全过；覆盖率 Thunderstore 203/203、动态 100/100、作者页 37/37（`--page author`）、Nexus 230/230 与 210/210、Nexus 浏览页 60/60（`--page browse`）。`git diff --check` rc=0，改动文件 `node --check` 全 rc=0，两次 `node build.mjs` 产物 SHA256 一致（`98AEB6607BC4C9047A403768CFC6C11F2A4D42BDB968D022B9B58B081B1E7F07`），产物 89,398 B / 1,973 行。HEAD 仍为 `16bd784`，版本仍 `1.0.5`（未升版本、未提交、未推送、未发布）。

## 17. 页大小营销说明与已选搜索条件 chip 补译（2026-10-27，定点补齐）

第 16 节报告里标注的两处留口，本轮定点补齐；范围不外扩。

- **真实证据（实机 DOM，2026-10-27，`/games/7daystodie/mods`）**：
  1. 页大小下拉面板 `[id^="headlessui-listbox-options"]` 里，营销说明是**三节点拆分**：
     `<div class="mt-4 md:hidden"><p class="text-body-sm text-translucent-moderate"><span>View more results for mods, collections and media with </span><a class="nxm-link … text-premium-strong" href="https://www.nexusmods.com/premium">premium</a><span>.</span></p></div>`（首节点带尾随空格，`.md:hidden` 说明窄屏可见）。
  2. 已选搜索条件 chip（在搜索参数里填 Title/Description/Author/Uploader 后点应用生成）是
     `<button data-e2eid="remove-filter-title-…"><div><span class="flex items-center gap-x-1 px-2"><span class="sr-only">Remove filter for </span><span class="text-body-sm grow text-left">Title: <用户输入></span><svg/></span></div></button>`，
     标签由生产 bundle 的 `${humanize(field)}: ${value}`（field ∈ title/description/author/uploader）拼成，冒号后就是用户输入。实机值实测含冒号、空格、`$1`、`$&`、反引号与中文（`Title: 24 Hours: Avatars $1 中文 x`、`Description: Author: $& $` + 反引号 + ` 值`）。
- **根因**：营销说明三节点各自都查不到词条；chip 标签是「固定前缀 + 动态值」单节点，既无规则，且引擎常规查表会先做空白归一化（`text.replace(/\\s+/g, ' ')` + `trim`），直接拿归一化后的 key 回写会破坏值里的连续空格，因此不能用普通 `patterns` 处理。
- **修复（最小）**：
  - `src/engine.js`：新增 `rawPatterns` + `translateScopedRaw()`（L156-190 一带）——与 `lookupScoped` 同样是 `closest(rule.selector)` 上下文限定，但直接匹配 `node.nodeValue` 的**原始文本**（不归一化、不做 CJK/纯符号跳过），替换一律走函数形式（值里的 `$1`/`$&`/`` $` `` 不会被 `String.replace` 当替换模式）；原文写回 `State.originals`，关闭开关照常逐字还原；`isIgnored(parent)` 区域不参与。
  - `src/locals/nexus.js`：chip 规则补 `rawPatterns: [/^(Title|Description|Author|Uploader): ([\\s\\S]*)$/, nxSearchChipLabel]`（`NX_SEARCH_FIELD_ZH` = 标题/描述/作者/上传者，分隔符换成全角 `：`，值原样拼接）；新增一条 `scoped` 规则把选择器钉在 `[id^="headlessui-listbox-options"] div[class~="md:hidden"][class~="mt-4"]`，用三条 raw 规则翻译营销说明的三个节点（`查看更多模组、合集与媒体结果，需升级为 ` / `高级会员` / `。`）。
  - `tools/coverage.mjs`：page-aware 命中集合纳入 `rawPatterns`；`test/smoke.test.mjs`：上下文正则门禁扩到 `rawPatterns`（同样必须 `^…$` 完整锚定）。
- **测试（先负后正）**：新增 4 条 jsdom → 总数 **49**；smoke 仍 20 条。负向记录（dist 未修复）：`46 passed, 3 failed` —— ①营销说明三节点仍全英文；②同串在固定 UI 面板里仍不翻译；③chip 前缀未翻译。第 4 条（同串出现在 mod 标题/描述/作者名时不得翻译）修前即通过，修后必须继续通过（回归护栏）。修后 **49 passed / 0 failed**。
- **覆盖率（静态口径）**：快照由 60 行扩到 66 行（新增 7 条实机串里 1 条纯符号行计入命中）。用运行时口径单独测量本轮 6 条新串：修前 6/6 未命中、修后 0 未命中；`node tools/coverage.mjs nexus docs/evidence/nexus-browse-2026-10-27.txt --page browse` → `66/66 (100.0%)`，上下文规则 6 条。**该数字不验证 selector/ignore/DOM（见第 18 节）**。
- **真实浏览器复验（bsk Agent Window，脚本 base64 分块注入）**：真实 chip `Title: 24 Hours: Avatars $1 中文 x` → `标题：24 Hours: Avatars $1 中文 x`、`Description: Author: $& $\` 值` → `描述：Author: $& $\` 值`（前缀翻、值逐字节不变）；合成真实结构 chip `Author: Vehicles` → `作者：车辆`、`Uploader: 28 Days` → `上传者：28 天`、`Title:   double  spaces` → `标题：  double  spaces`（多余空格保留）；打开页大小下拉后营销块三节点 → `查看更多模组、合集与媒体结果，需升级为 ` / `高级会员` / `。`。关闭开关：营销三节点逐字回到 `View more results … with ` / `premium` / `.`，两个 chip 回到 `Title: …` / `Description: …`；author chip 在注入本脚本之前就已经是 `作者：车辆`（见第 18 节的时间线证据），关闭时保持原样，说明还原只作用于本脚本写过的节点；再开启复原。会话 `bsk session stop sczj` 已清理（`session list` 中只剩非本代理创建的会话）。
- **仍有留口（不猜、不扩）**：
  1. 桌面端同一面板的营销块（`Learn more` / `with premium` / `Browse more results for mods, collections and media everywhere.` / `Upgrade to premium`）**未翻**：截图与 bundle 里没有它们的原始英文证据（抓取时已被同机第三方翻译扩展改写），按"不猜"原则保留原文，待有干净证据再补。
  2. chip 前缀只在 `browse` 页型生效；collections / media 浏览页也有同类 chip 容器，但本轮未取证，不扩匹配。
  3. chip 前缀要求站点原样的 `Field: ` 形态（含单个半角空格）；大小写或分隔符变化一律不匹配（fail-closed）。
  4. 同一浏览器还有第三方翻译扩展在运行，真实页面上存在"谁先写谁生效"的竞争；实机归属只按"本脚本独有格式"与"禁用前后差异"判定，未做逐条归因。
- **验证**：`npm run verify` rc=0 —— smoke 20 + jsdom 49 全过；覆盖率 Thunderstore 203/203、动态 100/100、作者页 37/37、Nexus 230/230 与 210/210、浏览页 66/66（`--page browse`）；`git diff --check` rc=0；改动文件 `node --check` 全 rc=0；两次 `node build.mjs` 产物 SHA256 一致；HEAD 仍 `16bd784`，版本仍 `1.0.5`（未提交、未推送、未发布）。

## 18. 独立 Code Review 定点修复：SPA 原文保真、站点原地改写、Items/横幅作用域、覆盖率口径（2026-10-27）

Review 指出的五项全部按「先加失败测试 → 最小修复 → 回归」处理；范围未外扩，未升版本。

### A. SPA 切页后关闭开关丢失原文（阻塞）

- **根因**：`src/engine.js` 的 `onLocationChange()` 在页型变化时重建 `State.originals` / `State.attrOriginals`（`new WeakMap()`）。SPA 切页不会销毁导航、筛选控件等节点，重建后这些节点已翻译但原文没了，关闭开关无法还原。`src/bootstrap.js` 的手动「重新扫描当前页面」有同一缺陷（同样重建原文容器）。
- **复现（修前失败）**：jsdom 用例「SPA 切页往返后关闭开关：导航与分类的原文不丢」→ 失败信息 `SPA 切页后导航原文丢失：游戏模组`。
- **修复**：`onLocationChange()` 只重建「按页型装配」的东西（`buildDict` 内的词条/正则/上下文规则/ignore）与页头名称保护；`originals` / `attrOriginals` / `lastWritten` 一律保留（都是 WeakMap，节点销毁后自动回收，不会堆积）。`bootstrap.js` 的手动重扫同样不再清空原文容器。
- **回归**：切页往返后 `setEnabled(false)` → 导航回到 `GAMESMODS`、分类回到 `Avatars`、chip 回到 `Time range: 28 Days`；再开启恢复中文；换页型后 `scoped` 规则按新页型重建（不跨页污染）。

### B. 站点原地改写节点后关闭开关回滚旧值（阻塞）

- **根因**：原文只在首次翻译时记录（`if (!State.originals.has(node))`），站点在同一 Text 节点写入新内容后，`originals` 仍是旧值；关闭开关会把旧值写回去，覆盖用户当前的筛选值。`MutationObserver` 回调是异步的（微任务之后），`State.writing` 同步标记早已复位，因此**不能**用同步标记区分自写与站点外写。
- **修复**：新增 `State.lastWritten`（文本节点 → 本脚本最后写入的值）与 `State.attrLastWritten`（元素 → {属性: 值}），以及 `refreshOriginal(node, raw)`：当前值与 lastWritten 不同 ⇒ 判定为站点外写，把原文更新为站点当前值；`restoreAll()` 还原后清掉 lastWritten，避免再次开启时把恢复值误判成外写。所有写入点（文本主路径、`translateScopedRaw`、页头前缀、三个分段处理器、属性）统一登记 lastWritten。
- **复现（修前失败）**：两条用例失败——文本节点断言 `关闭开关必须恢复站点当前值，而不是第一次翻译前的旧值`；属性断言 `属性还原必须用站点当前值`。
- **覆盖**：同一节点多次改写（`Author: Vehicles` → `Author: Vehicles 2` → `Author: $& 中文  双空格`）、翻译态被站点再覆盖、再次开启/再次关闭、同一宿主 `placeholder` + `aria-label` 独立记录、值里的 `$&` / 中文 / 连续空格逐字节保留；另外覆盖「站点改成的新值本身没有词条」的两种形态（文本 `a plain site value`、属性 `From date (updated)`）——此时也必须把原文换成站点值，否则关闭开关会把站点新值冲回旧值（属性路径曾有此缺陷，已把「刷新原文」提到「是否需要翻译」判定之前并加断言）。
- **实机复验**（bsk Agent Window，真实 Chrome，合成节点走真实 `MutationObserver`）：`Author: Vehicles` → `作者：Vehicles`；站点改写为 `Author: Vehicles 2` → `作者：Vehicles 2`；再改为 `Author: $& 中文  双空格` → `作者：$& 中文  双空格`；关闭开关 → `Author: $& 中文  双空格`（站点最新值，不是第一次的旧值），再开启复原。

### C. 本轮把 Items 规则扩大成全局大小写/单数（直接伤到 UGC）

- **根因**：第 16 节把全局正则从 HEAD 的 `^([\d,]+) items$`（小写复数）改成了 `^([\d,]+)\s+items?$/i`，导致 mod 详情页普通 `<p>20 Items</p>` 也被翻成「每页 20 项」。
- **修复**：全局正则**回退到 HEAD 形态** `^([\d,]+) items$`（collections / media / news 旧前端的既有行为不变）；本轮新增的大小写/单数扩展改为 `pages: ['browse']` 的上下文规则，选择器 `[class~="group/select"], [id^="headlessui-listbox-options"]`（实测的页大小控件与其下拉面板）。
- **同时收窄**：`Try Premium free` 原本被第 16 节写进全局 `dict`（HEAD 只在 `home` 组）。现改为站点级上下文规则 `pages: 'all'` + 选择器 `p[class~="min-w-0"][class~="text-neutral-moderate"]`（实测横幅容器），横幅尾部说明的正则也从全局移进同一条规则；`pages: 'all'` 是新加的显式哨兵，smoke 门禁仍要求每条 scoped 规则显式声明页型（数组或 `'all'`），数组元素仍需是已知页型。
- **复现（修前失败）**：`普通正文里的 "20 Items" / "1 Item" 不得翻译` 与 `mod 标题里的同串不得翻译`。
- **回归**：真实分页控件 `20 Items` / `40 Items` / `1 Item` 仍翻；同页普通正文、mod 详情正文、用户 title/summary 里的同串保持原文；站点级横幅在 browse 与 mod 页都翻，而 `<h1>Try Premium free</h1>` 与描述正文保持原文；旧页面（collections / media / news 的 `20 items`）行为不变。

### D. 覆盖率口径更正

`tools/coverage.mjs` 只按页型展平 `dict` / `patterns` / `scoped`，**不验证** selector 是否命中、`ignore` 是否生效、真实 DOM/弹层是否出现；把 selector 换成不存在的值它照样 100%。因此：

- 工具输出新增三行「口径说明」，明确它是静态规则匹配、不能当作页面运行覆盖；
- `README.md` 的 coverage 说明与「加一条词条」第 8 条同步标注；
- 第 16 / 17 节的 `60/60`、`66/66` 已就地标注为静态口径；
- 运行期证明改为以 `test/browser.test.mjs` 的真实 DOM 用例（真实树 + 真实 `MutationObserver`）与实机注入复验为准。**未**修改任何测试断言或评分来掩盖问题。

### E. 第三方翻译扩展的归因边界

第 16 / 17 节把 chip 的 `作者：车辆` / `上传者：28 天` 归因给同机翻译扩展，这**不是已证事实**，已改为证据化表述：

- 可证的部分：这两个 chip 在**本脚本注入之前**就已经是中文（同页时间线：注入前 `作者：车辆`、`上传者：28 天`，且 `Description: …` / `Title: …` 仍为英文，`window.__MODS_ZH__ === undefined`）；而本脚本的 chip 规则逐字节保留值，若由本脚本产出应为 `上传者：28 Days`。因此「不是本脚本产出」可证，「具体由哪个扩展产出」未证。
- 未做：没有为了归因去改任何扩展设置（隔离实验需要改动用户配置，超出授权范围），故明确保留该边界。

### 回归与验证

- 修前：jsdom `49 passed, 5 failed`（A 1 条、B 2 条、C 2 条）；修后：**jsdom 54 passed / 0 failed**、smoke **20 passed / 0 failed**。
- 覆盖率（静态口径）：Thunderstore 203/203、动态 100/100、作者页 37/37、Nexus 230/230 与 210/210、浏览页 66/66（上下文规则 8 条），工具输出已带口径说明。
- `npm run verify` rc=0；改动文件 `node --check` 全 rc=0；`git diff --check` rc=0；两次 `node build.mjs` 产物 SHA256 一致；HEAD 仍 `16bd784`，版本仍 `1.0.5`（未提交、未推送、未发布）。
- 实机会话：`bsk session stop eebl`，`session list` 为空；合成节点已全部移除，URL 已 `replaceState` 回浏览页。

## 19. 定点复验修复：关闭期间站点改写后再次关闭复活过期原文（2026-10-27）

独立复验给出可复现路径：`refreshOriginal()` 对 `written === undefined` 直接 return；`restoreAll()` 关闭时清掉 `lastWritten` 但保留 `originals`，于是**关闭期间**的站点改写不会被记录，再次关闭把过期原文写回去。

- **修前（jsdom 真实 `MutationObserver` 时序，5 条新用例全红）**：
  - `关闭不能复活旧原文（实际 "Author: Vehicles"）`
  - `关闭应恢复新值而不是最初的 Vehicles`（关闭期间改成新的**可翻译**原文 `Author: Vehicles 9`，开启会翻成 `作者：Vehicles 9`，关闭却回到 `Author: Vehicles`）
  - `关闭不能复活旧占位符 From（实际 "From"）`（`placeholder` → `Site placeholder`，`aria-label` → `From date`）
  - `关闭不能复活站点已移除的属性`（关闭期间 `removeAttribute('title')`，再开关后 `title` 被复活）
  - `SPA 往返 + 重扫后关闭仍不得复活旧值`
- **修复（`src/engine.js`）**：
  1. `refreshOriginal()`：`lastWritten` 存在时按原逻辑判定自写/外写；**缺失时**只要当前值与已记录原文不同，就视为站点（含关闭期间）改写，原文跟进。属性侧同理（`attr in written` 分支 + `attr in record && record[attr] !== raw` 分支）。
  2. `restoreAll()` 从"无条件回写 `originals`"改为**只回写仍是本脚本写入值的节点/属性**：`current !== lastWritten` ⇒ 站点已改写/尚未观察，把原文更新为当前值并跳过回写；属性被移除（`getAttribute() === null`）⇒ 删记录、**不复活**；属性值被改写 ⇒ 以当前值为准。正常路径（值仍是译文）行为不变。
  3. 这样同时覆盖"开启状态站点改写后立刻关闭"（不等 80ms 防抖）的竞态：关闭不再用旧原文覆盖站点新内容。
- **回归（修后 60 passed / 0 failed）**，新增 6 条用例覆盖：text 非词条新值、text 可翻译新值、同一元素 `placeholder`/`aria-label`/`title` 独立 + 输入 `value` 逐字不变、关闭期间属性被移除不复活、重复扫描 + SPA 往返 + 立刻关闭竞态、textarea 属性不被损坏。
- **守卫有效性佐证（未改仓库文件）**：把 `restoreAll` 单点回退成旧实现（refreshOriginal 保持新实现）后跑「立刻关闭」竞态 → 输出 `Author: Vehicles`（复活旧原文）；新实现 → `immediate site value`。说明该断言确实锁住 `restoreAll` 的守卫，而不是靠 `refreshOriginal` 顺带通过。
- **顺带发现的既有问题（本轮不改，仅记录）**：`translateAttributes()` 里的 `el.tagName !== 'TEXTAREA'` 豁免在 `scanRoot()` 的 `isIgnored(el)` 过滤之后**不可达**（`TEXTAREA` 在 `SKIP_TAGS` 中），因此 `textarea` 的 `placeholder` 一直不会被翻译。属本次改动之前就存在的行为，本轮未改；新增用例只锁定"开关往返不会损坏 textarea 上的属性"，并断言 `input` 的 `aria-label`/`title` 仍各自独立翻译还原。
- **验证**：`npm run verify` rc=0 —— smoke 20 + jsdom 60 全过；覆盖率静态口径不变（203/203、100/100、37/37、230/230、210/210、浏览页 66/66）；改动文件 `node --check` 全 rc=0；`git diff --check` rc=0；两次 build 产物 SHA256 一致；HEAD 仍 `16bd784`，版本仍 `1.0.5`（未提交、未推送、未发布）。

## 20. Thunderstore 全社区固定分区/分类枚举补齐（v1.0.7，2026-11-16）

用户要求「补齐 Thunderstore 各社区固定界面汉化，含 GTFO 的 `Mods (excluding AI)` / `Mods (including AI)` /
`AI Generated`」，并在真实浏览器里更新已安装的油猴脚本。本轮把「分区」「分类」当作**可枚举的固定界面**
逐社区盘点，而不是只补 GTFO。

### A. 全社区盘点（可核查清单）

- **社区清单**：`https://thunderstore.io/api/experimental/community/`（cursor 分页 4 页，去重 371 条）
  与站点页面 `https://thunderstore.io/communities/`、`https://old.thunderstore.io/communities/` 的
  `href="/c/<slug>/"` 集合交叉核对，三方均 371 条、无差异。
- **逐社区页面**：`https://thunderstore.io/c/<slug>/` 371/371 全部 HTTP 200 并落盘（scratch，约 60 MB），
  逐页解析 `<details><summary>Sections|Categories|Other filters>` 结构。
- **结果**：分区去重 **55** 条（固定集合，全站共享）、分类去重 **370** 条（社区自定义）、
  其他筛选 **2** 条（`Deprecated` / `NSFW`，371/371 社区相同）。
- 逐社区状态（社区 → 页面标题 / 分区数 / 分类数 / 结果计数）与去重英中对照表：`docs/evidence/thunderstore-communities-2026-11-16.md`；
  纯枚举快照（喂 `tools/coverage.mjs`）：`docs/evidence/thunderstore-enums.txt`。
- 分类徽标交叉核对：抓取页面里 `href="/c/<社区>/?includedCategories=<id>"` 共 1386 个 URL，
  同一 URL 只有一个文案（0 冲突），文案集合与筛选器分类集合完全一致。

### B. GTFO 线上现状与 v1.0.6 漏翻原因

真实浏览器（bsk Agent Window + 用户 Chrome，已装 v1.0.6）读取 `/c/gtfo/?section=all`：

- 分区：`全部`（已翻）＋ `Mods (excluding AI)`、`Mods (including AI)`、`远征序列`、`整合包`、`Developer Tools`
- 分类：`AI 生成`、`缺陷修复`、`客户端模组`、`DataBlocks (MTFO)`、`Developer Tools`、`Asset Packs`、`库`、`整合包`、`Quality of Life`、`Rebalance`、`Rundown Tools`、`远征序列`
- 搜索框、分页、结果计数（`1-20，共 922 条结果`）、`作者` 前缀均已翻 —— 说明脚本在跑，缺的是枚举本身。

根因两条：① 线上分区/分类是服务端下发的动态 UUID 列表，v1.0.6 只收录了 GTFO 的 4 条分类，
且没有 `Mods (excluding AI)` / `Mods (including AI)`（线上 2026-11 新增）；② `Developer Tools` 在 GTFO
既是分区又是分类，`Libraries` 等名字又常被 mod 当标题，**不能**进全局字典。

### C. 实现（最小改动）

- `src/locals/thunderstore.js`：顶部 `const TS_ENUM_ZH = Object.freeze({…})`（398 条）是**唯一来源**，
  `scoped` 四条规则（`Sections` / `Categories` / `CardPackageTags` / `Filters`）都直接引用这个对象
  （`dict: TS_ENUM_ZH`，不再各写一份）：
  `include: 'Sections'`（分区单选组）、`include: 'Categories'`（分类勾选组）、
  `include: 'CardPackageTags'`（卡片分类徽标，结构性锚点：容器内必须有 `a[href*="includedCategories="]`）、
  `include: 'Filters'`（移动端筛选抽屉 `<h3>Filters</h3>`，容器 `[id="package-search-filters-drawer"]`）。
  本轮新收录的 UI 键：`Filters`（筛选器）、`Language: CN`（语言：中文）、`Language: EN`（语言：英文）；
  `Listing` 经查是**作者名**（`/c/gtfo/p/Listing/` 的 `card-package__link`），属 UGC，不收录、不翻译。
- `src/engine.js`：`buildScopedRules()` 支持 `include`；新增 `scopedIncludeHit()`（标题锚点对照当前文本
  **和** `State.originals` 里的原文，因为标题自己也会被翻译）；scoped 规则允许「译文 = 原文」的显式同值键；
  `translateTextNode()` 改为**先查 scoped、再查全局字典**，否则全局 `Cards → 卡片` 会抢在分类规则
  `Cards → 卡牌` 之前命中。
- `tools/coverage.mjs`：新增 `--scoped <下标>`，按规则分组体检，避免分区/分类表互相掩护。
- 设计记录：`docs/adr/0003-context-anchored-enumeration.md`；术语：`CONTEXT.md` 新增「固定枚举」「标题锚点」。
- **未动**：Nexus 词库、现有词条译文、`ignore` 规则、`patterns`。

### D. 回归测试（先负后正）

新增 `test/thunderstore-enums.test.mjs`（10 条，`npm run verify` 门禁）：

| 用例 | 断言 |
| --- | --- |
| 静态装配 | 从证据文档解析出的 55 条分区、370 条分类全部在表里；分区表与分类表逐键译文全等；分区键只出现在带锚点的规则里 |
| 真实 SSR 侧栏 ×4 | `/c/gtfo/`、`/c/inscryption/`、`/c/totally-accurate-battle-simulator/`、`/c/lethal-company/` 的原始侧栏 HTML（含 SVG、`<!-- -->` 注释节点），分区与分类逐条落在词库译文中 |
| GTFO 定点 | 分区 `Developer Tools → 开发者工具`、`Mods (excluding AI) → 模组（不含 AI）`、`Mods (including AI) → 模组（含 AI）`；分类 `数据块（MTFO）`；卡片徽标 `库` / `模组` |
| UGC 负向 | 同一页里 `<p>` 正文、`<h1>` 标题、`.package-description`、`.markdown`、`.changelog`、作者名、`<input value>` 里的同串一律原样 |
| 动态插入 | 后插入的 `<details>` 被 MutationObserver 接管；连续 `rescan()` 两次 `stats.nodes` 不增长 |
| SPA 切社区 | gtfo → TABS → gtfo 后译文与首屏逐字一致；关闭开关回到 `Sections/Categories/Other filters` 原文，再开启复原 |
| 卡片徽标 | 徽标翻译、同名 mod 标题不翻，开关往返逐字还原 |
| 共享表不变式 | 4 条 scoped 规则 `dict` 严格同一对象、`Object.freeze`、共 398 条 |

修前记录（关键失败，用于证明用例有效）：`分区未翻译：Mods (excluding AI)`、
`分类未翻译：卡片`（全局字典抢在 scoped 之前命中）、`mod 标题被翻译`、`分区专用键混进分类规则`、
`SPA 切社区后 TABS 分区未翻译`、`动态插入后仍缺译文`。修复过程中另外发现并修掉 3 个真实缺陷：

1. `buildScopedRules()` 丢弃「译文 = 原文」的键（`if (val !== key)`），导致 `Developer Tools`、
   `DataBlocks (MTFO)`、`BepInEx` 这类品牌名枚举在筛选器里不被 scoped 认领，反而被全局规则或 UGC
   规则处理；scoped 现在保留同值键，命中即原样保留。
2. 标题锚点在**二次扫描**时失效：首个文本节点遍历把 `<summary>Sections</summary>` 翻成「分区」，
   之后 `scopedIncludeHit()` 只看当前文本就找不到锚点，整组规则掉线（表现为「关掉再打开后
   `Mods (excluding AI)` 又变英文」）。锚点判定改为同时对照 `State.originals` 里的原文。
3. 全局字典先于 scoped 命中：`Cards` 在全局是「卡片」（展示控件 header），在分类里应是「卡牌」，
   原顺序让 scoped 规则形同虚设。`translateTextNode()` 改为 scoped 优先、全局兜底。

### E. 验证

- `npm run verify` rc=0：smoke 20 条、jsdom 60 条、固定枚举 10 条全过；覆盖率（静态口径）
  Thunderstore 203/203、动态 100/100、作者页 37/37（`--page author`）、Nexus 230/230 / 210/210 / 66/66（`--page browse`）、
  全社区枚举 427/427（快照 427 行 = 分区 55 + 分类 370 + 其他筛选 2，`docs/evidence/thunderstore-enums.txt`）。
- `node --check dist/mods-zh.user.js` rc=0；`git diff --check` rc=0。
- 两次 `node build.mjs` 产物 SHA256 一致；版本 `1.0.7` 在 `package.json` / `@version` / 运行时 `VERSION` 三处一致。

### F. 真实浏览器（bsk Agent Window + 用户 Chrome）

Chrome 157 / 默认 profile（`...\Google\Chrome\User Data\Default`），Tampermonkey 5.5.1
（`dhdgffkkebhmkfjojejmpbldmpobfkfo`）已启用，同机还有 read-frog 等翻译扩展在跑。

- **改动前基线（已装 v1.0.6）**：`/c/gtfo/?section=all` 的分区仍是
  `Mods (excluding AI)` / `Mods (including AI)` / `Developer Tools`，分类里 `DataBlocks (MTFO)` /
  `Developer Tools` / `Asset Packs` / `Quality of Life` / `Rebalance` / `Rundown Tools` 也是英文 ——
  与本轮修复目标一致（同页搜索框、分页、结果计数、`作者` 前缀已是中文，说明脚本在跑）。
- **v1.0.7 构建注入同机真实页面**（base64 分块 + `<script>` 注入，dist 与仓库产物同哈希）：
  - `/c/gtfo/?section=all`：分区 `全部 | 模组（不含 AI） | 模组（含 AI） | 远征序列 | 整合包 | 开发者工具`；
    分类 `AI 生成 | 缺陷修复 | 客户端模组 | 数据块（MTFO） | 开发者工具 | 资源包 | 库 | 整合包 | 体验优化 | 平衡性调整 | 远征序列工具 | 远征序列`；
    卡片徽标 `库`；同页 mod 标题（`BepInExPack GTFO`、`r2modman`）、作者名（`BepInEx`、`ebkr`）、描述保持原文。
  - `/c/inscryption/`（线上 2026-11 用 `All Mods`，v1.0.6 词库没有）：分区
    `全部 | 全部模组 | 第一章 | 第二章 | 第三章 | 凯西的模组 | Magnificus 模组 | Grimora 模组 | 凯西的模组中的 P03 | 开发者工具 | 整合包`。
  - `/c/riskofrain2/`：分区 `全部 | 模组（不含 AI） | 模组（含 AI） | 整合包`；分类 `AI 生成 | Alloyed Collective | 神器 | … | 虚空幸存者`；
    卡片徽标 `工具 / 库 / 模组 / 客户端`，卡片标题 `r2modman / BepInExPack / R2API` 保持原文。
  - 开关：`setEnabled(false)` 后分区/分类逐字回到 `Sections/Categories/Other filters` 与英文枚举，
    再开启复原；连续两次 `rescan()` 的 `stats.nodes` 不变（幂等）。
- **归因**：注入前先用 `window.__MODS_ZH__.setEnabled(false)` 关掉 v1.0.6 并确认 DOM 回到英文，
  再注入 v1.0.7；关掉 v1.0.7 后英文逐字回来 —— 上述中文由本脚本产生。
- **实测限制（未解释，不归因）**：本轮只验证了「打开页面 → 注入 → 读 DOM」这一时刻的译文，**没有**验证
  站内 SPA 切换社区后的表现。本轮实测里，点站内链接切到 Inscryption/Risk of Rain 2 后 DOM 回到英文，
  且 `window.__MODS_ZH__` 变成 `undefined`（整页重载、注入丢失）；**为什么重载、以及已安装（`@run-at
  document-start`）形态下切社区是否正常，本轮都没有取证**，因此不作任何结论。已知的两处相关代码事实：
  `src/bootstrap.js` 的 `watchUrl()` 除包装 `pushState/replaceState` 外还有 700ms `setInterval` 兜底；
  `src/engine.js` 的 `onLocationChange()` 在页型未变（community → community）时提前 return、不重扫。
  这两点意味着「切社区后不重扫」可能出现在任何注入时机下，需要有事实的最小复现才能判定。
- **因此 SPA 交互本轮记为未完成**，不以任何措辞计入「交互达标」；见 G 节。

- **最小复现（jsdom，真实 dist）**：页面加载 → 注入 → 把筛选器容器换成另一个社区的内容 + `history.pushState`
  → 等 1200ms（覆盖 700ms 兜底）：新内容被 MutationObserver 正常翻译（`资源替换 / 音频 / BepInEx`），
  说明「同页型切换后容器被换掉」本身能翻；再 `pushState` 到第三个社区（DOM 不变）→ `page` 仍是 `community`，
  `onLocationChange()` 提前 return，不重扫。**结论只到这一步**：真实站点的客户端路由到底会不会重建容器、
  重建后是否触发 MutationObserver，需已安装形态实测，本轮没有证据。

### G. 本地油猴脚本安装：未完成（GUI 路径已穷尽，阻塞如实登记）

用户要求「实际更新本机现有油猴脚本并读回核对」。本轮**没有完成**。已尝试的正常路径与真实返回：

| 路径 | 结果 |
| --- | --- |
| bsk Agent Window 打开 `chrome-extension://<TM>/options.html#nav=new-user-script+editor` | `navigate` → CDP `-32000 Not allowed`；`get-html` → `operation denied by the Agent Window sandbox` |
| bsk `tab create --url chrome-extension://…` | 建出标签但「No observable document」，无法注入/读回 |
| bsk `tab borrow`（借用用户标签，需人工确认） | 90s `confirmation_timeout`，按约定不再重复请求 |
| Python + win32com 直连 UIAutomation（`UIAutomationClient.CUIAutomation` / CLSID `{FF48DBA4-…}` / `gencache.EnsureDispatch` / `DispatchEx`） | 全部 `-2147221005 无效的类字符串` 或 `-2147467262 不支持此接口`（缺 comtypes 代理） |
| oleacc `AccessibleObjectFromWindow(hwnd, OBJID_CLIENT, IID_IAccessible)` | `hr = -2147467262`（Chrome 不暴露 MSAA 客户端对象） |
| Chrome 原生键盘驱动 | 前台是 PI-Desktop，按前台守卫**未抢焦点、未发键**；Chrome 是自绘工具栏，`WM_GETOBJECT`/旧工具栏均返回 0，无可靠键盘锚点 |
| 同机扩展（Read Frog）设置面板当导航 | UI 在封闭 shadow root 内（`read-frog` 的 `shadowRoot.querySelectorAll` 为空），不可达 |

未采用的替代：写 `Local Extension Settings` / 改扩展数据库 / 装 ScriptCat 当垫片 / 重启浏览器换 profile /
新装代理扩展 —— 均越权或触碰其它扩展与全局设置，**没有做**。因此本轮**没有**「管理器读回 == 构建产物」证据，
也**没有**以已安装脚本形态的三社区验收；F 节结论来自同机真实页面 + 手动注入同一份 dist，不等于安装完成。
（因未取得原条目源码与设置的可读备份，按合同**没有**做任何覆盖性写入。）

## v1.0.8 · 广告净化 / 检测兼容 / 下载档位（2026-11-18）

### A. 代码与测试（本地可复现）

| 项 | 结果 |
| --- | --- |
| `npm run verify` | rc=0，115 项（原 90 项回归零改动 + 多游戏固定 UI 8 项 + 广告净化/检测兼容 17 项） |
| `node --check dist/mods-zh.user.js` | rc=0 |
| `git diff --check` | rc=0 |
| 两次 `npm run build --silent` | SHA256 一致，见提交前门禁记录 |

新增测试覆盖：真实源码形态的检测 writer（基线 `call(true)` → `ab=1|<exp>`，开启后 → `ab=0|<exp>` 且
`blockingAds=false`）、关闭后函数/描述符还原并能再次写回 `1`、晚定义 writer 的有界时序捕获与关闭后不再重挂、
`NexusConsent.preferences=false` 时不写并保持 `pending`、非 Nexus 域与未匹配站点不跑检测兼容、
随机 probe 开关前后恒为 `true`、无 writer 时 `pending` 而非 `on`。

### B. 下载档位对照（一组 200 + 后续 403）

- 同账号、同文件（74231）、同入口的一组 SSR 对照：`ab` 不存在 → `download-speed="reduced"`；
  `ab=0|<exp>` → `standard`。两种状态 `download-url` 都是 `#ERROR-download-location-not-found`。
- 随后 3 次对照全部 **HTTP 403**（约 6.3 KB），属风控/限流，未复现 200 → 只有一组观测。
- 唯一一次真实字节样本：`Range: bytes=0-1023` → 206，1024 B / 612 ms（文件 568 KB）。
  **不足以代表任何档位速度，不计为测速成功。**
- 本次观察到的有效 CDN 下载由既有第三方扩展发起，不是页面原生流程。

### C. 未验证 / 未承诺

- 真实大流量速度对照未完成；不承诺「解除限速」「恢复 3MB/s」。
- `ab` 的读取/服务端可见机制未验证，不作 httpOnly 之类的推断。
- 未核对站点是否存在其它（含未公开）的链接生成入口，不作「不存在任何 API」的断言。
- ScriptCat 实装形态（真实沙箱 document-start realm）仍由用户侧安装后验证；本轮只有 jsdom 契约测试。

## v1.0.9 · 默认分区 All / 广告规则补全 / 仓库改名（2026-12-07）

### A. 代码与测试（本地可复现）

| 项 | 结果 |
| --- | --- |
| `npm run verify` | rc=0，137 项（smoke 20 + browser 60 + enums 10 + multigame 8 + community-section 19 + cleanup 20） |
| `npm run coverage`（verify 内） | 7 份快照全部 100%：203/203、100/100、37/37（`--page author`）、230/230、210/210、66/66（`--page browse`）、427/427（`--scoped` 分组口径） |
| `node --check dist/mods-zh.user.js` | rc=0 |
| `git diff --check` | rc=0 |
| 产物 | `dist/mods-zh.user.js` 由 `node build.mjs` 生成，版本从 `package.json`（1.0.9）注入 |

新增 `test/community-section.test.mjs`（19 项）覆盖：冷启动社区页/作者列表各一次 `location.replace`（只追加
`section=all`）、无尾斜杠路径、其它查询值与 hash（含重复键）逐字保留、显式 `section`（`all` / uuid / 空值 /
重复项 / 编码键）一律不动、默认已 All 不动、无分区组到预算即 `timeout` 且停表、包详情与 `/c/<社区>/packages`
不动、其它站点不动、SPA 跨路径、旧 DOM 竞态（含「旧树里 All 已选中」的负例：先判 `stale`，新树落地后只导航一次）、
用户手选保护（点过分区后站点删掉 `section` 也不改回）、replace 后新文档不再导航、重复 tick 幂等、
全程不调用 `history.pushState/replaceState`。

新增 `test/cleanup.test.mjs` 3 项：Thunderstore `.community-promo` 隐藏且账号/上传/Mod Manager/正文/卡片不动；
SPA 动态插入推广条补标、关闭后标记与样式一起撤除；Nexus 会员促销外壳（`bg-premium-weak` + 官方
`a.nxm-button` 会员/注册落点）隐藏，而「同底色但 CTA 指站内」「无 `nxm-button`」「外壳之外」三种负例不标记，
账号/下载按钮不受影响；CSS 里不得出现只按 `bg-premium-weak` 隐藏的规则。

### B. 实际行为（本轮实现口径）

- 判定顺序：路径形状 → `userChosen` → 显式 `section` → identity 记账 → 预算 → 分区组存在 → **canonical 属当前路由** →
  选中值（`already-all` / 继续）→ 复核路程与 search → 一次 `location.replace`。
- `identity = pathname + '|' + history.state.key`；`userChosen` 按 pathname 记，优先级更高。
- 每条路径预算 15 s（`window.__MODS_ZH_SECTION_BUDGET_MS__` 可在测试/调试里覆盖），到点记账并断开观察者。
- 卸载/`window.close()` 期间的回调（MutationObserver、定时器、click/keydown）统一就地停掉，
  不再出现 `Cannot read properties of null (reading '_location')`（本轮在 `npm test` 全量日志里确认清零）。
- 广告净化新增 guarded 规则：CSS 只隐藏打了 `data-modszh-cleanup="ad"` 且 `require()` 判定通过的节点。

### C. 真实浏览器复验步骤（未在本轮执行，留给发布前）

1. 油猴/ScriptCat 里临时启用候选 `dist/mods-zh.user.js`，打开 `https://thunderstore.io/c/gtfo/`：
   地址栏应变 `?section=all`，Sections 里 `All` 为选中态，列表包含 AI 分类的包。
2. 打开 `https://thunderstore.io/c/riskofrain2/p/Kaldea/`：同上（作者列表）。
3. 手选 `Mods (excluding AI)`：地址栏 `section` 消失且**不再**跳回 All；浏览器后退/前进不再被改写。
4. 打开 `https://thunderstore.io/c/gtfo/p/BepInEx/BepInExPack/`（或任一包详情）：URL 与分区都不动。
5. 打开 `https://thunderstore.io/c/valheim/`：站方推广条（DatHost / AD）被隐藏；`Get Manager`、账号菜单、
   包卡片、正文不受影响；菜单里关掉「广告净化」后推广条恢复。
6. Nexus 浏览页（如 `https://www.nexusmods.com/games/skyrimspecialedition/mods/`）：顶部会员促销外壳隐藏，
   账号菜单与下载/Mod Manager 按钮不受影响；关闭「广告净化」后恢复。
7. 控制台 `__MODS_ZH__.section()` 可看判定状态（`applied` / `explicit` / `already-all` / `waiting` / `stale` /
   `timeout` / `user-choice`）与目标 URL。

### D. 未验证 / 不承诺

- 未在本轮用真实 Chromium 跑第 C 节（本轮验证只有 jsdom 与未登录 SSR 抓取）；replace 之后的首屏观感、
  SPA 水合细节需按 C 节复验。
- 官方 `PackageSearchLogic` 源码未重新拉取，「手选第一分区删除 `section`」沿用协调者实机结论。
- Nexus 浏览页在本机未登录隔离环境返回 HTTP 403，本轮没有再次抓取；Nexus 新规则依据协调者给出的真实祖先链。
- 仓库改名（`mods-zh` → `modsite-toolbox`）的旧 raw 可达性未在本轮验证；发布前须按 README「仓库改名与更新地址」
  一节，加 cache-buster 后 GET 旧地址要求 HTTP 200 + `@version` 一致 + SHA256 比对（**不用 301 当门禁**）；
  断链则先回滚改名、暂停发布，不保证未经验证的升级路径。
- 本轮不提交、不推送、不改远端、不改 Greasyfork，也不替换本机脚本管理器里的实例。

## v1.0.12 · mod.io 两项验收失败后的修正（2026-12）

协调者独立 Chromium 复验 `/g/snowrunner` 与 `mod.io/` 后判定两项不达标，本轮只修这两项：

1. **卡片（`/m/` 锚点）**：实机动作按钮是 `BUTTON > span`，统计标签在 `span.sr-only` 里，
   标题是 `A[href*="/m/"] > … > span.tw-font-bold…`（见 `docs/evidence/modio-2026-12.md` §7.1）。
   改为「卡片锚点整棵 `ignore`（保护为默认）+ 两条 scoped 规则用 `allow` 只放行真实
   `a[href*="/m/"] button` 与 `a[href*="/m/"] span.sr-only`」。标题等于 `Subscribe` /
   `Collections` / `Total downloads 9.5M` 时保持原文；同一卡片的真实按钮与统计标签仍然翻；
   中文化开关关/开逐字可逆。旧夹具（按钮写成裸 `<span>`）已按实页 DOM 重写。
2. **广告净化（mod.io）**：不再报 `unsupported`。新增唯一一条 `guarded` 规则
   （`div.mod-homepage-width.tw-text-center` + `modioHomeCtaBlock()`），按「MAIN 直接子 +
   `p.mod-h2` + `p.mod-text-p-h6` + 真实 `button`」的结构、「demo 问句」的文案与
   「块内 `Chat to our team` → 站内 `/contact`」的落点三项同时成立才隐藏整块；
   `CLEANUP_RULES.modio.ads` 为空（无宽泛全站选择器）；关闭开关移除标记属性与样式表，块内节点不删。
   首屏 hero（含同一 `/contact` 落点）、导航/页脚 Contact、Cookie 选择、游戏卡与两个近邻反例都不动。
   检测兼容仍是 `unsupported`（`cleanupSiteAllowed()` 白名单保持 nexus + thunderstore）。

| 校验 | 结果 |
| --- | --- |
| `npm run verify` | rc=0，**196 项**（mod.io 13 / 其余 183）；8 份取证快照覆盖率 100%（未命中 0） |
| `node --check dist/mods-zh.user.js` | rc=0 |
| `git diff --check` | rc=0 |
| 独立 Chromium（实机 DOM 取样页 + 同一份 dist） | 卡片按钮 `订阅` / `加入合集`、统计标签 `总下载量 9.5M` / `文件大小 8.44 MB` / `今日下载量 2K`；标题/作者/可见值原样；开关关/开逐字可逆；`mod.io/` 页尾 CTA `display: none` 且标记数 1，其余区域无标记；广告净化关/开可逆 |
| 产物 | `dist/mods-zh.user.js` 298,283 B，SHA256 `92a9f966db941e2981ca57bf87309acdcf1b7794489159888c31e5478d78f558` |

局限：页尾 CTA 的文案判定仍依赖英文 demo 问句（该句未进词库，若进词库需同步中文形态，
「关闭再打开」用例会先失败）；卡片统计若被站点拆成独立节点需重新取证。
本轮不提交、不推送、不改远端、不发布 Greasyfork，也不安装/替换本机脚本管理器实例。

## v1.0.13 · Nexus / mod.io 深度汉化（2026-12）

上一轮审计确认的深度缺口，本轮按保存的页面 DOM 与实机取样补齐（不复述例子，逐条对真实节点登记）。
本轮不提交、不推送、不改远端、不发布 Greasyfork，也不安装/替换本机脚本管理器实例。

### 1. 取证（本轮新取的实机样本）

| 页面 | 方式 | 结论落在 |
| --- | --- | --- |
| `https://mod.io/` | 无登录独立 Chromium（`bsk` 自有 scope），`get-html` 后按文本节点整理 | `modio-2026-12.md` §8.1 |
| `https://mod.io/g` | 同上（含三组原生 `<select>`） | `modio-2026-12.md` §8.2 |
| `https://mod.io/g/snowrunner` | 同上（卡片标签 `<button><p>`、窄屏标签按钮） | `modio-2026-12.md` §8.3 |
| `https://docs.mod.io/` | HTTP 200 SSR（curl），侧栏 `nav.menu` | `modio-2026-12.md` §8.4 |
| `https://help.nexusmods.com/` | 无登录 Chromium（Help Scout 模板） | `modio-2026-12.md` §8.5、`nexus-files-collections-2026-12.md` §7 |
| `https://www.nexusmods.com/games/skyrimspecialedition/mods` | **匿名 403**；页大小面板（窄屏 `md:hidden` / 桌面 `md:block`）结构取自本机保存的页面 DOM 回放 | 不作 live 结论（见 §4） |

### 2. 本轮改动

- `src/locals/modio.js`：`global` 只新增真实控件（`Integrate a game`、`About and support`、`Search games (Ctrl+K)` /
  `Search (Ctrl+K)`、`You have unread notifications`、`Resources` / `Case studies` / `Legal`、页脚整条 `ISO 27001 certified`）；
  门户与游戏页的**筛选枚举不进 `global`**，改为 `pages:['games','game','collection']` + `selector:'select option'` 的
  唯一一条 scoped 规则（`All` / `Last day` / `Last week` / `Last month` / `Last 3 months` / `Last year` / `Trending` /
  `Recently added` / `Last updated` / `Most popular` / `Total mods` / `Alphabetical`），`option.value` 一个字节不动；
  社区自由标签（`Truck` / `Car` / `4x4` / `Vehicle Tweak` / `Vehicle New`）、文档/法律正文与普通用户内容里的
  `All` / `Trending` / `Last week` 因此保持原文（`test/modio.test.mjs` 有普通节点反例）；
  `home` 新增首页**站方固定说明**整段（首屏说明、四条特性、四步分节标签与步骤说明、工具包/引擎/白标/
  游戏内界面/定向发布/变现段、统计条四个标签、CREATE 与 PLAY 各五张卡的标题与说明、案例说明句、页尾 CTA 两句）；
  `docs` 侧栏新增 `Console → 主机`、`Mobile → 移动端`；留存统计句 `within 50% of their peak` 的译文改为
  「日均同时在线人数与峰值的**差距**平均不超过 50%」（旧稿「维持在峰值的 50% 以内」等于只剩一半，语义相反）。
- `src/cleanup.js`：`modioHomeCtaBlock()` 的 demo 问句判定改为中英双态（`MODIO_HOME_CTA_QUESTIONS`），
  修掉「汉化开启后 CTA 判定失效」的隐患（v1.0.12 遗留局限）。
- `src/locals/nexus.js`：Help Center 两条栏目说明**不进页面级 `support` 词库**，改为
  `pages:['support']` + `selector:'a.category p'` 的 scoped 规则（帮助文章正文里同句保持英文）；新增两条
  `pages:['support']` 的 scoped 规则：`.article-count`（`articles → 篇文章`，数字节点原样）与
  `#noResults`（`No results found → 未找到结果`）；浏览页页大小面板的另一半 `md:block` 营销块按保存的页面 DOM
  补一条 scoped 规则（`selector:'[id^="headlessui-listbox-options"] div[class~="md:block"]'`，
  `Learn more` / `with premium` / `Browse more results for mods, collections and media everywhere.`）。

### 3. 校验

| 校验 | 结果 |
| --- | --- |
| `npm run verify`（主管串行运行） | rc=0，**204 项**（最小 DOM 24 / jsdom 78 / mod.io 20 / 固定枚举 10 / 多游戏 8 / 默认分区 All 29 / 手选偏好 15 / 广告净化与检测兼容 20）；8 份取证快照覆盖率 100%（未命中 0） |
| `node --check dist/mods-zh.user.js` | rc=0 |
| `git diff --check` | rc=0 |
| 产物 | `dist/mods-zh.user.js`，版本 `1.0.13`（字节数与 SHA256 见交付回执） |
| 重建 | `node build.mjs` 输出与冻结产物逐字节一致（SHA256 `3754188CBA7126005A2F751C351504E7A5A56CE56E0D3130821E3CD7026AC231`） |

新增/重写用例（夹具取自保存的页面 DOM 片段，逐条断言「英文原文消失 + 译文出现」，可捕捉「词条存在但运行期不可达」）：

| 用例 | 覆盖点 |
| --- | --- |
| `modio.test.mjs` 官网首页深度汉化 | 70+ 条 `[英文, 中文]` 逐条断言；`<br>` 拆分标题、`<i>all</i>` / `<b>your</b>` 片段拼接；统计数字与百分比原样；品牌与代号保留 |
| `modio.test.mjs` 首页 UGC/法律负例 | 三个案例卡游戏名、页脚案例链接、`© 2026 mod.io Pty Ltd`、商标免责三句、内联 `contact us` 的 `href` 与句末节点 |
| `modio.test.mjs` 关闭汉化逐字还原 | 拆分标题、内联链接、特性列表逐字回英文，再开复原 |
| `modio.test.mjs` 筛选条枚举 | 三组 `<select>` 的 `option` 文本逐项比对（含两组 `All`），平台项原样，`value` 一个字节不动 |
| `modio.test.mjs` 游戏页自由标签 | `Truck` / `Car` / `4x4` / `Vehicle Tweak` 保持原文，同卡片真实按钮仍翻，`About and support` 照翻 |
| `modio.test.mjs` docs 侧栏平台项 | `Console`/`Mobile` 翻译，`PC`/`VR`/`REST API`/`C++ SDK`/`Unreal`/`Unity`/`Discord` 原样 |
| `modio.test.mjs` CTA 双态 | 汉化开（块内中文）与关（英文原文）两种状态都必须被广告净化标记 |
| `browser.test.mjs` Help Center 卡片 | 两条栏目说明、四张卡片的 `N 篇文章`（数字节点原样）、搜索按钮 `aria-label`、`#noResults` 空态、正文同形句不动；正文容器特意用**没有 `.prose` 的裸 `article`**，所以真的在检验 `a.category p` 定域 |

### 4. 未验证（如实记录）

- **Nexus 主站匿名 403**：`www.nexusmods.com` 的浏览页、合集媒体页、新旧文件页线上抓不到 DOM，本轮
  **不做 live 全覆盖结论**。浏览页页大小面板的**窄屏 `md:hidden` 与桌面 `md:block` 两块**，结构取自本机
  保存的页面 DOM 并在本地回放确认；`[data-e2eid="select-mods-per-page"]` 与 `N items` 模板沿用 v1.0.12，
  **没有据猜测新增任何选择器**；合集媒体页选项/chips、文件页分组动作本轮未重新取证。
- mod.io 游戏页的筛选面板（tags 折叠区）在本轮取样时未展开，因此只按 `Truck` / `Car` 这类**自由标签**
  处理（不翻）；若站点把某个标签升级为站方枚举，需要重新取证再补。
- 页尾 CTA 的最终可见性依赖广告净化开关；汉化开关与广告净化开关是两个独立开关，
  两者任意组合下 CTA 都不应误伤首屏 hero（已有近邻反例用例）。

## v1.0.14 · 被依赖项默认全部、两站界面汉化与页脚试用邀请净化（2026-12）

取证（真实页面 DOM / 实机取样，逐条记录在 `docs/evidence/nexus-chrome-2026-12.md` 与
`docs/evidence/modio-2026-12.md` §9）：

| 页面 / 位置 | 方式 | 结论落在 |
| --- | --- | --- |
| Nexus Skyrim SE 浏览页页头无障碍跳转链接 | bsk 真实 `focus` 后可见，`href="#mainContent"` | `nexus-chrome-2026-12.md` §1 |
| Nexus 页脚 Instagram 图标 | 新旧两套页面实采，落点 `instagram.com/nexusmodsofficial` | §2 |
| Nexus 旧版文件页导航与账户菜单齿轮 | 实采原生 `title` / `alt` 原值 | §3 |
| Nexus 合集卡片徽章（`a:has(p.bg-info-weak)` 双重确认） | bsk 选择器确认 + 真实悬停 | §4 |
| Nexus 徽章悬停提示 | 运行中只读 React `props.children` 取回英文原文 | §5 |
| Nexus 页脚「支持 NEXUS MODS」试用块 | `get-html` 原样片段 | §6 |
| mod.io `/g/snowrunner/m` | 独立干净 Chromium，HTTP 200；三组原生 `<select>` 与真实 option value | `modio-2026-12.md` §9 |
| Thunderstore GTFO ThermalAlignFix 被依赖项页 | SSR 对照、独立 Chromium 逐帧检查与实点 | 裸路由默认第一分区，`?section=all` 后两组控件都选中全部 |

### 1. 改动

- Thunderstore 被依赖项列表复用现有默认分区逻辑。页面的 canonical 指向所属模组详情页，手选分区按包记忆。已有显式分区、分类、页码和锚点保留。

- `src/locals/nexus.js`：页头 `header a[href="#mainContent"]` 两条跳转链接文案；页脚
  `footer a[href="https://www.instagram.com/nexusmodsofficial"]` 的 `title`；旧页导航
  `a.headlogo, .nav-interact.rj-notifications, .nav-interact.rj-messages` 三条 `title`、
  `img[src*="preferences-cog.svg"]` 的 `Notification preferences`；合集徽章规则从
  `p[class*="bg-info-weak"]` 改为 `p.bg-info-weak.text-info-50` **并补 `allow`**（补上穿过
  `[href*="/collections/"]` ignore 的通道，这是 v1.0.13 徽章没翻到的真实原因）并新增 `Top pick`；
  新增 `div.z-tooltip[role="tooltip"]` 的两条完整官方提示句。
- `src/locals/modio.js`：`detect()` 新增 `mods` 页型（`/g/<game>/m`、`/g/<game>/m/`），`alias` 到 `game`；
  `select option` 规则的 `pages` 增加 `mods` 并补 `Today` / `Most subscribers` / `Highest rated`；
  新增四条 scoped 规则（顶栏 `/g` `/library` `/content` 三项、`button[aria-expanded].tw-cursor-default`
  的 `N more platforms`、`a[href*="/m?"] h6` 五条区块标题、`a.mod-button-transition.tw-size-7[href="#"]`
  的 `mobile menu trigger`）。
- `src/cleanup.js`：Nexus 新增第二条 guarded 规则 `footer div.text-left` + `nxFooterPremiumBlock()`
  （`h3.text-title-sm` 支撑栏标题 + `a.nxm-button.nxm-button-premium` 精确落点
  `https://users.nexusmods.com/account/billing/premium` + 可见试用标签 + 直接子恰好两个 + 去掉标题与
  CTA 后无剩余文字）。既有 `div.bg-premium-weak` 规则保留。
- 版本：`package.json` / `package-lock.json` → `1.0.14`；README 词条口径更新为
  Thunderstore 615 / Nexus 584（dict 508 + scoped 153）/ mod.io 195（dict 145 + scoped 62），合计 1394。

### 2. 校验（本轮实际运行）

| 校验 | 结果 |
| --- | --- |
| `node --check src/cleanup.js`、`src/locals/nexus.js`、`src/locals/modio.js` | rc=0 |
| `node build.mjs` + `node --check dist/mods-zh.user.js` | rc=0，版本 `1.0.14` |
| `node test/browser.test.mjs` | **80 passed, 0 failed**（v1.0.13 为 78，新增 2 条） |
| `node test/modio.test.mjs` | **21 passed, 0 failed**（v1.0.13 为 20，新增 1 条） |
| `node test/cleanup.test.mjs` | **21 passed, 0 failed**（v1.0.13 为 20，新增 1 条） |
| `node test/community-section.test.mjs` | **35 passed, 0 failed**，新增 6 项被依赖项路由回归 |
| `npm run verify` | 退出码 0，8 份覆盖快照未命中均为 0，重建 SHA-256 一致 |
| `git diff --check` | rc=0 |

新增用例：

| 用例 | 覆盖点 |
| --- | --- |
| `browser.test.mjs` 页头跳转链接 / 页脚 Instagram / 旧页导航 `title` | 页头 `Skip to content` 与 `href` 不变；`<main>` 里同 `href` 的同名锚点不翻；页脚 Instagram `title` 翻译而页外同名链接标题不动；既有 X 口径保持；`headlogo` / 通知 / 私信 / 齿轮 `title` 翻译且齿轮 `alt` 原样；描述正文不翻 |
| `browser.test.mjs` 合集卡片徽章与徽章提示 | `<a href="…/collections/abc">` 内 `p.bg-info-weak.text-info-50` 的 `Top pick` → 精选；同卡 `data-e2eid` 标题/摘要与正文同句保持英文；`.z-tooltip` 两整句翻译 |
| `modio.test.mjs` 游戏内模组列表 `/g/snowrunner/m` | 两组 `<select>` 文本逐项（含 `Today` / `Most subscribers` / `Highest rated`）与真实 `option.value` 一字不动；顶栏三项、`3 more platforms`（数字保留）、五条区块标题、`mobile menu trigger`；模组卡片标题与作者链接、正文同名单词不翻 |
| `cleanup.test.mjs` 页脚试用邀请块 | `h3 + 会员 CTA` 的 `div.text-left` 被标记，祖父数据块/账单控件/伪子域落点/无文字图标/标题不符的块全部不标记且节点不删，关闭净化标记与样式一并还原 |

独立 Chromium 核对了发布产物。Thunderstore 直接打开和从详情点入都未采到旧分区结果帧，分别采到 23 帧和 22 帧 All。该页实测 All 有 8 条结果，手选「不含 AI」后有 4 条。历史回退回到 All 条目。mod.io 在实页切换排序并核对 `subscribers_total` 与原文恢复。Nexus 使用实采 DOM 回放检查焦点、悬停、提示就地更新和两个开关。

### 3. 未验证（如实记录）

- `alt` 不在引擎属性白名单，`User avatar`（mod.io 登录头像，两处响应式结构）与 Nexus 通知齿轮的 `alt`
  仍是英文，只影响读屏；本轮不扩 `alt` 通道（全局放开会把 UGC 图片替代文本一并卷入）。
- Nexus 主站匿名抓取仍返回 403，上述结论来自真实页面 DOM 回放与实机取样（含 bsk 真实 focus / hover），
  不宣称全站 live 覆盖；合集媒体页选项、文件页分组动作等 v1.0.13 起就未复验的部分状态不变。
- mod.io 平台折叠层（点开 `3 more platforms` 后的平台清单）本轮未取证，只翻按钮的读屏标签。

## v1.0.16 · 固定界面全集补译、术语表与返回社区修复（2026-12）

本轮回应三件事：① 用户指出 v1.0.15 汉化仍不充分，要求按站点固定 UI 全集地毯式补齐（不只截图里那几处）；
② 用户要求「同种情景同一个词只有一种译法」，术语一致性要机器强制而不是靠记性；
③ 用户报告「雷电商城（Thunderstore）从模组详情返回游戏社区，仍按官方的『模组（不含 AI）』展示」。

### 1. 返回社区仍停在「不含 AI」的根因与修复

根因不在词条，在**判定时序**。`src/community-section.js` 的 `sectionListingShellSeen()` 只要看到列表外壳
（`.package-search__search-params` 或 `.package-search__results`）就判定「这页没有分区组」，并把结论写进
`decided` 永久生效。SPA 从详情返回社区是**分阶段渲染**：实测 t≈240ms 外壳与卡片已到、分区组（Radix
`role="radiogroup"`）要到 t≈390ms 才出现。于是脚本在中间态就写死了 `no-sections`，真分区组随后出现也不再
补 `section=all`，页面就停在站点默认的「模组（不含 AI）」。

修复（`src/community-section.js`）：

| 改动 | 说明 |
| --- | --- |
| 外壳出现只记 `shellSeenAt` | 新增 `SECTION_NO_SECTIONS_GRACE_MS`（默认 900ms，`window.__MODS_ZH_SECTION_NO_SECTIONS_MS__` 可覆盖）；窗口内一律 `waiting`，**不写** `decided` |
| `settled` 判据 | `elapsed >= GRACE && (document.readyState === 'complete' \|\| elapsed >= GRACE * 3)`；`readyState` 是**充分条件不是必要条件**，长轮询页面永远不是 `complete`，否则守卫会挂到 15s 预算耗尽 |
| `decided` 从 `Set` 改 `Map` | 终态可回读（`sectionStatus().decided` 仍返回数组），修复「写死就不能撤销」的结构性原因 |
| 终态只在副作用成功后记录 | `sectionDecide(…, 'applied', …)` 移到 `location.replace(target)` 成功之后；失败落 `failed` 并把 `navigating` 复位 |
| 守卫生命周期 | TTL 到点与 `sectionGuardRelease` 都清 `SectionGuard.entry`，慢页面才能重新遮挡 |

**先证伪再证明**（每次修复都先让新用例变红）：

| 用例 | 红（改前） | 绿（改后） |
| --- | --- | --- |
| `回归：从模组详情返回社区，分阶段渲染（外壳先到、分区组后到）仍补 section=all` | 站在 v1.0.15 产物上跑 jsdom 复现脚本 → `RESULT: 返回时没有补 section=all  ← BUG 复现` | 当前构建 → `RESULT: 返回时补上了 section=all` |
| `反证：确认窗口为 0（旧判定）时，返回社区的中间态会被误判 no-sections` | 以 `noSections: 0` 复现旧判据 → `status.section === 'no-sections'`，随后出现的分区组**不再**触发导航（正是用户截图里的状态） | 与正向用例成对，证明正向断言有判别力 |
| `长轮询页面（readyState 一直是 interactive）：确认窗口的三倍后仍要定论 no-sections` | 退回「`readyState` 为必要条件」的写法 → `FAIL … 实际 waiting / 分区组可能还在渲染，继续等待`（39 passed, 1 failed） | 40 passed, 0 failed，2.4s 内定论且守卫解除 |
| `慢页面回归：遮挡 TTL 到点后分区组才出现，仍要重新遮挡（不能露出错误列表）` | 不清 `SectionGuard.entry` 时该用例红 | 绿 |

时序断言的写法也修了一处隐患：`SECTION_QUIET_MS` 与确认窗口都改成 IIFE，测试注入 1000ms 并断言
`cost < 300`。原来用「测得的耗时 < 被测量的阈值」等于零余量，机器一慢就假绿或假红。

### 2. 固定界面全集补译（不只截图）

取证：`docs/evidence/nexus-v116-probe.md`、`docs/evidence/modio-v116-probe.md`（原始 DOM 落盘
`nx-browse.html` / `nx-perpage.html` / `modio-drawer.html`，结构均来自真实页面，非猜测选择器）。

| 站点 | 补齐项 | 关键定域依据 |
| --- | --- | --- |
| Nexus | 分类枚举 41 → **125**；新增 16 条自由标签词表 | 选项结构 `<label><p …><span class="truncate …">NAME</span><span class="text-neutral-subdued">(N)</span></p></label>`，计数节点原样 |
| Nexus | 排序按钮**当前值**（`select-sort-by` / `select-sort-direction`） | 按钮自带 `aria-label="排序依据"`，值在子 `span`；选择器按 `data-e2eid` 锚定，不锁标签名（两份取证文件标签不一致） |
| Nexus | 下拉面板 `[role="listbox"]` / `[id^="headlessui-combobox-options"]` | 页型限 `browse`/`game`/`collection`/`media`，`exclude` 掉 `[data-e2eid^="remove-filter-"]`（已选 chip 的删除按钮不是选项） |
| Nexus | 浏览页 `Include` / `Exclude`、Premium 每页下拉卡与锁定项 | 实页 DOM；`option.value` 与链接落点不动 |
| mod.io | 账户抽屉 `MY ACCOUNT` / `General settings` / `Privacy` / `Access` / `Log out` / `View profile` / `My account` | `div[role="menu"]` + `a[href="/me/account"]` 等真实落点；用户名节点（`p.tw-font-bold.tw-text-md.tw-truncate.tw-max-w-40`）仍 UGC |
| mod.io | 筛选 `Required` 组、`RequiredByAll` / `Optional` / `Auto-Verified` / `Animation` | 实页筛选面板 |
| mod.io | `Add a comment...` placeholder、`Reply` | 文本通道新增硬闸后，placeholder 只能走属性通道，`allow` 不得指向裸 `TEXTAREA` |
| mod.io | 排序 `Date updated` / `Highest rated` / `Alphabetical`、依赖说明整句 | 实页 |
| mod.io | 缩写相对时间 `2y 6mo ago` → `2 年 6 个月前` | `MI_REL_UNITS = {s,m,h,d,w,mo,y}` 逐单位换算；`exclude` 掉 `[class*="mod-content"]` / `[class*="mod-view-text"]` 正文区 |

**依赖卡片的锚套锚结构**：真实 DOM 是外层卡片 `a[href="/g/drg/m/drglib"]` 里嵌作者链接
`a[href="/g/drg/u/samamstar"]`。因此规则的 `allow` 必须重复选择器的结构限定才放行；用 `innerHTML`
拼的测试夹具**在结构上不可能**表达锚套锚，改为 DOM API 构造，并断言 `DRGLib` / `samamstar` /
`href === '/g/drg/m/drglib'` 逐字不变、`更新于 2 年 6 个月前` 正常产出。

### 3. 术语表：机器强制一致性

新增 `src/locals/_glossary.js`（`CANONICAL` / `EXCEPTIONS` / `normalizeTerm`），**不进** `build.mjs` 的
PARTS，因此不随产物分发（有闸门断言）。`test/glossary.test.mjs` 8 道闸门：

| 闸 | 拦截什么 |
| --- | --- |
| ① 术语表自洽 | `CANONICAL` 内部同一英文键重复、译文为空 |
| ② CANONICAL 与源码逐字一致 | 词表里写了、源码里其实是另一个译法 |
| ③ 同键多译必须登记 | 同一英文键在站点里出现两种译法，且未写进 `EXCEPTIONS` |
| ④ `EXCEPTIONS` 无悬空键 | 例外写了但源码里没有那个译法（死条目） |
| ⑤ 术语表不进 dist | 有人把 `_glossary.js` 加进 PARTS |
| ⑥ 引擎硬编码中文与词表同源 | `src/engine.js` 里直接写进站点 UI 的中文（12 处）与站点词表分叉 |
| ⑦ 净化双态标签与词表同源 | `cleanup.js` 的双态标签数组里的中文与词表分叉 |
| ⑧ 扫描量下限 | 扫描器只扫到 223 对却报「全绿」——现在断言 `single >= 1800`、`PAIRS >= 1500`、`vocab >= 1000`、`checked >= 10` |

**同形异义按义项登记，不按字符串**：`Next`（分页 / 向导）、`Cards`（分类 / 布局）、`Review`（评测 /
审核）、`Console`（主机 / 控制台）都在 `EXCEPTIONS` 里写明理由。绝不允许「把整条键丢进例外」绕过一致性。

闸门本身也修过两个真缺陷：

- **假绿**：扫描器正则被双重转义、`[\u4e00-\u9fff]` 写成了字面反斜杠，实际只扫了 1953 对里的 223 对。
  加了每道正则的命中下限断言，并**先证明它会红**（注入一条不一致 → 失败）。
- **假红**：闸门⑦按大小写敏感比较，而运行期消费者都是 `nxCleanText(el).toLowerCase()` 再
  `indexOf`。`支持 nexus mods` ↔ 词表 `支持 NEXUS MODS` 本来是**同一个**译法。修正为两侧都
  `toLowerCase()` 后，混排大小写无需任何豁免；同时删掉一条真的死条目 `'开始免费试用'`（
  `NX_PREMIUM_HERO_LABELS`，两处 `Start free trial` 都产出 `免费试用`，没有规则会产出它）。

### 4. 引擎两处 UGC 加固（code review 发现）

| 缺陷 | 表现 | 修复 |
| --- | --- | --- |
| B1 `rawPatterns` 通道不守 `ignore`/`allow` | `allow` 能穿透硬 UGC 区，UGC 被改写 | 与 `lookupScoped` 走同一套 `mayIgnore`：`isIgnored(el) → rule.allow → siteHardUgcHit → el.closest(rule.allow)` |
| B2 文本通道未挡用户输入元素 | `Add a comment...` 这类草稿态文本可能被写入 | `translateTextNode` 硬闸 `parent.isContentEditable \|\| SKIP_TAGS.includes(parent.tagName)`；`allow` 不得指向裸 `TEXTAREA` |

两条都**先证红再证绿**：B1 用真实锚套锚依赖卡（`DRGLib` / `samamstar` / `href` 逐字不变 + 时间正常翻译）；
B2 用 `Add a comment...` 草稿文本不被改写。

### 5. 校验结果

| 校验 | 结果 |
| --- | --- |
| `npm run verify` | 退出码 0，**250 ok / 0 failed**：术语表 8 + smoke 24 + browser 91 + mod.io 30 + 固定枚举 10 + 多游戏 8 + community-section 40 + 手选偏好 15 + cleanup 24 |
| `node --check` | `src/community-section.js`、`src/cleanup.js`、`src/engine.js`、`src/locals/{nexus,modio,thunderstore}.js`、`test/glossary.test.mjs`、`test/community-section.test.mjs` 全部 rc=0 |
| 覆盖率快照 | 8 份全部 100%（thunderstore 66/66、nexus 427/427、modio 85/85 等，未命中 0） |
| 两次构建 | 字节完全一致，`dist/mods-zh.user.js` **429829 B**，SHA-256 `965a64043dd952cbc259edc38495550d662058da6ea97d97d4ae4fad4b4b4566`，归一化（仅去 `@downloadURL`/`@updateURL`）`04f5f2145df8cc73e49d16a7f918ce7c789a296d1e85c4244db3f2aef81aa780`（早前记的 `06b5c1d1…` 是错的，已用两种独立方法重算修正） |
| `git diff --check` | rc=0 |

### 6. 未验证（如实记录）

- `EXCEPTIONS` 里的键是**站点无关**的（N13）：同一英文键在三个站点都出现时，例外只按键名匹配，不区分站点。
  本轮没有站点间真冲突，但结构上存在盲区。
- `normalizeTerm` 只做小写与折叠空白，未剥尾部标点（N14）；`Add a comment...` 这类带省略号的键依赖精确匹配。
- 确认窗口 900ms（长轮询兜底 2700ms）在极慢设备上仍可能偏短；实测样本是 240ms/390ms，余量约 2.3 倍。
- Nexus 主站匿名抓取仍 403，本轮 Nexus 结论来自本机保存的真实页面 DOM 回放与实机取样，不宣称全站 live 覆盖。
- mod.io 依赖卡片的独立匿名复现失败（`probe-dep*.mjs` 均返回 `No mods found for this collection`），
  真实结构取自 `mo-v116c.json`。

## v1.0.17 · Thunderstore 排序下拉汉化与默认排序（2026-12）

取证文档：`docs/evidence/thunderstore-sort-v117.md`（curl SSR + headless Chrome 实页 + 站点 bundle）。

### 1. 用户报告与溯源

| 报告 | 结论 | 依据 |
|---|---|---|
| 排序触发器与下拉里的 `Trending` 没汉化 | 属实，词表缺 `Trending` / `New & Trending` | 触发器 `#packageOrder` 的当前值是夹在两个 `<svg>` 之间的裸文本节点；菜单项是 `button[role=menuitemradio].select__option` |
| 下拉里的「最新最热」是不是本脚本改的 | **不是** | `git grep 最新最热`（src/test/dist）0 命中；`git log --all -S` 历史上从未出现；引擎只写文本节点与 `placeholder`/`aria-label`/`title`，全仓无节点增删；站点回写逻辑不改选项顺序。实为浏览器第三方翻译扩展对 `New & Trending` 的机翻 |

补译：`TS_SORT_ZH`（6 项）+ 社区总览 `TS_COMMUNITIES_SORT_ZH`（4 项）；规则锚在 `#packageOrder` 与
`[role="menuitemradio"][class*="select__option"]`，页型限定 `community` / `author` / `package`
（依赖列表页同属 `package`；包详情页整页 `select__trigger` 计数为 0）。社区总览锚点是被翻译的 `aria-label`，写双态。
术语表新增 `'New & Trending': '最新与热门趋势'`；`Trending` 沿用三站统一的「热门趋势」。

### 2. 默认排序改为「最后更新」

| 站点事实 | 证据 |
|---|---|
| 参数名是 `ordering`（`?order=` 无效） | `fs(t){ const s = t.get("ordering"); return s && Pe(s) ? s : V() }`；`?ordering=last-updated` → 200 且 SSR 触发器文本 `Last updated`；`?order=last-updated` 触发器仍是 `Trending` |
| 站点默认排序就是 Trending | `function V(){ return Z() ? "trending" : "last-updated" }` + 页面环境 `VITE_ENABLE_TRENDING_SORT: "true"` |
| 选中站点默认值时站点会删掉参数 | `g !== s.order && (s.order === undefined || s.order === V() ? t.delete("ordering") : t.set("ordering", s.order))` |

实现（`src/community-order.js`）：

- 无 `ordering` 且无手选 → 补 `ordering=last-updated`；显式参数（含空显式参数）一个字节都不动。
- 真实点击菜单项记为手选（按社区 / 依赖页分键，sessionStorage + 6 小时 TTL），之后裸 URL 按手选恢复；
  手选值等于站点默认值时也照样写进 URL，否则站点会删参数、默认值又顶上去。
- 与分区默认值**合成一次导航**：`sectionTargetUrl()` 调 `orderFragmentFor()`（纯 URL + 存储判定，不依赖 DOM）。
- 自己发起导航前必须有 `#packageOrder` 证据；没有控件的页面定论 `no-control`，不盲塞参数。
- 防循环：补过之后站点若把参数删掉，sessionStorage 的 applied 标记命中同一路径就不再补。
- 调试开关：`window.__MODS_ZH_ORDER_DEFAULT__`（`''` / `false` 关闭）、`__MODS_ZH_ORDER_WAIT_MS__`、`__MODS_ZH_ORDER_STORE__`。

### 3. 校验结果

| 项 | 结果 |
|---|---|
| `npm run verify` | exit=0，**262 项 0 失败**（术语表 8 / 最小 DOM 24 / jsdom 95 / mod.io 30 / 固定枚举 10 / 多游戏 8 / 默认分区 40 / **默认排序 8** / 手选偏好 15 / 净化 24） |
| 新增 `test/community-order.test.mjs` | 8 项：默认补参只导航一次、作者页与依赖列表页、显式参数不动、与分区合成一次导航、真实手选恢复（英文与中文标签）、防循环、关闭开关/非目标路由/无控件 |
| 反向验证（排序模块） | 从 `build.mjs` 的 PARTS 摘掉 `src/community-order.js` → 8 项全红；恢复 → 8 项全绿 |
| 反向验证（排序汉化） | 把两条排序规则的 `dict` 置空 → `FAIL 排序触发器当前值 Trending 未翻译` 等；恢复 → 95 项全绿 |
| 隔离开关 | 分区与偏好两份测试的夹具默认 `__MODS_ZH_ORDER_DEFAULT__ = ''`，避免排序片段混进它们的目标 URL 断言 |
| `node --check` | `src/community-order.js`、`src/community-section.js`、`src/bootstrap.js`、`src/locals/{thunderstore,_glossary}.js`、`build.mjs`、四份测试文件全部通过 |
| `git diff --check` | rc=0 |
| 产物 | `dist/mods-zh.user.js` **453209 B**，SHA-256 `595c832f7336db5690c379f2dbbfe047bcb7b5b30e40d5bc43ba3453b850a598`，归一化（仅去 `@downloadURL`/`@updateURL`）`9d36c25afed3ece152e1ea587ff67bc78903d34c396401cf35be8eb45042395c`，`// @version 1.0.17` |

### 4. 未验证（如实记录）

- 手选识别按菜单项**文本**（英文或本脚本译文）反查枚举值；站点若改用图标或改文案，需要同步 `ORDER_OPTION_VALUES`。
- 站点若关闭 `VITE_ENABLE_TRENDING_SORT`，`ordering=trending` 会被判非法并回落站点默认；本模块仍按手选记账，但站点侧会改写。
- 排序等分区定论的上限 4 秒：超时后自己导航（可能两次整页加载），该路径只有测试覆盖（`wait: 0`），未做实机复现。
- 依赖列表页的排序汉化只有 SSR 证据 + 规则页型覆盖，未做实机点击复测。
