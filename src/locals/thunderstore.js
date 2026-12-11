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
