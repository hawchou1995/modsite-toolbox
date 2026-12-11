// ==UserScript==
// @name         模组站工具箱
// @name:en      Mod Site Toolbox
// @namespace    https://github.com/hawchou1995/mods-zh
// @version      1.0.18
// @description  中文化 Thunderstore、Nexus Mods 与 mod.io 的界面元素：导航、按钮、筛选器、分类、语言、排序、下载区、面包屑、相对时间与日期。含可独立开关的广告净化与广告拦截检测兼容（不伪造 Premium、不改下载地址）。不翻译模组名称、作者、描述与评论。问题反馈：https://qingju.me/
// @description:en  Localize Thunderstore, Nexus Mods and mod.io UI into Simplified Chinese. Includes separately switchable ad cleanup and adblock-detection compatibility (no fake Premium, no download URL changes, no speed promise). Mod names, authors and descriptions stay untranslated. Feedback: https://qingju.me/
// @author       hawchou1995
// @license      GPL-3.0
// @icon         https://www.google.com/s2/favicons?sz=64&domain=thunderstore.io
// @match        https://thunderstore.io/*
// @match        https://www.nexusmods.com/*
// @match        https://nexusmods.com/*
// @match        https://users.nexusmods.com/*
// @match        https://forums.nexusmods.com/*
// @match        https://help.nexusmods.com/*
// @match        https://wiki.nexusmods.com/*
// @match        https://api-docs.nexusmods.com/*
// @match        https://next.nexusmods.com/*
// @match        https://mod.io/*
// @match        https://docs.mod.io/*
// @run-at       document-start
// @grant        GM_registerMenuCommand
// @grant        GM_unregisterMenuCommand
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_openInTab
// @grant        unsafeWindow
// @homepageURL  https://github.com/hawchou1995/modsite-toolbox
// @supportURL   https://github.com/hawchou1995/modsite-toolbox/issues
// @downloadURL  https://raw.githubusercontent.com/hawchou1995/modsite-toolbox/main/dist/mods-zh.user.js
// @updateURL    https://raw.githubusercontent.com/hawchou1995/modsite-toolbox/main/dist/mods-zh.user.js
// ==/UserScript==

(function () {
    'use strict';

    const VERSION = "1.0.18";

/* =============================================================================
 * _registry.js —— 站点注册表
 *
 * 每个站点模块把自身对象 push 进 SITES，engine.js 启动时按 hostname 匹配。
 * 站点对象约定：
 *   {
 *     id:     唯一标识
 *     name:   人类可读名称（菜单里显示）
 *     match:  hostname 正则
 *     ignore: 忽略选择器字符串（UGC / 代码 / 用户输入区域），全站生效
 *     ignorePages: 可选 { 页型: 选择器 }，只在对应页型追加的忽略选择器
 *             （同一 DOM 结构在不同页型分属 UGC 与固定 UI 时用，如 Thunderstore 面包屑末段）
 *     detect(pathname, search): 返回页型字符串
 *     namePrefixes: 可选 [ { selector, re, from, to } ]，页头「固定前缀 + 动态名称」规则：
 *             只替换前缀片段，其余文本节点整节点保护（作者名不会被当界面词条翻译）
 *     alias:  可选 { 页型: 共享页型 }，该页型先并入共享页型的词条，再叠加自身词条
 *             （例：Thunderstore 作者列表页 author 复用社区列表页 community）
 *     dict:   { 页型: { 英文: 中文 } }，键 'global' 表示全站生效
 *     patterns: [[RegExp, string | Function], ...] 全站生效的正则组
 *   }
 *
 * 词条约定：
 *   - 只收 UI 元素与站点枚举标签（分类、语言、排序、按钮、表单、状态）
 *   - 不收 mod 名称、作者名、描述正文、评论、文件名
 *   - 键必须按站点 DOM 里真实出现的完整文本抄录（出处见 docs/evidence/）
 * ========================================================================== */

const SITES = [];

/* =============================================================================
 * thunderstore.js —— thunderstore.io 词条
 *
 * 取证来源（2026-10-20 抓取，文本见 docs/evidence/thunderstore-*.txt）：
 *   首页           https://thunderstore.io/
 *   社区包列表     https://thunderstore.io/c/lethal-company/
 *   社区总览       https://thunderstore.io/communities/
 *   包详情页       https://thunderstore.io/c/lethal-company/p/BepInEx/BepInExPack/
 * ========================================================================== */

/* ---------------- 固定枚举英中对照表（唯一来源） ----------------
 * 分区（55 条）+ 分类（370 条）+ 分组标题（3 条）：Thunderstore 服务端把分区与分类放在同一张枚举表里，
 * 同一名字在不同社区可能当分区、也可能当分类，译文必须一致。
 * 下方三条 scoped 规则通过 include 锚点分组，引用**同一个** Object.freeze 对象（不复制、注册后不可改写）；
 * 改一条译文只改这里一处；test/thunderstore-enums.test.mjs 断言三条规则引用同一张表。
 * 设计见 docs/adr/0003-context-anchored-enumeration.md。 */
const TS_ENUM_ZH = Object.freeze({
    '(Deprecated category) Audio': '（已弃用的分类）音频',
    '(Deprecated category) Misc': '（已弃用的分类）杂项',
    '(Deprecated category) Tools': '（已弃用的分类）工具',
    '0.62 Branch': '0.62 分支',
    '0.62 Branch Modpacks': '0.62 分支整合包',
    '0.66 Branch': '0.66 分支',
    '0.66 Branch Modpacks': '0.66 分支整合包',
    '0.70 Branch': '0.70 分支',
    '0.70 Branch Modpacks': '0.70 分支整合包',
    '1.0 Classic Branch': '1.0 经典分支',
    '1.0 Classic Branch Modpacks': '1.0 经典分支整合包',
    '1.0 Update': '1.0 更新',
    'Abilities': '能力',
    'Acceleracers': '加速车手',
    'Accessibility': '无障碍',
    'Accolades': '荣誉',
    'Act I': '第一章',
    'Act II': '第二章',
    'Act III': '第三章',
    'Addons': '附加组件',
    'Afflictions': '苦难',
    'AI': 'AI',
    'AI & NPCs': 'AI 与 NPC',
    'AI Generated': 'AI 生成',
    'AI Generated Content': 'AI 生成内容',
    'All': '全部',
    'All Clients': '所有客户端',
    'All Clients Required': '所有客户端必装',
    'All Mods': '全部模组',
    'All Required': '全部必需',
    'All Versions': '所有版本',
    'Alloyed Collective': 'Alloyed Collective',
    'Ammo': '弹药',
    'Animation': '动画',
    'Animation Packs': '动画包',
    'APIs': 'API',
    'APIs & Libraries': 'API 与库',
    'Apps': '应用',
    'Arenas': '竞技场',
    'Artifacts': '神器',
    'Ashlands Update': '灰烬之地更新',
    'Asphalt': '柏油',
    'Assembling Machines': '组装机',
    'Asset Importing': '资源导入',
    'Asset Packs': '资源包',
    'Asset Replacement': '资源替换',
    'Asset Replacements': '资源替换',
    'Assets': '资源',
    'Assets & Cosmetics': '资源与外观',
    'Audio': '音频',
    'Balance': '平衡',
    'Balancing': '平衡调整',
    'Battle Force 5': '战斗力量 5',
    'Battles': '对战',
    'Belts and Sorters': '传送带与分拣器',
    'BepInEx': 'BepInEx',
    'Biomes': '生物群系',
    'Blaster Master': '爆破大师',
    'Blueprints': '蓝图',
    'Bog Witch Update': '沼泽女巫更新',
    'Boombox Music': '音箱音乐',
    'Boss': '首领',
    'Bosses': 'Boss',
    'Bros': '兄弟',
    'Buffs': '增益',
    'Bug Fixes': '缺陷修复',
    'Bug Workaround': '缺陷规避',
    'Build Models': '建造模型',
    'Building': '建造',
    'Bundles': '捆绑包',
    'Burnout': '狂飙',
    'Camera Mods': '镜头模组',
    'Campaigns': '战役',
    'Car': '汽车',
    'Cards': '卡牌',
    'Carryables': '可搬运物',
    'Cars': '车辆',
    'Cars (film)': '汽车（电影）',
    'Cases': '箱体',
    'Categories': '分类',
    'Characters': '角色',
    'Charms': '护符',
    'Cheats': '作弊',
    'Christmas': '圣诞节',
    'City Generation': '城市生成',
    'Clans': '氏族',
    'Classes': '职业',
    'Client': '客户端',
    'Client Mods': '客户端模组',
    'Client Side': '客户端',
    'Client-Only': '仅客户端',
    'Client-side': '客户端',
    'Client-Side': '客户端',
    'Clientside Mods': '客户端模组',
    'Code Mods': '代码模组',
    'Combos': '组合',
    'Commands': '命令',
    'Companions': '同伴',
    'Components': '组件',
    'Console': '控制台',
    'Content': '内容',
    'Content Mods': '内容模组',
    'Context Menu': '右键菜单',
    'Contracts': '契约',
    'Controls': '操作',
    'Cosmetic': '外观',
    'Cosmetics': '外观',
    'Costs': '消耗',
    'Costumes': '服装',
    'Courses': '赛道',
    'Crafting': '制作',
    'Crafts': '制作',
    'Custom Audio': '自定义音频',
    'Custom Cards': '自定义卡牌',
    'Custom Crests': '自定义纹章',
    'Custom Items': '自定义物品',
    'Custom Maps': '自定义地图',
    'Custom Menus': '自定义菜单',
    'Custom NPCs': '自定义 NPC',
    'Custom Player Models': '自定义玩家模型',
    'Custom Skins': '自定义皮肤',
    'Custom Tools': '自定义工具',
    'Custom Weapons': '自定义武器',
    'Customisation': '自定义',
    'Dashboard': '仪表盘',
    'DataBlocks (MTFO)': '数据块（MTFO）',
    'DDS': 'DDS',
    'Decor': '装饰',
    'Decoration': '装饰',
    'Decorations': '装饰',
    'Dedicated Server': '专用服务器',
    'Deep North Update': '极北之地更新',
    'Dev Tools and Libraries': '开发工具与库',
    'Developer Tools': '开发者工具',
    'Difficulty': '难度',
    'Disables Progression': '禁用进度',
    'Display': '显示',
    'Drones': '无人机',
    'Dyson': '戴森',
    'Early Plugins': '早期插件',
    'Effects': '效果',
    'Elites': '精英',
    'Emotes': '表情动作',
    'Encounters': '遭遇',
    'Enemies': '敌人',
    'Environment': '环境',
    'Equipment': '装备',
    'Events': '活动',
    'Exhibits': '展品',
    'Expansion': '扩展',
    'Expansions': '扩展',
    'Experimental': '实验性',
    'F-Zero': 'F-Zero',
    'Faces': '面孔',
    'Factions': '阵营',
    'Farming': '农耕',
    'Fish': '鱼类',
    'Fixes': '修复',
    'Floors': '楼层',
    'Framework': '框架',
    'Frameworks': '框架',
    'Furniture': '家具',
    'Game Breaking': '破坏游戏性',
    'Game mechanics': '游戏机制',
    'Game Modes': '游戏模式',
    'Gamemode': '游戏模式',
    'Gamemodes': '游戏模式',
    'Gameplay': '玩法',
    'Gameplay mechanics': '玩法机制',
    'Gameplay Tweaks': '玩法调整',
    'Gear': '装备',
    'Gear and Armor': '装备与护甲',
    'Gloomrot Update': '幽暗腐化更新',
    'Graphics': '画面',
    'Grimora Mod': 'Grimora 模组',
    'Gungeoneers': '地牢枪手',
    'Guns': '枪械',
    'Halloween': '万圣节',
    'Halloween Modjam 2022': '2022 万圣节模组创作活动',
    'Halo': '光环',
    'Hand Cosmetics': '手部外观',
    'Hand Packs': '手部包',
    'Hardware Integration': '硬件集成',
    'Hats': '帽子',
    'Hazards': '危险',
    "Hildir's Request Update": '希尔德请求更新',
    'Host Only': '仅主机端',
    'Host Only Mods': '仅主机端模组',
    'Host-Only': '仅主机端',
    'Host-Side': '仅主机端',
    'Hot Wheels': '风火轮',
    'IL2CPP': 'IL2CPP',
    'Info': '信息',
    'Inspectors': '检查器',
    'Integration': '整合',
    'Interactables': '可交互物',
    'Interiors': '室内',
    'Inventory Modifications': '背包修改',
    'Items': '物品',
    "Kaycee's Mod": '凯西的模组',
    'Kerfur': 'Kerfur 机器人',
    'Language': '语言',
    'Language: EN': '语言：英文',
    'Languages': '语言',
    'Leaderboard Legal': '排行榜可用',
    'Legend': '传奇',
    'LEGO': '乐高',
    'Levels': '关卡',
    'Libraries': '库',
    'Localization': '本地化',
    'Locations': '地点',
    'Logic Mod': '逻辑模组',
    'Logic Nodes': '逻辑节点',
    'Logistics': '物流',
    'Magic': '魔法',
    'Magnificus Mod': 'Magnificus 模组',
    'Main Branch': '主分支',
    'Main Branch Modpacks': '主分支整合包',
    'Map': '地图',
    'Maps': '地图',
    'Mecha': '机甲',
    'Mechanics': '机制',
    'MelonLoader': 'MelonLoader',
    'Meme': '梗',
    'Memes': '梗',
    'Memory Packs': '记忆包',
    'Merchants': '商人',
    'Minis': '迷你模型',
    'Misc': '杂项',
    'Missions': '任务',
    'Missions & Campaigns': '任务与战役',
    'Mistlands Update': '迷雾之地更新',
    'Mixtapes': '混音磁带',
    'Mobs': '生物',
    'Mod Jam 1 - Void': '模组创作活动 1 - 虚空',
    'Mod_Session Required': '需要 Mod_Session',
    'Model': '模型',
    'Model Replacements': '模型替换',
    'Models': '模型',
    'Modifiers': '修正项',
    'Modpack': '整合包',
    'Modpacks': '整合包',
    'Modpacks & Soundpacks': '整合包与音效包',
    'Mods': '模组',
    'Mods (excluding AI)': '模组（不含 AI）',
    'Mods (including AI)': '模组（含 AI）',
    'Mono': 'Mono 运行时',
    'Mono Modpacks': 'Mono 整合包',
    'Mono Mods': 'Mono 模组',
    'Monster Truck': '怪物卡车',
    'Monsters': '怪物',
    'Moons': '星球',
    'Moves': '招式',
    'Music': '音乐',
    'Mutators': '变异器',
    'Nebula Compatible': '兼容 Nebula',
    'Networked': '联网',
    'New Mechanics': '新机制',
    'Nitronic Rush': '氮气狂飙',
    'NPC': 'NPC',
    'NPCs': 'NPC',
    'NSFW': '成人内容',
    'Oakveil Update': 'Oakveil 更新',
    'Objectives': '目标',
    'Optimization': '优化',
    'Original Car': '原版汽车',
    'Other': '其他',
    'Other filters': '其他筛选',
    'Overrides': '覆盖修改',
    "P03 In Kaycee's Mod": '凯西的模组中的 P03',
    'Patapon 1': '啪嗒砰 1',
    'Patapon 2': '啪嗒砰 2',
    'Patch': '补丁',
    'Patterns': '图案',
    'Pelts': '毛皮',
    'Performance': '性能',
    'Perks': '专长',
    'Phone Options': '手机选项',
    'Phone Related': '手机相关',
    'Placeables': '可放置物',
    'Player Characters': '玩家角色',
    'Plugins': '插件',
    'Police': '警车',
    'Posters': '海报',
    'Power': '能力',
    'Pre-Release': '预发布',
    'Props': '道具',
    'Protoflux': 'ProtoFlux',
    'PvP': 'PvP',
    'QoL': '体验优化',
    'QOL': '体验优化',
    'Quality of Life': '体验优化',
    'Quality Of Life': '体验优化',
    'Quests': '任务',
    'Real Car': '真实车辆',
    'Rebalance': '平衡性调整',
    'Regions': '地区',
    'Release': '正式版',
    'Requires Manual Dependencies': '需手动安装依赖',
    'Reskins': '重新贴图',
    'Resource Packs': '资源包',
    'Resources': '资源',
    'Robes': '法袍',
    'Rocket League': '火箭联盟',
    'Rooms': '房间',
    'Ruleset': '规则集',
    'Run Modifiers': '对局修正',
    'Rundown Tools': '远征序列工具',
    'Rundowns': '远征序列',
    'Runner': '跑酷',
    'Sandbox': '沙盒',
    'Saves': '存档',
    'Scene File': '场景文件',
    'Scrybes': '布道者',
    'Sections': '分区',
    'Seekers of the Storm Update': '风暴追寻者更新',
    'Sellables': '可售物品',
    'Server': '服务端',
    'Server Side': '服务端',
    'Server-side': '服务端',
    'Server-Side': '服务端',
    'Sets': '套装',
    'Shaders': '着色器',
    'Ships': '飞船',
    'Shop': '商店',
    'Sigils': '印记',
    'Signals': '信号',
    'Single Player': '单人游戏',
    'Skateboards': '滑板',
    'Skills': '技能',
    'Skins': '皮肤',
    'Sonic': '索尼克',
    'Sound': '音效',
    'Sound Packs': '音效包',
    'Soundpack': '音效包',
    'Space Ship': '太空飞船',
    'Special Abilities': '特殊能力',
    'Species': '物种',
    'Speed Racer': '极速赛车手',
    'Speedrunning': '速通',
    'Stages': '关卡',
    'Storage': '存储',
    'Suits': '服装',
    'Survivors': '幸存者',
    'Survivors of the Void': '虚空幸存者',
    'Symbols': '符号',
    'Tapes': '磁带',
    'Technical Tweaks': '技术调整',
    'Technology': '科技',
    'Text Changes': '文本改动',
    'Texture Replacements': '贴图替换',
    'Textures': '贴图',
    'Themes': '主题',
    'Tiles': '地块',
    'Tools': '工具',
    'Trackmania': '赛道狂飙',
    'Traits': '特质',
    'Translation': '翻译',
    'Translations': '翻译',
    'Transportation': '交通工具',
    'Tribes': '部族',
    'TV Videos': '电视视频',
    'Tweaks': '调整',
    'Tweaks & Quality Of Life': '调整与体验优化',
    'UE4SS Mod': 'UE4SS 模组',
    'UI': '界面',
    'UI & HUD': '界面与 HUD',
    'Units': '单位',
    'Universes': '宇宙',
    'Upgrades': '升级',
    'Utilities': '实用工具',
    'Utility': '实用工具',
    'Utils': '实用工具',
    'Valuables': '贵重物品',
    'Vanilla compatible': '原版兼容',
    'Vanilla Compatible': '原版兼容',
    'Vanilla Compatible Mods': '原版兼容模组',
    'Vault File': '避难所文件',
    'Vehicle Parts': '车辆部件',
    'Vehicles': '载具',
    'Visual Effects': '视觉效果',
    'Visual Tweaks': '视觉调整',
    'Voicepacks': '语音包',
    'Wacky Races': '疯狂赛车',
    'Wands': '法杖',
    'Weapon': '武器',
    'Weapons': '武器',
    'Weapons & Equipment': '武器与装备',
    'Wearables': '可穿戴物',
    'Weather': '天气',
    'Wizards': '法师',
    'World': '世界',
    'World Generation': '世界生成',
    'World Race': '世界竞速',
    'Worldgen': '世界生成',
    'Worlds': '世界',
    'Filters': '筛选器',
    'Language: CN': '语言：中文',
});

/* ---------------- 上传页表单区六条静态说明（/package/create/） ----------------
 * 生产 DOM（2026-12 抓取，见 docs/evidence/thunderstore-detail-2026-12.md）：
 *   <section class="form-section"><header class="form-section__header">
 *     <div class="form-section__header-texts">
 *       <h3 class="heading heading--variant--primary heading--size--3">Upload file</h3>
 *       <div class="form-section__description">Upload your package as a ZIP file.</div>
 *     </div></header>…
 * 六条说明全在 .form-section__description 里，而站点全局 ignore 带 [class*="description"]，
 * 默认整棵子树跳过（含 README/描述这类真 UGC）。真正放行的是下面 scoped 里那条
 * 「只在 .form-section__header-texts 内 + 显式 allow」的规则，范围就是这六个静态说明容器。
 * 译文唯一来源在这里；upload 分组的词条从本表展开，避免两处维护。 */
const TS_UPLOAD_HELP_ZH = Object.freeze({
    'Upload your package as a ZIP file.': '请将软件包以 ZIP 文件格式上传。',
    'Select the team you want your package to be associated with.': '选择要与此软件包关联的团队。',
    'Select communities you want your package to be listed under.': '选择要列出此软件包的社区。',
    'Select descriptive categories to help people discover your package.': '选择描述性分类，方便其他人发现你的软件包。',
    'Select if your package contains NSFW material. An "NSFW" -tag will be applied to your package.': '请选择软件包是否包含 NSFW 内容；选中后将为软件包添加“NSFW”标签。',
    'Double-check your selections and hit "Submit" when you\'re ready!': '请仔细核对所选内容，确认无误后点击“提交”！',
});

/* ---------------- 排序下拉选项（v1.0.17） ----------------
 * 实页取证 2026-12-10（headless Chrome，https://thunderstore.io/c/gtfo/ 与 /c/gtfo/p/BepInEx/，
 * 原始输出见 docs/evidence/thunderstore-sort-v117.md）：
 *   触发器 <button id="packageOrder" aria-haspopup="menu" data-state="closed"
 *            class="button … select__trigger select__trigger--variant--default …">
 *            <svg data-icon="arrow-trend-up" …></svg>Trending<svg data-icon="caret-down" …></svg></button>
 *           当前值是**裸文本节点**（夹在两个 svg 之间），没有包裹元素；
 *   菜单点开才挂到 body（Radix portal）：
 *     <div role="menu" class="dropdown dropdown--variant--primary select" data-radix-menu-content>
 *       <div role="group" class="dropdown__radio-group">
 *         <button role="menuitemradio" aria-checked="true" data-state="checked"
 *                 class="dropdown__item dropdown__item--variant--primary select__option">Trending</button>
 *         … New & Trending / Last updated / Newest / Most downloaded / Top rated
 * 站点 bundle（/assets/PackageSearch-*.js）里的选项表与默认值：
 *   $e = [Updated「Last updated」, Created「Newest」, Downloaded「Most downloaded」, Rated「Top rated」]
 *   rs = [Trending「Trending」, NewAndTrending「New & Trending」, ...$e]   ← VITE_ENABLE_TRENDING_SORT=true 时启用
 *   function V(){ return Z() ? "trending" : "last-updated" }              ← 站点默认排序就是 Trending
 * 触发器与选项共用同一张表：站点选中哪一项，触发器文本就是哪一项的 label。
 * 词条只在这两条受限规则里生效（#packageOrder 与菜单项），不进页面级字典——
 * Trending / Newest 这类词在模组标题、作者名、描述里都可能出现。 */
const TS_SORT_ZH = Object.freeze({
    'Trending': '热门趋势',
    'New & Trending': '最新与热门趋势',
    'Last updated': '最后更新',
    'Newest': '最新发布',
    'Most downloaded': '下载量最多',
    'Top rated': '评分最高',
});

/* 社区总览 /communities/ 的排序下拉（同一个 Select 组件，另一组选项）：
 *   <button aria-label="Sort communities by" class="… select__trigger …"><svg data-icon="fire"/>Popular</button>
 *   选项（role=menuitemradio）：Name / Latest / Popular，默认 Popular。
 * 触发器的 aria-label 本身也要翻，锚点必须写双态（code review N8 的同一课：
 * 属性先被改成中文后，单态英文锚点就再也命不中这颗按钮）。 */
const TS_COMMUNITIES_SORT_ZH = Object.freeze({
    'Sort communities by': '按社区排序',
    'Name': '名称',
    'Latest': '最新',
    'Popular': '热门',
});

SITES.push({
    id: 'thunderstore',
    name: 'Thunderstore',
    match: /(^|\.)thunderstore\.io$/,
    /* 元数据可达性：这些主机必须同时出现在 userscript 的 @match 里
     * （test/smoke.test.mjs 的「元数据 reachability」用例双向核对，少一条就失败）。 */
    hosts: ['thunderstore.io'],

    /* 忽略区域：mod 名称 / 作者名 / 描述正文 / 代码块 / 用户输入
     * Thunderstore 前端为 React，类名是编译哈希，因此按语义类名片段与标签名过滤，
     * 另外用 role/lang 兜底。命中即整棵子树跳过。 */
    ignore: [
        'pre', 'code', 'kbd', 'textarea', '[contenteditable="true"]',
        '[class*="markdown"]', '[class*="Markdown"]',
        /* 模组名/包名属 UGC：即使与界面词条同串（例如模组就叫 Libraries）也不翻 */
        '[class*="package-name"]', '[class*="PackageName"]', '[class*="card-package__title"]',
        '[class*="author"]', '[class*="Author"]',
        '[class*="description"]', '[class*="Description"]',
        '[class*="changelog"]', '[class*="Changelog"]',
        'script', 'style', 'noscript',
    ].join(','),

    /* 面包屑末段是非链接 <span class="breadcrumbs__segment">，同一个 class 有两种含义：
     *   作者页 → 作者名、包详情 → 包名、社区页 → 社区/游戏名：UGC，整棵跳过；
     *   社区总览 /communities/ → "Communities"、上传页 /package/create/ → "Upload"、
     *   工具页 /tools/markdown-preview|manifest-v1-validator/ → 同名固定 UI：必须翻译。
     * 因此只在名称型页型上加这条保护，不做全局 ignore（全局会让上面几页退回英文）。
     * 中间层级的固定项（Communities / 社区名）是 <a>，不在保护范围内。 */
    ignorePages: {
        author: 'span.breadcrumbs__segment',
        package: 'span.breadcrumbs__segment',
        community: 'span.breadcrumbs__segment',
    },

    /* 作者列表页 /c/<社区>/p/<作者>/ 的筛选器、展示控件、排序与卡片外壳
     * 与社区列表页是同一套组件（PackageSearch），词条直接复用 community 组。 */
    /* 页头“Mods uploaded by <作者名>”：React 注释拆成两个文本节点，
     * 作者名可能是 Misc / Tools / All 这类与界面词条同串的值（实测 /c/riskofrain2/p/Misc/），
     * 只翻前缀，名称节点整节点保护。单文本节点形态同样只替换前缀片段。 */
    namePrefixes: [
        { selector: '.page-header__heading', re: /^(?:Mods uploaded by|上传者)\s+(.+)$/, from: 'Mods uploaded by', to: '上传者' },
    ],

    alias: { author: 'community' },

    detect(path) {
        if (path === '/' || path === '') return 'home';
        if (path.indexOf('/communities') === 0) return 'communities';
        if (path.indexOf('/package/create') === 0) return 'upload';
        // 作者列表页：/c/<社区>/p/<作者>/（无包名段）。此前落到 global，
        // 导致筛选器与卡片徽标只剩 global 词条可用。
        if (/^\/c\/[^/]+\/p\/[^/]+\/?$/.test(path)) return 'author';
        // 包相关页：/c/<社区>/p/<作者>/<包名>[/required|/wiki|/changelog|/versions|/source|/dependants]
        if (/^\/c\/[^/]+\/p\/[^/]+\/[^/]+\//.test(path) ||
            /^\/c\/[^/]+\/p\/[^/]+\/[^/]+$/.test(path)) return 'package';
        // 社区页与其包列表
        if (/^\/c\/[^/]+\/(packages)?$/.test(path)) return 'community';
        return 'global';
    },

    dict: {
        /* ---------------- 全站：顶栏 / 页脚 / 通用按钮 ---------------- */
        global: {
            'Communities': '社区',
            'Upload package': '上传包',
            'Search Mods...': '搜索模组…',
            'Search mods': '搜索模组',
            'Search': '搜索',
            'Developers': '开发者',
            'Switch to legacy': '切换到旧版',
            'Get Manager': '获取管理器',
            'Upload': '上传',
            'Teams': '团队',
            'Log Out': '退出登录',
            'Last updated': '最后更新',
            'Mods': '模组',
            'Download': '下载',
            'Details': '详情',
            'Categories': '分类',
            'Wiki': 'Wiki',
            'Sign in': '登录',
            'Sign up': '注册',
            'Log in': '登录',
            'Logout': '退出登录',
            'Settings': '设置',
            'Loading...': '加载中…',
            'Something went wrong': '出错了',
            'Log In': '登录',
            'Home': '首页',
            'API Docs': 'API 文档',
            'API Documentation': 'API 文档',
            'Package Format Docs': '软件包格式文档',
            'Manifest Validator': '清单校验器',
            'Markdown Preview': 'Markdown 预览',
            'Contact Us': '联系我们',
            'Privacy Policy': '隐私政策',
            'News': '新闻',
            'GitHub': 'GitHub',
            'Close': '关闭',
            'Next': '下一页',
            'Pagination': '分页',
            'Last Updated': '最后更新',
            'Get Thunderstore Mod Manager App': '获取 Thunderstore Mod Manager 应用',
            'Header': '页眉',
            'Main': '主要内容',
            'Menu': '菜单',
            'Close menu': '关闭菜单',
            'Back to previous menu': '返回上级菜单',
            'Mobile main menu': '移动端主菜单',
            'Mobile developer menu': '移动端开发者菜单',
            'Developer links': '开发者链接',
            'Invite link to Thunderstores Discord server': '邀请加入 Thunderstore Discord 服务器',
            'Link to Thunderstores Github': 'Thunderstore GitHub 链接',
            'This page is open source, link to Thunderstore UIs Github page': '本页面为开源项目，查看 Thunderstore UI 的 GitHub 页面',
            'Toggle options': '切换选项',
            'open-source ❤': '开源 ❤',
            'Download Thunderstore Mod Manager for Windows to easily install, update, and manage your mods.':
                '下载 Windows 版 Thunderstore 模组管理器，轻松安装、更新和管理你的模组。',
            'Log In': '登录',
            'Home': '首页',
            'API Docs': 'API 文档',
            'API Documentation': 'API 文档',
            'Package Format Docs': '软件包格式文档',
            'Manifest Validator': '清单校验器',
            'Markdown Preview': 'Markdown 预览',
            'Contact Us': '联系我们',
            'Privacy Policy': '隐私政策',
            'News': '新闻',
            'GitHub': 'GitHub',
            'Get Thunderstore Mod Manager App': '获取 Thunderstore Mod Manager 应用',
            'Header': '页眉',
            'Main': '主要内容',
            'Menu': '菜单',
            'Close menu': '关闭菜单',
            'Back to previous menu': '返回上级菜单',
            'Mobile main menu': '移动端主菜单',
            'Mobile developer menu': '移动端开发者菜单',
            'Developer links': '开发者链接',
            'Invite link to Thunderstores Discord server': '邀请加入 Thunderstore Discord 服务器',
            'Link to Thunderstores Github': 'Thunderstore GitHub 链接',
            'This page is open source, link to Thunderstore UIs Github page': '本页面为开源项目，查看 Thunderstore UI 的 GitHub 页面',
            'Toggle options': '切换选项',
            'open-source ❤': '开源 ❤',
            'Download Thunderstore Mod Manager for Windows to easily install, update, and manage your mods.':
                '下载 Windows 版 Thunderstore 模组管理器，轻松安装、更新和管理你的模组。',
        },

        /* ---------------- 首页 ---------------- */
        home: {
            'The Mod Database': '模组数据库',
            'What are you playing today?': '今天玩点什么？',
            'Choose from over 110,000 mods across 300+ games': '300+ 款游戏、超过 110,000 个模组',
            'Top Communities': '热门社区',
            'New Communities': '新社区',
            'See all': '查看全部',
            'Managing Mods': '管理模组',
            'Just Got Better': '现在更省心了',
            'Download Thunderstore Mod Manager for Windows to easily install, update, and manage your mods.':
                '下载 Windows 版 Thunderstore 模组管理器，轻松安装、更新和管理你的模组。',
            'Get Manager': '获取管理器',
        },

        /* ---------------- 社区总览 /communities/ ---------------- */
        communities: {
            'Popular': '热门',
            'Communities': '社区',
        },

        /* ---------------- 社区包列表 /c/<社区>/ ---------------- */
        community: {
            'Sections': '分区',
            'All': '全部',
            'Asset Replacements': '资源替换',
            'APIs & Libraries': 'API 与库',
            'Modpacks': '整合包',
            'Other filters': '其他筛选',
            'Deprecated': '已弃用',
            'NSFW': '成人内容',
            'Filters': '筛选器',
            'Pinned': '置顶',
            'by': '作者',
            'Modding Wiki': '模组 Wiki',
            'Modding Discord': '模组 Discord',
            'Card layout': '卡片布局',
            'Content width': '内容宽度',
            /* 展示控件下拉菜单：thunderstore PackageSearch 常量
             * header 为 Cards / View，选项 label 为 Grid / List 与 Compact / Wide；
             * 菜单由 Radix portal 在点开时才挂到 body，靠 MutationObserver 接管。 */
            'Cards': '卡片',
            'Grid': '网格',
            'List': '列表',
            'View': '视图',
            'Compact': '紧凑',
            'Wide': '宽屏',
            /* 列表空态（PackageSearch bundle 字面 + 真实 SSR）：
             * <p class="package-count">No results</p>
             * <span class="empty-state__title">It's empty in here</span>
             * <span class="empty-state__message">Team <名称> hasn't uploaded any mods …</span>
             * 团队名走 patterns 的完整锚定规则，只换模板文字。 */
            'No results': '未找到结果',
            'No results found': '未找到结果',
            "It's empty in here": '空空如也',
            'Be the first to upload a mod!': '成为第一个上传模组的人！',
            'Make sure all keywords are spelled correctly or try different search parameters.':
                '请确认所有关键词拼写正确，或尝试不同的搜索条件。',
            'Clear all filters': '清除所有筛选',
            'Newest': '最新发布',
            'Most downloaded': '下载量最多',
            'Top rated': '评分最高',
            'Thunderstore development is made possible with ads. Please consider making an exception to your adblock.':
                'Thunderstore 依靠广告维持开发，请考虑对本站关闭广告拦截。',

            /* ---------------- v1.0.7：Thunderstore 全社区固定分区枚举 ---------------- */
            /* 取证（2026-11-16 一轮）：当次 371 个社区的 SSR 社区页 /c/<社区>/ 逐个抓取，
             * 渲染结构里 <details><summary>Sections</summary><div role="radiogroup"> 是固定分区，
             * <summary>Categories</summary><ol class="checkbox-list"> 是社区自定义分类。
             * 全社区去重：分区 55 条、分类 370 条（逐社区清单见
             * docs/evidence/thunderstore-communities-2026-11-16.md）。
             * 这批枚举统一放在文件末尾的 scoped 规则里（按 <summary> 标题锚定），不写进全局字典：
             * 55 条分区名里有 31 条同时是某个社区的分类名（§证据文档）；这些词也常被用作 mod 标题或作者名
             * （Libraries / Tools / Audio / Misc / Maps …，正是 v1.0.6 里 `[class*="author"]` 保护的那批），
             * 一条进全局字典就会把卡片标题、描述里的同串一起翻掉，所以全部走 scoped 表。 */
            /* GTFO 分类枚举（GTFO 社区页与截图核对） */
            'Client Mods': '客户端模组',
            'Dev Tools': '开发工具',
            'Rundown Mods': '远征序列模组',
            'Rundowns': '远征序列',

            /* 分类枚举（Lethal Company 社区全量 31 项，各社区分类集合不同但同名同义） */
            'AI Generated': 'AI 生成',
            'Audio': '音频',
            'BepInEx': 'BepInEx',
            'Boombox Music': '音箱音乐',
            'Bug Fixes': '缺陷修复',
            'Client-side': '客户端',
            'Cosmetics': '外观',
            'Emotes': '表情动作',
            'Equipment': '装备',
            'Furniture': '家具',
            'Hazards': '危险',
            'Interiors': '室内',
            'Items': '物品',
            'Libraries': '库',
            'MelonLoader': 'MelonLoader',
            'Misc': '杂项',
            'Monsters': '怪物',
            'Moons': '星球',
            'Performance': '性能',
            'Posters': '海报',
            'Server-side': '服务端',
            'Suits': '服装',
            'Tools': '工具',
            'Translations': '翻译',
            'Tweaks & Quality Of Life': '调整与体验优化',
            'Vehicles': '载具',
            'TV Videos': '电视视频',
            'Weather': '天气',
        },

        /* ---------------- 作者列表页 /c/<社区>/p/<作者>/ ---------------- */
        author: {
            /* 页头 React 注释把前缀和作者名拆成两个文本节点
             * （<h1>Mods uploaded by <!-- -->Kaldea</h1>），这里只翻前缀；
             * 单节点形式由 patterns 里的完整锚定规则处理，作者名都保持原文。 */
            'Mods uploaded by': '上传者',
        },

        /* ---------------- 包详情页 ---------------- */
        package: {
            'Install with App': '使用 App 安装',
            'Latest version': '最新版本',
            'Last Updated': '最后更新',
            'First Uploaded': '首次上传',
            'Downloads': '下载量',
            'Likes': '点赞',
            'Size': '大小',
            'Dependants': '被依赖',
            'Changelog': '更新日志',
            'Versions': '版本',
            'Analysis': '分析',
            'Required': '必需依赖',
            'Optional': '可选依赖',
            'Total downloads': '总下载量',
            'Report': '举报',
            'No dependencies': '没有依赖项',
            'This package does not require any other packages to work.': '此软件包无需依赖其他软件包即可运行。',
            'Dependencies': '依赖项',
        },

        /* ---------------- 上传页 /package/create/ ---------------- */
        upload: {
            /* 上传页表单区六条静态说明（生产 DOM 是 .form-section__header-texts 里的
             * .form-section__description）。站点全局 ignore 带 [class*="description"]，
             * 实际生效走下面 scoped 规则里的 allow；译文只维护 TS_UPLOAD_HELP_ZH 一处。 */
            ...TS_UPLOAD_HELP_ZH,
            'Upload': '上传',
            'Package name': '包名',
            'Community': '社区',
            'Submit': '提交',
            'Cancel': '取消',
            'Upload file': '上传文件',
            'Need help formatting your package? Check out the': '需要帮助格式化软件包？请查看',
            'Thunderstore wiki': 'Thunderstore Wiki',
            'Review your readme before upload using the': '上传前请先检查 README，并使用',
            'markdown preview tool': 'Markdown 预览工具',
            'Uploading a large file? Check your package manifest first with the': '上传大文件前，请先使用',
            'package manifest validator': '软件包清单校验器',
            'Choose or drag ZIP file here': '选择或将 ZIP 文件拖到此处',
            '10GB max': '最大 10 GB',
            'Team': '团队',
            'Select team': '选择团队',
            'Select communities': '选择社区',
            'Contains NSFW content': '包含 NSFW 内容',
            'No': '否',
            'Yes': '是',
            'No teams available?': '没有可用的团队？',
            'Create team': '创建团队',
            'Select a community to view available categories': '选择一个社区以查看可用分类',
            'Reset': '重置',
            'Select categories': '选择分类',
            'Drop ZIP file here': '将 ZIP 文件拖放到此处',
            'Please upload a ZIP archive (application/zip).': '请上传 ZIP 压缩包（application/zip）。',
            'Please choose a ZIP file before submitting.': '提交前请选择 ZIP 文件。',
            'Please fix the problems with your .zip file before submitting.': '请先修复 ZIP 文件中的问题，再提交。',
            'Please review the form errors above and submit again.': '请修正上方表单错误后重新提交。',
            "If you need to test your mod, you can import it locally through the 'Import local mod' option in your mod manager's settings.": '如果需要测试模组，可在模组管理器设置中选择“导入本地模组”。',
            'You have BepInEx.dll in your .zip file. BepInEx should probably be a dependency in your manifest.json file instead.': 'ZIP 压缩包中包含 BepInEx.dll。建议在 manifest.json 中将 BepInEx 声明为依赖项。',
            'You have Assembly-CSharp.dll in your .zip file. Your package may be removed if you do not have permission to distribute this file.': 'ZIP 压缩包中包含 Assembly-CSharp.dll。若无权分发该文件，你的软件包可能会被移除。',
            "If you're making a modpack, do not include the files for each mod in your .zip file. Instead, put the dependency string for each mod inside your manifest.json file.": '如果正在制作模组整合包，请勿将各模组文件打包进 ZIP；请在 manifest.json 中填写每个模组的依赖项字符串。',
            'The file names of manifest.json, icon.png, and README.md are case-sensitive.': 'manifest.json、icon.png 和 README.md 文件名区分大小写。',
            'Your manifest.json, icon.png, and README.md files must have the correct file extensions.': 'manifest.json、icon.png 和 README.md 文件必须使用正确的扩展名。',
            'Your manifest, icon, and README files should be at the root of the .zip file. You can prevent this by compressing the contents of a folder, rather than the folder itself.': 'manifest、icon 和 README 文件应位于 ZIP 压缩包根目录。压缩文件夹内的内容，而不是文件夹本身，即可避免此问题。',
            'Your manifest.json, icon.png, or README.md file is missing its file extension.': 'manifest.json、icon.png 或 README.md 文件缺少扩展名。',
            'Your package is missing a manifest.json file!': '软件包缺少 manifest.json 文件！',
            'Your package is missing an icon.png file!': '软件包缺少 icon.png 文件！',
            'Your package is missing a README.md file!': '软件包缺少 README.md 文件！',
            'Upload progress': '上传进度',
            'Uploading…': '正在上传…',
            'Submitting…': '正在提交…',
            'Processing…': '正在处理中…',
            'Retry Status Check': '重试状态检查',
            'Success!': '成功！',
            'The package is listed in': '软件包已发布到',
            'communities': '个社区',
            'community': '个社区',
            'View listing': '查看软件包页面',
            'Link': '链接',
            'Upload already running': '上传已在进行中。',
            'Executor not initialized, cannot pause upload': '上传任务尚未初始化，无法暂停。',
            'MultipartUpload.handle accessed before set': '上传句柄尚未设置便被访问。',
            'Uploads are not related to the same upload handle': '这些上传分片不属于同一上传任务。',
            'No uploads found': '未找到上传任务。',
            'Failed to initialize MD5 WorkerManager: Worker not supported': '当前浏览器不支持 MD5 WorkerManager，无法初始化。',
            'Failed to create MD5 worker': '无法创建 MD5 Worker。',
            'File selection changed during validation.': '验证过程中所选文件已更改。',
            'API host is not configured': '未配置 API 主机。',
            'Network error': '网络错误',
            'HTTP error': 'HTTP 错误',
            'Upload failed': '上传失败',
            'Upload failed before submission.': '提交前上传失败。',
            'Unknown error': '未知错误',
        },
    },


    /* ---------------- 页型上下文规则（v1.0.7） ----------------
     * 分区/分类都从下面的 TS_ENUM_ZH 取词，靠 include 锚点分组：
     *   include=Sections    → <details><summary>Sections</summary> 里的单选组（分区）
     *   include=Categories  → <details><summary>Categories</summary> 里的勾选组（分类）
     *   include=CardPackageTags → 卡片上的分类徽标（结构性锚点：容器内含 ?includedCategories= 链接）
     * 三条规则里只有一个字段不同（include），dict 都是同一个冻结对象。
     * 出了这三类容器一个字节都不动（mod 标题、作者名、描述、评论里同串保持原文）。 */
    scoped: [
        {
            pages: 'all',
            selector: '[class*="package-search__filters"] details',
            include: 'Sections',
            dict: TS_ENUM_ZH,
        },
        {
            pages: 'all',
            selector: '[class*="package-search__filters"] details',
            include: 'Categories',
            dict: TS_ENUM_ZH,
        },
        {
            /* 卡片徽标：限定在卡片内（.card-package）+ 标签容器，链接里带的是分类 UUID。 */
            pages: 'all',
            selector: '.card-package [class*="card-package__tags"]',
            include: 'CardPackageTags',
            dict: TS_ENUM_ZH,
        },
        {
            /* 移动端筛选抽屉：<div class="drawer__header-content"><h3>Filters</h3></div>。
             * 容器是 drawer，不在 .package-search__filters 里，所以单独一条规则，同样只指向 TS_ENUM_ZH。 */
            pages: 'all',
            selector: '[id="package-search-filters-drawer"] .drawer__header-content',
            include: 'Filters',
            dict: TS_ENUM_ZH,
        },
        /* ---------------- 上传页表单区六条静态说明（v1.0.11） ----------------
         * 生产 DOM 在 .form-section__header-texts 里，容器 .form-section__description 命中
         * 站点全局 ignore 的 [class*="description"]，默认整棵跳过。这里用 allow 只放行
         * 这六个说明容器（词表见 TS_UPLOAD_HELP_ZH），README / 描述 / 卡片摘要等 UGC 不放行。 */
        {
            pages: 'upload',
            selector: '.form-section__header-texts .form-section__description',
            allow: '.form-section__header-texts .form-section__description',
            dict: TS_UPLOAD_HELP_ZH,
        },
        /* ---------------- 详情页侧栏官方分类标签（v1.0.11） ----------------
         * <div class="package-categories-and-tags__body"><a class="tag …"
         *   href="/c/gtfo/?includedCategories=2988">AI Generated</a>…
         * 与卡片徽标是同一类结构锚点（链接里带 includedCategories=），复用同一张冻结枚举表。
         * README、卡片标题、作者名、任何链接文字里的同串都在容器外，一个字节都不动。 */
        {
            pages: 'all',
            selector: '.package-categories-and-tags__body',
            include: 'CardPackageTags',
            dict: TS_ENUM_ZH,
        },
        /* ---------------- 统计提示（Radix Tooltip portal，v1.0.11） ----------------
         * 卡片统计是 Radix Tooltip，悬浮/focus 才把内容挂到 body：
         *   <div class="tooltip" data-state="delayed-open">6,685 Downloads<svg class="__arrow">
         * 卡片模板 ${format(count)} Downloads / ${format(count)} Likes（千分位、恒复数），
         * 详情侧栏同一组件给的是全小写单复数 "6,685 downloads" / "0 likes"，
         * 社区卡片还有 "1,234 Packages"。规则只在这个 portal 容器里生效，数字（含逗号）原样保留。 */
        {
            pages: 'all',
            selector: '.tooltip',
            patterns: [
                [/^([\d.,]+)\s+downloads?$/i, '$1 次下载'],
                [/^([\d.,]+)\s+likes?$/i, '$1 个赞'],
                [/^([\d.,]+)\s+packages?$/i, '$1 个软件包'],
            ],
        },
        /* ---------------- 顶栏用户 / 团队菜单（点击才挂载，v1.0.11） ----------------
         * <a class="dropdown__item navigation-header__avatar">
         *   <span class="navigation-header__dropdown-name">HawChow</span>          ← 用户名，不动
         *   <span class="navigation-header__dropdown-profile">My profile</span>    ← 只翻这个
         * 团队二级菜单 <div class="navigation-header__teams-dropdown"> 里 "All Teams" 与团队名
         * 用的是同一个 class，团队项链接是 /c/<社区>/p/<团队>/，用 :not([href*="/p/"]) 排除，
         * 因此真的叫 All Teams 的团队不会被翻。移动端 popover 同理（nav.mobile-navigation__popover）。 */
        {
            pages: 'all',
            selector: '.navigation-header__dropdown-profile, .mobile-navigation__user-profile',
            dict: { 'My profile': '我的个人主页' },
        },
        {
            pages: 'all',
            selector: '.navigation-header__teams-dropdown a:not([href*="/p/"]), ' +
                '[class*="mobile-navigation__popover"] a:not([href*="/p/"])',
            dict: { 'All Teams': '所有团队' },
        },
        {
            pages: 'all',
            selector: '.navigation-header__teams-filter',
            dict: { 'Filter teams...': '筛选团队…', 'Filter teams': '筛选团队' },
        },
        {
            pages: 'all',
            selector: 'a[href="/djangoadmin/"]',
            dict: { 'Admin': '管理后台' },
        },
        /* ---------------- 页脚版权与开源行（v1.0.11） ----------------
         * <div class="footer-copyright__footnote">© <年份> <版权主体> and contributors.<!-- -->
         *   <span>This page is<!-- --> <a href="https://github.com/thunderstore-io/thunderstore-ui/"
         *     aria-label="This page is open source, link to Thunderstore UIs Github page"
         *     class="link footer-link footer-link--secondary">open-source ❤</a></span></div>
         * 年份与版权主体（Thunderstore / Overwolf Ltd …）是插值，原样保留；只修模板词与内联链接文字，
         * href / aria-label 宿主 / 图标节点都不动。规则只作用于这个 footnote 容器，
         * 不做全站通用英文碎片替换。 */
        {
            pages: 'all',
            selector: '.footer-copyright__footnote',
            /* aria-label 用的是 community/global 里已有的同键词条（同一个组件），这里不重复定义。 */
            dict: {
                'This page is': '本页',
                'open-source ❤': '开源 ❤',
            },
            patterns: [
                [/^© (\d{4}) (.+) and contributors\.$/, '© $1 $2 及贡献者。'],
            ],
        },
        /* ---------------- 相对时间里的无数字变体（v1.0.11） ----------------
         * 站点 bundle 的 humanize 表是 numeric:'auto' 语义：1 个单位的过去式输出
         * yesterday / last week / last month / last year，minute 与 hour 输出
         * "a minute ago" / "an hour ago"。这些词本身很普（用户名、团队名、标题都可能是），
         * 所以只认站点相对时间组件的结构锚点 <time datetime>，不做全局替换；
         * 带数字的 "3 days ago" 一类沿用下面的全局正则（原有行为不动）。 */
        {
            pages: 'all',
            selector: 'time[datetime]',
            patterns: [
                [/^yesterday$/i, '昨天'],
                [/^last week$/i, '上周'],
                [/^last month$/i, '上个月'],
                [/^last year$/i, '去年'],
                [/^an?\s+minute ago$/i, '1 分钟前'],
                [/^an?\s+hour ago$/i, '1 小时前'],
            ],
        },

        /* ---------------- 作者 Manage Package 弹窗（v1.0.12） ----------------
         * 生产 bundle /assets/packageListing-CPND-PWj.js（2026-12 抓取）：
         *   <button><svg/>Manage Package</button>                       ← 触发器（在 .package-listing__management 里）
         *   Radix Dialog → <div class="modal modal__content …" role="dialog">
         *     <h2 class="modal__title">Manage Package</h2>
         *     <div class="modal__body">
         *       <div class="alert alert--variant--info"><span class="alert__content">Changes might …</span></div>
         *       <section class="manage-package__block">
         *         <p class="manage-package__label">Package status</p><span class="tag …">Deprecated|Not deprecated</span>
         *       </section>
         *       <section class="manage-package__block">
         *         <p class="manage-package__label">Edit categories</p>
         *         <div … placeholder="Select categories|Loading categories…">
         *       </section>
         *       <section class="manage-package__block">
         *         <p class="manage-package__label">Listed</p>
         *         <p class="manage-package__description">Control if the package is listed …</p>
         *         <div class="alert … danger">When you unlist the package …</div>
         *         <button>Unlist|Confirm unlist|Unlisting…</button>
         *       </section>
         *     </div>
         *     <div class="modal__footer">
         *       <button class="manage-package__deprecate-button">Deprecate|Confirm deprecate|Deprecating…|Undeprecate|…</button>
         *       <button>Save changes|Saving…</button> 或 <button>Close</button>
         *     </div>
         *   </div>
         * 弹层由 Radix Portal 挂到 body，不在页面原位置，所以按 .modal__content / .modal-content
         * （v2 与 legacy 两种外壳）+ 标题锚点定位；同一套 modal 组件还承载审核/举报弹窗，
         * 标题锚点只让「Manage Package」这一个生效。
         * legacy 版（上游公共 TS UI builder/src/components/PackageManagement/Modal.tsx）
         * 结构是 .modal > .modal-dialog > .modal-content > .modal-header > .modal-title，
         * body 里是 <h6>Package Status</h6> / <h6>Edit categories</h6> / .alert 状态行，
         * footer 是 deprecate / undeprecate / unlist 三个 submit 与 Save changes。
         * 分类多选里的选项是社区分类枚举，由紧随其后的 TS_ENUM_ZH 规则处理，本规则不碰。 */
        {
            pages: ['package'],
            selector: '.modal__content, .modal-content',
            include: 'Manage Package',
            dict: {
                'Manage Package': '管理模组',
                'Package status': '软件包状态',
                'Package Status': '软件包状态',
                'Deprecated': '已弃用',
                'Not deprecated': '未弃用',
                'Active': '正常',
                'Edit categories': '编辑分类',
                'Select categories': '选择分类',
                'Loading categories…': '正在加载分类…',
                'Listed': '已上架',
                'Control if the package is listed on Thunderstore (in any community).':
                    '控制软件包是否在 Thunderstore（任意社区）上架。',
                'When you unlist the package, this page too will become unavailable.':
                    '下架后，本页面也将无法访问。',
                'Unlist': '下架',
                'Confirm unlist': '确认下架',
                'Unlisting…': '正在下架…',
                /* 弃用口径（协调者批准）：弃用 = 标记为已弃用，与「下架」明确分开；
                 * 站点原文 Deprecate/Undeprecate 都不含“上架”语义。 */
                'Deprecate': '标记为已弃用',
                'Confirm deprecate': '确认标记为已弃用',
                'Deprecating…': '正在标记为已弃用…',
                'Undeprecate': '取消弃用标记',
                'Confirm undeprecate': '确认取消弃用标记',
                'Undeprecating…': '正在取消弃用标记…',
                'Save changes': '保存更改',
                'Saving…': '正在保存…',
                'Saving...': '正在保存…',
                'Update': '更新',
                'Updating…': '正在更新…',
                'Updating...': '正在更新…',
                'Changes saved successfully!': '更改已保存成功！',
                'Changes might take several minutes to show publicly! Info shown below is always up to date.':
                    '变更可能需要几分钟才会公开显示！下方信息始终为最新。',
            },
        },
        /* 同一弹窗里的分类枚举（多选项 + 已选项 chip + 选项面板）。
         * 两个版本都是把社区分类名直接当 label 渲染（v2 多选、legacy react-select），
         * 这些 label 就是 TS_ENUM_ZH 里的分类枚举，所以复用同一张冻结表，
         * 不另写译文；出了弹窗（README、描述、卡片标题）一个字节都不动。
         * 容器同样用标题锚点定位，标题已被翻成「管理模组」时靠 INCLUDE_TARGETS 的中英双态继续命中。 */
        {
            pages: ['package'],
            selector: '.modal__content, .modal-content',
            include: 'Manage Package',
            dict: TS_ENUM_ZH,
        },
        /* 触发器与管理员入口（同一容器）：按钮文字 + 两个 only-icon 链接的 aria-label / tooltip 文案 */
        {
            pages: ['package'],
            selector: '.package-listing__management',
            dict: {
                'Manage Package': '管理模组',
                'Review': '审核',
                'Package Admin': '软件包管理后台',
                'Package Listing Admin': '软件包列表管理后台',
            },
        },
        {
            /* legacy 版触发器没有 .package-listing__management 外壳，自带 aria-label="Manage Package"。
             * 锚点必须写**双态**（code review N8）：这条规则的锚点本身就是被翻译的属性，
             * 一旦 aria-label 先被改成「管理模组」，`[aria-label="Manage Package"]` 就不再命中，
             * 同一颗按钮里的可见文本 ` Manage Package` 会永久留在英文
             * （增量扫描 scanRoot(button) 时属性通道先跑，顺序恰好触发）。
             * 双态写法与 INCLUDE_TARGETS 的既有口径一致，重扫/开关往返都稳定。 */
            pages: ['package'],
            selector: '[aria-label="Manage Package"], [aria-label="管理模组"]',
            dict: { 'Manage Package': '管理模组' },
        },
        /* 已弃用提示条：<div class="alert alert--variant--warning"><span class="alert__content">…</span></div>
         * 只在详情内容区里查，README/描述正文里的同句不受影响。 */
        {
            pages: ['package'],
            selector: '.package-listing__package-content-section .alert',
            dict: {
                'This package has been deprecated and may no longer be maintained. We recommend looking for an alternative.':
                    '此软件包已被标记为弃用，可能不再维护。建议寻找替代方案。',
            },
        },
        /* 操作结果反馈（Toast）：<div class="toast"><span class="toast__content">Package deprecated</span>…
         * 文案来自上面的 Manage Package 流程与审核流程，四串都是完整状态句。 */
        {
            pages: 'all',
            selector: '.toast',
            dict: {
                'Categories saved': '分类已保存',
                'Package deprecated': '软件包已标记为弃用',
                'Package undeprecated': '已取消弃用标记',
                'Package unlisted': '软件包已下架',
                'Package approved': '软件包已通过审核',
                'Package rejected': '软件包已被拒绝',
            },
        },
        /* ---------------- 详情侧栏 Dependants 计数（v1.0.11） ----------------
         * <a class="link" href="…/dependants/">14<!-- --> other mods</a>
         * 站方模板固定用复数（0/1 也不换词）。单文本节点形态走这条规则；
         * SSR/水合把数字与 “other mods” 拆成两个文本节点时由 engine 的
         * translateSplitOtherModsCounter 处理（只扫 href 含 /dependants 的链接）。 */
        {
            pages: 'all',
            selector: 'a[href*="/dependants"]',
            patterns: [
                [/^([\d,]+)\s+other mods?$/i, '$1 个其他模组'],
            ],
        },
        /* ---------------- 排序下拉（v1.0.17） ----------------
         * 触发器与菜单项共用 TS_SORT_ZH（定义与实页取证见文件上方常量区）。
         * 触发器用站点自己的 id #packageOrder 锚定（列表页各有一个实例：
         * 主区 package-search__sorting 与抽屉 package-search__drawer-sorting）；
         * 菜单项是 Radix portal 挂到 body 的 button[role=menuitemradio].select__option，
         * 没法用后代选择器挂到触发器上，因此按页型限定。
         * 页型口径（实测 2026-12-10）：
         *   · 社区页 /c/<社区>/、作者页 /c/<社区>/p/<作者>/：select__trigger 只有 #packageOrder 两个实例；
         *   · 依赖列表 …/dependants/（页型 package）：同样有 #packageOrder，触发器文本 Trending；
         *   · 包详情页与上传页：整页没有 select__trigger（0 个），规则不会命中任何东西。 */
        {
            pages: ['community', 'author', 'package'],
            selector: '#packageOrder',
            dict: TS_SORT_ZH,
        },
        {
            pages: ['community', 'author', 'package'],
            selector: '[role="menuitemradio"][class*="select__option"]',
            dict: TS_SORT_ZH,
        },
        /* 社区总览的排序下拉：锚点是被翻译的 aria-label，必须双态（见常量区说明）。 */
        {
            pages: ['communities'],
            selector: 'button[aria-label="Sort communities by"], button[aria-label="按社区排序"]',
            dict: TS_COMMUNITIES_SORT_ZH,
        },
        {
            pages: ['communities'],
            selector: '[role="menuitemradio"][class*="select__option"]',
            dict: TS_COMMUNITIES_SORT_ZH,
        },
    ],

    /* ---------------- 正则组 ---------------- */
    patterns: [
        // "Mods uploaded by Kaldea"（页头若被渲染成单个文本节点）：与拆节点形态统一为「上传者 <名称>」，
        // 名称原字节返回（函数式替换，避免名称里的 $ 被当成替换语法解析）
        [/^Mods uploaded by (.+)$/, (_match, name) => '上传者 ' + name],
        // "Team Misc hasn't uploaded any mods for this community yet."：只换模板文字，团队名原样保留
        [/^Team (.+) hasn['\u2019]t uploaded any mods for this community yet\.$/,
            (_match, team) => '团队 ' + team + ' 还没有为该社区上传任何模组。'],
        // "1-20 of 19588 results"
        [/^(\d[\d,]*)-(\d[\d,]*) of ([\d,]+) results?$/, '$1-$2，共 $3 条结果'],
        // "1 of 1 result" / "21 of 21 results"（末页或仅一条，数字不带区间）：单文本节点形态
        [/^(\d[\d,]*) of (\d[\d,]*) results?$/, '$1，共 $2 条结果'],
        // "19588 results"
        [/^([\d,]+) results?$/, '共 $1 条结果'],
        // "Required (0)"
        [/^Required\s*\(\s*(\d+)\s*\)$/i, '必需依赖（$1）'],
        // Thunderstore 上传页动态 ZIP 校验与传输状态；均为完整字符串锚定。
        [/^You have (\d+) \.dll files in your \.zip file\. Some of these files may be unnecessary\.$/i, 'ZIP 压缩包中包含 $1 个 .dll 文件，其中某些可能并非必需。'],
        [/^HTTP error: (\d+)$/i, 'HTTP 错误：$1'],
        [/^ETAG missing on part upload: (\d+)$/i, '分片 $1 缺少 ETag。'],
        [/^Uploading…\s*(\d+%)$/i, '正在上传… $1'],
        [/^Error polling submission status: (.+)$/i, (_match, detail) => '查询提交状态失败：' + detail
            .replace(/unknown error/gi, '未知错误')
            .replace(/UPLOAD_FAILED:\s*Network error/gi, '网络错误')
            .replace(/UPLOAD_FAILED:\s*HTTP error:\s*(\d+)/gi, 'HTTP 错误：$1')
            .replace(/HTTP error:\s*(\d+)/gi, 'HTTP 错误：$1')
            .replace(/Network error/gi, '网络错误')
            .replace(/(?:ETAG_MISSING:\s*)?ETAG missing on part upload:\s*(\d+)/gi, '分片 $1 缺少 ETag。')],
        [/^Upload failed with errors: (.+)$/i, (_match, detail) => '上传失败：' + detail
            .replace(/UPLOAD_FAILED:\s*Network error/gi, '网络错误')
            .replace(/UPLOAD_FAILED:\s*HTTP error:\s*(\d+)/gi, 'HTTP 错误：$1')
            .replace(/ETAG_MISSING:\s*ETAG missing on part upload:\s*(\d+)/gi, '分片 $1 缺少 ETag。')],
        [/^just now$/i, '刚刚'],
        [/^(\d+)\s*second(s)? ago$/i, '$1 秒前'],
        [/^(\d+)\s*minute(s)? ago$/i, '$1 分钟前'],
        [/^(\d+)\s*hour(s)? ago$/i, '$1 小时前'],
        [/^(\d+)\s*day(s)? ago$/i, '$1 天前'],
        [/^(\d+)\s*week(s)? ago$/i, '$1 周前'],
        [/^(\d+)\s*month(s)? ago$/i, '$1 个月前'],
        [/^(\d+)\s*year(s)? ago$/i, '$1 年前'],
    ],
});

/* =============================================================================
 * nexus.js —— nexusmods.com 词条
 *
 * 取证来源（2026-10-20 抓取，文本见 docs/evidence/nexus-*.txt）：
 *   模组详情页   https://www.nexusmods.com/skyrimspecialedition/mods/266
 *   模组浏览页   https://www.nexusmods.com/games/skyrimspecialedition/mods
 * 站点现为 2026 版新前端（导航 GAMES / MODS / COLLECTIONS / MEDIA / COMMUNITY…），
 * 旧版页面（/<game>/mods/<id>）仍可访问，字典对两套页面共用的文案一并覆盖。
 * ========================================================================== */

const NX_MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const NX_MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'];

function nxMonth(token) {
    const t = token.slice(0, 3).toLowerCase();
    for (let i = 0; i < 12; i++) {
        if (NX_MONTHS_SHORT[i].toLowerCase() === t) return i + 1;
    }
    return 0;
}

const NX_COUNTED_LABELS = Object.freeze({
    'Essentials': '必备',
    'Miscellaneous': '杂项',
    'Themed': '主题',
    'Official': '官方',
    'Top Pick': '精选',
    'Collection': '合集',
    'Wabbajack list': 'Wabbajack 列表',
    'Aesthetics': '美学',
    'Combat': '战斗',
    'Funny': '搞笑',
    'Misc': '杂项',
    'Narrative': '叙事',
    'Poses': '姿势',
    'General': '综合',
    'Personal Showcase': '个人展示',
    'Interview': '访谈',
    'Review': '评测',
    'Story Driven': '剧情向',
    /* 计数形态的固定标签（大写渲染的那批标签页与统计行）：计数原样保留。
     * 说明：旧页 modtabs 的 span.tab-label 是 Title Case（见 mod 页词库），
     * 这里兜住生产 CSS 转大写后 textContent 仍可能出现的全大写形态。 */
    'DESCRIPTION': '描述',
    'FILES': '文件',
    'IMAGES': '图片',
    'VIDEOS': '视频',
    'ARTICLES': '文章',
    'POSTS': '帖子',
    'LOGS': '日志',
    'STATS': '统计',
    'CHANGELOGS': '更新日志',
});

function nxCountedLabel(all, label, count) {
    if (Object.prototype.hasOwnProperty.call(NX_COUNTED_LABELS, label)) {
        return NX_COUNTED_LABELS[label] + ' (' + count + ')';
    }
    const event = label.match(/^Screenshot Community Event #(\d+)$/);
    return event ? '截图社区活动 #' + event[1] + ' (' + count + ')' : all;
}

/* 导航 / 页脚 / 门户里的「标签 (计数)」：计数原样保留，只翻标签。
 * 只对这些容器生效（见 scoped），并且在词表里查不到就原样返回。 */
function nxNavCounted(all, label, count) {
    if (Object.prototype.hasOwnProperty.call(NX_NAV_VOCAB, label)) {
        return NX_NAV_VOCAB[label] + ' (' + count + ')';
    }
    return all;
}

/* ---- 模组浏览页（2026 新前端）固定 UI 枚举 ----
 * 取证：docs/evidence/nexus-browse-2026-10-27.txt
 *   · 实机 DOM 里分类名与计数是两个相邻 span：
 *     <label><p><span class="truncate …">Avatars</span><span class="text-neutral-subdued">(269)</span></p></label>
 *   · 卡片分类元数据是 a[data-e2eid="mod-tile-category"]，href 同时含 /games/ 与 ?categoryName=
 *   · 时间范围是 HeadlessUI Popover 按钮文本，已选 chip 是 "Time range: 28 Days"
 *   · 页大小 label 是大写 "20 Items"（生产 JS 字面量），旧正则只认小写 items
 * 这些串与 mod 标题/作者/描述可能同形（标题就叫 Vehicles / 28 Days / 20 Items），
 * 所以只放进 site.scoped 的上下文规则，不进全局 dict。 */
const NX_BROWSE_CATEGORY_ZH = Object.freeze({
    'Avatars': '头像',
    'Cheats': '作弊',
    'Creatures': '生物',
    'Environment': '环境',
    'Items - Food': '物品 - 食品',
    'Items – Food': '物品 – 食品',
    'Items and Loot': '物品与战利品',
    'Maps': '地图',
    'Prefabs': '预制建筑',
    'Quests': '任务',
    'Vehicles': '载具',
    'XML Edits': 'XML 修改',
    'Zombies': '僵尸',
});

const NX_TIME_RANGE_ZH = Object.freeze({
    'all time': '所有时间',
    '24 hours': '24 小时',
    '7 days': '7 天',
    '14 days': '14 天',
    '28 days': '28 天',
    '1 year': '1 年',
    'custom': '自定义',
});

/* "Avatars (10)" -> "头像 (10)"：同节点形态，计数一位不动 */
function nxCategoryCounted(all, label, count) {
    const zh = NX_BROWSE_CATEGORY_ZH[label];
    return zh ? zh + ' (' + count + ')' : all;
}

/* "Time range: 28 Days" -> "时间范围：28 天"；custom 与大小写变体都保留含义 */
function nxTimeRangeChip(all, value) {
    const raw = value.trim();
    return '时间范围：' + (NX_TIME_RANGE_ZH[raw.toLowerCase()] || raw);
}

/* 会员横幅的第二个文本节点（前半句 "Try Premium free" 是粗体 span，见取证文件）：
 * 整句是站点点级固定营销文案，但只在横幅容器里翻，避免把同名 UGC 段落牵连进来。 */
function nxPremiumBannerTail(all, dash) {
    return (dash ? dash + ' ' : '') + '解锁更快的下载速度与一键安装';
}

/* ---- 已选搜索条件 chip："Title: <用户输入>"（实机 chip 标签是单文本节点）----
 * 生产 bundle 里标签由 `${humanize(field)}: ${value}` 拼成，field ∈ title/description/author/uploader。
 * 只翻固定前缀，冒号后的用户输入逐字节保留（含 "24 Hours"、中文、冒号、多个空格、$1 / $& / $`）。
 * 用函数式替换，避免 String.replace 把值里的 $ 序列当替换模式。 */
const NX_SEARCH_FIELD_ZH = Object.freeze({
    Title: '标题',
    Description: '描述',
    Author: '作者',
    Uploader: '上传者',
});

function nxSearchChipLabel(all, field, value) {
    const zh = NX_SEARCH_FIELD_ZH[field];
    return zh ? zh + '：' + value : all;
}

/* 时间范围枚举："24 Hours" / "7 days" / "1 Year"：数字原样保留，只本地化单位 */
const NX_TIME_OPTION_PATTERNS = [
    [/^([\d,]+)\s*hours?$/i, (all, n) => n + ' 小时'],
    [/^([\d,]+)\s*days?$/i, (all, n) => n + ' 天'],
    [/^([\d,]+)\s*years?$/i, (all, n) => n + ' 年'],
];

/* ---- 站点导航固定 UI（2026-11-18 取证，证据见 docs/evidence/nexus-multigame-2026-11-18.md）----
 * 页头 GAMES 门户 [data-e2eid="games-sub-nav"] 与页脚 <footer aria-label="Desktop footer"> 的
 * 固定词条。这些链接的 href 都属于 /games/... 一族，被 ignore 里的
 *   [href*="/games/"]:not([data-e2eid="mod-tile-category"])
 * 整棵保护（该保护同时挡住了真实游戏名链接，必须保留）。所以这里按「真实取证到的固定导航容器」
 * 放行：只有落在这些容器里的文本才参与查表，游戏名链接、模组标题、作者名一律不在容器内。
 * 词条与游戏名同形（游戏可能叫 New / Trending / Tools），因此绝不进全局 dict。 */
const NX_NAV_VOCAB = Object.freeze({
    'My games': '我的游戏',
    'Mod updates': '模组更新',
    'Tracked mods': '追踪的模组',
    'My stuff': '我的内容',
    'My mods': '我的模组',
    'Mod rewards': '模组奖励',
    'Download history': '下载历史',
    'Upload mod': '上传模组',
    'My images': '我的图片',
    'Upload image': '上传图片',
    'My videos': '我的视频',
    'Upload video': '上传视频',
    'Supporter images': '支持者图片',
    'Recently added': '最近添加',
    'All mods': '全部模组',
    'All collections': '所有合集',
    'All games': '所有游戏',
    'All news': '所有新闻',
    'Site news': '站点新闻',
    'New mods': '新模组',
    'Popular mods': '热门模组',
    'Trending mods': '趋势模组',
    'All images': '所有图片',
    'Vortex mod manager': 'Vortex 模组管理器',
    'Discover Vortex': '了解 Vortex',
    'Collections tutorials': '合集教程',
    "Explore this month's nominated mods.": '浏览本月获得提名的模组。',
    'The elegant, powerful and open-source mod manager.': '优雅、强大、开源的模组管理器。',
    'Learn from the community with tutorials and guides.': '通过教程与指南向社区学习。',
    'Share your ideas, discuss them with the community, and cast your vote on feedback provided.': '分享你的想法，与社区讨论，并为你看到的反馈投票。',
    'Upgrade your account to unlock all media content.': '升级账户以解锁全部媒体内容。',
    'Give Feedback': '提交反馈',
    'Highest rated': '评分最高',
    'Most endorsed': '认可最多',
    'Add': '添加',
    'Remove': '移除',
});

/* 排序下拉（HeadlessUI Listbox portal）与上面的导航词表分开：Date Published / Mod Name
 * 这类枚举只可能在排序面板里是固定 UI，在别处（模组名、作者名）必须是原文。 */
const NX_SORT_VOCAB = Object.freeze({
    'Date Published': '发布日期',
    'Unique Downloads': '独立下载量',
    'Last Updated': '最后更新',
    'Mod Name': '模组名称',
    'File Size': '文件大小',
    'Last Comment': '最新评论',
    'Total Downloads': '总下载量',
    'Endorsements': '认可数',
    'Trending': '热门趋势',
    /* 排序方向按钮（data-e2eid="select-sort-direction"）的当前值：
     * 真机 nx-browse.html 该按钮内 span 文本 = Descending（第三方翻译插件渲染成「降序」），
     * 词表原先只有排序键、没有方向值，按钮当前值一直显示英文。 */
    'Ascending': '升序',
    'Descending': '降序',
});

/* ---- 2026-12 内容偏好面板与营销卡词表（v1.0.15）----
 * 取证：docs/evidence/nexus-chrome-2026-12.md 第 7~10 节。
 * 面板真实 DOM 由协调者取回（headlessui popover + z-dropdown + 唯一官方
 * /settings/content-blocking 落点）；成人内容与 AI 段落都是站点固定文案，
 * 段落里可能出现用户自填内容，因此这里只登记**整句**原文，不写宽松正则。
 * 长说明句超过全局正则长度门槛，只能靠上下文词库精确命中。 */
const NX_CONTENT_PREF_ZH = Object.freeze({
    'Content preferences': '内容偏好',
    'These preferences apply everywhere.': '这些偏好适用于全站。',
    'Adult content': '成人内容',
    'Hide adult content': '隐藏成人内容',
    'Show adult content': '显示成人内容',
    'Show adult content with blur': '显示成人内容（模糊）',
    'Blurred content can be revealed on click': '模糊内容可点击后显示',
    "Specify what type(s) of adult content you'd like to see": '指定你想看到的成人内容类型',
    'Specify what type(s) of adult content you’d like to see': '指定你想看到的成人内容类型',
    'Extreme violence': '极端暴力',
    'Sexualised': '性化内容',
    'Swearing/Profanity': '脏话 / 粗俗用语',
    'Pornographic': '色情内容',
    'Suicide': '自杀',
    'Self-harm': '自残',
    'Depression': '抑郁',
    'Body stigma': '身材歧视',
    'Eating disorder': '饮食失调',
    'Harmful substances': '有害物质',
    /* AI 段（真实词条，2026-12 面板实测） */
    'AI usage': 'AI 使用',
    "Specify what type(s) of AI-related content you'd like to see": '指定你想看到的 AI 相关内容类型',
    'Specify what type(s) of AI-related content you’d like to see': '指定你想看到的 AI 相关内容类型',
    'AI-Generated Content': 'AI 生成内容',
    'AI produced the majority of the code, or the UI, or the voices, the dialogue, the translations, music or other assets.':
        'AI 生成了大部分代码、界面、语音、对话、翻译、音乐或其他资产。',
    'AI Assisted': 'AI 辅助',
    'Developer-led code, content, or mod assets, with limited AI involvement, AI texture upscaling, AI audio upscaling/cleaning, AI concept art not in final mod content.':
        '由开发者主导的代码、内容或模组资产，AI 参与有限：AI 贴图放大、AI 音频放大 / 清理、未进入最终模组内容的 AI 概念图。',
    'AI Media': 'AI 媒体',
    'AI promotional art, thumbnails, videos, mod page descriptions or media outside of the mod content in-game.':
        '模组内容之外的 AI 宣传图、缩略图、视频、模组页描述或媒体。',
});

/* 分类容器：实机是 [data-e2eid="category-filter"] 里一组 checkbox 标签 + 计数 span。
 * 各游戏社区的分类集合不同（HD2 的 Animations/Visuals，其他社区 Bodyslide/Characters/
 * Items/Monsters/Skills 等），这里统一维护一份，只在分类容器里生效。 */
const NX_CATEGORY_VOCAB = Object.freeze({
    'Animations': '动画',
    'Visuals': '视觉',
    'Audio': '音频',
    'Armour': '护甲',
    'Body': '身形',
    'BodySlide': 'BodySlide 工具',
    'Crafting': '制作',
    'Environment': '环境',
    'Gameplay': '玩法',
    'Items': '物品',
    'Locations': '地点',
    'Magic': '魔法',
    'Monsters': '怪物',
    'NPC': 'NPC 角色',
    'Overhauls': '大修',
    'Skills': '技能',
    'Textures': '贴图',
    'User Interface': '用户界面',
    'Weapons': '武器',
    'Miscellaneous': '杂项',
    'Immersion': '沉浸感',
    'Buildings': '建筑',
    'Models and Textures': '模型与贴图',
    'Utilities': '实用工具',
    'Vehicles': '载具',
    'Cheats': '作弊',
    'Creatures': '生物',
    'Maps': '地图',
    'Quests': '任务',
    'Zombies': '僵尸',
    'Prefabs': '预制建筑',
    'Avatars': '头像',
    'Clothing': '服装',
    'Hair': '发型',
    'Poses': '姿势',
    'Power Armor': '动力装甲',
    'Settlements': '聚落',
    'Player': '玩家',
    'Characters': '角色',
    'Companions': '同伴',

    /* ---------------- 2026-12 分类树 / 枚举下拉全量补齐（v1.0.16） ----------------
     * 取证：docs/evidence/nexus-v116-probe.md §1（登录态 https://www.nexusmods.com/games/escapefromduckov/mods）。
     * 实页结构：分类名与计数是**两个相邻 span**（名称在 span.truncate，计数在 span.text-neutral-subdued），
     *   <label><p class="text-body-md flex gap-x-1">
     *     <span class="truncate text-neutral-moderate …">Quality of life</span>
     *     <span class="text-neutral-subdued">(12)</span></p></label>
     * 因此逐名称精确命中即可（计数节点是纯数字，一位不动）；v1.0.15 的
     * `^(.+) \(([\d,]+)\)$` 计数正则只对「名称+计数同一文本节点」的旧形态有效，保留作兼容。
     * 下面这批同时用于分类树（[data-e2eid="category-filter"]）、卡片分类元数据（mod-tile-category）
     * 与枚举下拉：一半来自用户截图的筛选树全量 15 项，一半来自 Nexus 官方分类枚举（各社区共用）。
     * 大小写两种写法都登记（侧栏是 Quality of life，截图下拉是 Quality of Life）。 */
    'Quality of life': '体验优化',
    'Quality of Life': '体验优化',
    'Quality Of Life': '体验优化',
    'Character Preset': '角色预设',
    'Character Presets': '角色预设',
    'Utilities for Players': '玩家实用工具',
    'Visual Effects/Particles': '视觉效果 / 粒子',
    'Visual Effects': '视觉效果',
    'Particles': '粒子',
    'Lighting': '光照',
    'AI Assisted': 'AI 辅助',
    'AI Media': 'AI 媒体',
    'AI-Generated Content': 'AI 生成内容',
    'AI-Generated': 'AI 生成',
    'Pornographic': '色情内容',
    'Sexualised': '性化内容',
    'Sexualized': '性化内容',
    'Cheating': '作弊',
    'Translation': '翻译',
    'Translations': '翻译',
    'Performance Optimization': '性能优化',
    'Armor': '护甲',
    'Armour - Shields': '护甲 - 盾牌',
    'Weapons and Armour': '武器与护甲',
    'Body, Face, and Hair': '身体、面部与头发',
    'Clothing and Accessories': '服装与饰品',
    'Bug Fixes': '缺陷修复',
    'Cities, Towns, Villages, and Hamlets': '城市、城镇、村庄与村落',
    'Collectables, Treasure Hunts, and Puzzles': '收集品、寻宝与解谜',
    'Creatures and Mounts': '生物与坐骑',
    'Dungeons': '地牢',
    'Environmental': '环境',
    'Followers & Companions': '随从与同伴',
    'Followers & Companions - Creatures': '随从与同伴 - 生物',
    'Guilds/Factions': '公会 / 派系',
    'Items and Objects - Player': '物品与物件 - 玩家',
    'Items and Objects - World': '物品与物件 - 世界',
    'Locations - New': '地点 - 新增',
    'Locations - Vanilla': '地点 - 原版',
    'Magic - Gameplay': '魔法 - 玩法',
    'Magic - Spells & Enchantments': '魔法 - 法术与附魔',
    'Modders Resources': '模组作者资源',
    'Patches': '补丁',
    'Player homes': '玩家住宅',
    'Presets - ENB and ReShade': '预设 - ENB 与 ReShade',
    'ENB Presets': 'ENB 预设',
    'Quests and Adventures': '任务与冒险',
    'Races, Classes, and Birthsigns': '种族、职业与星座',
    'Save Games': '存档',
    'Shouts': '龙吼',
    'Skills and Leveling': '技能与升级',
    'Visuals and Graphics': '视觉与画面',
    'Interface': '界面',
    'Fonts': '字体',
    'Music': '音乐',
    'Sounds': '音效',
    'Scripts': '脚本',
    'Libraries': '库',
    'Balance': '平衡',
    'Economy': '经济',
    'Enemies': '敌人',
    'Bosses': '首领',
    'Difficulty': '难度',
    'Camera': '视角',
    'Weather': '天气',
    'Water': '水体',
    'Sky': '天空',
    'Grass': '草地',
    'Foliage': '植被',
    'Landscapes': '地貌',
    'Interiors': '室内',
    'New Lands': '新地域',
    'Character Customization': '角色定制',
    'Gear and Equipment': '装备与器具',
    'Food and Drink': '食物与饮品',
    'Alchemy Ingredients': '炼金材料',
    'Craftable Items': '可制作物品',
    'Furniture': '家具',
    'Lighting and Shaders': '光照与着色器',
    'Post-Processing': '后期处理',
    'Textures and Materials': '贴图与材质',
    'Animations and Behaviors': '动画与行为',
    'Physics': '物理',
    'Sound Effects': '音效',
    'Voice Acting': '配音',
});

/* ---- 2026 策展标签枚举（v1.0.16）----
 * 依据：用户截图的分类树 / Include 下拉（登录态）列出的 15 项固定英文标签，
 * 与 Nexus 2026 版给每个模组标注的策展标签一致（分类树里同一批名称也会被勾选）。
 * 登录态取页时该下拉处于收起状态（面板 id 随机），本轮没有取到稳定的面板元素，
 * 因此这 15 条只在**语义容器**（[role="listbox"] / headlessui 组合框面板）里生效，
 * 不进全局词库：模组标题、描述、作者与自由标签不在这些容器内，保持原文。 */
const NX_TAG_VOCAB = Object.freeze({
    'AI Assisted': 'AI 辅助',
    'AI Media': 'AI 媒体',
    'AI-Generated Content': 'AI 生成内容',
    'Character Preset': '角色预设',
    'Cheating': '作弊',
    'Gameplay': '玩法',
    'Lighting': '光照',
    'Performance Optimization': '性能优化',
    'Pornographic': '色情内容',
    'Quality of Life': '体验优化',
    'Quality of life': '体验优化',
    'Sexualised': '性化内容',
    'Translation': '翻译',
    'User Interface': '用户界面',
    'Utilities for Players': '玩家实用工具',
    'Visual Effects/Particles': '视觉效果 / 粒子',
});

/* 语言筛选（browse 页 Language 组）。只翻语言枚举；模组里写的同名词不受影响。 */
const NX_LANGUAGE_VOCAB = Object.freeze({
    'Thai': '泰语',
    'Hindi': '印地语',
    'Bulgarian': '保加利亚语',
    'Hebrew': '希伯来语',
    'Romanian': '罗马尼亚语',
    'Vietnamese': '越南语',
    'Indonesian': '印尼语',
    'Ukrainian': '乌克兰语',
    'Turkish': '土耳其语',
    'Arabic': '阿拉伯语',
    'Korean': '韩语',
    'Japanese': '日语',
    'Spanish': '西班牙语',
    'French': '法语',
    'German': '德语',
    'Italian': '意大利语',
    'Polish': '波兰语',
    'Portuguese': '葡萄牙语',
    'Russian': '俄语',
    'Chinese': '中文',
});

/* ---- 详情页侧栏标签徽标（tag chips）与标签建议弹层 ----
 * 取证：https://www.nexusmods.com/helldivers2/mods/16741（2026-12-11，匿名可达）
 *   <div class="sideitems side-tags"><ul class="tags"><li>
 *     <a class="btn inline-flex" href="…/mods/?tags_yes[]=1039&tag=Replacer">
 *       <svg class="icon icon-tag"></svg><span class="flex-label">Replacer</span></a>
 * 这些值是**站方受控标签库**（tags_yes[] 的取值），不是作者自由填写的文本；
 * 但同一个词也可能是模组名（真有一个叫 Replacer 的模组），所以只在这一层徽标里翻，
 * 且必须带 tags_yes[] / tags_no[] 落点。词表只收有把握的常见标签，其余保持原文。 */
const NX_TAG_CHIP_ZH = Object.freeze({
    'Replacer': '替换',
    'Models/Meshes': '模型/网格',
    'Related to Movies/TV/Books/Other Games': '关联影视/书籍/其他游戏',
    'Armour': '护甲',
    'Weapons': '武器',
    'Audio': '音频',
    'Gameplay': '玩法',
    'Visuals': '视觉',
    'User Interface': '用户界面',
    'Utilities': '实用工具',
    'Miscellaneous': '杂项',
    'Animations': '动画',
    'Textures': '贴图',
    'Models and Textures': '模型与贴图',
    'Environment': '环境',
    'Characters': '角色',
    'Creatures': '生物',
    'Items and Objects': '物品与物件',
    'Quests': '任务',
    'Maps': '地图',
    'Vehicles': '载具',
    'Weather and Lighting': '天气与光照',
    'Patches': '补丁',
    'Cheats': '作弊',
    'Save Games': '存档',
    'Player Home': '玩家住宅',
    'Immersion': '沉浸感',
    'Lore-Friendly': '贴合世界观',
    'Balanced': '平衡',
    'Quality of Life': '体验优化',
});

/* ---- 标签建议弹层（Suggest tags for this mod）的分组名 ----
 * 未登录时弹层只有标题与「You must be logged in to edit tags」；登录后是站方标签库分组
 * （Adult Content / Generative AI Usage / Attributes / Audio / Balance / Compatibility / Components…）。
 * 分组名与标签同属站方受控词表，弹层外（模组名、描述、评论）不受影响。 */
const NX_TAG_GROUP_ZH = Object.freeze({
    'Adult Content': '成人内容',
    'Generative AI Usage': '生成式 AI 使用情况',
    'Attributes': '属性',
    'Audio': '音频',
    'Balance': '平衡',
    'Compatibility': '兼容性',
    'Components': '组件',
    'Gameplay': '玩法',
    'Graphics': '图形',
    'Immersion': '沉浸感',
    'Items and Objects': '物品与物件',
    'Locations': '地点',
    'Models and Textures': '模型与贴图',
    'NPCs': 'NPC',
    'Quests': '任务',
    'Skills and Perks': '技能与专长',
    'UI': '界面',
    'Utilities': '实用工具',
    'Weapons and Armour': '武器与护甲',
    'Other': '其它',
});

/* ---- 建议标签弹层里的「全大写标签名 + 括号计数」形态（v1.0.18）----
 * 登录后弹层按分组列出可建议的标签，实机形态（用户截图）：`BODY STIGMA (0)`、
 * `MODELS/MESHES (99)`，行尾还有锁 / 加号图标（字体字形，ignore 已整族跳过）。
 * 计数与图标一位不动；只有名字能在既有受控词表里找到（大小写不敏感）时才翻，
 * 其余保留站方 / 作者原文。地图用大写键，避免与徽标层的小写混写冲突。 */
const NX_TAG_UPPER_ZH = (() => {
    const map = new Map();
    for (const [en, zh] of Object.entries(NX_TAG_CHIP_ZH)) map.set(en.toUpperCase(), zh);
    for (const [en, zh] of Object.entries(NX_TAG_GROUP_ZH)) map.set(en.toUpperCase(), zh);
    return map;
})();

SITES.push({
    id: 'nexus',
    name: 'Nexus Mods',
    match: /(^|\.)nexusmods\.com$/,
    /* 元数据可达性：一方 HTML 页全在这 8 个主机上，@match 必须逐条覆盖
     * （next 的接口/资源路径由 detect 判成 asset，不启动引擎）。 */
    hosts: [
        'www.nexusmods.com', 'nexusmods.com', 'users.nexusmods.com', 'forums.nexusmods.com',
        'help.nexusmods.com', 'wiki.nexusmods.com', 'api-docs.nexusmods.com', 'next.nexusmods.com',
    ],

    /* 硬 UGC：即便落在被 allow 放行的固定容器（页头门户 / 页脚）里，也一律保持原文。
     * 模组标题、作者链接、描述/README 正文、文件名、代码块都是用户内容。 */
    hardUgc: [
        '[data-e2eid="mod-tile-title"]', '[data-e2eid="mod-tile-summary"]', '[data-e2eid="user-link"]',
        '[class*="mod-description"]', '[class*="description-wrapper"]', '[class*="markdown"]',
        '[class*="prose"]', '[class*="mod-title"]', '[class*="file-name"]',
        'pre', 'code', 'kbd',
    ].join(','),

    /* 忽略区域：
     *  - Cookiebot 同意弹窗（第三方，自带多语言，且节点量巨大）
     *  - mod 描述正文 / 评论 / 论坛帖 / 变更日志（UGC）
     *  - 文件名、代码块、用户输入 */
    ignore: [
        '#CybotCookiebotDialog', '[id^="Cybot"]',
        'pre', 'code', 'kbd', 'textarea', '[contenteditable="true"]',
        '[class*="mod-description"]', '[class*="description-wrapper"]',
        /* 评论正文：按正文/编辑器语义类忽略。v1.0.15 之前这里是
         * '[class*="comment"]', '[class*="Comment"]' 整族，把站方控件
         * （#comment_search 的 .comment-search 祖先、.comment-nav、.comment-reply 编辑器）
         * 一起锁死了；而属性通道（placeholder）没有 allow 通道，只能收窄 ignore 解决。
         * 正文语义类逐个保留，用户评论内容照旧不翻（见 docs 的已知边界）。 */
        '.comment-content', '.comment-body', '[class*="commentText"]', '[class*="comment-text"]',
        '[class*="commentBody"]', '[class*="comment-body"]',
        '[class*="markdown"]', '[class*="prose"]',
        '[class*="mod-title"]', '[class*="file-name"]',
        /* 旧文件页的文件名是 <dt class="file-expander-header"><div><p>文件名</p>，
         * 没有 file-name 类名：作者给文件起名 Manual download / Optional files 也必须原样。 */
        'dt.file-expander-header p',
        // 2026 新前端的卡片结构（data-e2eid 稳定标识）：标题/作者/摘要都是 UGC
        '[data-e2eid="mod-tile-title"]', '[data-e2eid="mod-tile-summary"]', '[data-e2eid="user-link"]',
        // 游戏名链接仍整棵跳过；卡片上的分类元数据是同一 URL 族里的固定 UI，单独放行
        '[href*="/games/"]:not([data-e2eid="mod-tile-category"])',
        '[href*="/collections/"]', '[href*="/images/"]', '[href*="/videos/"]',
        '[href*="/topic/"]', '[class*="featured-article"]',
        '.ipsType_richText',
        '.ipsDataItem_lastPoster',
        '.ipsDataItem_lastPoster__title',
        'a.ipsDataItem_title[href*="/topic/"]',
        /* 图标字体连字：<i class="material-icons">cloud_upload</i> / account_circle / close …
         * 这些文本是被字体渲染成图标的**字形名**，翻了图标就变成一串汉字，
         * 页头的上传/账户/关闭按钮全部走样。整族跳过（文本与 aria-label 都不碰）。 */
        'i.material-icons', '[class*="material-icons"]', '[class*="material-symbols"]',
        'script', 'style', 'noscript',
    ].join(','),

    detect(path, host) {
        if (host.indexOf('users.nexusmods.com') === 0) return 'account';
        if (host.indexOf('forums.nexusmods.com') === 0) return 'forums';
        if (host.indexOf('help.nexusmods.com') === 0 || host.indexOf('wiki.nexusmods.com') === 0 || host.indexOf('api-docs.nexusmods.com') === 0) return 'support';
        /* next.nexusmods.com 是一方上传/管理应用（导航里的 UPLOAD A MOD 就指向它）。
         * 只在这里补「非 HTML」判定（接口/静态资源/下载流 → asset，引擎不启动）；
         * 其余路径继续走下面的页型判定，行为与放宽 @match 之前完全一致。 */
        if (host.indexOf('next.nexusmods.com') === 0) {
            if (/^\/(?:api|assets|_next|static|downloads?)\//.test(path)) return 'asset';
            if (/\.(?:json|js|css|map|png|jpe?g|webp|avif|svg|ico|woff2?|zip|7z|rar)$/i.test(path)) return 'asset';
        }
        if (path === '/' || path === '') return 'home';
        if (/^\/games\/[^/]+\/mods\/\d+/.test(path)) return 'mod';
        if (/^\/[^/]+\/mods\/\d+/.test(path)) return 'mod';          // 旧版详情页
        if (/^\/games\/[^/]+\/mods\/?$/.test(path)) return 'browse';
        if (/^\/games\/[^/]+\/collections(?:\/|$)/.test(path)) return 'collection';
        if (/^\/games\/[^/]+\/(?:images|videos)(?:\/|$)/.test(path)) return 'media';
        if (/^\/games\/?$/.test(path)) return 'games';
        if (/^\/games\/[^/]+\/?$/.test(path)) return 'game';
        if (/^\/collections(?:\/|$)/.test(path)) return 'collection';
        if (/^\/(?:images|videos)(?:\/|$)/.test(path)) return 'media';
        if (/^\/news(?:\/|$)/.test(path)) return 'news';
        if (path.indexOf('/users/') === 0) return 'account';
        return 'global';
    },

    /* 非 HTML 页型：@match 覆盖到一方域名后，接口/下载/静态资源不启动引擎（见 engine 的 siteSkipPage） */
    skipPages: ['asset'],

    dict: {
        /* ---------------- 全站：顶部导航 / 页脚 ---------------- */
        global: {
            /* 顶部导航 */
            'GAMES': '游戏',
            'MODS': '模组',
            'MOD UPDATES': '模组更新',
            'COLLECTIONS': '合集',
            'MEDIA': '媒体',
            'IMAGES': '图片',
            'VIDEOS': '视频',
            'COMMUNITY': '社区',
            'NEWS': '新闻',
            'SUPPORT': '支持',
            'WIKI': 'WIKI',
            'VORTEX': 'VORTEX',
            'Media': '媒体',
            'Community': '社区',
            'Support': '支持',
            'Search/': '搜索 /',
            'Search /': '搜索 /',
            'Upload': '上传',
            'Show notifications': '显示通知',
            'View messages': '查看消息',
            'Unread notifications': '未读通知',
            'Discover': '发现',
            'Network stats': '站点数据',
            'Support Nexus Mods': '支持 NEXUS MODS',
            'Try premium for free': '免费试用高级版',
            'Try Premium for free': '免费试用高级版',
            'Join us on Discord': '加入 Discord',
            'Follow us on X': '关注 X',
            'Follow us on Twitter': '关注 Twitter',
            'Follow us on TikTok': '关注 TikTok',
            'Follow us on Twitch': '关注 Twitch',
            'Follow us on Youtube': '关注 YouTube',
            'Follow us on YouTube': '关注 YouTube',
            'Home': '首页',
            'Browse': '浏览',
            'Search': '搜索',
            'Search...': '搜索…',
            'Sign In': '登录',
            'Sign Up': '注册',
            'Existing user?': '已有账号？',
            'Game Communities': '游戏社区',
            'Online Users': '在线用户',
            'Guidelines': '指南',
            'Staff': '工作人员',
            'Events': '活动',
            'Activity': '动态',
            'Explore': '探索',
            'Popular Game Communities': '热门游戏社区',
            'Active Topics': '活跃主题',
            'Tell a friend': '推荐给朋友',
            'Email': '邮箱',
            'Share': '分享',
            'Contact Us': '联系我们',
            'Cookies': 'Cookie 设置',
            'Sign out': '退出登录',
            'Trending Mods': '趋势模组',
            'Latest news': '最新消息',
            'Latest mods': '最新模组',
            'Content preferences': '内容偏好',
            'LEARN MORE': '了解更多',
            "Don't like what you see?": '不喜欢你看到的内容？',
            'Don’t like what you see?': '不喜欢你看到的内容？',
            'The powerful open-source mod manager from Nexus Mods.': '来自 Nexus Mods 的强大开源模组管理器。',
            'View all': '查看全部',
            'View more': '查看更多',
            'Updated': '已更新',
            'Popular': '热门',
            'Surprise': '随机',
            'All time': '所有时间',
            'Downloads': '下载量',
            'Sort by': '排序依据',
            'Sort direction': '排序方向',
            'Time': '时间',
            'Filter': '筛选',
            'Sort': '排序',
            'Page': '页码',
            'Previous page': '上一页',
            'Next page': '下一页',
            'Games per page': '每页游戏数',
            'Mods per page': '每页模组数',
            'Collections per page': '每页合集数',
            'Media per page': '每页媒体数',
            'Asc': '升序',
            'Desc': '降序',

            /* 导航下拉项 */
            'All games': '所有游戏',
            'Recently added': '最近添加',
            'Your favourited games will be displayed here': '你收藏的游戏会显示在这里',
            'All mods': '全部模组',
            'New': '最新',
            'Trending': '热门趋势',
            'Most endorsed': '认可最多',
            'Top files': '下载榜',
            'Mod categories': '模组分类',
            'Mods of the month': '本月模组',
            'Recent activity': '最近动态',
            'All collections': '所有合集',
            'Highest rated': '评分最高',
            'Latest': '最新',
            'Forums': '论坛',
            'Wiki': 'Wiki',
            'Support authors': '支持作者',
            'All news': '所有新闻',
            'Site news': '站点新闻',
            'Competitions': '竞赛',
            'Interviews': '访谈',
            'Help': '帮助',
            'Contact': '联系我们',
            'Give feedback': '提交反馈',
            'FAQ': '常见问题',
            'API': 'API',
            'Game guides': '游戏指南',
            'Tutorial': '教程',
            'Tools': '工具',
            'Collections': '合集',

            /* ---- 2026-11 新前端账户/导航下拉（证据：docs/evidence/nexus-multigame-2026-11-18.md）----
             * 这些串只在 [data-e2eid="games-sub-nav"] 门户里翻（见下方 scoped 规则）：
             * 它们与游戏名/模组名同形（游戏可能就叫 Mod updates），不得进 global 词库。
             * 页型组只在对应页型装载；导航/页脚上的同一批词条由下方 scoped 规则
             * （NX_NAV_VOCAB，只在门户与页脚容器内生效）负责，两边取值必须一致。 */
            'Mod updates': '模组更新',
            'Tracked mods': '追踪的模组',
            'My stuff': '我的内容',
            'My mods': '我的模组',
            'Mod rewards': '模组奖励',
            'Upload mod': '上传模组',
            'My images': '我的图片',
            'Upload image': '上传图片',
            'My videos': '我的视频',
            'Upload video': '上传视频',
            'Supporter images': '支持者图片',
            'Upgrade your account to unlock all media content.': '升级账户以解锁全部媒体内容。',
            'Upgrade': '升级',
            'Give Feedback': '提交反馈',
            'Share your ideas, discuss them with the community, and cast your vote on feedback provided.': '分享你的想法，与社区讨论，并为你看到的反馈投票。',
            "Explore this month's nominated mods.": '浏览本月获得提名的模组。',
            'Vortex mod manager': 'Vortex 模组管理器',
            'The elegant, powerful and open-source mod manager.': '优雅、强大、开源的模组管理器。',
            'Discover Vortex': '了解 Vortex',
            'Collections tutorials': '合集教程',
            'Learn from the community with tutorials and guides.': '通过教程与指南向社区学习。',
            'Explore': '探索',
            'Remove': '移除',
            'Add': '添加',

            /* 账号区 */
            'Vortex help': 'Vortex 帮助',
            'Install Vortex': '安装 Vortex',
            'Please log in': '请登录',
            'Log in': '登录',
            'Log out': '退出登录',
            'Sign up': '注册',
            'Go premium': '开通会员',
            'Premium features': '会员功能',
            'Notifications': '通知',
            'Mark all as read': '全部标为已读',
            "You're up to date": '已全部读完',
            /* 无障碍标签（取证：aria-label 原值） */
            'Show search': '显示搜索',
            'Open navigation menu': '打开导航菜单',
            'Close navigation menu': '关闭导航菜单',
            'Open profile menu': '打开个人菜单',
            'Breadcrumb navigation': '面包屑导航',
            'Filters panel': '筛选面板',
            'Show Tags': '显示标签',
            'Pagination navigation': '分页导航',
            'Clear game filter': '清除游戏筛选',
            'Go to previous page': '上一页',
            'Go to next page': '下一页',
            'Jump to page': '跳转页码',
            'See All': '查看全部',
            'Title contains': '标题包含',
            'Description contains': '描述包含',
            'Author contains': '作者包含',
            'Uploader contains': '上传者包含',
            'Back': '返回',
            'Games': '游戏',
            'Mods': '模组',
            'Close': '关闭',

            /* 页脚 */
            'NEXUS MODS': 'NEXUS MODS',
            'News': '新闻',
            'Statistics': '统计',
            'Careers': '招聘',
            'About us': '关于我们',
            'DISCOVER': '发现',
            'New mods': '新模组',
            'Popular mods': '热门模组',
            'Trending mods': '趋势模组',
            'All images': '所有图片',
            'Report a bug': '报告缺陷',
            'Unban requests': '解封申请',
            'DMCA': 'DMCA',
            'Manage cookie settings': '管理 Cookie 设置',
            'Discord': 'Discord',
            'Contact us': '联系我们',
            'SUPPORT NEXUS MODS': '支持 NEXUS MODS',
            'Mod faster with premium': '开通会员，下载更快',
            'NETWORK STATS': '站点数据',
            'Members': '会员数',
            'Kudos given': '送出赞许',
            'Page served in': '页面响应耗时',
            'Server info': '服务器信息',
            'Terms of Service': '服务条款',
            'Privacy Policy': '隐私政策',
            'Kudos': '赞许',

            /* ---- 2026-12 顶栏 / 账户菜单 / 通知面板补漏（实页 DOM，2026-12-11）----
             * 旧版页头（rj-* 组件）与新版前端的账户菜单共用这一批文案。图标字体连字
             * （cloud_upload / account_circle / close 之类）不在此列 —— 它们是字形名，
             * 翻了图标就变成文字，站点 ignore 里已按 material-icons 整族跳过。 */
            'Download App': '下载应用',
            'My profile': '我的个人资料',
            'My collections': '我的合集',
            'My media': '我的媒体',
            'My wallet': '我的钱包',
            'Site preferences': '站点偏好设置',
            'Download history': '下载历史',
            'No unread notifications right now': '目前没有未读通知',
            /* 下载状态（文件页 / 文件行；站方固定句，与模组内容无关） */
            "You haven't downloaded this mod yet": '你还没有下载这个模组',
            'You have downloaded this mod': '你已下载这个模组',
            'You have to be logged in to download files': '你需要登录才能下载文件',
            /* 站内 Premium 试用横幅（新版前端页头下方）：
             *   <span class="font-semibold">Try Premium free</span> - unlock faster downloads & 1-click installs
             *   <a class="nxm-button">Start free trial</a>
             * 只翻文案，CTA 落点与按钮一个字节都不动。 */
            '- unlock faster downloads & 1-click installs': '：解锁更快的下载速度与一键安装',
            'Start free trial now': '立即免费试用',
        },

        /* ---------------- 首页 ---------------- */
        home: {
            'Browse the internet\'s best mods': '浏览全网最优秀的模组',
            'Welcome back,': '欢迎回来，',
            'My Games': '我的游戏',
            'My games': '我的游戏',
            'Tracking Centre': '追踪中心',
            'Tracking centre': '追踪中心',
            'Download history': '下载历史',
            'My content': '我的内容',
            'Add game': '添加游戏',
            'Hot Collections': '热门合集',
            'Get fast downloads with premium': '开通会员，下载更快',
            'Try Premium free': '免费试用 Premium',
            'Free Premium': '免费会员',
            'Cash payouts': '现金报酬',
            'Make mods. Earn rewards. Cash payouts': '创作模组，赢取奖励并获得现金报酬',
        },

        /* ---------------- 游戏目录 ---------------- */
        games: {
            'GAME': '游戏',
            'Game': '游戏',
            'GAME GENRE': '游戏类型',
            'Game genre': '游戏类型',
            'Game genre search': '搜索游戏类型',
            'Search game': '搜索游戏',
            'Show games': '显示游戏',
            'Choose from': '可供选择',
            'games': '款游戏',
            'to mod': '以便修改',
            'Affiliate link': '联盟链接',
            'Get games to mod, cheaper.': '更便宜地购买可添加模组的游戏。',
            'Discover offers': '探索优惠',
            'Vortex Support': 'Vortex 支持',
            'VORTEX SUPPORT': 'Vortex 支持',
            'No. of mods': '模组数',
            'No. of collections': '合集数',
            'Action': '动作',
            'Adventure': '冒险',
            'ARPG': '动作角色扮演',
            'Dungeon crawl': '地牢探索',
            'Fighting': '格斗',
            'FPS': '第一人称射击',
            'Hack and Slash': '砍杀',
            'Horror': '恐怖',
            'Indie': '独立游戏',
            'Metroidvania': '银河恶魔城',
            'MMORPG': '大型多人在线角色扮演',
            'Music': '音乐',
            'Platformer': '平台跳跃',
            'Puzzle': '解谜',
            'Racing': '赛车',
            'Roguelike': '肉鸽',
            'RPG': '角色扮演',
            'Sandbox': '沙盒',
            'Simulation': '模拟',
            'Space sim': '太空模拟',
            'Sports': '体育',
            'Stealth': '潜行',
            'Strategy': '策略',
            'Survival': '生存',
            'Third-Person Shooter': '第三人称射击',
            'Visual Novel': '视觉小说',
            'VR': 'VR',
        },

        /* ---------------- 游戏主页 /games/<game> ---------------- */
        game: {
            'No. of endorsements': '认可数',
            'Mods filter': '模组筛选',
            'Media filter': '媒体筛选',
        },

        /* ---------------- 合集列表与详情 ---------------- */
        collection: {
            'All collections': '所有合集',
            'Hide filters': '收起筛选',
            'Show filters': '展开筛选',
            'Game': '游戏',
            'Search game': '搜索游戏',
            'Show games': '显示游戏',
            'Game version': '游戏版本',
            'Category': '分类',
            'Essentials': '必备',
            'Miscellaneous': '杂项',
            'Themed': '主题',
            'Badge': '徽章',
            'Official': '官方',
            'Top Pick': '精选',
            'Included Mods': '包含的模组',
            'Collection': '合集',
            'Wabbajack list': 'Wabbajack 列表',
            'Tags': '标签',
            'Adult Content': '成人内容',
            'Hide adult content': '隐藏成人内容',
            'Highest rated': '评分最高',
            'Collections per page': '每页合集数',

            /* ---------------- 合集页头部（v1.0.12） ----------------
             * 实机 DOM（2026-12 抓取 /games/skyrimspecialedition/collections）：
             *   <h1 …><span class="line-clamp-2 break-words">Skyrim Special Edition collections</span></h1>
             *   <h3 class="text-body-lg text-neutral-subdued"><span>Install hundreds of mods with the click of a button. </span>
             *     <a class="nxm-link …" href="https://modding.wiki/en/nexusmods/collections/about">Learn more about collections</a><span>.</span></h3>
             * 游戏名是插值：h1 只换「 collections」后缀（scoped 规则），游戏名一个字节不动。 */
            'Install hundreds of mods with the click of a button.': '一键安装数百个模组。',
            'Learn more about collections': '了解合集的运作方式',
            /* 合集徽章（站点官方标注，实测 <p class="… bg-info-weak …"><svg/><span>Easy install</span></p>） */
            'Easy install': '一键安装',
            'Highly reliable setup and install.': '安装与配置高度可靠。',
        },

        /* ---------------- 图片与视频列表 ---------------- */
        media: {
            'Hide filters': '收起筛选',
            'Show filters': '展开筛选',
            'Category': '分类',
            'Aesthetics': '美学',
            'Combat': '战斗',
            'Funny': '搞笑',
            'Misc': '杂项',
            'Narrative': '叙事',
            'Poses': '姿势',
            'Content options': '内容选项',
            'Sort direction': '排序方向',
            'Media per page': '每页媒体数',
            'Recently added': '最近添加',
            'General': '综合',
            'Personal Showcase': '个人展示',
            'Interview': '访谈',
            'Review': '评测',
            'Story Driven': '剧情向',
        },

        /* ---------------- 新闻 ---------------- */
        news: {
            'News & Updates': '新闻与动态',
            'Jump': '跳转',
            '24 hrs': '24 小时',
            '7 days': '7 天',
            '14 days': '14 天',
            '30 days': '30 天',
            '1 year': '1 年',
            'Range...': '自选范围…',
            'From': '起始日期',
            'To': '截止日期',
            'Recent': '最近',
            'Title': '标题',
            'Author': '作者',
            'Last Comment': '最新评论',
            'Learn more': '了解更多',
            'Competition': '竞赛',
            'Feature': '专题',
            'Site News': '站点新闻',
            'Mod News': '模组新闻',
        },

        /* ---------------- Help Center / API Docs ---------------- */
        support: {
            'Search the knowledge base': '搜索知识库',
            'Policies and Guidelines': '政策与指南',
            'Frequently Asked Questions': '常见问题',
            'Account Settings': '账号设置',
            'Website Features': '网站功能',
            'Overview': '概览',
            'collections': '合集',
            'mod-bugs': '模组缺陷',
            'mod-files': '模组文件',
            'mods': '模组',
            'vortex': 'Vortex',
            'Download': '下载',
            'Legacy APIs': '旧版 API',
            'API Stability': 'API 稳定性',
            'Upcoming Changes': '即将变更',
            'Request samples': '请求示例',
            'Response samples': '响应示例',
            'Responses': '响应',
            'PATH PARAMETERS': '路径参数',
            'QUERY PARAMETERS': '查询参数',
            'REQUEST BODY SCHEMA:': '请求正文架构：',
            'Content type': '内容类型',
            'Copy': '复制',
            'Expand all': '全部展开',
            'Collapse all': '全部折叠',
            'AUTHORIZATIONS:': '授权：',
            'I want to': '我想要',
            'upload a mod': '上传模组',
            /* ---------------- Help Center 首页栏目说明（v1.0.13） ----------------
             * 实机 DOM（2026-12 无登录抓取 https://help.nexusmods.com/，Help Scout 模板）：
             *   <a class="category" id="category-10" href="/category/10-policies-and-guidelines">
             *     <h3>Policies and Guidelines</h3>
             *     <p>Important documents regarding the use of Nexus Mods services.</p>
             *     <p class="article-count"><span class="notranslate">16</span> articles</p>
             *   </a>
             * 四张卡片里只有前两张带说明段（后两张 H3 之后直接是计数）。这两句是**栏目卡片专属**的
             * 固定文案，不放进页面级 support 词库：帮助文章正文里恰好写同样的句子时必须保持原文，
             * 因此改写为 `a.category p` 的 scoped 规则（见文件末尾，与 .article-count / #noResults 相邻）。
             * 栏目标题（Policies and Guidelines 等）仍在本词库里。 */
        },

        /* ---------------- Nexus Mods Forums ---------------- */
        forums: {
            'Nexus Mods Hub': 'Nexus Mods 中心',
            'Existing user? Sign In': '已有账号？登录',
            'Topics': '主题',
            'Everywhere': '全站',
            'Community Activity': '社区动态',
            'Site Updates': '网站更新',
            'Projects': '项目',
            'Site Support': '站点支持',
            'Vortex Support': 'Vortex 支持',
            'Mod Troubleshooting': '模组故障排查',
            'Mod Ideas': '模组创意',
            'Modding Academy': '模组制作学院',
            'Articles and Guides': '文章与指南',
            'Newbies': '新人专区',
            'General Chat': '综合聊天',
            'Gaming': '游戏讨论',
            'Hardware and software discussion': '硬件与软件讨论',
            'Off-Topic': '闲聊',
            'Formal Warnings, Bans and Takedowns': '正式警告、封禁与下架',
            'Nexus Mods app': 'Nexus Mods 应用',
        },
        /* ---------------- 模组浏览页 /games/<game>/mods ---------------- */
        browse: {
            'Home': '首页',
            'Browse the internet\'s best mods': '浏览全网最优秀的模组',
            'Hide filters': '收起筛选',
            'Show filters': '展开筛选',
            'Category': '分类',
            'Tags': '标签',
            'Search parameters': '搜索参数',
            'Language support': '语言支持',
            'Content options': '内容选项',
            'File size': '文件大小',
            'to': '至',
            'CATEGORY': '分类',
            'TAGS': '标签',
            'Includes': '包含',
            'Excludes': '排除',
            'SEARCH PARAMETERS': '搜索参数',
            'Title': '标题',
            'Description': '描述',
            'Author': '作者',
            'Uploader': '上传者',
            'Apply': '应用',
            'LANGUAGE SUPPORT': '语言支持',
            'Hide translations': '隐藏翻译',
            'CONTENT OPTIONS': '内容选项',
            'Hide adult content': '隐藏成人内容',
            'Show only adult content': '仅显示成人内容',
            'Supported by Vortex': '支持 Vortex',
            'Show only updated mods': '仅显示已更新模组',
            'FILE SIZE': '文件大小',
            'No min': '无下限',
            'No max': '无上限',
            'DOWNLOADS': '下载量',
            'ENDORSEMENTS': '认可数',
            'Sort': '排序',
            'Previous page': '上一页',
            'Next page': '下一页',
            'Go': '跳转',
            'Make mods.': '创作模组。',
            'Earn rewards.': '赚取奖励。',
            'Learn More': '了解更多',
            'Endorsements': '认可数',
            'Downloads': '下载量',
            'Start free trial': '免费试用',
            'Display': '显示',
            /* v1.0.16：筛选面板标签组的单数写法（实页两种写法都出现过，见 scoped 规则的 Includes/Excludes） */
            'Include': '包含',
            'Exclude': '排除',

            /* 语言枚举 */
            'Afrikaans': '南非荷兰语',
            'Arabic': '阿拉伯语',
            'Czech': '捷克语',
            'Dutch': '荷兰语',
            'English': '英语',
            'French': '法语',
            'German': '德语',
            'Hungarian': '匈牙利语',
            'Indonesian': '印尼语',
            'Italian': '意大利语',
            'Japanese': '日语',
            'Korean': '韩语',
            'Polish': '波兰语',
            'Portuguese (Brazil)': '葡萄牙语（巴西）',
            'Portuguese (Portugal)': '葡萄牙语（葡萄牙）',
            'Russian': '俄语',
            'Simplified Chinese': '简体中文',
            'Spanish (Latin America)': '西班牙语（拉美）',
            'Spanish (Spain)': '西班牙语（西班牙）',
            'Traditional Chinese': '繁体中文',
            'Turkish': '土耳其语',
            'Ukrainian': '乌克兰语',
            'Vietnamese': '越南语',

            /* 分类枚举（Skyrim SE 全量；分类名跨游戏统一） */
            'Alchemy': '炼金',
            'Animation': '动画',
            'Armour': '护甲',
            'Armour - Shields': '护甲 - 盾牌',
            'Audio': '音频',
            'Body, Face, and Hair': '身体、面部与头发',
            'Bug Fixes': '缺陷修复',
            'Buildings': '建筑',
            'Cheats and God items': '作弊与神级物品',
            'Cities, Towns, Villages, and Hamlets': '城市、城镇、村庄与村落',
            'Clothing and Accessories': '服装与饰品',
            'Collectables, Treasure Hunts, and Puzzles': '收集品、寻宝与解谜',
            'Combat': '战斗',
            'Crafting': '制作',
            'Creatures and Mounts': '生物与坐骑',
            'Dungeons': '地牢',
            'Environmental': '环境',
            'Followers & Companions': '随从与同伴',
            'Followers & Companions - Creatures': '随从与同伴 - 生物',
            'Gameplay': '玩法',
            'Guilds/Factions': '公会 / 派系',
            'Immersion': '沉浸感',
            'Items and Objects - Player': '物品与物件 - 玩家',
            'Items and Objects - World': '物品与物件 - 世界',
            'Locations - New': '地点 - 新增',
            'Locations - Vanilla': '地点 - 原版',
            'Magic - Gameplay': '魔法 - 玩法',
            'Magic - Spells & Enchantments': '魔法 - 法术与附魔',
            'Miscellaneous': '杂项',
            'Modders Resources': '模组作者资源',
            'Models and Textures': '模型与贴图',
            'NPC': 'NPC',
            'Overhauls': '大修',
            'Patches': '补丁',
            'Player homes': '玩家住宅',
            'Presets - ENB and ReShade': '预设 - ENB 与 ReShade',
            'Quests and Adventures': '任务与冒险',
            'Races, Classes, and Birthsigns': '种族、职业与星座',
            'Save Games': '存档',
            'Shouts': '龙吼',
            'Skills and Leveling': '技能与升级',
            'Stealth': '潜行',
            'User Interface': '用户界面',
            'Utilities': '实用工具',
            'Visuals and Graphics': '视觉与画面',
            'VR': 'VR',
            'Weapons': '武器',
            'Weapons and Armour': '武器与护甲',
        },

        /* ---------------- 模组详情页 ---------------- */
        mod: {
            'Details': '详情',
            'Exclusive media content and more': '独家媒体内容及更多',
            'File information': '文件信息',
            'Credits and distribution permission': '致谢与分发许可',
            'Author notes': '作者说明',
            'File credits': '文件鸣谢',
            'Donation Points system': '捐赠点数系统',
            'See who endorsed this mod': '查看认可此模组的用户',
            'Link a new video': '关联新视频',
            'Tracking': '追踪',
            'Endorse': '认可',
            'Vote': '投票',
            'Endorsements': '认可数',
            'Unique DLs': '独立下载',
            'Total DLs': '总下载',
            'Total views': '总浏览',
            'Version': '版本',
            'Download:': '下载：',
            'Last updated': '最后更新',
            'Original upload': '原始上传',
            'Created by': '作者',
            'Uploaded by': '上传者',
            'Virus scan': '病毒扫描',
            'Safe to use': '可安全使用',
            'Tags for this mod': '本模组标签',
            'View more...': '查看更多…',
            'DESCRIPTION': '描述',
            'FILES': '文件',
            'ARTICLES': '文章',
            'POSTS': '帖子',
            'LOGS': '日志',
            'STATS': '统计',
            'About this mod': '关于本模组',
            'Share': '分享',
            'Requirements': '前置要求',
            'Permissions and credits': '权限与致谢',
            'Translations': '翻译',
            'Mirrors': '镜像',
            'Donations': '赞助',
            'Mods using this mod': '使用此模组的模组',
            'Collections containing this mod': '包含此模组的合集',
            'Mod options': '模组选项',
            'Report abuse': '举报滥用',
            'Adult content': '成人内容',
            'This mod is not supported on older versions': '此模组不支持旧版本',
            'LEARN MORE': '了解更多',

            /* ---------------- FILES 标签页（v1.0.12） ----------------
             * 实机 DOM（2026-12 抓取 /skyrimspecialedition/mods/266?tab=files）：
             *   <div id="mod_files" class="container tab-files …">
             *     <div id="file-container-main-files" class="tabbed-section tabbed-block files-tabs">
             *       <div class="file-category-header"><h2>Main files</h2></div>
             *       <dl class="accordion"><dt class="file-expander-header" data-name="…">
             *         <div><div class="result safe">…</div>
             *           <p>Unofficial Skyrim Special Edition Patch</p>      ← 文件名（UGC，见 ignore）
             *           <div class="file-download-stats"><ul class="stats">
             *             <li class="stat-uploaddate"><div class="statitem">
             *               <div class="titlestat">Date uploaded</div><div class="stat">…
             * 分段标题、文件动作、下载方式、元数据标签全部只走 scoped 规则（见文件末尾），
             * 不进页词库：文件名/描述正文里恰好叫 "Manual download" 的串必须保持原文。 */
            /* 新前端（/games/<game>/mods/<id>）的 AI 声明标签，取自站点公开 i18n 词表
             * （aiUsages.generated / assisted / media）；样例模组未触发该声明，DOM 位置未验证，
             * 因此只放进 mod 页词库，不做全局替换。 */
            'AI-Generated': 'AI 生成',
            'AI Assisted': 'AI 辅助',
            'AI Media': 'AI 媒体',

            /* ---------------- 旧详情页动作、面包屑与举报（v1.0.15，真实 DOM） ----------------
             * 真实 DOM 由协调者取回（/helldivers2/mods/10652?tab=posts）：
             *   #action-media .drop-down .btn .flex-label                 → Add media
             *   ul.modactions a.toggle-track-mod .flex-label              → Track
             *   ul.modtabs > li.mod-page-tab-* > a > span.tab-label        → Description/Files/Posts/Bugs/Logs/Stats
             *   .sideitems.side-tags .sideitem a.popup-btn-ajax           → Tag this mod
             * 标签页计数在相邻节点，数字一位不动；具体弹窗（Report a mod 选项）在末尾
             * scoped 规则里按 role=dialog 定域。 */
            'Add media': '添加媒体',
            'Track': '追踪',
            'Manual': '手动',
            'Add images': '添加图片',
            'Tag this mod': '为此模组添加标签',
            'Description': '描述',
            'Files': '文件',
            'Posts': '帖子',
            'Bugs': '缺陷',
            'Logs': '日志',
            'Stats': '统计',
            'Changelogs': '更新日志',
            'Report Abuse': '举报滥用',
            'Report a mod': '举报模组',
            /* 面包屑末段是分类名（旧页 /helldivers2/mods/10652 实测 User Interface）：
             * 分类词表只在分类容器里生效，详情页面包屑这里补一条精确词条。 */
            'User Interface': '用户界面',
        },

        /* ---------------- 账号页 users.nexusmods.com ---------------- */
        account: {
            'Email': '邮箱',
            'Email or Username': '邮箱或用户名',
            'Forgot your Password?': '忘记密码？',
            'Need an account?': '还没有账号？',
            'Register here': '在此注册',
            'Password': '密码',
            'Forgot password?': '忘记密码？',
            'Remember me': '记住我',
            'Account settings': '账号设置',
            'Profile': '个人资料',
            'Preferences': '偏好设置',
            'Security': '安全',
            'Change password': '修改密码',
            'Save changes': '保存更改',
            'Cancel': '取消',
            'Submit': '提交',
        },
    },

    patterns: [
        // "122,730 results"
        [/^([\d,]+) results$/, '共 $1 条结果'],
        /* 评论计数（"13 comments" / "Posts: N comment(s)"）、"N kudos" 与
         * "+N mods from this author" 都**不进**全页 patterns：这些形状作者在正文里也写得出。
         * 它们只出现在已取证的评论区与作者行 UI 里，见文件末尾的 scoped 规则。 */
        // "Endorsements 479,848"（两个文本节点粘连的情形）
        [/^Endorsements\s+([\d,]+)$/, '认可数 $1'],
        [/^Downloads\s+([\d,]+)$/, '下载量 $1'],
        [/^Unique DLs\s+([\d,]+)$/, '独立下载 $1'],
        [/^Total DLs\s+([\d,]+)$/, '总下载 $1'],
        [/^Total views\s+([\d,]+)$/, '总浏览 $1'],
        // "Version 4.3.9c"
        [/^Version\s+([\w.\-]+)$/, '版本 $1'],
        // "Go to page 6137"
        [/^Go to page (\d+)$/, '第 $1 页'],
        // "Endorsements 0" / "Kudos 4,442,644"
        [/^Kudos\s+([\d,]+)$/, '赞许 $1'],
        // "Members 79,608,318"
        [/^Members\s+([\d,]+)$/, '会员数 $1'],
        // "Mods 962,292"
        [/^Mods\s+([\d,]+)$/, '模组数 $1'],
        // "Translations language 14 languages"
        [/^language (\d+) languages$/, '$1 种语言'],
        // "Mods using this mod (1829)"
        [/^Mods using this mod \((\d+)\)$/, '使用此模组的模组（$1）'],
        // "Skyrim Special Edition mods"（游戏名保留，仅换词序示意；不匹配具体游戏名，故只处理通用后缀）
        // "36 minutes ago 20 Oct 2026" 之类由下方相对时间与日期规则分别命中

        // 相对时间
        [/^just now$/i, '刚刚'],
        [/^(\d+)\s*second(s)? ago$/i, '$1 秒前'],
        [/^(\d+)\s*minute(s)? ago$/i, '$1 分钟前'],
        [/^(\d+)\s*hour(s)? ago$/i, '$1 小时前'],
        [/^(\d+)\s*day(s)? ago$/i, '$1 天前'],
        [/^(\d+)\s*week(s)? ago$/i, '$1 周前'],
        [/^(\d+)\s*month(s)? ago$/i, '$1 个月前'],
        [/^(\d+)\s*year(s)? ago$/i, '$1 年前'],

        [/^(.+) \(([\d,]+)\)$/, nxCountedLabel],
        [/^([\d,]+) items$/, '每页 $1 项'],
        [/^Screenshot Community Event #(\d+)$/, '截图社区活动 #$1'],
        // "20 Oct 2026"
        [/^(\d{1,2}) ([A-Z][a-z]{2}) (\d{4})$/, (all, d, mon, y) => {
            const m = nxMonth(mon);
            return m ? y + '年' + m + '月' + parseInt(d, 10) + '日' : all;
        }],
        // "06 September 2026, 6:22AM"
        [/^(\d{1,2}) ([A-Z][a-z]+) (\d{4}), (\d{1,2}):(\d{2})\s*(AM|PM)$/, (all, d, mon, y, hh, mm, ap) => {
            const m = nxMonth(mon);
            if (!m) return all;
            let h = parseInt(hh, 10) % 12;
            if (ap.toUpperCase() === 'PM') h += 12;
            return y + '年' + m + '月' + parseInt(d, 10) + '日 ' + (h < 10 ? '0' + h : h) + ':' + mm;
        }],
        // Dynamic UI labels preserve the numeric value and game name.
        [/^Served in ([\d.]+|--)s$/, '服务器响应耗时 $1 秒'],
        [/^Bookmark (.+)$/, '收藏 $1'],
    ],

    /* 页型上下文规则：引擎按 rule.selector 判定「当前文本节点是不是在这个固定 UI 子树里」，
     * 命中才翻，出了上下文一律不动。这样恰好叫 Vehicles / 28 Days / 20 Items 的
     * mod 标题、作者名、描述不会因为新增词条被牵连。pages 限定页型，避免溢出到 mod 详情页。 */
    scoped: [
        {
            pages: ['browse'],
            selector: '[data-e2eid="category-filter"], [data-e2eid="mod-tile-category"]',
            dict: Object.assign({}, NX_BROWSE_CATEGORY_ZH, NX_CATEGORY_VOCAB),
            patterns: [[/^(.+) \(([\d,]+)\)$/, nxCategoryCounted]],
        },
        {
            /* 语言筛选组：容器是 browse 页 Language 折叠块，内部一组 checkbox 标签。
             * 只在容器里翻；模组描述里写的 "Thai" / "Hebrew" 不在容器内，保持原文。 */
            pages: ['browse'],
            selector: '[data-e2eid="language-filter"], [data-e2eid^="checkbox-filter-language"], [class*="group/checkbox"]',
            dict: NX_LANGUAGE_VOCAB,
            patterns: [[/^(.+) \(([\d,]+)\)$/, nxCategoryCounted]],
        },
        {
            /* 排序下拉：HeadlessUI Listbox 的 portal 挂在 body 上（id 前缀 headlessui-listbox-options），
             * 首次打开与关闭后重开都是同一个 portal，规则跟着 DOM 走，不依赖菜单状态。 */
            pages: ['browse'],
            selector: '[id^="headlessui-listbox-options"], [role="listbox"]',
            dict: NX_SORT_VOCAB,
            exclude: '[data-e2eid^="remove-filter-"]',
        },
        {
            /* ---- 排序 / 显示密度控件的**当前值**（v1.0.16，登录态实页取证）----
             * 取证：docs/evidence/nexus-v116-probe.md §2（真实 DOM）：
             *   <button aria-label="排序依据" data-e2eid="select-sort-by" id="headlessui-listbox-button-_r_c2_"
             *           aria-haspopup="listbox"><span class="text-body-lg sm:text-body-md grow truncate text-left">
             *     Last Updated</span>…</button>
             * 触发按钮**不在** [id^="headlessui-listbox-options"] 面板里（面板只在展开时挂出），
             * 所以 v1.0.15 的两条 listbox 规则盖不到按钮上的当前值，一直显示英文。
             * 锚点取站点自己的 data-e2eid（select-sort-by / select-sort-direction / select-display）：
             * 它们是站方固定控件标识、不是文案，汉化不改写属性值，重扫不失配。
             * 词表 = 排序枚举（NX_SORT_VOCAB）+ 显示密度枚举；正文与卡片不在这些控件里。 */
            pages: 'all',
            selector: '[data-e2eid="select-sort-by"], [data-e2eid="select-sort-direction"], ' +
                '[data-e2eid="select-display"]',
            dict: Object.assign({ 'Standard': '标准', 'Compact': '紧凑', 'List': '列表' }, NX_SORT_VOCAB),
        },
        {
            pages: ['browse'],
            selector: '[id^="headlessui-popover-panel"]',
            dict: {
                'All time': '所有时间',
                'From': '起始日期',
                'To': '截止日期',
                'From date': '起始日期',
                'To date': '截止日期',
                'Go': '跳转',
            },
            patterns: NX_TIME_OPTION_PATTERNS,
        },
        {
            pages: ['browse'],
            selector: '[class~="group/select"]',
            dict: { 'All time': '所有时间' },
            patterns: NX_TIME_OPTION_PATTERNS,
        },
        {
            pages: ['browse'],
            selector: '[data-e2eid^="remove-filter-"], [data-e2eid="remove-all-filters"]',
            /* v1.0.16：已选标签 chip 显示的就是上面那批策展标签名，因此把 NX_TAG_VOCAB 并进来
             * （只精确命中文档化的 15 条；chip 里的用户输入仍由上面的 rawPatterns 逐字节保留）。 */
            dict: Object.assign({ 'Clear all': '全部清除', 'Remove filter for': '移除筛选' }, NX_TAG_VOCAB),
            patterns: [[/^Time range: (.+)$/, nxTimeRangeChip]],
            // "Title: <用户输入>"：按原始文本匹配，冒号后的值一位不动
            rawPatterns: [[/^(Title|Description|Author|Uploader): ([\s\S]*)$/, nxSearchChipLabel]],
        },
        {
            /* 页大小下拉里的固定营销说明（实机三节点拆分，见取证文件的 md:hidden 块）：
             *   <div class="mt-4 md:hidden"><p><span>View more results … with </span><a>premium</a><span>.</span></p></div>
             * 选择器钉在 md:hidden 营销块上，mod 标题/描述里的同串不受影响。 */
            pages: ['browse'],
            selector: '[id^="headlessui-listbox-options"] div[class~="md:hidden"][class~="mt-4"]',
            rawPatterns: [
                [/^View more results for mods, collections and media with\s*$/, '查看更多模组、合集与媒体结果，需升级为 '],
                [/^premium$/, '高级会员'],
                [/^\.$/, '。'],
            ],
        },
        {
            /* 桌面版营销块：同一个页大小面板里的 `md:block` 分支（窄屏看到的是上面的 md:hidden 块，
             * ≥md 看到的是这块）。实机 DOM（2026-12，独立 Chromium + 旧 dist 对照）：
             *   <div class="mt-1.5 hidden … md:block">
             *     <p class="text-heading-xs"><span>Learn more</span><span class="block text-premium-strong">with premium</span></p>
             *     <p class="text-body-sm …">Browse more results for mods, collections and media everywhere.</p>
             *   </div>
             * 旧版本只钉了 md:hidden 块，桌面实测这两行仍是英文，故按同一面板的 md:block 子树补一条；
             * 选择器钉在营销块本身，mod 摘要/描述里的同串（含整句）不受影响。 */
            pages: ['browse'],
            selector: '[id^="headlessui-listbox-options"] div[class~="md:block"]',
            dict: {
                /* v1.0.15 的旧字面（保留兼容） */
                'Learn more': '了解更多',
                'with premium': '高级会员权益',
                'Browse more results for mods, collections and media everywhere.': '随处浏览更多模组、合集与媒体结果。',
                /* v1.0.16 实页真实字面（docs/evidence/nexus-v116-probe.md §3）：
                 *   <p><span>Get more</span><span class="block text-premium-strong">with Premium</span></p>
                 *   <p>View more results for mods,<br> collections and media everywhere.</p>
                 *   <a href="https://www.nexusmods.com/premium"><span>Go Premium</span></a>
                 * 「Get more」与「with Premium」是两个 span；说明句被 <br> 拆成两个文本节点，
                 * 逐节点精确登记（引擎按归一化文本查表，前后空白由引擎原样补回）；
                 * Go Premium 只改 span 文本，<a> 元素与 /premium 落点一位不动。 */
                'Get more': '获取更多',
                'with Premium': '高级会员权益',
                'Go Premium': '开通会员',
                'View more results for mods,': '随处查看更多模组、',
                'collections and media everywhere.': '合集与媒体结果。',
            },
        },
        {
            /* 页大小控件（实机 browse 页 `[data-e2eid="select-mods-per-page"]` + 它的
             * `[id^="headlessui-listbox-options"]` 面板）。本轮新增的大小写/单数扩展只在这里生效；
             * 全局仍保留 HEAD 的小写 `20 items` 词条行为（collections / media / news 旧前端走那条）。 */
            pages: ['browse'],
            selector: '[class~="group/select"], [id^="headlessui-listbox-options"]',
            patterns: [[/^([\d,]+)\s+items?$/i, '每页 $1 项']],
        },
        {
            /* 站点级会员横幅（实机 `p.text-body-md.text-neutral-moderate.min-w-0`）：
             * 粗体 span 与尾部说明各是一个文本节点，只在横幅容器内翻译。
             * 普通正文/标题里恰好写 "Try Premium free" 时不翻（见 jsdom 负向用例）。 */
            pages: 'all',
            selector: 'p[class~="min-w-0"][class~="text-neutral-moderate"]',
            dict: { 'Try Premium free': '免费试用 Premium' },
            patterns: [[/^([-\u2013\u2014])?\s*unlock faster downloads\s*&\s*1-click installs$/i, nxPremiumBannerTail]],
        },
        {
            // 页头 "7 Days To Die mods"：只换固定后缀，游戏名一个字节都不动
            pages: ['browse'],
            selector: 'h1',
            patterns: [[/^(.+?) mods$/, '$1 模组']],
        },
        {
            /* 页头 GAMES 门户（portal 挂 body，id 前缀 headlessui-popover-panel）：
             * 容器本身带 data-e2eid="games-sub-nav"。只放行该容器，游戏名 <img alt> /
             * <span>7 Days To Die</span> 仍在 ignore 的 [href*="/games/"] 保护里不被翻。 */
            pages: 'all',
            // 后代选择器写全：每个文本节点先匹配到 <li>，再向上确认真在门户容器里
            selector: '[data-e2eid="games-sub-nav"], [data-e2eid="games-sub-nav"] li',
            // 门户里的链接 href 也在 /games/ 族里、被全局 ignore 整族保护：只在这里放行
            allow: '[data-e2eid="games-sub-nav"] a[href*="/mods"]:not([href*="/mods/"]), ' +
                '[data-e2eid="games-sub-nav"] a[href$="/games"], ' +
                '[data-e2eid="games-sub-nav"] a[href*="/collections"], ' +
                '[data-e2eid="games-sub-nav"] a[href*="/images"], ' +
                '[data-e2eid="games-sub-nav"] a[href*="/videos"], ' +
                '[data-e2eid="games-sub-nav"] a[href*="/tracked"], ' +
                '[data-e2eid="games-sub-nav"] a[href*="/premium"], ' +
                '[data-e2eid="games-sub-nav"] a[href*="/account"], ' +
                '[data-e2eid="games-sub-nav"] a[href*="users.nexusmods.com"]',
            dict: NX_NAV_VOCAB,
            patterns: [[/^(.+) \(([\d,]+)\)$/, nxNavCounted]],
        },
        {
            /* 页脚：<footer aria-label="Desktop footer">。All mods / New mods / Popular mods /
             * Trending mods / All images 的 href 是 /games/<当前游戏>/mods…，被全局 ignore 挡下。
             * 这里只放行页脚内部；页脚外的同名游戏链接（导航里指向真实游戏）不受影响。 */
            pages: 'all',
            selector: 'footer[aria-label="Desktop footer"] a, footer[aria-label="Desktop footer"] summary',
            allow: 'footer[aria-label="Desktop footer"] a[href*="/mods"]:not([href*="/mods/"]), ' +
                'footer[aria-label="Desktop footer"] a[href$="/games"], ' +
                'footer[aria-label="Desktop footer"] a[href*="/collections"], ' +
                'footer[aria-label="Desktop footer"] a[href*="/images"], ' +
                'footer[aria-label="Desktop footer"] a[href*="/videos"], ' +
                'footer[aria-label="Desktop footer"] a[href*="/news"]',
            dict: NX_NAV_VOCAB,
            patterns: [[/^(.+) \(([\d,]+)\)$/, nxNavCounted]],
        },
        {
            /* 无障碍「跳到主要内容」链接（键盘 Tab 的第一个焦点，平时 opacity-0，聚焦后可见）。
             * 实机 2026-12 Skyrim SE 浏览页，在新前端页头里：
             *   <header …><a href="#mainContent" class="… focus:opacity-100 …">Skip to content</a>…
             * 选择器钉在 header 里的 a[href="#mainContent"] 上（不是全站任意锚点）：
             * 站点正文、模组描述里恰好写同名文案的链接或文本一个字节都不动。
             * 两种原文写法都登记：Nexus 用 Skip to content，mod.io 文档站（另一站）用
             * Skip to main content，这里一并兜住，避免同形漏译。 */
            pages: 'all',
            selector: 'header a[href="#mainContent"]',
            dict: {
                'Skip to content': '跳到主要内容',
                'Skip to main content': '跳到主要内容',
            },
        },
        /* ---------------- 旧文件页 FILES 分段与动作（v1.0.12） ----------------
         * 实机 DOM（见 docs/evidence/nexus-files-collections-2026-12.md）：
         *   <div class="file-category-header"><h2>Main files</h2></div>
         * 分段标题（Main files / Update files / Optional files / Old files /
         * Miscellaneous files / Archived files / Deleted files）只在 #mod_files 里翻，
         * 别的页面、mod 标题、描述正文里的同串一个字节都不动。 */
        {
            pages: ['mod'],
            selector: '#mod_files .file-category-header h2',
            dict: {
                'Main files': '主文件',
                'Update files': '更新文件',
                'Optional files': '可选文件',
                'Old files': '旧版文件',
                'Miscellaneous files': '杂项文件',
                'Archived files': '归档文件',
                'Deleted files': '已删除文件',
            },
        },
        {
            /* 文件卡片的元数据标签：<div class="titlestat">Date uploaded</div> 等。
             * 只在 .file-download-stats 里翻；文件名（dt > div > p）与描述正文里的同串不受影响。 */
            pages: ['mod'],
            selector: '#mod_files .file-download-stats .titlestat',
            dict: {
                'Date uploaded': '上传日期',
                'File size': '文件大小',
            },
        },
        {
            /* 文件卡片动作：<a class="btn-ajax-manifest">Preview file contents</a>、
             * <a href="…&version_history=850248">Version history</a>、<a>File archive</a>。
             * Version history 在渲染上常被拆成 "Version" + " history" 两个文本节点，
             * "Version" 由 mod 词库翻，尾部节点用 rawPatterns（按原始文本、保留前导空白）补齐。 */
            pages: ['mod'],
            selector: '#mod_files a',
            dict: {
                'Preview file contents': '预览文件内容',
                'Version history': '版本历史',
                'File archive': '文件归档',
            },
            /* 拆节点时尾部是 " history"（带前导空格）：中文不留这个空格，直接接成「版本历史」 */
            rawPatterns: [[/^\s+history$/, '历史']],
        },
        {
            /* 下载方式弹层是一方自定义元素 <mod-download-modal>（服务端渲染时就存在，默认收起）。
             * 两个按钮的文字只在该元素内部翻。 */
            pages: ['mod'],
            selector: 'mod-download-modal',
            dict: {
                'Mod manager download': '模组管理器下载',
                'Manual download': '手动下载',
            },
        },
        /* ---------------- 合集页头部与徽章（v1.0.12） ----------------
         * <h1><span>Skyrim Special Edition collections</span></h1>：游戏名是插值，只换后缀。
         * <h3 class="text-body-lg text-neutral-subdued">…</h3>：一行固定说明 + 内联链接。 */
        {
            pages: ['collection'],
            selector: 'h1',
            /* 「All collections」是列表页自己的固定标题，先用词条精确命中；
             * 其余 "<游戏名> collections" 才走后缀规则，游戏名一个字节都不动。 */
            dict: { 'All collections': '所有合集' },
            patterns: [[/^(.+?) collections$/, '$1 合集']],
        },
        {
            pages: ['collection'],
            selector: 'h3[class*="text-body-lg"]',
            /* 内联链接 href 含 /collections/，命中全局 ignore 的整族保护：只在这里放行 h3 自身。 */
            allow: 'h3[class*="text-body-lg"]',
            dict: {
                'Install hundreds of mods with the click of a button.': '一键安装数百个模组。',
                'Learn more about collections': '了解合集的运作方式',
            },
        },
        {
            /* 官方合集徽章。v1.0.13 的规则只有 `p[class*="bg-info-weak"]`、没有 allow：徽章所在的
             * 合集卡片是 <a class="relative block" href="/games/<game>/collections/<slug>">，
             * 命中全局 ignore 的 `[href*="/collections/"]` 整族保护，因此徽章文字一直没翻到
             * （协调者用 bsk 的 `p.bg-info-weak` 与 `a:has(p.bg-info-weak)` 双重确认实机仍是英文）。
             * 实机 2026-12（原样）：
             *   <a class="relative block" href="https://www.nexusmods.com/games/skyrimspecialedition/collections/<slug>">
             *     <p class="… bg-info-weak … text-info-50 … rounded-b-xs"><span class="px-0.5 leading-5">Easy install</span></p>
             * 选择器与 allow 都只钉在这个徽章 <p> 上：allow 让徽章文字穿过合集链接的 ignore，
             * 同一张卡片的标题/作者/描述（硬 UGC 与卡片锚点）一个字节都不动。
             * bg-info-weak + text-info-50 是徽章底色与文字的固定组合，且只在合集页生效。 */
            pages: ['collection'],
            selector: 'p.bg-info-weak.text-info-50',
            allow: 'p.bg-info-weak.text-info-50',
            dict: {
                'Easy install': '一键安装',
                'Top pick': '精选',
                'Top Pick': '精选',
                'Highly reliable setup and install.': '安装与配置高度可靠。',
            },
        },
        {
            /* 徽章悬停提示：实机 2026-12（协调者 bsk 真悬停，Skyrim SE 合集页）
             *   <div id="_r_<…>_">                       ← 随机 id 的 wrapper，不能当锚点
             *     <div class="z-tooltip" role="tooltip"><span>完整的官方说明句</span></div>
             * 只在 z-tooltip[role=tooltip] 容器内、按**完整官方句子**命中：站点自己的徽章
             * 提示是一整句，普通正文/模组描述里恰好出现的半句不会被牵连。
             * 两条原文都由协调者从运行中只读 React props.children 取回，不是猜测：
             *   Easy install → Highly reliable setup and install.
             *   Top pick     → Handpicked by Nexus Mods for quality and reliability. */
            pages: 'all',
            selector: 'div.z-tooltip[role="tooltip"]',
            dict: {
                'Highly reliable setup and install.': '安装与配置高度可靠。',
                'Handpicked by Nexus Mods for quality and reliability.': '由 Nexus Mods 精心挑选，品质可靠。',
                /* 卡片下载数徽章的悬停说明（实 DOM 同一 z-tooltip 容器） */
                'Total number of downloads, updates every 15 minutes.': '下载总次数，每 15 分钟更新一次。',
                'Total number of downloads, updates every 15 minutes': '下载总次数，每 15 分钟更新一次',
            },
        },
        {
            /* ---- 标签 / 分类枚举下拉（v1.0.16）----
             * 依据：用户截图的 Include 下拉里 15 项全是英文（登录态），名称与 NX_TAG_VOCAB 一致；
             * 登录态取页时该下拉处于收起状态、面板 id 随机，本轮没有取到稳定的面板锚点。
             * 因此按**语义容器**定域：[role="listbox"]（HeadlessUI 下拉/组合框的通用语义）与
             * [id^="headlessui-combobox-options"]（标签 Include 组合框面板）。
             * 词表只收那 15 条策展标签的完整名称；正文、模组名、作者名不在这些容器里，保持原文。
             * 页型收窄（code review N1）：`pages: 'all'` 会让 mod 页/个人页上的任意 listbox 都
             * 参与查表，而 NX_TAG_VOCAB 里 Gameplay / Lighting / Translation / Cheating 这类词
             * 与**自由标签**撞名概率不低；本站策展枚举只出现在浏览/游戏/合集/媒体四类列表页。
             * exclude 与同文件更保守的先例（筛选 chip 的 remove-filter 按钮）保持同一口径。 */
            pages: ['browse', 'game', 'collection', 'media'],
            selector: '[role="listbox"], [id^="headlessui-combobox-options"]',
            exclude: '[data-e2eid^="remove-filter-"]',
            dict: NX_TAG_VOCAB,
        },
        {
            /* ---- 卡片右上角菜单按钮的读屏标签（v1.0.16，实页）----
             * 实页：<button aria-label="Mod options" id="headlessui-menu-button-_r_cq_"
             *        aria-haspopup="menu" aria-expanded="false" …>
             * 该按钮与卡片锚点（a[href*="/mods/<id>"]）是兄弟、不在链接内，因此不走卡片 ignore；
             * browse 页型词库没有 'Mod options' 这条（mod 页词库有，但页型不同不装载），一直英文。
             * 只按站点自己的 headlessui 菜单按钮 id 前缀定域，词表只有这一条属性文案。 */
            pages: ['browse', 'game', 'collection', 'media'],
            selector: 'button[id^="headlessui-menu-button"]',
            dict: { 'Mod options': '模组选项' },
        },
        {
            /* 旧版文件页（/<game>/mods/<id>）导航图标的原生 title 属性：
             *   <a class="headlogo" title="Nexus Mods home">…
             *   <a class="nav-interact rj-notifications" title="You have unread notifications">…
             *   <a class="nav-interact rj-messages" title="View forum messages">…
             * 三个锚点都是站点自己的固定控件；新前端页头是另一套结构（已由全局词库覆盖），
             * 这里只补旧页缺的三条 title，不放到全局词库以免牵连正文。 */
            pages: 'all',
            selector: 'a.headlogo, .nav-interact.rj-notifications, .nav-interact.rj-messages',
            dict: {
                'Nexus Mods home': 'Nexus Mods 首页',
                'You have unread notifications': '你有未读通知',
                'View forum messages': '查看论坛消息',
            },
        },
        {
            /* 旧版文件页账户菜单里的通知齿轮（实机原样）：
             *   <img src="/assets/images/icons/notifications/preferences-cog.svg"
             *        alt="Notification preferences" title="Notification preferences">
             * title 在引擎的属性白名单里，按精确图标路径翻；alt 不在白名单（只读屏可见），
             * 本轮不扩引擎的 alt 通道，见 docs/verification.md 的已知边界。 */
            pages: 'all',
            selector: 'img[src*="preferences-cog.svg"]',
            dict: { 'Notification preferences': '通知偏好设置' },
        },
        {
            /* 页脚官方 Instagram 图标的悬停标题（title 属性）。实机 2026-12 两套页面同形：
             *   新前端 https://www.nexusmods.com/games/skyrimspecialedition/mods
             *   旧页   https://www.nexusmods.com/skyrimspecialedition/mods/266
             *   <footer …><a title="Follow us on Instagram" href="https://www.instagram.com/nexusmodsofficial">…
             * 锚点是**落点 URL**（新旧页一致、且不随汉化变化），不是 title 文案：title 一旦被翻，
             * 拿它当选择器会失配。词库只登记精确原文，因此正文/模组描述里恰好写同句的
             * 链接标题不会被翻（那些也不在 footer 的这条落点上）。X / Discord / Twitch /
             * YouTube 的同族标题早已在全局词库，这里只补 Instagram 一条。 */
            pages: 'all',
            selector: 'footer a[href="https://www.instagram.com/nexusmodsofficial"]',
            dict: { 'Follow us on Instagram': '关注 Instagram' },
        },
        /* ---------------- Help Center 首页计数与搜索空态（v1.0.13） ----------------
         * 实机结构（2026-12 https://help.nexusmods.com/，Help Scout 模板）：
         *   <p class="article-count"><span class="notranslate">16</span> articles</p>
         *   <div id="noResults" style="display:none;">No results found</div>
         * 计数标签与数字是两个节点（数字在 span.notranslate 里，原样保留），只在 .article-count
         * 容器内翻标签；空态是搜索无结果时由站点自己显示的一行提示，只在 #noResults 里翻。
         * 两者都限定 support 页型，别的页型与别的容器不受影响。 */
        {
            pages: ['support'],
            selector: '.article-count',
            dict: { 'articles': '篇文章' },
        },
        {
            /* 栏目卡片的说明段（与上面 .article-count 同一张 `a.category` 卡片）：
             *   <a class="category" href="/category/10-policies-and-guidelines">
             *     <h3>Policies and Guidelines</h3>
             *     <p>Important documents regarding the use of Nexus Mods services.</p>
             * 只钉在卡片里的 <p> 上：帮助文章正文（article / .prose 里的同形整句）一个字节都不动，
             * 见 test/browser.test.mjs 的「正文同句不变」用例。 */
            pages: ['support'],
            selector: 'a.category p',
            dict: {
                'Important documents regarding the use of Nexus Mods services.': '使用 Nexus Mods 服务的重要文档。',
                'Answers to many questions regarding Nexus Mods websites and services.': '关于 Nexus Mods 网站与服务各类问题的解答。',
            },
        },
        {
            pages: ['support'],
            selector: '#noResults',
            dict: { 'No results found': '未找到结果' },
        },
        {
            /* ---- 内容偏好面板（v1.0.15）----
             * 真实 DOM（协调者 2026-12 取页，见 docs/evidence/nexus-chrome-2026-12.md 第 7 节）：
             *   触发 button[id^="headlessui-popover-button-"].nxm-button.nxm-button-secondary
             *   面板 div[id^="headlessui-popover-panel-"].z-dropdown.scrollbar.overflow-y-auto
             *     <h2>Content preferences</h2>
             *     <a href="/settings/content-blocking">…</a>            ← 面板内唯一官方落点
             *     <p class="text-body-md text-neutral-moderate">Adult content</p>
             *     <p class="text-body-sm text-neutral-subdued">…说明…</p>
             * 定域同时要求「headlessui popover 面板 + z-dropdown」与「面板里有官方
             * /settings/content-blocking 链接」：站内其它 popover（时间范围、排序）不带该落点，
             * 因此不会拿到这批词条；正文里恰好写同句的 UGC 不在面板内，保持原文。
             * 成人内容与 AI 段落的长说明句都走词库精确命中（超过全局正则长度门槛）。 */
            pages: 'all',
            selector: 'div[id^="headlessui-popover-panel"].z-dropdown' +
                ':has(a[href*="/settings/content-blocking"])',
            dict: NX_CONTENT_PREF_ZH,
        },
        {
            /* 内容偏好的触发按钮：同一实测 class（弹层关着时只有它在 DOM 里）。
             * 只登记面板入口这一组固定串，不把整块面板词库搬到按钮上。 */
            pages: 'all',
            selector: 'button[id^="headlessui-popover-button"].nxm-button.nxm-button-secondary',
            dict: {
                'Content preferences': '内容偏好',
                'Adult content': '成人内容',
            },
        },
        {
            /* ---- 游戏页 /games/<slug> 区块行（v1.0.15）----
             * 真实 DOM（协调者 2026-12）：
             *   <section …>
             *     <div class="flex items-center justify-between">
             *       <h2 …>Mods<span …>18,392</span></h2>
             *       <a class="nxm-link nxm-link-variant-secondary" href="/games/<slug>/mods">View all</a>
             * 链接属于 /games/ 族、命中全局 ignore 整族保护，这里只放行该行里的 nxm-link；
             * 标题与计数是不同的文本节点，数字一位不动；卡片标题/摘要是 hardUgc，不受影响。 */
            pages: ['game'],
            selector: 'section .flex.items-center.justify-between',
            allow: 'section .flex.items-center.justify-between a.nxm-link',
            dict: {
                'Mods': '模组',
                'Collections': '合集',
                'Media': '媒体',
                'View all': '查看全部',
            },
        },
        {
            /* ---- 游戏页页头三标签 Mods / Collections / Media（v1.0.15，真实 DOM）----
             * 真实 DOM（协调者 2026-12，见 docs/evidence/nexus-chrome-2026-12.md §8）：
             *   <section aria-labelledby="game-header">
             *     <div class="flex gap-x-4">
             *       <div class="flex items-baseline gap-x-1">
             *         <a class="nxm-link nxm-link-variant-secondary nxm-link-strong text-body-md"
             *            href="/games/<slug>/mods">Mods</a>
             *         <p class="…">18,392</p>
             *       </div>
             *       … collections / media 同形（href 后缀分别是 /collections、/media）…
             * 与上面那条 `section .flex.items-center.justify-between`（View all 区块行）是
             * **两处不同结构**，互不覆盖：标签链接同样落在 /games/ 族、命中全局 ignore 整族保护，
             * 因此 allow 只放行这一层锚点自身（标签文本）；计数 <p> 是另一个文本节点，数字一位不动；
             * 卡片标题/摘要（hardUgc）与页头其它 UGC 不受影响。 */
            pages: ['game'],
            selector: 'section[aria-labelledby="game-header"] div.flex.gap-x-4 > ' +
                'div.flex.items-baseline.gap-x-1',
            allow: 'section[aria-labelledby="game-header"] div.flex.gap-x-4 > ' +
                'div.flex.items-baseline.gap-x-1 > ' +
                'a.nxm-link.nxm-link-variant-secondary.nxm-link-strong.text-body-md',
            dict: {
                'Mods': '模组',
                'Collections': '合集',
                'Media': '媒体',
            },
        },
        {
            /* 游戏页时间范围控件（24 Hours / 7 Days / 14 Days / 28 Days / 1 Year）。
             * 只翻单位、数字原样；只在控件容器里生效，同名模组标题/游戏名不受影响。 */
            pages: ['game'],
            selector: '[role="group"], [role="radiogroup"], [class~="group/select"], ' +
                '[id^="headlessui-listbox-options"], [id^="headlessui-popover-panel"]',
            dict: { 'All time': '所有时间' },
            patterns: NX_TIME_OPTION_PATTERNS,
        },
        {
            /* ---- 显示密度 / 排序 listbox 与面板底部偏好链接（v1.0.15，真实 DOM）----
             * 真实 DOM（协调者复核）：显示菜单由
             *   button[id^="headlessui-listbox-button"][aria-label="显示"] 打开
             *   div[role="listbox"].z-dropdown 里 SPAN.line-clamp-2.grow 分别是
             *   Standard / Compact / List；面板底部是拆节点链接
             *   SPAN "Customise your" + A.nxm-link.nxm-link-variant-secondary
             *     .nxm-link-info[href*="/settings/preferences"] "preference"。
             * 排序值（Date Published / Last Updated / …）与当前按钮同在这个 listbox 词表里，
             * 因此排序选项与当前显示值都通。拆句走 rawPatterns，链接元素与 href 一位不动。 */
            pages: ['browse'],
            selector: 'div[role="listbox"].z-dropdown, div[class~="z-dropdown"]',
            dict: Object.assign({
                'Standard': '标准',
                'Compact': '紧凑',
                'List': '列表',
            }, NX_SORT_VOCAB),
            rawPatterns: [
                [/^Customise your\s*$/, '自定义你的'],
                [/^preference\s*$/, '偏好'],
                [/^preferences\s*$/, '偏好'],
            ],
        },
        {
            /* ---- 「每位作者最多 1 个新模组」提示与作者行（v1.0.15）----
             * 实页文案：Showing max 1 new mod per author. / Show all / +N mods from this author。
             * 容器类名未取到稳定锚点，因此只在 author / notice / status 语义容器里翻；
             * 正文里同形的句子（.mod-description 等）仍由 ignore 挡在外面。 */
            pages: ['browse', 'game'],
            selector: '[role="status"], [class*="author"], [class*="notice"]',
            dict: {
                'Showing max 1 new mod per author.': '每位作者最多显示 1 个新模组。',
                'Show all': '全部显示',
            },
            patterns: [[/^\+([\d,]+) mods? from this author$/, '该作者另有 $1 个模组']],
        },
        {
            /* ---- 旧详情页动作控件与标签页（v1.0.15，真实 DOM）----
             * 真实 DOM（协调者，/helldivers2/mods/10652?tab=posts）：
             *   #action-media .drop-down .btn .flex-label               Add media
             *   ul.modactions a.toggle-track-mod .flex-label            Track
             *   ul.modtabs > li.mod-page-tab-* > a > span.tab-label     Description / Files / Posts / Bugs / Logs / Stats
             *   .sideitems.side-tags .sideitem a.popup-btn-ajax         Tag this mod
             * 标签页计数在相邻节点（数字一位不动）；这些锚点都不在 ignore 族里，
             * 因此定域只为避免把同形 UGC（文件名/描述）卷进来。 */
            pages: ['mod'],
            selector: '#action-media, ul.modactions, ul.modtabs, .sideitems.side-tags',
            dict: {
                'Add media': '添加媒体',
                'Track': '追踪',
                'Untrack': '取消追踪',
                'Tag this mod': '为此模组添加标签',
                'Description': '描述',
                'Files': '文件',
                'Images': '图片',
                'Videos': '视频',
                'Posts': '帖子',
                'Bugs': '缺陷',
                'Logs': '日志',
                'Stats': '统计',
                /* 同页动作按钮（Manual / Add images / Link a new video）也在这几个容器里 */
                'Manual': '手动',
                'Add images': '添加图片',
                'Link a new video': '关联新视频',
            },
        },
        {
            /* ---- 旧详情页评论区固定 UI（v1.0.15，真实 DOM）----
             * 真实 DOM（协调者）：
             *   #comment-container-wrapper #comment_search.form-field[placeholder="Search comments..."]
             *   #comment-container > h2#comment-count                     "N comments"
             *   #comment-container .comment-nav .pagination .navlabel     Pages
             *   a#add-comment span.flex-label                             Add comment
             *   .comment-head .comment-details ul.clearfix > li > span.status-supporter / .status-user
             *   同 ul 的 li 自含 "N kudos"
             *   ul.actions a.popup-btn-ajax span.flex-label               Report
             *   a[id^=button-reply-to-] span.flex-label                   Reply
             * 评论区整族在 ignore 里（用户评论正文），因此这里用 allow **只**放行上面这些
             * 站方控件：评论正文 .comment-content / 编辑器 contenteditable 由 exclude 挡住。
             * 快捷键（如 Insert image [ctrl+shift+1]）里的方括号内容逐字节保留。 */
            pages: ['mod'],
            /* #comment_search 在 #comment-container-wrapper 下、与 #comment-container 同级
             * （协调者复核），所以按 wrapper 定域；计数标题只放行 h2#comment-count，
             * 不放行整棵 h2，正文与同名的用户标题不受影响。 */
            selector: '#comment-container, #comment-container-wrapper',
            allow: '#comment-container h2#comment-count, ' +
                '#comment-container-wrapper #comment_search, ' +
                '#comment-container .comment-nav, ' +
                '#comment-container .comment-nav a, #comment-container .comment-nav span, ' +
                '#comment-container a#add-comment, ' +
                '#comment-container ul.actions a.popup-btn-ajax, ' +
                '#comment-container a[id^="button-reply-to-"], ' +
                '#comment-container .comment-head .comment-details ul.clearfix > li',
            exclude: '.comment-content, .comment-body, [class*="commentText"], ' +
                '[contenteditable="true"], textarea, pre, code',
            dict: {
                'Search comments...': '搜索评论…',
                'Add comment': '添加评论',
                'Report': '举报',
                'Reply': '回复',
                'Pages': '页数',
                'supporter': '支持者',
                'member': '成员',
            },
            patterns: [
                [/^([\d,]+) kudos$/i, '$1 赞许'],
                [/^([\d,]+) comments?$/, '$1 条评论'],
                [/^Posts: ([\d,]+) comments?$/, '帖子：$1 条评论'],
            ],
        },
        {
            /* ---- 旧详情页评论编辑器（WysiBB，真实 DOM）----
             * 真实 DOM（协调者点开 Add comment 后确认编辑器是 WysiBB）：
             *   #add-comment-form-0.comment-reply > div > h3            Add a new comment
             *   回复框动态 id：[id^="add-comment-form-"].comment-reply（同形结构）
             *   .wysibb-toolbar-btn.wbb-select.wbb-fontsize / .wbb-fontfamily > span.val
             *   .choice-list label span.check-label                     Use emoticons
             *   ul.actions a.submit-comment                            Submit
             *   ul.actions a.btn                                       Cancel
             * 工具按钮与动作只按上面这些站方控件锚点定域，**不**把整棵 .comment-reply
             * 开放给通用词库；编辑器正文是 contenteditable，一个字节都不动。 */
            pages: ['mod'],
            selector: '[id^="add-comment-form-"].comment-reply > div > h3, ' +
                '[id^="add-comment-form-"] .wysibb-toolbar, ' +
                '[id^="add-comment-form-"] .choice-list, ' +
                '[id^="add-comment-form-"] ul.actions',
            /* .comment-reply 落在 .comment 类的软 ignore 树里（协调者复核），因此按同一批
             * 站方控件写 allow，与 selector 一一对应；编辑器正文由 exclude 挡住。 */
            allow: '[id^="add-comment-form-"] > div > h3, ' +
                '[id^="add-comment-form-"] .wysibb-toolbar-btn.wbb-select, ' +
                '[id^="add-comment-form-"] .choice-list label span.check-label, ' +
                '[id^="add-comment-form-"] ul.actions a.submit-comment, ' +
                '[id^="add-comment-form-"] ul.actions a.btn',
            exclude: '.wysibb-text-editor, .wysibb-text, [contenteditable="true"], textarea, pre, code',
            dict: {
                'Add a new comment': '添加新评论',
                'Font size': '字号',
                'Font family': '字体',
                'Use emoticons': '使用表情',
                'Submit': '提交',
                'Cancel': '取消',
            },
        },
        {
            /* ---- WysiBB 工具按钮悬浮提示（真实 hover 取证）----
             * 临时节点：<span class="btn-tooltip">Insert image<ins …></ins>
             *   <span class="tthotkey">[ctrl+shift+1]</span></span>
             * 英文 "Insert image" 是直接文本节点，快捷键在独立 .tthotkey 节点，且没有 title 属性。
             * 只翻实测到的动作名，快捷键节点由 exclude 原样保留（逐字节不变）。 */
            pages: 'all',
            selector: '.btn-tooltip',
            /* 提示节点可能挂在编辑器同祖下（.comment 软 ignore），按节点自身放行；
             * 正文、代码与快捷键节点由 exclude 挡住。 */
            allow: '.btn-tooltip',
            exclude: '.tthotkey, ins, kbd, .wysibb-text-editor, .wysibb-text, ' +
                '[contenteditable="true"], textarea, pre, code',
            dict: { 'Insert image': '插入图片' },
            rawPatterns: [[/^Insert image\s*$/, '插入图片']],
        },
        {
            /* ---- 举报弹窗（旧详情页 Report Abuse → Report a mod）----
             * 弹窗文案是站点固定选项，用户填写的说明在 textarea / 富文本里（引擎跳过）。
             * 选择器按 role=dialog 与旧站 modal 容器定域，页面上同名的模组标题/描述
             * 不在容器内，保持原文。 */
            pages: ['mod'],
            selector: '[role="dialog"], [class*="modal"], [class*="Modal"]',
            dict: {
                'Report a mod': '举报模组',
                "I'm having problems using this mod": '我在使用此模组时遇到问题',
                'The mod does not work as expected.': '模组未按预期工作。',
                "I don't like this content": '我不喜欢此内容',
                'The mod features content that I disagree with.': '此模组包含我不认同的内容。',
                'I believe this mod is breaking the rules': '我认为此模组违反了规则',
                "This mod doesn't comply with the community guidelines.": '此模组不符合社区准则。',
                'Read our Reporting Guidelines to learn more about our rules.': '阅读我们的举报准则，了解更多规则。',
                'Reporting Guidelines': '举报准则',
                'Next': '下一步',
            },
            /* 已知拆节点（截图直出）：Read our <a>Reporting Guidelines</a> to learn more about our rules.
             * 三个片段各自精确命中，<a> 元素与 href 一位不动。 */
            rawPatterns: [
                [/^Read our\s*$/, '阅读我们的'],
                [/^\s*to learn more about our rules\.$/, '，了解更多规则。'],
            ],
        },
        {
            /* ---- Vortex 推广块（旧页 button.rj-vortex-button，视觉大写）----
             * 真实 DOM：<button class="rj-vortex-button">Learn more</button>（CSS 转大写）。
             * 只在这个按钮上翻，正文里同名链接文案不受影响。 */
            pages: 'all',
            selector: 'button.rj-vortex-button',
            dict: {
                'Learn more': '了解更多',
                'LEARN MORE': '了解更多',
            },
        },
        {
            /* ---- Steam 联盟卡（v1.0.15，真实 DOM）----
             *   <section class="flex flex-col flex-wrap justify-between …">
             *     <div class="flex flex-col gap-2 rounded-sm bg-surface-translucent-low backdrop-blur-xs">
             *       <div class="flex items-center gap-2">
             *         <a class="nxm-button nxm-button-secondary-filled-strong"
             *            href="https://www.instant-gaming.com/en/9575-buy-helldivers-2-pc-game-steam-europe-and-us-and-canada/">
             *           <span>Buy now</span></a>
             *       </div>
             *       <p>Affiliate link</p>
             *     </div>
             *   </section>
             * 只在这张卡里翻 Buy now / Affiliate link（联盟标识双语）；落点 href 与
             * 联盟标志都由净化模块的 guarded 规则复核，汉化不改任何 URL。
             * Vortex 卡（另一段 div）没有商品落点，既不隐藏也不受影响。 */
            pages: 'all',
            selector: 'section[class~="flex-wrap"] div[class~="bg-surface-translucent-low"]',
            dict: {
                'Buy now': '立即购买',
                'Affiliate link': '联盟链接',
            },
        },
        {
            /* ---- Premium 大图（v1.0.15，真实 DOM）----
             *   <section class="flex items-center justify-center">
             *     <div class="w-full space-y-8 rounded-lg border border-premium-moderate bg-center p-6">
             *       <div class="flex flex-col items-start gap-6">
             *         <div class="flex flex-col gap-y-3">
             *           <div class="flex flex-col gap-y-2">
             *             <p class="text-body-xl text-translucent-moderate">Try Premium free to
             *                <strong>auto-install collections</strong>, get uncapped download speeds
             *                and browse ad-free.</p>
             * 视觉标题 "Get fast downloads with premium" 拆成两节点（premium 单独着色），
             * 因此整句走词库、拆句走 rawPatterns；CTA（Start free trial / 开始免费试用）与
             * 官方落点 users.nexusmods.com/account/billing/premium 一律不动。
             * 旧窄条（div.bg-premium-weak）与页脚试用块由既有规则负责，互不替代。 */
            pages: 'all',
            /* 卡内的可见文案只有营销标题与试用说明两段；视觉标题与正文不在同一层容器里，
             * 因此按「卡内 p / h2 / h3」定域，而不是钉死某一层 div。 */
            selector: 'div[class~="border-premium-moderate"] p, ' +
                'div[class~="border-premium-moderate"] h2, ' +
                'div[class~="border-premium-moderate"] h3',
            dict: {
                'Try Premium free to auto-install collections, get uncapped download speeds and browse ad-free.':
                    '免费试用 Premium：自动安装合集、不限速下载，并无广告浏览。',
                'Get fast downloads with premium': '开通会员，下载更快',
            },
            /* 大横幅的强调节点可能拆成多段（截图直出：auto-install collections /
             * uncapped download speeds / browse ad-free 各自成节点）。先按最长片段命中，
             * 再兜住单段与连接词，任意一种拆法都读得通。 */
            rawPatterns: [
                [/^Try Premium free to\s*$/, '免费试用 Premium，'],
                [/^,\s*get uncapped download speeds and browse ad-free\.$/, '，享不限速下载与无广告浏览。'],
                [/^auto-install collections$/, '自动安装合集'],
                [/^uncapped download speeds$/, '不限速下载'],
                [/^browse ad-free$/, '无广告浏览'],
                [/^,\s*get\s*$/, '，'],
                [/^\s*and\s*$/, '与'],
                [/^\.$/, '。'],
                [/^Get fast downloads with\s*$/, '开通会员，'],
                [/^premium$/, '下载更快'],
            ],
        },
        {
            /* ---- Premium 促销外壳里的试用 CTA（v1.0.15，真实 DOM）----
             * ① 游戏页大图卡：div.border-premium-moderate … <a class="nxm-button" href=…>
             *      <span>Start free trial</span></a>
             * ② 浏览/游戏页顶部窄条：div.bg-premium-weak … a.nxm-button[href]，落点是
             *      官方会员/注册页（https://users.nexusmods.com/account/billing/premium 或
             *      …/register?premium=…，与 src/cleanup.js 的 nxOfficialPremiumHref 同一口径）。
             * 两处外壳里的 CTA 文案统一成「免费试用」（与 browse 词库的 Start free trial 同译），
             * href 一个字节都不动。窄条按**落点**二次定域：账号/账单历史/到期/取消这类功能性
             * 入口既不在这两个外壳里、落点也不是官方会员页，一律保持原文（用例有反例）。 */
            pages: 'all',
            selector: 'div[class~="border-premium-moderate"] a.nxm-button[href], ' +
                'div[class~="bg-premium-weak"] a.nxm-button' +
                '[href^="https://users.nexusmods.com/account/billing/premium"], ' +
                'div[class~="bg-premium-weak"] a.nxm-button' +
                '[href*="users.nexusmods.com/register"][href*="premium="]',
            dict: { 'Start free trial': '免费试用' },
        },

        /* ================= v1.0.18：2026-12 实页补漏 =================
         * 取证页（全部为匿名可达的真实线上 DOM，2026-12-11）：
         *   旧版详情页  https://www.nexusmods.com/helldivers2/mods/16741
         *   统计标签页  …/mods/16741?tab=stats
         *   文件标签页  …/mods/16741?tab=files
         *   新版浏览页  https://www.nexusmods.com/games/helldivers2/mods（快速搜索弹层）
         * 共同口径：只钉站方真实结构（id / data-e2eid / aria-label / 站方类名），
         * 模组名、作者、描述正文、游戏名与自由标签一律不动。 */
        {
            /* ---- 账户菜单角色行 ----
             *   <div class="user-profile-menu-content">…<div class="user-profile-menu-role">Member</div>
             * Member 是站方角色名，但单词形态太普（用户名、正文都可能是），
             * 所以只在账户菜单这一层容器里翻。 */
            pages: 'all',
            selector: 'div.user-profile-menu-content',
            dict: { 'Member': '成员' },
        },
        {
            /* ---- 面包屑（真实 DOM 2026-12-11，/helldivers2/mods/16741）----
             *   <ul id="breadcrumb" class="clearfix mod-crumb">
             *     <li><a href="/">Home</a></li>
             *     <li><a href="/games/helldivers2">Helldivers 2</a></li>
             *     <li><a href="/games/helldivers2/mods">Mods</a></li>
             *     <li><a href="…/mods?categoryName=Armour">Armour</a></li>
             *     <li>Bunny (The First Descendant)</li>          ← 末段是模组名，不是链接
             * 面包屑整族落在 ignore 的 `[href*="/games/"]` 里，只靠 selector 够不着——
             * 必须用 allow 放行这一层 a：分类名走 NX_CATEGORY_VOCAB，列表段是站方固定词
             * Mods；游戏名不在任何词表里、末段模组名不是链接，两者逐字节原样。 */
            pages: ['mod', 'browse', 'game', 'media', 'collection'],
            selector: '#breadcrumb, ul.mod-crumb',
            allow: '#breadcrumb a, ul.mod-crumb a',
            dict: Object.assign({ 'Mods': '模组' }, NX_CATEGORY_VOCAB),
        },
        {
            /* ---- 详情页侧栏标签徽标（<span class="flex-label">Replacer</span>）----
             *   <div class="sideitems side-tags"><ul class="tags"><li>
             *     <a class="btn inline-flex" href="…/mods/?tags_yes[]=1039&tag=Replacer">
             *       <svg class="icon icon-tag"></svg><span class="flex-label">Replacer</span></a>
             * 标签链接同样是 `/games/…` 落点（在 ignore 里），因此需要 allow；
             * 只认带 tags_yes[] / tags_no[] 的链接，模组标题与描述正文里的同形单词不在这层结构里。 */
            pages: ['mod'],
            selector: '.side-tags a[href*="tags_yes[]"], .side-tags a[href*="tags_no[]"]',
            allow: '.side-tags a[href*="tags_yes[]"], .side-tags a[href*="tags_no[]"]',
            dict: NX_TAG_CHIP_ZH,
        },
        {
            /* ---- 视频动作链接（真实 DOM 2026-12-11）----
             *   <a href="…/helldivers2/videos/add"><div class="section-content">
             *     <i class="material-icons">video_call</i><span>ADD A <strong>VIDEO</strong></span></div></a>
             *   <a href="…/helldivers2/videos/add/">Link a new video</a>
             *   <a data-nav-label="upload_video" href="…/videos/add">Upload video <i class="material-icons">…</i></a>
             * 站点把 `a[href*="/videos/"]` 整族当 UGC 保护（ignore），因此这里用 allow 只放行
             * 「上传/关联视频」这几个真实动作落点；ADD A <strong>VIDEO</strong> 由引擎的拆词规则
             * 拼成「添加视频」，词表条目只负责整串的两种形态。 */
            pages: ['mod'],
            selector: 'a[href*="/videos/add"]',
            allow: 'a[href*="/videos/add"]',
            dict: {
                'Upload video': '上传视频',
                'Link a new video': '关联新视频',
            },
        },
        {
            /* ---- 标签建议弹层 ----
             *   <div class="popup-mod-tagging popup"><h2>Suggest tags for this mod</h2>
             *     <div class="info warning notice" id="error-box">… You must be logged in to edit tags
             * 登录后同一容器里是站方标签分组；标题与分组都属站方受控词表。 */
            pages: ['mod'],
            selector: '.popup-mod-tagging',
            dict: Object.assign({
                'Suggest tags for this mod': '为此模组推荐标签',
                'You must be logged in to edit tags': '你需要登录才能编辑标签',
                /* v1.0.18：弹层里的四条标签状态图例（用户截图；未登录时站点不渲染这一层） */
                'Tags confirmed by the author': '作者已确认的标签',
                'Tags confirmed by users': '用户已确认的标签',
                'Tags not confirmed yet': '尚未确认的标签',
                'Tags rejected by the author': '作者已拒绝的标签',
            }, NX_TAG_GROUP_ZH),
            patterns: [
                /* 建议标签行的「全大写标签名 + 括号计数」：`BODY STIGMA (0)`、`MODELS/MESHES (99)`。
                 * 计数与行尾锁/加号图标一位不动；名字只有命中既有受控词表（大小写不敏感）才翻，
                 * 未收录的（含作者自由标签）原样保留——整串是函数模式，不命中就是原文。 */
                [/^(.+?)\s*\(\s*(\d+)\s*\)$/, (all, name, count) => {
                    const zh = NX_TAG_UPPER_ZH.get(String(name).trim().toUpperCase());
                    return zh ? zh + ' (' + count + ')' : all;
                }],
            ],
        },
        {
            /* ---- 统计标签页的 HTML 层 ----
             *   <div class="container tab-stats"><div class="tabbed-section">
             *     <h2>Mod statistics</h2> … <div class="sortheading">DATA GROUPING:</div>
             *     <a class="btn data-grouping">Auto / Daily / Weekly / Monthly</a>
             * 图表内部是 SVG，见下一条规则。 */
            pages: ['mod'],
            selector: '.tab-stats',
            dict: {
                'Mod statistics': '模组统计',
                'DATA GROUPING:': '数据分组：',
                'Auto': '自动',
                'Daily': '按日',
                'Weekly': '按周',
                'Monthly': '按月',
                'Loading...': '加载中…',
            },
        },
        {
            /* ---- 统计图表里的 Highcharts SVG 文本（真实 DOM 2026-12-11）----
             *   g.highcharts-range-selector-buttons > text   Zoom
             *   g.highcharts-button            > text        1m / 3m / 6m / YTD / 1y / All
             *   g.highcharts-range-label       > text        From / To
             *   g.highcharts-range-input       > text        日期可见值（Sep 29, 2026）← 不翻
             *   g.highcharts-legend-item       > text        Downloads / Endorsements / Page Views
             *   text.highcharts-title                        Mod Download History
             *   text.highcharts-axis-title                   Totals / Total Endorsements
             * 只认这几类容器：坐标轴刻度（12. Oct、0…2800）、数据点标签、日期控件可见值
             * 一律原样；缩放/范围选择的交互与 Highcharts 自己管的 SVG 结构一个字节都不动，
             * 译文都比原文短，不会撑破按钮底框。 */
            pages: ['mod'],
            selector: 'g.highcharts-range-selector-buttons text, ' +
                'g.highcharts-button text, ' +
                'g.highcharts-range-label text, ' +
                'g.highcharts-legend-item text, ' +
                'text.highcharts-title, text.highcharts-axis-title',
            dict: {
                'Zoom': '缩放',
                'From': '从',
                'To': '至',
                'Totals': '总计',
                'Total Endorsements': '总认可数',
                'Mod Download History': '模组下载历史',
                'Downloads': '下载量',
                'Endorsements': '认可数',
                'Page Views': '浏览量',
            },
            patterns: [
                [/^1m$/, '1月'],
                [/^3m$/, '3月'],
                [/^6m$/, '6月'],
                [/^1y$/, '1年'],
                [/^YTD$/, '年初'],
                [/^All$/, '全部'],
            ],
        },
        {
            /* ---- 新版前端快速搜索弹层（真实 DOM 2026-12-11）----
             * 锚点：<div role="dialog" aria-label="Search Nexus mods"> —— aria-label 是稳定字符串，
             * 内部 headlessui 的 id 每次渲染都变，不能当锚点。
             *   input#quick-search-keyword        placeholder "Search mods, games, collections, images & videos"
             *   [data-testid="chip-filters"] button[data-e2eid^="filter-"] > span
             *   section[aria-labelledby="overview-games"] > p        My games / Popular games
             *   section[aria-labelledby="recent-searches"]           Recent Searches / Clear all
             *   底部按键提示：Enter / Select、Esc / Close、箭头旁 Move
             *   "Customise your " + <a>search preferences</a>
             * 游戏名条目（Skyrim Special Edition 等）不在词库内，原样保留。 */
            pages: 'all',
            selector: '[aria-label="Search Nexus mods"]',
            dict: {
                'Search mods, games, collections, images & videos': '搜索模组、游戏、合集、图片和视频',
                'Search games': '搜索游戏',
                'Search keyword': '搜索关键词',
                'All content': '全部内容',
                'Games': '游戏',
                'Mods': '模组',
                'Collections': '合集',
                'Images': '图片',
                'Videos': '视频',
                'Users': '用户',
                'Recent Searches': '最近搜索',
                'Clear all': '全部清除',
                'My games': '我的游戏',
                'Popular games': '热门游戏',
                'Popular': '热门',
                'Select': '选择',
                'Move': '移动',
                'Close': '关闭',
                'Customise your': '自定义你的',
                'search preferences': '搜索偏好',
                'View all results': '查看全部结果',
                'No results found': '未找到结果',
                'Clear search': '清除搜索',
            },
        },
    ],
});

/* =============================================================================
 * modio.js —— mod.io 词条（v1.0.12 新增，独立适配）
 *
 * 取证来源（2026-12 抓取，实机渲染后的 DOM 文本，见 docs/evidence/modio-2026-12.md）：
 *   官网首页      https://mod.io/                                   （Product/Studios/Company 营销站）
 *   游戏门户列表  https://mod.io/g                                  （分页 + Platforms/Date live 筛选）
 *   游戏页        https://mod.io/g/drg                               （Featured/Mods/Collections 标签 + 模组卡片）
 *   模组详情页    https://mod.io/g/drg/m/cosmetic-restriction-remover （Description/Discussion/Dependencies + 侧栏元数据）
 *
 * 站点是 Vue SPA，类名是 Tailwind 工具类（tw-flex / tw-text-xs …）+ 少量 mod-* 设计系统类。
 * 词条以「页型 + 精确整串」为主（只认完整文本，不做子串替换），另加两条 scoped 规则：
 * 模组卡片整张默认保护（`a[href*="/m/"]` 进 ignore），只有卡片里的真实控件（`button`）与
 * 统计标签（`span.sr-only`）用 allow 放行 —— 卡片标题是用户文本，可能正好等于界面词条。
 * 词条全部来自真实渲染文本；模组名/作者/描述/评论/文件名不进词表。
 * h1 整体忽略（游戏名、模组名都在 h1 上），因此恰好叫 Share / Collections 的模组名不会被翻。
 * ========================================================================== */

/* 聊天抽屉的真实根（登录态实点取证）：role=menu 的浮层，稳定类是
 *   tw-fixed / tw-bg-dark-3 / mod-util-scrollbar（还带 tw-z-22）。
 * 只取 role 与这三个稳定类，**不取 z-index 与主题色类**，换主题/层级时不至于失配。 */
const MODIO_CHAT_DRAWER = 'div[role="menu"].tw-fixed.tw-bg-dark-3.mod-util-scrollbar';

/* ---- 排序枚举（站方受控词表，v1.0.18）----
 * 实机 2026-12-11（bsk，/g 与 /g/cyberpunk-2077/m）：
 *   · 排序控件**不是原生 select**：`<button aria-label="Sort by Trending">Trending</button>` 打开一个
 *     `div[role="dialog"][aria-modal="true"][aria-labelledby]` 菜单，标题 `<h2>Sort by</h2>`、
 *     一个 `Close` 按钮、选项行 `<li><button class="tw-flex tw-items-center tw-justify-between
 *     tw-w-full tw-px-6 tw-py-3">Trending</button></li>`（Trending / Recently added / Last updated /
 *     Most popular / Most subscribers / Highest rated / Total mods / Alphabetical，全英文）。
 *     点 "Most popular" 后 URL 变 `?_sort=-downloads_total`，触发器文案同步变 Most popular。
 *   · 上线时间/我的库/平台是原生 `<select>`（label 已由本脚本的 select option 规则中文化，
 *     `value` 仍是 Today / Last week …，选中后 URL 变 `?timespan=Today`）。
 * 两套控件共用这一份译法，同一选项在任何控件里写法一致。 */
const MODIO_SORT_ZH = Object.freeze({
    'Trending': '热门趋势',
    'Recently added': '最近添加',
    'Last updated': '最后更新',
    'Most popular': '最受欢迎',
    'Most subscribers': '订阅最多',
    'Highest rated': '评分最高',
    'Total mods': '模组总数',
    'Alphabetical': '按名称排序',
});

/* ---- 相对时间缩写与复合形态（v1.0.16）----
 * 实页取证见 docs/evidence/modio-v116-probe.md §5（headless Playwright 真实 DOM）：
 *   容器 div.tw-relative.tw-w-fit.tw-inline-block，实取值 27m ago / 1h ago / 2h ago /
 *   6mo ago / 1d ago / 1w ago / 1y ago；依赖卡片里是拆分形态
 *   「Updated + <div>2y 6mo</div> + ago」（ago 是下一个文本节点）。
 * 站点用缩写单位（s/m/h/d/w/mo/y），v1.0.15 之前的 patterns 只认全拼（minute(s) ago 等），
 * 因此这些值全部漏译。这里只把「数字 + 单位」序列整串消化掉，任何未预期的残渣都原样返回。 */
const MI_REL_UNITS = Object.freeze({ s: '秒', m: '分钟', h: '小时', d: '天', w: '周', mo: '个月', y: '年' });

function miRelTime(all, body, ago) {
    const re = /(\d+)\s*(mo|[smhdwy])/gi;
    const parts = [];
    let consumed = 0;
    let hit;
    while ((hit = re.exec(body))) {
        const unit = MI_REL_UNITS[hit[2].toLowerCase()];
        if (!unit) return all;
        parts.push(hit[1] + ' ' + unit);
        consumed += hit[0].replace(/\s+/g, '').length;
    }
    /* 必须整串被消化：还剩没认出来的字符就不翻（宁可漏译也不改写未知文本） */
    if (!parts.length || consumed !== body.replace(/\s+/g, '').length) return all;
    return parts.join(' ') + (ago ? '前' : '');
}

const MI_REL_PATTERNS = [
    [/^((?:\d+\s*(?:mo|[smhdwy])\s*)+)\s*(ago)?$/i, miRelTime],
];

SITES.push({
    id: 'modio',
    name: 'mod.io',
    match: /(^|\.)mod\.io$/,
    /* 元数据可达性：一方网页主机两个 —— 主站（门户/游戏页/模组页/合集页/官网）与文档站。
     * 接口与 CDN 都不在这些主机上（api.mod.io / *.mod.io 的静态域不写 @match）。 */
    hosts: ['mod.io', 'docs.mod.io'],

    /* 忽略区域：
     *   · 代码块与输入框（用户内容）
     *   · h1/h2/h3：游戏名、模组名、详情页标题
     *   · 描述 / 评论 / 更新日志正文：站点统一用 .mod-content / .mod-view-text 渲染
     *   · 作者 / 用户链接：`a[href*="/u/"]`（形如 /g/<game>/u/<name>）
     *   · 模组卡片锚点 `a[href*="/m/"]`：**整张卡片默认保护**（v1.0.12 复验修正）
     * 实机结构（2026-12 抓取 https://mod.io/g/snowrunner，原文见 docs/evidence/modio-2026-12.md §8）：
     *   <a href="/g/snowrunner/m/<slug>" class="…">                                   ← 整张卡片
     *     <span class="tw-text-md tw-font-bold tw-line-clamp-2 tw-break-words">标题</span>   ← 用户文本
     *     <a href="/g/snowrunner/u/gaskellgames">Gaskellgames</a>                      ← 作者
     *     <span class="sr-only">Total downloads 9.5M</span><span>9.5M</span>           ← a11y 标签 + 可见值
     *     <button …><span class="tw-transform">Subscribe</span></button>                ← 真实控件
     *     <button …><span class="sr-only">Add to collection</span></button>
     *   </a>
     * 卡片标题是用户文本，完全可能正好叫 Subscribe / Collections / 甚至 "Total downloads 9.5M"，
     * 因此卡片锚点整体按「保护」处理：只有站点真实控件（button）与统计标签（span.sr-only）
     * 由下面两条 scoped 规则的 allow 放行，作者、图片 alt 与卡片里其它文字一个字节都不动。 */
    ignore: [
        'pre', 'code', 'kbd', 'textarea', '[contenteditable="true"]',
        'h1', 'h2', 'h3',
        '[class*="mod-content"]', '[class*="mod-view-text"]',
        'a[href*="/u/"]', 'a[href*="/m/"]',
        'script', 'style', 'noscript',
    ].join(','),

    /* 非 HTML 页型：@match 覆盖整个 mod.io / docs.mod.io 之后，接口/静态资源/下载流一律不启动引擎 */
    skipPages: ['asset'],

    /* 合集页与游戏页共用同一套标签与卡片外壳，词条直接复用 game 组 */
    alias: { collection: 'game', mods: 'game' },

    detect(path, host) {
        /* 文档站（docs.mod.io，Docusaurus）：只装 docs 词条；静态资源与搜索索引不启动 */
        if (host && host.indexOf('docs.mod.io') === 0) {
            if (/^\/(?:assets|img|fonts|search-index|sitemap)/i.test(path)) return 'asset';
            if (/\.(?:json|js|mjs|css|map|png|jpe?g|webp|avif|gif|svg|ico|woff2?|xml|txt)$/i.test(path)) return 'asset';
            return 'docs';
        }
        if (path === '/' || path === '') return 'home';
        /* 接口、静态资源、下载流、图片/字体目录：不是 HTML 文档 */
        if (/^\/(?:api|static|images|fonts|videos|srv|assets|download)(?:\/|$)/i.test(path)) return 'asset';
        if (/\.(?:json|js|mjs|css|map|png|jpe?g|webp|avif|gif|svg|ico|woff2?|zip|7z|rar|dll)$/i.test(path)) return 'asset';
        if (/^\/g\/?$/.test(path)) return 'games';
        /* 游戏内模组列表 https://mod.io/g/<game>/m（无 slug 段）：v1.0.13 及以前落到 global 页型，
         * 结果原生筛选（上线时间 / 平台 / 排序）与区块标题一条词库都没装载，整页仍是英文。
         * 这是独立页型（mods），词库 alias 到 game，筛选枚举与区块标题在下面的 scoped 规则里
         * 显式带上本页型；带 slug 的详情页仍由下一条规则判成 mod（不在本次改动范围）。
         * v1.0.15：Add 菜单实链实测 Guides 落 /g/<game>/r、Collections 落 /g/<game>/c，
         * 两者与 /g/<game>/m 是同一套列表外壳（同样的结果计数、筛选面板与卡片），
         * 因此**列表层**一并判成 mods；详情层（/g/<game>/r/<slug>、/g/<game>/c/<slug>）
         * 本轮显式不扩，仍落到 global，避免把未取证的详情结构当成已适配。 */
        if (/^\/g\/[^/]+\/(?:m|r|c)\/?$/.test(path)) return 'mods';
        if (/^\/g\/[^/]+\/m\//.test(path)) return 'mod';
        if (/^\/g\/[^/]+\/collections(?:\/|$)/.test(path)) return 'collection';
        if (/^\/g\/[^/]+\/?$/.test(path)) return 'game';
        return 'global';
    },

    dict: {
        /* ---------------- 全站：官网顶栏 / 页脚 / 门户通用 ---------------- */
        /* 实测：首页 nav 为 Open game portal / Features / Status / Support / Documentation /
         * Repositories / Brand；页脚为 Terms of Use / Privacy Policy / Cookies / DMCA /
         * About / Blog / Careers / Contact。Previous / Next 是门户列表与卡片轮播的翻页按钮。 */
        global: {
            'Open game portal': '打开游戏门户',
            'Features': '功能',
            'Status': '运行状态',
            'Support': '支持',
            'Documentation': '文档',
            'Repositories': '代码仓库',
            'Brand': '品牌',
            'Terms of Use': '使用条款',
            'Privacy Policy': '隐私政策',
            'Cookies': 'Cookie 设置',
            'DMCA': 'DMCA',
            'About': '关于',
            'Blog': '博客',
            'Careers': '招聘',
            'Contact': '联系我们',
            /* 站点顶栏（实测 /g/snowrunner、/g/drg）：Recent / Add / Log in；
             * Cookie 同意条：Manage your settings / Essential Only / Allow All。 */
            'Recent': '最近',
            'Add': '添加',
            'Log in': '登录',
            'Log In': '登录',
            /* 游戏页工具栏的「Link account」（真实 DOM 2026-12-11，/g/cyberpunk-2077/m）：
             *   <button class="… mod-btn-secondary …"><div…><span>Link account</span></div></button>
             * 站点自己的中文界面没有本地化这条按钮；它落在筛选工具栏，不在卡片/UGC 区。 */
            'Link account': '关联账户',
            'Manage your settings': '管理你的设置',
            'Essential Only': '仅必要项',
            'Allow All': '全部允许',
            'Previous': '上一页',
            'Next': '下一页',
            /* 聊天抽屉（Chat / You do not have any messages）**不进 global**：
             * 抽屉结构已取证，规则按 role=menu 的浮层根定域（见下面 MODIO_CHAT_DRAWER 两条
             * scoped 规则），不会按部分类名或 body 翻别处同名的标签与 UGC。 */

            /* ---------------- 门户与站点的真实控件（v1.0.13 实机复验） ----------------
             * 实机取样（2026-12，未登录 Chromium）：
             *   · 官网顶栏「Studios」列下是 <button>Integrate a game</button>（落地页入口）
             *   · 门户 /g 的搜索框是 <input class="… mod-placeholder-input" placeholder="Search games (Ctrl+K)">
             *     游戏页同一个控件是 placeholder="Search  (Ctrl+K)"（站点原文两个空格，归一化后同键）
             *   · 顶栏通知按钮的文字是 You have unread notifications（未读时有角标，读屏文本不变）
             *   · 页脚栏目：Resources / Case studies / Legal（Case studies 下列的是游戏名，UGC 不动）
             *   · 门户与游戏页的筛选条是三组原生 <select>（见下面的取值），站方维护的固定枚举
             *   · 游戏页标签页在窄屏下渲染成 <button><span class="sr-only">About and support</span></button>
             * 以上都是站方固定文案，与模组名/作者/描述/标签无关。 */
            'Integrate a game': '接入游戏',
            'About and support': '关于与支持',
            'Search games (Ctrl+K)': '搜索游戏（Ctrl+K）',
            'Search (Ctrl+K)': '搜索（Ctrl+K）',
            'You have unread notifications': '你有未读通知',
            'Resources': '资源',
            'Case studies': '案例研究',
            'Legal': '法律',
            'ISO 27001 certified': 'ISO 27001 认证',

            /* ---------------- 门户筛选枚举（v1.0.13） ----------------
             * 上线时间 / 排序 / 两组 All 的取值是站方受控枚举，但**只属于筛选控件**：它们现在挂在
             * `select option` 的 scoped 规则里（见文件末尾「门户 / 游戏页 / 合集页的筛选枚举」），
             * 不再进 global。否则社区自由标签、文档与法律正文、普通用户内容里恰好写成
             * Last week / Trending / All 的短词会被连带翻译。 */

        },
        /* ---------------- 官网首页 https://mod.io/ ---------------- */
        /* 实测 main 文本：Product / Studios / Company / "Enable, Create, Play." / Get started /
         * Chat to our team / The trusted platform for top publishers and studios /
         * "Official mod & UGC support in 4 simple steps" / 步骤标题 Ideate-Enable-Create-Play。 */
        home: {
            'Product': '产品',
            'Studios': '工作室',
            'Company': '公司',
            'Enable, Create, Play.': '启用、创作、畅玩。',
            'Get started': '开始使用',
            'Chat to our team': '联系我们团队',
            'The trusted platform for top publishers and studios': '顶级发行商与工作室信赖的平台',
            'Official mod & UGC support in 4 simple steps': '四步实现官方模组与 UGC 支持',
            'Ideate': '构思',
            'Enable': '接入',
            'Create': '创作',
            'Play': '畅玩',

            /* ---------------- 首页固定段落 / 特性列表 / 分步文案（v1.0.13 实机复验） ----------------
             * 全部取自 2026-12 未登录 Chromium 的 mod.io 首页 DOM（`bsk get-html` 后的真实节点），
             * 只收站方自己写的营销文案；游戏名（Baldur's Gate 3 / SnowRunner / Crypt of the NecroDancer）、
             * 品牌（mod.io / Unreal / Unity / SDK / SSO / UGC / PC / VR / ISO 27001）、数字与百分比
             * （3.5B+ / 90%↑ / 1500% / 2%）一个字节都不动。
             * 站点把部分大标题按 <br> 拆成两个文本节点（`Cross-platform UGC on` + <br> +
             * ` all systems & stores`），因此个别标题按**片段**登记，拼起来才是完整中文句子；
             * 拆法与实机 DOM 一致，见 test/modio.test.mjs 的首页夹具。 */
            'mod.io provides a trusted solution for the delivery of user generated content & mods in-game on PC, Console, Mobile & VR':
                'mod.io 为 PC、主机、移动端与 VR 平台上的用户生成内容与游戏内模组提供可靠的分发方案',
            'White label integration in-game & out': '游戏内外白标集成',
            'End-to-end content management': '端到端内容管理',
            'Live metrics & insights dashboards': '实时指标与洞察仪表盘',
            'Premium UGC Monetization solutions': '高级 UGC 变现方案',
            'Share your UGC goals with us. Plan UGC into your roadmap. Forecast UGC impact on revenue':
                '与我们分享你的 UGC 目标，把 UGC 写进路线图，并预测 UGC 对收入的影响',
            'Address UGC loading in engine. Integrate mod.io SDK & plugins. Confirm mod.io service tier':
                '在引擎内接入 UGC 加载，集成 mod.io SDK 与插件，确认 mod.io 服务档位',
            'Confirm & endorse creation tools. Onboard & activate creators. Launch your custom UGC portal':
                '确认并认可创作工具，引入并激活创作者，上线你的定制 UGC 门户',
            'Release UGC on all systems. Monitor engagement & activity. Retain (90%↑) & sell more (23%↑)':
                '在所有平台发布 UGC，监测互动与活跃度，留住玩家（90%↑）并提升销量（23%↑）',
            /* 分节标签在实机里是独立的大写节点（<p class="tw-w-fit tw-text-md">ENABLE</p>） */
            'ENABLE': '接入',
            'CREATE': '创作',
            'PLAY': '畅玩',
            /* <br> 拆分的三段标题：Cross-platform UGC on ⏎ all systems & stores */
            'Cross-platform UGC on': '跨平台 UGC',
            'all systems & stores': '覆盖所有平台与商店',
            "The revolution isn't coming, it's already here. Be a UGC pioneer with mod.io.":
                '变革已经到来，不必再等。与 mod.io 一起做 UGC 的先行者。',
            'No matter the size of studio or publisher, we offer the best-in-class solution for implementing UGC & mods. From a no-lift web solution to a bespoke white-label experience, we have all angles covered.':
                '无论工作室或发行商规模大小，我们都提供一流的 UGC 与模组落地方案。从无需改造的网页方案到量身定制的白标体验，各种场景都已覆盖。',
            /* 工具包标题是 <p>The total UGC & mod toolkit for <i>all</i> games</p>：三段分别登记 */
            'The total UGC & mod toolkit for': 'UGC 与模组工具包，覆盖',
            'all': '所有',
            'games': '游戏',
            'End to end content management, integrated in-game and out, powered by easy to use dashboards, SDKs, and plugins. Backed by bleeding edge features and moderation tools.':
                '游戏内外一体化的端到端内容管理，由易用的仪表盘、SDK 与插件驱动，背后是前沿功能与审核工具。',
            'The solution for all engines': '适用于所有引擎的方案',
            "Whether you're using Unreal, Unity, or a custom engine, our plugins and SDKs have you covered. We make integration quick and easy.":
                '无论你使用 Unreal、Unity 还是自研引擎，我们的插件与 SDK 都能覆盖，让集成又快又简单。',
            'White Label': '白标',
            'Features including custom SSO and an Embedded UGC Hub on your site give you control over all touch points and branding.':
                '自定义 SSO 与嵌入你站点的 UGC 中心等功能，让你掌控所有触点与品牌呈现。',
            'Modular In-Game UI': '模块化游戏内界面',
            "Use our pre-built customizable modular in-game UIs for Unity and Unreal to easily showcase your community's creativity.":
                '使用我们为 Unity 与 Unreal 预置的可定制模块化游戏内界面，轻松展示社区的创造力。',
            'Targeted releases & moderation': '定向发布与审核',
            'Per-platform Moderation allows for easy version control and targeted releases across PC, console, and mobile.':
                '按平台分别审核，便于版本控制，并可在 PC、主机与移动端定向发布。',
            'UGC Monetization Solutions': 'UGC 变现方案',
            'A turnkey UGC monetization functionality': '开箱即用的 UGC 变现能力',
            /* 变现段里有内联链接（contact us）：文本节点在链接前断开，按前缀整节点登记，
             * 链接文字单独一条（同一段里的固定 UI），句末标点由站点自己的节点保留。 */
            'Cross-platform & secured premium UGC Marketplace, adaptable for any game; with a partner program, creator self onboard, customizable revenue share, and creator payouts. For more information,':
                '跨平台、安全的高级 UGC 市场，适配任何游戏；含合作伙伴计划、创作者自助入驻、可定制分成与创作者结算。如需了解更多，',
            'contact us': '联系我们',
            /* <br> 拆分的信任段：The trusted platform for ⏎ top publishers and studios */
            'The trusted platform for': '顶级发行商与',
            'top publishers and studios': '工作室共同信赖的平台',
            /* 统计条：数字在 <p class="tw-font-bold tw-text-5xl">，标签是 tw-uppercase 的大写文本 */
            'Downloads': '下载量',
            'Monthly active users': '月活跃用户',
            'UGC creators': 'UGC 创作者',
            'Live games': '在线游戏',
            /* <br> 拆分的 CREATE 段标题：Build and engage with your ⏎ community in a safe space */
            'Build and engage with your': '与你的社区在安全空间中',
            'community in a safe space': '共同构建与互动',
            /* 该段说明里有粗体 your 与后续节点：三段分别登记，数字与标点保持原样 */
            'Drive sales and push retention with a content pipeline that never runs dry; focused on quality, safety, and':
                '以永不枯竭的内容管线拉动销量与留存；聚焦质量、安全与',
            'your': '你的',
            'brand.': '品牌。',
            'Powerful Moderation Tools': '强大的审核工具',
            'All content passes through four levels of checks, giving you peace-of-mind that your community and brand are in safe hands.':
                '所有内容都要经过四层检查，让你的社区与品牌安全无忧。',
            'Accessible Dashboards': '易用的仪表盘',
            'From community managers to devs and data analysts, our powerful and intuitive dashboards allow your team to easily get what they need. Safely share access using multiple permission tiers.':
                '从社区经理到开发与数据分析人员，强大而直观的仪表盘让团队随手拿到所需数据，还可通过多级权限安全地共享访问。',
            'In-game discovery': '游戏内内容发现',
            'Make UGC available in-game, out of the box. Fully branded menus, console compliant, and memory efficient.':
                '开箱即可在游戏内提供 UGC：品牌化菜单、符合主机规范，且内存占用低。',
            'Community Engagement': '社区运营',
            'Run themed events and contests to engage top creators, providing a steady flow of content post-launch. Spotlight events and content to guide lulls in your marketing calendar.':
                '举办主题活动与赛事来激活头部创作者，让上线后的内容稳定产出；用专题活动与内容填补营销节奏的空档。',
            'Rules Engine Moderation': '规则引擎审核',
            'Scalable, smart moderation that you control. Define automated rules and actions, and hook into AI or other external tools.':
                '由你掌控的可扩展智能审核：自定义自动化规则与处置动作，并可对接 AI 或其它外部工具。',
            'Advanced Metrics': '进阶指标',
            'Measure the impact, health, acquisition and retention of your content. Highlight trends, identify top creators, and export actionable insights.':
                '衡量内容的影响、健康度、获取与留存；发现趋势、识别头部创作者，并导出可执行的洞察。',
            'Insider Invite': '内测邀请',
            'Give selected creators from your community Early Access to test and create before taking integration live, ensuring a wealth of content on day one.':
                '让社区中的精选创作者提前拿到访问权限进行测试与创作，上线首日就有丰富内容。',
            /* <br> 拆分的 PLAY 段标题 */
            'Unlimited content: in-game & out': '内容无限：游戏内与站外',
            'Easily accessible UGC & mods for all your players - in-game and on your website. Drive sales and keep your community invested.':
                '让所有玩家都能轻松获取 UGC 与模组 —— 游戏内与你的网站上都是如此；拉动销量，让社区持续投入。',
            'Keep them coming back': '让玩家持续回归',
            'Provide content to drive longtail retention. Games live with mod.io for over two years have maintained daily concurrent user counts within 50% of their peak on average.':
                '用内容驱动长尾留存：接入 mod.io 两年以上的游戏，日均同时在线人数与峰值的差距平均不超过 50%。',
            'Feed your hungry community': '满足渴望内容的社区',
            'Everyone wants more content. Always. Providing in-game UGC & mods, compared to a third-party source, increases the consumption of UGC by 1500%.':
                '每个人都想要更多内容，永远如此。与第三方来源相比，在游戏内提供 UGC 与模组可让 UGC 消费量提升 1500%。',
            'Give them what they want': '给他们想要的',
            'Alongside a built-in search engine and filtering, our algorithms automatically surface the highest quality content for your community. Use these insights into trending content to drive future development decisions or marketing strategy.':
                '除内置搜索与筛选外，我们的算法会自动为你的社区呈现最高质量的内容；再借助热门内容洞察来指导后续开发决策或营销策略。',
            'Lead the way on console': '在主机平台抢占先机',
            'Providing mods & UGC to your console community is the natural evolution when it comes to content. Under 2% of games on console support UGC. Console communities on mod.io explore five times as much content as their PC counter-parts.':
                '为主机社区提供模组与 UGC 是内容演进的自然一步：主机游戏中支持 UGC 的不足 2%，而 mod.io 上的主机社区浏览内容的量是 PC 同行的五倍。',
            'Trusted and chosen by industry leaders': '行业领袖的选择与信赖',
            /* 案例卡：标题是游戏名（UGC/品牌，保持原文），只有站方写的说明句进词库 */
            "A critical success for official mod-support! How Baldur's Gate 3 mod support is built using mod.io white-label & cross-platform solutions.":
                "官方模组支持的口碑成功案例！Baldur's Gate 3 的模组支持如何基于 mod.io 白标与跨平台方案构建。",
            "How SnowRunner's cross-platform mod support contributed to a longer lifecycle, and increased player engagement & conversion.":
                'SnowRunner 的跨平台模组支持如何延长产品生命周期，并提升玩家互动与转化。',
            'Brace Yourself Games & Vortex Buffer pioneer work to bring cross-platform multiplayer mods, including scripting, from PC to consoles & mobile phones.':
                'Brace Yourself Games 与 Vortex Buffer 的开创性工作：把含脚本的跨平台多人模组从 PC 带到主机与手机。',
            /* 页尾独立 CTA 推广块（广告净化会隐藏整块，汉化仍要能翻：
             * cleanup.js 的 modioHomeCtaBlock 按中英双态比对这两句，改动时两边同步） */
            "Let's unlock your game's community potential": '释放你的游戏社区潜力',
            'Want to know more about what we can do for your game or a demo?':
                '想进一步了解我们能为你的游戏做些什么，或者看看演示吗？',
        },

        /* ---------------- 游戏门户列表 https://mod.io/g ---------------- */
        /* 实测：标题 h5 "Games"；卡片统计 "Total mods" / "Total dowloads"（站点原文少一个 n）/
         * "Today's downloads"；顶部结果数 "356 Games shown"；筛选区标签 "Platforms:" / "Date live:"；
         * 分页 "Page 1…"。筛选**取值**（含两组 All 与 Last day …）都在原生 <select> 的 option 里，
         * 走的是文件末尾那条 `select option` 的 scoped 规则，这里不再登记页面级的通用短键。 */
        games: {
            'Games': '游戏',
            'Total mods': '模组总数',
            'Total dowloads': '总下载量',
            "Today's downloads": '今日下载量',
            'Platforms:': '平台：',
            'Date live:': '上线时间：',
        },

        /* ---------------- 游戏页 https://mod.io/g/<game> ---------------- */
        /* 实测：标签 Featured / Mods / Collections / Guides / About & support；
         * 排序 Trending 在筛选条的第三条原生 <select> 里（与门户同一个组件，走文件末尾的
         * `select option` 规则，不在本页型登记页面级短键）；卡片统计 Total downloads / Filesize /
         * Today's downloads；订阅按钮 Subscribe / Subscribed；合集按钮 Add to collection。 */
        game: {
            'Featured': '精选',
            'Mods': '模组',
            'Collections': '合集',
            'Guides': '指南',
            'About & support': '关于与支持',
            'Total downloads': '总下载量',
            'Filesize': '文件大小',
            "Today's downloads": '今日下载量',
            'Subscribe': '订阅',
            'Subscribed': '已订阅',
            'Add to collection': '加入合集',
        },

        /* ---------------- 模组详情页 https://mod.io/g/<game>/m/<slug> ---------------- */
        /* 实测：面包屑末段 Mods；标签 Description / Discussion / Dependencies；
         * 动作 Add to collection / Share / Report；订阅 Subscribe / Subscribed；
         * 评价标签 Overwhelmingly Positive；侧栏 Total downloads / Today's downloads /
         * Subscribers / Last updated / Date live / ID / Copy mod ID / TAGS。 */
        mod: {
            'Description': '描述',
            'Discussion': '讨论',
            'Dependencies': '依赖项',
            'Share': '分享',
            'Report': '举报',
            'Subscribers': '订阅者',
            'Last updated': '最后更新',
            'Date live': '上线日期',
            'Copy mod ID': '复制模组 ID',
            'TAGS': '标签',
            'Overwhelmingly Positive': '好评如潮',
            /* 详情页同样是这几个固定控件（game 词库不在本页型装载，故此处重复登记同译） */
            'Subscribe': '订阅',
            'Subscribed': '已订阅',
            'Add to collection': '加入合集',
            'Filesize': '文件大小',
            'Total downloads': '总下载量',
            "Today's downloads": '今日下载量',
        },
    },

    /* 官网首页大标题在 <h1> 里，而 h1 属于 UGC 保护（游戏名/模组名）：这条规则用 allow
     * 只在首页把 h1 放行，词表里只有站点自己的固定标语。 */
    scoped: [
        {
            pages: ['home'],
            selector: 'h1',
            allow: 'h1',
            dict: {
                'Enable, Create, Play.': '启用、创作、畅玩。',
            },
        },
        /* ---------------- 模组卡片：默认整张保护，只放行真实控件与统计标签 ----------------
         * 上面 ignore 已把 `a[href*="/m/"]` 整棵保护（卡片标题是用户文本）。这两条规则用 allow
         * 只穿透「卡片里的真实站点控件」：
         *   · 动作按钮：实机 <button …><span class="tw-transform">Subscribe</span></button>
         *     与 <button …><span class="sr-only">Add to collection</span></button>
         *   · 统计标签：实机 <span class="sr-only">Total downloads 9.5M</span>（可见值在旁边的
         *     <span>9.5M</span>，纯数值不会被任何词条/正则命中，原样保留）
         * pages: 'all'：卡片同时出现在游戏页、合集页、门户结果与模组页侧栏，锚点本身已经限定了范围，
         * 出了卡片锚点这两条选择器什么也不命中。标题既不在 button 里也不是 span.sr-only，
         * 所以标题恰好叫 Subscribe / Collections / "Total downloads 9.5M" 时保持原文。 */
        {
            pages: 'all',
            selector: 'a[href*="/m/"] button',
            allow: 'a[href*="/m/"] button',
            dict: {
                'Subscribe': '订阅',
                'Subscribed': '已订阅',
                'Add to collection': '加入合集',
            },
        },
        {
            pages: 'all',
            selector: 'a[href*="/m/"] span.sr-only',
            allow: 'a[href*="/m/"] span.sr-only',
            patterns: [
                [/^Total downloads (.+)$/, '总下载量 $1'],
                [/^Filesize (.+)$/, '文件大小 $1'],
                [/^Today's downloads (.+)$/, '今日下载量 $1'],
                [/^Subscribers (.+)$/, '订阅者 $1'],
                [/^Last updated (.+)$/, '最后更新 $1'],
                [/^Date live (.+)$/, '上线日期 $1'],
            ],
        },
        /* ---------------- 门户 / 游戏页 / 合集页的筛选枚举（v1.0.13，定点修正） ----------------
         * 实机是**原生 <select>**（2026-12 抓取 https://mod.io/g 与 /g/snowrunner，见
         * docs/evidence/modio-2026-12.md §8.2）：<select class="tw-flex tw-flex-1 …">
         *   <option value="">All</option> …
         *   平台（全是品牌/系统名，一个字节都不翻）：All / Windows / Mac / Linux / Android / iOS /
         *         XBOX One / XBOX Series X/S / PlayStation 4 / PlayStation 5 / Nintendo Switch /
         *         Nintendo Switch 2 / Oculus
         *   上线时间：All("") / All(-1) / Last day / Last week / Last month / Last 3 months / Last year
         *   排序：Trending / Recently added / Last updated / Most popular / Total mods / Alphabetical
         * 这些是站方维护、跨游戏一致的受控枚举，但**只在真实 <select> 的 option 里**生效：
         * 社区自由标签（SnowRunner 的 Truck / Car / 4x4 / Vehicle Tweak …）、docs 文档正文、
         * 法律/条款正文与普通用户内容里恰好写成 All / Trending / Last week 的短词都不会被连带翻译。
         * option 的 value 属性一个字节都不动（引擎只改文本节点）。 */
        {
            /* v1.0.14 增补（实机 https://mod.io/g/snowrunner/m，独立干净 Chromium，200）：
             * 游戏内模组列表页有三组原生 <select>，实机取值为
             *   上线时间 All / Today / Last week / Last month / Last 3 months / Last year
             *   排序     Trending / Recently added / Last updated / Most popular /
             *            Most subscribers / Highest rated / Alphabetical
             * 因此把 `mods` 页型一并纳入本规则，并补 Today / Most subscribers / Highest rated 三条；
             * option 的 value 属性（all / today / trending …）一个字节都不动。 */
            pages: ['games', 'game', 'collection', 'mods'],
            selector: 'select option',
            dict: {
                'All': '全部',
                'Today': '今天',
                'Last day': '最近一天',
                'Last week': '最近一周',
                'Last month': '最近一月',
                'Last 3 months': '最近三个月',
                'Last year': '最近一年',
                /* 排序枚举与自定义排序菜单共用同一份译法（v1.0.18，见文件头 MODIO_SORT_ZH） */
                ...MODIO_SORT_ZH,
            },
        },
        {
            /* ---- v1.0.18：自定义排序菜单的选项行（实机 2026-12-11，/g 与 /g/cyberpunk-2077/m）----
             *   <div role="dialog" aria-modal="true" aria-labelledby="input114">
             *     <li><button class="tw-flex tw-items-center tw-justify-between tw-w-full tw-px-6 tw-py-3">
             *       Trending</button></li> …
             * 只认这一层行按钮（选择器含完整类名串），标题/关闭按钮在下一个带 include 的规则里。
             * 打开是纯客户端状态切换，没有 URL 之外的副作用；词表与原生 select 同源。 */
            pages: ['games', 'game', 'mods', 'collection'],
            selector: 'div[role="dialog"] button.tw-flex.tw-items-center.tw-justify-between.tw-w-full.tw-px-6.tw-py-3',
            dict: MODIO_SORT_ZH,
        },
        {
            /* ---- 同一菜单的标题与关闭按钮 ----
             * 用 include 锚点（菜单里必须有归一化文本为 "Sort by" 的标题）定域，别的 dialog 不进来；
             * 标题是 h2（站点 ignore 里有 h1-h3），因此 allow 只放行这一层 h2 与按钮。 */
            pages: ['games', 'game', 'mods', 'collection'],
            selector: 'div[role="dialog"]',
            include: 'Sort by',
            allow: 'div[role="dialog"] h2, div[role="dialog"] button',
            dict: {
                'Sort by': '排序依据',
                'Close': '关闭',
            },
        },
        {
            /* ---- 排序触发器：可见的当前值 + 读屏标签 ----
             *   <button aria-label="Sort by Recently added">Recently added</button>
             * 可见文本按 MODIO_SORT_ZH 翻；aria-label 用函数模式只换尾部，未知取值原样保留。 */
            pages: ['games', 'game', 'mods', 'collection'],
            selector: 'button[aria-label^="Sort by" i]',
            dict: MODIO_SORT_ZH,
            patterns: [
                [/^Sort by (.+)$/, (all, tail) => '排序依据：' + (MODIO_SORT_ZH[tail] || tail)],
            ],
        },
        /* ============== v1.0.15 实机补采（https://mod.io/g/drg/m，独立干净 Chromium） ==============
         * 下面这一组规则全部来自实页 DOM（结构见 docs/evidence/modio-2026-12.md §10）：
         * 结果计数、筛选条前缀、筛选面板折叠组与选项、卡片徽标与溢出计数、Add 菜单、页脚法务链接。
         * 共同口径：只认**真实结构锚点**（引擎的 include 锚点只支持 summary / [aria-label] /
         * h1-h4 / legend，span 标题用不了），词表只收站方受控文案，用户内容与同名自由标签保持原文。 */
        {
            /* 结果计数：实机 div.tw-w-full.tw-justify-end > div.tw-mr-auto.tw-whitespace-nowrap
             *   > p.tw-text-md.tw-font-medium.tw-truncate   ->   "5,155 mods"
             * 数字、千分位与 K/M/B 原样，只换计数词；没有数字前缀的同形节点不命中。
             * 只装在列表页型（mods），正文里的 "5,155 mods" 不翻。 */
            pages: ['mods'],
            selector: 'div.tw-w-full.tw-justify-end p.tw-text-md.tw-font-medium.tw-truncate',
            patterns: [[/^([\d,.]+[KMB]?)\s+mods?$/i, '$1 个模组']],
        },
        {
            /* 筛选条标签：实机 div.mod-bg-input-hover > span.mod-text-p-xs.tw-text-nowrap，
             * 节点里是「固定前缀 + 站点当前选中值」的**混态**文本（"Date live: Today" /
             * "Sort: Recently added"；选中值被 select 的 option 规则翻过之后变成 "Sort: 最近添加"）。
             * 因此用 rawPatterns（按原始文本、不归一化空白）**只替换前缀**，选中值逐字节保留；
             * 不用全局 /^Sort: / 前缀正则 —— UGC 里以 "Sort:" 开头的正文一个字节都不能动。
             * pages: 'all'：同一组件也出现在 /g/drg/r、/g/drg/c 与 /library（截图 My library 同族标签），
             * 结构锚点本身已经把范围限死在筛选条这一层。 */
            pages: 'all',
            selector: 'div.mod-bg-input-hover > span.mod-text-p-xs.tw-text-nowrap',
            rawPatterns: [
                [/^Date live:\s*/, () => '上线时间：'],
                [/^Sort:\s*/, () => '排序：'],
                [/^My library:\s*/, () => '我的库：'],
                [/^Platforms:\s*/, () => '平台：'],
                [/^Type:\s*/, () => '类型：'],
                [/^Verified:\s*/, () => '验证状态：'],
                [/^Game [Vv]ersion:\s*/, () => '游戏版本：'],
                [/^Tags?:\s*/, () => '标签：'],
            ],
        },
        {
            /* 筛选面板的折叠组标题：实机 div.mod-border-theme-1 > div
             *   > button.tw-w-full.tw-text-left.tw-p-4 > div.tw-justify-between > span.tw-font-medium
             * （同级还有折叠箭头 svg；标题在 span 里，引擎 include 锚点认不到 span，故用结构定域）。
             * 实页三组标题的真实字面：Approval Category / Type / Game Version（首轮 diff 审查修正：
             * 第一组不是 Verified —— Verified 是 Approval Category 组里的一个**选项值**）。 */
            pages: ['mods', 'game', 'collection'],
            selector: 'div.mod-border-theme-1 > div > button.tw-w-full.tw-text-left.tw-p-4 ' +
                '> div.tw-justify-between > span.tw-font-medium',
            dict: {
                'Approval Category': '批准类别',
                'Type': '类型',
                'Game Version': '游戏版本',
                /* v1.0.16：实页第四组标题 Required（组序 Game Version / Approval Category / Type / Required，
                 * 见 docs/evidence/modio-v116-probe.md §1）。 */
                'Required': '必需',
                /* v1.0.18：游戏页的分类树（真实 DOM 2026-12-11，/g/cyberpunk-2077/m）用同一套
                 * 折叠组外壳，组标题是游戏自己的顶级分类：Gameplay / Characters / Weapons /
                 * Vehicles / Other。组名属站方受控分类词表，与下方 Type 枚举同译。 */
                'Gameplay': '玩法',
                'Characters': '角色',
                'Weapons': '武器',
                'Vehicles': '载具',
                'Other': '其它',
            },
        },
        {
            /* 验证状态选项：实机组内 label.mod-input--text-size > input + span，
             * 取值 Verified / Approved / Sandbox。 */
            pages: ['mods', 'game', 'collection'],
            selector: 'div.mod-border-theme-1 label.mod-input--text-size span',
            dict: {
                'Verified': '已验证',
                'Approved': '已批准',
                'Sandbox': '沙盒',
                /* v1.0.16：Required 组两个选项（实页原样 RequiredByAll / Optional）。
                 * 实页 DOM（docs/evidence/modio-v116-probe.md §1）里选项名与计数是**两个独立 span**：
                 *   <span style="word-break: break-word;">RequiredByAll</span>
                 *   <span class="tw-ml-auto tw-pl-1 tw-text-right tw-opacity-50">364</span>
                 * 视觉上贴在一起（截图 RequiredByAll364），但逐节点翻译时只需精确命中名称，
                 * 计数节点是纯数字、不参与任何规则，一位不动。 */
                'RequiredByAll': '全部必需',
                'Optional': '可选',
            },
        },
        {
            /* 类型选项：同组 label.mod-button-transition > input + span，
             * 取值 Cosmetic / Audio / Framework / Gameplay / QoL / Visual / Tools。
             * Game Version 组用的是同一层 label，但文本是版本号（1.39.0 …），不在词表里，原样保留。
             * 社区自由标签（Truck / Car / 4x4 / Vehicle Tweak …）不在词表内，落在同名结构也不翻。 */
            pages: ['mods', 'game', 'collection'],
            selector: 'div.mod-border-theme-1 label.mod-button-transition span',
            dict: {
                'Cosmetic': '外观',
                'Audio': '音频',
                'Framework': '框架',
                'Gameplay': '玩法',
                'QoL': '体验优化',
                'Visual': '视觉',
                'Tools': '工具',
                /* v1.0.16：Type 组实页新增两项（计数同样是独立 span，见上一条注释） */
                'Auto-Verified': '自动验证',
                'Animation': '动画',
                /* v1.0.18：游戏页分类树的**分类项**（真实 DOM 2026-12-11，/g/cyberpunk-2077/m）。
                 * 结构与筛选面板同款：label.mod-button-transition > input + span（勾选框）+ span（名称）
                 * + span.tw-ml-auto（计数，纯数字不参与）。名称是站方受控分类，不是社区自由标签；
                 * 站点自己在中文界面下用的就是下面这套写法（取同一批词，保证两种语言下一致）。
                 * 未收录的分类名保持原文——词表只收有实测证据的词。 */
                'Combat': '战斗',
                'Quickhacking': '快速破解',
                'Cyberware': '义体',
                'Mods and Attachments': '模组和插件',
                'Other Gameplay': '其它玩法',
                'Visual Effects and Graphics': '视觉效果和图形',
                'Models and Textures': '模型和纹理',
                'Lighting and Weather': '光照和天气',
                'Character Customization': '人物自定义',
                'Hair': '发型',
                'Clothes': '服装',
                'Faces': '面部',
                'Cosmetic Cyberware': '外观义体',
                'Eyes': '眼睛',
                'Other Customization': '其它自定义',
                'Handguns': '手枪',
                'Two-Handed': '双手枪械',
                'Melee': '近战',
                'Other Weapons': '其它武器',
                'Cars': '车辆',
                'Bikes': '摩托车',
                'New Content': '新内容',
                'Cheats': '作弊',
                'UI Panels': 'UI 面板',
                'Immersion': '沉浸',
                'Apartments and Locations': '公寓和位置',
                'Photo Mode': '照片模式',
                'Available on Console': '主机可用',
                'Requires Phantom Liberty': '需要《往日之影》',
                'Languages': '语言',
                /* v1.0.18：同一棵分类树里其余实测项（站方中文界面原样，2026-12-11 抓取，
                 * 依次为 Animations / Sound / Cyberpunk: Edgerunners / Show mature content
                 * 与人物分类）。人物分类是**站方分类键**，不是作者内容；同名的模组标题落在
                 * a[href*="/m/"] 与 h2/h3 的 UGC 保护里，本规则只认筛选面板 label 这一层。 */
                'Animations': '动画',
                'Sound': '声音',
                'Cyberpunk: Edgerunners': '《赛博朋克：边缘行者》',
                'Show mature content': '显示成人内容',
                'Other Characters': '其他人物',
                'Songbird': '百灵鸟',
                'Johnny Silverhand': '强尼·银手',
                'Judy Alvarez': '朱迪·阿尔瓦雷兹',
                'Panam Palmer': '帕南·帕尔默',
                'River Ward': '瑞弗·沃德',
                'Kerry Eurodyne': '克里·欧罗迪恩',
                'Goro Takemura': '竹村五郎',
                'Rogue Amendiares': '罗格·阿曼迪亚斯',
                'Jackie Welles': '杰克·威尔斯',
                'Viktor Vektor': '维克多·维克托',
                'Evelyn Parker': '艾芙琳·帕克',
            },
        },
        {
            /* 卡片分类徽标：实机在 a[href*="/m/"] 卡片锚点内
             *   <button class="… tw-rounded-full tw-bg-dark-1 …"><p class="tw-line-clamp-1
             *     tw-text-ellipsis">…</p></button>
             * 卡片默认整棵保护（标题/作者/描述/评论都可能是同名文本），这里用 allow 只放行
             * 这一层真实徽标结构。词表只收站方受控的 Type 枚举（与上面类型选项同译）。
             * 首轮 diff 审查修正：受控类型徽标**目前只在 DRG 取证**（其它社区的同形结构里可能是
             * 该社区自己的自由分类），因此再用「列表页型 + DRG 落点前缀」双重限定：
             * pages:['mods'] 且 a[href^="/g/drg/m/"]。其它社区（如 /g/snowrunner/m/…）的同结构
             * 同名文本一律保持原文（test/modio.test.mjs 有 SnowRunner 反例）。 */
            pages: ['mods'],
            selector: 'a[href^="/g/drg/m/"] button.tw-rounded-full.tw-bg-dark-1 ' +
                '> p.tw-line-clamp-1.tw-text-ellipsis',
            allow: 'a[href^="/g/drg/m/"] button.tw-rounded-full.tw-bg-dark-1',
            dict: {
                'Cosmetic': '外观',
                'Audio': '音频',
                'Framework': '框架',
                'Gameplay': '玩法',
                'QoL': '体验优化',
                'Visual': '视觉',
                'Tools': '工具',
            },
        },
        {
            /* 卡片溢出计数：实机 a[href*="/m/"] 内 div.tw-min-h-5.tw-justify-between
             *   > div.tw-relative.tw-hidden > span.tw-text-right.tw-text-nowrap  ->  "+ 3 more"
             * 站点两种写法都出现（"+ 3 more" 与 "+3 more"），同一条正则覆盖，数字原样。
             * 同样只 allow 这一个真实节点：卡片标题恰好写 "+ 3 more" 时不翻。 */
            pages: 'all',
            selector: 'a[href*="/m/"] div.tw-min-h-5.tw-justify-between ' +
                '> div.tw-relative.tw-hidden > span.tw-text-right.tw-text-nowrap',
            allow: 'a[href*="/m/"] div.tw-min-h-5.tw-justify-between ' +
                '> div.tw-relative.tw-hidden > span.tw-text-right.tw-text-nowrap',
            patterns: [[/^\+\s*(\d+)\s+more$/i, '还有 $1 个']],
        },
        {
            /* 卡片统计的悬停浮层（登录态实点取证）：实机结构
             *   div.tw-relative                                   ← 触发器（祖父）
             *     > div.tw-fixed.tw-pointer-events-none           ← 定位层
             *       > div.tw-rounded.tw-shadow-md.tw-font-normal  ← 真气泡（无 role、无 title）
             * 气泡里是站方固定标签：Total downloads / Today’s downloads（弯撇号 U+2019）/
             * Filesize / Last updated / Notifications。浮层可能挂在卡片锚点内，因此保留 allow
             * 穿透 a[href*="/m/"] 的默认保护；但只放行这一个气泡结构，卡片标题/作者/描述/评论
             * 与自由标签照旧不动。
             * 主题色类（tw-bg-primary / tw-text-primary-text）**不进选择器**：换主题时不至于失配。
             * 直撇号与弯撇号两种形态都登记（同一站点两种都出现过）。 */
            pages: 'all',
            selector: 'div.tw-relative > div.tw-fixed.tw-pointer-events-none ' +
                '> div.tw-rounded.tw-shadow-md.tw-font-normal',
            allow: 'div.tw-relative > div.tw-fixed.tw-pointer-events-none ' +
                '> div.tw-rounded.tw-shadow-md.tw-font-normal',
            dict: {
                'Total downloads': '总下载量',
                "Today's downloads": '今日下载量',
                'Today\u2019s downloads': '今日下载量',
                'Filesize': '文件大小',
                'Last updated': '最后更新',
                'Notifications': '通知',
                /* 聊天入口按钮的悬停提示与统计气泡同一套结构，只是主题色类换成
                 * tw-bg-primary-hover / tw-text-primary-hover-text；选择器不限定主题色，因此同一条规则覆盖。 */
                'Chat': '聊天',
                /* v1.0.16：左轨头像的悬停提示与 Notifications / Chat 是同一个 TooltipHover 气泡结构，
                 * 依据是登录态截图（匿名 headless 左轨只有 Log in，取不到头像）。 */
                'My account': '我的账户',
            },
        },
        {
            /* 聊天抽屉标题（登录态实点取证）：实机
             *   div[role=menu] > div.mod-text-theme > div.tw-h-14.tw-flex.tw-justify-between
             *     > h6.tw-font-bold.tw-text-h6   ->  "Chat"
             * 只认这一条标题链：抽屉里的消息预览同样可能叫 Chat（站内其它 UGC 一样走
             * .mod-content 渲染），不能按抽屉根整棵翻。h6 不在站点 ignore（只忽略 h1-h3），
             * 因此本条不需要 allow。 */
            pages: 'all',
            selector: MODIO_CHAT_DRAWER + ' div.mod-text-theme > div.tw-h-14.tw-flex.tw-justify-between ' +
                '> h6.tw-font-bold.tw-text-h6',
            dict: { 'Chat': '聊天' },
        },
        {
            /* 聊天抽屉空态：实机 div[role=menu] 内
             *   div.mod-text-theme > div.mod-util-scrollbar.tw-overflow-y-auto.mod-input--text-size
             *     > div.tw-px-4.tw-space-x-2.tw-text-xs > span   ->  "You do not have any messages"
             * 只认这条链，不按部分类名或 role=menu 整棵翻。 */
            pages: 'all',
            selector: MODIO_CHAT_DRAWER + ' div.mod-text-theme > div.mod-util-scrollbar' +
                '.tw-overflow-y-auto.mod-input--text-size > div.tw-px-4.tw-space-x-2.tw-text-xs > span',
            dict: { 'You do not have any messages': '你没有任何消息' },
        },
        {
            /* ---- 账户抽屉（左轨头像弹层，登录态实取 DOM）----
             * 依据：docs/evidence/modio-v116-probe.md 新增一节「账户抽屉（登录态实取）」——
             * 登录态 BSK Chrome 实取 HTML + 用户截图；匿名 headless 左轨只有 Log in，头像与抽屉都不出现。
             * 实机结构（原样）：
             *   <div role="menu">
             *     <div class="tw-p-5 md:tw-pt-8">
             *       <a href="/u/<name>">                       ← 头像链接
             *         <p class="tw-font-bold tw-text-md tw-truncate tw-max-w-40">用户名（UGC）</p>
             *         <p class="tw-font-normal tw-opacity-70">View profile</p>
             *       <ul class="tw-w-full tw-mb-6 tw-font-medium tw-space-y-3">
             *         <li><p class="tw-uppercase tw-font-normal tw-opacity-50 tw-mb-6">My account</p></li>
             *         <li><a href="/me/account">General settings</a></li>
             *         <li><a href="/me/privacy">Privacy</a></li>
             *         <li><a href="/me/access">Access</a></li>
             *       </ul>
             *       <button> Log out </button>
             * 定域：selector 取抽屉根 div[role="menu"]（与聊天抽屉同一套语义根）；抽屉在任何页面都可能打开，
             * 因此 pages: 'all'。词表只收抽屉自己的固定文案；用户名节点由 exclude 显式挡掉
             * （p.tw-truncate.tw-max-w-40 与 img），且用户名本来也不在词表里。
             * 头像链接命中站点 ignore 的 a[href*="/u/"]，所以 View profile 用 allow 只放行
             * 抽屉内那一个 p.tw-font-normal.tw-opacity-70；其余 /u/ 链接与卡片锚点照旧整棵保护。 */
            pages: 'all',
            /* 抽屉根仍是 div[role="menu"]，但**必须再加一条结构标记**：聊天抽屉同为 role=menu，
             * 里面的消息预览是 UGC（聊天内容里恰好写 Privacy 时不得翻译，v1.0.15 用例锁定）。
             * 账户抽屉独有 profileNavigation 列表 ul.tw-w-full.tw-mb-6.tw-font-medium.tw-space-y-3，
             * 用它 :has() 定域；角色抽屉（左轨公司/法务）的 ul 没有 tw-mb-6，不会误命中。 */
            selector: 'div[role="menu"]:has(ul.tw-w-full.tw-mb-6.tw-font-medium.tw-space-y-3)',
            /* allow 必须与 selector 带同一条结构限定（code review N6）：
             * 引擎只做 el.closest(rule.allow)，不看 rule.selector，而聊天抽屉同为 role=menu，
             * 只写 'div[role="menu"] p.tw-font-normal.tw-opacity-70' 会连聊天抽屉里的
             * 同结构段落一起放行（聊天消息预览是 UGC）。 */
            allow: 'div[role="menu"]:has(ul.tw-w-full.tw-mb-6.tw-font-medium.tw-space-y-3) p.tw-font-normal.tw-opacity-70',
            exclude: 'p.tw-truncate.tw-max-w-40, img, [class*="mod-content"], [class*="mod-view-text"]',
            dict: {
                /* DOM 文本是 Title Case（My account），抽屉标题的 MY ACCOUNT 是 CSS uppercase */
                'My account': '我的账户',
                'MY ACCOUNT': '我的账户',
                'View profile': '查看个人资料',
                'General settings': '常规设置',
                'Privacy': '隐私',
                'Purchases': '购买记录',
                'Access': '访问权限',
                'Log out': '退出登录',
                'Monetization': '变现',
                'Dashboard': '仪表盘',
                'Sales history': '销售记录',
                'How it works': '运作方式',
            },
        },
        {
            /* Add 菜单（登录态实点取证）：body 直属浮层
             *   <div class="tw-fixed tw-flex tw-flex-col tw-text-left tw-bg-dark-1
             *               mod-global--border-radius tw-shadow-lg tw-z-40">
             *     <button class="mod-btn tw-text-white">Mod</button>          ← 三个按钮都没有 role
             *     <button class="mod-btn tw-text-white">Guide</button>
             *     <button class="mod-btn tw-text-white">Collection</button>
             *   </div>
             * 只改按钮里的文本节点：按钮元素、class、点击行为一个字节不动。
             * 选择器钉浮层的完整类名组合，不用「含 dropdown / chat 之类的部分类名」宽泛写法。 */
            pages: 'all',
            selector: 'div.tw-fixed.tw-flex.tw-flex-col.tw-text-left.tw-bg-dark-1' +
                '.mod-global--border-radius.tw-shadow-lg.tw-z-40 > button.mod-btn.tw-text-white',
            dict: {
                'Mod': '模组',
                'Guide': '指南',
                'Collection': '合集',
            },
        },
        {
            /* 公司 / 法务链接标签：**在左轨底部的导航抽屉里，不是页脚**（v1.0.15 宽屏实页复验：
             * 1510x950 视口下 https://mod.io/g/drg/m 点左轨底部按钮弹出 role=menu 浮层，实取 DOM）：
             *   div[role="menu"].tw-fixed.tw-bg-dark-3
             *     > div.mod-util-scrollbar.mod-text-theme.tw-overflow-x-hidden
             *       > ul.tw-w-full.tw-font-medium.tw-space-y-3
             *         > li > p.tw-uppercase.tw-font-normal      ← 分组标题（DOM 文本 Company / Studios，CSS 大写）
             *         > li > a.mod-button-transition            ← 链接标签（文本在内联 span 里）
             * 实测链接落点：Add your game /g/add/、Terms /terms、Acceptable Use /aup、Privacy /privacy、
             * Refund /refund、Monetization /monetization、Bug Bounty /bugbounty、Trademarks /trademarks、
             * DMCA /report/dmca。Newsletter 只有截图、DOM 未取到独立节点，按同一容器的词表一并覆盖。
             * 只取这条链上的 `p` 与 `a`（不是整个 menu）：抽屉里的其它区块/消息不在本规则内。
             * 文本节点在内联 span 上也能命中 —— lookupScoped 走 `el.closest(selector)`，`a` 是祖先即算。
             * 页脚规则保留（`footer` 元素 + `mod-footer` 类兜底），其它页型仍按页脚翻。
             */
            pages: 'all',
            selector: 'footer, [class*="mod-footer"], ' +
                'div[role="menu"].tw-fixed.tw-bg-dark-3 > div.mod-util-scrollbar.mod-text-theme' +
                '.tw-overflow-x-hidden > ul.tw-w-full.tw-font-medium.tw-space-y-3 > li > p.tw-uppercase' +
                '.tw-font-normal, ' +
                'div[role="menu"].tw-fixed.tw-bg-dark-3 > div.mod-util-scrollbar.mod-text-theme' +
                '.tw-overflow-x-hidden > ul.tw-w-full.tw-font-medium.tw-space-y-3 > li > a.mod-button-transition',
            dict: {
                'COMPANY': '公司',
                'Company': '公司',
                'STUDIOS': '工作室',
                'Studios': '工作室',
                'Newsletter': '订阅通讯',
                'Add your game': '添加你的游戏',
                'Terms': '条款',
                'Acceptable Use': '可接受使用',
                'Privacy': '隐私',
                'Refund': '退款',
                'Monetization': '变现',
                'Bug Bounty': '漏洞赏金',
                'Trademarks': '商标',
                /* DMCA 是法务缩写，保持原文（与页脚断言一致），只登记落点，不进词表 */
            },
        },
        /* ---------------- docs.mod.io（Docusaurus 文档站） ----------------
         * 实机结构（2026-12 抓取 https://docs.mod.io/）：
         *   <a class="skipToContent_fXgn">Skip to main content</a>
         *   <nav class="menu thin-scrollbar menu_SIkG">           ← 左侧文档导航
         *     <a class="menu__link menu__link--sublist">Authentication</a> …
         *   <div class="tocCollapsible_ETCw theme-doc-toc-mobile"><button class="clean-btn tocCollapsibleButton_TO0P">On this page</button></div>
         *   <a class="theme-edit-this-page"><svg class="iconEdit_Z9Sw"/>Edit this page</a>
         *   <button class="clean-btn theme-back-to-top-button backToTopButton_sjWU" aria-label="Scroll back to top">
         *   <button class="DocSearch DocSearch-Button" aria-label="Search (Control+k)"><span class="DocSearch-Button-Placeholder">Search</span>
         * 正文（.theme-doc-markdown.markdown / .col.markdown / article）属于文档内容，不在任何规则里，
         * 因此不会被翻译；侧栏与工具条只按上面这些真实容器定域。 */
        {
            pages: ['docs'],
            selector: '[class*="skipToContent"]',
            dict: { 'Skip to main content': '跳到主要内容' },
        },
        {
            pages: ['docs'],
            selector: 'nav.menu',
            dict: {
                /* 分组标题在 DOM 里是 Title Case，CSS 只做 uppercase，因此两种写法都登记 */
                'Overview': '概览',
                'OVERVIEW': '概览',
                'Game Integration': '游戏集成',
                'GAME INTEGRATION': '游戏集成',
                'Platforms': '平台',
                'PLATFORMS': '平台',
                'Features': '功能',
                'FEATURES': '功能',
                'Support': '支持',
                'SUPPORT': '支持',
                'Welcome': '欢迎',
                'Getting Started': '快速开始',
                'Launch Checklist': '上线清单',
                'Terms & User Consent': '条款与用户同意',
                'Cloud Cooking': '云端打包',
                'Content Discovery': '内容发现',
                'Embed Hub': '嵌入式中心',
                'In-Game UI': '游戏内界面',
                'Moderation': '审核',
                'Monetization': '变现',
                'Multiplayer': '多人游戏',
                'Authentication': '身份验证',
                'Contact Us': '联系我们',
                /* 侧栏里与其它页型同名、但 docs 页型不装 game/mod 词库的条目（同键同译，见 smoke 冲突校验） */
                'Collections': '合集',
                'Dependencies': '依赖项',
                'Metrics': '指标',
                'Third Party Trademark Notices': '第三方商标声明',
                /* PLATFORMS 分组下的两个平台页（v1.0.13 实机侧栏：PC / Console / VR / Mobile）。
                 * PC、VR 与 REST API / C++ SDK / Unreal / Unity / Discord 一样是品牌或代号，保持原文；
                 * Console / Mobile 是站方固定分类名，翻成「主机」「移动端」。 */
                'Console': '主机',
                'Mobile': '移动端',
            },
        },
        {
            pages: ['docs'],
            selector: '[class*="tableOfContents"], [class*="tocCollapsible"], [class*="tocMobile"]',
            dict: { 'On this page': '本页内容' },
        },
        {
            /* 回到顶部按钮：<button class="clean-btn theme-back-to-top-button backToTopButton_sjWU"
             * aria-label="Scroll back to top">（不在 ToC 容器里，单独一条） */
            pages: ['docs'],
            selector: '[class*="backToTopButton"]',
            dict: { 'Scroll back to top': '回到顶部' },
        },
        {
            pages: ['docs'],
            selector: '[class*="theme-edit-this-page"]',
            dict: { 'Edit this page': '编辑本页' },
        },
        {
            pages: ['docs'],
            selector: '[class*="DocSearch-Button"]',
            dict: {
                'Search (Control+k)': '搜索（Ctrl+K）',
                'Search (Control+K)': '搜索（Ctrl+K）',
                'Search': '搜索',
            },
        },
        {
            /* 文档页脚的分页导航：<nav class="pagination-nav"><a>…<div class="pagination-nav__label">Previous</div> */
            pages: ['docs'],
            selector: 'nav[class*="pagination-nav"]',
            dict: { 'Previous': '上一页', 'Next': '下一页' },
        },
        /* ---------------- 顶栏导航 / 平台折叠 / 区块标题 / 移动菜单（v1.0.14） ----------------
         * 实机来源：https://mod.io/g/snowrunner 与 https://mod.io/g/snowrunner/m
         * （独立干净 Chromium，v1.0.13 对照，这些文案仍是英文）。 */
        {
            /* 顶栏三项：<a class="mod-button-transition tw-group" href="/g">…Browse games</a>
             * （/library → My library，/content → My content）。选择器钉在这三个站内落点上，
             * 词库只有这三条固定标签；用户自己的收藏/内容列表标题、模组名不受影响。 */
            pages: 'all',
            selector: 'a.mod-button-transition[href="/g"], a.mod-button-transition[href="/library"], ' +
                'a.mod-button-transition[href="/content"]',
            dict: {
                'Browse games': '浏览游戏',
                'My library': '我的库',
                'My content': '我的内容',
            },
        },
        {
            /* 平台折叠按钮的读屏标签：实机 <button aria-expanded class="… tw-cursor-default"
             * aria-label="3 more platforms">。只翻这个固定模板，数字原样保留。 */
            pages: 'all',
            selector: 'button[aria-expanded].tw-cursor-default',
            patterns: [[/^(\d+) more platforms$/, '还有 $1 个平台']],
        },
        {
            /* 固定区块链接标题：<a href="/g/<game>/m?sort=trending">
             *   <h6 class="tw-text-h6 tw-font-bold">Trending</h6></a>
             * 实机同屏五条：Trending / Recently added / Top rated / Most popular / Last updated。
             * 模组卡片的 /m/<slug> 链接是 UGC（ignore 里整棵保护），这里只认区块链接的 `?` 形态。 */
            pages: ['game', 'mods', 'collection'],
            selector: 'a[href*="/m?"] h6',
            dict: {
                'Trending': '热门趋势',
                'Recently added': '最近添加',
                'Top rated': '评分最高',
                'Most popular': '最受欢迎',
                'Last updated': '最后更新',
            },
        },
        {
            /* 移动端菜单触发按钮（游戏页与模组详情页各一处）：
             *   <a class="tw-size-7 mod-button-transition …" href="#" title="mobile menu trigger">
             * 选择器用**稳定结构**（mod-button-transition + tw-size-7 + href="#"），不用 title：
             * title 被翻成中文后拿它当锚点会失配。词库只登记精确原文这一条。 */
            pages: 'all',
            selector: 'a.mod-button-transition.tw-size-7[href="#"]',
            dict: { 'mobile menu trigger': '打开移动端菜单' },
        },
        /* ============== v1.0.16 实页补采（/g/drg/m 与详情页 tab，headless Playwright） ==============
         * 结构与原文见 docs/evidence/modio-v116-probe.md。下面每条都钉在实页取回的真实结构上；
         * UGC（标题 / 作者 / 描述 / 评论正文）继续由站点 ignore 与 .mod-content 保护，一个字节都不动。 */
        {
            /* ---- 详情页右栏分组标题 ----
             * 实页：
             *   <header class="tw-pt-2 tw-px-4 mod-category-tag">
             *     <div class="tw-flex tw-justify-between tw-items-center"><span>Creators</span></div>
             *   </header>
             * DOM 文本是 Title Case（Tags / Creators / Download files manually），
             * 截图里的 TAGS / CREATORS / DOWNLOAD FILES MANUALLY 是站点 CSS 转的大写，
             * 两种写法都登记（同一键两种形态 → 同译）。栏内的用户名、版本号、文件大小不在词表里。 */
            pages: ['mod'],
            selector: 'header.mod-category-tag',
            dict: {
                'Tags': '标签',
                'TAGS': '标签',
                'Creators': '创作者',
                'CREATORS': '创作者',
                'Download files manually': '手动下载文件',
                'DOWNLOAD FILES MANUALLY': '手动下载文件',
            },
        },
        {
            /* ---- 依赖页说明句 ----
             * 依赖页**没有独立 URL**（/g/<game>/m/<slug>/dependencies 直接访问 404），
             * 是详情页点 Dependencies 标签页切出来的内容区，因此按内容区里的排版容器定域：
             *   <div class="mod-text-p-md">All dependencies need to be installed for this mod to work.</div>
             * 词条是整句精确命中，模组描述里恰好出现的半句不在 mod-text-p-md 里也不成整句，不会被牵连。 */
            pages: ['mod'],
            /* 去掉元素名（code review N2）：两份取证文件对这条说明句的标签互相矛盾——
             * modio-v116-probe.md 记作 p.mod-text-p-md，modio-2026-12.md 记作 div.mod-text-p-md。
             * 类名是站方语义类，标签名不是；只按类名定域，两种写法都命中，且词条是整句精确命中。 */
            selector: '.mod-text-p-md',
            dict: {
                'All dependencies need to be installed for this mod to work.':
                    '本模组的全部依赖项都必须安装才能生效。',
            },
        },
        {
            /* ---- 依赖页排序下拉 ----
             * 实页是**原生 <select>**（appearance-none 自定义外观），前缀 "Sort:" 已被筛选条前缀规则
             * 翻成「排序：」；枚举实取 Date updated / Most popular / Highest rated / Filesize / Alphabetical
             * （注意是 Filesize 一个词）。容器链：
             *   div.mod-text-theme.tw-relative.tw-block.tw-w-full.md:tw-w-52
             *     > div.tw-group.tw-flex.tw-flex-col > div > div.mod-bg-input-hover > select
             * 只钉 mod-bg-input-hover 里的 select（站点输入框外观组件），option 的 value 属性不动。 */
            pages: ['mod'],
            selector: 'div.mod-bg-input-hover > select',
            dict: {
                'Date updated': '更新日期',
                'Most popular': '最受欢迎',
                'Highest rated': '评分最高',
                'Filesize': '文件大小',
                'Alphabetical': '按名称排序',
            },
        },
        {
            /* ---- 相对时间：缩写 / 复合形态 ----
             * 容器取自实页 div.tw-relative.tw-w-fit.tw-inline-block（评论 meta 与依赖卡片时间同款）。
             * allow：依赖卡片的时间节点在 a[href*="/m/"] 卡片锚点里（卡片默认整棵保护），
             * 这里只放行这一个时间容器；卡片标题、作者、描述、自由标签照旧不动。
             * 模板见 MI_REL_PATTERNS（Nm / Nh / Nd / Nw / Nmo / Ny 与复合 2y 6mo）。
             * 评论正文 div.mod-content.mod-view-text 不在本容器内，也不会被本规则翻到。 */
            pages: 'all',
            selector: 'div.tw-relative.tw-w-fit.tw-inline-block',
            /* exclude 显式挡住 UGC 正文容器（code review N4）：不要只依赖「正文恰好不在
             * 时间容器里」这一条取证结论——一旦站点把时间挪进评论正文的外壳，
             * allow 就会连正文里的同形片段一起放行。 */
            exclude: '[class*="mod-content"], [class*="mod-view-text"]',
            allow: 'div.tw-relative.tw-w-fit.tw-inline-block',
            dict: { 'just now': '刚刚' },
            patterns: MI_REL_PATTERNS,
        },
        {
            /* ---- 依赖卡片「Updated … ago」的前后缀 ----
             * 实页（依赖卡片）：
             *   <span class="tw-text-nowrap tw-text-dark-text tw-opacity-70 tw-text-xs"> Updated
             *     <div class="tw-relative tw-w-fit tw-inline-block">2y 6mo</div> ago </span>
             * Updated 与 ago 是独立文本节点，时间本体由上面那条规则翻成「2 年 6 个月」，
             * 这里只换这两个固定词（rawPatterns 按原始文本匹配、保留前后空白不误伤其它文本），
             * 拼起来读作「更新于 2 年 6 个月前」。 */
            pages: 'all',
            selector: 'span.tw-text-nowrap.tw-text-dark-text.tw-opacity-70.tw-text-xs',
            allow: 'span.tw-text-nowrap.tw-text-dark-text.tw-opacity-70.tw-text-xs',
            rawPatterns: [
                [/^\s*Updated\s*$/, ' 更新于 '],
                [/^\s*ago\s*$/, '前'],
            ],
        },
        {
            /* ---- 讨论区输入框占位文案 ----
             * 站点 i18n 词表键 add_comment:"Add a comment..."（frontend bundle 实证），
             * 登录态截图显示为评论输入框的 placeholder；匿名 headless 只能看到
             * 「Log in to join the discussion!」，取不到输入框 DOM，因此按语义元素 textarea 定域
             * （本站讨论区之外没有同名占位文案）。
             * 走属性通道（placeholder 在引擎 ATTRS 白名单里）：只改属性值，不动 DOM 结构、不碰用户输入；
             * 评论正文由 contenteditable / div.mod-content 保护。 */
            pages: ['mod'],
            /* 选择器取"任何带 placeholder 的元素"：登录态取页时只确认了文案与属性通道，
             * 没有确认输入框标签名（textarea / input 皆可能），词表只有这一条精确文案。 */
            selector: 'textarea, [placeholder]',
            /* allow 只点名「带 placeholder 的元素」，不写裸 textarea：
             * 规则 allow 会并进全局 allow 选择器（engine 的 scopedAllowSelector），
             * 写裸 textarea 等于让站点**所有** textarea 变成可放行区，而 textarea
             * 属引擎 SKIP_TAGS（用户输入区）——这是 code review B2 指出的越界。
             * 带 placeholder 的元素天然包含讨论框本身（placeholder 就是这条规则的
             * 作用对象），保护面不缩水，放行面收窄到「确实有占位文案的控件」。 */
            allow: '[placeholder]',
            dict: { 'Add a comment...': '添加评论…' },
        },
        {
            /* ---- 评论动作 Reply ----
             * 依据：登录态截图（每条评论下方 Report / Reply）+ 站点 i18n 词表键 reply:"Reply"。
             * 评论组件是懒加载 chunk，匿名 headless 只渲染出 Report，拿不到动作行的稳定类名，
             * 因此按**语义元素 button** 定域，并显式排除三类容器：
             *   · 评论 / 描述正文（[class*="mod-content"] / [class*="mod-view-text"]，UGC）
             *   · 弹层（[role="dialog"] / [role="menu"]：加入合集弹层里是用户的合集名）
             * 卡片锚点 a[href*="/m/"] 内的按钮由站点 ignore 挡着（本规则没有 allow），不受影响。
             * 词表只有 Reply（Report 等其余动作已在 mod 页词库里）。 */
            pages: ['mod'],
            selector: 'button',
            exclude: '[class*="mod-content"], [class*="mod-view-text"], [role="dialog"], [role="menu"]',
            dict: { 'Reply': '回复' },
        },
        {
            /* ---- 未登录讨论区提示 ----
             * 实页匿名可见（docs/evidence/modio-v116-probe.md §4）：
             *   <div class="tw-relative"><span>Log in to join the discussion!</span><button>Log in</button></div>
             * 只收这一整句（精确命中），页面其它地方的 tw-relative 容器里的同形片段不会被牵连。 */
            pages: ['mod'],
            selector: 'div.tw-relative',
            dict: { 'Log in to join the discussion!': '登录后即可参与讨论！' },
        },
    ],

    /* ---------------- 正则组（完整锚定） ----------------
     * 只收纯模板：数字原样保留，前后缀是固定词。
     *   356 Games shown  -> 356 款游戏
     *   Page 3           -> 第 3 页
     *   N days ago / N hours ago：与其余两站同样的相对时间口径。 */
    patterns: [
        [/^([\d,.]+[KMB]?) Games shown$/, '$1 款游戏'],
        [/^Page (\d+)$/, '第 $1 页'],
        /* 卡片统计在实机里是**一个文本节点**（标签 + 值连在一起，旁边还有一个 sr-only 的重复数值节点）：
         *   <span>Total downloads 9.5M</span><span>9.5M</span>
         * 值原样保留，只换标签；纯值节点不会被任何词条或正则命中，保持原样。 */
        [/^Total downloads (.+)$/, '总下载量 $1'],
        [/^Filesize (.+)$/, '文件大小 $1'],
        [/^Today's downloads (.+)$/, '今日下载量 $1'],
        [/^Subscribers (.+)$/, '订阅者 $1'],
        [/^Last updated (.+)$/, '最后更新 $1'],
        [/^Date live (.+)$/, '上线日期 $1'],
        [/^just now$/i, '刚刚'],
        [/^(\d+)\s*minute(s)? ago$/i, '$1 分钟前'],
        [/^(\d+)\s*hour(s)? ago$/i, '$1 小时前'],
        [/^(\d+)\s*day(s)? ago$/i, '$1 天前'],
        [/^(\d+)\s*month(s)? ago$/i, '$1 个月前'],
        [/^(\d+)\s*year(s)? ago$/i, '$1 年前'],
    ],
});

/* =============================================================================
 * engine.js —— 文本驱动的界面中文化引擎
 *
 * 设计要点（与「只翻界面、不翻 UGC」的口径一致）：
 *   1. 按 hostname 选站点，按 pathname 选页型，合并 global + 页型 词条
 *   2. 遍历文本节点与白名单属性（placeholder / aria-label / title），
 *      命中字典或正则即替换
 *   3. 命中即停：译文本身不会再命中字典，因此重复扫描是幂等的，
 *      MutationObserver 不会被自身写入喂成死循环
 *   4. UGC 区域（描述、评论、代码、输入框）由站点 ignore 选择器整棵子树跳过
 *   5. 原文写入 WeakMap，支持一键还原
 * ========================================================================== */

const CONFIG = {
    MAX_LEN: 80,                                  // 默认正则长度门槛
    PATTERN_MAX_LEN: 240,                         // 动态界面模板专用上限
    ATTRS: ['placeholder', 'aria-label', 'title'], // 属性翻译白名单
    SKIP_TAGS: ['SCRIPT', 'STYLE', 'NOSCRIPT', 'CODE', 'PRE', 'KBD',
        'TEXTAREA', 'SVG', 'CANVAS', 'TEMPLATE', 'IFRAME'],
    /* 防抖窗口。可被 window 覆盖：时序测试要证明「首批翻译没等防抖」，
     * 若断言上限与被测量是同一个常量，机器一抖就误报。测试把它放大到 1000ms，
     * 再用远小于它的上限断言，余量才真实存在。 */
    DEBOUNCE: (() => {
        try {
            const v = Number(window.__MODS_ZH_DEBOUNCE_MS__);
            if (v >= 0) return v;
        } catch (e) { /* 无 window */ }
        return 80;
    })(),
    // 依赖「父容器完整文本」才能判定的条目：文本/属性就地改写时按最近的上下文容器补一次
    CONTEXT_SELECTOR: '.package-count, .result-count, .tabs-item, .page-header__heading, ' +
        '[class*="package-listing-sidebar__content"], .footer-copyright__footnote',
    CJK: /[\u4e00-\u9fff\u3040-\u30ff]/,
};

const State = {
    site: null,
    page: null,
    dict: new Map(),
    patterns: [],
    scoped: [],            // 页型上下文规则：只在该 DOM 上下文内查表（见 site.scoped）
    cache: new Map(),      // 原文 -> 译文（含 null，表示不翻）
    ignoreSelector: '',
    originals: new WeakMap(),     // 文本节点 -> 原文
    attrOriginals: new WeakMap(), // 元素 -> { 属性名: 原文 }，每个属性各自记录
    protectedNodes: new WeakSet(), // 动态名称文本节点（作者名等）：整节点不参与查表
    lastWritten: new WeakMap(),    // 文本节点 -> 本脚本最后写入的值（用于区分站点外写与自写）
    attrLastWritten: new WeakMap(), // 元素 -> { 属性名: 本脚本最后写入的值 }
    observer: null,
    /* 开放 shadow root：站点的一体化组件（<mod-download-modal> 这类 web component）把按钮
     * 文案画在自己的 shadow root 里，document 的 TreeWalker 看不到、document 级
     * MutationObserver 也收不到。这里只登记**能读到**的 open root，每个 root 一条记录：
     *   { ref: WeakRef<ShadowRoot>, obs: MutationObserver|null }
     * 观察器与被观察的 root 互相强引用，所以裁剪必须**连观察器一起断开**——只清 WeakRef
     * 会让 root 永远活着，弱引用也就永远裁不掉（v1.0.18 前的泄漏点，F1）。
     * closed root 读不到，脚本也不去猜。 */
    shadowRoots: [],
    handleRecords: null,
    timer: 0,
    enabled: true,
    writing: false,
    stats: { nodes: 0, attrs: 0 },
    bodyScanned: false,          // 解析期已整棵扫过 body：DOMContentLoaded 兜底不再重复扫描
};

/* ------------------------------------------------------------------ 词条装配 */

/* 页型上下文规则装配：site.scoped = [{ pages?, selector, exclude?, dict?, patterns? }]
 * 只装配当前页型声明的规则；dict 过滤掉空值与同值，patterns 沿用「完整锚定」约定。
 * 用途：同一串在不同 DOM 上下文里含义不同（分类标签 vs mod 标题、下拉枚举 vs UGC），
 * 上下文里才翻，出了上下文一个字节都不动。 */
function buildScopedRules(site, page) {
    const rules = [];
    for (const rule of site.scoped || []) {
        if (!rule || !rule.selector) continue;
        // pages: 'all' 表示站点级组件（横幅等）在所有页型生效；数组则按页型精确装配
        if (rule.pages && rule.pages !== 'all' && rule.pages.indexOf(page) === -1) continue;
        /* 与全局词库不同，上下文规则里的「同值键」必须保留：Thunderstore 的分区/分类里
         * Developer Tools、DataBlocks (MTFO)、BepInEx 这类品牌名译文就是原文本身，
         * 但它们在筛选组里**不能**再被别的规则或 UGC 处理影响；
         * 保留后 lookupScoped 命中即返回同值，translateTextNode 的 hit === key 分支会原样跳过。 */
        const dict = new Map();
        const source = rule.dict || {};
        for (const key of Object.keys(source)) {
            const val = source[key];
            if (typeof val === 'string' && val) dict.set(key, val);
        }
        rules.push({
            selector: rule.selector,
            exclude: rule.exclude || '',
            allow: rule.allow || '',
            // include：可选的上下文标题锚点。同一种容器（如 Thunderstore 的 <details>）
            // 承载多组枚举（Sections / Categories），光靠容器选择器分不开；只有容器内存在
            // 与 include 完全一致的标题元素时才启用本条规则，避免同名串跨组误翻。
            include: rule.include || '',
            dict,
            patterns: rule.patterns || [],
            // rawPatterns：按**原始文本**匹配（不归一化空白），用于"固定前缀 + 用户输入值"这类
            // 必须逐字节保留值的内容（如已选筛选 chip 的 "Title: <用户输入>"）。
            rawPatterns: rule.rawPatterns || [],
        });
    }
    return rules;
}

function buildDict(site, page) {
    const dict = new Map();
    // 站点可声明 alias：{ 页型: 共享页型 }，例如 Thunderstore 的作者列表页
    // 复用社区页的列表 UI 词条。共享页型先铺，本页型后铺，本页型优先。
    const alias = site.alias && site.alias[page];
    const groups = alias && site.dict[alias]
        ? [site.dict.global, site.dict[alias], site.dict[page]]
        : [site.dict.global, site.dict[page]];
    for (const group of groups) {
        if (!group) continue;
        for (const key of Object.keys(group)) {
            const val = group[key];
            if (typeof val === 'string' && val && val !== key) dict.set(key, val);
        }
    }
    State.dict = dict;
    State.patterns = site.patterns || [];
    State.scoped = buildScopedRules(site, page);
    State.cache.clear();
    // 页型级 ignore：只在某些页型成立的忽略选择器（Thunderstore 面包屑末段在
    // author/package/community 是动态名称，在社区总览/上传/工具页却是固定 UI）。
    // 与 alias 一样按页型装配，换页型时重建，保证不漏配也不残留。
    const pageIgnore = (site.ignorePages && site.ignorePages[page]) || '';
    State.ignoreSelector = [site.ignore, pageIgnore].filter(Boolean).join(',');
}

function detectSite() {
    const host = location.hostname;
    // 调试用：docs/demo/ 下的本地复现页没有真实域名，可用 window.__MODS_ZH_FORCE_SITE__ 指定站点 id
    const forced = (typeof window !== 'undefined' && window.__MODS_ZH_FORCE_SITE__) || '';
    for (const site of SITES) {
        if (forced && site.id === forced) return site;
        if (site.match.test(host)) return site;
    }
    return null;
}

function currentPage(site) {
    const forced = (typeof window !== 'undefined' && window.__MODS_ZH_FORCE_PAGE__) || '';
    return forced || site.detect(location.pathname, location.hostname);
}

/* ------------------------------------------------------------------ 文本翻译 */

function normalize(text) {
    return text.replace(/\s+/g, ' ').trim();
}

/**
 * 查表：精确命中优先，其次正则。
 * @param {string} key 归一化后的原文
 * @returns {string|null} 译文；无命中返回 null
 */
function lookup(key) {
    if (State.cache.has(key)) return State.cache.get(key);
    if (CONFIG.CJK.test(key)) { State.cache.set(key, null); return null; } // 已是中日文
    if (/^[\s\d.,:%+\-/()（）]+$/.test(key)) { State.cache.set(key, null); return null; } // 纯数字符号

    let result = null;
    if (State.dict.has(key)) {
        // 精确白名单允许长帮助句；动态正则须完整锚定并受长度上限约束。
        result = State.dict.get(key);
    } else if (key.length <= CONFIG.MAX_LEN ||
        (State.site && State.site.id === 'thunderstore' && key.length <= CONFIG.PATTERN_MAX_LEN)) {
        for (const [re, to] of State.patterns) {
            if (!re.test(key)) continue;
            const out = typeof to === 'function' ? key.replace(re, to) : key.replace(re, to);
            if (out && out !== key) { result = out; break; }
        }
    }
    State.cache.set(key, result);
    return result;
}

/**
 * 上下文 raw 规则：与 lookupScoped 同样是"只在 rule.selector 子树内"，但直接匹配
 * 文本节点的原始值（nodeValue），不做空白归一化、不做 CJK/纯符号跳过。
 * 用于固定前缀 + 动态值同节点、且值必须逐字节保留的场景（chip 的 "Title: <用户输入>"）。
 * 替换一律走函数形式，值里的 $1 / $& / $` 不会被 String.replace 当替换模式解释。
 * @returns {boolean} 是否已改写该节点
 */
/* 站点在原地改写同一节点（筛选条件变化、SPA 局部刷新）时，nodeValue/属性值会变成新的站点原文。
 * MutationObserver 的回调是异步的（微任务之后才到），State.writing 那时早已复位，
 * 因此不能靠同步标记区分「自写」和「站点外写」；这里用 lastWritten 记录本脚本最后写入的值：
 *   · 当前值 == lastWritten  -> 是自写（或未被改写），保持原原文不动；
 *   · 当前值 != lastWritten  -> 站点外写，把原文更新为站点当前值，避免关闭开关回滚旧值。
 * WeakMap 不持有节点，节点被销毁后自动释放。 */
function refreshOriginal(node, raw) {
    const written = State.lastWritten.get(node);
    if (written !== undefined) {
        if (written === raw) return;                 // 自写：原文不动
        State.originals.set(node, raw);              // 站点在开启状态下改写
        State.lastWritten.delete(node);
        return;
    }
    // lastWritten 缺失有两种来源：① 从没写过；② 上一次关闭时还原过并清掉了记录。
    // 无论哪种，只要当前值与已记录原文不同，就是站点在关闭期间改写了该节点，
    // 原文必须跟进——否则再次关闭会复活过期值。
    if (State.originals.has(node) && State.originals.get(node) !== raw) {
        State.originals.set(node, raw);
    }
}

function translateScopedRaw(node, el) {
    if (!State.scoped.length || !el || typeof el.closest !== 'function') return false;
    const raw = node.nodeValue;
    if (!raw) return false;
    refreshOriginal(node, raw);
    for (const rule of State.scoped) {
        if (!rule.rawPatterns.length) continue;
        let host = null;
        try { host = el.closest(rule.selector); } catch (e) { host = null; }
        if (!host) continue;
        if (rule.exclude) {
            let blocked = false;
            try { blocked = !!el.closest(rule.exclude); } catch (e) { blocked = false; }
            if (blocked) continue;
        }
        if (rule.include && !scopedIncludeHit(host, rule.include)) continue;
        /* 与 lookupScoped 同口径：落在 ignore 区时必须被 allow 点名，硬 UGC 永远优先。
         * 硬 UGC 判定放在 allow 之前——allow 不能穿透 UGC，这是全仓一致的原则。 */
        if (isIgnored(el)) {
            if (!rule.allow) continue;
            if (siteHardUgcHit(el)) continue;
            let ok = false;
            try { ok = !!el.closest(rule.allow); } catch (e) { ok = false; }
            if (!ok) continue;
        }
        for (const [re, to] of rule.rawPatterns) {
            if (!re.test(raw)) continue;
            const out = raw.replace(re, to);
            if (!out || out === raw) continue;
            if (!State.originals.has(node)) State.originals.set(node, raw);
            State.writing = true;
            node.nodeValue = out;
            State.writing = false;
            State.lastWritten.set(node, out);
            State.stats.nodes++;
            return true;
        }
    }
    return false;
}

/* include 锚点：宿主容器内必须有一个元素，其 aria-label（若有）或归一化文本
 * 与 rule.include 完全一致（Thunderstore 的 <summary class="collapsible__header">Sections</summary>）。
 * 找不到就不启用该规则——分区（Sections）与分类（Categories）共用同一层 <details>。
 * host 取自 closest(rule.selector)：普通场景返回第二个参数元素本身，
 * 因此这里按 Element 处理（querySelectorAll 必须有）。 */
const INCLUDED_ANCHOR = 'summary, [aria-label], h1, h2, h3, h4, legend, .collapsible__header, .modal__title, .modal-title';
/* 锚点的中英双态：include 写英文，但锚点标题本身会被**本条规则**翻译
 * （Manage Package → 管理模组，Sections → 分区）。scopedIncludeHit 已优先比对原文，
 * 这里再把译文登记一遍，保证标题先被写、原文丢失（或站点复写译文）时锚点依然成立。 */
const INCLUDE_TARGETS = [
    ['Sections', '分区'],
    ['Categories', '分类'],
    ['Other filters', '其他筛选'],
    ['Manage Package', '管理模组'],
];
/* 结构性锚点：容器自身就是稳定的 DOM 语义，没有可见标题可对照。
 *   CardPackageTags —— 卡片分类徽标容器（链接里带 includedCategories=<uuid>） */
const STRUCTURAL_INCLUDE = {
    CardPackageTags: (host) => !!host.querySelector && !!host.querySelector('a[href*="includedCategories="]'),
};
/* 锚点文本先看**本脚本记录过的原文**（State.originals），再看当前文本：
 * 标题本身也会被翻译（Sections → 分区），而逐节点扫描时锚点往往已经写过一遍，
 * 只看 textContent 会让二次扫描误判「找不到锚点」而丢规则。 */
function scopedIncludeHit(host, include) {
    if (!host || typeof host.querySelectorAll !== 'function') return false;
    if (STRUCTURAL_INCLUDE[include]) return STRUCTURAL_INCLUDE[include](host);
    const wanted = [include];
    for (const [en, zh] of INCLUDE_TARGETS) {
        if (include === en && zh !== en) { wanted.push(zh); break; }
    }
    const nodes = host.querySelectorAll(INCLUDED_ANCHOR);
    for (const node of nodes) {
        const aria = node.getAttribute && node.getAttribute('aria-label');
        const texts = [aria, node.textContent];
        const walker = node.nodeType === 1 && node.ownerDocument
            ? node.ownerDocument.createTreeWalker(node, 4 /* SHOW_TEXT */, null)
            : null;
        if (walker) {
            let n = walker.nextNode();
            while (n) { if (State.originals.has(n)) texts.push(State.originals.get(n)); n = walker.nextNode(); }
        }
        for (const raw of texts) {
            if (!raw) continue;
            const text = raw.replace(/\s+/g, ' ').trim();
            if (wanted.indexOf(text) !== -1) return true;
        }
    }
    return false;
}

/**
 * 页型上下文查表：只有当 rule.selector 命中 el 的祖先子树时才生效，命中即停。
 * 结果依赖上下文，因此不写 State.cache（缓存是「原文 -> 译文」的全局单值）。
 * allow：可选「放行选择器」。站点 ignore 把整个 /games/ 链接族保护起来后，
 * 固定导航/页脚里的同 href 链接也会被一起吞掉；规则声明 allow 时，命中 allow 的元素
 * 允许绕过 ignore（只用于这条规则自己的 selector 子树，ignore 本身不做任何删改）。
 * @param {Element|null} el 文本节点的父元素 / 属性宿主
 * @param {string} key 归一化后的原文
 * @param {boolean} mayIgnore 该节点是否已在 ignore 区（true 时只认带 allow 的规则）
 * @returns {string|null} 译文；无命中返回 null
 */
function lookupScoped(el, key, mayIgnore) {
    if (!State.scoped.length || !el || typeof el.closest !== 'function') return null;
    for (const rule of State.scoped) {
        let host = null;
        try { host = el.closest(rule.selector); } catch (e) { host = null; }
        if (!host) continue;
        if (mayIgnore) {
            if (!rule.allow) continue;
            // 硬 UGC（嵌套在容器里的 UGC 结构）永远优先：任何 allow 都不能穿过它
            if (siteHardUgcHit(el)) continue;
            let ok = false;
            try { ok = !!el.closest(rule.allow); } catch (e) { ok = false; }
            if (!ok) continue;
        }
        if (rule.exclude) {
            let blocked = false;
            try { blocked = !!el.closest(rule.exclude); } catch (e) { blocked = false; }
            if (blocked) continue;
        }
        if (rule.include && !scopedIncludeHit(host, rule.include)) continue;
        if (rule.dict.has(key)) return rule.dict.get(key);
        for (const [re, to] of rule.patterns) {
            if (!re.test(key)) continue;
            const out = key.replace(re, to);
            if (out && out !== key) return out;
        }
    }
    return null;
}

/* shadow 边界之上的宿主：el 若在开放 shadow root 里，ignore / SKIP_TAGS / contenteditable
 * 的判定还必须沿 root.host 往上问一层 —— closest() 只在自己的树里找，穿不过边界。
 * 这是「组件里能翻，但卡片/描述里的组件照样不翻」的唯一依据。 */
function shadowHostIgnored(el) {
    let node = el;
    for (let guard = 0; node && guard < 32; guard++) {
        let root = null;
        try { root = node.getRootNode ? node.getRootNode() : null; } catch (e) { root = null; }
        if (!root || root.nodeType !== 11 || !root.host) return false;
        const host = root.host;
        if (State.ignoreSelector && typeof host.closest === 'function') {
            try { if (host.closest(State.ignoreSelector)) return true; } catch (e) { /* 非法选择器 */ }
        }
        if (host.isContentEditable) return true;
        if (CONFIG.SKIP_TAGS.indexOf(host.tagName) !== -1) return true;
        node = host;
    }
    return false;
}

function isIgnored(el) {
    if (!el) return true;
    if (State.ignoreSelector) {
        try {
            if (el.closest(State.ignoreSelector)) return true;
        } catch (e) { /* 选择器非法时忽略该层保护 */ }
    }
    if (el.isContentEditable) return true;
    if (CONFIG.SKIP_TAGS.indexOf(el.tagName) !== -1) return true;
    if (shadowHostIgnored(el)) return true;
    return false;
}

/* 硬 UGC：这些结构无论在哪个固定 UI 容器里都保持原文。
 * 与站点 ignore 的区别：ignore 是「默认不翻」，allow 可以在已取证的固定容器里放行；
 * 硬 UGC 则**不可被 allow 穿透**（模组标题、作者链接、描述正文、文件名、代码）。
 * 由站点声明 site.hardUgc；未声明时为空（不影响任何既有站点行为）。 */
function siteHardUgcSelector() {
    return (State.site && State.site.hardUgc) || '';
}

function siteHardUgcHit(el) {
    const sel = siteHardUgcSelector();
    if (!sel || !el || typeof el.closest !== 'function') return false;
    try { return !!el.closest(sel); } catch (e) { return false; }
}

/* 站点声明 site.skipPages：该页型不是 HTML 文档（JSON 接口、下载流、静态资源），
 * 一律不启动引擎。用途是「@match 放宽到整个一方域名」之后仍不碰接口/下载/资源：
 * 只看 pathname 判定，不读 DOM、不改任何状态。 */

/* 内容类型兜底：@match 一旦覆盖到整个一方域名，非 HTML 文档（JSON 接口、图片、下载流）
 * 即使 URL 长得像页面也不能启动。document.contentType 在 document-start 就可用；
 * 取不到时（老引擎/特殊环境）返回 true，退回纯 pathname 判定。 */
function documentIsHtml() {
    let type = '';
    try { type = String(document.contentType || '').toLowerCase(); } catch (e) { type = ''; }
    if (!type) return true;
    return type.indexOf('html') !== -1 || type.indexOf('xml') !== -1;
}
function siteSkipPage(site, page) {
    if (!site || !site.skipPages) return false;
    return site.skipPages.indexOf(page) !== -1;
}

/* 所有带 allow 的上下文规则的放行选择器并集：文本节点是否落在「被显式放行的固定 UI」里。
 * 没有规则声明 allow 时返回空串，closest('') 会抛错，调用处按 try/catch 处理为不放行。 */
function scopedAllowSelector() {
    const list = [];
    for (const rule of State.scoped) if (rule.allow) list.push(rule.allow);
    return list.join(',');
}

function translateTextNode(node) {
    // 动态名称（作者/团队名）节点整节点跳过：名称可能正好等于某条界面词条
    if (State.protectedNodes.has(node)) return false;
    const raw = node.nodeValue;
    if (!raw) return false;
    // 站点外写（同一节点被改成新内容）时先刷新原文，再按新内容查表
    refreshOriginal(node, raw);
    const key = normalize(raw);
    if (!key) return false;

    const parent = node.parentElement;
    /* 硬闸：SKIP_TAGS（textarea / pre / code / kbd …）与可编辑区里的**文本节点**永不翻译。
     * 这些标签是用户输入区或代码区，站点规则里的 allow 只用于属性通道（例如讨论区
     * placeholder），不能把它变成「文本也能改」的通行证——否则某条规则写了
     * allow: 'textarea' 就会让全局 allow 并集覆盖所有 textarea，用户正在输入的草稿
     * 一旦与词库同形就被改写（v1.0.16 code review B2）。属性通道在 scanRoot 里单独
     * 走 textareaAllowHit，不受这里影响。 */
    if (parent && (parent.isContentEditable || CONFIG.SKIP_TAGS.indexOf(parent.tagName) !== -1)) return false;
    /* 上下文 raw 规则（固定前缀 + 需逐字节保留的值）优先。
     * ignore 区不再一律拒绝：与 lookupScoped 的 mayIgnore 分支保持同一口径——
     * 只有被该规则 allow 精确点名、且不在硬 UGC 里的节点才放行。否则像「依赖卡片
     * 的时间节点在 a[href*="/m/"] 卡片锚点内」这种情形，raw 规则会永远够不着，
     * allow 成了死配置（卡片上的 Updated / ago 会一直显示英文）。 */
    if (translateScopedRaw(node, parent)) return true;
    /* 顺序：上下文规则优先、全局词库兜底。同一串在固定 UI 容器里可能是站点枚举
     * （Thunderstore 分类 Cards → 卡牌），在别处是同形的展示控件 header（Cards → 卡片）；
     * 反过来先查全局字典会把枚举吃掉，前面的 scoped 规则就形同虚设。 */
    // ignore 区（导航/页脚被整族保护的 /games/ 链接）：只认规则显式放行的那一层
    const ignored = isIgnored(parent);
    let hit = lookupScoped(parent, key, ignored);
    if (!hit && !ignored) hit = lookup(key);
    let authorPrefix = false;

    // Thunderstore 的卡片常把静态 "by" 前缀包在 author 容器里；
    // 保留作者链接原文，只翻前缀，避免 ignore 规则连 UI 一起吞掉。
    if (State.site && State.site.id === 'thunderstore' && parent) {
        let authorContainer = null;
        try { authorContainer = parent.closest('[class*="author"],[class*="Author"]'); } catch (e) { /* ignore */ }
        if (authorContainer) {
            let authorLink = null;
            try { authorLink = parent.closest('a'); } catch (e) { /* ignore */ }
            if (authorLink) return false;
            const prefix = raw.match(/^(\s*)by(?=\s|$)/i);
            if (!prefix) return false;
            hit = prefix[1] + '作者' + raw.slice(prefix[0].length);
            authorPrefix = true;
        }
    }

    /* 这里已经覆盖「原文即译文」的全部情形（code review N10：原先下面还有一行
     * `if (State.scoped.length && hit === key) return false;` 永远不可达——
     * 非 authorPrefix 的 hit===key 在这里就被挡下，authorPrefix 的 hit 恒含「作者」
     * 不可能等于 key，已删除以免误以为它承担了该语义）。 */
    if (!hit || (!authorPrefix && hit === key)) return false;
    // 硬 UGC 无论是否在放行容器里都保持原文
    if (siteHardUgcHit(parent)) return false;
    // 放行只对带 allow 的上下文规则成立；其他情况仍按原 ignore 口径拒绝
    if (isIgnored(parent) && !authorPrefix) {
        let allowed = false;
        try { allowed = !!parent && !!parent.closest(scopedAllowSelector()); } catch (e) { allowed = false; }
        if (!allowed) return false;
    }

    if (!State.originals.has(node)) State.originals.set(node, raw);
    const lead = raw.match(/^\s*/)[0];
    const trail = raw.match(/\s*$/)[0];
    const next = authorPrefix ? hit : lead + hit + trail;
    State.writing = true;
    node.nodeValue = next;
    State.writing = false;
    State.lastWritten.set(node, next);
    State.stats.nodes++;
    return true;
}

function translateAttributes(el) {
    let changed = false;
    for (const attr of CONFIG.ATTRS) {
        const raw = el.getAttribute(attr);
        if (!raw) continue;
        // 同一元素的 placeholder / aria-label / title 各自记原文，还原时才不会互相覆盖
        let record = State.attrOriginals.get(el);
        if (!record) { record = {}; State.attrOriginals.set(el, record); }
        let written = State.attrLastWritten.get(el);
        if (!written) { written = {}; State.attrLastWritten.set(el, written); }
        // 站点原地改写该属性：原文换成站点当前值。这一句必须放在"是否需要翻译"之前——
        // 站点改成的新值可能压根没有词条，此时若不更新原文，关闭开关会把它冲回旧值。
        if (attr in written) {
            if (written[attr] !== raw) {
                record[attr] = raw;
                delete written[attr];
            }
        } else if ((attr in record) && record[attr] !== raw) {
            // 关闭期间站点改写：记录里还是上一次的原文，同样要跟进
            record[attr] = raw;
        }
        const key = normalize(raw);
        if (!key) continue;
        /* 硬 UGC 先行（code review N9）：文本通道在改写前无条件判 siteHardUgcHit，
         * 属性通道原本完全没有这一层——站点硬 UGC 元素上的 title / aria-label
         * （例如卡片标题链接）会被词库命中改写。这里与文本通道同口径挡下。 */
        if (siteHardUgcHit(el)) continue;
        /* 顺序与文本通道一致：上下文规则优先、全局兜底（原先反着写）。 */
        const hit = lookupScoped(el, key, false) || lookup(key);
        if (!hit || hit === key) continue;
        // Also honor ignore selectors on the attribute host itself, without suppressing textarea placeholders.
        if ((isIgnored(el) && el.tagName !== 'TEXTAREA') || isIgnored(el.parentElement)) continue;
        if (!(attr in record)) record[attr] = raw;
        el.setAttribute(attr, hit);
        written[attr] = hit;
        changed = true;
        State.stats.attrs++;
    }
    return changed;
}

/* 页头「固定前缀 + 动态名称」：Thunderstore 的真实形态是
 *   <h1 class="… page-header__heading">Mods uploaded by <!-- -->Misc</h1>
 * React 注释把前缀和作者/团队名拆成两个文本节点，而名称可能正好等于某条界面词条
 * （Misc / Tools / All / Libraries / Cards / View / Deprecated …），整节点查表会被误翻成“杂项”。
 * 这里只改前缀文本节点，同一页头里其余文本节点标记为受保护，名称一个字节都不动；
 * 单文本节点形态同理（只替换其中的前缀片段）。站点用 namePrefixes 声明规则。
 */
function translateHeaderNamePrefix(root) {
    const rules = (State.site && State.site.namePrefixes) || [];
    if (!rules.length || !root || !root.querySelectorAll) return;
    const doc = root.ownerDocument || root;

    for (const rule of rules) {
        const targets = [];
        if (root.matches && root.matches(rule.selector)) targets.push(root);
        for (const el of root.querySelectorAll(rule.selector)) targets.push(el);

        for (const el of targets) {
            if (!rule.re.test(normalize(el.textContent || ''))) continue;

            const walker = doc.createTreeWalker(el, 4 /* NodeFilter.SHOW_TEXT */, null);
            const nodes = [];
            let node = walker.nextNode();
            while (node) { nodes.push(node); node = walker.nextNode(); }

            let prefixNode = null;
            for (const textNode of nodes) {
                const raw = textNode.nodeValue || '';
                const at = raw.indexOf(rule.from);
                if (at === -1) continue;
                const value = raw.slice(0, at) + rule.to + raw.slice(at + rule.from.length);
                if (!State.originals.has(textNode)) State.originals.set(textNode, raw);
                State.writing = true;
                textNode.nodeValue = value;
                State.writing = false;
                State.lastWritten.set(textNode, value);
                State.stats.nodes++;
                prefixNode = textNode;
                break;
            }

            // 前缀之外的一切都是动态名称，整节点受保护（含重复扫描时的幂等路径）
            for (const textNode of nodes) {
                if (textNode !== prefixNode) State.protectedNodes.add(textNode);
            }
        }
    }
}

/* 统计文案常由数字节点和 React 注释拆开的文本组成。
 * 只在完整计数容器匹配时翻译分隔词，保留数字及其 DOM 结构。 */
/* 增量翻译的候选集合：root 自身 + 子孙元素。
 * scanRoot 的 querySelectorAll 不含 root 自己，而动态插入的节点往往就是「容器/控件本身」
 * （p.package-count 的一个计数节点、带 aria-label 的按钮），漏掉 root 会永远翻不到。 */
function elementDescendants(root) {
    const out = [];
    if (root && root.nodeType === 1) out.push(root);
    if (root && root.querySelectorAll) {
        for (const el of root.querySelectorAll('*')) out.push(el);
    }
    return out;
}

/* ------------------------------------------------------------------ 开放 shadow DOM */

/* root 之下（含 root 自己）所有**开放** shadow root。
 * closed root 的 el.shadowRoot 是 null，读不到就不碰——脚本不改站点的封装语义。 */
function shadowRootsUnder(root) {
    const out = [];
    if (!root) return out;
    if (root.nodeType === 11 && root.host) out.push(root);
    if (!root.querySelectorAll) return out;
    let list = [];
    try { list = root.querySelectorAll('*'); } catch (e) { list = []; }
    for (const el of list) {
        let sr = null;
        try { sr = el.shadowRoot; } catch (e) { sr = null; }
        if (sr) out.push(sr);
    }
    return out;
}

/* shadow root 的观察器与 document 级共用一个回调：节点在 shadow 树里，
 * translateSubtree 只按节点自身判定，不需要知道树在哪。 */
function observeShadowRoot(sr) {
    if (!sr || !State.handleRecords) return null;
    try {
        const obs = new MutationObserver(State.handleRecords);
        obs.observe(sr, {
            childList: true,
            subtree: true,
            characterData: true,
            attributes: true,
            attributeFilter: CONFIG.ATTRS,
        });
        return obs;
    } catch (e) { return null; } /* 老引擎不支持 shadow root 观察：退化为下一批全量扫描 */
}

/* 同时观察的开放 root 上限。SPA 里组件会反复挂载/卸载，登记表必须有界：
 * 超过上限时先淘汰**宿主已脱离文档**的记录，再从最旧的开始断开。 */
const SHADOW_ROOT_LIMIT = 24;

/* 一条登记是否还值得留着：root 没被回收，且它的宿主仍在文档里。
 * `host.isConnected` 是父会话复核补的一层——只靠 WeakRef 的话，组件被摘掉后
 * 观察器仍挂在它身上，直到 GC 才可能释放；文档里已经不显示的 root 没有继续翻译的意义。 */
function shadowRecordRoot(rec) {
    const sr = rec.ref.deref();
    if (!sr) return null;
    const host = sr.host;
    if (host && host.isConnected === false) return null;   // 宿主已卸载：断开观察器并丢弃
    return sr;
}

/* 裁剪登记表：**失效的 root 连观察器一起断开**再丢记录。
 * 这是 F1 的修正点——观察器强引用被观察的 root，只过滤 WeakRef 的话 root 会被观察器钉住，
 * 永远不回收，观察器数组也就只增不减。 */
function pruneShadowRoots() {
    if (!State.shadowRoots.length) return;
    const alive = [];
    for (const rec of State.shadowRoots) {
        if (shadowRecordRoot(rec)) { alive.push(rec); continue; }
        if (rec.obs) { try { rec.obs.disconnect(); } catch (e) { /* 已断开 */ } }
        rec.obs = null;
    }
    while (alive.length > SHADOW_ROOT_LIMIT) {
        const rec = alive.shift();
        if (rec.obs) { try { rec.obs.disconnect(); } catch (e) { /* 已断开 */ } }
        rec.obs = null;
    }
    State.shadowRoots = alive;
}

/* 登记 + 扫描一个 shadow root。同一 root 只登记一次（按 WeakRef 去重）。 */
function trackShadowRoot(sr) {
    if (!sr) return;
    pruneShadowRoots();
    for (const rec of State.shadowRoots) if (rec.ref.deref() === sr) return;
    State.shadowRoots.push({ ref: new WeakRef(sr), obs: observeShadowRoot(sr) });
    if (State.shadowRoots.length > SHADOW_ROOT_LIMIT) pruneShadowRoots();
}

function scanShadowRoot(sr) {
    if (!sr || !sr.ownerDocument) return;
    const walker = sr.ownerDocument.createTreeWalker(sr, 4 /* SHOW_TEXT */, null);
    let node = walker.nextNode();
    while (node) {
        translateTextNode(node);
        node = walker.nextNode();
    }
    const sel = CONFIG.ATTRS.map(a => '[' + a + ']').join(',');
    let els = [];
    try { els = sr.querySelectorAll(sel); } catch (e) { els = []; }
    for (const el of els) translateAttributes(el);
    translateSplitNavAction(sr);
}

/* 站点导航里「大写动词 + <strong> 名词」被拆成两个文本节点的动作标签：
 *   <a href="…"><div class="section-content"><i class="material-icons">cloud_upload</i>
 *     <span>UPLOAD A <strong>MOD</strong></span></div></a>
 * 逐节点翻译只能看到 "UPLOAD A"，整串永远拼不出来。判定全部按**结构**做，不按文本泛扫
 * （F2：上轮版本直接扫全站 span，作者正文里偶发的同形句子会被改）：
 *   ① span 唯一子元素是 <strong>，动词节点归一化后是全大写 UPLOAD A / UPLOAD AN / ADD A，
 *      strong 文本是 MOD / IMAGE / VIDEO 三者之一；
 *   ② span 必须落在 <a href> 里，且该链接的可见文案（剔除图标字形文本后）就等于这句动作标签；
 *   ③ 链接还必须落在已经取证的范围内：站方页头/导航地标、带 .section-content 的组件宿主、
 *      或已确认的上传/视频动作落点。
 * 中文语序直接黏合：「上传模组」而不是「上传 模组」。 */
const SPLIT_ACTION_VERBS = { 'UPLOAD A': '上传', 'UPLOAD AN': '上传', 'ADD A': '添加' };
const SPLIT_ACTION_NOUNS = { 'MOD': '模组', 'IMAGE': '图片', 'VIDEO': '视频' };

/* 锚点的可见文案（**去掉图标字形的连字文本**）：真实结构里
 *   <a href="…"><i class="material-icons">cloud_upload</i><span>UPLOAD A <strong>MOD</strong></span></a>
 * 的 textContent 是 "cloud_uploadUPLOAD A MOD"，与 span 的文本永远不相等，
 * 因此按「文本节点逐个收集、跳过图标元素」比对。 */
function anchorLabelText(anchor) {
    let out = '';
    let walker = null;
    try { walker = anchor.ownerDocument.createTreeWalker(anchor, 4 /* SHOW_TEXT */, null); } catch (e) { return ''; }
    let n = walker.nextNode();
    while (n) {
        const parent = n.parentElement;
        let icon = null;
        try { icon = parent && parent.closest('i, [class*="material-icons"], [class*="material-symbols"]'); } catch (e) { icon = null; }
        if (!icon) out += n.nodeValue || '';
        n = walker.nextNode();
    }
    return normalize(out);
}

/* 已确认的动作落点（站方固定目标，不靠文案）：站方页头的上传入口、模组视频添加 */
const SPLIT_ACTION_HREF = /^(?:https?:\/\/next\.nexusmods\.com(?:[/:?#]|$))|\/upload(?:\/|$|[?#])|\/videos\/add(?:\/|$|[?#])/i;

function splitActionAnchor(span) {
    let anchor = null;
    try { anchor = span.closest('a[href]'); } catch (e) { anchor = null; }
    if (!anchor) return null;
    /* 范围：只认三处已取证的容器——站方页头/导航地标、带 .section-content 的组件宿主、
     * 已确认的上传/视频动作落点。别处的 span 即便长成同一形状也不进这条通道。 */
    let inScope = false;
    try { inScope = !!anchor.closest('nav, header, [role="navigation"], [role="banner"], [data-nav-group]'); } catch (e) { inScope = false; }
    if (!inScope) { try { inScope = !!anchor.querySelector('.section-content'); } catch (e) { inScope = false; } }
    if (!inScope) inScope = SPLIT_ACTION_HREF.test(anchor.getAttribute('href') || '');
    if (!inScope) return null;
    /* 链接里不能再夹别的话：比对的是「剔除图标字形后的可见文案」，不是 raw textContent
     * （图标连字 cloud_upload 本身就在 textContent 里，等 raw 相等永远不会命中）。 */
    if (anchorLabelText(anchor) !== normalize(span.textContent || '')) return null;
    return anchor;
}

function writeSplitActionNode(node, value) {
    const raw = node.nodeValue || '';
    if (raw === value) return false;
    if (!State.originals.has(node)) State.originals.set(node, raw);
    State.writing = true;
    node.nodeValue = value;
    State.writing = false;
    State.lastWritten.set(node, value);
    State.stats.nodes++;
    return true;
}

function translateSplitNavAction(root) {
    if (!root || !root.querySelectorAll) return;
    let spans = [];
    try { spans = root.querySelectorAll('span'); } catch (e) { return; }
    let allowSel = '';
    try { allowSel = scopedAllowSelector(); } catch (e) { allowSel = ''; }
    for (const span of spans) {
        if (span.children.length !== 1) continue;
        const strong = span.children[0];
        if (!strong || strong.tagName !== 'STRONG') continue;
        const nounKey = normalize(strong.textContent || '');
        const noun = SPLIT_ACTION_NOUNS[nounKey];
        if (!noun) continue;
        let verbNode = null;
        for (const child of span.childNodes) {
            if (child.nodeType === 3 && normalize(child.nodeValue || '')) { verbNode = child; break; }
        }
        if (!verbNode) continue;
        const verb = SPLIT_ACTION_VERBS[normalize(verbNode.nodeValue || '')];
        if (!verb) continue;
        if (!splitActionAnchor(span)) continue;
        /* 硬 UGC 永远优先：作者正文里的同形结构一律不动 */
        if (siteHardUgcHit(span) || siteHardUgcHit(strong)) continue;
        /* 站点把动作链接整族放进 ignore（Nexus 的 a[href*="/videos/"]）时，
         * 只有被某条 scoped 规则 allow 精确点名才翻——与引擎其余通道同一口径。 */
        if (isIgnored(span)) {
            let allowed = false;
            if (allowSel) { try { allowed = !!span.closest(allowSel); } catch (e) { allowed = false; } }
            if (!allowed) continue;
        }
        const rawVerb = verbNode.nodeValue || '';
        const lead = rawVerb.match(/^\s*/)[0];
        writeSplitActionNode(verbNode, lead + verb);
        const nounNode = strong.firstChild;
        if (nounNode && nounNode.nodeType === 3 && normalize(nounNode.nodeValue || '') === nounKey) {
            const rawNoun = nounNode.nodeValue || '';
            writeSplitActionNode(nounNode, noun + rawNoun.match(/\s*$/)[0]);
        }
    }
}

function translateSplitResultCounter(root) {
    if (!root || !root.querySelectorAll) return;
    // 区间形态 1-20 of 868 results；末页 / 仅一条时不带区间：1 of 1 result、21 of 21 results
    const resultRe = /^[\d,]+(?:\s*-\s*[\d,]+)? of [\d,]+ results?$/i;
    const doc = root.ownerDocument || root;

    for (const el of elementDescendants(root)) {
        if (isIgnored(el) || !resultRe.test(normalize(el.textContent || ''))) continue;
        let nestedMatch = false;
        for (const child of el.children) {
            if (resultRe.test(normalize(child.textContent || ''))) { nestedMatch = true; break; }
        }
        if (nestedMatch) continue;

        const walker = doc.createTreeWalker(el, 4 /* NodeFilter.SHOW_TEXT */, null);
        const nodes = [];
        let node = walker.nextNode();
        while (node) { nodes.push(node); node = walker.nextNode(); }
        const write = (target, value, count = true) => {
            if (!target || target.nodeValue === value) return;
            if (!State.originals.has(target)) State.originals.set(target, target.nodeValue);
            State.writing = true;
            target.nodeValue = value;
            State.writing = false;
            State.lastWritten.set(target, value);
            if (count) State.stats.nodes++;
        };

        for (let i = 0; i < nodes.length; i++) {
            const textNode = nodes[i];
            const token = normalize(textNode.nodeValue || '').toLowerCase();
            if (token === 'of') {
                const previous = nodes[i - 1];
                if (previous && /^\s*[\d,]+(?:\s*-\s*[\d,]+)?\s*$/.test(previous.nodeValue || '')) {
                    write(previous, (previous.nodeValue || '').replace(/\s+$/, ''), false);
                }
                write(textNode, '，共 ');
            } else if (token === 'results') {
                write(textNode, ' 条结果');
            } else if (token === 'result') {
                write(textNode, ' 条结果');
                const suffix = nodes[i + 1];
                if (suffix && normalize(suffix.nodeValue || '').toLowerCase() === 's') {
                    write(suffix, '', false);
                    i++;
                }
            }
        }
    }
}

/* 上传成功摘要含动态数量和 React 拆开的 community / 冒号；
 * 仅在完整摘要容器匹配时修正，避免改写 UGC 标点。 */
function translateSplitPackageListingSummary(root) {
    if (!root || !root.querySelectorAll) return;
    const summaryRe = /^(?:The package is listed in|软件包已发布到)\s+[\d,]+\s+(?:communities|community|个社区)\s*[:：]\s*$/i;
    const doc = root.ownerDocument || root;

    for (const el of elementDescendants(root)) {
        if (isIgnored(el) || !summaryRe.test(normalize(el.textContent || ''))) continue;
        let nestedMatch = false;
        for (const child of el.children) {
            if (summaryRe.test(normalize(child.textContent || ''))) { nestedMatch = true; break; }
        }
        if (nestedMatch) continue;

        const walker = doc.createTreeWalker(el, 4 /* NodeFilter.SHOW_TEXT */, null);
        let node = walker.nextNode();
        while (node) {
            const raw = node.nodeValue || '';
            const value = raw
                .replace(/The package is listed in/i, '软件包已发布到')
                .replace(/\bcommunities?\b/i, '个社区')
                .replace(/:\s*$/, suffix => suffix.replace(':', '：'));
            if (value !== raw) {
                if (!State.originals.has(node)) State.originals.set(node, raw);
                State.writing = true;
                node.nodeValue = value;
                State.writing = false;
                State.lastWritten.set(node, value);
                State.stats.nodes++;
            }
            node = walker.nextNode();
        }
    }
}

/* 详情侧栏 Dependants 链接在 SSR / 水合后是「数字」+「 other mods」两个文本节点：
 *   <a class="link" href="…/dependants/">14<!-- --> other mods</a>
 * 站方模板固定用复数（0/1 也不换词），中文统一写成「<数字> 个其他模组」。
 * 只在 href 指向 /dependants 的链接里做；描述、README、评论里的同串一律不动。 */
function translateSplitOtherModsCounter(root) {
    if (!root || !root.querySelectorAll) return;
    const totalRe = /^\d[\d,]* other mods?$/i;
    const doc = root.ownerDocument || root;

    /* 只取目标链接本身，不为这一条遍历全站节点：
     * root 可能就是链接（动态插入），否则在子树里按 href 精确找。 */
    const links = [];
    if (root.nodeType === 1 && root.matches && root.matches('a[href*="/dependants"]')) links.push(root);
    for (const found of root.querySelectorAll('a[href*="/dependants"]')) links.push(found);
    if (!links.length) return;

    for (const el of links) {
        if (isIgnored(el)) continue;
        if (el.tagName !== 'A') continue;
        if (!totalRe.test(normalize(el.textContent || ''))) continue;
        let nestedMatch = false;
        for (const child of el.children) {
            if (totalRe.test(normalize(child.textContent || ''))) { nestedMatch = true; break; }
        }
        if (nestedMatch) continue;

        const walker = doc.createTreeWalker(el, 4 /* NodeFilter.SHOW_TEXT */, null);
        let node = walker.nextNode();
        while (node) {
            const raw = node.nodeValue || '';
            if (/^other mods?$/i.test(normalize(raw))) {
                const lead = raw.match(/^\s*/)[0];
                const trail = raw.match(/\s*$/)[0];
                const value = lead + '个其他模组' + trail;
                if (value !== raw) {
                    if (!State.originals.has(node)) State.originals.set(node, raw);
                    State.writing = true;
                    node.nodeValue = value;
                    State.writing = false;
                    State.lastWritten.set(node, value);
                    State.stats.nodes++;
                }
            }
            node = walker.nextNode();
        }
    }
}

/* 页脚版权行：SSR 是单个文本节点（"© 2026 Thunderstore and contributors."），
 * React 水合可能把年份 / 主体拆成多个节点（"© " + "2026" + " Thunderstore and contributors."）。
 * 年份与版权主体是插值，逐字节保留；只把模板词尾 "and contributors." 换成「及贡献者。」。
 * 只在 .footer-copyright__footnote 容器里做，且容器文本必须以 © + 年份开头，避免误伤别处。 */
function translateSplitCopyrightFootnote(root) {
    if (!root || !root.querySelectorAll) return;
    if (!State.site || State.site.id !== 'thunderstore') return;
    const targets = [];
    if (root.matches && root.matches('.footer-copyright__footnote')) targets.push(root);
    for (const el of root.querySelectorAll('.footer-copyright__footnote')) targets.push(el);
    if (!targets.length) return;
    const doc = root.ownerDocument || root;

    for (const host of targets) {
        if (isIgnored(host)) continue;
        const whole = normalize(host.textContent || '');
        if (!/^© \d{4} /.test(whole) || whole.indexOf('contributors') === -1) continue;

        const walker = doc.createTreeWalker(host, 4 /* NodeFilter.SHOW_TEXT */, null);
        let node = walker.nextNode();
        while (node) {
            const raw = node.nodeValue || '';
            let value = raw;
            /* 三种真实形态都只换模板词尾：
             *   ① 整句单节点 "© 2026 Thunderstore and contributors."（SSR 字符串模板）
             *   ② 年份拆开后的 " Thunderstore and contributors."（React 水合把 {year} 提出来）
             *   ③ 只剩 " and contributors." 的词尾节点
             * 前缀（©、年份、版权主体）逐字节保留。 */
            /* 末尾空白（水合后可能是 " Overwolf Ltd and contributors. "）也要逐字节保留 */
            const tail = raw.match(/and contributors\.(\s*)$/);
            if (tail) value = raw.slice(0, tail.index) + '及贡献者。' + tail[1];
            if (value !== raw) {
                if (!State.originals.has(node)) State.originals.set(node, raw);
                State.writing = true;
                node.nodeValue = value;
                State.writing = false;
                State.lastWritten.set(node, value);
                State.stats.nodes++;
            }
            node = walker.nextNode();
        }
    }
}

/* Required 计数在 React SSR 中被注释拆成 "Required (" / 数字 / ")"；
 * 仅在完整计数容器吻合时翻译，避免误碰 UGC 里的普通单词。 */
function translateSplitRequiredCounter(root) {
    if (!root || !root.querySelectorAll) return;
    const requiredRe = /^(?:Required|必需依赖)\s*\(\s*[\d,]+\s*\)$/i;
    const doc = root.ownerDocument || root;

    for (const el of elementDescendants(root)) {
        if (isIgnored(el) || !requiredRe.test(normalize(el.textContent || ''))) continue;
        let nestedMatch = false;
        for (const child of el.children) {
            if (requiredRe.test(normalize(child.textContent || ''))) { nestedMatch = true; break; }
        }
        if (nestedMatch) continue;

        const walker = doc.createTreeWalker(el, 4 /* NodeFilter.SHOW_TEXT */, null);
        const nodes = [];
        let node = walker.nextNode();
        while (node) { nodes.push(node); node = walker.nextNode(); }
        const write = (target, value) => {
            if (target.nodeValue === value) return;
            if (!State.originals.has(target)) State.originals.set(target, target.nodeValue);
            State.writing = true;
            target.nodeValue = value;
            State.writing = false;
            State.lastWritten.set(target, value);
            State.stats.nodes++;
        };

        for (const textNode of nodes) {
            const raw = textNode.nodeValue || '';
            const value = raw
                .replace(/\bRequired\b/i, '必需依赖')
                .replace(/(必需依赖)\s*\(/, '$1（')
                .replace(/\s*\)/g, '）');
            write(textNode, value);
        }

        // React 也可能把标签、空格与括号分成三个不同文本节点。
        for (let i = 0; i < nodes.length - 1; i++) {
            const left = nodes[i];
            const right = nodes[i + 1];
            if (/必需依赖\s+$/.test(left.nodeValue || '') && /^\s*（/.test(right.nodeValue || '')) {
                write(left, left.nodeValue.replace(/\s+$/, ''));
                write(right, right.nodeValue.replace(/^\s+/, ''));
            }
            if (/[\d,]+\s+$/.test(left.nodeValue || '') && /^\s*）/.test(right.nodeValue || '')) {
                write(left, left.nodeValue.replace(/\s+$/, ''));
                write(right, right.nodeValue.replace(/^\s+/, ''));
            }
        }
    }
}

/* ------------------------------------------------------------------ DOM 遍历 */

function scanRoot(root) {
    if (!root) return;
    const doc = root.ownerDocument || root;
    const walker = doc.createTreeWalker(root, 4 /* NodeFilter.SHOW_TEXT */, null);
    const batch = [];
    let n = walker.nextNode();
    while (n) {
        batch.push(n);
        n = walker.nextNode();
    }
    /* 动态插入的节点可能自己就带 placeholder / title / aria-label：querySelectorAll 不含 root 自身 */
    if (root.nodeType === 1 && !isIgnored(root)) translateAttributes(root);
    translateHeaderNamePrefix(root);
    for (const node of batch) translateTextNode(node);
    translateSplitResultCounter(root);
    translateSplitRequiredCounter(root);
    translateSplitPackageListingSummary(root);
    translateSplitOtherModsCounter(root);
    translateSplitCopyrightFootnote(root);
    translateSplitNavAction(root);

    /* 开放 shadow root：组件自己的树 document 看不到，这里单独走一遍。
     * 先按 host.isConnected 回收已卸载宿主（否则摘掉的组件永远留在登记表里），
     * 再登记/扫描；一次只走一遍，不给通用引擎加第二条扫描路径。 */
    pruneShadowRoots();
    for (const sr of shadowRootsUnder(root)) {
        trackShadowRoot(sr);
        scanShadowRoot(sr);
    }

    if (root.querySelectorAll) {
        const sel = CONFIG.ATTRS.map(a => '[' + a + ']').join(',');
        for (const el of root.querySelectorAll(sel)) {
            /* 默认整元素跳过（含 TEXTAREA）；唯一的例外是「站点规则显式 allow 了它」的 textarea：
             * 讨论区 / 评论框的占位文案是站方固定 UI（mod.io 的 Add a comment...），
             * 但 textarea 同时是用户输入区，所以只有规则用 allow 精确点名时才走属性通道，
             * 正文与 value 一个字节都不动。未点名的 textarea 仍整元素跳过（既有口径与用例不变）。 */
            if (isIgnored(el) && !(el.tagName === 'TEXTAREA' && textareaAllowHit(el))) continue;
            translateAttributes(el);
        }
    }
}

/* textarea 属性通道的放行判定：当前页型必须有一条 scoped 规则，同时满足
 *   ① 规则的 selector 命中该元素（说明这条规则就是为这个控件写的）；
 *   ② 规则声明了 allow 且该元素被 allow 点名（与 ignore 区的放行语义一致）。
 * 这样「讨论区占位文案」这类站方控件可以翻，站点其它 textarea（含弹层里的）依旧不动。 */
function textareaAllowHit(el) {
    if (!el || !State.scoped.length || typeof el.closest !== 'function') return false;
    for (const rule of State.scoped) {
        if (!rule.allow) continue;
        try {
            if (!el.closest(rule.selector)) continue;
            if (!el.closest(rule.allow)) continue;
        } catch (e) { continue; }
        return true;
    }
    return false;
}

function schedule() {
    if (!State.enabled) return;
    if (State.timer) return;
    State.timer = setTimeout(() => {
        State.timer = 0;
        if (!State.enabled) return;
        scanRoot(document.body);
        /* 已知的开放 shadow root 也补一遍：组件在 body 扫描之后才挂树时，
         * document 级观察器只看得到宿主元素，看不到它内部的改动。 */
        if (State.shadowRoots.length) {
            pruneShadowRoots();
            for (const rec of State.shadowRoots) scanShadowRoot(rec.ref.deref());
        }
    }, CONFIG.DEBOUNCE);
}

/* allow 宿主命中：节点自身 closest(allow 并集) 或后代 querySelector(同一并集) 命中。
 * 只用于「ignore 区里的动态节点到底要不要进 scanRoot」这一个判断；
 * hardUgc、可编辑区与 SKIP_TAGS 在这里先行挡下，避免 allow 把 UGC 结构带进扫描。 */
function allowHostHit(node) {
    const sel = scopedAllowSelector();
    if (!sel) return false;
    if (siteHardUgcHit(node)) return false;
    if (node.isContentEditable) return false;
    if (CONFIG.SKIP_TAGS.indexOf(node.tagName) !== -1) return false;
    try {
        if (node.closest(sel)) return true;
    } catch (e) { /* 选择器非法按未命中处理 */ }
    try {
        if (node.querySelector && node.querySelector(sel)) return true;
    } catch (e) { /* 同上 */ }
    return false;
}

/* Incremental translation for freshly parsed/inserted nodes.
 * This is what makes the first paint already Chinese: no DOMContentLoaded wait, no 80ms debounce.
 * Cost is proportional to the changed subtree; translation is idempotent, so React hydration
 * writing English back simply gets translated again on the next batch (no self-feeding loop). */
function translateSubtree(node) {
    if (!node) return;
    if (node.nodeType === 3) { translateTextNode(node); return; }
    if (node.nodeType !== 1) return;
    /* 落在 ignore 区里的动态节点：只有自身/后代命中某条 scoped allow 时才继续扫描。
     * 现状问题（mod.io 实页复现）：卡片锚点 a[href*="/m/"] 整棵忽略，hover 时才挂出的
     * tooltip 浮层即使被规则 allow 指向，也在这里被整批挡掉，永远等不到扫描。
     * 放宽只到「allow 宿主」这一层，保护口径全部保留：
     *   · hardUgc 不可被 allow 穿透，仍然整棵挡下
     *   · contenteditable 与 SKIP_TAGS（pre / code / kbd / textarea …）整棵挡下
     *   · 真正写不写仍由 lookupScoped 的 rule.allow / rule.exclude / hardUgc 判定
     * 不做全量 rescan，也不改站点 ignore 本身。 */
    if (isIgnored(node) && !allowHostHit(node)) return;
    scanRoot(node);
    /* Whole body already scanned: the DOMContentLoaded fallback can skip the full pass. */
    try {
        if (document.body && (node === document.body || node.contains(document.body))) State.bodyScanned = true;
    } catch (e) { /* cross-document node */ }
}

/* Context containers: these entries need the full parent text to decide
 * (split result counter / required counter / listing summary / page-header author prefix). */
function translateContext(el) {
    if (!el || el.nodeType !== 1 || isIgnored(el)) return;
    translateSplitResultCounter(el);
    translateSplitRequiredCounter(el);
    translateSplitPackageListingSummary(el);
    translateHeaderNamePrefix(el);
    translateSplitOtherModsCounter(el);
    translateSplitCopyrightFootnote(el);
}

function startObserver() {
    if (State.observer) return;
    /* 回调抽成具名函数：document 级与各开放 shadow root 共用同一套处理逻辑。
     * shadow 里的节点带着自己的树，translateSubtree 只看节点本身，不需要知道来源。 */
    State.handleRecords = (records) => {
        if (!State.enabled) return;
        const nodes = [];
        const attrs = [];
        for (const r of records) {
            if (r.type === 'characterData') { nodes.push(r.target); continue; }
            if (r.type === 'attributes') { attrs.push(r.target); continue; }
            if (r.addedNodes && r.addedNodes.length) {
                for (const n of r.addedNodes) nodes.push(n);
            }
        }
        if (!nodes.length && !attrs.length) return;
        /* Same batch containing an ancestor (e.g. body plus its children): scan the ancestor once. */
        const inBatch = new Set(nodes);
        for (const n of nodes) {
            let skip = false;
            let up = n.parentNode;
            while (up) {
                if (inBatch.has(up)) { skip = true; break; }
                up = up.parentNode;
            }
            if (!skip) translateSubtree(n);
        }
        /* In-place rewrites inside an existing container: top up the nearest context container. */
        for (const n of nodes) {
            const host = n.nodeType === 1 ? n : n.parentElement;
            let ctx = null;
            try { ctx = host && host.closest ? host.closest(CONFIG.CONTEXT_SELECTOR) : null; } catch (e) { ctx = null; }
            if (ctx) translateContext(ctx);
        }
        for (const el of attrs) {
            if (!el || el.nodeType !== 1 || isIgnored(el)) continue;
            translateAttributes(el);
        }
        /* Very large batches (whole-tree swaps) get one debounced full pass as a safety net. */
        if (nodes.length > 240) schedule();
    };
    State.observer = new MutationObserver(State.handleRecords);
    try {
        // document level: at document-start body does not exist yet, but html/head/body insertions are seen
        State.observer.observe(document, {
            childList: true,
            subtree: true,
            characterData: true,
            attributes: true,
            attributeFilter: CONFIG.ATTRS,
        });
    } catch (e) {
        /* Old engines cannot observe Document: fall back to body + debounce (previous behaviour). */
        State.observer = null;
        if (!document.body) return;
        State.observer = new MutationObserver((records) => {
            if (State.enabled && records.length) schedule();
        });
        State.observer.observe(document.body, {
            childList: true,
            subtree: true,
            characterData: true,
            attributes: true,
            attributeFilter: CONFIG.ATTRS,
        });
    }
}

function stopObserver() {
    if (State.observer) { State.observer.disconnect(); State.observer = null; }
    /* shadow 观察器逐条断开：登记表与观察器必须一起清，否则 root 被观察器钉住不回收 */
    for (const rec of State.shadowRoots) {
        if (!rec.obs) continue;
        try { rec.obs.disconnect(); } catch (e) { /* 已断开 */ }
        rec.obs = null;
    }
    State.shadowRoots.length = 0;
    if (State.timer) { clearTimeout(State.timer); State.timer = 0; }
}

/* ------------------------------------------------------------------ 开关 */

/* 还原一棵树（document.body 或某个开放 shadow root）。
 * 文本节点：只回写「本脚本最后写入、且之后没被站点改写」的节点。
 * 当前值与 lastWritten 不一致 ⇒ 站点（含关闭期间）已经改写，以站点当前值为准，
 * 把原文更新为它并跳过回写，避免关闭操作复活过期内容。 */
function restoreTree(root) {
    if (!root || !root.ownerDocument) return;
    const walker = root.ownerDocument.createTreeWalker(root, 4, null);
    let n = walker.nextNode();
    while (n) {
        const written = State.lastWritten.get(n);
        if (written !== undefined) {
            const current = n.nodeValue;
            if (current !== written) {
                State.originals.set(n, current);
            } else if (State.originals.has(n)) {
                n.nodeValue = State.originals.get(n);
            }
            State.lastWritten.delete(n);
        }
        n = walker.nextNode();
    }
    // 属性：逐元素逐属性还原，placeholder / aria-label / title 各自独立。
    // 只处理本脚本写过的属性；站点在关闭期间移除的不要复活，改写的以当前值为准。
    if (!root.querySelectorAll) return;
    const attrSelector = CONFIG.ATTRS.map(a => '[' + a + ']').join(',');
    for (const el of root.querySelectorAll(attrSelector)) {
        const record = State.attrOriginals.get(el);
        const written = State.attrLastWritten.get(el);
        if (!record || !written) continue;
        for (const attr of Object.keys(written)) {
            const current = el.getAttribute(attr);
            if (current === null) { delete record[attr]; continue; }              // 站点已移除：不复活
            if (current !== written[attr]) { record[attr] = current; continue; }  // 站点已改写：以当前值为准
            if (attr in record) el.setAttribute(attr, record[attr]);
        }
        State.attrLastWritten.delete(el);
    }
}

function restoreAll() {
    restoreTree(document.body);
    /* 开放 shadow root 里的写入同样要逐字还原（<mod-download-modal> 的按钮文案等）。
     * 两路取并集：登记表（含上限淘汰后仍挂着的那些由 DOM 现况补回来）——淘汰只是不再观察，
     * 不代表它从文档上消失了；只在文档上的 root 必须照样还原，否则关开关会留下中文残影。 */
    pruneShadowRoots();
    const done = new Set();
    const roots = [];
    for (const rec of State.shadowRoots) {
        const sr = rec.ref.deref();
        if (sr && !done.has(sr)) { done.add(sr); roots.push(sr); }
    }
    let live = [];
    try { live = shadowRootsUnder(document.body); } catch (e) { live = []; }
    for (const sr of live) {
        if (sr && !done.has(sr)) { done.add(sr); roots.push(sr); }
    }
    for (const sr of roots) restoreTree(sr);
}

function setEnabled(on) {
    State.enabled = !!on;
    if (State.enabled) {
        scanRoot(document.body);
        startObserver();
    } else {
        /* 先还原再停观察器：shadow root 的登记表在 stopObserver 里清空，
         * 反过来会让组件里的译文（Manual 等）关不掉。 */
        restoreAll();
        stopObserver();
    }
    return State.enabled;
}

/* ------------------------------------------------------------------ 生命周期 */

function onLocationChange() {
    if (!State.site) return;
    const page = currentPage(State.site);
    if (page === State.page) return;
    State.page = page;
    /* SPA 切到非 HTML 页型（接口/下载/资源）：撤掉观察与译文，一个字节都不留 */
    if (siteSkipPage(State.site, page)) {
        stopObserver();
        restoreAll();
        return;
    }
    buildDict(State.site, page);
    // 只重建「按页型装配」的东西（词条/正则/上下文规则/ignore，buildDict 内完成）与页头名称保护；
    // 原文容器必须保留：SPA 切页不销毁导航、筛选控件等节点，重建会让这些节点的原文丢失，
    // 关闭开关时无法逐字还原（originals / attrOriginals / lastWritten 均为 WeakMap，随节点回收）。
    State.protectedNodes = new WeakSet();
    /* 从 skip 页型切回正常页型时观察器已被 stopObserver 撤掉：这里必须补挂，
     * 否则 SPA 回到 HTML 路由后再插入的节点永远不会被翻译（startObserver 幂等）。 */
    if (State.enabled) { startObserver(); scanRoot(document.body); }
}

function boot() {
    State.site = detectSite();
    if (!State.site) return false;
    State.page = currentPage(State.site);
    /* 非 HTML 页型（JSON 接口 / 下载流 / 静态资源）：@match 放宽后仍不启动引擎 */
    if (siteSkipPage(State.site, State.page)) return false;
    buildDict(State.site, State.page);

    /* Start during parsing: document-level observer + in-place translation of new nodes
     * (no DOMContentLoaded wait, no 80ms debounce). At document-start body may not exist yet. */
    startObserver();
    if (document.body) {
        if (State.enabled) scanRoot(document.body);
    } else {
        // Safety net: one full pass when parsing finishes (already translated nodes are idempotent).
        document.addEventListener('DOMContentLoaded', () => {
            if (!State.enabled || !document.body) return;
            if (State.bodyScanned) return;        // parsing already scanned the whole body
            scanRoot(document.body);
        }, { once: true });
    }
    return true;
}

/* ------------------------------------------------------------------ 调试出口 */

const API = {
    get version() { return typeof VERSION !== 'undefined' ? VERSION : 'dev'; },
    get site() { return State.site ? State.site.id : null; },
    get page() { return State.page; },
    get stats() { return { nodes: State.stats.nodes, attrs: State.stats.attrs }; },
    get enabled() { return State.enabled; },
    /* 调试出口：开放 shadow root 的登记数与实际挂着观察器的条数。
     * 两者都应有界（≤ SHADOW_ROOT_LIMIT），组件反复挂载后不再增长。 */
    get shadow() {
        return {
            roots: State.shadowRoots.length,
            observers: State.shadowRoots.filter(rec => rec.obs).length,
        };
    },
    entries() { return State.dict.size; },
    setEnabled,
    rescan: () => scanRoot(document.body),
};

/* =============================================================================
 * community-prefs.js —— 社区主页真实筛选偏好的跨文档记忆（与视觉 guard 分离）
 *
 * 目标：用户在 **社区主页 /c/<社区>/** 上真实选择过分区（单选 `section`）或分类
 * （多选 `includedCategories` / `excludedCategories`）之后，同一标签页里以「裸主页」
 * 再次进入（详情 → 裸主页的整页新文档、详情 → 主页的 SPA 返回）时恢复这次真实选择。
 *
 * 记录的是**状态**而不是「URL 变了」：
 *   mode: 'all'   默认 All（没有选具体分区；分类可以同时存在）
 *         'first' 手选回第一档（站方因此删掉了 section 参数）
 *         'uuid'  具体分区
 *   include[] / exclude[] 分类（保持原顺序与重复项）
 * 规则：
 *   · 「All + 分类」是合法状态：选 All 不会清掉仍在 URL 里的分类。
 *   · 「第一档 + 无分类/有分类」也是合法状态：从 All 手选第一档不会被当成「清空」。
 *   · 只有「All 且没有任何分类」，或用户从未真实筛选过，才等于默认（不保存 / 删除）。
 *   · 只有真实分区单选 / 分类控件上的 click / 选择类键盘才算手选；普通点击、显式分享链接
 *     不会变成长期手选（显式链接只是「这次按链接来」）。
 *   · 恢复只作用于社区主页；离开主页（如作者页）时立即解除为了主页而注入的「已手选」抑制，
 *     不会把同社区作者页永久锁在默认 All 之外。
 *   · 「活动手选」按具体页面归属：默认模块的手选记忆按社区分键（主页与同社区作者页共用），
 *     这里额外记住这条手选是在哪个具体页面（主页 / 某个作者页）上做的，路由切到别的具体页面
 *     时先收回它 —— 作者页 / 另一个作者页因此回到独立默认 All，主页偏好仍按存储恢复。
 *   · 恢复只重写 section / includedCategories / excludedCategories，其它参数与 hash 原样保留。
 *   · 存储按标签页（sessionStorage）+ 社区分键，条数与 TTL 有上限；跨社区不串。
 * ========================================================================== */

const PREF_PREFIX = 'modsZh.pref.';
const PREF_INDEX = 'modsZh.prefIndex';
const PREF_MAX = 8;
const PREF_TTL_MS = 6 * 60 * 60 * 1000;   // 6 小时
const PREF_KEY_SECTION = 'section';
const PREF_KEY_INCLUDE = 'includedcategories';
const PREF_KEY_EXCLUDE = 'excludedcategories';
const PREF_SUMMARY_TEXT = /^(?:sections|分区)$/i;

const CommunityPrefsState = {
    /** @type {{slug:string, kind:'section'|'category', at:number}|null} 最近一次真实筛选交互 */
    pending: null,
    /** @type {{slug:string, value:string}|null} 我们为了主页而注入的「已手选」抑制 */
    suppressed: null,
    restored: '',         // 最近一次恢复的目标 URL（诊断）
    status: { prefs: 'idle', reason: '', target: '' },
};

/** 活动手选的具体页面归属：slug -> { path, value }。默认模块的手选 map 按社区分键，
 *  主页与同社区作者页共用一条，所以这里额外记住它是在哪个具体页面上做出来的。 */
const PrefScope = { marks: new Map() };

function prefStatus(prefs, reason, target) {
    CommunityPrefsState.status = { prefs, reason: reason || '', target: target || '' };
    return CommunityPrefsState.status;
}

/* ---------------------------------------------------------------- 存储 */

/** 存储区：优先 sessionStorage（本身就是按标签页）；测试可用 window.__MODS_ZH_PREFS_STORE__ 注入 */
function prefArea() {
    try {
        const injected = typeof window !== 'undefined' ? window.__MODS_ZH_PREFS_STORE__ : null;
        if (injected && typeof injected.getItem === 'function' && typeof injected.setItem === 'function') return injected;
    } catch (e) { /* ignore */ }
    try {
        const s = window.sessionStorage;
        if (!s) return null;
        const probe = '__modszh_pref_probe__';
        s.setItem(probe, '1');
        s.removeItem(probe);
        return s;
    } catch (e) { return null; }
}

function prefReadJson(key, fallback) {
    const area = prefArea();
    if (!area) return fallback;
    try {
        const raw = area.getItem(key);
        if (!raw) return fallback;
        const v = JSON.parse(raw);
        return v === null || v === undefined ? fallback : v;
    } catch (e) { return fallback; }
}

function prefWriteJson(key, value) {
    const area = prefArea();
    if (!area) return;
    try {
        if (value === null || value === undefined) area.removeItem(key);
        else area.setItem(key, JSON.stringify(value));
    } catch (e) { /* 配额/隐私模式 */ }
}

function prefIndexRead() {
    const list = prefReadJson(PREF_INDEX, []);
    return Array.isArray(list) ? list.filter((x) => typeof x === 'string' && x) : [];
}

function prefIndexTouch(slug) {
    const list = prefIndexRead().filter((x) => x !== slug);
    list.push(slug);
    while (list.length > PREF_MAX) prefWriteJson(PREF_PREFIX + list.shift(), null);
    prefWriteJson(PREF_INDEX, list);
}

function prefIndexDrop(slug) {
    prefWriteJson(PREF_INDEX, prefIndexRead().filter((x) => x !== slug));
}

/** 读取并归一化：兼容旧格式 { s, i, e }（s='' 视为第一档，s 为 uuid 视为具体分区） */
function prefRead(slug) {
    if (!slug) return null;
    const v = prefReadJson(PREF_PREFIX + slug, null);
    if (!v || typeof v !== 'object') return null;
    const at = Number(v.t || 0);
    if (!(Date.now() - at <= PREF_TTL_MS)) { prefClear(slug); return null; }
    const include = Array.isArray(v.i) ? v.i.map(String) : [];
    const exclude = Array.isArray(v.e) ? v.e.map(String) : [];
    let mode = '';
    let value = '';
    if (v.m === 'all' || v.m === 'first' || v.m === 'uuid') {
        mode = v.m;
        value = v.m === 'uuid' ? String(v.s || '') : '';
    } else if (Object.prototype.hasOwnProperty.call(v, 's')) {
        if (v.s) { mode = 'uuid'; value = String(v.s); }
        else mode = 'first';
    }
    if (!mode) return null;
    if (mode === 'uuid' && !value) return null;
    return { mode, value, include, exclude, at };
}

/**
 * 保存状态。空状态（All 且没有任何分类）等于默认 → 删除。
 * @param {{mode:'all'|'first'|'uuid', value?:string, include?:string[], exclude?:string[]}} state
 */
function prefSaveState(slug, state) {
    if (!slug || !state) return;
    const include = (state.include || []).map(String);
    const exclude = (state.exclude || []).map(String);
    const mode = state.mode;
    if (mode === 'all' && !include.length && !exclude.length) return prefClear(slug);
    if (mode === 'uuid' && !state.value) return prefClear(slug);
    prefWriteJson(PREF_PREFIX + slug, {
        m: mode,
        s: mode === 'uuid' ? String(state.value) : '',
        i: include,
        e: exclude,
        t: Date.now(),
    });
    prefIndexTouch(slug);
}

function prefClear(slug) {
    if (!slug) return;
    prefWriteJson(PREF_PREFIX + slug, null);
    prefIndexDrop(slug);
}

/* ---------------------------------------------------------------- URL */

/** 社区主页 slug：只有 /c/<社区>/ 算主页（作者页 /c/<社区>/p/<作者>/ 不算） */
function prefHomeSlug(pathname) {
    const m = /^\/c\/([^/]+)\/?$/.exec(typeof pathname === 'string' ? pathname : '');
    return m ? m[1] : '';
}

/** 社区 slug（/c/<slug>/ 或 /c/<slug>/p/<作者>/）：活动手选的作用域 */
function prefCommunitySlug(pathname) {
    const m = /^\/c\/([^/]+)/.exec(typeof pathname === 'string' ? pathname : '');
    return m ? m[1] : '';
}

/** 解析查询串：section（null=没有），include[] / exclude[]（保持原顺序与重复项） */
function prefParse(search) {
    let s = typeof search === 'string' ? search : '';
    if (s.charAt(0) === '?') s = s.slice(1);
    const out = { section: null, include: [], exclude: [], hasFilter: false };
    if (!s) return out;
    for (const part of s.split('&')) {
        if (!part) continue;
        const eq = part.indexOf('=');
        const rawKey = (eq === -1 ? part : part.slice(0, eq)).replace(/\+/g, ' ');
        const rawVal = eq === -1 ? '' : part.slice(eq + 1).replace(/\+/g, ' ');
        let key = rawKey;
        let val = rawVal;
        try { key = decodeURIComponent(rawKey); } catch (e) { key = rawKey; }
        try { val = decodeURIComponent(rawVal); } catch (e) { val = rawVal; }
        const lower = key.toLowerCase();
        if (lower === PREF_KEY_SECTION) { if (out.section === null) out.section = val; continue; }
        if (lower === PREF_KEY_INCLUDE) { out.include.push(val); continue; }
        if (lower === PREF_KEY_EXCLUDE) { out.exclude.push(val); continue; }
    }
    out.hasFilter = out.section !== null || out.include.length > 0 || out.exclude.length > 0;
    return out;
}

/** 恢复目标：只重写 section / includedCategories / excludedCategories，其它参数与 hash 原样保留 */
function prefBuildUrl(sectionValue, include, exclude) {
    const keep = [];
    const raw = location.search || '';
    if (raw && raw !== '?') {
        for (const part of raw.slice(1).split('&')) {
            if (!part) continue;
            const rawKey = (part.split('=')[0] || '').replace(/\+/g, ' ');
            let key = rawKey;
            try { key = decodeURIComponent(rawKey); } catch (e) { key = rawKey; }
            const lower = key.toLowerCase();
            if (lower === PREF_KEY_SECTION || lower === PREF_KEY_INCLUDE || lower === PREF_KEY_EXCLUDE) continue;
            keep.push(part);                                   // 无关参数原样保留（含原始编码）
        }
    }
    if (sectionValue) keep.push('section=' + encodeURIComponent(sectionValue));
    for (const v of include || []) keep.push('includedCategories=' + encodeURIComponent(v));
    for (const v of exclude || []) keep.push('excludedCategories=' + encodeURIComponent(v));
    if (!keep.length) return '';
    return location.pathname + '?' + keep.join('&') + (location.hash || '');
}

/* ---------------------------------------------------------------- 真实选择 */

/** 分区单选组：<details> 的 <summary> 是 Sections（或已被脚本译成 分区） */
function prefIsSectionGroup(group) {
    try {
        const details = group.closest ? group.closest('details') : null;
        if (!details) return false;
        const summary = details.querySelector('summary');
        if (!summary) return false;
        return PREF_SUMMARY_TEXT.test(String(summary.textContent || '').replace(/\s+/g, ' ').trim());
    } catch (e) { return false; }
}

/** 当前真正选中的分区值（读控件本身，而不是猜 URL）：'all' | uuid | null */
function prefDomSection() {
    let groups = [];
    try { groups = document.querySelectorAll('[role="radiogroup"]'); } catch (e) { return null; }
    for (const group of groups) {
        if (!prefIsSectionGroup(group)) continue;
        let el = null;
        try { el = group.querySelector('button[role="radio"][aria-checked="true"]'); } catch (e) { el = null; }
        if (!el) { try { el = group.querySelector('input[type="radio"][checked]'); } catch (e) { el = null; } }
        if (!el) continue;
        return String(el.getAttribute('value') || '');
    }
    return null;
}

/** 事件目标落在哪个分区选项上（点击 label 文本时回溯到同 label 的 input） */
function prefOptionValue(target) {
    let el = null;
    try { el = target.closest ? target.closest('button[role="radio"], input[type="radio"]') : null; } catch (e) { el = null; }
    if (el) return String(el.getAttribute('value') || '');
    let label = null;
    try { label = target.closest ? target.closest('label') : null; } catch (e) { label = null; }
    if (label) {
        try {
            const inner = label.querySelector('button[role="radio"], input[type="radio"]');
            if (inner) return String(inner.getAttribute('value') || '');
        } catch (e) { /* ignore */ }
    }
    return '';
}

/**
 * 一次交互 → 状态。分区交互以**控件当前选中值**为准（点击瞬间的 URL 还是旧值）；
 * 分类交互只更新分类，不动分区模式。
 */
function prefStateFrom(pending, parsed) {
    const include = parsed.include;
    const exclude = parsed.exclude;
    const domSection = prefDomSection();

    if (pending.kind === 'section') {
        const picked = pending.value;
        if (picked === 'all') return { mode: 'all', include, exclude };
        if (picked) return { mode: 'uuid', value: picked, include, exclude };
        /* 键盘选择：读不到点击值 → 用控件当前选中值 */
        if (domSection === 'all') return { mode: 'all', include, exclude };
        if (domSection) return { mode: 'uuid', value: domSection, include, exclude };
        /* 站方把 section 参数删掉了（手选第一档） */
        if (parsed.section === null) return { mode: 'first', include, exclude };
        if (parsed.section && parsed.section !== 'all') return { mode: 'uuid', value: parsed.section, include, exclude };
        return { mode: 'all', include, exclude };
    }

    /* 分类交互：分区模式沿用当前真实状态（DOM 优先，其次 URL） */
    if (domSection === 'all') return { mode: 'all', include, exclude };
    if (domSection) return { mode: 'uuid', value: domSection, include, exclude };
    if (parsed.section === null) {
        /* 没有 section 参数且读不到控件：沿用此前的模式，没有就按第一档（站方默认） */
        const prev = prefRead(pending.slug);
        if (prev) return { mode: prev.mode, value: prev.value, include, exclude };
        return { mode: 'first', include, exclude };
    }
    if (parsed.section === 'all') return { mode: 'all', include, exclude };
    return { mode: 'uuid', value: parsed.section, include, exclude };
}

/* ---------------------------------------------------------------- 与默认模块的抑制 */

/**
 * 为「主页恢复」临时把该社区标记为已手选，避免默认模块在本文件里补 All。
 * 只在当前值本来就是「没有手选」时接管；离开主页或文档结束会还原（见 prefReleaseManual）。
 */
function prefMarkManual(slug, value) {
    if (!slug) return;
    const val = value === null || value === undefined ? '' : String(value);
    if (CommunityPrefsState.suppressed && CommunityPrefsState.suppressed.slug === slug
        && CommunityPrefsState.suppressed.value === val) return;
    prefReleaseManual();
    let prev = null;
    try { prev = (typeof sectionManualGet === 'function') ? sectionManualGet(slug) : null; } catch (e) { prev = null; }
    if (prev !== null) return;               // 已有真实手选：不接管
    try {
        if (typeof sectionManualSet === 'function') sectionManualSet(slug, val);
    } catch (e) { return; }
    try { if (typeof sectionStop === 'function') sectionStop(); } catch (e) { /* ignore */ }
    CommunityPrefsState.suppressed = { slug, value: val };
    try {
        const path = String(location.pathname || '');
        if (prefCommunitySlug(path) === slug) PrefScope.marks.set(slug, { path: path, value: val });
    } catch (e) { /* ignore */ }
}

/** 还原我们注入的抑制（只清掉「我们写进去且之后没人改过」的值） */
function prefReleaseManual() {
    const s = CommunityPrefsState.suppressed;
    if (!s) return;
    CommunityPrefsState.suppressed = null;
    try {
        const cur = (typeof sectionManualGet === 'function') ? sectionManualGet(s.slug) : null;
        if (cur === null || cur !== s.value) return;   // 期间被清掉/被改写：不要动别人的结果
        if (typeof sectionManualClear === 'function') sectionManualClear(s.slug);
    } catch (e) { /* ignore */ }
}

/* ---------------------------------------------------------------- 具体页面隔离 */

/** 解除遮挡（默认分区模块的视觉 guard）：本文件在主页保持/恢复手选时不做改写，
 *  但路由切换时默认模块可能已经挂上遮挡，这里要主动撤掉，避免计数与列表一直藏着。 */
function prefGuardRelease(reason) {
    try {
        if (typeof sectionGuardRelease === 'function') sectionGuardRelease(reason || 'prefs');
    } catch (e) { /* ignore */ }
}

/**
 * 把「活动手选」归属到具体页面。
 * 默认模块的手选记忆按社区分键（主页与同社区各作者页共用一条），因此只收回「另一个具体页面
 * 留下的、且之后没人改过」的那一条：主页 → 作者页时收回主页的手选，作者页 A → 作者页 B 时
 * 收回 A 的手选，作者页于是回到独立默认 All。主页偏好本身存在 sessionStorage 里，回到裸主页
 * 按存储恢复，不受影响；带显式 section 的链接照旧原样尊重（本函数不改 URL）。
 * @returns {string} 收回之后当前页面上的活动手选（''=没有）
 */
function prefScopeCommit(pathname) {
    const path = typeof pathname === 'string' ? pathname : '';
    const slug = prefCommunitySlug(path);
    if (!slug) return '';
    let live = null;
    try { live = (typeof sectionManualGet === 'function') ? sectionManualGet(slug) : null; } catch (e) { live = null; }
    const mark = PrefScope.marks.get(slug) || null;
    if (live !== null && mark && mark.path && mark.path !== path && mark.value === live) {
        try { if (typeof sectionManualClear === 'function') sectionManualClear(slug); } catch (e) { /* ignore */ }
        live = null;
    }
    PrefScope.marks.set(slug, { path: path, value: live });
    while (PrefScope.marks.size > PREF_MAX) {
        const first = PrefScope.marks.keys().next();
        if (!first || first.done || first.value === slug) break;
        PrefScope.marks.delete(first.value);
    }
    return live === null ? '' : String(live);
}

/** 路由入口：bootstrap 的 pushState / replaceState 包装里同步调用（早于遮挡判定） */
function communityPrefsOnRoute() {
    try {
        if (!(State.site && State.site.id === 'thunderstore')) return '';
        return prefScopeCommit(String(location.pathname || ''));
    } catch (e) { return ''; }
}

/* ---------------------------------------------------------------- 记录 */

/** 真实交互：分区单选或分类/其它筛选控件上的 click / 选择类键盘 */
function prefWatchInteractions() {
    if (prefWatchInteractions.done) return;
    prefWatchInteractions.done = true;
    const mark = (ev) => {
        try {
            if (!(State.site && State.site.id === 'thunderstore')) return;
            const target = ev && ev.target;
            if (!target || typeof target.closest !== 'function') return;
            const slug = prefHomeSlug(location.pathname);
            if (!slug) return;
            let inFilters = null;
            try { inFilters = target.closest('.package-search__filters'); } catch (e) { inFilters = null; }
            if (!inFilters) return;
            if (ev.type === 'keydown') {
                const key = String(ev.key || '');
                if (!/^(ArrowUp|ArrowDown|ArrowLeft|ArrowRight|Home|End|Enter| )$/.test(key)) return;
            }
            let group = null;
            try { group = target.closest('[role="radiogroup"]'); } catch (e) { group = null; }
            const isSection = !!(group && prefIsSectionGroup(group));
            if (!isSection) {
                /* 只认分类/其它筛选的真控件：checkbox-list、checkbox、label */
                let cat = null;
                try { cat = target.closest('.checkbox-list, [role="checkbox"], input[type="checkbox"], label'); } catch (e) { cat = null; }
                if (!cat) return;
            }
            CommunityPrefsState.pending = {
                slug,
                kind: isSection ? 'section' : 'category',
                value: isSection ? prefOptionValue(target) : '',
                at: Date.now(),
            };
        } catch (e) { /* 卸载中 */ }
    };
    document.addEventListener('click', mark, true);
    document.addEventListener('keydown', mark, true);
}

/* ---------------------------------------------------------------- 同步 */

/** 一次同步：先消费交互（记录），再在主页按需恢复。 */
function communityPrefsSync(phase) {
    if (!(State.site && State.site.id === 'thunderstore')) return prefStatus('unsupported', 'not-thunderstore', '');
    let pathname = '';
    let search = '';
    try {
        pathname = String(location.pathname || '');
        search = String(location.search || '');
    } catch (e) {
        return prefStatus('unsupported', 'document-gone', '');
    }
    const slug = prefHomeSlug(pathname);

    /* ⓪ 活动手选按具体页面归属：切到别的具体页面（作者页 / 另一个作者页）时先收回上一页的手选，
     *    否则默认模块会以「本社区有真实手选」把作者页锁在第一档，遮挡也会因此被跳过。 */
    prefScopeCommit(pathname);

    /* ① 消费真实交互（此时站点已把 URL/选中态更新完毕） */
    const pending = CommunityPrefsState.pending;
    CommunityPrefsState.pending = null;
    let acted = false;
    if (pending && slug && pending.slug === slug && prefArea()) {
        acted = true;
        const parsed = prefParse(search);
        const state = prefStateFrom(pending, parsed);
        if (state.mode === 'uuid' && !state.value) prefClear(slug);
        else prefSaveState(slug, state);
    }

    /* ①·b 本 tick 刚由真实交互驱动：当前 URL 就是用户刚选好的最终状态，
     * 不再「恢复」（否则会为同一次选择多发起一次整页 replace）。 */
    if (acted) return prefStatus('recorded', 'just-interacted', '');

    /* ② 不在主页：解除仅为主页注入的抑制（作者页/详情页不该被锁在默认 All 之外） */
    if (!slug) {
        prefReleaseManual();
        return prefStatus('idle', 'not-community-home', '');
    }

    const parsed = prefParse(search);

    /* ③ 显式目标链接优先：URL 已带筛选 → 本次按链接来，不覆盖、也不写成长手选 */
    if (parsed.hasFilter) {
        prefReleaseManual();
        return prefStatus('explicit', 'url-has-explicit-filter', '');
    }

    /* ④ 没存过状态：什么都不做，交给默认模块（无真实手选 → 默认 All） */
    const stored = prefRead(slug);
    if (!stored) {
        prefReleaseManual();
        return prefStatus('default', 'no-stored-preference', '');
    }

    /* ⑤ 恢复：All 态只恢复分类（让默认模块补 section=all）；first/uuid 分别处理 */
    if (stored.mode === 'all' && !stored.include.length && !stored.exclude.length) {
        prefClear(slug);
        prefReleaseManual();
        return prefStatus('default', 'stored-state-was-empty', '');
    }

    let sectionValue = '';
    if (stored.mode === 'uuid') sectionValue = stored.value;
    if (stored.mode === 'all') sectionValue = '';          // 不写 section，让默认模块补 All
    if (stored.mode === 'first') sectionValue = '';

    /* 先抑制默认模块（无论后面是导航还是「只保留第一档」） */
    if (stored.mode === 'first') prefMarkManual(slug, '');
    else if (stored.mode === 'uuid') prefMarkManual(slug, stored.value);
    else prefMarkManual(slug, '');                        // all + 分类：本文件里由我们恢复，避免它只补 All 丢分类

    const target = prefBuildUrl(sectionValue, stored.include, stored.exclude);
    if (!target) {
        /* 不导航（例如手选回第一档）：本页由我们保持原样，遮挡不该继续藏着计数与列表 */
        prefGuardRelease('prefs-kept');
        return prefStatus('kept', 'nothing-to-restore', '');
    }

    CommunityPrefsState.restored = target;
    prefStatus('restored', phase || 'sync', target);
    try {
        location.replace(target);
    } catch (e) {
        prefReleaseManual();
        return prefStatus('failed', 'replace-failed:' + String((e && e.message) || e), target);
    }
    return CommunityPrefsState.status;
}

/** 启动：必须早于默认分区模块（bootstrap 里先调这个） */
function communityPrefsBoot() {
    if (!(State.site && State.site.id === 'thunderstore')) return prefStatus('unsupported', 'not-thunderstore', '');
    prefWatchInteractions();
    if (!communityPrefsBoot.lifecycle) {
        communityPrefsBoot.lifecycle = true;
        window.addEventListener('pagehide', () => { prefReleaseManual(); });
    }
    return communityPrefsSync('boot');
}

/** 路由变化入口（bootstrap 的 tick 调用，早于 communitySectionSync） */
function communityPrefsOnUrlChange() {
    return communityPrefsSync('nav');
}

function communityPrefsStatus() {
    const stored = (() => {
        try {
            const slug = prefHomeSlug(location.pathname);
            return slug ? prefRead(slug) : null;
        } catch (e) { return null; }
    })();
    return {
        prefs: CommunityPrefsState.status.prefs,
        reason: CommunityPrefsState.status.reason,
        target: CommunityPrefsState.status.target,
        restored: CommunityPrefsState.restored,
        stored,
        suppressed: CommunityPrefsState.suppressed ? CommunityPrefsState.suppressed.slug : '',
        scope: Array.from(PrefScope.marks.entries()).map((e) => [e[0], e[1].path, e[1].value]),
        index: prefIndexRead(),
        max: PREF_MAX,
        ttlMs: PREF_TTL_MS,
    };
}

/* =============================================================================
 * community-section.js —— Thunderstore 社区页 / 作者列表页默认分区选 All
 *
 * 站点现状（2026-12-07 实测 SSR，见 docs/evidence/thunderstore-section-2026-12-07.md）：
 *   · /c/<社区>/ 与 /c/<社区>/p/<作者>/ 都有 <details><summary>Sections</summary>
 *     里的 Radix 单选组 div[role="radiogroup"].radio-group（侧栏 + drawer 各一份）：
 *       <label class="radio-group__label …">
 *         <button role="radio" aria-checked="true|false" data-state="checked|unchecked" value="all|uuid">
 *         <input type="radio" value="all|uuid">All
 *   · 不带 section 参数时服务端默认选**第一个真实分区**（gtfo / riskofrain2 都是
 *     「Mods (excluding AI)」），All 是固定哨兵 value="all"（= 含 AI 的全部包）。
 *   · 分类是真·多选，走 URL 的 includedCategories / excludedCategories（可重复、数值或 uuid），
 *     与单选的 section 完全不同轴；「默认 All」**不等于**抹掉分类。
 *
 * 机制：一次 location.replace（只追加 section=all，raw query 与 hash 原样保留 → 分类不受影响）。
 *   · /c/<社区>/?section=all 与 /c/<社区>/p/<作者>/?section=all 均为 HTTP 200 且 SSR 里 All
 *     就是选中项 → 不依赖客户端水合，列表由后端真实渲染。
 *   · 不用 synthetic click（SSR 未水合时可能假成功，也赌不起 Radix 是否保留其它参数）；
 *     不写 history.pushState/replaceState 伪造 URL，不 patch fetch/XHR/定时器，不新增 @grant。
 *   · replace 是整篇文档导航：新文档 URL 自带 section=all，本模块在新文档里不再改写。
 *
 * 闪烁修复（v1.0.10）：replace 从解析期到新文档首帧之间，旧文档会继续显示「第一分区」的
 * 内容（实测 GTFO / Kaldea 各 60 帧）。因此本模块在**解析期**就做两件事：
 *   1. 确认「目标路由 + 无 section + 无真实手选」后立即注入条件 CSS
 *      （`html[data-modszh-section-guard]`），只隐藏会显示错误状态的三类节点：
 *      计数（`.package-search__results`）、列表/空态（`.package-search__packages` /
 *      `.no-result`）、被选中的非 All 分区单选（含标签，侧栏与 drawer 两份都命中）。
 *      不隐藏头部、筛选器外壳、布局与抽屉开关，不做整页白屏/骨架/动画。
 *   2. document 级 MutationObserver 在解析期直接判定：分区组一解析出来就决定，
 *      不再等 DOMContentLoaded 与 160ms 静默期，二次导航更早发起。
 *   遮挡有界：already-all / 显式 section / 真实手选 / 无分区 / 失败 / 超时 / 切路由 /
 *   pagehide / bfcache 恢复都会解除；发起 replace 后另有 2.5s 兜底上限。
 *   站点 SSR 的侧栏与 drawer 分区组都排在 `.package-search__search-params`（计数）之前，
 *   因此「计数容器已出现但仍无分区组」= 本页确实没有分区：立刻解除遮挡、不做导航。
 *
 * 手选记忆（v1.0.10，按社区，文档内）：
 *   · 只有**真实交互**才算手选：分区单选上的 click（读控件 value）与选择类按键（方向键/Home/
 *     End/Enter/Space）。脚本自己补的 `section=all` 只是「默认」，永远不算手选。
 *   · URL 里出现「非 all 的显式 section」（历史条目、分享链接、书签）按显式选择记账，优先保留。
 *   · 手选分区（含手选回第一档——站点会把 section 参数删掉）在该社区之后的返回/切页里保留，
 *     不再被改写成 All；清除手选（选 All，或在筛选区交互后 URL 既无 section 也无分类）恢复默认 All。
 *   · 记忆按社区 slug 存，跨社区不串；不按 pathname 永久钉死，所以回到裸 URL 不会只剩站方默认。
 *
 * 依赖列表（/c/<社区>/p/<作者>/<包>/dependants/）：站点同样默认第一档（排除 AI），?section=all 也是
 * HTTP 200 且 SSR 两组控件都选中 All。这一页 head 的 canonical 是所属包详情（parent），因此：
 *   · 目标路径只额外放行 …/dependants/（parent 正则得出，别的子路由一律不算）；
 *   · canonical 判定额外接受「同包 parent」，跨包/跨社区仍判 stale（旧树）；
 *   · 手选记忆按 `dependants:<parent>` 单独记账，不与社区页、其它包互串。
 * ========================================================================== */

const SECTION_KEY = 'section';
const SECTION_CATEGORY_KEYS = ['includedcategories', 'excludedcategories'];
/* SPA 后的 DOM 静默期（解析期不走这条）。可被 window 覆盖：时序测试要证明
 * 「解析期没走静默期」，若阈值与被测量是同一个常量，断言就没有余量，
 * 机器负载一抖就误报。测试把它放大到 1000ms，再用远小于它的上限断言。 */
const SECTION_QUIET_MS = (() => {
    try {
        const v = Number(window.__MODS_ZH_SECTION_QUIET_MS__);
        if (v >= 0) return v;
    } catch (e) { /* 无 window */ }
    return 160;
})();
/* 「本页没有分区组」的确认窗口：SPA 从模组详情页返回社区时，站点分阶段渲染
 * （先出列表外壳与卡片，分区组稍后才挂上）。只凭「外壳已出现」就定论会把这种
 * 中间态误判成 no-sections，而 no-sections 一旦写进 decided 就永久放弃改写，
 * 结果是返回社区后仍按站点默认的第一档（Mods (excluding AI)）展示。
 * 因此「无分区」必须同时满足：文档已加载完成 + 外壳出现后再等这么久仍无分区组。 */
const SECTION_NO_SECTIONS_GRACE_MS = (() => {
    try {
        const v = Number(window.__MODS_ZH_SECTION_NO_SECTIONS_MS__);
        if (v >= 0) return v;
    } catch (e) { /* 无 window */ }
    return 900;
})();
const SECTION_SUMMARY_TEXT = /^(?:sections|分区)$/i;

/* 遮挡（只在「已确认要改写成 All」时使用） */
const SECTION_GUARD_ATTR = 'data-modszh-section-guard';
const SECTION_GUARD_STYLE_ID = 'mods-zh-section-guard';
/* 遮挡的两个上限；测试/调试可用 window.__MODS_ZH_SECTION_GUARD_{TTL,NAV}_MS__ 覆盖 */
const SECTION_GUARD_TTL_MS = (() => {
    try {
        const v = Number(window.__MODS_ZH_SECTION_GUARD_TTL_MS__);
        if (v > 0) return v;
    } catch (e) { /* 无 window */ }
    return 1500;                      // 等待判定时的上限
})();
const SECTION_GUARD_NAV_MS = (() => {
    try {
        const v = Number(window.__MODS_ZH_SECTION_GUARD_NAV_MS__);
        if (v > 0) return v;
    } catch (e) { /* 无 window */ }
    return 2500;                      // 已发起 replace 后的兜底上限
})();
const SECTION_GUARD_SELECTORS = [
    '.package-search__results',        // 计数：<p class="package-count">1-20 of 750 results</p>
    '.package-search__packages',       // 实际列表（.package-search__grid）与空态外壳
    '.no-result',                      // 空态
    '[role="radiogroup"] > label.radio-group__label--selected:not(:has(input[value="all"]))',
];
/* 站点 SSR 里侧栏/drawer 两个分区组都排在计数容器之前：计数已出现而仍无分区组 = 没有分区 */
const SECTION_SHELL_SELECTOR = '.package-search__search-params, .package-search__results';
/* 筛选区（分区 + 分类 + 其它筛选）：在此交互后若 URL 变空，视为用户清除了手选 */
const SECTION_FILTER_SELECTOR = '.package-search__filters';

/* 单条 identity 的等待预算；测试/调试可用 window.__MODS_ZH_SECTION_BUDGET_MS__ 覆盖
 * （与引擎的 __MODS_ZH_FORCE_SITE__ 同一调试约定）。生产默认 15s，到点即停。 */
const SECTION_BUDGET_MS = (() => {
    try {
        const v = Number(window.__MODS_ZH_SECTION_BUDGET_MS__);
        if (v > 0) return v;
    } catch (e) { /* 无 window */ }
    return 15000;
})();

const CommunitySectionState = {
    site: null,
    enabled: true,
    /** 本文档是否已做过一次目标路由判定（false = 冷启动解析期） */
    attempted: false,
    /** @type {Map<string, number>} identity -> 首次观察到「只有外壳、没有分区组」的时间 */
    shellSeenAt: new Map(),
    /** @type {Map<string, {section: string, reason: string, target: string}>} 已判定过的 identity
     *  -> 终态。存终态而不是只存一个集合：700ms 的 watchUrl tick 会反复调用本函数，
     *  若命中后只回一个通用的 done，no-sections / already-all 这类结论会被覆盖成 done，
     *  状态就再也读不回来了（测试与诊断都受影响）。 */
    decided: new Map(),
    /** @type {Map<string, string>} 社区 slug -> 真实手选的分区 value（'' = 第一档，站点删掉了参数） */
    manualSections: new Map(),
    /** 最近一次筛选区交互发生在哪个社区（清空筛选时只清该社区的手选记忆） */
    filterTouchKey: '',
    observer: null,
    timer: 0,
    deadline: 0,
    lastPath: '',
    navigating: false,      // 已发起 replace、等新文档接管（此时遮挡要继续）
    replaced: '',           // 最近一次发起 replace 的目标 URL（诊断用）
    status: { section: 'idle', reason: '', path: '', target: '' },
};

/** 记录某个 identity 的终态结论。700ms 的 watchUrl tick 会反复调用
 *  sectionAttempt，命中后必须原样回报这条结论，不能退化成一个通用的 done。 */
function sectionDecide(identity, section, reason, target) {
    CommunitySectionState.decided.set(identity, {
        section: section,
        reason: reason,
        target: target || '',
    });
}

const SectionGuard = {
    style: null,
    applied: false,
    timer: 0,
    reason: '',
    entry: '',      // 已经为哪个 identity 遮挡过（到点解除后不再为同一条目重复遮挡）
};

/* ---------------------------------------------------------------- URL 判定 */

/** 依赖列表 /c/<社区>/p/<作者>/<包>/dependants/：返回所属包详情 parent 路径，否则 ''。
 *  站点 head 的 canonical 指向 parent，所以只额外放行这一个路由。 */
function sectionDependantsParent(pathname) {
    const m = /^(\/c\/[^/]+\/p\/[^/]+\/[^/]+)\/dependants\/?$/.exec(typeof pathname === 'string' ? pathname : '');
    return m ? m[1] : '';
}

/** 只有社区首页 /c/<社区>/、作者列表 /c/<社区>/p/<作者>/ 与依赖列表 …/dependants/ 是目标列表 */
function sectionTargetPath(pathname) {
    const p = typeof pathname === 'string' ? pathname : '';
    if (/^\/c\/[^/]+\/?$/.test(p)) return p;
    if (/^\/c\/[^/]+\/p\/[^/]+\/?$/.test(p)) return p;
    if (sectionDependantsParent(p)) return p;   // 仅 dependants：默认分区与社区页同为第一档，?section=all 也是 200
    return '';
}

/** 社区 slug（/c/<slug>/…）：手选记忆的作用域 */
function sectionCommunityKey(path) {
    const m = /^\/c\/([^/]+)/.exec(typeof path === 'string' ? path : '');
    return m ? m[1] : '';
}

/** 手选记忆的键：普通列表按社区 slug；dependants 页按所属包详情单独记账，
 *  既不串社区页，也不串别的包。 */
function sectionManualKey(path) {
    const parent = sectionDependantsParent(path);
    if (parent) return 'dependants:' + parent;
    return sectionCommunityKey(path);
}

/**
 * 解析查询串。
 * @returns {{section: string|null, hasCategories: boolean}} section: null=没有该键，
 *          ''=空显式参数（?section=），否则为解码后的值
 */
function sectionParseSearch(search) {
    let s = typeof search === 'string' ? search : '';
    if (s.charAt(0) === '?') s = s.slice(1);
    const out = { section: null, hasCategories: false };
    if (!s) return out;
    for (const part of s.split('&')) {
        if (!part) continue;
        const eq = part.indexOf('=');
        const rawKey = (eq === -1 ? part : part.slice(0, eq)).replace(/\+/g, ' ');
        const rawVal = eq === -1 ? '' : part.slice(eq + 1).replace(/\+/g, ' ');
        let key = rawKey;
        let val = rawVal;
        try { key = decodeURIComponent(rawKey); } catch (e) { key = rawKey; }
        try { val = decodeURIComponent(rawVal); } catch (e) { val = rawVal; }
        const lower = key.toLowerCase();
        if (lower === SECTION_KEY) {
            // 重复项：只要出现过就以第一次为准（与站点读取第一个值的口径一致）
            if (out.section === null) out.section = val;
            continue;
        }
        if (SECTION_CATEGORY_KEYS.indexOf(lower) !== -1) out.hasCategories = true;
    }
    return out;
}

/** 目标 URL：追加 section=all，raw query（含分类/重复项/空值）与 hash 逐字保留。
 *  排序默认值（ordering=last-updated）由 community-order 提供片段：两个默认值合成**一次**导航，
 *  避免「先补分区、再补排序」的两次整页加载。片段是纯 URL + 存储判定，不依赖 DOM。 */
function sectionTargetUrl() {
    const raw = location.search || '';
    let search;
    if (!raw || raw === '?') search = '?' + SECTION_KEY + '=all';
    else search = raw + '&' + SECTION_KEY + '=all';
    let extra = '';
    try {
        if (typeof orderFragmentFor === 'function') {
            extra = orderFragmentFor(location.pathname, raw) || '';
        }
    } catch (e) { extra = ''; }
    return location.pathname + search + extra + (location.hash || '');
}

/** 历史条目标识：React Router 每个历史条目都会写 state.key */
function sectionEntryKey() {
    try {
        const st = history.state;
        if (st && typeof st === 'object' && typeof st.key === 'string') return st.key;
    } catch (e) { /* 跨 realm 读不到 state */ }
    return '';
}

function sectionIdentity(path) {
    const key = sectionEntryKey();
    if (key) return path + '|' + key;
    const search = sectionLiveSearch();
    let hash = '';
    try { hash = String(location.hash || ''); } catch (e) { hash = ''; }
    return path + '|' + (search === null ? '' : search) + hash;
}

/* 文档还活着吗：卸载中（含 jsdom 的 window.close()）location 会被拆掉，
 * 定时器与 MutationObserver 仍可能被回调一次，裸读 location 会抛
 * 「Cannot read properties of null (reading '_location')」。返回 null = 文档已不可用。 */
function sectionLivePath() {
    try {
        if (typeof location === 'undefined' || !location) return null;
        return sectionTargetPath(location.pathname);
    } catch (e) { return null; }
}

function sectionLiveSearch() {
    try {
        if (typeof location === 'undefined' || !location) return null;
        return String(location.search || '');
    } catch (e) { return null; }
}

/* ---------------------------------------------------------------- DOM 判定 */

/** 分区单选组的标题锚点：<details> 里 <summary> 的文本必须是 Sections（或已被本脚本译成 分区） */
function sectionIsSectionsGroup(group) {
    let details = null;
    try { details = group.closest ? group.closest('details') : null; } catch (e) { details = null; }
    if (!details) return false;
    let summary = null;
    try { summary = details.querySelector('summary'); } catch (e) { summary = null; }
    if (!summary) return false;
    const text = String(summary.textContent || '').replace(/\s+/g, ' ').trim();
    return SECTION_SUMMARY_TEXT.test(text);
}

/** All 选项：button[role="radio"]（Radix 的真实控件），退化到隐藏 input */
function sectionAllOption(group) {
    let buttons = [];
    try { buttons = group.querySelectorAll('button[role="radio"][value="all"]'); } catch (e) { buttons = []; }
    for (const el of buttons) return el;
    let inputs = [];
    try { inputs = group.querySelectorAll('input[type="radio"][value="all"]'); } catch (e) { inputs = []; }
    for (const el of inputs) return el;
    return null;
}

/** 找当前页的分区单选组：有 value="all" 选项 + Sections 标题锚点 */
function sectionFindGroup() {
    let groups = [];
    try { groups = document.querySelectorAll('div[role="radiogroup"]'); } catch (e) { return null; }
    for (const group of groups) {
        if (!sectionAllOption(group)) continue;
        if (!sectionIsSectionsGroup(group)) continue;
        return group;
    }
    return null;
}

/** 当前选中的选项 value；拿不到（既没有 checked 按钮也没有 checked input）返回 null */
function sectionCheckedValue(group) {
    let el = null;
    try { el = group.querySelector('button[role="radio"][aria-checked="true"]'); } catch (e) { el = null; }
    if (!el) {
        try { el = group.querySelector('button[role="radio"][data-state="checked"]'); } catch (e) { el = null; }
    }
    if (el) return String(el.getAttribute('value') || '');
    let input = null;
    try { input = group.querySelector('input[type="radio"][checked]'); } catch (e) { input = null; }
    if (input) return String(input.getAttribute('value') || '');
    return null;
}

/** 页面 head 的 canonical pathname：证明 head 里挂的确实是当前路由的文档。
 *  没有 canonical（站点改版/测试夹具）时返回 null，由其余判定兜底。 */
function sectionCanonicalPath() {
    let link = null;
    try { link = document.querySelector('link[rel="canonical"]'); } catch (e) { return null; }
    if (!link) return null;
    const href = link.getAttribute('href') || '';
    if (!href) return null;
    try { return new URL(href, location.href).pathname; } catch (e) { return null; }
}

function sectionSamePath(a, b) {
    const norm = (p) => String(p || '').replace(/\/+$/, '');
    return norm(a) === norm(b);
}

/** canonical 是否属于当前文档：同路径，或 dependants 页的所属包详情（parent）。
 *  跨包、跨社区仍不匹配 → 调用方判 stale（旧树）。没有 canonical 时由其余判定兜底。 */
function sectionCanonicalMatches(canonical, path) {
    if (!canonical) return true;
    if (sectionSamePath(canonical, path)) return true;
    const parent = sectionDependantsParent(path);
    return !!parent && sectionSamePath(canonical, parent);
}

/** 列表外壳（计数/结果容器）是否已经解析出来：用于「本页没有分区」的早判 */
function sectionListingShellSeen() {
    try { return !!document.querySelector(SECTION_SHELL_SELECTOR); } catch (e) { return false; }
}

/* ---------------------------------------------------------------- 遮挡（闪烁） */

function sectionGuardCss() {
    const gate = 'html[' + SECTION_GUARD_ATTR + '] ';
    return SECTION_GUARD_SELECTORS.map((sel) => gate + sel + '{visibility:hidden !important;}').join('\n');
}

function sectionGuardArm(ms) {
    if (SectionGuard.timer) { clearTimeout(SectionGuard.timer); SectionGuard.timer = 0; }
    SectionGuard.timer = setTimeout(() => {
        SectionGuard.timer = 0;
        sectionGuardRelease('expiry');
        /* 到点解除的同时清掉 entry：慢页面上分区组可能在 TTL 之后才渲染，
         * 那时还要能凭同一个 identity 重新遮挡，否则 v1.0.10 修的闪烁会在这里复发。 */
        SectionGuard.entry = '';
    }, ms);
}

/** 安装/续期遮挡：只在「确认要改写成 All」的路径上调用；没有根元素时等下一次回调。
 *  entry 用来防重复：某条历史条目的遮挡到点解除后，不再为同一条目反复遮挡。 */
function sectionGuardInstall(reason, entry) {
    try {
        const id = entry || '';
        if (!SectionGuard.applied && id && SectionGuard.entry === id) return false;
        const root = document.documentElement;
        if (!root) return false;
        if (id) SectionGuard.entry = id;
        if (!SectionGuard.style) {
            const head = document.head || root;
            const style = document.createElement('style');
            style.id = SECTION_GUARD_STYLE_ID;
            style.textContent = sectionGuardCss();
            if (head.firstChild) head.insertBefore(style, head.firstChild);
            else head.appendChild(style);
            SectionGuard.style = style;
        }
        if (!SectionGuard.applied) root.setAttribute(SECTION_GUARD_ATTR, '1');
        SectionGuard.applied = true;
        SectionGuard.reason = reason || 'parse';
        sectionGuardArm(SECTION_GUARD_TTL_MS);
        return true;
    } catch (e) {
        return false;
    }
}

/** 解除遮挡：属性与样式表一起撤掉，绝不留下长久遮挡 */
function sectionGuardRelease(reason) {
    if (SectionGuard.timer) { clearTimeout(SectionGuard.timer); SectionGuard.timer = 0; }
    try {
        const root = document.documentElement;
        if (root) root.removeAttribute(SECTION_GUARD_ATTR);
    } catch (e) { /* 文档已卸载 */ }
    if (SectionGuard.style) {
        try { SectionGuard.style.remove(); } catch (e) { /* 已卸载 */ }
        SectionGuard.style = null;
    }
    if (SectionGuard.applied) SectionGuard.reason = reason || 'release';
    SectionGuard.applied = false;
}

/* ---------------------------------------------------------------- 手选记忆 */

function sectionManualGet(key) {
    return CommunitySectionState.manualSections.has(key)
        ? CommunitySectionState.manualSections.get(key)
        : null;
}

function sectionManualSet(key, value) {
    if (!key) return;
    CommunitySectionState.manualSections.set(key, String(value || ''));
}

function sectionManualClear(key) {
    if (!key) return;
    CommunitySectionState.manualSections.delete(key);
}

/* ---------------------------------------------------------------- 状态与调度 */

function sectionStatus(section, reason, path, target) {
    CommunitySectionState.status = {
        section,
        reason,
        path: path || '',
        target: target || '',
    };
    return CommunitySectionState.status;
}

function sectionClearTimer() {
    if (CommunitySectionState.timer) { clearTimeout(CommunitySectionState.timer); CommunitySectionState.timer = 0; }
}

function sectionStop() {
    sectionClearTimer();
    if (CommunitySectionState.observer) {
        try { CommunitySectionState.observer.disconnect(); } catch (e) { /* 已卸载 */ }
        CommunitySectionState.observer = null;
    }
}

/** document 级观察：解析期就能拿到分区组（body 还不存在时也有效） */
function sectionObserve() {
    if (CommunitySectionState.observer || typeof MutationObserver !== 'function') return;
    CommunitySectionState.observer = new MutationObserver(() => {
        // 卸载中的回调一律就地停掉，不抛错、不重排
        try {
            if (!CommunitySectionState.enabled) return;
            const path = sectionLivePath();
            if (path === null) { sectionStop(); sectionGuardRelease('unload'); return; }
            if (!path) return;
            const search = sectionLiveSearch();
            if (search === null) { sectionStop(); sectionGuardRelease('unload'); return; }
            if (Date.now() > CommunitySectionState.deadline) {
                sectionStop();
                sectionGuardRelease('expiry');
                return;
            }
            // 解析期：直接判定（不等静默期）；之后（SPA 切换）才走 160ms 静默
            if (document.readyState === 'loading') sectionAttempt();
            else sectionSchedule();
        } catch (e) {
            sectionStop();
            sectionGuardRelease('unload');
        }
    });
    try { CommunitySectionState.observer.observe(document, { childList: true, subtree: true }); } catch (e) {
        CommunitySectionState.observer = null;
    }
}

/** SPA 后 DOM 静默再判定：旧树先到，等新树落地 */
function sectionSchedule() {
    if (CommunitySectionState.timer) return;
    CommunitySectionState.timer = setTimeout(() => {
        try { sectionAttempt(); } catch (e) { sectionStop(); sectionGuardRelease('unload'); }
    }, SECTION_QUIET_MS);
}

/* ---------------------------------------------------------------- 判定与执行 */

/**
 * 一次判定。四条互斥出口：显式 section / 已是 All / 真实手选 / 改写为 All。
 * @returns {{section:string, reason:string, path:string, target:string}}
 */
function sectionAttempt() {
    CommunitySectionState.timer = 0;
    if (!CommunitySectionState.enabled) return sectionStatus('off', '模块已关闭', '');

    const path = sectionLivePath();
    if (path === null) { sectionStop(); sectionGuardRelease('unload'); return sectionStatus('unsupported', 'document 已卸载', ''); }
    if (!path) {
        sectionStop();
        sectionGuardRelease('route');
        return sectionStatus('unsupported', '不是社区页/作者列表路径', '');
    }
    const search = sectionLiveSearch();
    if (search === null) { sectionStop(); sectionGuardRelease('unload'); return sectionStatus('unsupported', 'document 已卸载', ''); }

    const key = sectionManualKey(path);
    const parsed = sectionParseSearch(search);
    const identity = sectionIdentity(path);

    /* ① 显式非 all 的 section：历史条目/链接/书签优先，原样保留并记为显式选择 */
    if (parsed.section !== null && parsed.section !== '' && parsed.section !== 'all') {
        sectionManualSet(key, parsed.section);
        sectionDecide(identity, 'explicit', 'URL 已有显式分区，保持原样', path);
        sectionStop();
        sectionGuardRelease('explicit-section');
        return sectionStatus('explicit', 'URL 已有显式分区，保持原样', path);
    }
    /* ② 空显式参数（?section=）：同样视为显式，不改写 */
    if (parsed.section === '') {
        sectionDecide(identity, 'explicit', 'URL 有空显式 section 参数，保持原样', path);
        sectionStop();
        sectionGuardRelease('explicit-empty');
        return sectionStatus('explicit', 'URL 有空显式 section 参数，保持原样', path);
    }
    /* ③ 已经是 section=all（本模块签名或用户选择）：默认态，不动 */
    if (parsed.section === 'all') {
        sectionDecide(identity, 'already-all', 'URL 已是 section=all，不改', path);
        sectionStop();
        sectionGuardRelease('already-all');
        return sectionStatus('already-all', 'URL 已是 section=all，不改', path);
    }
    /* ④ 有真实手选：保留（含手选回第一档后站点删掉参数的情况） */
    if (sectionManualGet(key) !== null) {
        sectionDecide(identity, 'manual', '本社区有真实手选，保持原样', path);
        sectionStop();
        sectionGuardRelease('manual-section');
        return sectionStatus('manual', '本社区有真实手选，保持原样', path);
    }
    const prior = CommunitySectionState.decided.get(identity);
    if (prior) {
        sectionStop();
        /* 已经发起 replace 时保持遮挡（导航还在路上）；否则这条历史条目无事可做，解除遮挡。
         * 回报的是当初记下的终态：no-sections / already-all 这类结论必须可重复读回，
         * 不能被后续 tick 覆盖成 done（否则测试与诊断都看不到真实结论）。 */
        /* reason 字段只记录「遮挡的生命周期原因」；终态名留在 status.section 里，
         * 否则 guard.reason 会混装安装原因与终态名，答不出「为什么现在被遮着」。 */
        if (!CommunitySectionState.navigating) sectionGuardRelease('decided');
        return sectionStatus(prior.section, prior.reason, path, prior.target);
    }
    if (Date.now() > CommunitySectionState.deadline) {
        sectionDecide(identity, 'timeout', '等待超时（DOM 没有出现可判定的分区组）', path);
        sectionStop();
        sectionGuardRelease('timeout');
        return sectionStatus('timeout', '等待超时（DOM 没有出现可判定的分区组）', path);
    }

    /* 遮挡时机分两种：
     *   · 冷启动解析期（readyState=loading）：目标路由已确定无 section、无手选，SSR 里
     *     第一档就是错的，立刻遮挡避免露出错误列表 —— 这是 v1.0.10 的闪烁修复。
     *   · SPA 中间态（readyState 已完成）：分区组可能只是还没渲染，此时页面未必错，
     *     遮挡会把正确内容藏起来。等到分区组出现、确认选中项不是 All 再挂。 */
    /* 冷启动 = 本文档第一次判定目标路由。SPA 返回/切换时已判定过，分区组可能只是还没
     * 渲染完，那种情况下不能提前遮挡（否则会把本来就正确的列表藏起来）。 */
    const coldStart = !CommunitySectionState.attempted;
    CommunitySectionState.attempted = true;
    if (coldStart) sectionGuardInstall('parse', identity);
    if (!document.body) return sectionStatus('waiting', 'document.body 未就绪', path);

    /* 旧 DOM 竞态守卫，必须在任何「选中值」判定之前：
     * head 的 canonical 指向别的路由 = 当前 DOM 还是上一次路由的树。
     * dependants 页的 canonical 是所属包详情（parent），两种都算「本文档」；跨包/跨社区仍判 stale。 */
    const canonical = sectionCanonicalPath();
    if (!sectionCanonicalMatches(canonical, path)) {
        /* 旧树竞态：URL 已经是目标路由，但 DOM 还是上一次路由的树。
         * 这种情况下我们**已经确定**要改写成 All（目标路由无 section、无手选），
         * 旧树里的列表不该被看到，因此照旧遮挡；只是还没法判定选中项。 */
        sectionGuardInstall('stale', identity);
        sectionSchedule();
        return sectionStatus('stale', 'DOM 仍属于上一个路由（canonical 不匹配），等待新树', path);
    }

    const group = sectionFindGroup();
    if (!group) {
        /* 没有分区组。SSR 冷启动时两个分区组都排在计数容器之前，所以「外壳已出现」
         * 曾经足以定论；但 SPA 从模组详情页返回社区是分阶段渲染的——外壳与卡片先到、
         * 分区组后到，那时若立刻判 no-sections，decided 会把它钉死，返回后的列表就
         * 停在站点默认的第一档（Mods (excluding AI)）。
         * 现在要求「文档加载完成 + 外壳出现后再过 SECTION_NO_SECTIONS_GRACE_MS 仍无分区组」
         * 才认定为确实没有分区；中间态一律继续等待，且不写 decided。 */
        if (!sectionListingShellSeen()) {
            CommunitySectionState.shellSeenAt.delete(identity);
            sectionSchedule();
            return sectionStatus('waiting', '本页还没有带 All 的分区单选组', path);
        }
        const seenAt = CommunitySectionState.shellSeenAt.get(identity) || 0;
        if (!seenAt) {
            CommunitySectionState.shellSeenAt.set(identity, Date.now());
            sectionSchedule();
            return sectionStatus('waiting', '列表外壳已出现，等待分区组渲染', path);
        }
        /* 文档加载完成是「页面不会再长出分区组」的最强信号；但站点存在长轮询/长连接页面，
         * readyState 可能长时间停在 interactive。因此加载完成只是充分条件之一，
         * 不是必要条件：确认窗口过完、且已等满三倍窗口，同样定论（否则会一路耗到预算超时，
         * 期间遮挡一直挂着）。 */
        const elapsed = Date.now() - seenAt;
        const settled = elapsed >= SECTION_NO_SECTIONS_GRACE_MS &&
            (document.readyState === 'complete' || elapsed >= SECTION_NO_SECTIONS_GRACE_MS * 3);
        if (settled) {
            CommunitySectionState.shellSeenAt.delete(identity);
            sectionDecide(identity, 'no-sections', '本页确实没有分区组（外壳出现后确认窗口内仍无），不改', path);
            sectionStop();
            sectionGuardRelease('no-sections');
            return sectionStatus('no-sections', '本页确实没有分区组（外壳出现后确认窗口内仍无），不改', path);
        }
        sectionSchedule();
        return sectionStatus('waiting', '分区组可能还在渲染，继续等待', path);
    }
    /* 分区组出现了：清掉「只有外壳」的观察起点 */
    CommunitySectionState.shellSeenAt.delete(identity);
    const checked = sectionCheckedValue(group);
    if (checked === null) {
        sectionSchedule();
        return sectionStatus('waiting', '分区单选组还没有选中项（等待解析完成）', path);
    }
    if (checked === 'all') {
        sectionDecide(identity, 'already-all', '默认已经是 All，不改', path);
        sectionStop();
        sectionGuardRelease('already-all');
        return sectionStatus('already-all', '默认已经是 All，不改', path);
    }

    /* 到这里才确定「当前是站点默认的第一档，需要改写成 All」：此刻挂遮挡，
     * 把会显示错误状态的计数/列表/非 All 选中标签藏到 replace 生效为止。
     * 放在这里而不是更早，是为了避免在「分区组还没渲染出来」的中间态遮挡正确内容。 */
    sectionGuardInstall('parse', identity);

    /* 动手前最后一次核对：这期间站点/用户可能已经改了 URL 或换了节点 */
    const nowPath = sectionLivePath();
    const nowSearch = sectionLiveSearch();
    if (nowPath === null || nowSearch === null) {
        sectionStop();
        sectionGuardRelease('unload');
        return sectionStatus('unsupported', 'document 已卸载', path);
    }
    if (nowPath !== path) return sectionStatus('stale', '路径已变化，放弃本次', path);
    const nowParsed = sectionParseSearch(nowSearch);
    if (nowParsed.section !== null) {
        sectionDecide(identity, 'explicit', '出现显式 section 参数，放弃本次', path);
        sectionStop();
        sectionGuardRelease('explicit');
        return sectionStatus('explicit', '出现显式 section 参数，放弃本次', path);
    }
    if (sectionManualGet(key) !== null) {
        sectionDecide(identity, 'manual', '判定期间出现真实手选，放弃本次', path);
        sectionStop();
        sectionGuardRelease('manual-section');
        return sectionStatus('manual', '判定期间出现真实手选，放弃本次', path);
    }
    if (!group.isConnected) {
        sectionSchedule();
        return sectionStatus('waiting', '分区单选组已从 DOM 移除', path);
    }

    // 一次性：先记账再导航，失败也不重试，避免任何形式的循环
    let target = '';
    try {
        target = sectionTargetUrl();
    } catch (e) {
        sectionGuardRelease('failed');
        return sectionStatus('failed', '读取 location 失败：' + String((e && e.message) || e), path);
    }
    /* 终态必须在 replace **成功之后**才记为 applied：replace 可能抛错（被拦、
     * 文档已卸载），若先记 applied，后续 tick 会一直回报「已改写」而 URL 从未变过，
     * 且 decided 命中后不再重试，状态与事实脱节。 */
    CommunitySectionState.replaced = target;
    CommunitySectionState.navigating = true;
    sectionStop();
    /* 发起导航后继续遮挡，但只留一个兜底上限：导航若被取消（beforeunload 等）也会解除 */
    sectionGuardInstall('navigating', identity);
    sectionGuardArm(SECTION_GUARD_NAV_MS);
    try {
        location.replace(target);
    } catch (e) {
        CommunitySectionState.navigating = false;
        sectionGuardRelease('failed');
        return sectionStatus('failed', 'replace 失败：' + String((e && e.message) || e), path, target);
    }
    sectionDecide(identity, 'applied', '已发起一次 replace，只追加 section=all（保留分类等查询值与 hash）', target);
    return sectionStatus('applied', '已发起一次 replace，只追加 section=all（保留分类等查询值与 hash）', path, target);
}

/** 路由变化入口（bootstrap 的 watchUrl tick 调用；测试也可直接调用） */
function communitySectionSync() {
    if (!CommunitySectionState.enabled) return sectionStatus('off', '模块已关闭', '');
    if (!(State.site && State.site.id === 'thunderstore')) {
        sectionStop();
        sectionGuardRelease('site');
        return sectionStatus('unsupported', '不是 Thunderstore', '');
    }
    const path = sectionLivePath();
    if (path === null) { sectionStop(); sectionGuardRelease('unload'); return sectionStatus('unsupported', 'document 已卸载', ''); }
    if (!path) {
        sectionStop();
        sectionGuardRelease('route');
        return sectionStatus('unsupported', '不是社区页/作者列表路径', '');
    }
    const search = sectionLiveSearch();
    if (search === null) { sectionStop(); sectionGuardRelease('unload'); return sectionStatus('unsupported', 'document 已卸载', ''); }

    /* 清空筛选 = 恢复默认：本次路由变化由筛选区交互引起，且 URL 既无 section 也无分类 */
    const touchKey = CommunitySectionState.filterTouchKey;
    if (touchKey) {
        CommunitySectionState.filterTouchKey = '';
        const parsed = sectionParseSearch(search);
        if (parsed.section === null && !parsed.hasCategories) sectionManualClear(touchKey);
    }

    // 新的目标路径：重开等待预算 + 观察者（同一路径的 query tick 不延长预算）
    if (CommunitySectionState.lastPath !== path) {
        CommunitySectionState.lastPath = path;
        CommunitySectionState.navigating = false;
        CommunitySectionState.deadline = Date.now() + SECTION_BUDGET_MS;
    }
    sectionObserve();
    return sectionAttempt();
}

/** 启动：解析期就开始工作（document-start 时 body/根元素可能都还没有） */
function communitySectionBoot() {
    CommunitySectionState.site = State.site ? State.site.id : '';
    if (!(State.site && State.site.id === 'thunderstore')) {
        return sectionStatus('unsupported', '不是 Thunderstore', '');
    }
    sectionWatchInteractions();
    sectionWatchLifecycle();
    return communitySectionSync();
}

function communitySectionStatus() {
    const st = CommunitySectionState.status;
    return {
        section: st.section,
        reason: st.reason,
        path: st.path,
        target: st.target,
        replaced: CommunitySectionState.replaced,
        manualSections: Array.from(CommunitySectionState.manualSections.entries()),
        decided: Array.from(CommunitySectionState.decided.keys()),
        guard: { applied: SectionGuard.applied, reason: SectionGuard.reason },
        enabled: CommunitySectionState.enabled,
    };
}

/* ---------------------------------------------------------------- 交互捕获 */

/* 生命周期：离开页面 / bfcache 恢复都解除遮挡并停止观察，回到前台按当前 URL 重新判定。
 * 只挂在 window 上，不改站点对象。 */
function sectionWatchLifecycle() {
    if (sectionWatchLifecycle.done) return;
    sectionWatchLifecycle.done = true;
    window.addEventListener('pagehide', () => {
        CommunitySectionState.navigating = false;
        sectionStop();
        sectionGuardRelease('pagehide');
    });
    window.addEventListener('pageshow', (ev) => {
        if (!ev || !ev.persisted) return;
        CommunitySectionState.navigating = false;
        sectionStop();
        sectionGuardRelease('bfcache');
        SectionGuard.entry = '';      // 恢复的是一条新机会：允许重新遮挡
        /* bfcache 恢复的文档可能仍停在「要改写」的路径上：重置冷启动标记，
         * 让它像冷启动一样立刻遮挡，而不是等分区组渲染完才遮。 */
        CommunitySectionState.attempted = false;
        communitySectionSync();
    });
}

/* 真实手选：只有分区单选上的 click 与选择类按键才算；脚本自己补的 section=all 不算。
 * 分类（多选）不写进手选记忆——它由 URL 承载，且默认 All 不得抹掉它。 */
function sectionWatchInteractions() {
    if (sectionWatchInteractions.done) return;
    sectionWatchInteractions.done = true;

    /* 键与判定同口径：dependants 页按所属包详情单独记账，其它页仍是社区 slug */
    const keyNow = () => sectionManualKey(sectionLivePath() || '');

    const onPick = (ev) => {
        try {
            const target = ev && ev.target;
            if (!target || typeof target.closest !== 'function') return;
            let group = null;
            try { group = target.closest('[role="radiogroup"]'); } catch (e) { group = null; }
            if (!group || !sectionIsSectionsGroup(group)) return;
            const key = keyNow();
            if (!key) return;
            /* 点分区 = 自己的语义，顺手作废之前可能挂着的「清空筛选」标记 */
            CommunitySectionState.filterTouchKey = '';
            const value = String((ev.target.getAttribute && ev.target.getAttribute('value')) || '');
            if (ev.type === 'keydown') {
                /* 方向键/Home/End/Enter/Space 会改变 Radix 选中项，但此时还读不到目标值：
                 * 先记为「手选、值未知」（''），下一轮若 URL 出现非 all 的 section 会被更正。 */
                if (!/^(ArrowUp|ArrowDown|ArrowLeft|ArrowRight|Home|End|Enter| )$/.test(String(ev.key || ''))) return;
                sectionManualSet(key, sectionManualGet(key) || '');
                sectionStop();
                sectionGuardRelease('manual-key');
                sectionStatus('manual', '键盘操作过分区组，本条路径不再改写', sectionLivePath() || '');
                return;
            }
            if (value === 'all') {
                // 选 All = 回到默认：清掉手选记忆，让默认逻辑生效
                sectionManualClear(key);
                sectionStatus('default', '用户选择了 All，恢复默认', sectionLivePath() || '');
            } else {
                sectionManualSet(key, value);
                sectionStop();
                sectionGuardRelease('manual-click');
                sectionStatus('manual', '用户手动选择了分区，本条路径不再改写', sectionLivePath() || '');
            }
        } catch (e) {
            sectionStop();   // 卸载中的事件回调：就地停掉
            sectionGuardRelease('unload');
        }
    };

    /* 筛选区交互：只用来识别「清空筛选」。分区组本身也在筛选区里，但分区单选有自己的语义
     * （见 onPick），绝不能把「点分区」当成「清空筛选」，否则手选会被立刻清掉。 */
    const onFilter = (ev) => {
        try {
            const target = ev && ev.target;
            if (!target || typeof target.closest !== 'function') return;
            let inFilters = null;
            try { inFilters = target.closest(SECTION_FILTER_SELECTOR); } catch (e) { inFilters = null; }
            if (!inFilters) return;
            let inRadios = null;
            try { inRadios = target.closest('[role="radiogroup"]'); } catch (e) { inRadios = null; }
            if (inRadios) return;
            const key = keyNow();
            if (!key) return;
            CommunitySectionState.filterTouchKey = key;
        } catch (e) { /* 卸载中 */ }
    };

    document.addEventListener('click', onPick, true);
    document.addEventListener('keydown', onPick, true);
    document.addEventListener('click', onFilter, true);
}

/* =============================================================================
 * community-order.js —— Thunderstore 列表页默认排序 = 最后更新（last-updated）
 *
 * 站点现状（2026-12-10 实测 + bundle 取证，见 docs/evidence/thunderstore-sort-v117.md）：
 *   · 排序是 URL 参数 `ordering`（不是 `order`），枚举值见站点 bundle：
 *       T = { Created:"newest", Downloaded:"most-downloaded", NewAndTrending:"new-and-trending",
 *             Rated:"top-rated", Trending:"trending", Updated:"last-updated" }
 *   · 读取：fs(t){ const s = t.get("ordering"); return s && Pe(s) ? s : V() }
 *     默认值 V(){ return Z() ? "trending" : "last-updated" }，而页面环境里
 *     VITE_ENABLE_TRENDING_SORT=true ⇒ **站点默认排序就是 Trending**（不是本脚本改的）。
 *   · 回写：es() 里 `g !== s.order && (s.order === undefined || s.order === V()
 *     ? t.delete("ordering") : t.set("ordering", s.order))`
 *     ⇒ 用户选中「站点默认值」时站点会把 ordering 从 URL 里**删掉**；
 *       所以「URL 没有 ordering」既可能是「没选过」，也可能是「用户明确选了 Trending」。
 *   · SSR 验证：/c/gtfo/?ordering=last-updated → 200，触发器 #packageOrder 文本为 Last updated。
 *
 * 本模块口径：
 *   · 只在社区列表 /c/<社区>/、作者列表 /c/<社区>/p/<作者>/、依赖列表 …/dependants/ 生效
 *     （三者都实测有 #packageOrder；与 community-section 的路由口径一致）。
 *   · URL 已有 ordering → 显式选择，一个字节都不动。
 *   · 用户在排序菜单上真实点过某一项 → 记为手选（按社区/依赖页分键，sessionStorage + TTL），
 *     之后裸 URL 进来按手选恢复；手选值等于站点默认值时也照样写进 URL，
 *     否则站点会把参数删掉、我们的默认又会顶上去。
 *   · 其余情况补默认 ordering=last-updated。
 *   · **只发起一次导航**：分区模块要改写时由它带本模块的片段（sectionTargetUrl 调用
 *     orderFragmentFor），本模块只在分区模块已定论且不导航时才自己导航。
 *   · 防循环：我们加过参数后，若站点又把它删掉（值恰好等于站点默认值），
 *     记录在 sessionStorage 的 applied 标记命中同一路径就不再补。
 * ========================================================================== */

const ORDER_KEY = 'ordering';
const ORDER_DEFAULT_VALUE = 'last-updated';
const ORDER_VALID_VALUES = ['trending', 'new-and-trending', 'last-updated', 'newest', 'most-downloaded', 'top-rated'];
/* 菜单项没有 value 属性，只能按 label 反查；label 可能是原文，也可能是本脚本译过的中文 */
const ORDER_OPTION_VALUES = {
    'Trending': 'trending',
    '热门趋势': 'trending',
    'New & Trending': 'new-and-trending',
    '最新与热门趋势': 'new-and-trending',
    'Last updated': 'last-updated',
    '最后更新': 'last-updated',
    'Newest': 'newest',
    '最新发布': 'newest',
    'Most downloaded': 'most-downloaded',
    '下载量最多': 'most-downloaded',
    'Top rated': 'top-rated',
    '评分最高': 'top-rated',
};
const ORDER_STORE_PREFIX = 'modsZh.order.';
const ORDER_STORE_INDEX = 'modsZh.orderIndex';
const ORDER_STORE_APPLIED = 'modsZh.orderApplied';
const ORDER_MAX = 8;
const ORDER_TTL_MS = 6 * 60 * 60 * 1000;   // 6 小时，与社区偏好一致
/* 等分区模块定论的上限：超过就自己导航（宁可两次跳转，也不把页面卡在默认排序上） */
const ORDER_WAIT_MS = (() => {
    try {
        const v = Number(window.__MODS_ZH_ORDER_WAIT_MS__);
        if (v >= 0) return v;
    } catch (e) { /* 无 window */ }
    return 4000;
})();
const ORDER_TRIGGER_SELECTOR = '#packageOrder';
const ORDER_OPTION_SELECTOR = '[role="menuitemradio"][class*="select__option"]';

const CommunityOrderState = {
    /** 默认值；window.__MODS_ZH_ORDER_DEFAULT__ 设为 '' 或 false 即整体关闭 */
    defaultValue: (() => {
        try {
            const v = window.__MODS_ZH_ORDER_DEFAULT__;
            if (v === '' || v === false) return '';
            if (typeof v === 'string' && v) return v;
        } catch (e) { /* 无 window */ }
        return ORDER_DEFAULT_VALUE;
    })(),
    /** @type {Map<string, string>} 手选记忆（内存镜像，存储在 sessionStorage） */
    manual: new Map(),
    /** @type {Map<string, {order:string, reason:string, target:string}>} identity -> 终态 */
    decided: new Map(),
    waitingSince: 0,
    timer: 0,
    navigating: false,
    replaced: '',
    watching: false,
    status: { order: 'idle', reason: '', path: '', target: '' },
};

function orderStatus(order, reason, path, target) {
    CommunityOrderState.status = {
        order: order,
        reason: reason || '',
        path: path || '',
        target: target || '',
    };
    return CommunityOrderState.status;
}

/* ---------------------------------------------------------------- 存储 */

function orderArea() {
    try {
        const injected = typeof window !== 'undefined' ? window.__MODS_ZH_ORDER_STORE__ : null;
        if (injected && typeof injected.getItem === 'function' && typeof injected.setItem === 'function') return injected;
    } catch (e) { /* ignore */ }
    try {
        const s = window.sessionStorage;
        if (!s) return null;
        const probe = '__modszh_order_probe__';
        s.setItem(probe, '1');
        s.removeItem(probe);
        return s;
    } catch (e) { return null; }
}

function orderReadJson(key, fallback) {
    const area = orderArea();
    if (!area) return fallback;
    try {
        const raw = area.getItem(key);
        if (!raw) return fallback;
        const v = JSON.parse(raw);
        return v === null || v === undefined ? fallback : v;
    } catch (e) { return fallback; }
}

function orderWriteJson(key, value) {
    const area = orderArea();
    if (!area) return;
    try {
        if (value === null || value === undefined) area.removeItem(key);
        else area.setItem(key, JSON.stringify(value));
    } catch (e) { /* 配额/隐私模式 */ }
}

function orderIndexTouch(key) {
    const list = orderReadJson(ORDER_STORE_INDEX, []);
    const arr = Array.isArray(list) ? list.filter((x) => typeof x === 'string' && x) : [];
    const next = arr.filter((x) => x !== key);
    next.push(key);
    while (next.length > ORDER_MAX) orderWriteJson(ORDER_STORE_PREFIX + next.shift(), null);
    orderWriteJson(ORDER_STORE_INDEX, next);
}

function orderManualGet(key) {
    if (!key) return null;
    if (CommunityOrderState.manual.has(key)) return CommunityOrderState.manual.get(key);
    const v = orderReadJson(ORDER_STORE_PREFIX + key, null);
    if (!v || typeof v !== 'object') return null;
    const at = Number(v.t || 0);
    if (!(Date.now() - at <= ORDER_TTL_MS)) { orderWriteJson(ORDER_STORE_PREFIX + key, null); return null; }
    const value = typeof v.v === 'string' ? v.v : '';
    if (ORDER_VALID_VALUES.indexOf(value) === -1) return null;
    CommunityOrderState.manual.set(key, value);
    return value;
}

function orderManualSet(key, value) {
    if (!key || ORDER_VALID_VALUES.indexOf(value) === -1) return;
    CommunityOrderState.manual.set(key, value);
    orderWriteJson(ORDER_STORE_PREFIX + key, { v: value, t: Date.now() });
    orderIndexTouch(key);
    /* 用户真实选过之后，「我们加过参数」的防循环标记作废 */
    orderWriteJson(ORDER_STORE_APPLIED, null);
}

function orderAppliedMatches(path) {
    const v = orderReadJson(ORDER_STORE_APPLIED, null);
    if (!v || typeof v !== 'object') return false;
    if (v.p !== path) return false;
    const at = Number(v.t || 0);
    return Date.now() - at <= ORDER_TTL_MS;
}

function orderAppliedMark(path, value) {
    orderWriteJson(ORDER_STORE_APPLIED, { p: path, v: value, t: Date.now() });
}

/* ---------------------------------------------------------------- URL 判定 */

/** @returns {{ordering: string|null}} ordering: null=没有该键；否则为解码后的值（空串=空显式参数） */
function orderParseSearch(search) {
    let s = typeof search === 'string' ? search : '';
    if (s.charAt(0) === '?') s = s.slice(1);
    const out = { ordering: null };
    if (!s) return out;
    for (const part of s.split('&')) {
        if (!part) continue;
        const eq = part.indexOf('=');
        let key = eq === -1 ? part : part.slice(0, eq);
        let val = eq === -1 ? '' : part.slice(eq + 1);
        try { key = decodeURIComponent(key.replace(/\+/g, ' ')); } catch (e) { /* 原样 */ }
        try { val = decodeURIComponent(val.replace(/\+/g, ' ')); } catch (e) { /* 原样 */ }
        if (key === ORDER_KEY) {
            // 与站点 URLSearchParams.get 口径一致：重复项取第一次
            if (out.ordering === null) out.ordering = val;
        }
    }
    return out;
}

function orderLivePath() {
    try {
        if (typeof location === 'undefined' || !location) return null;
        return sectionTargetPath(location.pathname);
    } catch (e) { return null; }
}

function orderLiveSearch() {
    try {
        if (typeof location === 'undefined' || !location) return null;
        return String(location.search || '');
    } catch (e) { return null; }
}

function orderIdentity(path) {
    try { return sectionIdentity(path); } catch (e) { return path + '|' + (orderLiveSearch() || ''); }
}

function orderManualKey(path) {
    try { return sectionManualKey(path); } catch (e) { return ''; }
}

/**
 * 这次要不要补 ordering、补什么。
 * @returns {{value:string, mode:'manual'|'default'}|null} null = 不动
 */
function orderWanted(path, search) {
    const parsed = orderParseSearch(search);
    if (parsed.ordering !== null) return null;                 // 显式选择（含空显式参数）
    const key = orderManualKey(path);
    const manual = orderManualGet(key);
    if (manual) return { value: manual, mode: 'manual' };
    if (orderAppliedMatches(path)) return null;                // 我们加过、站点又删了 → 不再补
    if (!CommunityOrderState.defaultValue) return null;
    return { value: CommunityOrderState.defaultValue, mode: 'default' };
}

/**
 * 给其它模块（分区改写）拼进目标 URL 的查询片段。
 * 纯 URL + 存储判定，不依赖 DOM：分区模块在解析期就要用。
 */
function orderFragmentFor(pathname, search) {
    try {
        if (typeof pathname !== 'string' || !pathname) return '';
        const path = sectionTargetPath(pathname);
        if (!path) return '';
        const wanted = orderWanted(path, typeof search === 'string' ? search : '');
        if (!wanted) return '';
        return '&' + ORDER_KEY + '=' + encodeURIComponent(wanted.value);
    } catch (e) { return ''; }
}

function orderTargetUrl(path, search, value) {
    const raw = search || '';
    let out;
    if (!raw || raw === '?') out = '?' + ORDER_KEY + '=' + encodeURIComponent(value);
    else out = raw + '&' + ORDER_KEY + '=' + encodeURIComponent(value);
    return path + out + (location.hash || '');
}

/* ---------------------------------------------------------------- 交互：真实手选 */

function orderOptionValue(el) {
    try {
        const text = String(el.textContent || '').replace(/\s+/g, ' ').trim();
        if (Object.prototype.hasOwnProperty.call(ORDER_OPTION_VALUES, text)) return ORDER_OPTION_VALUES[text];
    } catch (e) { /* ignore */ }
    return '';
}

function orderOnInteraction(ev) {
    const target = ev && ev.target;
    if (!target || typeof target.closest !== 'function') return;
    let opt = null;
    try { opt = target.closest(ORDER_OPTION_SELECTOR); } catch (e) { opt = null; }
    if (!opt) return;
    const value = orderOptionValue(opt);
    if (!value) return;
    const path = orderLivePath();
    if (!path) return;
    orderManualSet(orderManualKey(path), value);
    /* 手选之后本模块不再对这条 identity 补默认 */
    CommunityOrderState.decided.set(orderIdentity(path), {
        order: 'manual',
        reason: '用户真实选择了排序项 ' + value,
        target: '',
    });
}

function orderWatchInteractions() {
    if (CommunityOrderState.watching) return;
    CommunityOrderState.watching = true;
    try {
        /* capture：Radix 菜单项可能被站点 stopPropagation，冒泡阶段收不到 */
        document.addEventListener('click', orderOnInteraction, true);
    } catch (e) { /* 沙箱只读 */ }
}

/* ---------------------------------------------------------------- 同步 */

function orderSectionPending(path) {
    try {
        const st = CommunitySectionState;
        if (!st || !st.status) return false;
        if (st.navigating) return true;                 // 分区模块正在导航（它的目标已带本片段）
        if (st.status.path && st.status.path !== path) return true;   // 分区模块还没看这条路径
        const s = st.status.section;
        return !s || s === 'idle' || s === 'waiting' || s === 'stale';
    } catch (e) { return false; }
}

/** 本页是否真的有排序控件（SSR 三类列表页都有 #packageOrder）。
 *  自己发起导航前必须有这个证据：没有控件的页面不该被塞 ordering 参数。 */
function orderControlSeen() {
    try {
        return !!(document.querySelector && document.querySelector(ORDER_TRIGGER_SELECTOR));
    } catch (e) { return false; }
}

function orderSchedule() {
    if (CommunityOrderState.timer) return;
    CommunityOrderState.timer = setTimeout(() => {
        CommunityOrderState.timer = 0;
        try { communityOrderSync(); } catch (e) { /* 模块未提供 */ }
    }, 250);
}

function communityOrderSync() {
    const path = orderLivePath();
    if (path === null) return orderStatus('unsupported', 'document 已卸载', '');
    if (!(State.site && State.site.id === 'thunderstore')) return orderStatus('unsupported', '不是 Thunderstore', '');
    if (!path) return orderStatus('unsupported', '不是社区页/作者列表/依赖列表路径', '');

    const search = orderLiveSearch();
    if (search === null) return orderStatus('unsupported', 'document 已卸载', '');

    const parsed = orderParseSearch(search);
    if (parsed.ordering !== null) {
        return orderStatus('explicit', 'URL 已有 ordering，保持原样', path);
    }

    const identity = orderIdentity(path);
    const prior = CommunityOrderState.decided.get(identity);
    if (prior) return orderStatus(prior.order, prior.reason, path, prior.target);

    const wanted = orderWanted(path, search);
    if (!wanted) {
        const reason = CommunityOrderState.defaultValue ? '本站点已补过 ordering（站点随后删除），不再补' : '模块已关闭';
        CommunityOrderState.decided.set(identity, { order: 'off', reason: reason, target: '' });
        return orderStatus('off', reason, path);
    }

    /* 没有排序控件：等一等（解析期可能还没到），等不到就定论不补，绝不盲塞参数 */
    if (!orderControlSeen()) {
        if (!CommunityOrderState.waitingSince) CommunityOrderState.waitingSince = Date.now();
        if (Date.now() - CommunityOrderState.waitingSince < ORDER_WAIT_MS) {
            orderSchedule();
            return orderStatus('waiting', '本页还没有排序控件 #packageOrder', path);
        }
        CommunityOrderState.waitingSince = 0;
        CommunityOrderState.decided.set(identity, {
            order: 'no-control',
            reason: '本页没有排序控件，不补 ordering',
            target: '',
        });
        return orderStatus('no-control', '本页没有排序控件，不补 ordering', path);
    }

    /* 分区模块还没定论：等它（它要改写时会带上本片段，避免两次整页加载） */
    if (orderSectionPending(path)) {
        if (!CommunityOrderState.waitingSince) CommunityOrderState.waitingSince = Date.now();
        if (Date.now() - CommunityOrderState.waitingSince < ORDER_WAIT_MS) {
            orderSchedule();
            return orderStatus('waiting', '等待分区模块定论（避免二次导航）', path);
        }
    }
    CommunityOrderState.waitingSince = 0;

    let target = '';
    try {
        target = orderTargetUrl(path, search, wanted.value);
    } catch (e) {
        return orderStatus('failed', '读取 location 失败：' + String((e && e.message) || e), path);
    }
    /* 先记防循环标记再导航：新文档里若站点把参数删掉，标记命中就不再补 */
    orderAppliedMark(path, wanted.value);
    CommunityOrderState.replaced = target;
    CommunityOrderState.navigating = true;
    try {
        location.replace(target);
    } catch (e) {
        CommunityOrderState.navigating = false;
        return orderStatus('failed', 'replace 失败：' + String((e && e.message) || e), path, target);
    }
    CommunityOrderState.decided.set(identity, {
        order: 'applied',
        reason: '已发起一次 replace，补 ' + ORDER_KEY + '=' + wanted.value + '（' + wanted.mode + '）',
        target: target,
    });
    return orderStatus('applied', '已发起一次 replace，补 ' + ORDER_KEY + '=' + wanted.value, path, target);
}

function communityOrderBoot() {
    if (!(State.site && State.site.id === 'thunderstore')) {
        return orderStatus('unsupported', '不是 Thunderstore', '');
    }
    orderWatchInteractions();
    return communityOrderSync();
}

function communityOrderStatus() {
    const st = CommunityOrderState.status;
    return {
        order: st.order,
        reason: st.reason,
        path: st.path,
        target: st.target,
        replaced: CommunityOrderState.replaced,
        defaultValue: CommunityOrderState.defaultValue,
        manual: Array.from(CommunityOrderState.manual.entries()),
        decided: Array.from(CommunityOrderState.decided.keys()),
        enabled: !!CommunityOrderState.defaultValue,
    };
}

/* =============================================================================
 * cleanup.js —— 广告净化与广告拦截检测兼容（独立于汉化总开关）
 *
 * 设计约束与取证明细见 docs/adr/0004-ad-cleanup.md、docs/evidence/ads-and-detect-2026-11-18.md：
 *   1. 只动自己的样式表、仅自己写入的属性、以及页面同一 realm 的布尔标记；
 *      不删除 React 节点（删了会被框架重建，形成循环），不 mock fetch/XHR/定时器，
 *      不碰登录、Cloudflare 挑战、下载 API 与下载 CDN。
 *   2. 每条规则都对应一条已采证的真实 DOM；没有实证的容器一律不写规则，
 *      [class*="ad"] 这类会命中 header / download 的粗暴选择器禁止使用。
 *   3. 关闭时逐条还原：移除本模块注入的 <style>、属性写回原值、检测标记写回原值；
 *      无法在本次页面内彻底撤销的（框架可能复用旧值）在 status().needsReload 中如实标注。
 *   4. 三个开关各自持久化、互不替代：汉化总开关不影响本模块，
 *      本模块的两个开关也不触碰 State.enabled。
 * ========================================================================== */

const CLEANUP_KEY = 'modsZh.cleanup';
const DETECT_KEY = 'modsZh.detectCompat';
const CLEANUP_STYLE_ID = 'mods-zh-cleanup';
const CLEANUP_MARK_ATTR = 'data-modszh-cleanup';
const DETECT_MARK_ATTR = 'data-modszh-detect';

/* ------------------------------------------------------------------ 持久化 */

/* 与汉化开关同一条读取链路：GM_getValue 优先，localStorage 兜底。
 * 存储异常时返回 fallback，绝不让脚本因为存储不可用而启动失败。 */
function cleanupStoreGet(key, fallback) {
    try {
        if (typeof GM_getValue === 'function') {
            const v = GM_getValue(key, fallback);
            return v === undefined ? fallback : !!v;
        }
    } catch (e) { /* 无 GM 环境 */ }
    try {
        const v = localStorage.getItem(key);
        return v === null ? fallback : v === '1';
    } catch (e) { /* 隐私模式 */ }
    return fallback;
}

function cleanupStoreSet(key, on) {
    try {
        if (typeof GM_setValue === 'function') { GM_setValue(key, on); return; }
    } catch (e) { /* ignore */ }
    try { localStorage.setItem(key, on ? '1' : '0'); } catch (e) { /* ignore */ }
}

/* ------------------------------------------------------------------ 规则表 */

/* ---- Nexus Mods ----
 * 取证：2026-11-18 旧文件页 /<game>/mods/<id>?tab=files 的槽位清单
 *   .ads-holder.ads-top / .ads-holder.ads-bottom 内
 *   #billboard_top #video_top #vertical_sticky_left #vertical_sticky_right
 *   #billboard_bottom #mpu_bottom #mobile_mpu_bottom。
 * 无来源的空槽位（如旧笔记里的 #adBanner）不再写规则。
 * 站点 CSS 目前自己把它们压成 display:none（高度 0）；用户关掉自己的广告插件后
 * 这些槽位会被站点脚本重新展开——本模块只在开启时把槽位收成 0 高度，
 * 关闭即移除样式表，回到站点原状。 */
const NX_AD_SELECTORS = [
    '.ads-holder',
    '#billboard_top',
    '#billboard_bottom',
    '#video_top',
    '#mpu_top',
    '#mpu_bottom',
    '#mobile_mpu_bottom',
    '#vertical_sticky_left',
    '#vertical_sticky_right',
];

/* Nexus 营销条（用户要求的「去广告」范围：Premium 促销条、反拦截替代的升级横幅）。
 * 来源与证据（docs/evidence/ads-and-detect-2026-11-18.md）：
 *   · #adBlockingBanner —— 旧文件页「检测到你拦截广告」提示，原文写 1.5MB/s
 *   · #nonPremiumBanner / #freeTrialBanner —— 旧站会员促销条（3 MB/s / Try Premium free）
 *   · 新前端促销文本容器 p[class~="min-w-0"][class~="text-neutral-moderate"] ——
 *     生产 chunk 里就是 "Try Premium free - unlock faster downloads & 1-click installs"
 * 只隐藏这些「整段固定促销」的容器与其中的 CTA；账号菜单、下载选项、正文一律不动。 */
const NX_PROMO_SELECTORS = [
    '#adBlockingBanner',
    '#nonPremiumBanner',
    '#freeTrialBanner',
    '[data-e2eid="adblocking-banner"]',
    '[data-e2eid="non-premium-banner"]',
    'p[class~="min-w-0"][class~="text-neutral-moderate"]',
];
const NX_PROMO_CTA_SELECTORS = [
    'p[class~="min-w-0"][class~="text-neutral-moderate"] a',
    'p[class~="min-w-0"][class~="text-neutral-moderate"] button',
    '#nonPremiumBanner a',
    '#freeTrialBanner a',
    '#adBlockingBanner a',
];
/* Nexus 2026 新前端的会员促销外壳（实测：Skyrim SE 浏览页顶部仍会出「免费试用」CTA）。
 * 实测祖先链（协调者在真实浏览页给出，见 docs/evidence/ads-and-detect-2026-11-18.md 增补）：
 *   a.nxm-button.nxm-button-sm.nxm-button-secondary-filled-strong.mr-auto
 *     -> div.flex.min-w-0.flex-wrap.items-center.gap-x-6.gap-y-2
 *       -> div.flex.min-w-0.flex-1.gap-x-2
 *         -> div.relative.flex.justify-between.gap-3.bg-premium-weak.px-3.py-2.5
 * 只用 CSS 类名或文案都不够：bg-premium-weak 是会员专用底色（可作为外壳标识），但必须先确认
 * 外壳里挂着**官方会员/注册落点**的 nxm-button CTA 才隐藏——账号菜单、普通按钮、
 * 站内导航链接哪怕同底色也不动。因此这条走 guarded 规则：选择器只负责定位候选外壳，
 * 是否真的隐藏由 require(el) 逐条判定（CSS 侧只隐藏打过标记的节点）。 */
const NX_PREMIUM_SHELL_SELECTOR = 'div.bg-premium-weak';
/* CTA 落点必须是 Nexus 官方域 + 会员/注册语义路径，不硬编码具体 URL */
const NX_PREMIUM_CTA_PATH = /\/(?:premium|register|upgrade|checkout|subscription|plans)(?:\/|$|[?#])/i;

function nxOfficialPremiumHref(href) {
    if (!href) return false;
    let u = null;
    try { u = new URL(href, location.href); } catch (e) { return false; }
    if (!/(^|\.)nexusmods\.com$/i.test(u.hostname)) return false;
    return NX_PREMIUM_CTA_PATH.test(u.pathname + (u.search || ''));
}

/* 外壳判定：会员色外壳 + 里面确实有一个指向官方会员/注册页的 nxm-button CTA */
function nxPremiumPromoShell(el) {
    if (!el || !el.classList || !el.classList.contains('bg-premium-weak')) return false;
    let links = [];
    try { links = el.querySelectorAll('a.nxm-button[href]'); } catch (e) { return false; }
    for (const a of links) {
        if (nxOfficialPremiumHref(a.getAttribute('href'))) return true;
    }
    return false;
}

/* Nexus 页脚「支持 NEXUS MODS」独立块里的会员试用邀请（v1.0.14 实测，协调者 get-html 原样）：
 *   <div class="… col-span-2 mt-4 mb-10 w-full space-y-4 sm:mt-0 sm:ml-auto sm:max-w-xs">
 *     <div class="text-left">
 *       <h3 class="text-title-sm text-neutral-strong mb-1">支持 NEXUS MODS</h3>
 *       <a class="nxm-button nxm-button-premium w-full"
 *          href="https://users.nexusmods.com/account/billing/premium"><svg …/><span>免费试用高级版</span></a>
 *     </div>
 *     …站点数据 / 服务器信息…                    ← 同一祖父节点里，不能整块隐藏
 *   </div>
 * 祖父节点还挂着站点数据与服务器信息，因此只标记 div.text-left 这一小块；判定逐条要求
 *   ① 在 <footer> 内，且节点本身是 div.text-left；
 *   ② 直接子标题 h1-h6.text-title-sm，文案是支撑栏标题（中英双态，汉化后为「支持 NEXUS MODS」）；
 *   ③ 直接子 CTA 是 a.nxm-button.nxm-button-premium，落点为官方账单会员页（pathname 精确）；
 *   ④ CTA 可见文案是实测试用标签（中英双态，汉化后为「免费试用高级版」）；
 *   ⑤ 整块去掉标题与 CTA 之后不剩任何文字——多一个字的块（账单控件、说明正文）一律不动。
 * 汉化与本规则互不影响：判定按中英双态比对，翻译开关任意状态下结论一致。 */
const NX_FOOTER_PREMIUM_SHELL_SELECTOR = 'footer div.text-left';
const NX_FOOTER_PREMIUM_HEADINGS = ['support nexus mods', '支持 nexus mods'];
const NX_FOOTER_PREMIUM_LABELS = ['try premium for free', '免费试用高级版'];
const NX_BILLING_PREMIUM_PATH = '/account/billing/premium';

function nxCleanText(el) {
    return (el && el.textContent ? el.textContent : '').replace(/\s+/g, ' ').trim();
}

/* 官方账单会员页：只认 https + users.nexusmods.com 这一台主机 + 精确 pathname；
 * query/hash 不参与判定。其它 nexusmods.com 子域即使拼出同名路径也不算官方落点。 */
function nxBillingPremiumHref(href) {
    if (!href) return false;
    let u = null;
    try { u = new URL(href, location.href); } catch (e) { return false; }
    if (u.protocol !== 'https:') return false;
    if (String(u.hostname || '').toLowerCase() !== 'users.nexusmods.com') return false;
    return u.pathname.replace(/\/+$/, '') === NX_BILLING_PREMIUM_PATH;
}

function nxFooterPremiumBlock(el) {
    if (!el || el.tagName !== 'DIV' || !el.classList) return false;
    if (!el.classList.contains('text-left')) return false;
    try { if (!el.closest('footer')) return false; } catch (e) { return false; }
    /* 直接子节点就两个：h3 标题 + 会员 CTA。多一个直接子（账单控件、数据列表、按钮）就不动。 */
    if (!el.children || el.children.length !== 2) return false;
    let heading = null;
    let cta = null;
    for (const child of el.children) {
        if (!heading && child.tagName === 'H3' && child.classList &&
            child.classList.contains('text-title-sm')) heading = child;
        if (!cta && child.tagName === 'A' && child.classList &&
            child.classList.contains('nxm-button') && child.classList.contains('nxm-button-premium')) cta = child;
    }
    if (!heading || !cta) return false;
    const headingText = nxCleanText(heading).toLowerCase();
    if (NX_FOOTER_PREMIUM_HEADINGS.indexOf(headingText) === -1) return false;
    if (!nxBillingPremiumHref(cta.getAttribute('href'))) return false;
    /* CTA 自身必须带可见试用文案：只有图标的同形按钮不算促销块，避免误隐藏功能控件 */
    const label = nxCleanText(cta).toLowerCase();
    if (NX_FOOTER_PREMIUM_LABELS.indexOf(label) === -1) return false;
    const rest = nxCleanText(el).toLowerCase()
        .replace(headingText, '')
        .replace(label, '')
        .replace(/\s+/g, '');
    return rest === '';
}


/* ---- Nexus Steam 联盟卡（v1.0.15，真实 DOM 2026-12）----
 *   <section class="flex flex-col flex-wrap justify-between …">
 *     <div class="flex flex-col gap-2 rounded-sm bg-surface-translucent-low backdrop-blur-xs">
 *       <div class="flex items-center gap-2">
 *         <a class="nxm-button nxm-button-secondary-filled-strong"
 *            href="https://www.instant-gaming.com/en/9575-buy-helldivers-2-pc-game-steam-europe-and-us-and-canada/">
 *           <span>Buy now</span></a>
 *       </div>
 *       <p>Affiliate link</p>
 *     </div>
 *   </section>
 * 三项同时成立才隐藏整张卡（只标记这一块 DIV，节点不删，关闭即还原）：
 *   ① 结构：DIV 带 bg-surface-translucent-low，祖先 section 同时带 flex-wrap 与 justify-between；
 *   ② 落点：卡内有 a.nxm-button[href]，是 https + instant-gaming.com（或其子域）+
 *      "/<语言>/<商品号>-buy-…" 商品页（实测 Helldivers 2 那条真实 URL 满足该形态）；
 *   ③ 联盟标志：卡内文本含 Affiliate link / 联盟链接（中英双态，汉化开关任意状态都命中）。
 * Vortex 卡（同一段的另一张卡）没有即时游戏落点，因此不隐藏；
 * 账号菜单、下载选项、模组正文一律不动。 */
const NX_STEAM_CARD_SELECTOR = 'section[class~="flex-wrap"] div[class~="bg-surface-translucent-low"]';
/* 联盟标志是卡内**独立的** <p>Affiliate link</p>（汉化后为「联盟链接」）：
 * 只认整段精确文本，避免卡里任意句子提到 affiliate 就被判成联盟卡。 */
const NX_STEAM_AFFILIATE_LABELS = ['affiliate link', '联盟链接'];
const NX_STEAM_PRODUCT_PATH = /^\/[a-z]{2}\/\d+-buy-/i;
/* 实测组件类：rounded-sm + backdrop-blur-xs 是这张卡的固定组合，
 * 与 bg-surface-translucent-low 一起才构成候选外壳。 */
const NX_STEAM_CARD_CLASSES = ['bg-surface-translucent-low', 'rounded-sm', 'backdrop-blur-xs'];

function nxSteamBuyHref(href) {
    if (!href) return false;
    let u = null;
    try { u = new URL(href, location.href); } catch (e) { return false; }
    if (u.protocol !== 'https:') return false;
    /* 实测落点就是 www.instant-gaming.com 这一台主机；子域/近似域名（evil-instant-gaming.com、
     * shop.instant-gaming.com 之类）一律不算官方落点。 */
    if (String(u.hostname || '').toLowerCase() !== 'www.instant-gaming.com') return false;
    return NX_STEAM_PRODUCT_PATH.test(u.pathname);
}

function nxSteamAffiliateCard(el) {
    if (!el || el.tagName !== 'DIV' || !el.classList) return false;
    for (const cls of NX_STEAM_CARD_CLASSES) {
        if (!el.classList.contains(cls)) return false;
    }
    let section = null;
    try { section = el.closest('section'); } catch (e) { return false; }
    if (!section || !section.classList) return false;
    if (!section.classList.contains('flex-wrap') || !section.classList.contains('justify-between')) return false;
    let links = [];
    try { links = el.querySelectorAll('a.nxm-button[href]'); } catch (e) { return false; }
    let buy = false;
    for (const a of links) {
        if (nxSteamBuyHref(a.getAttribute('href'))) { buy = true; break; }
    }
    if (!buy) return false;
    /* 联盟标志必须是卡内某个 <p> 的整段文本（精确匹配），不接受「文本里含这个词」。 */
    let paragraphs = [];
    try { paragraphs = el.querySelectorAll('p'); } catch (e) { return false; }
    for (const p of paragraphs) {
        if (NX_STEAM_AFFILIATE_LABELS.indexOf(nxCleanText(p).toLowerCase()) !== -1) return true;
    }
    return false;
}

/* ---- Nexus Premium 大图卡（v1.0.15，真实 DOM 2026-12）----
 *   <section class="flex items-center justify-center">
 *     <div class="w-full space-y-8 rounded-lg border border-premium-moderate bg-center p-6">
 *       <div class="flex flex-col items-start gap-6">
 *         <div class="flex flex-col gap-y-3">
 *           <div class="flex flex-col gap-y-2">
 *             <p class="text-body-xl text-translucent-moderate">Try Premium free to …</p>
 *       … CTA: <a class="nxm-button …" href="https://users.nexusmods.com/account/billing/premium">
 *                <span>Start free trial</span></a>
 * 判定逐条：
 *   ① 结构：DIV 带 border-premium-moderate，祖先 section 同时带 items-center 与 justify-center；
 *   ② 落点：卡内有 a[href] 指向官方账单会员页（https + users.nexusmods.com + 精确 pathname），
 *      且该 CTA 可见文案是 Start free trial / 开始免费试用；
 *   ③ 文案：卡内含实测营销句（Try Premium free to… / Get fast downloads with premium，中英双态）。
 * 旧窄条（div.bg-premium-weak）与页脚试用邀请块各有既有规则，互不替代；
 * 试用取消/到期与功能性下载控件不在卡内，不被标记。 */
const NX_PREMIUM_HERO_SELECTOR = 'section[class~="justify-center"] div[class~="border-premium-moderate"]';
/* CTA 标签中英双态：英文原文 + 本站词库的唯一译法（browse 页与两处外壳的 Start free trial
 * 都译作「免费试用」，见 nexus.js:1011 与 :2025）。汉化开启后判定仍要成立。
 * 注：运行时先 .toLowerCase() 再 indexOf，所以本数组的英文项必须全小写。 */
const NX_PREMIUM_HERO_LABELS = ['start free trial', '免费试用'];
const NX_PREMIUM_HERO_TEXTS = [
    'try premium free to',
    'get fast downloads with premium',
    'get fast downloads with',
    '免费试用 premium',
    '开通会员',
];

function nxPremiumHeroCard(el) {
    if (!el || el.tagName !== 'DIV' || !el.classList) return false;
    if (!el.classList.contains('border-premium-moderate')) return false;
    let section = null;
    try { section = el.closest('section'); } catch (e) { return false; }
    if (!section || !section.classList) return false;
    if (!section.classList.contains('items-center') || !section.classList.contains('justify-center')) return false;
    let links = [];
    try { links = el.querySelectorAll('a[href]'); } catch (e) { return false; }
    let cta = false;
    for (const a of links) {
        if (!nxBillingPremiumHref(a.getAttribute('href'))) continue;
        const label = nxCleanText(a).toLowerCase();
        if (NX_PREMIUM_HERO_LABELS.indexOf(label) === -1) continue;
        cta = true;
        break;
    }
    if (!cta) return false;
    const text = nxCleanText(el).toLowerCase();
    for (const t of NX_PREMIUM_HERO_TEXTS) {
        if (text.indexOf(t) !== -1) return true;
    }
    return false;
}

/* ---- Thunderstore ----
 * 取证：GTFO 社区页 /c/gtfo/
 *   · .ad-container[data-cid^="nimbus-v2-"] —— NitroPay 广告位（React 渲染，禁止删除）
 *   · 其内部的 .ad-container__fallback —— 「请为广告放行」兜底文案
 *   · #nimbus-v2-floating-video（同 .layout__floating-video-anchor）—— 悬浮视频广告位，
 *     inline 300x169，是实测唯一仍然可见的广告单元
 *   · .layout__ads-stack —— 侧栏广告堆栈容器
 * 全部是 nitro 专用命名，不会命中 header / 下载按钮 / 包卡片。
 * 站方推广条（非广告网络）：.community-promo —— 由站点自己的 CommunityPromo 组件渲染，
 * 结构是 <a class="link community-promo community-promo--bar" rel="… sponsored">
 * <span class="community-promo__label">AD</span> + 文案 + 折扣 tag（实测 valheim 社区 / DatHost）。
 * 该组件只有 community-promo 这一个根类名，bar / pill 两种变体都带；没有其它广告语义的
 * 推广容器被观测到，因此只加这一条，不猜选择器。 */
const TS_AD_SELECTORS = [
    '#nimbus-v2-floating-video',
    '.layout__floating-video-anchor',
    '.ad-container[data-cid^="nimbus-v2-"]',
    '.layout__ads-stack',
];
const TS_PROMO_SELECTORS = [
    '.community-promo',
];

/* ---- mod.io ----
 * 取证：2026-12 https://mod.io/ 官方首页页尾的独立站方推广块（组件结构 + 文案 + 落点三重标识）。
 * 实机 DOM（剥离 Twind 动画类后原样保留类名层级）：
 *   <main>
 *     <div class="mod-homepage-width tw-text-center">                      ← 候选外壳（父节点是 MAIN）
 *       <p class="mod-h2 tw-max-w-lg tw-mx-auto tw-mb-4 sm:tw-mb-8">Let's unlock your game's community potential</p>
 *       <p class="mod-text-p-h6 tw-mb-4 sm:tw-mb-8">Want to know more about what we can do for your game or a demo?</p>
 *       <div class="tw-flex …">
 *         <button …><span class="tw-transform …">Get started</span></button>
 *         <a class="… mod-btn mod-btn-secondary …" href="/contact">Chat to our team</a>
 *       </div>
 *     </div>
 * 只看类名不够：首屏 hero 也是 <div class="mod-homepage-width tw-relative …">（另一段，内含
 * 同文案的 Get started / Chat to our team），nav 与页脚里的 Contact 是站点正常联系入口。
 * 因此这里走 guarded 规则，选择器只负责定位候选外壳，是否真隐藏由 modioHomeCtaBlock 逐条判定：
 *   ① 组件结构：MAIN 的直接子 + p.mod-h2 与 p.mod-text-p-h6 两段子标题 + 一个真实 button；
 *   ② 文案：块内有实测的 demo 问句；
 *   ③ 落点：块内有指向 mod.io 站内 /contact、文字为 Chat to our team 的 CTA。
 * 三项同时成立才隐藏整块；关闭开关时只移除标记属性与样式表，块内节点一个都不删。
 * 页面其它区域（首屏、游戏卡、Cookie 选择、导航/页脚联系入口）都不匹配，也不会被标记。
 * 判定要能扛住本脚本自己的汉化：CTA 文字被翻成「联系我们团队」后仍需命中，
 * 因此标签按中英双态比对（`Chat to our team` / 汉化后的固定译法），href 与结构不受汉化影响。 */
const MODIO_HOME_CTA_SELECTOR = 'div.mod-homepage-width.tw-text-center';
/* CTA 标签中英双态：英文原文 + 本站词库里 Chat to our team 的固定译法。
 * 汉化开启后（cleanupBoot 先跑，翻译后观察器还会重判）CTA 文字可能已经是中文，
 * 只认英文会让「关闭再打开」时判定失败。 */
const MODIO_HOME_CTA_LABELS = ['chat to our team', '联系我们团队'];
/* demo 问句同样按中英双态比对。v1.0.13 起这句进了 mod.io 首页词库（翻成
 * 「想进一步了解我们能为你的游戏做些什么，或者看看演示吗？」），汉化开启后块内文本已是中文，
 * 只认英文会让「关闭净化再打开」时判定失败。中文串必须与 src/locals/modio.js 里
 * 'Want to know more about what we can do for your game or a demo?' 的译法逐字一致
 * （test/modio.test.mjs 的「页尾 CTA 判定双态」用例锁死这一点：汉化开/关两种状态都必须命中）。 */
const MODIO_HOME_CTA_QUESTIONS = [
    'Want to know more about what we can do for your game or a demo?',
    '想进一步了解我们能为你的游戏做些什么，或者看看演示吗？',
];

function modioDirectChild(el, tag, cls) {
    if (!el || !el.children) return false;
    for (const child of el.children) {
        if (child.tagName !== tag) continue;
        if (!cls || (child.classList && child.classList.contains(cls))) return true;
    }
    return false;
}

function modioHomeCtaBlock(el) {
    if (!el || el.tagName !== 'DIV' || !el.classList) return false;
    if (!el.classList.contains('mod-homepage-width') || !el.classList.contains('tw-text-center')) return false;
    if (!el.parentElement || el.parentElement.tagName !== 'MAIN') return false;
    /* ① 组件结构：大标题 + 副标题两段，且带真实按钮控件 */
    if (!modioDirectChild(el, 'P', 'mod-h2')) return false;
    if (!modioDirectChild(el, 'P', 'mod-text-p-h6')) return false;
    let hasButton = false;
    try { hasButton = !!el.querySelector('button'); } catch (e) { hasButton = false; }
    if (!hasButton) return false;
    /* ② 文案：整块文本里必须有实测的 demo 问句（英文原文或本站词的固定译文） */
    const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
    let questionHit = false;
    for (const q of MODIO_HOME_CTA_QUESTIONS) {
        if (text.indexOf(q.replace(/\s+/g, ' ').trim()) !== -1) { questionHit = true; break; }
    }
    if (!questionHit) return false;
    /* ③ 落点：块内的 CTA 必须指向 mod.io 站内 /contact，文案与实测一致 */
    let links = [];
    try { links = el.querySelectorAll('a[href]'); } catch (e) { return false; }
    for (const a of links) {
        const label = (a.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
        if (MODIO_HOME_CTA_LABELS.indexOf(label) === -1) continue;
        let u = null;
        try { u = new URL(a.getAttribute('href'), location.href); } catch (e) { u = null; }
        if (!u || !/(^|\.)mod\.io$/i.test(u.hostname)) continue;
        if (u.pathname.replace(/\/+$/, '') !== '/contact') continue;
        return true;
    }
    return false;
}

const CLEANUP_RULES = {
    nexus: {
        ads: NX_AD_SELECTORS.concat(NX_PROMO_SELECTORS, NX_PROMO_CTA_SELECTORS),
        /* guarded：选择器只定位候选外壳，require 逐条判定（见上面的会员促销外壳说明） */
        guarded: [
            { selector: NX_PREMIUM_SHELL_SELECTOR, require: nxPremiumPromoShell, why: 'premium-promo-shell' },
            { selector: NX_FOOTER_PREMIUM_SHELL_SELECTOR, require: nxFooterPremiumBlock, why: 'footer-premium-block' },
            /* 两张实测营销卡：Steam 联盟卡（购买落点 + 联盟标志）与 Premium 大图卡（官方账单落点 + 试用文案）。
             * 都走 guarded：CSS 只隐藏打上标记的节点，判定不通过的候选一个字节都不动。 */
            { selector: NX_STEAM_CARD_SELECTOR, require: nxSteamAffiliateCard, why: 'steam-affiliate-card' },
            { selector: NX_PREMIUM_HERO_SELECTOR, require: nxPremiumHeroCard, why: 'premium-hero-card' },
        ],
        banners: [],
    },
    thunderstore: { ads: TS_AD_SELECTORS.concat(TS_PROMO_SELECTORS), guarded: [], banners: [] },
    modio: {
        /* 未观测到第三方广告网络单元，因此不写任何宽泛选择器；只有一条 guarded 的站方推广块，
         * 判定全部在 modioHomeCtaBlock 里（结构 + 文案 + 落点三重标识）。 */
        ads: [],
        guarded: [{ selector: MODIO_HOME_CTA_SELECTOR, require: modioHomeCtaBlock, why: 'homepage-cta' }],
        banners: [],
    },
};

/* 样式表内容：每个选择器单独一条，便于在测试里逐条核对；
 * 兜底文案单独一条，保证容器被站点重新展开时里面的「请放行广告」文字也不显示。
 * guarded 规则（如 Nexus 会员促销外壳）无法用 CSS 表达祖先内容条件，
 * 因此只给「判定通过并打过标记」的节点一条属性规则，判定全在 JS 里。 */
function cleanupCss(site) {
    const rules = CLEANUP_RULES[site && site.id];
    if (!rules) return '';
    const decl = 'display:none !important;height:0 !important;min-height:0 !important;' +
        'width:0 !important;min-width:0 !important;margin:0 !important;padding:0 !important;' +
        'border:0 !important;visibility:hidden !important;pointer-events:none !important;';
    const lines = [];
    for (const sel of rules.ads) lines.push(sel + '{' + decl + '}');
    // 兜底文案只在 Thunderstore 存在（服务端渲染进 .ad-container），其他站点不写空规则
    if (site && site.id === 'thunderstore') lines.push('.ad-container__fallback{' + decl + '}');
    // guarded 命中后才打的标记：只有真的被判为促销外壳的节点才会命中这条
    if (rules.guarded && rules.guarded.length) {
        lines.push('[' + CLEANUP_MARK_ATTR + '="ad"]{' + decl + '}');
    }
    return lines.join('\n');
}

/* ------------------------------------------------------------------ 反拦截弹窗（原生关闭） */

/* 用户口径（v1.0.18）：只关「Disable your Adblocker and double your download speed」这一个
 * 视觉弹窗，而且必须走**它自己的关闭动作**（原生 ×）。旧做法把容器压成 display:none 之后，
 * 站点同时挂上的遮罩与 body 滚动锁还留着，页面滚不动。
 *
 * 审查 F3 之后的收紧口径（宁可不动，也不猜）：
 *   ① 只认**站方 modal 外壳**：role="dialog" / <dialog> / aria-modal="true" / 类名含
 *      modal|dialog|popup / 站方 data-e2eid 或 id 带 adblock。作者描述、正文段落里
 *      无论是否出现这句文案都不进候选——**正文子串一律不认**。
 *   ② 判定用**标题全文相等**：外壳里所有 h1-h6 / [role="heading"] 的文本按 DOM 顺序拼起来，
 *      归一化后与站方整句逐字相等（标题被拆成多行 / 多个节点也成立），不做 includes。
 *   ③ 关闭控件必须是**该外壳内部**唯一一个可见的原生关闭控件。0 个或 >1 个都算歧义，
 *      直接退出（不猜哪一个）。
 *   ④ 永不代点「Allow ads」、购买、会员、试用一类动作（文案与落点双重排除）。
 *   ⑤ 关闭后**不改 html/body 的 overflow / position**：遮罩与滚动锁必须由站方自己的关闭流程
 *      解除；本模块没有「这层锁属于这个弹窗」的证据就不动它。
 *   ⑥ 焦点只在「关闭前焦点在弹窗之外、且节点仍挂在文档上」时还原，永不把焦点送回弹窗内部。
 *   ⑦ 找不到唯一关闭控件时**什么都不做**：不打标记、不隐藏、不解锁，留给用户自己点。
 * 弹窗每次重新挂出都是新节点，因此会再关一次（按节点记录，不按文案去重）。 */
const NX_ADBLOCK_NOTICE_TEXT = 'Disable your Adblocker and double your download speed';
const NX_ADBLOCK_NOTICE_NORM = NX_ADBLOCK_NOTICE_TEXT
    .replace(/[’']/g, "'").replace(/\s+/g, ' ').trim().toLowerCase();
const NX_ADBLOCK_SHELL_SELECTOR = [
    '[role="dialog"]',
    'dialog',
    '[aria-modal="true"]',
    '[class*="modal" i]',
    '[class*="dialog" i]',
    '[class*="popup" i]',
    '[data-e2eid*="adblock" i]',
    '[id*="adBlock" i]',
    '[id*="adblock" i]',
].join(',');
const NX_ADBLOCK_HEADING_SELECTOR = 'h1, h2, h3, h4, h5, h6, [role="heading"]';
const NX_ADBLOCK_ACTION_DENY = /(allow|ads?\b|advert|buy|purchase|premium|trial|upgrade|subscribe|donate)/i;
const NX_ADBLOCK_CLOSE_SELECTOR = [
    'button[aria-label*="close" i]',
    'button[title*="close" i]',
    '[data-e2eid*="close" i]',
    'button[class*="close" i]',
    'button[class*="dismiss" i]',
].join(',');
/* 关闭词的整词表（英/中）：引擎会把 `aria-label="Close"` 翻成「关闭」，
 * 站点上也有直接写「关闭」的按钮，还有只靠 `<i class="material-icons">close</i>` 字形表达的 X。
 * 因此判定不能只看英文子串——三路都认，且必须是**整词相等**，不做子串匹配。 */
const NX_ADBLOCK_CLOSE_WORDS = /^(?:close|dismiss|关闭|关闭弹窗|关闭对话框|关闭窗口|×|✕|x)$/i;

/* 标题全文：外壳内所有标题节点的文本按 DOM 顺序拼接（标题被拆行也成立）。 */
function nxShellHeadingText(shell) {
    if (!shell || !shell.querySelectorAll) return '';
    let nodes = [];
    try { nodes = shell.querySelectorAll(NX_ADBLOCK_HEADING_SELECTOR); } catch (e) { nodes = []; }
    let text = '';
    for (const n of nodes) text += ' ' + (n.textContent || '');
    return text.replace(/[’']/g, "'").replace(/\s+/g, ' ').trim().toLowerCase();
}

/* 可见性判定（F3 收尾）：优先用**可靠的 computed style + 祖先隐藏 + disabled**，
 * 只有在文档确实有布局（真实浏览器）时才用零尺寸判空；jsdom 这类没有布局的环境
 * （<body> 的 boundingRect 恒为 0×0）退回纯样式/属性判定，保证测试能力不丢。 */
function nxHasLayout() {
    const body = document.body;
    if (!body || typeof body.getBoundingClientRect !== 'function') return false;
    let r = null;
    try { r = body.getBoundingClientRect(); } catch (e) { r = null; }
    return !!(r && (r.width || r.height));
}

function nxLooksShown(el, shell) {
    let node = el;
    while (node && node !== shell.parentElement) {
        if (node.nodeType === 1) {
            if (node.hasAttribute && node.hasAttribute('hidden')) return false;
            if (node.getAttribute && node.getAttribute('aria-hidden') === 'true') return false;
            const view = node.ownerDocument && node.ownerDocument.defaultView;
            let cs = null;
            try { cs = view && view.getComputedStyle ? view.getComputedStyle(node) : null; } catch (e) { cs = null; }
            if (cs) {
                if (/^none$/i.test(String(cs.display || ''))) return false;
                if (/^(hidden|collapse)$/i.test(String(cs.visibility || ''))) return false;
                if (String(cs.opacity || '1') === '0') return false;
                if (/^none$/i.test(String(cs.pointerEvents || ''))) return false;
            }
        }
        node = node.parentElement;
    }
    if (el.disabled === true) return false;
    if (el.getAttribute && el.getAttribute('aria-disabled') === 'true') return false;
    if (nxHasLayout() && typeof el.getClientRects === 'function') {
        let rects = null;
        try { rects = el.getClientRects(); } catch (e) { rects = null; }
        if (!rects || !rects.length) return false;          // 真实布局下确实不占位
    }
    return true;                                           // 无布局信息（jsdom）：样式层面没被隐藏就放行
}

/* 候选外壳：标题全文相等的 modal 外壳；嵌套时只留最外层（内层同样命中的不算第二个候选）。 */
function nxAdblockShells() {
    let found = [];
    try { found = document.querySelectorAll(NX_ADBLOCK_SHELL_SELECTOR); } catch (e) { return []; }
    const list = [];
    for (const el of found) {
        if (nxShellHeadingText(el) !== NX_ADBLOCK_NOTICE_NORM) continue;
        if (cleanupInHardUgc(el)) continue;                // 作者正文 / 描述里的同形结构不进
        list.push(el);
    }
    return list.filter(el => !list.some(other => other !== el && other.contains(el)));
}

/* 候选必须是**真实可用的关闭控件**（主审收口，窄口径）：
 *   · 元素必须是 `<button>` 或 `role="button"`；站点也有拿 `<a>` 当关闭按钮的，见下一条；
 *   · `<a>` 只允许**没有 href 属性**或**明确的 `#`**（`href=""` 会重载页面，同样算真实跳转）；
 *     会员、购买、注册、站外落点一并排除，落点属性一个字节也不改；
 *   · 位于**真实跳转锚点内**的控件（`role="button"` 放在 `<a href>` 里）同样排除；
 *   · 表单关联按钮：用 DOM 归一的 `ctl.form`（覆盖 `<button form="id">`）判定，
 *     只允许 `ctl.type === 'button'`——`ctl.type` 已经把「缺省 / 无效 type」归成 `submit`，
 *     所以 `type="foo"` 这类无效值也不会被当成安全按钮；无表单关联时只排显式 `type="submit"`；
 *   · `:disabled`（含 `<fieldset disabled>` 继承）与 `aria-disabled="true"` 排除。 */
function nxCloseControlUsable(ctl) {
    if (!ctl || ctl.nodeType !== 1) return false;
    const tag = String(ctl.tagName || '').toUpperCase();
    let role = '';
    try { role = String(ctl.getAttribute('role') || '').toLowerCase(); } catch (e) { role = ''; }
    if (tag === 'A') {
        let has = false;
        let href = '';
        try {
            has = ctl.hasAttribute('href');
            href = String(ctl.getAttribute('href') || '').trim();
        } catch (e) { has = false; href = ''; }
        if (has && href !== '#') return false;            // 含 href=""（重载页面）与一切真实跳转
    } else if (tag !== 'BUTTON' && role !== 'button') {
        return false;                                     // 光有 aria-label / title / close 类名不算控件
    }
    /* 控件本身位于真实跳转锚点内：不点 */
    let anchor = null;
    try { anchor = ctl.closest('a[href]'); } catch (e) { anchor = null; }
    if (anchor) {
        let href = '';
        try { href = String(anchor.getAttribute('href') || '').trim(); } catch (e) { href = ''; }
        if (href !== '#') return false;
    }
    if (tag === 'BUTTON') {
        let form = null;
        try { form = ctl.form; } catch (e) { form = null; }   // 含 form="id" 关联；不是 closest('form')
        if (form) {
            if (String(ctl.type || '').toLowerCase() !== 'button') return false;
        } else {
            let rawType = '';
            try { rawType = String(ctl.getAttribute('type') || '').toLowerCase(); } catch (e) { rawType = ''; }
            if (rawType === 'submit') return false;           // 无表单关联：只排显式 submit
        }
    }
    let disabled = false;
    try { disabled = typeof ctl.matches === 'function' && ctl.matches(':disabled'); } catch (e) { disabled = false; }
    if (disabled || ctl.disabled === true) return false;      // :disabled 覆盖 fieldset 继承
    let ariaDisabled = '';
    try { ariaDisabled = String(ctl.getAttribute('aria-disabled') || '').toLowerCase(); } catch (e) { ariaDisabled = ''; }
    if (ariaDisabled === 'true') return false;
    return true;
}

/* 外壳内部的唯一可见原生关闭控件；0 个或 >1 个都返回 null（歧义：退出）。
 * 候选三路：① 结构选择器（类名 / data-e2eid / 英文 aria-label）② 可见文案、aria-label、
 * title 是关闭整词（中英双态，覆盖被引擎翻译成「关闭」之后的状态）③ 图标字形 text 就是 close。
 * 缺了 ②③ 的话，引擎一旦先把 aria-label 翻成中文，这一轮之后再也匹配不到控件——
 * 这正是「先渲染标题、后插按钮」时永远关不掉的原因。三路之后还要过 nxCloseControlUsable：
 * 只有真按钮 / role=button（或无跳转的关闭锚点）才算候选。 */
function nxAdblockCloseControl(shell) {
    let pool = [];
    try {
        pool = shell.querySelectorAll('button, [role="button"], [aria-label], [title], [class*="close" i], [class*="dismiss" i]');
    } catch (e) { return null; }
    const ok = [];
    for (const ctl of pool) {
        let structural = false;
        try { structural = ctl.matches(NX_ADBLOCK_CLOSE_SELECTOR); } catch (e) { structural = false; }
        const labels = [
            nxCleanText(ctl),
            ctl.getAttribute('aria-label') || '',
            ctl.getAttribute('title') || '',
        ].map(s => String(s).replace(/\s+/g, ' ').trim()).filter(Boolean);
        let glyph = '';
        try {
            const icon = ctl.querySelector('i, [class*="material-icons"], [class*="material-symbols"]');
            glyph = icon ? String(icon.textContent || '').trim() : '';
        } catch (e) { glyph = ''; }
        const worded = labels.some(l => NX_ADBLOCK_CLOSE_WORDS.test(l)) ||
            NX_ADBLOCK_CLOSE_WORDS.test(glyph);
        if (!structural && !worded) continue;
        if (!nxCloseControlUsable(ctl)) continue;                        // 真按钮/role=button、无跳转、非 submit、非 disabled
        if (!nxLooksShown(ctl, shell)) continue;
        if (labels.some(l => NX_ADBLOCK_ACTION_DENY.test(l))) continue;   // 放行广告 / 购买一律不点
        if (ok.indexOf(ctl) === -1) ok.push(ctl);
    }
    return ok.length === 1 ? ok[0] : null;
}

function nxDismissAdblockNotices() {
    if (!CleanupState.enabled) return 0;
    if (!CleanupState.site || CleanupState.site.id !== 'nexus') return 0;
    /* 窗口已卸载（pagehide / 测试里 window.close 之后）：观察器回调可能再跑一次 */
    let doc = null;
    try { doc = typeof document !== 'undefined' ? document : null; } catch (e) { doc = null; }
    if (!doc || !doc.body) return 0;
    const shells = nxAdblockShells();
    if (shells.length !== 1) return 0;                      // 0 个或 >1 个：不猜
    const shell = shells[0];
    if (CleanupState.dismissed.has(shell)) return 0;
    const closer = nxAdblockCloseControl(shell);
    if (!closer) {
        /* 找不到唯一关闭控件（0 个或 >1 个候选）：**不动作、也不记账**。
         * 站点常常先渲染标题、稍后才把关闭按钮插进来，或者把控件分两批挂载——
         * 一旦在这里写进 dismissed，同一个 shell 之后长出按钮也永远不会复查。
         * 因此只有「真的点到了」才记账（下面一行），其余情况留给下一批 DOM 变化复核。 */
        return 0;
    }
    const active = doc.activeElement;
    const focusInside = !!(active && shell.contains(active));
    try { closer.click(); } catch (e) { return 0; }
    CleanupState.dismissed.add(shell);
    /* 焦点还原：只在「原本焦点在弹窗之外」且节点仍在文档上时做；永不送回弹窗内部。 */
    if (!focusInside && active && active !== doc.body && doc.contains(active)) {
        try { active.focus({ preventScroll: true }); } catch (e) { try { active.focus(); } catch (e2) { /* ignore */ } }
    }
    return 1;
}

/* ------------------------------------------------------------------ 广告净化 */

const CleanupState = {
    site: null,
    enabled: false,
    applied: false,
    observer: null,
    style: null,
    touched: [],            // [{ el, attr, value }]：本模块写过、关闭时要还原的属性
    dismissed: new WeakSet(), // 已处理过的反拦截提示节点（同一节点只关一次，不无限点）
    status: { ads: 'idle', reason: '' },
};

function cleanupInjectedStyle() {
    if (CleanupState.style) return CleanupState.style;
    const doc = document;
    const existing = doc.querySelector('style#' + CLEANUP_STYLE_ID);
    if (existing) { CleanupState.style = existing; return existing; }
    const style = doc.createElement('style');
    style.id = CLEANUP_STYLE_ID;
    style.appendChild(doc.createTextNode(cleanupCss(CleanupState.site)));
    (doc.head || doc.documentElement).appendChild(style);
    CleanupState.style = style;
    return style;
}

/* Marking: 仅对规则命中的节点打标记，用于状态展示与测试核对。
 * 所有属性写入都进 touched，关闭时逐条还原到原值（原先没有该属性就移除）。 */
function cleanupInHardUgc(el) {
    /* 硬 UGC（模组描述/README/代码）即使恰好套用了促销容器的样式类，也不隐藏、不标识 */
    let ugc = null;
    try { ugc = State.site && State.site.hardUgc ? State.site.hardUgc : null; } catch (e) { ugc = null; }
    if (!ugc) return false;
    try { return !!el.closest(ugc); } catch (e) { return false; }
}

function cleanupMarkOne(el) {
    if (!el || el.getAttribute(CLEANUP_MARK_ATTR) === 'ad') return false;
    if (cleanupInHardUgc(el)) return false;
    CleanupState.touched.push({ el, attr: CLEANUP_MARK_ATTR, value: el.getAttribute(CLEANUP_MARK_ATTR) });
    el.setAttribute(CLEANUP_MARK_ATTR, 'ad');
    return true;
}

function cleanupMarkNodes() {
    const rules = CLEANUP_RULES[CleanupState.site && CleanupState.site.id];
    if (!rules) return 0;
    let n = 0;
    for (const sel of rules.ads) {
        let list;
        try { list = document.querySelectorAll(sel); } catch (e) { continue; }
        for (const el of list) {
            if (cleanupMarkOne(el)) n++;
        }
    }
    /* guarded：选择器只负责定位候选外壳，是否真的是广告/促销由 require(el) 逐条判定。
     * 判定不通过的节点一个字节都不动（不打标记、不隐藏）。 */
    for (const g of rules.guarded || []) {
        let list;
        try { list = document.querySelectorAll(g.selector); } catch (e) { continue; }
        for (const el of list) {
            if (el.getAttribute(CLEANUP_MARK_ATTR) === 'ad') continue;
            let ok = false;
            try { ok = !!g.require(el); } catch (e) { ok = false; }
            if (!ok) continue;
            if (cleanupMarkOne(el)) n++;
        }
    }
    return n;
}

function cleanupApply() {
    if (!CleanupState.site || !CLEANUP_RULES[CleanupState.site.id]) {
        CleanupState.status = { ads: 'unsupported', reason: '站点没有已取证的广告规则' };
        return CleanupState.status;
    }
    cleanupInjectedStyle();
    const n = cleanupMarkNodes();
    /* 反拦截弹窗单独走「原生关闭」，不并入 CSS 隐藏（见 nxDismissAdblockNotices 的边界说明） */
    const dismissed = nxDismissAdblockNotices();
    CleanupState.applied = true;
    CleanupState.status = {
        ads: 'on',
        reason: '已注入样式，标记 ' + n + ' 个广告位' +
            (dismissed ? '，关闭 ' + dismissed + ' 个反拦截弹窗' : ''),
    };
    return CleanupState.status;
}

function cleanupRevert() {
    // 页面卸载（pagehide）后 document 可能已不可用：只清状态，不抛错
    if (CleanupState.style && typeof CleanupState.style.remove === 'function') {
        try { CleanupState.style.remove(); } catch (e) { /* document 已卸载 */ }
    }
    CleanupState.style = null;
    // 逆序还原：同一元素多次写入时，最后一次记录的原值才是「本模块之前」的值
    for (let i = CleanupState.touched.length - 1; i >= 0; i--) {
        const t = CleanupState.touched[i];
        try {
            if (t.value === null || t.value === undefined) t.el.removeAttribute(t.attr);
            else t.el.setAttribute(t.attr, t.value);
        } catch (e) { /* 节点已卸载 */ }
    }
    CleanupState.touched = [];
    CleanupState.applied = false;
    CleanupState.status = { ads: 'off', reason: '样式与属性已还原' };
    return CleanupState.status;
}

function cleanupStartObserver() {
    if (CleanupState.observer || typeof MutationObserver !== 'function') return;
    if (!document.body) return;
    CleanupState.observer = new MutationObserver(() => {
        if (!CleanupState.enabled) return;
        // 广告位由 React 动态挂载：补打标记；站点重写 head 时把样式表补回
        cleanupMarkNodes();
        // 反拦截弹窗若在站点脚本之后才挂出，这里补一次原生关闭
        nxDismissAdblockNotices();
        if (CleanupState.applied) cleanupInjectedStyle();
    });
    CleanupState.observer.observe(document.body, { childList: true, subtree: true });
}

function cleanupStopObserver() {
    if (CleanupState.observer) { CleanupState.observer.disconnect(); CleanupState.observer = null; }
}

/**
 * 广告净化开关。与汉化总开关 State.enabled 完全无关。
 * @param {boolean} on
 * @returns {{ads:string, reason:string}}
 */
function setCleanupEnabled(on) {
    CleanupState.enabled = !!on;
    if (CleanupState.enabled) {
        if (document.body) { cleanupApply(); cleanupStartObserver(); }
        else document.addEventListener('DOMContentLoaded', () => {
            if (!CleanupState.enabled) return;
            cleanupApply(); cleanupStartObserver();
        }, { once: true });
    } else {
        cleanupStopObserver();
        cleanupRevert();
    }
    return CleanupState.status;
}

function cleanupStatus() {
    return {
        ads: CleanupState.status.ads,
        enabled: CleanupState.enabled,
        applied: CleanupState.applied,
        marked: CleanupState.touched.length,
        styleId: CLEANUP_STYLE_ID,
        reason: CleanupState.status.reason,
        needsReload: false,
    };
}

/* ------------------------------------------------------------------ 反拦截检测兼容 */

/* ---------------------------------------------------------------------------
 * 已取证的旧站检测 writer（源码原文见 docs/evidence/ads-and-detect-2026-11-18.md，
 * 动态函数名每次加载随机，因此按**源码形态**识别，不硬编码名字）：
 *
 *   window.blockingAds = false;
 *   function <随机名>(blocking = false) {
 *       window.blockingAds = blocking;              // ① 写全局
 *       const isBlocked = blocking;
 *       var currentStoredStatus = Cookies.get('ab'); // ② 读探测 cookie
 *       ... 计算 newStatus / expiry（now + mins*60）
 *       if (NexusConsent.get().preferences) {
 *           Cookies.set('ab', newStatus + '|' + expiry, { expires: days }); // ③ 写探测 cookie
 *       }
 *   }
 *   function areAdsBlocked(){ return window.blockingAds; }
 *
 * 已知事实（同账号同文件同一入口的 1 组 200 对照）：
 *   ab 不存在        -> SSR `download-speed="reduced"`
 *   ab=0|<exp>       -> SSR `download-speed="standard"`
 * 所以「让 writer 以 false 走一遍」是已批准、可载明的客户端兼容层。
 *
 * 只改 `window.blockingAds` 的 getter 没有用：writer 的局部参数 blocking / isBlocked
 * 仍然是 true，cookie 会被写成 1。必须沿真实 writer 处理：
 *   · 识别：函数源码同时含 window.blockingAds 赋值、Cookies.get('ab')、Cookies.set('ab')
 *   · 包装：收到 true 时改为调用原函数 false（保留原 expiry / consent / 写入分支、其余参数与 this）
 *   · 更新当前状态：调用已识别的原函数(false)，由原 NexusConsent 门禁决定是否真的写 cookie
 *
 * 随机 probe（/api/scripts/adsservice.js 的 `window.<token> = true`）：源码只说明「脚本已执行」，
 * **不**代表「判定为拦截」。本模块不设置、不删除、不改写任何 token，保持页面原样。
 * adShieldActive（灰度总开关）与新前端 React context 的 adsBlockedByUser 同样不改写。
 *
 * 不做：不整体 patch Cookies / fetch / XHR / 定时器，不伪造 Premium，不改 download-url /
 * download-speed DOM，不阻断任何请求。
 * --------------------------------------------------------------------------- */

/* 把 ab 写回「开启前读到的原值」。两种情形分开处理：
 *   · 开启时不存在（undefined）→ 删除该键（不续命、不留残留）
 *   · 开启时存在 → 原样写回原字符串（首段 0/1/2 与 expiry 都不变），expiry 取**原值自带的**
 *     时间戳；若原值已过期就按已过期写回（不延长期限），不做任何"续命"。
 * 只用站点自己的 Cookies 接口，不解析 document.cookie，不碰其它 cookie。 */
function detectRestoreAb(win, original) {
    let cookies = null;
    try { cookies = win.Cookies; } catch (e) { cookies = null; }
    if (!cookies || typeof cookies.set !== 'function') return 'skipped:no-cookies-api';
    if (original === undefined || original === null) {
        try {
            if (typeof cookies.remove === 'function') cookies.remove('ab');
            return 'removed';
        } catch (e) { return 'failed'; }
    }
    const text = String(original);
    const parts = text.split('|');
    // 只认 writer 产物的形态（数字|秒级时间戳）；其它形态一律原样写回也不再推断过期
    const expiryOk = parts.length === 2 && /^\d+$/.test(parts[1]);
    try {
        let current = null;
        try { current = cookies.get('ab'); } catch (e) { current = undefined; }
        if (current === text) return 'unchanged';
        const opts = expiryOk ? { expires: new Date(Number(parts[1]) * 1000) } : {};
        cookies.set('ab', text, opts);
        return 'restored';
    } catch (e) {
        return 'failed';
    }
}

const DETECT_WRITER_SOURCE = {
    flagWrite: /window\.blockingAds\s*=/,
    read: /Cookies\.get\(\s*['"]ab['"]\s*\)/,
    write: /Cookies\.set\(\s*['"]ab['"]\s*,/,
};

/* 识别窗口的上界：只在 document-start 之后的有限时间内轮询 + DOMContentLoaded/load 各查一次 */
const DETECT_SCAN_INTERVAL = 400;
const DETECT_SCAN_BUDGET = 20000;

const DetectState = {
    site: null,
    enabled: false,
    applied: false,
    /** @type {Array<{name:string, orig:Function, wrapped:Function}>} 已包装的 writer */
    writers: [],
    /** @type {Array<{obj:object, prop:string, desc:object|null}>} 已改写的 areAdsBlocked 等 */
    records: [],
    /** @type {Map<string, object>} 已识别但未被包装的函数（诊断用，不留改写） */
    seen: new Map(),
    /* 首次识别 writer 时读到的 ab 原值（仅这一个非凭据键，用站点自己的 Cookies 接口读） */
    originalAb: null,
    abRestore: 'untouched',
    timer: 0,
    scanStartedAt: 0,
    observer: null,
    status: {
        detect: 'idle', reason: '', writer: 'unknown', serverState: 'pending',
        failed: false, partial: false, error: '', needsReload: false,
    },
};

/* 页面主 realm：优先 unsafeWindow；直连页面 window 要求 document.defaultView === window */
function detectPageWindow() {
    try {
        if (typeof unsafeWindow !== 'undefined' && unsafeWindow && unsafeWindow.document) return unsafeWindow;
    } catch (e) { /* 未授权 unsafeWindow */ }
    try {
        const w = typeof window !== 'undefined' ? window : null;
        if (!w || !w.document) return null;
        if (w.document.defaultView === w) return w;
    } catch (e) { /* 跨 realm 访问抛错 */ }
    return null;
}

function snapshotDescriptor(obj, prop) {
    try { return Object.getOwnPropertyDescriptor(obj, prop) || null; } catch (e) { return null; }
}

function restoreDescriptor(obj, prop, desc) {
    try {
        if (desc) Object.defineProperty(obj, prop, desc);
        else delete obj[prop];
        return true;
    } catch (e) { return false; }
}

/* 源码形态识别：必须三条原文同时命中，且不是已经包装过的函数 */
function detectIsWriterFn(win, fn) {
    if (typeof fn !== 'function') return false;
    if (fn.__modszhWriter) return false;
    let src = '';
    try { src = Function.prototype.toString.call(fn); } catch (e) { return false; }
    if (src.indexOf('window.blockingAds') === -1) return false;
    if (!DETECT_WRITER_SOURCE.read.test(src)) return false;
    if (!DETECT_WRITER_SOURCE.write.test(src)) return false;
    // 只认窗口上挂着的函数（writer 是全局声明），排除原型/闭包里的同名形
    try {
        if (win[fn.name] !== fn) return false;
    } catch (e) { return false; }
    return true;
}

/* 广告检测参数固定为 false 的 wrapper：保留 this 与其余参数（writer 只有第一个参数是检测标志） */
function detectMakeWrapper(orig) {
    const wrapped = function (blocking) {
        const rest = Array.prototype.slice.call(arguments, 1);
        return orig.apply(this, [false].concat(rest));
    };
    wrapped.__modszhWriter = true;
    wrapped.__modszhOrig = orig;
    try {
        Object.defineProperty(wrapped, 'name', { value: orig.name, configurable: true });
    } catch (e) { /* name 只读：不影响识别（识别用 __modszhWriter 标记） */ }
    return wrapped;
}

function detectPatchProp(win, prop, value, kind) {
    const desc = snapshotDescriptor(win, prop);
    if (desc && desc.configurable === false) return { ok: false, reason: 'non-configurable:' + prop };
    try {
        Object.defineProperty(win, prop, {
            configurable: true,
            enumerable: desc ? !!desc.enumerable : true,
            get() { return value; },
            set() { /* 站点回写检测结果：吞掉，保持「未拦截」 */ },
        });
        DetectState.records.push({ obj: win, prop, desc, kind });
        return { ok: true };
    } catch (e) {
        return { ok: false, reason: prop + ':' + String((e && e.message) || e) };
    }
}

/* 有界识别：轮询 + DOMContentLoaded/load 各一次；超时即停，不留计时器 */
function detectStartScan() {
    if (detectStartScan.started) return;
    detectStartScan.started = true;
    DetectState.scanStartedAt = Date.now();
    /* 单一循环：每轮都尝试识别，直到命中（写状态并停）或超预算。
     * 命中前即使 status 被别处改写也不会漏扫 —— 只有 writers 非空才算完成。 */
    const tick = () => {
        DetectState.timer = 0;
        if (!DetectState.enabled) return;
        detectScanOnce();
        if (DetectState.writers.length) {
            detectStopScan();
            detectUpdateServerState();
            detectFinish();
            return;
        }
        if (Date.now() - DetectState.scanStartedAt > DETECT_SCAN_BUDGET) {
            detectStopScan();
            detectFinish();
            return;
        }
        DetectState.timer = setTimeout(tick, DETECT_SCAN_INTERVAL);
    };
    DetectState.timer = setTimeout(tick, 0);
    try {
        document.addEventListener('DOMContentLoaded', () => { if (DetectState.enabled) detectScanOnce(); }, { once: true });
        window.addEventListener('load', () => { if (DetectState.enabled) detectScanOnce(); }, { once: true });
    } catch (e) { /* document 不可用时只靠轮询 */ }
}

function detectStopScan() {
    if (DetectState.timer) { clearTimeout(DetectState.timer); DetectState.timer = 0; }
}

/* 扫描并包装：每命中一个 writer 就包装一次；不会重复包装（__modszhWriter 标记） */
function detectScanOnce() {
    const win = detectPageWindow();
    if (!win) return 0;
    let n = 0;
    let names = [];
    try { names = Object.getOwnPropertyNames(win); } catch (e) { return 0; }
    for (const name of names) {
        let fn;
        try { fn = win[name]; } catch (e) { continue; }
        if (!detectIsWriterFn(win, fn)) continue;
        try { win[name] = detectMakeWrapper(fn); } catch (e) { continue; }
        DetectState.writers.push({ name, orig: fn, wrapped: win[name] });
        DetectState.seen.set(name, { wrapped: true });
        if (DetectState.originalAb === null) {
            // 只读这一个非凭据键，用于关闭时按站点契约写回；不做任何解析
            try {
                const c = win.Cookies && typeof win.Cookies.get === 'function' ? win.Cookies.get('ab') : undefined;
                DetectState.originalAb = c === undefined ? undefined : c;
            } catch (e) { DetectState.originalAb = undefined; }
        }
        n++;
    }
    // 旧站的 areAdsBlocked 只读 window.blockingAds：一并改成恒 false（可逆）
    if (n || DetectState.writers.length) {
        let hasFn = false;
        try { hasFn = typeof win.areAdsBlocked === 'function' && !DetectState.records.some(r => r.prop === 'areAdsBlocked'); } catch (e) { hasFn = false; }
        if (hasFn) {
            let src = '';
            try { src = Function.prototype.toString.call(win.areAdsBlocked); } catch (e) { src = ''; }
            if (/window\.blockingAds/.test(src)) {
                const d = snapshotDescriptor(win, 'areAdsBlocked');
                if (d && d.configurable === false) {
                    // 不可配置就不尝试：不制造 partial，如实写进原因
                    DetectState.status.error = (DetectState.status.error ? DetectState.status.error + '; ' : '') +
                        'areAdsBlocked(non-configurable，未改写)';
                } else {
                    detectPatchProp(win, 'areAdsBlocked', function () { return false; }, 'areAdsBlocked');
                }
            }
        }
    }
    return n;
}

/* 让 writer 以 false 走一遍：由原函数自己的 NexusConsent 门禁决定是否写 ab。
 * 返回 serverState：pending（未拿到 cookie 偏好，未写）/ attempted（已调用）。 */
function detectUpdateServerState() {
    const win = detectPageWindow();
    if (!win || !DetectState.writers.length) return DetectState.status.serverState;
    const w = DetectState.writers[DetectState.writers.length - 1];
    try {
        // 调用**原函数**（不是 wrapper）并显式传 false：保持它自己的 expiry/consent/写入逻辑
        w.orig.call(win, false);
    } catch (e) {
        DetectState.status.error = 'writer-call:' + String((e && e.message) || e);
        return DetectState.status.serverState;
    }
    let consent = null;
    try {
        consent = win.NexusConsent && typeof win.NexusConsent.get === 'function' ? win.NexusConsent.get() : null;
    } catch (e) { consent = null; }
    if (consent && consent.preferences) {
        DetectState.status.serverState = 'attempted';
        DetectState.status.reason = 'writer(false) 已执行，ab 由站点 NexusConsent 门禁写入';
    } else {
        DetectState.status.serverState = 'pending';
        DetectState.status.reason = 'writer(false) 已执行，但未取得 cookie 偏好（NexusConsent 未就绪）→ 未写 ab';
    }
    return DetectState.status.serverState;
}

/* 一次性状态汇总：识别结果 / 是否接管 / serverState */
function detectFinish() {
    if (!DetectState.writers.length) {
        if (!DetectState.status.error) {
            DetectState.status = {
                detect: 'unsupported',
                reason: '未识别到已取证 writer（本页没有旧站检测脚本）',
                writer: 'none',
                serverState: 'unsupported',
                failed: false,
                partial: false,
                error: '',
                needsReload: false,
            };
        }
        return;
    }
    DetectState.applied = true;
    DetectState.status = {
        detect: 'on',
        reason: DetectState.status.reason || 'writer 已包装（检测参数固定 false）',
        writer: 'wrapped:' + DetectState.writers.map(w => w.name).join(','),
        serverState: DetectState.status.serverState || 'pending',
        failed: false,
        partial: !!DetectState.status.error,
        error: DetectState.status.error || '',
        // 已经渲染的 SSR 档位不会在本页面内改变：恢复需要 reload，本模块不改 DOM 伪装成功
        needsReload: true,
    };
}

/* 完全回滚：还原 writer 名称、areAdsBlocked 等描述符、停扫描 */
function detectRollbackAll() {
    const win = detectPageWindow();
    let failed = 0;
    if (win) {
        for (let i = DetectState.writers.length - 1; i >= 0; i--) {
            const w = DetectState.writers[i];
            try {
                const cur = win[w.name];
                if (cur === w.wrapped || (typeof cur === 'function' && cur.__modszhOrig === w.orig)) {
                    win[w.name] = w.orig;
                } else if (cur === w.orig) {
                    // 已经是原函数（页面自己覆盖回来了）：无需还原
                } else {
                    failed++;
                }
            } catch (e) { failed++; }
        }
    }
    for (let i = DetectState.records.length - 1; i >= 0; i--) {
        const r = DetectState.records[i];
        if (!restoreDescriptor(r.obj, r.prop, r.desc)) failed++;
    }
    DetectState.writers = [];
    DetectState.records = [];
    detectStopScan();
    // 按 writer 自己的契约把 ab 写回开启前读到的值（同一作用域、同一过期时间）
    let ab = 'skipped';
    if (win && DetectState.originalAb !== null) {
        try { ab = detectRestoreAb(win, DetectState.originalAb); } catch (e) { ab = 'failed'; }
    }
    DetectState.originalAb = null;
    DetectState.abRestore = ab;
    if (DetectState.observer) {
        try { DetectState.observer.disconnect(); } catch (e) { /* ignore */ }
        DetectState.observer = null;
    }
    DetectState.applied = false;
    return failed;
}

/* 开关排队：连续点击串行执行，关闭后不会被排队中的开启改回 */
let detectPending = Promise.resolve();

function setDetectCompatEnabled(on) {
    const next = !!on;
    detectPending = detectPending.then(() => detectToggleNow(next), () => detectToggleNow(next));
    return detectPending;
}

function detectToggleNow(on) {
    if (!on) {
        const had = DetectState.writers.length + DetectState.records.length;
        const failed = detectRollbackAll();
        detectStartScan.started = false;
        DetectState.enabled = false;
        DetectState.status = {
            detect: failed ? 'failed' : 'off',
            reason: had ? 'writer 已还原为原函数（' + had + ' 处）' : '未改写（关闭状态）',
            writer: had ? 'restored' : 'none',
            serverState: 'pending',
            failed: failed > 0,
            partial: failed > 0 && failed < had,
            error: failed ? failed + ' 处无法还原' : '',
            // 已写过的 ab 与已渲染的档位不在本页面内回滚
            needsReload: had > 0,
            ab: DetectState.abRestore || 'untouched',
        };
        return Promise.resolve(DetectState.status);
    }
    const win = detectPageWindow();
    if (!win) {
        DetectState.enabled = false;
        DetectState.status = {
            detect: 'unsupported', reason: 'no-page-window', writer: 'unknown', serverState: 'unsupported',
            failed: false, partial: false,
            error: '拿不到页面主 realm（需 @grant unsafeWindow 或直连页面 window）', needsReload: false,
        };
        return Promise.resolve(DetectState.status);
    }
    DetectState.enabled = true;
    DetectState.status = {
        detect: 'pending', reason: '等待旧站 writer 出现', writer: 'scanning', serverState: 'pending',
        failed: false, partial: false, error: '', needsReload: false,
    };
    // 同步先扫一次：writer 已经在 document-start 之后定义时立刻命中
    detectScanOnce();
    if (DetectState.writers.length) {
        detectUpdateServerState();
        detectFinish();
        return Promise.resolve(DetectState.status);
    }
    // 开启/重开都要重新计时（之前可能已经用掉过预算或残留 started 标记）
    detectStartScan.started = false;
    detectStartScan();
    return Promise.resolve(DetectState.status);
}

function detectCompatibilityStatus() {
    const st = DetectState.status;
    return {
        detect: st.detect,
        enabled: DetectState.enabled,
        applied: DetectState.applied,
        writer: st.writer,
        writers: DetectState.writers.length,
        ab: DetectState.abRestore || 'untouched',
        serverState: st.serverState,
        reason: st.reason,
        failed: !!st.failed,
        partial: !!st.partial,
        error: st.error || '',
        needsReload: !!st.needsReload,
    };
}

/* 页面卸载：撤掉包装并停扫描（BFCache 恢复时按当前开关重建） */
function detectHandlePageHide() {
    detectStopScan();
    if (DetectState.applied) detectRollbackAll();
}

/* 只有已取证的站点才允许跑检测兼容：不在任意域名扫描或写全局 */
function cleanupSiteAllowed() {
    const id = CleanupState.site && CleanupState.site.id;
    return id === 'nexus' || id === 'thunderstore';
}

/* ------------------------------------------------------------------ 启动 */

function cleanupBootDetectOnly() {
    if (!cleanupSiteAllowed()) {
        DetectState.status = {
            detect: 'unsupported', reason: 'site-not-supported', writer: 'none', serverState: 'unsupported',
            failed: false, partial: false, error: '', needsReload: false,
        };
        return;
    }
    // 默认：旧 Nexus 上开（用户本轮明确要检测处理）；其他站点默认关，由菜单打开
    const fallback = !!(DetectState.site && DetectState.site.id === 'nexus');
    try {
        if (cleanupStoreGet(DETECT_KEY, fallback)) {
            setDetectCompatEnabled(true).catch(() => { /* 失败已回滚，状态在 status 里 */ });
        }
    } catch (e) {
        DetectState.status = {
            detect: 'failed', reason: 'boot', writer: 'unknown', serverState: 'pending',
            failed: true, partial: false, error: String((e && e.message) || e), needsReload: false,
        };
        detectRollbackAll();
    }
}

function cleanupBoot(site) {
    CleanupState.site = site;
    DetectState.site = site;
    cleanupBootDetectOnly();
    /* 生命周期只挂一次：pagehide 撤掉全部改写与扫描；
     * pageshow.persisted（BFCache 恢复）时按当前开关重新应用。 */
    if (!cleanupBoot.lifecycle) {
        cleanupBoot.lifecycle = true;
        window.addEventListener('pagehide', () => {
            detectHandlePageHide();
            cleanupStopObserver();
            cleanupRevert();
        });
        window.addEventListener('pageshow', (ev) => {
            if (!ev || !ev.persisted) return;
            if (DetectState.enabled) setDetectCompatEnabled(true).catch(() => { });
            if (CleanupState.enabled) setCleanupEnabled(true);
        });
    }
    setCleanupEnabled(cleanupStoreGet(CLEANUP_KEY, true));
}

/* =============================================================================
 * bootstrap.js —— 启动、菜单、持久化、URL 变化接管
 *
 * 三个开关各自持久化、互不替代：
 *   · 界面中文化  GM key modsZh.enabled       （State.enabled）
 *   · 广告净化    GM key modsZh.cleanup       （CleanupState，见 cleanup.js）
 *   · 检测兼容    GM key modsZh.detectCompat  （DetectState，见 cleanup.js）
 * 菜单每个开关只注册一次，切换时只改自己那一项的文案（不重复注册、不改顺序），
 * 因此反复切换不会累积菜单项；首次切换时才查 ScriptCat/GM 契约（GM_unregisterMenuCommand 存在时优先用它重挂）。
 * ========================================================================== */

const STORE_KEY = 'modsZh.enabled';
const HOME_URL = 'https://github.com/hawchou1995/mods-zh';

function loadEnabled() {
    try {
        if (typeof GM_getValue === 'function') {
            const v = GM_getValue(STORE_KEY, true);
            return v === undefined ? true : !!v;
        }
    } catch (e) { /* 无 GM 环境 */ }
    try {
        const v = localStorage.getItem(STORE_KEY);
        return v === null ? true : v === '1';
    } catch (e) { /* 隐私模式 */ }
    return true;
}

function saveEnabled(on) {
    try {
        if (typeof GM_setValue === 'function') { GM_setValue(STORE_KEY, on); return; }
    } catch (e) { /* ignore */ }
    try { localStorage.setItem(STORE_KEY, on ? '1' : '0'); } catch (e) { /* ignore */ }
}

function openUrl(url) {
    if (typeof GM_openInTab === 'function') { GM_openInTab(url, { active: true }); return; }
    window.open(url, '_blank');
}

/* 菜单项登记表：id -> 当前注册句柄。切换时优先「就地改文案」：
 * GM_registerMenuCommand 没有 update 接口，因此用 unregister + register 重挂**同一槽位**，
 * 保证菜单项数量恒定、顺序不变。管理器不支持 unregister 时退化为只注册一次（文案在再次点击时更新）。 */
const MenuSlots = {
    i18n: { key: null, handle: null, label: () => '', action: null },
    ads: { key: null, handle: null, label: () => '', action: null },
    detect: { key: null, handle: null, label: () => '', action: null },
};

function registerSlot(slot) {
    if (typeof GM_registerMenuCommand !== 'function') return false;
    slot.handle = GM_registerMenuCommand(slot.label(), slot.action);
    return true;
}

function refreshSlot(slot) {
    // 支持 unregister 的管理器：重挂同一槽位，文案即时更新、数量不变
    if (typeof GM_unregisterMenuCommand === 'function' && slot.handle !== null && slot.handle !== undefined) {
        try {
            GM_unregisterMenuCommand(slot.handle);
        } catch (e) { /* 句柄已失效：继续重挂 */ }
        slot.handle = null;
        return registerSlot(slot);
    }
    return true;
}

function cleanupSummary() {
    try { return cleanupStatus(); } catch (e) { return { ads: 'failed', reason: String(e && e.message || e) }; }
}

function detectSummary() {
    try { return detectCompatibilityStatus(); } catch (e) {
        return { detect: 'failed', failed: true, error: String(e && e.message || e) };
    }
}

function adsLabel() {
    const st = cleanupSummary();
    if (st.ads === 'on') return '广告净化：已开启（点击关闭并还原）';
    if (st.ads === 'off') return '广告净化：已关闭（点击开启）';
    if (st.ads === 'unsupported') return '广告净化：当前页面无已取证规则';
    return '广告净化：未知状态（' + (st.reason || st.ads) + '）';
}

function detectLabel() {
    const st = detectSummary();
    if (st.detect === 'on') {
        return '检测兼容：已开启（writer ' + (st.writers || 0) + ' 个，档位 ' + (st.serverState || 'pending') +
            (st.partial ? '，部分失败' : '') + '，点击关闭）';
    }
    if (st.detect === 'pending') return '检测兼容：等待站点检测脚本出现（可刷新页面）';
    // 拿不到页面主 realm 或不支持的页：如实显示不可用，绝不显示「已开启」
    if (st.detect === 'unsupported' || st.detect === 'sandbox') {
        return '检测兼容：不可用（' + (st.reason || 'no-page-window') + '，点击重试）';
    }
    if (st.detect === 'failed') return '检测兼容：失败（' + (st.error || '未知') + '，点击重试）';
    return '检测兼容：已关闭（点击开启）';
}

function detectionAlert(st) {
    const lines = ['检测兼容状态：' + st.detect];
    if (st.reason) lines.push('原因：' + st.reason);
    if (st.error) lines.push('说明：' + st.error);
    lines.push('已识别 writer：' + (st.writers || 0) + ' 个（' + (st.writer || '-') + '）');
    lines.push('服务端档位：' + (st.serverState || 'pending') +
        '（pending = 未取得 cookie 偏好，未写 ab；档位要刷新页面后才会变）');
    lines.push(st.needsReload ? '已发出的请求与 SSR 档位不会在本页内变化，需要刷新页面。' : '无需刷新。');
    lines.push('只包装站点自己的检测 writer（检测参数固定 false），不改 download-url、不伪造 Premium。');
    if (st.partial) lines.push('部分成功：' + (st.error || '-'));
    alert(lines.join(String.fromCharCode(10)));
}

/* 菜单：三个开关 + 手动重扫 + 状态 + 反馈入口。每个开关只注册一次。 */
function registerMenu() {
    if (typeof GM_registerMenuCommand !== 'function') return;

    MenuSlots.i18n.label = () => (State.enabled ? '界面中文化：已开启（点击切回原文）' : '界面中文化：已关闭（点击开启）');
    MenuSlots.i18n.action = () => {
        const on = setEnabled(!State.enabled);
        saveEnabled(on);
        refreshSlot(MenuSlots.i18n);
    };

    MenuSlots.ads.label = adsLabel;
    MenuSlots.ads.action = () => {
        const next = !CleanupState.enabled;
        setCleanupEnabled(next);
        cleanupStoreSet(CLEANUP_KEY, next);
        refreshSlot(MenuSlots.ads);
    };

    MenuSlots.detect.label = detectLabel;
    MenuSlots.detect.action = () => {
        const next = !DetectState.enabled;
        setDetectCompatEnabled(next).then((st) => {
            cleanupStoreSet(DETECT_KEY, next && st && st.detect === 'on');
            refreshSlot(MenuSlots.detect);
            // 隔离 realm / 拿不到主 realm 不会 reject，但结果同样不可用：弹可见状态，不假装成功
            if (st && (st.detect === 'sandbox' || st.detect === 'unsupported' || st.detect === 'failed')) {
                DetectState.enabled = false;
                cleanupStoreSet(DETECT_KEY, false);
                refreshSlot(MenuSlots.detect);
            }
            detectionAlert(detectSummary());
        }, (err) => {
            // 失败也要落状态：菜单文案变成「失败」，并弹出可见错误
            cleanupStoreSet(DETECT_KEY, false);
            DetectState.enabled = false;
            refreshSlot(MenuSlots.detect);
            detectionAlert({ detect: 'failed', failed: true, error: String((err && err.message) || err), reason: 'toggle', needsReload: false });
        });
    };

    registerSlot(MenuSlots.i18n);
    registerSlot(MenuSlots.ads);
    registerSlot(MenuSlots.detect);

    GM_registerMenuCommand('重新扫描当前页面', () => {
        if (!State.enabled) return;
        State.cache.clear();
        // 原文容器不清空：重扫不能丢掉已翻译节点的原文，否则关闭开关无法逐字还原
        State.protectedNodes = new WeakSet();
        scanRoot(document.body);
    });

    GM_registerMenuCommand('版本 v' + API.version + '（' + (State.site ? State.site.name : '未匹配站点') + '）', () => {
        const s = API.stats;
        const ads = cleanupSummary();
        const det = detectSummary();
        alert('mods-zh v' + API.version +
            '\n站点：' + (State.site ? State.site.name : '未匹配') +
            '\n页型：' + State.page +
            '\n词条：' + State.dict.size + ' 条' +
            '\n已替换：文本 ' + s.nodes + ' 处，属性 ' + s.attrs + ' 处' +
            '\n广告净化：' + ads.ads + '（' + (ads.reason || '-') + '）' +
            '\n检测兼容：' + det.detect + '（' + (det.patched || 0) + ' 处）');
    });

    GM_registerMenuCommand('打开项目主页 / 反馈问题', () => openUrl(HOME_URL));
}

/* SPA 路由变化：history 劫持 + popstate + hashchange + 低频兜底（只建一次） */
/* 真路径变化时同步处理「默认分区 All」的遮挡：只做纯 URL 判断，不读 DOM、不做扫描。
 * 站点在 pushState 之后立刻替换 <main>，等 tick（setTimeout 0）再挂遮挡会露出旧列表的可见帧；
 * 这里在站点的路由 effect 之前就把遮挡挂上/撤掉。查询串变化（同一 pathname）一律不碰。 */
function sectionGuardOnPathChange(before, after) {
    if (!(State.site && State.site.id === 'thunderstore')) return;
    if (!after || before === after) return;
    if (typeof sectionTargetPath !== 'function') return;
    const path = sectionTargetPath(after);
    if (!path) { sectionGuardRelease('nav-route'); return; }
    let parsed = null;
    try { parsed = sectionParseSearch(location.search || ''); } catch (e) { parsed = null; }
    if (!parsed || parsed.section !== null) { sectionGuardRelease('nav-route'); return; }
    /* 手选键与判定一致：dependants 页用 `dependants:<parent>`，其它路由仍是社区 slug */
    const manualKey = (typeof sectionManualKey === 'function') ? sectionManualKey(path) : sectionCommunityKey(path);
    if (sectionManualGet(manualKey) !== null) { sectionGuardRelease('nav-route'); return; }
    sectionGuardInstall('nav', sectionIdentity(path));
}

function watchUrl() {
    if (watchUrl.started) return;
    watchUrl.started = true;
    let last = location.href;
    const tick = () => {
        if (location.href === last) return;
        last = location.href;
        onLocationChange();
        /* 手选偏好先跑：消费交互、按需恢复；随后默认模块才决定是否补 All */
        communityPrefsOnUrlChange();
        // 社区/作者列表默认分区（独立于汉化开关，按 URL 自行判定）
        communitySectionSync();
        // 列表页默认排序（最后更新）；分区模块要改写时由它带上本模块的片段
        try { communityOrderSync(); } catch (e) { /* 模块未提供 */ }
    };
    for (const fn of ['pushState', 'replaceState']) {
        const orig = history[fn];
        if (typeof orig !== 'function') continue;
        history[fn] = function () {
            const before = location.pathname;
            const ret = orig.apply(this, arguments);
            /* 手选偏好先按「具体页面」交接（主页 ↔ 作者页），再决定是否遮挡：
             * 否则同社区主页的真实手选会让遮挡判定跳过，作者页第一档列表会先露一帧。 */
            try { communityPrefsOnRoute(); } catch (e) { /* 模块未提供 */ }
            try { sectionGuardOnPathChange(before, location.pathname); } catch (e) { /* 模块未提供 */ }
            setTimeout(tick, 0);
            return ret;
        };
    }
    window.addEventListener('popstate', tick);
    window.addEventListener('hashchange', tick);
    setInterval(tick, 700);
}

(function main() {
    State.enabled = loadEnabled();

    // 站点匹配独立于汉化开关：关掉汉化后，广告净化与检测兼容仍按各自开关工作
    State.site = detectSite();
    State.page = State.site ? currentPage(State.site) : null;
    /* 非 HTML 文档判定放在最前面：@match 覆盖到整个一方域名后，JSON 接口 / 下载流 / 静态资源
     * 既不能跑汉化，也不能跑广告净化或检测兼容（那两个模块只对已取证的两个站点有效）。
     * 判定口径：站点声明 skipPages 命中，或 document.contentType 不是 HTML/XML。 */
    const skipPage = !!State.site && (siteSkipPage(State.site, State.page) || !documentIsHtml());
    if (State.site && !skipPage) {
        cleanupBoot(State.site);
        /* 真实手选偏好先于默认 All 判定：命中就恢复并标记手选，默认模块不会再改写 */
        communityPrefsBoot();
        communitySectionBoot();
        /* 默认排序（最后更新）在分区之后启动：分区要改写时由它带上排序片段 */
        try { communityOrderBoot(); } catch (e) { /* 模块未提供 */ }
        const ok = boot();
        if (!ok) return;
        registerMenu();
        watchUrl();
    }

    // 调试出口：控制台可查 __MODS_ZH__.stats / .ads() / .detect() / .section()
    try {
        API.ads = cleanupStatus;
        API.section = communitySectionStatus;
        API.prefs = communityPrefsStatus;
        API.order = communityOrderStatus;
        API.detect = detectCompatibilityStatus;
        API.setCleanupEnabled = setCleanupEnabled;
        API.setDetectCompatEnabled = setDetectCompatEnabled;
        window.__MODS_ZH__ = API;
    } catch (e) { /* 沙箱只读 */ }
    // 检测兼容不依赖汉化是否启动（站点匹配失败时也按已存偏好执行一次）
    if (!State.site) {
        try { cleanupBootDetectOnly(); } catch (e) { /* 状态已在内部记录 */ }
    }
})();
})();
