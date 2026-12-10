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
