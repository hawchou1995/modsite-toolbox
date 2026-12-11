# 模组站工具箱

把 Thunderstore、Nexus Mods 与 mod.io（含文档站）的**界面元素**翻成简体中文的脚本猫 / 油猴兼容 userscript（userscript）。

只翻界面，不碰内容：模组名称、作者、描述正文、评论、文件名一律保持英文原样 —— 这些是你要复制去搜索、对比、报错的东西，翻了只会碍事。

- 词条（按站点各自去重，同一英文键跨页型只计一次）：**Thunderstore 615 键**（`dict` 合并去重 215 + 固定枚举表 `TS_ENUM_ZH` 398 + scoped 规则里的固定小表，跨表去重后 615）+ **Nexus Mods 584 键**（`dict` 合并去重 508 + scoped 规则里的上下文词表，合并去重后 584）+ **mod.io 195 键**（`dict` 合并去重 145 + scoped 规则里的上下文词表，合并去重后 195），按站点去重合计 **1394 键**（各站去重后相加，**不是**跨站并集；口径＝该站点各页型 `dict` 分组的键与所有 `scoped` 规则 `dict` 的键合并去重）；`scoped` 规则表内的同键按上下文重复生效，不另计入。**62 条全局正则**（Thunderstore 20 / Nexus 28 / mod.io 14）另有 scoped 规则内的完整锚定正则（mod.io 卡片统计 6 条）；Nexus 扩展覆盖游戏、合集、媒体、新闻、论坛、帮助（含 Help Center 首页卡片说明与文章数）、API 文档与账户固定 UI，mod.io 覆盖官网（含首页固定段落/特性列表/分步/统计/案例说明）、游戏门户（筛选枚举只在真实 `<select>` 的 `option` 里生效）、游戏页、模组页、合集页与 docs.mod.io 侧栏
- Thunderstore 固定枚举独立成表：`const TS_ENUM_ZH = Object.freeze({…})`，**分区 55 + 分类 370 + 分组标题 4（Sections / Categories / Other filters / Filters）= 398 条**（当次 371 个社区逐个抓取后去重，见 `docs/evidence/thunderstore-communities-2026-11-16.md`），六条 scoped 规则共享这一张表（侧栏分区、侧栏分类、卡片徽标、详情页侧栏分类标签、移动端抽屉标题、作者 Manage Package 弹窗里的分类多选），按 `<summary>` 标题或结构锚点生效，不进全局字典
- **默认分区 All（v1.0.9 起，v1.0.10 补首帧遮挡）**：新进入 Thunderstore 社区首页 `/c/<社区>/` 或作者列表 `/c/<社区>/p/<作者>/` 且 URL 没有显式 `section` 时，用**一次** `location.replace` 只追加 `section=all`，让列表默认覆盖含 AI 的全部包。已有显式 `section`（含 `?section=` 空值、重复项）、包详情页、没有分区组的社区、其他站点一律不动；其它查询值与 hash（含 `includedCategories` / `excludedCategories` 多选分类）原样保留——**默认 All 不等于抹掉分类**。
  闪烁：`replace` 生效前旧文档会先画出「第一分区」的列表，因此 v1.0.10 在**解析期**就注入一条条件 CSS（`html[data-modszh-section-guard]`），只隐藏计数（`.package-search__results`）、列表/空态（`.package-search__packages` / `.no-result`）与被选中的非 All 分区标签（侧栏与 drawer 两份），不隐藏头部/筛选器外壳/布局，不做整页白屏；前进后退、切路由、`pagehide`、bfcache 与超时都会解除（等待 1.5s、发起导航后 2.5s 两个上限）。判定改在解析期（document 级 MutationObserver，不等 `DOMContentLoaded`、不等 80ms 静默），站点 `pushState` 造成的**真路径变化**还会在 `pushState` 返回前同步挂上遮挡，避免旧列表露一帧；查询串变化不触发。
 手选与跨文档记忆（v1.0.10，`src/community-prefs.js`，与视觉遮挡分离）：只在**社区主页**做真实交互（Sections 单选组的分区选项、分类/其它筛选控件上的点击、方向键等选择键）才算手选；按「标签页 + 社区」存进 `sessionStorage`（最多 8 个社区、6 小时 TTL），记的是**状态**而不是「URL 变了」——`all`（默认 All）/ `first`（手选回第一档，站点会删掉 `section`）/ 具体分区，加上 `includedCategories` / `excludedCategories` 列表。所以「选 All 但分类仍在」会记住 All + 分类，「从 All 手选第一档且没有分类」也会记住，两者都不算清空；只有「All 且一个分类都没有」或用户明确清空才回到默认。之后同一标签页里以**裸主页**进入（包括详情页 → 裸主页的整页新文档、详情 → 主页的 SPA 返回）会先于默认 All 判定恢复这次真实选择，恢复只重写 `section` 与两个分类参数，无关参数与 hash 原样保留。显式目标链接（URL 自带 section 或分类）只对本次生效，不写成长手选；脚本自己补的 `section=all` 不算手选；跨社区不串。为恢复而注入的「已手选」抑制只在**社区主页**生效，离开主页（作者页/详情页）立即解除，不会把同社区作者页永久锁在默认 All 之外；用户刚在筛选区选完的那一次不多做导航（当前 URL 就是最终状态）。「活动手选」还按**具体页面**归属：站点的手选记忆按社区分键（主页与同社区作者页共用一条），脚本在 `pushState` / `replaceState` 返回前与 `popstate` 同步时先把上一页留下的那条收回，再做遮挡判定与默认 All 判定——因此主页手选不会把作者页锁在第一档，作者 A 的手选也不会带进作者 B，回到裸主页仍按存储恢复；收回只针对「我们记下的那条值」，显式带 `section` 的链接与用户点击都不受影响。
- **首帧翻译（v1.0.10）**：中文化改在解析期增量进行——document 级 MutationObserver 在每个解析/动态变更批次里就地翻译新节点，不再等 `DOMContentLoaded` 与 80ms 防抖；动态插入的节点**自身**的 `placeholder` / `title` / `aria-label` 也会翻（`querySelectorAll` 不含 root 自身，已单独补）；拆分结果计数、必需依赖、上传摘要、作者页头这类依赖父容器完整文本的条目，按最近的上下文容器补翻。React 水合把文本改回英文时会在下一批次重翻，关闭开关仍逐字还原站点当前值。
- **详情/卡片/菜单/页脚补漏（v1.0.11，取证见 `docs/evidence/thunderstore-detail-2026-12.md`）**：
  · 上传页 `/package/create/` 表单区**六条静态说明**（Upload your package as a ZIP file. / Select the team … associated with. / Select communities … listed under. / Select descriptive categories … / NSFW 说明 / Double-check your selections …）。它们全在 `.form-section__description` 里、被站点 ignore 的 `[class*="description"]` 整棵跳过，因此用一条 `pages:['upload']` + `allow` 的 scoped 规则**只放行 `.form-section__header-texts .form-section__description` 这六个容器**，README / 卡片描述等真 UGC 仍不翻。
  · 卡片与侧栏更新时间：站点相对时间组件的 1 单位过去式没有数字（`yesterday` / `last week` / `last month` / `last year`）以及 `a minute ago` / `an hour ago`。这些词本身很普（用户名、团队名、标题都可能是），所以只在结构锚点 `time[datetime]` 内翻；带数字的 `3 days ago` 一类沿用原有全局正则。
  · 卡片统计按钮悬浮/focus 的提示：卡片是 Radix Tooltip portal（`div.tooltip`，只在悬浮时挂到 body），文案模板为 `<带千分位的数字> Downloads` / `Likes`，社区卡片还有 `Packages`；详情侧栏同一组件给的是全小写单复数 `downloads` / `likes`。规则锚定 `div.tooltip`，数字（含逗号）、0 与单复数原样保留，简介/作者里的同串不动。
  · 详情页侧栏 `Dependants` 链接：SSR 是 `14<!-- --> other mods` 两个文本节点、模板固定用复数，按 `a[href*="/dependants"]` 锚定 + 一个拆节点处理器翻成「14 个其他模组」（单文本节点形态走 scoped 正则）。
  · 详情页侧栏官方分类标签：`.package-categories-and-tags__body` 里带 `?includedCategories=` 的 `.tag`，复用 `TS_ENUM_ZH`（AI Generated → AI 生成、Libraries → 库）；README 与卡片标题里的同串保持原样。
  · 顶栏用户/团队菜单（点击才挂载）：`My profile` → 我的个人主页、`All Teams` → 所有团队、`Admin` → 管理后台、`Filter teams...` → 筛选团队…。`All Teams` 与团队名同类名，锚点用 `a:not([href*="/p/"])`（团队项链接是 `/c/<社区>/p/<团队>/`），所以用户名 `HawChow`、真实团队名、以及真的叫 `All Teams` 的团队都不翻；移动端 popover 同理。
  · 全站页脚：`© <年份> <版权主体> and contributors.` 只换模板词尾（年份与主体是插值，Thunderstore / Overwolf Ltd 都原样保留），`This page is` + 内联链接 `open-source ❤` 按节点修整，`href` / `aria-label` 宿主 / 图标节点身份不变；React 水合把年份拆成多节点（甚至带末尾空格）也照样只换词尾，普通文本里的同串不动。
- **作者 Manage Package / Nexus 文件页 / mod.io 新站点（v1.0.12，取证见 `docs/evidence/thunderstore-manage-2026-12.md`、`nexus-files-collections-2026-12.md`、`modio-2026-12.md`）**：
  · Thunderstore「Manage Package」弹窗（作者自己管理软件包，v2 生产前端 + legacy 上游公共 TS UI 两套外壳）：软件包状态、编辑分类、上架/下架、标记为已弃用/取消弃用、保存更改、info/danger 警告句、Toast 反馈。弹层由 Radix portal 挂到 body，规则按 `.modal__content, .modal-content` + **标题锚点**定位（同一套 modal 还承载审核/举报弹窗），标题本身翻成「管理模组」后靠 `INCLUDE_TARGETS` 的中英双态继续命中；分类多选里是社区分类枚举，复用 `TS_ENUM_ZH`；`.toast` 上的六个状态句与详情内容区 `.alert` 的已弃用提示同样覆盖。
  · Nexus 文件页 `?tab=files`：`Main files` / `Optional files` 等**七个分段标题**（`#mod_files .file-category-header h2`）、`Preview file contents` / `Version history`（含拆节点形态）/ `File archive`（`#mod_files a`）、`Date uploaded` / `File size`（`.file-download-stats .titlestat`）、`Mod manager download` / `Manual download`（`mod-download-modal`）；作者文件名（`dt.file-expander-header p`）与描述正文里的同串一律不翻。
  · Nexus 合集页：`<游戏名> collections` 只换后缀、`All collections` 走词条、`Install hundreds of mods with the click of a button.` + `Learn more about collections`（内联链接 href 不动，`allow` 只放行这一行）、官方 `Easy install` 徽章；`AI-Generated / AI Assisted / AI Media` 取自站点公开 i18n 词表。
  · `@match` 可达性：`forums` / `help` / `wiki` / `api-docs` / `next` 五个一方子域此前 `detect()` 有分支但元数据没覆盖，本轮补齐为 8 个 Nexus 主机 + `mod.io` + `docs.mod.io`，并加「站点 hosts 声明 ↔ `@match` 双向一致」冒烟用例锁死清单。`next` 与 mod.io 的接口/静态资源/下载流按 `skipPages: ['asset']` + `document.contentType` 双重判定，在 `cleanupBoot` 之前就整体不启动（不做汉化，也不跑广告净化/检测兼容）。
  · mod.io 新增独立适配（`src/locals/modio.js`）：官网、游戏门户 `/g`、游戏页、模组页、合集页（alias 到 game）与 docs.mod.io（Docusaurus 侧栏/工具条）。站点类名是 Tailwind 工具类，没有组件级语义类名，因此以「页型 + 精确整串」为主，UGC 靠真实结构保护：正文 `[class*="mod-content"]` / `[class*="mod-view-text"]`、**模组卡片锚点 `a[href*="/m/"]` 整张默认保护**、用户链接 `a[href*="/u/"]`、标题 `h1,h2,h3`、代码与输入框；文档正文（`.theme-doc-markdown`）不在任何规则里。实机复验（v1.0.12 修正，原文见 `docs/evidence/modio-2026-12.md` §7/§8）：卡片的动作按钮是真实控件 `<button><span class="tw-transform">Subscribe</span></button>` 与 `<button><span class="sr-only">Add to collection</span></button>`，统计标签在 `<span class="sr-only">Total downloads 9.5M</span>`（可见值旁边的纯数值节点原样保留），标题是 `A[href*="/m/"] > span.tw-font-bold…`。因此卡片锚点继续整棵保护，只用两条 scoped 规则的 `allow` 放行**真实 `button`** 与**统计 `span.sr-only`**：标题即使正好叫 `Subscribe` / `Collections` / `Total downloads 9.5M` 也保持原文，同卡片里的按钮与统计仍然翻；顶栏 `Recent` / `Add` / `Log in`、Cookie 条 `Manage your settings` / `Essential Only` / `Allow All` 与 docs 侧栏 `Collections` / `Dependencies` / `Metrics` 一并补齐。
  · 广告净化与检测兼容的作用域现在要分开说：广告净化 v1.0.12 新增 mod.io 官网页尾独立 CTA 推广块一条 **guarded** 规则（结构 + 文案 + 落点三重判定，见 `docs/evidence/modio-2026-12.md` §8，关闭即还原）；检测兼容仍只有 nexus + thunderstore 有已取证 writer，mod.io 与 Nexus 新补子域如实显示 `unsupported`，不由新增规则推导「检测兼容也支持」。
- **Nexus / mod.io 深度汉化（v1.0.13，取证见 `docs/evidence/modio-2026-12.md` §8 与 `docs/evidence/nexus-files-collections-2026-12.md` §1-§3）**：
  · mod.io 官网首页的**站方固定文案**整段补齐（不是只补四条例子）：首屏 `mod.io provides a trusted solution … in-game on PC, Console, Mobile & VR`、四条特性、四步 `ENABLE/CREATE/PLAY` 的分节标签与四段步骤说明、`The total UGC & mod toolkit for …`、五张 CREATE 卡片、五张 PLAY 卡片、`Trusted and chosen by industry leaders` 与三张案例卡的说明句、统计条 `Downloads / Monthly active users / UGC creators / Live games`、页尾 CTA 两句。站点用 `<br>` 把几个大标题拆成两个文本节点、把 `all` 放进 `<i>`、把 `your` 放进 `<b>`，因此这些标题**按实机片段**登记（`Cross-platform UGC on` + `all systems & stores` 等），拼起来才是完整中文；变现段的内联 `contact us` 链接单独一条，`href` 与句末标点节点原样。
  · **不翻**：游戏名（Baldur's Gate 3 / SnowRunner / Crypt of the Necrodancer）、品牌与代号（mod.io / Unreal / Unity / SDK / SSO / UGC / PC / VR / AI；页脚整条 `ISO 27001 certified` 单独登记为「ISO 27001 认证」，单独的 `ISO 27001` 字样不在词库）、数字与百分比（3.5B+ / 90%↑ / 1500% / 2%）、版权行与商标免责声明（法律文本），以及 SnowRunner 卡片上的**社区自由标签**（Truck / Car / 4x4 / Vehicle Tweak / Vehicle New …）。
  · mod.io 门户与游戏页的**站方固定筛选枚举**只登记在真实筛选控件的作用域里：一条 `pages:['games','game','collection','mods']` + `selector:'select option'` 的 scoped 规则（实机三组原生 `<select>`；`mods` 是 v1.0.14 新增的游戏内模组列表页型 `/g/<game>/m`），上线时间 `All / Today / Last day / Last week / Last month / Last 3 months / Last year`、排序 `Trending / Recently added / Last updated / Most popular / Most subscribers / Highest rated / Total mods / Alphabetical`。这些短词**不进**页面级或全站词库，社区自由标签、文档/法律正文与普通用户内容里恰好写成 `All` / `Trending` / `Last week` 的节点保持原文（用例里有普通节点反例）；平台项（Windows / Mac / Linux / Android / iOS / XBOX … / PlayStation … / Nintendo Switch … / Oculus）逐项保持原文，`option` 的 `value` 一个字节都不动。搜索框占位符 `Search games (Ctrl+K)` / `Search  (Ctrl+K)`、顶栏 `Integrate a game`、读屏提示 `You have unread notifications`、页面标签按钮 `About and support`、页脚 `Resources / Case studies / Legal` 一并补齐。
  · docs.mod.io 侧栏 `Console → 主机`、`Mobile → 移动端`；`PC` / `VR` / `REST API` / `C++ SDK` / `Unreal` / `Unity` / `Discord` 保持原文，文档正文不翻。
  · Nexus Help Center 首页：两张带说明的栏目卡（`Important documents regarding the use of Nexus Mods services.` / `Answers to many questions regarding Nexus Mods websites and services.`）的两句说明**不放进页面级 `support` 词库**，只登记在 `pages:['support']` + `selector:'a.category p'` 的 scoped 规则里，因此帮助文章正文里出现同一句时保持英文；**动态文章数**（`.article-count` 里 `16` 是独立节点、`articles` 是标签节点 → 「16 篇文章」，数字原样），以及搜索空态 `No results found`（`#noResults`，单独一条 scoped 规则）。文章正文与法律文本不翻。
  · **广告净化的双态修正**：页尾 CTA 的 demo 问句进了词库之后，`modioHomeCtaBlock` 的文案判定改成中英双态（`MODIO_HOME_CTA_QUESTIONS`），汉化开启（块内已是中文）与关闭（英文原文）都能命中；`test/modio.test.mjs` 有「汉化开/关两态都必须标记」的用例。
  · **取证边界**：Nexus 主站匿名抓取返回 403（`https://www.nexusmods.com/games/skyrimspecialedition/mods` 等），本轮浏览页**页大小面板的窄屏 `md:hidden` 与桌面 `md:block` 两块**，结构取自本机保存的页面 DOM 并在本地回放确认，**没有**在 403 之后的线上页面重新取证，因此不宣称 live 全覆盖；合集媒体页的选项与 chips、新旧文件页的分组动作本轮未重新取证。页大小控件沿用 v1.0.12 已有的 `[data-e2eid="select-mods-per-page"]` 规则（`docs/verification.md` 里标为未验证），没有据猜测新增选择器。
- **两站漏译补齐与页脚试用邀请净化（v1.0.14，取证见 `docs/evidence/nexus-chrome-2026-12.md`、`docs/evidence/modio-2026-12.md` §9）**：
  · Nexus 页头无障碍跳转链接（`header a[href="#mainContent"]`，`Skip to content` → 跳到主要内容；锚点按 href 而非文案，正文同名锚点不翻）；页脚官方 Instagram 图标标题（按**落点 URL** `footer a[href="https://www.instagram.com/nexusmodsofficial"]` 定域，不用会随译文失配的 `title=` 选择器）；旧版文件页导航的三个原生 `title`（`Nexus Mods home` / `You have unread notifications` / `View forum messages`）与账户菜单通知齿轮的 `title`（`Notification preferences`）。
  · Nexus 合集卡片徽章：v1.0.13 的规则缺 `allow`，徽章所在的合集卡片锚点命中 `[href*="/collections/"]` 的 ignore 整族，导致 `Easy install` / `Top pick` 一直没翻到；现在 `p.bg-info-weak.text-info-50` 选择器与 allow 只放行徽章 `<p>` 自身（同卡标题/摘要属 UGC，仍原样）。徽章悬停提示只按 `.z-tooltip[role="tooltip"]` 里的**完整官方整句**登记（`Highly reliable setup and install.` / `Handpicked by Nexus Mods for quality and reliability.`，原文从运行中的只读 React props 取回）。
  · Nexus 页脚「支持 NEXUS MODS」会员试用块：新增第二条 guarded 净化规则（`footer div.text-left` + `h3.text-title-sm` 支撑栏标题 + `a.nxm-button-premium` 且落点精确为 `https://users.nexusmods.com/account/billing/premium` + 可见试用标签，且直接子只有这两个元素）；祖父节点里的站点数据/服务器信息、账单控件、只有图标的同形按钮、伪子域同名路径一律不标记，关闭净化即还原。浏览页顶部 `div.bg-premium-weak` 的既有规则保留。
  · mod.io 游戏内模组列表页 `/g/<game>/m`（v1.0.13 落到 `global` 页型、整页英文）：新增 `mods` 页型（`alias` 到 `game`，带 slug 的详情页仍判 `mod`），把该页型加进 `select option` 的筛选枚举规则并补 `Today` / `Most subscribers` / `Highest rated`；顶栏 `Browse games` / `My library` / `My content`（按 `/g` `/library` `/content` 落点定域）、平台折叠按钮读屏标签 `N 个更多平台`（保留数字）、区块标题 `Trending / Recently added / Top rated / Most popular / Last updated`（`a[href*="/m?"] h6`，模组卡片的 `/m/<slug>` 仍整棵 UGC 保护）、移动菜单触发按钮 `title`（按稳定结构 `a.mod-button-transition.tw-size-7[href="#"]` 定域）。
  · Thunderstore：被依赖项列表 `/c/<社区>/p/<作者>/<包>/dependants/` 纳入同一套「裸路径进入、没有显式 `section` 时默认 All」的范围；手选状态**按包独立**记忆，作用域口径与社区主页 / 作者列表一致（显式 `section` 含空值与重复项、其他查询值、hash 一律原样保留）。
  · **已知边界**：`alt` 不在引擎属性白名单，`User avatar` / 通知齿轮的 `alt` 仍是原文（只影响读屏）；本轮不扩 `alt` 通道，避免把 UGC 图片的替代文本一起卷入。Nexus 主站匿名 403 仍在，上述结论来自真实页面 DOM 回放与实机取样，不宣称全站 live 覆盖。
- **反拦截弹窗原生关闭、新版搜索弹层与统计图、组件内文案（v1.0.18，取证页见下）**：
  · **取证页**（2026-12-11，匿名可达的真实线上 DOM）：`https://www.nexusmods.com/helldivers2/mods/16741`（旧站详情页 / `?tab=files` / `?tab=stats`）、`https://www.nexusmods.com/games/helldivers2/mods`（新版浏览页的快速搜索弹层）、`https://mod.io/g/cyberpunk-2077/m`（游戏页分类树与工具栏）。
  · **反拦截弹窗改走原生关闭（F3 收紧版）**：`Disable your Adblocker and double your download speed` 这一条不再只靠 CSS 压成 `display:none`（那样站点留下的遮罩与 `body` 滚动锁仍在，页面滚不动）。新增 `nxDismissAdblockNotices()`：只在 Nexus、只认**一个**标题全文等于该整句的**站方 modal 外壳**（`role="dialog"` / `<dialog>` / `aria-modal` / 类名含 modal|dialog|popup / 站方 adblock id），标题按 `h1-h6`+`[role=heading]` 拼接后**逐字相等**（拆行也成立，不做正文子串匹配）；作者描述（`hardUgc`）里的同形结构不进候选；同标题外壳不止一个、或外壳内合格关闭控件不是**恰好一个**，一律退出不猜。关闭控件判定走三路（结构类名/`data-e2eid`、可见文案或 `aria-label`/`title` 的关闭整词中英双态、图标字形 `close`），可见性用 computed style + 祖先隐藏 + `disabled`，零尺寸判空只在**文档确实有布局**时启用（jsdom 无布局仍可测）。只点它自己那个唯一**可见且可用**的原生关闭控件：元素必须是 `<button>` 或 `role="button"`；`<a>` 只允许**没有 href 属性**或**明确的 `#`**（`href=""` 会重载页面，同样不点），位于真实跳转锚点内的控件也排除；表单关联按钮（含 `<button form="id">`，按 DOM 的 `ctl.form`）**只允许 `ctl.type === 'button'`**（缺省/无效 type 在 DOM 里就是 `submit`），无表单关联时只排显式 `type="submit"`；`:disabled`（含 `<fieldset disabled>` 继承）与 `aria-disabled` 排除。**永不代点** `Allow ads`、购买、会员、试用（文案与落点双重排除）。关闭后**不改** `html/body` 的 `overflow`/`position`——遮罩与滚动锁由站方自己的关闭流程解除；焦点只在关闭前位于弹窗之外时还原。找不到关闭控件（0 个或 >1 个候选）时**什么都不做、也不记账**（不打标记、不隐藏、不解锁），下一批 DOM 变化仍会复核——站点常先渲染标题、后插关闭按钮，或把控件分两批挂载；只有真的点到才记账。`src/cleanup.js`；`test/cleanup.test.mjs` 六条回归：原生关闭解遮罩+普通 modal 并存、作者正文含标题、标题不完整、找不到关闭控件、两外壳歧义、拆行标题+重复挂出。
  · **开放 shadow DOM**：`<mod-download-modal>` 这类站方 web component 把按钮文案画在自己的 shadow root 里，document 的 TreeWalker 与 MutationObserver 都看不到。引擎新增开放 root 登记与独立观察器（closed root 不碰）；**登记表与被观察 root 的观察器同生同灭**——观察器会强引用被观察 root，只过滤 `WeakRef` 会让 root 永远回收不了、观察器数组只增不减（协调者复核 F1）；同时设 24 条上限并优先淘汰 **宿主 `isConnected === false`** 的记录；上限淘汰只是不再观察，不代表组件从文档上消失，因此关闭开关时按「登记表 ∪ 文档现况」取并集逐字还原（被淘汰过但仍在页面上的 root 同样还原），重新开启复译。`src/engine.js`；`test/browser.test.mjs` 有还原/复译、反复挂载 40 次后登记与观察器有界、宿主卸载即清观察器、被上限淘汰但仍挂着的 root 照样还原四条回归。
  · **拆词动作标签收紧**：`UPLOAD A <strong>MOD</strong>` 这类被拆成两个文本节点的导航动作，上轮版本扫全站 `span`，作者正文里偶发的同形句子会被改（协调者复核 F2）。现在要求 ① 结构（唯一子元素 `<strong>` + 大写动词 + 名词枚举）、② 必须落在 `<a href>` 里且**该链接的可见文案（剔除图标字形文本后）就等于这句标签**；③ 还必须落在已取证的容器里——站方页头/导航地标、带 `.section-content` 的组件宿主、或已确认的上传/视频动作落点（不靠全文相等，图标连字 `cloud_upload` 本身就在 textContent 里，比 raw 相等永远不会命中）。落在 ignore 区（站方的 `a[href*="/videos/"]` 整族）时还要被 scoped `allow` 精确点名。译文按中文语序黏合（「上传模组」，不再出现「上传 模组」）。
  · **新版快速搜索弹层**（`div[aria-label="Search Nexus mods"]`，实测锚点稳定；内部 headlessui id 每次都变，不能当锚点）：`All content` / `Images` / `Videos` / `Users` / `Recent Searches` / `Clear all` / `My games` / `Search keyword` / `Clear search` / `View all results` / `Enter`–`Esc` 快捷键提示与 `Customise your search preferences` 整条补齐；搜索词与游戏名条目原样。
  · **统计标签页**（`?tab=stats`）：`Mod statistics` / `DATA GROUPING:` / `Auto|Daily|Weekly|Monthly` 与 Highcharts SVG 里的 `Zoom` / `From` / `To` / `Totals` / `Total Endorsements` / `Mod Download History` / 图例与 `1m 3m 6m YTD 1y All` 缩放档；只认这几类容器，坐标轴刻度、数据点标签与范围输入框的**真实日期值**一律不动，Highcharts 自己的缩放/解析与 SVG 结构不碰。
  · **面包屑与侧栏标签徽标**：面包屑与标签链接都落在 ignore 的 `[href*="/games/"]` 整族里，上轮新加的规则没有 `allow`，实际一条都翻不到（本轮实页复核发现）。现在面包屑放行 `#breadcrumb a` 这一层（`Mods` → 模组、`Armour` → 护甲，游戏名与末段模组名原样），标签徽标放行带 `tags_yes[]`/`tags_no[]` 落点的芯片（`Replacer` / `Models/Meshes` / `Related to Movies/TV/Books/Other Games`），模组标题、描述与自由标签不动。
  · **视频动作链接**：`Upload video` / `Link a new video` / `ADD A <strong>VIDEO</strong>` 的落点都在 `/videos/add`，同样被 `[href*="/videos/"]` 整族保护，改用 `allow` 精确放行这三个动作（`关联新视频`、`上传视频`、`添加视频`）。
  · **图标字体整族跳过**：`i.material-icons` / `[class*="material-symbols"]` 里的文本是被字体渲染成图标的**字形名**（`cloud_upload`、`account_circle`、`close`…），翻成汉字会让页头按钮整个走样；文本与 `aria-label` 两路一起跳过。
  · **账户菜单与下载状态**：`Member`（账户菜单角色行，按容器定域）/ `Download App` / `My profile` / `My collections` / `My media` / `My wallet` / `Site preferences` / `Download history` / `No unread notifications right now`，以及文件页的 `You haven't downloaded this mod yet` / `You have downloaded this mod` / `You have to be logged in to download files`。
  · **mod.io**：工具栏 `Link account` → 关联账户（站方自己的中文界面没有本地化这条）；Cyberpunk 2077 分类树补 `Animations` / `Sound` / `Cyberpunk: Edgerunners` / `Show mature content` / `Other Characters` / `Songbird` 与全部人物分类名（`Johnny Silverhand` → 强尼·银手 等 10 条），写法一律取站方中文界面自己的用词；`label` 里的计数节点（纯数字）与 `h1/h2/h3`、卡片锚点、`mod-content` 全部保持原样。
  · **mod.io 排序菜单（F4 实机复核，取证见 `docs/evidence/modio-sort-menu-2026-12-11.md`）**：截图里「点开后的菜单」**不是原生 select**——排控件是 `<button aria-label="Sort by Recently added">Recently added</button>`，点开是站方自定义 `div[role="dialog"][aria-modal]` 浮层（标题 `Sort by`、`Close`、`<li><button>Trending/Recently added/Last updated/Most popular/Most subscribers/Highest rated/Alphabetical</button></li>`），打开时整片英文；`/g` 与 `/g/cyberpunk-2077/m` 同一组件。上线时间/我的库/平台才是原生 `<select>`（label 已由 `select option` 规则中文化、`value` 仍是 `Today` / `Last week`，选中后 URL 变 `?timespan=Today`）。新增三条定域规则：排序行（完整类名串）、菜单标题+关闭（`include: 'Sort by'` + `allow` 只放行该层 h2/按钮）、触发器（`button[aria-label^="Sort by"]`，可见值走词表、`aria-label` 用函数模式只换尾部）；`select option` 与菜单共用 `MODIO_SORT_ZH`。实测点 `Most popular` → `?_sort=-downloads_total`，翻译不触及参数。
  · **Nexus 标签建议弹层（F4）**：`.popup-mod-tagging` 补用户截图里的四条状态图例（`Tags confirmed by the author` / `Tags confirmed by users` / `Tags not confirmed yet` / `Tags rejected by the author`）；建议标签行的「全大写标签名 + 括号计数」用函数模式处理——只有名字命中既有受控词表（大小写不敏感）才翻，`MODELS/MESHES (99)` → `模型/网格 (99)`，未收录的（`BODY STIGMA (0)`、作者自由标签）与计数、行尾锁/加号图标字符一位不动。**未登录无法核实**弹层登录态视觉，因此只按截图可确定的文案与 `.popup-mod-tagging` 有限作用域断言。
  · **术语表**：本轮出现「同一概念、两种站方写法」的键按**界面出处**登记进 `EXCEPTIONS` 并写明理由（`Models and Textures`、`Character Customization`、`Faces`、`Immersion`、`Sound`、`Graphics`、`My profile`、`Other`、`From`），`Member` 统一为「成员」；`test/glossary.test.mjs` 8 道闸门全绿。
  · **取证边界**：反拦截弹窗只在站点自己判定「检测到拦截」时渲染，本机浏览器没有拦截器，实页**没有复现到该弹窗的真实 DOM**；本轮按站方固定文案锚定、关闭控件按结构查找，并用 jsdom 夹具做与「不点 Allow ads / 不碰普通模态 / 锁与焦点还原」的回归，**未宣称**在真实触发场景下验证。Nexus 新版浏览页的快速搜索弹层已实页打开确认（`All content` 等条目的未译状态与规则命中均按打开后的 DOM 核对）。
- **排序下拉汉化与默认排序改为「最后更新」（v1.0.17，取证见 `docs/evidence/thunderstore-sort-v117.md`）**：
  · **排序键值漏译**：社区/作者/依赖列表的排序触发器 `#packageOrder`（当前值是夹在两个 `<svg>` 之间的裸文本节点）与 Radix 菜单项 `button[role=menuitemradio].select__option` 此前没有 `Trending` / `New & Trending` 词条，停在英文。新增 `TS_SORT_ZH`（`Trending`→热门趋势，与 Nexus / mod.io 统一；`New & Trending`→最新与热门趋势；其余四项沿用既有译法），规则按页型限定 `community` / `author` / `package`（依赖列表页同属 `package`，包详情页整页没有 select）。社区总览 `/communities/` 的另一套排序（`Sort communities by` / `Name` / `Latest` / `Popular`）一并补齐，锚点是被翻译的 `aria-label`，因此写双态。
  · **默认排序改为最后更新**：站点排序参数是 `ordering`（`?order=` 无效），站点自身默认 `V(){ return Z() ? "trending" : "last-updated" }`，页面环境 `VITE_ENABLE_TRENDING_SORT=true` ⇒ 默认就是 Trending。新增 `src/community-order.js`：无 `ordering` 且无手选时补 `ordering=last-updated`；显式参数一个字节都不动；真实点击菜单项记为手选（按社区/依赖页分键，sessionStorage + 6 小时 TTL），之后裸 URL 按手选恢复——因为选中站点默认值时站点会把参数从 URL 删掉，不记账就会与默认值互相顶。与分区默认值**合成一次导航**（`sectionTargetUrl()` 带本模块片段），自己导航前必须有 `#packageOrder` 证据，补过之后站点若又删参数则由防循环标记兜住。
  · **说明**：用户截图里下拉中的「最新最热」不是本脚本产生的（仓库、产物与全部历史均无该串；引擎只改文本节点与 `placeholder`/`aria-label`/`title`，不增删或重排节点），而是浏览器第三方翻译扩展对 `New & Trending` 的机器翻译。
- **本轮用户可见范围（v1.0.17）**：Thunderstore 社区/作者/依赖列表与社区总览的排序下拉文案；列表页默认排序由 Trending 改为 Last updated。不改变显式 `ordering`、用户手选、分区与分类参数、hash；模组名、作者、描述不变。
- **固定界面全集补译、术语表与返回社区修复（v1.0.16，取证见 `docs/evidence/nexus-v116-probe.md`、`docs/evidence/modio-v116-probe.md`、`docs/evidence/thunderstore-back-nav-v116.md`）**：
  · **Thunderstore 从模组详情返回社区仍停在「模组（不含 AI）」**：`sectionListingShellSeen()` 把「列表外壳已出现」当成「页面没有分区组」的判据，而 SPA 返回是**分阶段渲染**（实测外壳+卡片 ≈240ms、分区组 ≈390ms），于是在中间态就写死了 `decided`，之后真分区组出现也不再补 `section=all`。现在改成可撤销判定：外壳出现只记 `shellSeenAt`，必须等 `SECTION_NO_SECTIONS_GRACE_MS`（默认 900ms）的确认窗口过去仍未见到分区组才定论 `no-sections`；窗口内保持 `waiting` 且不写 `decided`。长轮询页面 `readyState` 永远不是 `complete`，因此确认条件写成 `elapsed >= GRACE && (readyState === 'complete' || elapsed >= GRACE * 3)`，不会把守卫挂到 15s 预算耗尽。终态记录从 `Set` 改为 `Map`（可回读），且只在 `location.replace` 成功之后才记为 `applied`。
  · **Nexus Mods 固定界面全集**：分类枚举 41 → **125** 项（含截图里的 `Quality of life` / `Utilities for Players` / `Visual Effects/Particles` 等整组）、新增 16 条自由标签词表；排序按钮**当前值**新增 `select-sort-by` / `select-sort-direction` 两条定域规则（按钮自身带 `aria-label="排序依据"`，值文本在子 `span` 里，因此选择器按 `data-e2eid` 锚定、不锁标签名）；下拉面板 `[role="listbox"]` 与 `[id^="headlessui-combobox-options"]` 按页型 `browse`/`game`/`collection`/`media` 定域，并 `exclude` 掉 `[data-e2eid^="remove-filter-"]`（已选条件 chip 上的删除按钮不是选项）；浏览页 `Include` / `Exclude` 与 Premium 每页项数下拉卡（含锁定项）一并补齐。模组名、作者、描述、自由标签、链接落点与 `option.value` 逐字节不动。
  · **mod.io 固定界面全集**：账户抽屉（`MY ACCOUNT` / `General settings` / `Privacy` / `Access` / `Log out` / `View profile` / `My account`，用户名仍原样）、筛选面板 `Required` 组与 `RequiredByAll` / `Optional` / `Auto-Verified` / `Animation`、依赖说明整句、`Add a comment...` placeholder、`Reply`、排序枚举 `Date updated` / `Highest rated` / `Alphabetical`，以及缩写相对时间 `2y 6mo ago` → `2 年 6 个月前`（`MI_REL_UNITS = {s,m,h,d,w,mo,y}` 逐个换算，数字与顺序保留）。依赖卡片是**锚点套锚点**（外层卡片 `a[href="/g/drg/m/drglib"]` 里嵌作者链接 `a[href="/g/drg/u/samamstar"]`），因此 `allow` 必须与选择器的结构限定一致才放行，作者名与模组名仍原样。
  · **术语表机器化**：新增 `src/locals/_glossary.js`（`CANONICAL` + `EXCEPTIONS` + `normalizeTerm`），不进 `build.mjs` 的 PARTS，因此**不随产物分发**。`test/glossary.test.mjs` 8 道闸门强制「同一概念只有一种译法」：术语表自洽、CANONICAL 与源码逐字一致、同键多译必须在 `EXCEPTIONS` 里写明理由、`EXCEPTIONS` 无悬空键、术语表不进 dist、引擎硬编码中文与站点词表同源、净化双态标签与词表同源。同形异义（`Next` 分页 vs 向导、`Cards` 分类 vs 布局）按**义项**登记例外，不允许把整条键丢进例外绕过一致性。
  · **引擎两处 UGC 加固**：原始文本通道（`rawPatterns`）此前不遵守 `ignore` / `allow` 语义，导致 `allow` 能穿透硬 UGC 区；现在与 `lookupScoped` 走同一套 `mayIgnore` 判定。文本通道新增硬闸：`contentEditable` 与 `SKIP_TAGS` 内的节点一律不写，`allow` 也不得再指向裸 `TEXTAREA`（评论框 placeholder 改由属性通道处理）。
- **本轮用户可见范围（v1.0.16）**：只界定这一轮改动触及的界面范围，不在此预写发布状态：
  · **Thunderstore**：社区主页、作者列表、被依赖项列表的「裸路径进入默认 All」判定时序；不改变显式 `section`、用户手选、分类参数与 hash。
  · **Nexus Mods**：浏览页筛选树（分类/标签/排序/页大小）、排序按钮当前值与下拉、Premium 每页卡；模组名、作者、描述与自由标签不变。
  · **mod.io**：账户抽屉、筛选面板必需组、依赖区说明与时间、评论输入与回复动作、排序枚举；卡片标题、作者、正文与文档不变。
- **本轮用户可见范围（v1.0.15）**：下面只界定这一轮改动触及的界面范围，不在此预写用例结果与发布状态：
  · **Nexus Mods**：游戏页（页头 Mods / Collections / Media 三标签与相邻计数、Premium 大图与顶部促销窄条里的官方试用 CTA）、内容偏好（content preferences）设置区、浏览页布局，以及旧版模组详情页与评论区里的站方界面文案；模组名、作者、描述正文与评论正文仍按 UGC 原样保留。
  · **mod.io**：动态提示（悬浮/focus 才挂载的 tooltip 与读屏标签）、添加与导航入口，以及受控筛选枚举（`select option` 作用域里的上线时间与排序）；社区自由标签、卡片标题与文档/法律正文不变。
  · **广告净化（可逆）**：Nexus 的三处会员推广——顶部促销窄条（`div.bg-premium-weak`，须内含指向官方会员落点的 `a.nxm-button`）、页面内 Premium 大横幅（`div.border-premium-moderate`）与页脚「支持 NEXUS MODS」的 Premium 试用邀请——以及 Steam 联盟卡（instant-gaming 商品落点 + `Affiliate link` 标识）都登记为净化目标，关闭开关即逐条还原；账号管理、到期/取消与真实下载入口不动；Nexus 页面上的 Vortex 介绍属于站方功能说明，留在页面上。
- 覆盖：`thunderstore.io`；Nexus Mods 根域及 `www`、`users`、`forums`、`help`、`wiki`、`api-docs`、`next` 一方子域路由；`mod.io` 与 `docs.mod.io`
- 产物：单文件 `dist/mods-zh.user.js`，无外部依赖、无网络请求；GM 接口只用 `GM_getValue/GM_setValue/GM_registerMenuCommand/GM_unregisterMenuCommand/GM_openInTab/unsafeWindow`（`unsafeWindow` 仅用于检测兼容读写页面标记）
- 当前版本：`v1.0.18`

## 安装

| 渠道 | 地址 |
| --- | --- |
| Greasyfork（推荐） | https://greasyfork.org/zh-CN/scripts/601176 |
| GitHub 直装 | `https://raw.githubusercontent.com/hawchou1995/modsite-toolbox/main/dist/mods-zh.user.js` |
| 源码仓库 | https://github.com/hawchou1995/modsite-toolbox |

## 仓库改名与更新地址（v1.0.9）

本仓库改名为 `hawchou1995/modsite-toolbox`（脚本显示名 `模组站工具箱` / `Mod Site Toolbox`）。

**保持不变**：`@namespace`（仍是 `https://github.com/hawchou1995/mods-zh`）、Greasyfork 脚本 id `601176`、
产物文件名 `dist/mods-zh.user.js`、GM 存储键（`modsZh.enabled` / `modsZh.cleanup` / `modsZh.detectCompat`）、
`@author` / `@license` / `@grant` / `@match`。只换 `@homepageURL` / `@supportURL` / `@downloadURL` / `@updateURL`
的 slug。需要说清的一点：**不承诺**「旧安装升级时不会被当成另一个脚本」——ScriptCat 的安装身份依赖版本号与
来源核对，这里能保证的只是 namespace / 脚本 ID / 文件名 / 存储键没变。

发布前门禁（旧 raw 的可达性用 GET 验，**不用 301 当门禁**）：

1. 加 cache-buster 后 GET 旧地址，要求 **HTTP 200**、正文里的 `@version` 与本版本一致，并比对产物 SHA256：

   ```bash
   curl -s "https://raw.githubusercontent.com/hawchou1995/mods-zh/main/dist/mods-zh.user.js?cb=$(date +%s)" \
     | grep -m1 '@version'
   ```

   实测同类案例（如 `facebook/jest` 的旧 raw）是直接 200，301 不是必需路径，所以 301 不能作为发布门禁。
2. 若旧 raw 断链（≥ 404）：**不要**留一个永久的新仓库名——先回滚改名、暂停发布，确认可达后再走一次。
3. 已安装的 1.0.8 的 `@updateURL` 指向旧 slug，所以顺序是「**先改仓库名 → 校验旧 raw 可达 → 再推 1.0.9**」。
4. Greasyfork 更新走站内 CDN `/scripts/601176/…`，与仓库改名无关；GF 项目上配置的源码地址若写的是旧 raw URL，
   同样要走上面的 GET 校验。
5. 本轮不把本机脚本管理器里的实例替换成候选版；升级由用户在发布后自然触发。

## 翻译边界

| 翻译 | 不翻译 |
| --- | --- |
| 顶栏、侧栏、页脚导航 | 模组名称、包名 |
| 按钮、开关、标签页、面包屑 | 作者名、上传者名 |
| 筛选器、分类名、语言枚举、排序 | 模组描述正文、变更日志 |
| 下载区、统计标签（认可数 / 独立下载 / 总浏览…） | 评论、帖子、论坛内容 |
| 结果计数、相对时间、日期格式 | 文件名、代码块、输入框内容 |
| `placeholder` / `aria-label` / `title` 属性 | Cookiebot 弹窗（第三方，自带多语言） |

## 菜单

装好后在油猴面板里对本脚本点右键，有三个**互相独立**的开关，各自持久化、互不替代：

- **界面中文化：已开启 / 已关闭** —— 一键切回英文原文（原文逐字存于 WeakMap，关闭即还原），状态会记住
- **广告净化：已开启 / 已关闭**（v1.0.8 新增）—— 只隐藏已取证的广告与营销条（Nexus 旧文件页 `.ads-holder` / `#billboard_*` / `#mpu_bottom` / `#nonPremiumBanner` / `#freeTrialBanner` / `#adBlockingBanner` 与新前端促销文本容器，Thunderstore 的 `.ad-container[data-cid^="nimbus-v2-"]` 与悬浮视频广告位，v1.0.9 新增站方推广条 `.community-promo`；Nexus v1.0.9 新增新前端会员促销外壳：`div.bg-premium-weak` 只是候选，必须内含指向官方会员/注册落点的 `a.nxm-button` 才隐藏，判定不通过的同底色容器一律不动；mod.io v1.0.12 新增官网页尾独立 CTA 推广块：`div.mod-homepage-width.tw-text-center` 只是候选，必须同时满足「MAIN 直接子 + `p.mod-h2` + `p.mod-text-p-h6` + 按钮」的结构、「Want to know more about what we can do for your game or a demo?」的文案与「块内 `Chat to our team` → 站内 `/contact`」的落点，首屏 hero、导航/页脚 Contact、Cookie 选择与游戏卡都不动）。实现方式是注入一张自有样式表 + 给命中的节点打标记属性，**不删除任何 React 节点**，关闭时样式表移除、属性逐条还原。默认开启
- **检测兼容：已开启 / 已关闭**（v1.0.8，旧 Nexus 上默认开启）—— 沿站点自己的广告拦截检测函数（动态命名，按源码形态识别：`window.blockingAds` 赋值 + `Cookies.get('ab')` + `Cookies.set('ab')`）做可逆包装：检测参数固定为 **false** 后调用原函数，保留它自己的 expiry 与 `NexusConsent` 门禁，因此写入的是 `ab=0|<exp>` 而不是 `1|<exp>`。关闭后函数与 `areAdsBlocked` 恢复原实现，已写过的 cookie 状态与已渲染档位需要刷新（状态会提示 `needsReload`）。**不碰**随机 probe（`/api/scripts/adsservice.js` 的 `window.<token> = true` 只代表脚本已执行，不改写）、`adShieldActive`（AdShield 灰度总开关）与新前端 React context 的 `adsBlockedByUser`；**不 mock/替换 Cookies、fetch、XHR、定时器，不伪造 Premium，不改 `download-url` 或 DOM 上的 `download-speed`**。拿不到页面主 realm（`unsafeWindow`）或本页没有该检测脚本时，菜单如实显示「不可用 / 等待检测脚本」，不会假装成功
- **重新扫描当前页面** —— 站点改版后手动补扫
- **版本号（站点名）** —— 显示当前站点、页型、词条数、替换计数与两个新开关的状态（版本号随 `package.json` 走，不写死在菜单文案里）
测试：`npm run verify` 共 262 项（术语表 8 + 最小 DOM 24 + jsdom 95 + mod.io 30 + 固定枚举 10 + 多游戏 8 + 默认分区 All 40 + 默认排序 8 + 手选偏好 15 + 广告净化/检测兼容 24），另有 8 份取证快照覆盖率全部 100%（`docs/evidence/modio.txt` 85 行）。历史：v1.0.8 115 项、v1.0.9 137 项、v1.0.10 168 项、v1.0.11 174 项、v1.0.12 196 项、v1.0.13 204 项、v1.0.14 204 项、v1.0.15 229 项、v1.0.16 250 项。

关于「下载档位」的边界：一组同账号、同文件（74231）、同入口的 200 对照显示，`ab` 不存在时服务端渲染 `download-speed="reduced"`，`ab=0|<exp>` 时为 `standard`；随后 3 次对照均返回 HTTP 403（风控/限流），因此这只是**一组观测**，不等于稳定可复现。另有一点必须说清：两种状态下 `download-url` 都是站点自己输出的 `#ERROR-download-location-not-found` 占位符，本次观察到的可用 CDN 下载由既有第三方扩展发起，**真实大流量速度对照仍未完成**（唯一一次 Range 样本 1024 B / 612 ms / HTTP 206，不能代表任何档位）。本脚本不改 `download-url`、不改 DOM 档位伪装成功，也不承诺任何实际网速。

## 项目结构

```
mods-zh/
├── src/
│   ├── locals/
│   │   ├── _registry.js       站点注册表（SITES 数组）
│   │   ├── thunderstore.js    Thunderstore 词条 + 正则
│   │   ├── nexus.js           Nexus Mods 词条 + 正则
│   │   └── modio.js           mod.io 词条 + 正则 + 卡片控件/统计的 scoped 规则
│   ├── engine.js              文本驱动引擎：选站点 → 选页型 → 合并词条 → 遍历替换 → 监听变化
│   ├── community-prefs.js     社区主页手选偏好的跨文档记忆（sessionStorage，按社区）
│   ├── community-section.js   社区/作者列表默认分区 All（一次性 replace，见 ADR 0005）
│   ├── cleanup.js             广告净化 + 检测兼容（独立开关，见 ADR 0004）
│   └── bootstrap.js           启动、菜单、持久化、SPA 路由接管
├── build.mjs                  src/ → dist/mods-zh.user.js 单文件拼装
├── dist/mods-zh.user.js       发布产物（随仓库提交，updateURL 指向它）
├── test/
│   ├── smoke.test.mjs         最小 DOM：词条完整性、查表、开关还原
│   ├── browser.test.mjs       jsdom：真实 DOM + 真实 MutationObserver + 属性翻译
│   ├── modio.test.mjs         jsdom：mod.io 实机 DOM（卡片控件/统计/标题保护）+ 页尾 CTA 广告净化
│   ├── thunderstore-enums.test.mjs  全社区固定枚举：静态装配 + 真实 SSR 侧栏 + SPA/开关/幂等
│   ├── community-section.test.mjs  默认分区 All：冷启动/SPA/旧 DOM 竞态/手选保护/首帧遮挡/不写 history
│   ├── community-prefs.test.mjs    手选偏好跨新 Document 恢复 / All+分类与第一档记忆 / 清除与显式链接 / 跨社区不串
│   └── cleanup.test.mjs      广告净化与检测兼容：规则覆盖、SPA 动态插入、关闭还原
├── tools/
│   ├── coverage.mjs           词条覆盖率体检（快照 vs 字典，--page / --scoped 分组口径）
│   └── collect-ui-text.js     在真实页面控制台导出 UI 文本快照
└── docs/
    ├── evidence/              取证快照（两站真实页面文本）
    ├── demo/                  本地复现页（jsdom 之外的浏览器手测）
    └── verification.md        验证记录与未覆盖项
```

## 引擎怎么工作

1. `detectSite()` 按 `location.hostname` 选站点，`currentPage()` 按 `pathname` 选页型（Nexus：`home` / `games` / `game` / `browse` / `mod` / `collection` / `media` / `news` / `forums` / `support` / `account`）
2. 合并 `global` + 页型词条成一张 Map，正则组单列
3. `TreeWalker` 遍历文本节点，归一化空白后查表；精确命中优先，其次正则；命中即写回，保留原有前后空白
4. `MutationObserver` + 80ms 防抖接管动态渲染的节点；写入用 `State.writing` 标记，且译文本身不会再命中字典，因此扫描天然幂等、不会被自身写入喂成死循环
5. UGC 防护走三层：站点级 `ignore` 选择器（`closest` 判定整棵子树跳过）、标签黑名单（`CODE/PRE/TEXTAREA…`）、`contenteditable` 判定
6. 属性翻译同样查表，只处理 `placeholder` / `aria-label` / `title`
7. **上下文规则（`site.scoped`）**：容器选择器之外还可以写 `include`（标题锚点）——同一层 `<details>` 承载多组枚举时（Thunderstore 的 `Sections` / `Categories`），只有容器内存在文本等于 `include` 的标题元素才启用该规则，见 `docs/adr/0003-context-anchored-enumeration.md`。同一串在不同 DOM 上下文里含义不同的，写在 `scoped: [{ pages, selector, dict, patterns }]` 里，引擎只在 `rule.selector` 命中的子树内查表（`closest` 判定，命中即停，结果不进全局缓存）。典型例子：Nexus 浏览页的分类名 `Vehicles` 要翻，卡片里恰好叫 `Vehicles` 的 mod 标题不能翻；`28 Days` 作为时间范围选项要翻，作为 UGC 文本不能翻。出了上下文一个字节都不动，`pages` 限定页型避免溢出（如 mod 详情页的 `<h1>` 标题）。需要「固定前缀 + 用户输入值」同节点的场景（如已选筛选 chip 的 `Title: <用户输入>`）用 `rawPatterns`：按文本节点**原始值**匹配（不归一化空白），替换走函数形式，值里的 `$1` / `$&` / 反引号与多空格都逐字节保留

因为匹配靠**文本**而不是 CSS 类名，两站前端用 React + 哈希类名（`css-1x2y3z`）改版时不会一改就崩。

## 开发

```bash
npm install
npm run build      # src/ → dist/mods-zh.user.js
npm test           # 262 项：8 术语表 + 24 最小 DOM + 95 jsdom + 30 mod.io + 10 固定枚举 + 8 多游戏 + 40 默认分区 + 8 默认排序 + 15 手选偏好 + 24 广告净化/检测兼容
npm run coverage   # 对照 docs/evidence/ 快照算词条覆盖率（静态匹配，不验证 selector/ignore/DOM）
npm run verify     # 以上全套
```

版本号唯一来源是 `package.json`，脚本头 `@version` 与运行时 `VERSION` 都由 `build.mjs` 注入，不会漂。

### 加一条词条

1. 在目标页面按 F12，控制台粘 `tools/collect-ui-text.js` 的内容并回车，导出该页所有可见 UI 短文本
2. 把新文本按页型加进 `src/locals/<站点>.js` 对应分组，`"English": "中文"`
3. `npm run build && npm test`，再跑 `npm run coverage` 看缺口
4. 同一站点跨页型出现同键，会自动校验「译法必须一致」—— 测试会拦下冲突
5. 新页型若与已有页型共用同一套组件（如作者列表页与社区列表页的筛选器），在站点对象里声明 `alias: { 新页型: 已有页型 }` 复用整组词条，不要复制一遍
6. 同一段 DOM 在不同页型分属 UGC 与固定 UI 时（如 Thunderstore 面包屑末段：作者/包/社区页是名称，社区总览/上传/工具页是固定 UI），用 `ignorePages: { 页型: 选择器 }` 只在对应页型追加忽略规则，不要写进全局 `ignore`
7. 快照默认按「全部分组并集」口径体检（找缺口）；要证明某页型下真的翻得出来，用 `node tools/coverage.mjs <站点> <快照> --page <页型>`，只装配该页型运行期实际加载的 global + alias + 本页型分组
8. 与 mod 标题/作者/描述**可能同形**的固定 UI（分类枚举、时间范围、页大小、筛选 chip 的日期值），不要写进 `dict` 或 `patterns`（那等于全局无界替换），写进 `scoped` 并声明 `pages` + 稳定的上下文 `selector`（如 `[data-e2eid="category-filter"]`、`[class~="group/select"]`）。`npm run coverage ... --page <页型>` 会把该页型的 `scoped` 规则算进可命中集合，所以这类词条不会在覆盖率里被误报成缺口。注意覆盖率是**静态口径**：它只证明"按该页型装配后能产出译文"，不验证 selector 是否真的命中、ignore 是否生效、真实 DOM/弹层是否出现；运行期是否真的翻出来由 `test/browser.test.mjs` 的真实 DOM 用例负责

### 本地手测

`docs/demo/index.html` 是复现页，`?site=thunderstore|nexus&page=community|mod` 指定站点与页型，直接双击打开即可看到真实浏览器里的替换结果；页面上的「动态插入」按钮用来验证 MutationObserver 是否接管后插入的节点。

## 已知限制

- **手选记忆的边界**：`src/community-prefs.js` 只记「社区主页 `/c/<社区>/` 上的真实筛选交互」，作者页与包详情页上的操作不记；存储是 `sessionStorage`（同一标签页内有效，关掉标签页即失效），上限 8 个社区 / 6 小时；命中恢复时是一次整页 `location.replace`（与默认 All 同一机制），会重载一次页面；「恢复」只覆盖 `section` 与两个分类参数，其它参数与 hash 保持。为恢复而注入的「已手选」抑制只对**社区主页**有效，离开主页（作者页/详情页）立即解除，不会把同社区作者页锁在默认 All 之外。「活动手选」按**具体页面**归属：站点的手选记忆按社区分键（主页与同社区作者页共用一条），脚本在 `pushState` / `replaceState` / `popstate` 同步时把上一页留下的那条收回，因此作者页（包括作者 A → 作者 B）各自独立回到默认 All，回到裸主页再按存储恢复主页手选；收回只看「是不是我们记下的那条值」，显式带 `section` 的链接与用户点击都不受影响。未在真实浏览器验证跨文档恢复的观感（本轮只有 jsdom 用例）。

- **Wiki 页面未验证**：`wiki.nexusmods.com` 于 2026-10-22 返回 HTTP 403，因此没有加入 Wiki 专属词条；`www.nexusmods.com/community` 与 `/support` 实测为 404，社区与支持页按 `forums` / `help` 一方子域路由处理
- **Thunderstore 旧站 / Legacy 页面未纳入**：现行 `thunderstore.io` 已覆盖全部主要路径
- 词条按取证到的原文**精确匹配**：站点改文案（哪怕加一个句号）就会漏翻，需要按上面的流程补词条 —— 这是文本驱动方案的代价，也是它抗改版的原因
- Nexus 基线快照抓取于 2026-10-20，扩展固定 UI 快照抓取于 2026-10-22；Nexus 快照覆盖 230/230、210/210、66/66 行（100%），Thunderstore 快照覆盖 203/203、100/100、37/37 行（100%），全社区枚举快照覆盖 427/427 行（100%）；其中作者列表页快照（37 行）按 `--page author` 页型门禁体检，枚举快照按 `--scoped` 分组口径分别体检，都不是合并词库口径
- 枚举快照是**静态**口径：只证明「按该容器装配后能产出译文」，不验证 `summary` 锚点一定命中；运行期由 `test/thunderstore-enums.test.mjs` 的真实 SSR 侧栏用例与实机复验负责

## 许可

GPL-3.0（见 `LICENSE`）。引擎架构参考了 [maboloshi/github-chinese](https://github.com/maboloshi/github-chinese) 的「页型 + 词条 + MutationObserver」思路，代码为独立实现。

## 反馈

脚本问题与词条补充：

- [青橘社区](https://qingju.me/)
- [GitHub Issues](https://github.com/hawchou1995/modsite-toolbox/issues)

请附页面 URL、截图和未翻译的原文，方便复现。
