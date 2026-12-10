# Nexus Mods 页头/页脚/徽章提示漏译取证（2026-12，v1.0.14）

取证环境（如实区分）：
- Nexus 主站（`www.nexusmods.com`）用**已有用户会话的自有 Agent Window** 取实页 DOM；干净匿名 Chromium 访问主站返回 403。
- 英文原文取自页面英文数据字段 / React `props.children`，不采用通用翻译扩展的输出（本机装有此类扩展，结果不作依据）。
- v1.0.14 的行为复验在独立 Chromium 里回放下面这些真实 DOM 片段完成；**不声称候选版本已在主站实装**。
- 仓库内不记录本机路径、账号或原始浏览器数据。

## 1. 无障碍跳转链接（页头）

```html
<header …>
  <a href="#mainContent" class="… focus:opacity-100 …">Skip to content</a>
```

- 观察：`https://www.nexusmods.com/games/skyrimspecialedition/mods`（Skyrim SE 浏览页）上该链接仍是英文；
  它平时 `opacity-0`，用 `bsk` 真实 `focus` 后才可见，属无障碍跳转入口。
- 处理：`pages:'all'` + `selector:'header a[href="#mainContent"]'`，词库
  `Skip to content` / `Skip to main content` → 跳到主要内容。锚点用 `href`（稳定）而非文案，
  且只在 `header` 内，正文里恰好写同句的锚点与文本不受影响。

## 2. 页脚社交图标（title 属性）

```html
<footer …>
  <a title="Follow us on Instagram" href="https://www.instagram.com/nexusmodsofficial">…</a>
  <a title="Follow us on X" href="https://x.com/…">…</a>
</footer>
```

- 观察：X / Discord / Twitch / YouTube 同族标题早已翻译，**Instagram 漏翻**；新旧两套页面（
  `/games/<game>/mods` 与旧 `/ <game>/mods/<id>`）的落点都是 `nexusmodsofficial`。
- 处理：`selector:'footer a[href="https://www.instagram.com/nexusmodsofficial"]'` +
  词库 `Follow us on Instagram → 关注 Instagram`。
  **不用 `a[title="Follow us on Instagram"]`**：文案被翻成中文后选择器会失配，且该写法能命中
  页面其它位置的同句 UGC 链接标题。

## 3. 旧版文件页导航图标（原生 title）

```html
<a class="headlogo" title="Nexus Mods home">…</a>
<a class="nav-interact rj-notifications" title="You have unread notifications">…</a>
<a class="nav-interact rj-messages" title="View forum messages">…</a>
<img src="/assets/images/icons/notifications/preferences-cog.svg"
     alt="Notification preferences" title="Notification preferences">
```

- 观察：旧页 `/<game>/mods/<id>` 页头的这四个原生 `title` 仍是英文（新前端是另一套结构，已由全局词库覆盖）。
- 处理：一条 `selector:'a.headlogo, .nav-interact.rj-notifications, .nav-interact.rj-messages'` 的
  scoped 规则（`Nexus Mods home → Nexus Mods 首页`、`You have unread notifications → 你有未读通知`、
  `View forum messages → 查看论坛消息`），另一条 `selector:'img[src*="preferences-cog.svg"]'`
  只翻 `Notification preferences → 通知偏好设置`。
- **已知边界**：`alt` 不在引擎属性白名单（`placeholder` / `aria-label` / `title`）内，因此齿轮图标与
  mod.io 登录头像的 `alt` 仍是原文（只影响读屏）。本轮不扩引擎的 `alt` 通道：全局放开 `alt`
  会把 UGC 图片的替代文本一起卷进来，风险大于收益。

## 4. 合集卡片徽章（穿越合集链接 ignore）

```html
<a class="relative block" href="https://www.nexusmods.com/games/skyrimspecialedition/collections/<slug>">
  <p class="… bg-info-weak … text-info-50 … rounded-b-xs"><span class="px-0.5 leading-5">Easy install</span></p>
  <h2 data-e2eid="mod-tile-title">…</h2>
  <p data-e2eid="mod-tile-summary">…</p>
</a>
```

- 观察：v1.0.13 的规则只有 `p[class*="bg-info-weak"]`、**没有 `allow`**，而徽章所在的合集卡片锚点是
  `[href*="/collections/"]`，命中全局 ignore 整族保护，因此 `Easy install` / `Top pick` 一直没翻到。
  用 bsk 选择器 `p.bg-info-weak` 与 `a:has(p.bg-info-weak)` 双重确认徽章根节点是 `<p>`（不是 div）。
- 处理：`pages:['collection']` + `selector:'p.bg-info-weak.text-info-50'` + 同串 `allow`
  （只让徽章 `<p>` 内部穿过合集链接的 ignore），词库 `Easy install → 一键安装`、
  `Top pick / Top Pick → 精选`。同卡片标题/摘要（硬 UGC + `data-e2eid`）一个字节都不动，
  `test/browser.test.mjs` 有正负例。

## 5. 徽章悬停提示（`.z-tooltip`）

```html
<div id="_r_<随机>_">
  <div class="z-tooltip" role="tooltip"><span>…完整的官方说明句…</span></div>
</div>
```

- 原文取自运行中的只读 React `props.children`（不是从译文反推）：
  - Easy install → `Highly reliable setup and install.`
  - Top pick → `Handpicked by Nexus Mods for quality and reliability.`
- 处理：`selector:'div.z-tooltip[role="tooltip"]'` 内**按完整整句**登记（`安装与配置高度可靠。` /
  `由 Nexus Mods 精心挑选，品质可靠。`）。外层 wrapper 的 id 是随机串，不能当锚点；
  正文里恰好出现同一句的节点不翻（用例里有反例）。

## 6. 页脚「支持 NEXUS MODS」会员试用块（广告净化）

```html
<div class="… col-span-2 mt-4 mb-10 w-full space-y-4 sm:mt-0 sm:ml-auto sm:max-w-xs">
  <div class="text-left">
    <h3 class="text-title-sm text-neutral-strong mb-1">支持 NEXUS MODS</h3>
    <a class="nxm-button nxm-button-premium w-full"
       href="https://users.nexusmods.com/account/billing/premium"><svg …></svg><span>免费试用高级版</span></a>
  </div>
  …站点数据 / 服务器信息…
</div>
```

- 观察：浏览页顶部的 `div.bg-premium-weak` 促销外壳在 v1.0.13 已带 `data-modszh-cleanup="ad"`（规则保留），
  但**页脚这块**仍显示「支持 NEXUS MODS / 免费试用高级版」。
- 处理：新增第二条 guarded 规则（`selector:'footer div.text-left'`，`require: nxFooterPremiumBlock`）：
  ① 在 `<footer>` 内且节点是 `div.text-left`；② 直接子 `h3.text-title-sm` 且文案是支撑栏标题（中英双态）；
  ③ 直接子 `a.nxm-button.nxm-button-premium`，落点 `https → users.nexusmods.com → /account/billing/premium`
  （精确 pathname，query 不参与）；④ CTA 可见文案是实测试用标签（中英双态）；⑤ 直接子只有这两个元素、
  去掉标题与 CTA 后不剩任何文字。
- **不隐藏祖父节点**：同一祖父里还有站点数据与服务器信息。账单管理控件、只有图标的同形按钮、
  其它 `nexusmods.com` 子域拼出的同名路径、标题不是支撑栏标题的块全部不标记（`test/cleanup.test.mjs` 负例）。
- 可逆：关闭广告净化只移除标记属性与样式表，节点与真实 `href` 不动。


---

# v1.0.15 增量（2026-12）：内容偏好 / 游戏页区块 / 列表控件 / 旧详情页 / 营销卡

标注口径：**[实 DOM]** = 由协调者在真实页面上取回的节点与文案；**[人工构造]** = 依据站点文案与
已知类名在 jsdom 里搭的等价夹具，只用于锁行为，不声称在实页逐字节对齐。
本轮不记录账号、Cookie、本机路径或任何凭据。

## 7. 内容偏好面板（Adult content / AI usage）

**[实 DOM] 触发与容器**

```html
<button id="headlessui-popover-button-<随机>" class="nxm-button nxm-button-secondary">…</button>
<div id="headlessui-popover-panel-<随机>" class="z-dropdown scrollbar overflow-y-auto">
  <h2>Content preferences</h2>
  <a href="/settings/content-blocking">…</a>            ← 面板内唯一官方落点
  <p class="text-body-md text-neutral-moderate">Adult content</p>
  <p class="text-body-sm text-neutral-subdued">…说明…</p>
</div>
```

- 定域：`div[id^="headlessui-popover-panel"].z-dropdown:has(a[href*="/settings/content-blocking"])`。
  同时要求「headlessui popover 面板 + z-dropdown」与「面板内存在官方内容屏蔽落点」，站内其它
  popover（时间范围、排序）不带该落点，因此不会拿到这批词条。
- 选项标题固定在 `p.text-body-md.text-neutral-moderate`，说明固定在
  `p.text-body-sm.text-neutral-subdued`；选项名与说明是**两段独立文本节点**。
- 面板外的同形句子（正文、模组描述）不在面板里，保持原文（`test/browser.test.mjs` 有反例）。

**[实 DOM] 成人内容词条**：Adult content / Hide adult content / Show adult content /
Show adult content with blur / Blurred content can be revealed on click /
Specify what type(s) of adult content you’d like to see / Extreme violence / Sexualised /
Swearing/Profanity / Pornographic / Suicide / Self-harm / Depression / Body stigma /
Eating disorder / Harmful substances。

**[实 DOM] AI 段完整词条**（长说明句超过全局正则长度门槛，只能走上下文词库精确命中）：

| 原文 | 译法 |
|---|---|
| AI usage | AI 使用 |
| Specify what type(s) of AI-related content you’d like to see | 指定你想看到的 AI 相关内容类型 |
| AI-Generated Content | AI 生成内容 |
| AI produced the majority of the code, or the UI, or the voices, the dialogue, the translations, music or other assets. | AI 生成了大部分代码、界面、语音、对话、翻译、音乐或其他资产。 |
| AI Assisted | AI 辅助 |
| Developer-led code, content, or mod assets, with limited AI involvement, AI texture upscaling, AI audio upscaling/cleaning, AI concept art not in final mod content. | 由开发者主导的代码、内容或模组资产，AI 参与有限：AI 贴图放大、AI 音频放大 / 清理、未进入最终模组内容的 AI 概念图。 |
| AI Media | AI 媒体 |
| AI promotional art, thumbnails, videos, mod page descriptions or media outside of the mod content in-game. | 模组内容之外的 AI 宣传图、缩略图、视频、模组页描述或媒体。 |

- 触发按钮文案 `Content preferences` 另有一条只钉实测 class 的规则
  （`button[id^="headlessui-popover-button"].nxm-button.nxm-button-secondary`），弹层关闭时也能翻。
- 直引号/弯引号两种写法（`Don't`/`Don’t`、`you'd`/`you’d`）都登记，避免站点混用导致漏译。

## 8. 游戏页 `/games/<slug>` 区块行、时间范围与作者行

**[实 DOM] 区块行**

```html
<section …>
  <div class="flex items-center justify-between">
    <h2 …>Mods<span …>18,392</span></h2>
    <a class="nxm-link nxm-link-variant-secondary" href="/games/<slug>/mods">View all</a>
  </div>
</section>
```

- 标题与计数是两个文本节点，计数一位不动；`View all` 的 href 属于 `/games/` 族、命中全局
  ignore 整族保护，因此该规则带 `allow: section .flex.items-center.justify-between a.nxm-link`
  **只**放行这一行里的 nxm-link。区块行外的同形链接（没有 allow）仍保持原文。
- Collections / Media 两行结构相同（href 分别是 `/collections`、`/media`）。

**[实 DOM] 页头三标签（与上面的区块行是两个结构，互不覆盖）**

```html
<section aria-labelledby="game-header">
  <div class="flex gap-x-4">
    <div class="flex items-baseline gap-x-1">
      <a class="nxm-link nxm-link-variant-secondary nxm-link-strong text-body-md"
         href="/games/<slug>/mods">Mods</a>
      <p class="…">18,392</p>
    </div>
    … collections / media 同形（href 后缀分别是 /collections、/media）…
  </div>
</section>
```

- 实测口径：容器 `section[aria-labelledby="game-header"]`、标签链接的 href 后缀与相邻计数节点由
  协调者在**真实游戏页**上确认；上面这段 HTML 是按取回的节点层级与类名重建的等价片段，不是逐字节
  的页面源码。三标签的 href 同样落在 `/games/` 族、命中全局 ignore 整族保护，因此另起一条 scoped
  规则（`selector` 钉住 `div.flex.gap-x-4 > div.flex.items-baseline.gap-x-1`，`allow` 只放行该层
  `a.nxm-link.nxm-link-variant-secondary.nxm-link-strong.text-body-md` 自身）。计数 `<p>` 是独立文本
  节点、数字一位不动；卡片标题/摘要（hardUgc）不受影响。
- 上图区块行（`View all`）与这三标签**互不覆盖**：v1.0.15 早期只写了区块行那条规则，页头三标签
  从未被覆盖到，本轮单独补一条，`test/browser.test.mjs` 里两条规则各有正负例。

**[实 DOM] 时间范围枚举**：24 Hours / 7 Days / 14 Days / 28 Days / 1 Year（与浏览页同一批固定枚举），
只翻单位、数字原样；容器锚点取 `[role="group"|"radiogroup"]`、`[class~="group/select"]`、
headlessui listbox/popover 面板。

**[待实页锚点] 作者行**（`Showing max 1 new mod per author.` / `Show all` / `+3 mods from this author`）：
文案已实测，但容器稳定类名未取到，暂按 `[role="status"], [class*="author"], [class*="notice"]`
定域。这些形状（`N comments` / `N kudos` / `+N mods from this author`）**不再进全页 patterns**，
避免作者在正文里写出同形句子被误翻。

## 9. 列表显示 / 排序控件与偏好链接

**[实 DOM]**

```html
<button id="headlessui-listbox-button-<随机>" aria-label="显示">…</button>
<div role="listbox" class="z-dropdown">
  <span class="line-clamp-2 grow">Standard</span>
  <span class="line-clamp-2 grow">Compact</span>
  <span class="line-clamp-2 grow">List</span>
  …排序值（Date Published / Last Updated / …）…
  <span>Customise your </span><a class="nxm-link nxm-link-variant-secondary nxm-link-info"
      href="/settings/preferences">preference</a>
</div>
```

- 显示密度与排序值同在一个 `div[role="listbox"].z-dropdown`：Standard / Compact / List 与
  `NX_SORT_VOCAB`（Last Updated 等）合并成一条上下文词表，排序**选项与当前值**都能翻。
- 底部偏好链接是拆节点：`Customise your` + `preference`，用 `rawPatterns` 逐段命中，
  `<a>` 元素与 `/settings/preferences` href 一位不动（用例断言 tagName 仍是 A）。
- 触发按钮的 `aria-label` 由既有词库翻成「显示」，因此选择器**不**依赖 aria-label。

**[实 DOM] 下载数徽章提示**：`div.z-tooltip[role="tooltip"]` 内整句
`Total number of downloads, updates every 15 minutes.` → 下载总次数，每 15 分钟更新一次。

## 10. 旧详情页 `/<game>/mods/<id>`（含评论区与编辑器）

**[实 DOM] 动作控件与标签页**

```html
<div id="action-media"><div class="drop-down"><button class="btn"><span class="flex-label">Add media</span></button></div></div>
<ul class="modactions"><li><a class="toggle-track-mod"><span class="flex-label">Track</span></a></li></ul>
<div class="sideitems side-tags"><div class="sideitem"><a class="popup-btn-ajax">Tag this mod</a></div></div>
<ul class="modtabs">
  <li class="mod-page-tab-files"><a href="?tab=files"><span class="tab-label">Files</span></a><span>128</span></li>
  …
</ul>
```

- `span.tab-label` 实际是 Title Case：Description / Files / Images / Videos / Posts / Bugs / Logs / Stats
  （页面 CSS 才转大写），计数在相邻节点、一位不动。Manual / Add images / Link a new video 同属这一组
  动作控件，一并按 `#action-media, ul.modactions, ul.modtabs, .sideitems.side-tags` 定域。
- 面包屑末段是分类名（实测 `User Interface`），分类词表只在分类容器里生效，详情页面包屑另补词条。
- 旧页 `button.rj-vortex-button`（CSS 视觉大写）文案 `Learn more` → 了解更多。

**[实 DOM] 评论区固定 UI**

```html
<div id="comment-container-wrapper">
  <div class="comment-search"><input id="comment_search" class="form-field" placeholder="Search comments..."></div>
</div>
<div id="comment-container">
  <h2 id="comment-count">13 comments</h2>
  <div class="comment-nav"><div class="pagination"><span class="navlabel">Pages</span>…</div></div>
  <a id="add-comment"><span class="flex-label">Add comment</span></a>
  <div class="comment-head"><div class="comment-details"><ul class="clearfix">
    <li><span class="status-supporter">supporter</span></li>
    <li><span class="status-user">member</span></li>
    <li>12 kudos</li></ul></div>
    <ul class="actions"><li><a class="popup-btn-ajax"><span class="flex-label">Report</span></a></li>
      <li><a id="button-reply-to-…"><span class="flex-label">Reply</span></a></li></ul></div>
  …
</div>
```

- `#comment_search` 在 `#comment-container-wrapper` 下、与 `#comment-container` **同级**，
  因此 allow 按 wrapper 定域；计数标题只放行 `h2#comment-count`，不放行整棵 h2。
- 截图主标题是 `13 comments`（旧注释里的 `Posts: N comment(s)` 也登记），两种形态都在评论区词表里。

**[实 DOM] 编辑器是 WysiBB（不是 SCEditor）**

```html
<div id="add-comment-form-0" class="comment-reply"><div>
  <h3>Add a new comment</h3>
  <div class="wysibb-toolbar">
    <div class="wysibb-toolbar-btn wbb-select wbb-fontsize"><span class="val">12</span></div>
    <div class="wysibb-toolbar-btn wbb-select wbb-fontfamily"><span class="val">Verdana</span></div>
  </div>
  <div class="choice-list"><label><span class="check-label">Use emoticons</span></label></div>
  <div class="wysibb-text-editor" contenteditable="true">…用户正文…</div>
  <ul class="actions"><li><a class="submit-comment">Submit</a></li><li><a class="btn">Cancel</a></li></ul>
</div></div>
```

- `.comment-reply` 落在 `.comment` 软 ignore 树里，所以编辑器规则按**同一批站方控件**写 allow
  （h3 / `.wysibb-toolbar-btn.wbb-select` / `.choice-list label span.check-label` /
  `ul.actions a.submit-comment` / `ul.actions a.btn`），不把整棵 `.comment-reply` 开放给通用词库。
- 编辑器正文 `contenteditable` 由 exclude 挡住；`span.val` 的当前字号/字体原样保留。
- 悬浮提示（真实 hover 取回）：临时 `SPAN.btn-tooltip` 文本 `Insert image [ctrl+shift+1]`，
  子节点 `INS`（装饰）与 `SPAN.tthotkey`（`[ctrl+shift+1]`），**没有 title 属性**。
  只翻动作名，快捷键节点逐字节保留；提示按节点自身 allow 放行并 guard 正文。

**[实 DOM] 举报弹窗**

- `Report a mod` 及其六个选项、`Next` 是整句固定文案，容器按 `[role="dialog"], [class*="modal"]` 定域。
- `Read our <a>Reporting Guidelines</a> to learn more about our rules.` 是**已知拆节点**（截图直出）：
  三个片段分别精确命中（`Read our ` → 阅读我们的、`Reporting Guidelines` → 举报准则、
  ` to learn more about our rules.` → ，了解更多规则。），`<a>` 元素与 href 不动。

## 11. Steam 联盟卡与 Premium 大图（汉化 + 净化）

**[实 DOM] Steam 联盟卡**

```html
<section class="flex flex-col flex-wrap justify-between …">
  <div class="flex flex-col gap-2 rounded-sm bg-surface-translucent-low backdrop-blur-xs">
    <div class="flex items-center gap-2">
      <a class="nxm-button nxm-button-secondary-filled-strong"
         href="https://www.instant-gaming.com/en/9575-buy-helldivers-2-pc-game-steam-europe-and-us-and-canada/">
        <span>Buy now</span></a>
    </div>
    <p>Affiliate link</p>
  </div>
</section>
```

- 汉化：`Buy now` → 立即购买、`Affiliate link` → 联盟链接（联盟标识双语），href 不动。
- 净化（guarded，只标记这张卡的 DIV，不删节点）：① DIV 同时带
  `bg-surface-translucent-low` + `rounded-sm` + `backdrop-blur-xs`，祖先 `section` 带
  `flex-wrap` + `justify-between`；② 卡内 `a.nxm-button[href]` 是 `https` +
  主机确为 `www.instant-gaming.com` + `/<语言>/<商品号>-buy-…` 商品页；③ 卡内有**独立 `<p>`**
  整段文本恰为 `Affiliate link` / `联盟链接`。
- 同段的 Vortex 卡没有商品落点，既不隐藏也不受影响；近似域名/html/泛句子/少类名的候选都不标记。

**[实 DOM] Premium 大图**

```html
<section class="flex items-center justify-center">
  <div class="w-full space-y-8 rounded-lg border border-premium-moderate bg-center p-6">
    <div class="flex flex-col items-start gap-6">
      <div class="flex flex-col gap-y-3">
        <div class="flex flex-col gap-y-2">
          <p class="text-body-xl text-translucent-moderate">Try Premium free to
            <strong>auto-install collections</strong>, get uncapped download speeds and browse ad-free.</p>
```

- 视觉标题 `Get fast downloads with` + `premium` 拆两节点；正文里的强调节点至少拆出
  `auto-install collections`、`uncapped download speeds`、`browse ad-free`。
  整句走词库，拆句走 rawPatterns（最长片段优先，再兜单段与连接词），任意拆法都读得通。
- 净化：① DIV 带 `border-premium-moderate`，祖先 `section` 同时带 `items-center` + `justify-center`；
  ② 卡内 CTA 指向官方账单会员页（`https` + `users.nexusmods.com` + 精确 `/account/billing/premium`），
  可见文案是 `Start free trial` / `开始免费试用` / `免费试用`（本站词库译法，汉化开启后判定仍成立）；
  ③ 卡内含实测营销句（中英双态）。
- 汉化：卡内 CTA 与旧窄条 `div.bg-premium-weak` 里的官方试用入口**统一译作「免费试用」**
  （词条 `Start free trial → 免费试用`，与浏览页同译）。定域按两处外壳分别写：卡内取
  `div[class~="border-premium-moderate"] a.nxm-button[href]`，窄条取
  `div[class~="bg-premium-weak"] a.nxm-button` + 落点前缀（官方账单会员页
  `https://users.nexusmods.com/account/billing/premium`，或 `…/register?premium=…`）。
  `href` 一律不动；**功能性账单入口**（外壳内但落点是 `/account/billing/history` 一类、以及外壳外的
  账号入口）保持原文，`test/browser.test.mjs` 有正负例与关闭开关后的逐字还原断言。此前该 CTA 只在
  browse 页词库里，游戏页两处外壳的 `Start free trial` 一直是英文。
  取证口径：外壳结构、CTA 落点与可见文案由协调者在真实页面上确认；夹具是按取回结构重建的等价片段。
- 旧窄条 `div.bg-premium-weak`（`Try Premium free - unlock faster downloads & 1-click installs`）与
  页脚「支持 NEXUS MODS」试用块沿用既有规则，互不替代；关闭净化时两类营销文案都照常汉化。
- 购买/账单/试用取消到期/功能性下载控件、与用户同名的内容、模组标题与图片一律原样。

## 12. 已知边界与本轮调整

- **评论 ignore 收窄**：v1.0.15 之前 `[class*="comment"]` / `[class*="Comment"]` 整族忽略，会把站方控件
  （`.comment-search` 祖先、`.comment-nav`、`.comment-reply` 编辑器）一起锁死；而**属性通道
  （placeholder）没有 allow 通道**，所以改为按正文语义类逐个忽略
  （`.comment-content`、`.comment-body`、`[class*="commentText"]`、`[class*="comment-text"]`、
  `[class*="commentBody"]`、`[class*="comment-body"]`）。边界：若站点把正文放进其它类名，
  该正文只在恰好等于某条固定词条时才可能被翻（引擎未改，本轮不扩共享引擎）。
- 作者行 `+N mods from this author` 的容器尚未取到稳定锚点，用 `author / notice / status` 语义容器兜住。
- 旧页 `alt`（如通知齿轮）仍不在属性白名单，行为与 v1.0.14 一致。
- 验证：`node test/browser.test.mjs` / `node test/cleanup.test.mjs`（jsdom，读 `dist/mods-zh.user.js`，
  需先本地 `node build.mjs`）。本轮新增用例见两个测试文件末尾的 v1.0.15 段落。

## 12. v1.0.16 登录态复验：分类树 / 排序当前值 / Premium 卡 / 卡片菜单

来源：登录态 Chrome（BSK browser）`https://www.nexusmods.com/games/escapefromduckov/mods`，
原始 HTML `$PI_SCRATCH_DIR/nx-browse.html` / `nx-perpage.html` / `nx-perpage2.html`；
摘要见 `docs/evidence/nexus-v116-probe.md`。

### 12.1 分类过滤树：名称与计数是两个相邻 span

```html
<div class="group/checkbox flex gap-x-2 cursor-pointer …">
  <span role="checkbox" data-e2e="checkbox-filter-gameplay" …></span>
  <label><p class="text-body-md flex gap-x-1">
    <span class="truncate text-neutral-moderate …">Quality of life</span>
    <span class="text-neutral-subdued">(12)</span>
  </p></label>
</div>
```

- 实页 4 条：`玩法 (35)` / `杂项 (20)` / **`Quality of life (12)`** / `实用工具 (4)` ——
  只有 `Quality of life` 仍是英文，说明「逐名称查表」这条路是通的，缺的是词条。
- v1.0.15 的 `^(.+) \(([\d,]+)\)$` 计数正则只对「名称+计数同一文本节点」的旧形态有效，
  对真实 DOM（已拆分）不生效，保留作兼容，不承担分类树的主要职责。
- 本轮把 `NX_CATEGORY_VOCAB` 一次补全到 100+ 条：用户截图的 15 项（`Quality of life` /
  `Quality of Life` / `Character Preset` / `Utilities for Players` / `Visual Effects/Particles` /
  `Lighting` / `AI Assisted` / `AI Media` / `AI-Generated Content` / `Pornographic` / `Sexualised` /
  `Cheating` / `Gameplay` / `Performance Optimization` / `Translation` / `User Interface` /
  `Utilities`）+ Nexus 官方分类枚举（Skyrim / FO4 / HD2 / Stardew 等共用的那批）。
- 同一批词表还服务卡片分类元数据（`data-e2e="mod-tile-category"`，实页已显示 `生活质量`）。

### 12.2 排序按钮的**当前值**

```html
<button aria-label="排序依据" data-e2e="select-sort-by" id="headlessui-listbox-button-_r_c2_"
        type="button" aria-haspopup="listbox" aria-expanded="false">
  <span class="text-body-lg sm:text-body-md grow truncate text-left">Last Updated</span><svg …></svg>
</button>
```

- 根因：`Last Updated` 在**触发按钮**上，而按钮不在 `[id^="headlessui-listbox-options"]` 面板里
  （面板只在展开时挂出），v1.0.15 的两条 listbox 规则都盖不到它。
- 规则：`pages: 'all'` + `[data-e2e="select-sort-by"], [data-e2e="select-sort-direction"],
  [data-e2e="select-display"]`，词表 = 排序枚举（`NX_SORT_VOCAB`）+ 显示密度枚举（Standard / Compact / List）。
- 锚点是站方固定控件标识（不是文案），汉化不改写属性值，重扫不失配。

### 12.3 每页项数面板里的 Premium 推广卡（`md:block` 分支）

```html
<div class="mt-1.5 hidden border-t border-stroke-weak px-3 pt-3.5 pb-1.5 md:block">
  <div class="flex items-center justify-between gap-x-4">
    <p class="text-heading-xs text-neutral-strong">
      <span>Get more</span><span class="block text-premium-strong">with Premium</span></p>
    <img class="shrink-0 size-12" src="…/premium.svg"></div>
  <p class="text-body-sm text-translucent-moderate mt-2.5 mb-4">
    View more results for mods,<br> collections and media everywhere.</p>
  <a class="nxm-button nxm-button-sm nxm-button-secondary-filled-strong justify-self-start"
     href="https://www.nexusmods.com/premium"><span>Go Premium</span><svg …></svg></a>
</div>
```

- 三处漏译：① `Get more` 与 `with Premium` 是**两个 span**（旧词表只有 `Learn more` / `with premium`
  小写 p，对不上）；② 说明句被 `<br>` 拆成两个文本节点，整句 dict 命中不了；③ `Go Premium` 是链接内 span。
- 处理：词典按**节点粒度**登记（`Get more` / `with Premium` / `View more results for mods,` /
  `collections and media everywhere.` / `Go Premium`），引擎按归一化文本查表、前后空白原样补回；
  `<a>` 元素与 `/premium` 落点一位不动（用例断言 href 不变）。

### 12.4 每页项数（复核，未新增）

实页 `每页 20 项` / `每页 40 项` / `每页 60 项` / `每页 80 项` 已全部生效（锁定项走同一条
`^([\d,]+)\s+items?$`），本轮**不加**新规则。

### 12.5 卡片右上角菜单按钮的读屏标签

```html
<button aria-label="Mod options" id="headlessui-menu-button-_r_cq_" aria-haspopup="menu"
        aria-expanded="false" class="… absolute top-1.5 right-1.5 z-10 … md:opacity-0">
```

- 该按钮与卡片锚点（`a[href*="/mods/<id>"]`）是**兄弟**、不在链接内，因此不受卡片 ignore 影响；
  browse 页型词库没有 `Mod options`（mod 页词库有，页型不同不装载）→ 一直是英文。
- 规则：`pages: ['browse','game','collection','media']` + `button[id^="headlessui-menu-button"]`，
  词表只有这一条属性文案。

### 12.6 枚举下拉（无稳定锚点，按语义容器定域）

用户截图的 Include 下拉里 15 项全是英文（登录态）。登录态取页时该下拉处于收起状态、面板 id 随机，
本轮**没有**取到稳定面板元素，因此：

- 词表 `NX_TAG_VOCAB` = 那 15 条策展标签的完整名称；
- 定域 `selector: '[role="listbox"], [id^="headlessui-combobox-options"]'`（HeadlessUI 下拉/组合框的
  通用语义），`pages: 'all'`；
- 已选标签 chip（`data-e2e^="remove-filter-"`）的 chip 文本同样并进 `NX_TAG_VOCAB`，
  用户输入仍由既有 `rawPatterns` 逐字节保留；
- 卡片标题（硬 UGC）恰好叫 `Cheating`、正文里写 `Quality of life` 都不翻（`test/browser.test.mjs` 有用例）。

### 12.7 回归（`test/browser.test.mjs`）

「Nexus v1.0.16」用例覆盖：分类树 9 个名称（含大小写两态）与计数不变、排序当前值与显示密度、
Premium 卡五段文案与 href、枚举下拉、卡片菜单 aria-label、卡片标题/正文反例、开关往返。
