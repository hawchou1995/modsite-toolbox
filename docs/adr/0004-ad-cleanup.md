# 0004 · 广告净化与检测兼容独立成模块，且必须可逆

## 状态

已采纳（v1.0.8）

## 背景

用户要求：关闭 Thunderstore 与 Nexus 的广告，关闭反拦截检测；同时修好「拦截广告后站点出现的
额外等待 / 入口禁用 / 速度降级」。约束是不能影响汉化、不能伪造 Premium、不能阻断登录与下载。

现有架构只有「汉化」一个开关：`State.enabled`（GM key `modsZh.enabled`），
`setEnabled(false)` 会还原全部译文。如果把广告/检测逻辑塞进同一个开关，用户关汉化就会顺带
打开广告或恢复检测，反之亦然。

## 决策

1. **三个开关互相独立、各自持久化**：
   `modsZh.enabled`（汉化）、`modsZh.cleanup`（广告净化）、`modsZh.detectCompat`（检测兼容）。
   任何一条路径都不得互相替代。
2. **新增 `src/cleanup.js`**，只依赖 DOM 与 GM_getValue/setValue，不引入框架；
   通过 `bootstrap.js` 的稳定菜单槽位（每项只注册一次）对外暴露，调试出口挂在 `__MODS_ZH__`。
3. **广告净化**只做两件事：注入自有 `<style id="mods-zh-cleanup">`、给命中的广告/促销节点打
   `data-modszh-cleanup` 标记。**不删除节点**（React 会重建），关闭时移除样式表并按记录还原属性。
   Nexus 侧覆盖广告槽位、`#nonPremiumBanner` / `#freeTrialBanner` / `#adBlockingBanner` 与新前端促销文本容器；
   落在站点 `hardUgc` 里的同款容器不隐藏。
4. **检测兼容沿真实 writer 处理，而不是只改全局变量**。旧文件页的检测函数每次加载随机命名，
   因此按**源码形态**识别（`window.blockingAds` 赋值 + `Cookies.get('ab')` + `Cookies.set('ab')` 三条同时命中），
   再用可逆 wrapper 把检测参数固定为 `false` 后调用原函数：expiry、`NexusConsent` 门禁与写入分支都沿用原逻辑。
   只改 `window.blockingAds` 的 getter 无效——writer 的局部参数 `blocking`/`isBlocked` 仍是 true，会写 `ab=1`。
   由此写入的是 `ab=0|<exp>`；站点自己的 `areAdsBlocked()` 一并改为恒 false（可逆）。
5. **随机 probe 不动**：`/api/scripts/adsservice.js` 的 `window.<token> = true` 只证明脚本执行成功，
   不构成「判定为拦截」的证据。本模块**不设置、不删除、不改写**任何 token；
   `adShieldActive`（灰度总开关）与新前端 React context 的 `adsBlockedByUser` 同样不在改写范围。
6. **realm 与范围**：需要页面 window 时走 `unsafeWindow`（新增 `@grant unsafeWindow`），
   直连页面 window 要求 `document.defaultView === window`；只有已注册的站点才运行，未匹配站点直接报
   `unsupported` 且不写任何全局。
7. **可逆与失败**：关闭时还原 writer、`areAdsBlocked` 描述符，并按站点自己的 `Cookies` 接口把
   `ab` 写回开启前读到的值（只读这一个非凭据键，不解析 `document.cookie`）；
   已发出的请求与已渲染档位需要刷新，状态返回 `needsReload: true`。
   识别为有界时序（约 20 s 内轮询 + DOMContentLoaded/load 各一次），关闭即停；不用无限 Observer。
   `pagehide` 清理，`pageshow(persisted)` 按当前开关重建。

## 代价

- 多一个 `@grant unsafeWindow`：部分管理器会在首次安装时提示；不加则检测兼容恒为 `unsupported`。
- 检测兼容依赖站点保持 `Cookies.get('ab')` / `Cookies.set('ab')` 的源码形态；站点改版后识别会落空并报
  `unsupported/pending`（不猜测、不强改）。
- 广告规则必须逐条有取证来源，新增站点需要先采集 DOM 再写规则；无来源的规则（如 `#adBanner`）
  一律不写。
- 检测兼容不覆盖新前端的 React context `adsBlockedByUser`，也不承诺下载速度恢复：
  只有一组 200 对照（`reduced` → `standard`），后续对照被 403，真实大流量速度未验证；
  `download-url` 两种状态都是站点占位符，有效 CDN 下载来自既有第三方扩展。

## v1.0.9 增补：guarded 规则

v1.0.8 的规则都是「一个选择器 = 一条 CSS」。Nexus 新前端的会员促销外壳不满足这个形态：
外壳本身（`div.bg-premium-weak`）是会员专用底色，但只用类名或文案判定都不够——
账号菜单、普通按钮、站内链接哪怕同底色也不能隐藏。因此规则表新增 `guarded`：

- `guarded: [{ selector, require(el), why }]`：`selector` 只负责定位候选外壳，
  `require(el)` 逐条判定（本模块只用**结构 + 官方落点**，不用宽泛文案）；
  判定不通过的节点**一个字节都不动**（不打标记、不隐藏）。
- CSS 侧只多一条 `[data-modszh-cleanup="ad"]{…}`：只有判定通过并打过标记的节点才会命中，
  所以 CSS 里不会出现「只按 `bg-premium-weak` 隐藏」这种规则（测试会拦）。
- 判定失败、`require` 抛错、落在 `hardUgc` 里：一律不隐藏。

v1.0.9 新增的两条已取证规则：

| 站点 | 规则 | 证据 |
| --- | --- | --- |
| Nexus | guarded `div.bg-premium-weak` + 内含 `a.nxm-button[href]` 指向 Nexus 官方会员/注册路径（`premium` / `register` / `upgrade` / `checkout` / `subscription` / `plans`） | 真实浏览页的祖先链（`a.nxm-button… → … → div.relative.flex.justify-between.gap-3.bg-premium-weak.px-3.py-2.5`）；见 `docs/evidence/ads-and-detect-2026-11-18.md` 与 v1.0.9 验证记录 |
| Thunderstore | `.community-promo` | 站点自己的 `CommunityPromo` chunk + `/c/valheim/?section=all` 的 SSR 渲染（站点推广条，`rel="… sponsored"`、`AD` 标签）；见 `docs/evidence/thunderstore-section-2026-12-07.md` |

运维口径不变：新规则必须先有真实 DOM 证据；无来源的容器（如旧的 `#adBanner`）不写。

## v1.0.18 增补：反拦截弹窗走「原生关闭」，CSS 隐藏只作兜底

决策 3 写的「只做两件事：注入样式 + 打标记」在反拦截弹窗上不够用：
把 `#adBlockingBanner` / `[data-e2eid="adblocking-banner"]` 压成 `display:none` 之后，
站点同时挂上的遮罩与 `body` 滚动锁还留在页面上，用户滚不动页面——看起来「广告没了」，
实际交互坏了一半。新版前端那条 🔒

> Disable your Adblocker and double your download speed

也属于同一类：它有自己的关闭控件。

因此补一条**范围明确、宁可不动**的第三种动作（审查 F3 之后收紧过一次）：

- 触发条件：Nexus 站点、净化开关开启、页面里存在**一个**标题全文等于上述整句的
  站方 modal 外壳。作者描述/正文里出现同一句话**不算**（正文子串一律不认）。
- 外壳判定：`role="dialog"` / `<dialog>` / `aria-modal="true"` / 类名含 `modal|dialog|popup` /
  站方 `data-e2eid` 或 `id` 带 `adblock`；再要求外壳内所有 `h1-h6`、`[role="heading"]`
  的文本按 DOM 顺序拼接、归一化后与整句**逐字相等**（标题被拆成多行/多个节点也成立）。
  嵌套命中的只留最外层；落在站点 `hardUgc`（描述正文）里的候选直接排除。
- 歧义即退出：同标题外壳不止一个、或外壳内合格关闭控件不是**恰好一个**，一律不点、不改页面。
- 动作：只点该外壳内部那个唯一的、**可见且可用**的原生关闭控件，点一次。候选先按三路认
  （结构类名 / `data-e2eid` / 英文 `aria-label`；关闭整词中英双态；图标字形 `close`），再按可用性过滤：
  元素必须是 `<button>` 或 `role="button"`；`<a>` 只允许**没有 href 属性**或**明确的 `#`**
  （`href=""` 会重载页面，同样排除），位于真实跳转锚点内的控件也排除；表单关联按钮按 DOM 的
  `ctl.form` 判定（覆盖 `<button form="id">`），**只允许 `type="button"`**——`ctl.type` 已把缺省与
  无效 type 归一成 `submit`；无表单关联时只排显式 `type="submit"`；`:disabled`（含 `<fieldset disabled>`
  继承）与 `aria-disabled="true"` 排除。
- 禁止动作：可见文案 / `aria-label` / `title` 命中 `allow`、`ad(s)`、`advert`、`buy`、
  `purchase`、`premium`、`trial`、`upgrade`、`subscribe`、`donate` 的控件**一律跳过**；
  落点指向官方会员页的链接同样跳过。本模块不代点「Allow ads」，也不购买。
- 收尾：**不改** `html/body` 的 `overflow` / `position`。遮罩与滚动锁必须由站方自己的关闭流程
  解除——本模块没有「这层锁属于这个弹窗」的证据就不动它（旧版无条件清锁会改掉同页其它模态的
  滚动状态，已移除）。焦点只在「关闭前焦点在弹窗之外、且节点仍挂在文档上」时还原，
  永不把焦点送回弹窗内部。
- 找不到唯一关闭控件（0 个或 >1 个候选）时**什么都不做、也不记账**：不打标记、不隐藏、不解锁。
  记账只在「真的点到了」之后发生——站点常先渲染标题、后插关闭按钮，一旦提前记账，同一个
  shell 之后长出按钮也永远不会被复查（协调者复核 F5）。留给下一批 DOM 变化复核。
- 关闭控件的判定走三路：结构（类名 / `data-e2eid` / 英文 `aria-label`）、可见文案或 `aria-label`
  / `title` 的**关闭整词**（中英双态，覆盖引擎把 `Close` 翻成「关闭」之后的状态）、图标字形
  `close`。可见性用 computed style + 祖先隐藏 + `disabled`；零尺寸判空只在文档确实有布局时启用，
  jsdom 这类无布局环境退回样式判定（测试能力不丢）。
- 触发时机：净化应用时一次、站方后续挂载时由净化观察器补一次；按**节点**记录（`WeakSet`），
  因此同一条弹窗重新挂出的新节点会再关一次。

已知边界：站方只在它自己判定「检测到拦截」时才渲染这条弹窗，取证机器上没有拦截器，
因此**没有**在真实触发场景取到该弹窗的 DOM。判定口令是站方原文、外壳与关闭控件按结构查找；
`test/cleanup.test.mjs` 的夹具只证明**判定与点击逻辑**（原生关闭解遮罩、普通 modal 并存、
作者正文含标题、标题不完整、找不到关闭控件、歧义、拆行标题、重复挂出），
**不**当作现场验证的替代。
