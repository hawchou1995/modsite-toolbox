/* =============================================================================
 * _glossary.js —— 跨站点术语表（唯一真源）
 *
 * 为什么存在：三个站点模块（thunderstore / nexus / modio）各自维护词表，
 * 同一个英文词很容易在不同文件里被译成两种写法（v1.0.16 审计出 31 组）。
 * 本文件是这些词的**唯一权威译法**，由 test/glossary.test.mjs 机械强制：
 * 任何站点文件里出现 CANONICAL 里的键，值必须逐字节等于这里的译法，
 * 否则测试失败并指出 file:line。
 *
 * 两类条目：
 *   CANONICAL  —— 通用固定 UI 词。任何站点、任何页型都只有一种译法。
 *   EXCEPTIONS —— 同形不同义（homonym）或计数/标点语境。必须写明理由，
 *                 否则测试同样失败（不许用「先加进例外」来绕过一致性）。
 *
 * 本文件**不进入 dist**：build.mjs 的 PARTS 不含它，运行时不加载。
 * 它只服务于测试与代码审阅，产物体积与行为都不受影响。
 * ========================================================================== */

/* 通用固定 UI 词：全站唯一译法 */
const CANONICAL = Object.freeze({
    /* ---- 下载与文件 ---- */
    'Download': '下载',
    'Download history': '下载历史',
    'File size': '文件大小',
    'Filesize': '文件大小',
    'Total downloads': '总下载量',
    'Total dowloads': '总下载量',
    'Total Downloads': '总下载量',

    /* ---- 依赖关系 ---- */
    'Dependencies': '依赖项',
    'Required': '必需',
    'Optional': '可选',
    'RequiredByAll': '全部必需',

    /* ---- 分类枚举（三站同名同译） ---- */
    'Quality of Life': '体验优化',
    'Quality of life': '体验优化',
    'Quality Of Life': '体验优化',
    'QoL': '体验优化',
    'QOL': '体验优化',
    'Textures': '贴图',
    'Models and Textures': '模型与贴图',
    'Libraries': '库',
    'Balance': '平衡',
    'Animations': '动画',
    'Animation': '动画',
    'Cosmetic': '外观',
    'Cosmetics': '外观',
    'Framework': '框架',
    'Frameworks': '框架',
    'Visual': '视觉',
    'Visuals': '视觉',
    'Utilities': '实用工具',
    'Utilities for Players': '玩家实用工具',
    'User Interface': '用户界面',
    'Performance Optimization': '性能优化',
    'AI Assisted': 'AI 辅助',
    'AI Media': 'AI 媒体',
    'AI-Generated Content': 'AI 生成内容',
    'Character Preset': '角色预设',
    'Cheating': '作弊',
    'Pornographic': '色情内容',
    'Sexualised': '性化内容',
    'Sexualized': '性化内容',
    'Translation': '翻译',
    'Lighting': '光照',
    'Gameplay': '玩法',

    /* ---- 语言枚举 ---- */
    'Indonesian': '印尼语',

    /* ---- 列表与状态 ---- */
    'All': '全部',
    'All mods': '全部模组',
    'All Mods': '全部模组',
    'No results found': '未找到结果',
    'Next page': '下一页',
    'Previous page': '上一页',
    'Go to next page': '下一页',
    'Go to previous page': '上一页',
    'Last Comment': '最新评论',
    'Last updated': '最后更新',
    'Date updated': '更新日期',
    'Date live': '上线日期',
    'Highest rated': '评分最高',
    'Most popular': '最受欢迎',
    'Alphabetical': '按名称排序',
    /* 与 Popular（热门）区分：Trending 是「按近期热度」，三站统一「热门趋势」 */
    'Trending': '热门趋势',
    /* Thunderstore 排序里的组合项：New（最新）+ Trending（热门趋势），与上面两条同源 */
    'New & Trending': '最新与热门趋势',

    /* ---- 会员与推广 ---- */
    'Go premium': '开通会员',
    'Go Premium': '开通会员',
    'with premium': '高级会员权益',
    'with Premium': '高级会员权益',
    'Get more': '获取更多',
    'Learn more': '了解更多',

    /* ---- 通用动作 ---- */
    'Search': '搜索',
    'View more': '查看更多',
    'Give feedback': '提交反馈',
    'Give Feedback': '提交反馈',
    'Reply': '回复',
    'Report': '举报',
    'Subscribe': '订阅',
    'Share': '分享',
    'Log out': '退出登录',
    'Privacy': '隐私',
    'Access': '访问权限',
    'My account': '我的账户',
    'MY ACCOUNT': '我的账户',
    'View profile': '查看个人资料',
    'General settings': '常规设置',
    'Tags': '标签',
    'TAGS': '标签',
    'Creators': '创作者',
    'CREATORS': '创作者',
    'Download files manually': '手动下载文件',
    'DOWNLOAD FILES MANUALLY': '手动下载文件',
    'Add a comment...': '添加评论…',
});

/* 同形不同义 / 计数 / 标点语境：必须写理由。
 * 键是归一化后的英文（小写、空白折叠、去尾标点），
 * 值是 { allow: { 中文译法: 理由 } }。 */
const EXCEPTIONS = Object.freeze({
    /* 分页里是「下一页」，向导步骤里是「下一步」——同一个 Next，两种真实语义 */
    'next': {
        allow: {
            '下一页': '分页控件（列表翻页）',
            '下一步': '举报向导步骤按钮（nexus 举报弹层）',
        },
    },
    /* 计数量词：站点把数字与量词拼在一句里（"N games" / "N articles" / "N communities"） */
    'games': { allow: { '游戏': '名词', '款游戏': '量词（数字 + 款游戏）' } },
    'articles': { allow: { '文章': '名词（栏目）', '篇文章': '量词（数字 + 篇文章）' } },
    'community': { allow: { '社区': '名词', '个社区': '量词（数字 + 个社区）' } },
    'communities': { allow: { '社区': '名词', '个社区': '量词（数字 + 个社区）' } },
    /* 冒号属于标签本身：站点 DOM 文本自带冒号，译法必须保留冒号形态 */
    'platforms': { allow: { '平台': '无冒号形态', '平台：': 'DOM 文本自带冒号（Platforms:）' } },
    'date live': { allow: { '上线日期': '无冒号形态', '上线时间：': 'DOM 文本自带冒号（Date live:）' } },
    'download': { allow: { '下载': '无冒号形态', '下载：': 'DOM 文本自带冒号（Download:）' } },
    'brand': { allow: { '品牌': '标题', '品牌。': '句末带句号的整句（brand.）' } },
    /* 省略号：placeholder 与纯标签的真实差异 */
    'search': { allow: { '搜索': '按钮 / 标签', '搜索…': 'placeholder（Search...）' } },
    'view more': { allow: { '查看更多': '按钮', '查看更多…': '展开占位（View more...）' } },
    /* 日期范围：标签是「截止日期」，分隔符是「至」 */
    'to': { allow: { '截止日期': '日期选择器标签（To）', '至': '范围分隔符（to）' } },
    /* homonym：卡牌游戏分类 vs 卡片布局选项 */
    'cards': { allow: { '卡牌': '游戏分类（卡牌类）', '卡片': '布局选项（Cards / Grid / List）' } },
    /* homonym：用户评测 vs 后台审核 */
    'review': { allow: { '评测': '用户评测（nexus Review 标签）', '审核': '管理员审核动作（thunderstore）' } },
    /* homonym：主机平台 vs 开发者控制台 */
    'console': { allow: { '主机': '平台分类（mod.io PLATFORMS 组）', '控制台': 'thunderstore 分类枚举' } },
    /* thunderstore 依赖区两列是「必需依赖 / 可选依赖」，是完整列名而非单词 */
    'required': { allow: { '必需': '筛选组标题（单词）', '必需依赖': '依赖列表列名（完整列头）' } },
    'optional': { allow: { '可选': '筛选组标题（单词）', '可选依赖': '依赖列表列名（完整列头）' } },
    /* homonym：正文里的 all（The total UGC & mod toolkit for all games）vs 选项 All */
    'all': { allow: { '全部': '下拉 / 筛选选项（All）', '所有': '正文散文里的 all（覆盖所有游戏）' } },
    /* 省略号：搜索框 placeholder vs 纯标签 */
    'search mods': { allow: { '搜索模组': '按钮 / 标签', '搜索模组…': 'placeholder（Search mods...）' } },
    'filter teams': { allow: { '筛选团队': '按钮 / 标签', '筛选团队…': 'placeholder（Filter teams...）' } },
    /* 句末句号形态差异：DOM 文本是否带句号 */
    'total number of downloads, updates every 15 minutes': {
        allow: {
            '下载总次数，每 15 分钟更新一次。': '带句号（tooltip 整句）',
            '下载总次数，每 15 分钟更新一次': '不带句号（同句另一处）',
        },
    },
    /* ---- v1.0.18：同一概念的两种写法，两侧各有真实来源，按**界面出处**登记 ----
     * 这些不是「同一个句子翻了两遍」，而是两个站点各自的既有 / 站方中文写法：
     * 选择跟随出处而不是强行统一，是因为 mod.io 与 Thunderstore 的中文界面由站方自己给出，
     * 汉化脚本改写成语料里的另一种写法反而会和站方其它同屏文案打架。 */
    'other': {
        allow: {
            '其它': '分类枚举 / 折叠组标题（Nexus、mod.io 词表）',
            '其他': 'Thunderstore 分类目录既有译法',
        },
    },
    'models and textures': {
        allow: {
            '模型与贴图': '术语表主译法（Nexus / Thunderstore 分类枚举）',
            '模型和纹理': 'mod.io 站方中文界面实测写法（/g/cyberpunk-2077/m）',
        },
    },
    'character customization': {
        allow: {
            '角色定制': 'Nexus 分类枚举既有译法',
            '人物自定义': 'mod.io 站方中文界面实测写法',
        },
    },
    'faces': {
        allow: {
            '面部': 'mod.io 站方中文界面实测写法 / Nexus 词表',
            '面孔': 'Thunderstore 分类目录既有译法',
        },
    },
    'immersion': {
        allow: {
            '沉浸感': 'Nexus 标签与分类既有译法',
            '沉浸': 'mod.io 站方中文界面实测写法',
        },
    },
    'sound': {
        allow: {
            '音效': 'Thunderstore 分类目录既有译法',
            '声音': 'mod.io 站方中文界面实测写法（游戏页分类树）',
        },
    },
    'graphics': {
        allow: {
            '图形': 'Nexus 标签分类既有译法',
            '画面': 'Thunderstore 分类目录既有译法',
        },
    },
    'my profile': {
        allow: {
            '我的个人资料': 'Nexus 账户菜单（实页 DOM）',
            '我的个人主页': 'Thunderstore 自有导航既有译法',
        },
    },
    /* 与 'to' 同源：日期范围标签 vs 图表范围输入标签 */
    'from': {
        allow: {
            '起始日期': '日期选择器标签（From）',
            '从': 'Highcharts 范围输入标签（From）',
        },
    },
});

/* 归一化：与 test/glossary.test.mjs、term 审计脚本同一口径 */
function normalizeTerm(en) {
    return en.toLowerCase().replace(/[\s\u00a0]+/g, ' ').trim().replace(/[.:：。…]+$/, '');
}

export { CANONICAL, EXCEPTIONS, normalizeTerm };
