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
