# 术语表

本项目的领域语言。只收概念，不收实现细节。

**词条（entry）** —— 一条 `英文原文 → 中文译文` 映射。原文必须是站点 DOM 里真实出现过的完整文本，取自 `docs/evidence/` 的快照。

**页型（page）** —— 站点内部的界面类别，由 URL 判定。Thunderstore 有 `home` / `communities` / `community` / `author` / `package` / `upload`；Nexus Mods 有 `home` / `games` / `game` / `browse` / `mod` / `collection` / `media` / `news` / `forums` / `support` / `account`。词条按页型分组，另外有一组 `global` 全站生效。

**界面元素（UI element）** —— 站点提供的、与内容无关的文案：导航、按钮、筛选器、分类枚举、语言枚举、排序项、统计标签、面包屑、提示语。

**UGC（user generated content）** —— 站点用户生产的内容：模组名称、包名、作者名、上传者名、模组描述正文、变更日志、评论、帖子、文件名。

**忽略区域（ignore region）** —— DOM 子树，命中即整棵跳过。每个站点一组选择器，用于把 UGC 圈出来。

**正则组（pattern）** —— 无法用固定文本表达的词条：结果计数（`1-20 of 19588 results`）、相对时间（`4 weeks ago`）、日期（`20 Oct 2026` / `06 September 2026, 6:22AM`）、带数字的状态标签（`Required (0)`、`Go to page 2`）。

**覆盖率（coverage）** —— 取证快照里被词条与正则命中的行数占比。口径与运行期一致，未命中即失败。

**幂等扫描（idempotent scan）** —— 译文本身不会再命中词条，因此重复扫描同一段 DOM 不产生新写入，MutationObserver 不会被自身写入喂成死循环。

**固定枚举（enumerated UI）** —— 站点服务端下发的、跨社区共享的界面值：Thunderstore 的分区（Sections）、
分类（Categories）、其他筛选（Deprecated / NSFW）。与 UGC 同名时（`Developer Tools` 既是分区也是分类，
`Libraries` 既是分类也常是 mod 名）必须靠 DOM 上下文区分，不能进全局字典。

**标题锚点（include）** —— `site.scoped` 规则的额外判定：容器选择器命中后，容器内还要存在文本等于
`include` 的标题元素（`<summary>Sections</summary>`）规则才生效。用来在同一层 `<details>` 里隔离
「分区」与「分类」两组枚举，见 `docs/adr/0003-context-anchored-enumeration.md`。

**共享枚举表（shared table）** —— Thunderstore 的四条 `scoped` 规则都写 `dict: TS_ENUM_ZH`，指向同一个
`Object.freeze` 对象（398 条）；测试断言 `r.dict === rules[0].dict`，防止哪一天有人又复制一份。

**站方固定说明（site copy）** —— 站点自己写的、与某个模组/作者/用户无关的说明性文案：
首页营销段落与特性列表、步骤说明、空态提示、Help Center 栏目说明、页脚栏目名。
判据是「换任何一个模组、任何一次访问，这段文字都一字不变」，与 UGC 的界线由 DOM 真实结构兜底
（`a[href*="/m/"]`、`[class*="mod-content"]`、`a[href*="/u/"]` 等忽略区）。
它和**界面元素**的区别只是长度：长的说明句同样进词条，但必须是**整节点**原文
（站点用 `<br>` / `<i>` / `<b>` 拆开的，按实机片段分别登记，拼起来才是完整句子）。

**受控筛选值（controlled filter value）** —— 站方维护、跨社区一致的筛选枚举：
mod.io 门户与游戏页三组原生 `<select>` 里的上线时间（`Last week` / `Last month` /
`Last 3 months` / `Last year`）与排序（`Trending` / `Recently added` / `Last updated` /
`Most popular` / `Total mods` / `Alphabetical`），Nexus 分类与语言枚举同理。
它们是界面词，可以翻；但**同一条控件里的平台项**（Windows / PlayStation 5 / Nintendo Switch /
Oculus）是品牌或系统名，按品牌保留原文。`option` 的 `value` 属性属于站点逻辑，一个字节都不动。

**自由标签（free tag）** —— 由某个社区/作者自己维护、跨社区不成立的标签值：
SnowRunner 卡片上的 `Truck` / `Car` / `4x4` / `Vehicle Tweak` / `Vehicle New`。
它们与**受控筛选值**在 DOM 上可能长得一模一样（同样在 `<button><p>` 里、同样带筛选语义），
区别只在来源：站点没有把它们写进任何 i18n 词表、换一个游戏就不存在。因此自由标签一律不翻，
而且卡片整棵锚点默认忽略 —— 标题、标签、作者三类用户文本共用同一层保护。

**样本覆盖率（sample coverage）** —— 两种口径，不要混用：
① `npm run coverage` 的静态口径：`docs/evidence/*.txt` 快照里的行被词条/正则命中的比例（现为 8 份全 100%）；
② 运行期口径：在实机 DOM 上按「英文原文不再出现 + 期望译文出现」逐条断言的条目数
（`test/modio.test.mjs` 的首页深度用例一次覆盖 70+ 条）。
静态口径证明「词条存在」，运行期口径证明「词条可达」——词条存在但运行期不可达（比如容器被忽略、
文本被 `<br>` 拆成两个节点）属于缺陷，只有第二种口径能抓到。
