/* modio.test.mjs —— mod.io 适配器（v1.0.12 新增站点）的 jsdom 集成测试
 *
 * 口径与 browser.test.mjs 一致：跑同一份 dist 产物，验证
 *   ① 三个页型（games / game / mod）与官网首页的固定 UI 命中；
 *   ② 负面：模组名（h1）、描述正文里的同形词、文件名不被翻译；
 *   ③ 非 HTML 页型（接口 / 静态资源 / 下载流）完全不启动；
 *   ④ 关闭开关逐字还原，再次开启复原；
 *   ⑤ 合集页经 alias 复用 game 词条；
 *   ⑥ 官网页尾独立 CTA 推广块的广告净化（结构 + 文案 + 落点三重判定）与可逆还原。
 *
 * 夹具结构取自**实机渲染后的 DOM**（2026-12 抓取，原文见 docs/evidence/modio-2026-12.md §8）：
 * 模组卡片的动作按钮是 <button><span class="tw-transform">Subscribe</span></button>、
 * <button><span class="sr-only">Add to collection</span></button>，统计标签是
 * <span class="sr-only">Total downloads 9.5M</span> + 旁边的可见值 <span>9.5M</span>，
 * 标题是 <span class="tw-text-md tw-font-bold tw-line-clamp-2 tw-break-words">（用户文本）。
 * 这里只剥掉 Twind 动画/布局类的长尾与内联 SVG 的 path 数据，标签层次与类名保持原型。
 */

import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert';
import { JSDOM } from 'jsdom';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CODE = readFileSync(join(ROOT, 'dist', 'mods-zh.user.js'), 'utf8');

function boot(html, url) {
    const dom = new JSDOM(html, { url, runScripts: 'outside-only', pretendToBeVisual: true });
    dom.window.eval(CODE);
    return dom;
}

let passed = 0;
const failures = [];
function test(name, fn) {
    try {
        fn();
        passed++;
        console.log('  ok   ' + name);
    } catch (e) {
        failures.push({ name, error: e });
        console.log('  FAIL ' + name + ' -> ' + e.message);
    }
}

/* ---------------- 夹具：门户列表 https://mod.io/g ---------------- */
const MI_GAMES_HTML = `<!DOCTYPE html><html><body>
  <nav><a>Open game portal</a><a>Features</a><a>Status</a><a>Support</a><a>Documentation</a><a>Repositories</a><a>Brand</a></nav>
  <main>
    <h5>Games</h5>
    <div>356 Games shown</div>
    <div class="filters">
      <span>Platforms:</span>
      <select id="games-platform"><option value="">All</option><option value="Windows">Windows</option></select>
      <span>Date live:</span>
      <select id="games-datelive"><option value="">All</option><option value="-1">All</option><option value="Last day">Last day</option></select>
    </div>
    <div id="plain-terms"><p id="plain-all">All</p><p id="plain-lastweek">Last week</p><p id="plain-trending">Trending</p></div>
    <a href="/g/drg"><div>Deep Rock Galactic</div>
      <div>Total mods</div><div>628</div>
      <div>Total dowloads</div><div>3.9M</div>
      <div>Today's downloads</div><div>176K</div>
    </a>
    <a href="/g/cyberpunk-2077"><div>Cyberpunk 2077</div>
      <div>Total mods</div><div>152</div>
      <div>Total dowloads</div><div>23.2M</div>
      <div>Today's downloads</div><div>775K</div>
    </a>
    <button>Previous</button><div>Page 1</div><div>Page 2</div><button>Next</button>
    <p id="sentence">Total mods and Total dowloads are shown for every game.</p>
  </main>
  <footer><a>Terms of Use</a><a>Privacy Policy</a><a>Cookies</a><a>DMCA</a><a>About</a><a>Blog</a><a>Careers</a><a>Contact</a></footer>
</body></html>`;

/* ---------------- 夹具：游戏页 https://mod.io/g/snowrunner（实机卡片 DOM） ----------------
 * 卡片里各元素的真实身份：
 *   标题  A[href*="/m/"] > … > span.tw-text-md.tw-font-bold.tw-line-clamp-2.tw-break-words
 *   作者  A[href*="/u/"]（同级，不是标题的祖先）
 *   统计  div > span.sr-only "Total downloads 9.5M" + span.tw-whitespace-nowrap "9.5M"
 *   按钮  BUTTON > span.tw-transform "Subscribe" / BUTTON > span.sr-only "Add to collection"
 * 卡片 2~4 的标题故意写成 Subscribe / Collections / Total downloads 9.5M —— 用户完全可能
 * 给模组起这些名字，标题必须保持原文，同卡片里的真实按钮仍然要翻。
 */
const MI_GAME_HTML = `<!DOCTYPE html><html><body>
  <div id="topbar"><p class="tw-text-xs tw-opacity-70 tw-text-center" id="recent">Recent</p><button id="add">Add</button><a id="login" href="/login">Log in</a></div>
  <main class="tw-size-full tw-dark">
    <h1>SnowRunner</h1>
    <nav class="tw-flex tw-gap-4"><a>Featured</a><a>Mods</a><a>Collections</a><a>Guides</a><a>About &amp; support</a></nav>
    <div><select id="game-sort"><option value="downloads_today">Trending</option><option value="date_live">Recently added</option></select></div>
    <p id="game-plain-trending">Trending</p>
    <div class="carousel tw-mb-20">
      <div class="tw-mx-4 tw-w-full mod-container-max-width">
        <div class="tw-relative"><div class="tw-overflow-x-hidden"><div><div class="tw-flex tw-gap-x-4">
          <div class="tw-shrink-0 tw-w-full">
            <div class="tw-relative tw-group tw-leading-none mod-border-theme-3 tw-border-2 tw-shadow-item-card mod-global--border-radius mod-bg-theme-3">
              <a href="/g/snowrunner/m/sr-gg-money-trucks-and-trailers" class="mod-button-transition tw-outline-none tw-border-none tw-cursor-pointer tw-flex tw-flex-col tw-h-full tw-rounded xs:tw-rounded-md" id="card-1">
                <div class="tw-relative tw-aspect-video">
                  <div class="tw-size-full tw-absolute tw-left-0 tw-top-0 tw-rounded-t tw-overflow-hidden mod-button-transition tw-bg-dark-3 mod-bg-theme-1">
                    <svg class="svg-inline--fa fa-image tw-absolute tw-fill-current" role="img" aria-hidden="true"></svg>
                    <picture><img class="tw-bg-center tw-absolute tw-size-full" alt="GG Money Trucks and Trailers" src="thumb.png" loading="lazy"></picture>
                  </div>
                  <div class="tw-absolute tw-top-1 tw-right-1 tw-flex tw-gap-1">
                    <div class="tw-flex tw-gap-1 md:tw-opacity-0 group-hover:tw-opacity-100">
                      <button id="input807" data-testid="" type="button" class="tw-flex tw-items-center tw-overflow-hidden mod-button-transition tw-outline-none tw-shrink-0 tw-gap-x-2 tw-font-medium tw-whitespace-nowrap tw-select-none tw-justify-center tw-text-xs mod-global--border-radius tw-cursor-pointer mod-input--height-small tw-bg-primary" tabindex="0">
                        <div class="tw-absolute" style="display: none;"></div>
                        <svg class="svg-inline--fa fa-folder-plus fa-fw tw-text-current" role="img" aria-hidden="true"></svg>
                        <span class="sr-only" id="act-collection">Add to collection</span>
                      </button>
                    </div>
                  </div>
                  <div class="md:tw-absolute md:tw-bottom-0 md:tw-w-full tw-text-white">
                    <div class="tw-p-3 sm:tw-p-4 sm:tw-pb-3">
                      <div class="tw-flex tw-gap-1 tw-items-center">
                        <span class="tw-text-md tw-font-bold tw-line-clamp-2 tw-break-words sm:tw-line-clamp-1 sm:tw-break-all tw-z-1" id="card-title">GG Money Trucks and Trailers</span>
                      </div>
                      <div class="tw-space-y-2 tw-mt-2">
                        <div class="tw-relative tw-w-full tw-flex tw-items-center tw-justify-between">
                          <a href="/g/snowrunner/u/gaskellgames" class="mod-button-transition tw-space-x-1 tw-truncate tw-font-medium tw-text-xs tw-opacity-70" id="card-author">Gaskellgames</a>
                          <div class="tw-relative tw-hidden">
                            <div class="tw-flex tw-text-xs tw-items-center tw-space-x-1 tw-opacity-70">
                              <svg class="svg-inline--fa fa-sync-alt fa-xs" role="img" aria-hidden="true"></svg>
                              <span>2024年3月29日</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                    <div class="tw-px-3 tw-mt-auto lg:tw-px-4 tw-pb-3 lg:tw-pb-4">
                      <div class="tw-text-xs tw-flex tw-items-center mod-button-transition">
                        <div class="tw-flex tw-space-x-2 xl:tw-space-x-4 tw-pr-2">
                          <div class="tw-relative">
                            <div class="tw-flex tw-items-center tw-gap-x-1 tw-opacity-50 tw-text-xs">
                              <span class="sr-only" id="stat-1">Total downloads 9.5M</span>
                              <svg class="svg-inline--fa fa-cloud-download-alt" role="img" aria-hidden="true"></svg>
                              <span class="tw-whitespace-nowrap" id="stat-1-value">9.5M</span>
                            </div>
                          </div>
                          <div class="tw-relative tw-hidden xs:tw-block">
                            <div class="tw-flex tw-items-center tw-gap-x-1 tw-opacity-50 tw-text-xs">
                              <span class="sr-only" id="stat-2">Filesize 8.44 MB</span>
                              <svg class="svg-inline--fa fa-database" role="img" aria-hidden="true"></svg>
                              <span class="tw-whitespace-nowrap">8.44 MB</span>
                            </div>
                          </div>
                          <div class="tw-relative">
                            <div class="tw-flex tw-items-center tw-gap-x-1 tw-opacity-50 tw-text-xs">
                              <span class="sr-only" id="stat-3">Today's downloads 2K</span>
                              <svg class="svg-inline--fa fa-download" role="img" aria-hidden="true"></svg>
                              <span class="tw-whitespace-nowrap">2K</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                    <div class="tw-absolute tw-right-4 tw-w-fit tw-bottom-4">
                      <div class="tw-flex tw-items-center tw-flex-col tw-w-full mod-text-theme">
                        <div class="tw-w-full">
                          <button id="input834" data-testid="" type="button" class="tw-flex tw-items-center tw-overflow-hidden mod-button-transition tw-text-sm mod-input--height-large tw-transform" tabindex="0">
                            <div class="tw-absolute" style="display: none;"></div>
                            <span class="tw-transform tw-transition-transform tw-translate-x-0" id="act-subscribe">Subscribe</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </a>
            </div>
          </div>
        </div></div></div></div>
      </div>
    </div>
    <div class="tw-flex tw-gap-x-4">
      <div class="tw-shrink-0 tw-w-full">
        <div class="tw-relative tw-group mod-border-theme-3 tw-border-2">
          <a href="/g/snowrunner/m/subscribe" class="mod-button-transition tw-flex tw-flex-col" id="card-2">
            <div class="tw-p-3"><div class="tw-flex tw-gap-1">
              <span class="tw-text-md tw-font-bold tw-line-clamp-2 tw-break-words" id="title-subscribe">Subscribe</span>
            </div></div>
            <div class="tw-px-3"><div class="tw-flex">
              <span class="sr-only" id="stat-4">Total downloads 2.4M</span><span class="tw-whitespace-nowrap">2.4M</span>
            </div></div>
            <div class="tw-absolute"><button type="button" class="tw-flex"><span class="sr-only" id="act-collection-2">Add to collection</span></button></div>
            <div class="tw-w-full"><button type="button" class="tw-flex"><span class="tw-transform" id="act-subscribe-2">Subscribe</span></button></div>
          </a>
        </div>
      </div>
      <div class="tw-shrink-0 tw-w-full">
        <div class="tw-relative tw-group mod-border-theme-3 tw-border-2">
          <a href="/g/snowrunner/m/collections" class="mod-button-transition tw-flex tw-flex-col" id="card-3">
            <div class="tw-p-3"><div class="tw-flex tw-gap-1">
              <span class="tw-text-md tw-font-bold tw-line-clamp-2 tw-break-words" id="title-collections">Collections</span>
            </div></div>
            <div class="tw-w-full"><button type="button" class="tw-flex"><span class="tw-transform" id="act-subscribed">Subscribed</span></button></div>
          </a>
        </div>
      </div>
      <div class="tw-shrink-0 tw-w-full">
        <div class="tw-relative tw-group mod-border-theme-3 tw-border-2">
          <a href="/g/snowrunner/m/total-downloads" class="mod-button-transition tw-flex tw-flex-col" id="card-4">
            <div class="tw-p-3"><div class="tw-flex tw-gap-1">
              <span class="tw-text-md tw-font-bold tw-line-clamp-2 tw-break-words" id="title-stat">Total downloads 9.5M</span>
            </div></div>
            <div class="tw-px-3"><div class="tw-flex">
              <span class="sr-only" id="stat-5">Filesize 1.2 MB</span><span class="tw-whitespace-nowrap">1.2 MB</span>
            </div></div>
            <div class="tw-w-full"><button type="button" class="tw-flex"><span class="tw-transform" id="act-subscribe-3">Subscribe</span></button></div>
          </a>
        </div>
      </div>
    </div>
    <button>Previous</button><button>Next</button>
  </main>
  <div id="cookie"><span id="ck1">Manage your settings</span><button id="ck2">Essential Only</button><button id="ck3">Allow All</button></div>
</body></html>`;

/* ---------------- 夹具：模组详情页 ---------------- */
const MI_MOD_HTML = `<!DOCTYPE html><html><body>
  <main>
    <nav><a>SnowRunner</a><a>Mods</a></nav>
    <h1>Cosmetic Restriction Remover</h1>
    <div><button>Add to collection</button><button>Share</button><button>Report</button></div>
    <nav><a>Description</a><a>Discussion</a><a>410</a><a>Dependencies</a></nav>
    <div class="mod-content mod-view-text" id="desc"><p id="desc-p">Removes the flags that prevent the game from allowing the player to apply the default weapon framework. Subscribe if you like it. Share with friends.</p></div>
    <aside>
      <div>Subscribe</div>
      <div>Overwhelmingly Positive</div>
      <div>Total downloads</div><div>837,462</div>
      <div>Today's downloads</div><div>4,925</div>
      <div>Subscribers</div><div>88,268</div>
      <div>Last updated</div><div>1d</div>
      <div>Date live</div><div>14 September 2021</div>
      <div>ID</div><div>1158356</div>
      <div>Copy mod ID</div>
      <div>TAGS</div><div>1.38</div><div>1.39</div>
    </aside>
  </main>
</body></html>`;

/* ---------------- 夹具：官网首页 https://mod.io/（含页尾独立 CTA 推广块） ----------------
 * 页尾块是 <main> 的直接子：p.mod-h2 + p.mod-text-p-h6 + 按钮行（button + a[href="/contact"]）。
 * 首屏 hero 是另一个 div（mod-homepage-width tw-relative），里面也有同文案 CTA —— 不可隐藏。
 * 另外两个近邻反例：同结构但没有 demo 文案、有文案但缺 tw-text-center 类。
 */
const MI_HOME_HTML = `<!DOCTYPE html><html><body>
  <nav id="nav"><a>Product</a><a>Studios</a><a>Company</a><a>Open game portal</a><a id="nav-contact" href="/contact">Contact</a></nav>
  <main>
    <div class="mod-homepage-width tw-relative tw-pt-[6.5rem] lg:tw-pt-60 lg:tw-pb-20" id="hero">
      <h1 id="hero-h1">Enable, Create, Play.</h1>
      <p>mod.io provides a trusted solution for the delivery of user generated content &amp; mods in-game on PC, Console, Mobile &amp; VR</p>
      <div class="tw-flex tw-gap-x-5">
        <button type="button" class="tw-flex tw-bg-primary" id="hero-get-started"><span class="tw-transform">Get started</span></button>
        <a class="mod-btn mod-btn-secondary" href="/contact" id="hero-chat">Chat to our team</a>
      </div>
      <div>Ideate</div><div>Enable</div><div>Create</div><div>Play</div>
    </div>
    <div class="mod-homepage-width tw-text-center" id="home-cta">
      <p class="mod-h2 tw-max-w-lg tw-mx-auto tw-mb-4 sm:tw-mb-8">Let's unlock your game's community potential</p>
      <p class="mod-text-p-h6 tw-mb-4 sm:tw-mb-8">Want to know more about what we can do for your game or a demo?</p>
      <div class="tw-flex tw-flex-col tw-justify-center sm:tw-flex-row tw-gap-x-5 tw-gap-y-3">
        <button type="button" class="tw-flex tw-bg-primary" id="cta-get-started"><span class="tw-transform">Get started</span></button>
        <a class="mod-button-transition mod-btn mod-btn-secondary" href="/contact" id="cta-chat">Chat to our team</a>
      </div>
    </div>
    <div class="mod-homepage-width tw-text-center" id="near-miss-nocopy">
      <p class="mod-h2">Meet the team at GDC</p>
      <p class="mod-text-p-h6">Book a slot at our booth this year.</p>
      <div class="tw-flex"><button type="button" class="tw-flex"><span class="tw-transform">Get started</span></button><a href="/contact" id="near-miss-link">Chat to our team</a></div>
    </div>
    <div class="mod-homepage-width" id="near-miss-noclass">
      <p class="mod-h2">Let's unlock your game's community potential</p>
      <p class="mod-text-p-h6">Want to know more about what we can do for your game or a demo?</p>
      <div class="tw-flex"><button type="button" class="tw-flex"><span class="tw-transform">Get started</span></button><a href="/contact">Chat to our team</a></div>
    </div>
    <a href="/g/snowrunner/m/sr-gg-money-trucks-and-trailers" class="mod-button-transition tw-flex tw-flex-col" id="game-card">
      <div><div><span class="tw-text-md tw-font-bold tw-line-clamp-2 tw-break-words" id="game-card-title">GG Money Trucks and Trailers</span></div></div>
      <div><span class="sr-only" id="game-card-stat">Total downloads 9.5M</span><span class="tw-whitespace-nowrap">9.5M</span></div>
      <div><button type="button" class="tw-flex"><span class="tw-transform" id="game-card-subscribe">Subscribe</span></button></div>
    </a>
  </main>
  <div id="cookie"><span id="ck1">Manage your settings</span><button id="ck2">Essential Only</button><button id="ck3">Allow All</button></div>
  <footer id="footer"><a>About</a><a id="footer-contact" href="/contact">Contact</a></footer>
</body></html>`;

console.log('[jsdom · mod.io]');

test('门户列表页：固定 UI 与模板计数命中，句子正文不动', () => {
    const dom = boot(MI_GAMES_HTML, 'https://mod.io/g');
    const d = dom.window.document;
    const t = d.body.textContent;
    assert.ok(t.includes('游戏'), 'Games 未翻译');
    assert.ok(t.includes('356 款游戏'), 'Games shown 模板未翻译');
    assert.ok(t.includes('模组总数'), 'Total mods 未翻译');
    assert.ok(t.includes('总下载量'), 'Total dowloads（站点原文拼写）未翻译');
    assert.ok(t.includes('今日下载量'), "Today's downloads 未翻译");
    assert.ok(t.includes('平台：'), 'Platforms: 未翻译');
    assert.ok(t.includes('上线时间：'), 'Date live: 未翻译');
    assert.ok(t.includes('最近一天'), 'Last day 未翻译');
    assert.ok(t.includes('上一页') && t.includes('下一页'), 'Previous/Next 未翻译');
    assert.ok(t.includes('第 1 页'), 'Page N 模板未翻译');
    assert.strictEqual(d.querySelector('h5').textContent, '游戏', 'h5 Games 未翻译');
    assert.strictEqual(d.querySelector('#sentence').textContent,
        'Total mods and Total dowloads are shown for every game.',
        '句子正文里的同形词不得翻译');
    assert.ok(d.body.textContent.includes('Deep Rock Galactic'), '游戏名不得翻译');
    assert.ok(d.body.textContent.includes('Windows'), '平台品牌名保持原文');
    /* 筛选枚举只在真实 <select> 的 option 里翻：同样的短词出现在普通正文里必须原样 */
    assert.deepStrictEqual(['plain-all', 'plain-lastweek', 'plain-trending'].map(id => d.getElementById(id).textContent),
        ['All', 'Last week', 'Trending'], '普通正文里的筛选短词不得翻译');
    assert.deepStrictEqual([...d.getElementById('games-datelive').options].map(o => o.value),
        ['', '-1', 'Last day'], 'games 页 option value 被改写');
    assert.deepStrictEqual([...d.getElementById('games-datelive').options].map(o => o.textContent.trim()),
        ['全部', '全部', '最近一天'], 'games 页上线时间枚举未翻译');
    dom.window.close();
});

test('游戏页（实机卡片 DOM）：真实按钮与统计标签可达，标题/作者保持原文', () => {
    const dom = boot(MI_GAME_HTML, 'https://mod.io/g/snowrunner');
    const d = dom.window.document;
    const text = id => {
        const el = d.getElementById(id);
        assert.ok(el, '夹具缺少节点 ' + id);
        return el.textContent;
    };
    const t = d.body.textContent;
    for (const zh of ['精选', '模组', '合集', '指南', '关于与支持', '热门趋势']) {
        assert.ok(t.includes(zh), zh + ' 未翻译');
    }
    assert.strictEqual(d.querySelector('h1').textContent, 'SnowRunner', '游戏名（h1）不得翻译');
    /* 排序枚举只在真实 <select> 里翻；同样一个 Trending 落在普通正文里必须原样 */
    assert.deepStrictEqual([...d.getElementById('game-sort').options].map(o => o.textContent.trim()),
        ['热门趋势', '最近添加'], '游戏页排序枚举未翻译');
    assert.deepStrictEqual([...d.getElementById('game-sort').options].map(o => o.value),
        ['downloads_today', 'date_live'], '游戏页 option value 被改写');
    assert.strictEqual(text('game-plain-trending'), 'Trending', '普通正文里的 Trending 不得翻译');
    /* 实机控件：BUTTON > span.tw-transform / span.sr-only（v1.0.12 复验回归） */
    assert.strictEqual(text('act-subscribe'), '订阅', '卡片 Subscribe 未翻译');
    assert.strictEqual(text('act-collection'), '加入合集', '卡片 Add to collection 未翻译');
    assert.strictEqual(text('act-subscribed'), '已订阅', '卡片 Subscribed 未翻译');
    /* 统计标签：a11y 文本带标签+数值，数值原样保留；旁边的可见值节点不参与 */
    assert.strictEqual(text('stat-1'), '总下载量 9.5M', 'Total downloads 标签未翻译');
    assert.strictEqual(text('stat-2'), '文件大小 8.44 MB', 'Filesize 标签未翻译');
    assert.strictEqual(text('stat-3'), '今日下载量 2K', "Today's downloads 标签未翻译");
    assert.strictEqual(text('stat-4'), '总下载量 2.4M', '第二张卡片的统计标签未翻译');
    assert.strictEqual(text('stat-5'), '文件大小 1.2 MB', '第四张卡片的统计标签未翻译');
    assert.strictEqual(text('stat-1-value'), '9.5M', '可见数值节点不得改写');
    /* 卡片标题是用户文本：即使等于界面词条也必须保持原文 */
    assert.strictEqual(text('card-title'), 'GG Money Trucks and Trailers', '卡片标题不得翻译');
    assert.strictEqual(text('title-subscribe'), 'Subscribe', '标题恰好叫 Subscribe 时不得翻译');
    assert.strictEqual(text('title-collections'), 'Collections', '标题恰好叫 Collections 时不得翻译');
    assert.strictEqual(text('title-stat'), 'Total downloads 9.5M', '标题恰好是统计格式时不得翻译');
    /* 同一张卡片里的真实按钮仍然翻（保护是默认，控件放行） */
    assert.strictEqual(text('act-subscribe-2'), '订阅', '标题=Subscribe 的卡片按钮未翻译');
    assert.strictEqual(text('act-collection-2'), '加入合集', '标题=Subscribe 的卡片合集按钮未翻译');
    assert.strictEqual(text('act-subscribe-3'), '订阅', '标题=统计格式的卡片按钮未翻译');
    /* 作者（/u/ 链接，与标题同级的 UGC）保持原文 */
    assert.strictEqual(text('card-author'), 'Gaskellgames', '作者链接文字不得翻译');
    /* 顶栏与 Cookie 同意条 */
    assert.strictEqual(text('recent'), '最近', 'Recent 未翻译');
    assert.strictEqual(text('add'), '添加', 'Add 未翻译');
    assert.strictEqual(text('login'), '登录', 'Log in 未翻译');
    assert.strictEqual(text('ck1'), '管理你的设置', 'Manage your settings 未翻译');
    assert.strictEqual(text('ck2'), '仅必要项', 'Essential Only 未翻译');
    assert.strictEqual(text('ck3'), '全部允许', 'Allow All 未翻译');
    dom.window.close();
});

test('游戏页：关闭开关逐字还原（标题/作者/统计/按钮），再次开启复原', () => {
    const dom = boot(MI_GAME_HTML, 'https://mod.io/g/snowrunner');
    const d = dom.window.document;
    const api = dom.window.__MODS_ZH__;
    const text = id => d.getElementById(id).textContent;
    assert.ok(d.body.textContent.includes('精选'), '开启时应有译文');
    api.setEnabled(false);
    assert.strictEqual(text('act-subscribe'), 'Subscribe', '关闭后按钮未还原');
    assert.strictEqual(text('act-collection'), 'Add to collection', '关闭后合集按钮未还原');
    assert.strictEqual(text('act-subscribed'), 'Subscribed', '关闭后已订阅未还原');
    assert.strictEqual(text('stat-1'), 'Total downloads 9.5M', '关闭后统计标签未还原');
    assert.strictEqual(text('stat-3'), "Today's downloads 2K", '关闭后今日下载量未还原');
    assert.strictEqual(text('card-title'), 'GG Money Trucks and Trailers', '关闭后标题仍是原文');
    assert.strictEqual(text('card-author'), 'Gaskellgames', '关闭后作者仍是原文');
    for (const zh of ['精选', '指南', '关于与支持', '热门趋势', '文件大小', '已订阅', '加入合集', '订阅']) {
        assert.ok(!d.body.textContent.includes(zh), '关闭后仍残留译文：' + zh);
    }
    assert.strictEqual(d.querySelector('h1').textContent, 'SnowRunner', '还原后游戏名仍是原文');
    api.setEnabled(true);
    assert.strictEqual(text('act-subscribe'), '订阅', '再次开启未复原按钮');
    assert.strictEqual(text('stat-1'), '总下载量 9.5M', '再次开启未复原统计标签');
    assert.ok(d.body.textContent.includes('精选'), '再次开启未复原页型标签');
    dom.window.close();
});

test('模组页：标签、动作、侧栏元数据命中，描述正文与文件名级文本不动', () => {
    const dom = boot(MI_MOD_HTML, 'https://mod.io/g/snowrunner/m/cosmetic-restriction-remover');
    const d = dom.window.document;
    const t = d.body.textContent;
    for (const zh of ['描述', '讨论', '依赖项', '分享', '举报', '订阅者', '最后更新', '上线日期', '复制模组 ID', '标签', '好评如潮', '总下载量', '今日下载量']) {
        assert.ok(t.includes(zh), zh + ' 未翻译');
    }
    assert.strictEqual(d.getElementById('desc-p').textContent,
        'Removes the flags that prevent the game from allowing the player to apply the default weapon framework. ' +
        'Subscribe if you like it. Share with friends.',
        '描述正文里的 Subscribe / Share 不得翻译');
    assert.strictEqual(d.querySelector('h1').textContent, 'Cosmetic Restriction Remover', '模组名不得翻译');
    assert.ok(t.includes('1158356'), '模组 ID 原样保留');
    dom.window.close();
});

test('官网首页：营销站固定 UI 命中，正文段落不动；卡片与页尾块不参与汉化改名', () => {
    const dom = boot(MI_HOME_HTML, 'https://mod.io/');
    const d = dom.window.document;
    const t = d.body.textContent;
    for (const zh of ['产品', '工作室', '公司', '打开游戏门户', '开始使用', '联系我们团队', '构思', '接入', '创作', '畅玩']) {
        assert.ok(t.includes(zh), zh + ' 未翻译');
    }
    assert.strictEqual(d.getElementById('hero-h1').textContent, '启用、创作、畅玩。', '主标题未翻译');
    /* 首页首屏那段固定营销说明（v1.0.13 起进词库，见 docs/evidence/modio-2026-12.md §8） */
    assert.ok(t.includes('mod.io 为 PC、主机、移动端与 VR 平台上的用户生成内容与游戏内模组提供可靠的分发方案'),
        '首页首屏固定长段应翻译');
    /* 卡片：标题/作者保持原文，真实按钮与统计标签翻 */
    assert.strictEqual(d.getElementById('game-card-title').textContent, 'GG Money Trucks and Trailers',
        '卡片标题不得翻译');
    assert.strictEqual(d.getElementById('game-card-subscribe').textContent, '订阅', '卡片 Subscribe 未翻译');
    assert.strictEqual(d.getElementById('game-card-stat').textContent, '总下载量 9.5M', '卡片统计标签未翻译');
    dom.window.close();
});

test('合集页经 alias 复用 game 词条', () => {
    const dom = boot(MI_GAME_HTML, 'https://mod.io/g/snowrunner/collections');
    const d = dom.window.document;
    const t = d.body.textContent;
    assert.ok(t.includes('精选'), '合集页未复用 game 词条（Featured）');
    assert.strictEqual(d.getElementById('act-collection').textContent, '加入合集', '合集页卡片按钮未复用 game 词条');
    dom.window.close();
});

test('非 HTML 页型（静态资源 / 接口 / 下载流）完全不启动', () => {
    for (const url of [
        'https://mod.io/static/js/index.8b182f6d01.js',
        'https://mod.io/api/games/drg/mods',
        'https://mod.io/download/12345.zip',
    ]) {
        const dom = boot(MI_GAMES_HTML, url);
        const d = dom.window.document;
        assert.strictEqual(d.querySelector('h5').textContent, 'Games', url + ' 不应启动汉化');
        assert.ok(d.body.textContent.includes('Total mods'), url + ' 不应翻译统计标签');
        assert.strictEqual(dom.window.__MODS_ZH__.page, 'asset', url + ' 页型应为 asset');
        dom.window.close();
    }
});

/* 异步用例：SPA 路由在 HTML ↔ 非 HTML 之间往返 */
async function testAsync(name, fn) {
    try {
        await fn();
        passed++;
        console.log('  ok   ' + name);
    } catch (e) {
        failures.push({ name, error: e });
        console.log('  FAIL ' + name + ' -> ' + e.message);
    }
}
const wait = ms => new Promise(r => setTimeout(r, ms));

await testAsync('SPA 离开 skip 页型再回到 HTML 页：观察器恢复，新节点继续翻译', async () => {
    const dom = boot(MI_GAME_HTML, 'https://mod.io/g/snowrunner');
    const d = dom.window.document;
    const api = dom.window.__MODS_ZH__;
    assert.ok(d.body.textContent.includes('精选'), '初始页应已翻译');
    /* 切到接口页型：引擎撤观察器并逐字还原 */
    dom.window.history.pushState({}, '', '/api/games/drg/mods');
    await wait(30);
    assert.strictEqual(api.page, 'asset', '切到 /api/ 后页型应为 asset');
    assert.ok(d.body.textContent.includes('Featured'), 'skip 页型应还原成原文');
    /* 回到 HTML 页型：观察器必须补挂，动态插入的节点继续被翻译 */
    dom.window.history.pushState({}, '', '/g/snowrunner');
    await wait(30);
    assert.ok(d.body.textContent.includes('精选'), '回到 HTML 页后未重新翻译');
    const btn = d.createElement('button');
    btn.textContent = 'Subscribe';
    d.querySelector('main').appendChild(btn);
    await wait(60);
    assert.strictEqual(btn.textContent, '订阅', '观察器未恢复，动态节点没有被翻译');
    dom.window.close();
});

/* ---------------- 夹具：docs.mod.io（Docusaurus） ---------------- */
const MI_DOCS_HTML = `<!DOCTYPE html><html><body>
  <a class="skipToContent_fXgn" id="skip" href="#__docusaurus_skipToContent_fallback">Skip to main content</a>
  <nav class="navbar"><a class="navbar__brand" href="/"><b class="navbar__title">Documentation</b></a>
    <button class="DocSearch DocSearch-Button" aria-label="Search (Control+k)" id="search"><span class="DocSearch-Button-Placeholder">Search</span></button></nav>
  <div class="docRoot_UBD9">
    <nav class="menu thin-scrollbar menu_SIkG" id="docs-menu">
      <ul class="menu__list">
        <li><a class="menu__link menu__link--sublist" id="m-overview">Overview</a></li>
        <li><a class="menu__link" id="m-welcome">Welcome</a></li>
        <li><a class="menu__link" id="m-auth">Authentication</a></li>
        <li><a class="menu__link" id="m-collections">Collections</a></li>
        <li><a class="menu__link" id="m-deps">Dependencies</a></li>
        <li><a class="menu__link" id="m-metrics">Metrics</a></li>
      </ul>
    </nav>
    <div class="tocCollapsible_ETCw theme-doc-toc-mobile"><button class="clean-btn tocCollapsibleButton_TO0P" id="toc">On this page</button></div>
    <article><div class="theme-doc-markdown markdown" id="doc-body"><h1>Welcome</h1><p>Overview of the mod.io API. Support is available.</p></div>
      <a class="theme-edit-this-page" id="edit" href="https://github.com/modio/docs"><svg class="iconEdit_Z9Sw"></svg>Edit this page</a>
    </article>
    <button class="clean-btn theme-back-to-top-button backToTopButton_sjWU" aria-label="Scroll back to top" id="top"></button>
    <nav class="pagination-nav docusaurus-mt-lg" id="pager"><a class="pagination-nav__link pagination-nav__link--prev" href="/prev"><div class="pagination-nav__label">Previous</div></a><a class="pagination-nav__link pagination-nav__link--next" href="/next"><div class="pagination-nav__label">Next</div></a></nav>
  </div>
</body></html>`;

console.log('[jsdom · mod.io 文档站与 UGC 保护]');

test('docs.mod.io：侧栏/工具条固定 UI 中文化，文档正文与代码不动', () => {
    const dom = boot(MI_DOCS_HTML, 'https://docs.mod.io/');
    const d = dom.window.document;
    assert.strictEqual(dom.window.__MODS_ZH__.page, 'docs', '文档站页型应为 docs');
    assert.strictEqual(d.getElementById('skip').textContent, '跳到主要内容', 'Skip to main content 未翻译');
    assert.strictEqual(d.getElementById('m-overview').textContent, '概览', '侧栏 Overview 未翻译');
    assert.strictEqual(d.getElementById('m-welcome').textContent, '欢迎', '侧栏 Welcome 未翻译');
    assert.strictEqual(d.getElementById('m-auth').textContent, '身份验证', '侧栏 Authentication 未翻译');
    assert.strictEqual(d.getElementById('m-collections').textContent, '合集', '侧栏 Collections 未翻译');
    assert.strictEqual(d.getElementById('m-deps').textContent, '依赖项', '侧栏 Dependencies 未翻译');
    assert.strictEqual(d.getElementById('m-metrics').textContent, '指标', '侧栏 Metrics 未翻译');
    assert.strictEqual(d.getElementById('toc').textContent, '本页内容', 'On this page 未翻译');
    assert.strictEqual(d.getElementById('edit').textContent, '编辑本页', 'Edit this page 未翻译');
    assert.strictEqual(d.getElementById('edit').getAttribute('href'), 'https://github.com/modio/docs', '编辑链接 href 不得改动');
    assert.strictEqual(d.getElementById('top').getAttribute('aria-label'), '回到顶部', 'Scroll back to top 未翻译');
    assert.strictEqual(d.getElementById('search').getAttribute('aria-label'), '搜索（Ctrl+K）', '搜索按钮 aria-label 未翻译');
    assert.strictEqual(d.getElementById('pager').textContent, '上一页下一页', '分页导航未翻译');
    /* 文档正文（.theme-doc-markdown）不在任何规则里：标题与正文一个字节都不动 */
    assert.strictEqual(d.getElementById('doc-body').textContent,
        'WelcomeOverview of the mod.io API. Support is available.',
        '文档正文不得翻译');
    dom.window.close();
});

test('docs.mod.io 静态资源与搜索索引不启动引擎', () => {
    for (const url of ['https://docs.mod.io/assets/js/main.js', 'https://docs.mod.io/search-index/docusaurus.json']) {
        const dom = boot(MI_DOCS_HTML, url);
        assert.strictEqual(dom.window.__MODS_ZH__.page, 'asset', url + ' 应为 asset');
        assert.ok(dom.window.document.body.textContent.includes('Skip to main content'), url + ' 不应翻译');
        dom.window.close();
    }
});

test('UGC 保护：正文恰好一个词、卡片锚点里的裸文字、用户链接、code 与 input 都不动', () => {
    const html = `<!DOCTYPE html><html><body>
      <main>
        <h1>Mod title</h1>
        <div class="mod-content mod-view-text" id="body1">Share</div>
        <div class="mod-content mod-view-text tw-whitespace-pre-line" id="body2">Subscribe</div>
        <!-- 实机卡片锚点：默认整棵保护；只有真实 button / span.sr-only 放行 -->
        <a href="/g/snowrunner/m/collections" id="mod-link">
          <span class="tw-text-md tw-font-bold tw-line-clamp-2 tw-break-words" id="mod-link-title">Subscribe</span>
          <span id="mod-link-text">Add to collection</span>
          <button type="button" id="mod-link-button"><span class="tw-transform" id="mod-link-act">Subscribe</span></button>
        </a>
        <a href="/g/snowrunner/u/share" id="user-link">Share</a>
        <code>Subscribe</code>
        <input id="input" value="Share">
        <button id="real-share">Share</button>
      </main>
    </body></html>`;
    const dom = boot(html, 'https://mod.io/g/snowrunner/m/cosmetic-restriction-remover');
    const d = dom.window.document;
    assert.strictEqual(d.getElementById('body1').textContent, 'Share', '描述正文恰好一个词不得翻译');
    assert.strictEqual(d.getElementById('body2').textContent, 'Subscribe', '评论/正文块恰好一个词不得翻译');
    /* 卡片锚点：标题与裸文字保护，真实按钮放行 */
    assert.strictEqual(d.getElementById('mod-link-title').textContent, 'Subscribe', '卡片标题不得翻译');
    assert.strictEqual(d.getElementById('mod-link-text').textContent, 'Add to collection', '卡片里的非控件裸文字不得翻译');
    assert.strictEqual(d.getElementById('mod-link-act').textContent, '订阅', '卡片真实按钮未翻译');
    assert.strictEqual(d.getElementById('user-link').textContent, 'Share', '用户链接文字不得翻译');
    assert.strictEqual(d.querySelector('code').textContent, 'Subscribe', 'code 内容不得翻译');
    assert.strictEqual(d.getElementById('input').getAttribute('value'), 'Share', 'input value 不得改写');
    assert.strictEqual(d.getElementById('real-share').textContent, '分享', '真正的动作按钮仍要翻译');
    dom.window.close();
});

console.log('[jsdom · mod.io 广告净化（页尾独立 CTA 推广块）]');

test('官网页尾 CTA 推广块：结构+文案+落点三重判定通过才隐藏，近邻反例不动', () => {
    const dom = boot(MI_HOME_HTML, 'https://mod.io/');
    const d = dom.window.document;
    const api = dom.window.__MODS_ZH__;
    const ads = api.ads();
    assert.strictEqual(ads.ads, 'on', 'mod.io 广告净化应为 on：' + JSON.stringify(ads));
    assert.ok(ads.marked >= 1, '应至少标记页尾 CTA 一块：' + JSON.stringify(ads));
    /* 命中的整块被标记，CSS 规则存在（display:none） */
    assert.strictEqual(d.getElementById('home-cta').getAttribute('data-modszh-cleanup'), 'ad', '页尾 CTA 未标记');
    const css = d.querySelector('style#mods-zh-cleanup').textContent;
    assert.ok(/\[data-modszh-cleanup="ad"\]\{[^}]*display:none/.test(css), '缺少隐藏标记节点的样式规则');
    assert.ok(!/mod-homepage-width/.test(css), '样式表不应出现宽泛的整页选择器');
    /* 不误伤：首屏 hero（含同文案 CTA）、导航/页脚联系入口、Cookie 选择、游戏卡、近邻反例 */
    for (const id of ['hero', 'hero-h1', 'hero-get-started', 'hero-chat', 'nav-contact', 'footer-contact',
        'cookie', 'ck2', 'ck3', 'game-card', 'game-card-subscribe', 'near-miss-nocopy', 'near-miss-noclass']) {
        const el = d.getElementById(id);
        assert.ok(el, '夹具缺少节点 ' + id);
        assert.strictEqual(el.hasAttribute('data-modszh-cleanup'), false, id + ' 被误伤');
    }
    /* 关闭：标记属性与样式表都撤掉，块内文字原样保留（节点不删） */
    api.setCleanupEnabled(false);
    assert.strictEqual(d.getElementById('home-cta').hasAttribute('data-modszh-cleanup'), false, '关闭后仍有标记');
    assert.strictEqual(d.querySelector('style#mods-zh-cleanup'), null, '关闭后样式表未移除');
    /* 块内文案此时已是译文（汉化开关仍开）：只要求问句存在、节点一个都没少，
     * 且净化关掉后仍能被「再开」重新判定（见下面的双态用例）。 */
    assert.ok(d.getElementById('home-cta').textContent.includes('想进一步了解我们能为你的游戏做些什么，或者看看演示吗？'),
        '关闭净化后块内文案被改动');
    assert.strictEqual(api.ads().ads, 'off');
    /* 再开：重新标记（可逆） */
    api.setCleanupEnabled(true);
    assert.strictEqual(d.getElementById('home-cta').getAttribute('data-modszh-cleanup'), 'ad', '再次开启未重新标记');
    dom.window.close();
});

test('非官网页：没有 CTA 推广块就不标记；检测兼容仍如实 unsupported', () => {
    const dom = boot(MI_GAME_HTML, 'https://mod.io/g/snowrunner');
    const api = dom.window.__MODS_ZH__;
    const ads = api.ads();
    assert.strictEqual(ads.ads, 'on', '规则表存在即 on（本站有已取证规则）');
    assert.strictEqual(ads.marked, 0, '游戏页不应标记任何节点');
    assert.strictEqual(dom.window.document.querySelectorAll('[data-modszh-cleanup]').length, 0);
    const det = api.detect();
    assert.strictEqual(det.detect, 'unsupported', 'mod.io 没有已取证的检测 writer，必须如实 unsupported：' +
        JSON.stringify(det));
    dom.window.close();
});

console.log('[jsdom · mod.io 深度汉化（v1.0.13 实机组件）]');

/* ---------------- 夹具：官网首页的固定段落 / 特性列表 / 分步 / 统计 / 案例 ----------------
 * 结构逐自 2026-12 未登录 Chromium 的真实首页 DOM（`bsk get-html` 后按节点整理）：
 *   · 首屏说明与四条特性是 <p>/<li> 单个文本节点；
 *   · 几个大标题被站点用 <br> 拆成两个文本节点，工具包标题还把 all 放在 <i> 里、
 *     CREATE 段说明把 your 放在 <b> 里 —— 夹具保留这些拆分，词条必须按片段命中；
 *   · 统计条的数字在 <p class="tw-font-bold tw-text-5xl">，标签在紧跟的 <p class="tw-opacity-70 tw-uppercase">；
 *   · 变现段带内联 /contact 链接（链接前有前缀文本节点，链接后是单独的 " . " 节点）；
 *   · 案例卡标题是游戏名（UGC/品牌），说明句是站方文案；
 *   · 页脚有 Resources / Case studies / Legal 三个栏目标题；
 *   · 法律免责声明（商标句、© 行）属于法律文本，必须原样。
 * 所有英文原文都取自实机 DOM，不是简化伪结构。 */
const MI_HOME_DEEP_HTML = `<!DOCTYPE html><html><body>
  <header>
    <button type="button" id="hd-integrate"><span>Integrate a game</span></button>
    <button type="button" id="hd-bell"><span class="sr-only" id="hd-bell-text">You have unread notifications</span></button>
    <input id="hd-search" class="mod-placeholder-input" placeholder="Search games (Ctrl+K)">
  </header>
  <main>
    <div class="mod-homepage-width tw-relative tw-pt-[6.5rem]" id="hero">
      <p class="mod-h1" id="hero-title">Enable, Create, Play.</p>
      <p class="mod-text-p-h6 tw-max-w-[32.5rem]" id="hero-sub">mod.io provides a trusted solution for the delivery of user generated content &amp; mods in-game on PC, Console, Mobile &amp; VR</p>
      <ul id="hero-list"><li>White label integration in-game &amp; out</li><li>End-to-end content management</li><li>Live metrics &amp; insights dashboards</li><li>Premium UGC Monetization solutions</li></ul>
      <div class="tw-flex"><button type="button" id="hero-cta"><span>Get started</span></button><a href="/contact" id="hero-contact">Chat to our team</a></div>
    </div>
    <section>
      <p class="mod-h2 tw-mx-auto" id="trusted-a">The trusted platform for top publishers and studios</p>
      <p class="mod-h2 mod-homepage-width">The trusted platform for <br> top publishers and studios </p>
      <p class="mod-h2 tw-text-center">Official mod &amp; UGC support in 4 simple steps</p>
      <div id="steps">
        <p class="tw-w-fit tw-text-md">ENABLE</p>
        <p class="tw-font-bold tw-text-lg">Ideate</p>
        <p class="tw-opacity-70">Share your UGC goals with us. Plan UGC into your roadmap. Forecast UGC impact on revenue</p>
        <p class="tw-font-bold tw-text-lg">Enable</p>
        <p class="tw-opacity-70">Address UGC loading in engine. Integrate mod.io SDK &amp; plugins. Confirm mod.io service tier</p>
        <p class="tw-font-bold tw-text-lg">Create</p>
        <p class="tw-opacity-70">Confirm &amp; endorse creation tools. Onboard &amp; activate creators. Launch your custom UGC portal</p>
        <p class="tw-font-bold tw-text-lg">Play</p>
        <p class="tw-opacity-70">Release UGC on all systems. Monitor engagement &amp; activity. Retain (90%↑) &amp; sell more (23%↑)</p>
      </div>
    </section>
    <section>
      <p class="mod-h2 tw-text-center">Cross-platform UGC on <br> all systems &amp; stores </p>
      <p class="mod-text-p-h6 tw-max-w-[700px]">The revolution isn't coming, it's already here. Be a UGC pioneer with mod.io.</p>
      <p class="mod-text-p-h6 tw-max-w-[700px]">No matter the size of studio or publisher, we offer the best-in-class solution for implementing UGC &amp; mods. From a no-lift web solution to a bespoke white-label experience, we have all angles covered.</p>
      <p class="tw-font-bold tw-text-lg">The total UGC &amp; mod toolkit for <i>all</i> games</p>
      <p class="tw-opacity-70">End to end content management, integrated in-game and out, powered by easy to use dashboards, SDKs, and plugins. Backed by bleeding edge features and moderation tools.</p>
      <p class="tw-font-bold tw-text-lg">The solution for all engines</p>
      <p class="tw-opacity-70">Whether you're using Unreal, Unity, or a custom engine, our plugins and SDKs have you covered. We make integration quick and easy.</p>
      <p class="tw-font-bold tw-text-lg">White Label</p>
      <p class="tw-opacity-70">Features including custom SSO and an Embedded UGC Hub on your site give you control over all touch points and branding.</p>
      <p class="tw-font-bold tw-text-lg">Modular In-Game UI</p>
      <p class="tw-opacity-70">Use our pre-built customizable modular in-game UIs for Unity and Unreal to easily showcase your community's creativity.</p>
      <p class="tw-font-bold tw-text-lg">Targeted releases &amp; moderation</p>
      <p class="tw-opacity-70">Per-platform Moderation allows for easy version control and targeted releases across PC, console, and mobile.</p>
      <p class="tw-text-2xl tw-mb-3">UGC Monetization Solutions</p>
      <p class="tw-font-bold tw-text-lg">A turnkey UGC monetization functionality</p>
      <p class="tw-opacity-70" id="monetize">Cross-platform &amp; secured premium UGC Marketplace, adaptable for any game; with a partner program, creator self onboard, customizable revenue share, and creator payouts. For more information, <a class="tw-space-x-1" href="/contact" id="monetize-link"> contact us </a> . </p>
    </section>
    <section>
      <p class="mod-h2 mod-homepage-width">The trusted platform for <br> top publishers and studios </p>
      <div id="stats">
        <p class="tw-font-bold tw-text-5xl">3.5B+</p><p class="tw-opacity-70 tw-uppercase">Downloads</p>
        <p class="tw-font-bold tw-text-5xl">41.5M+</p><p class="tw-opacity-70 tw-uppercase">Monthly active users</p>
        <p class="tw-font-bold tw-text-5xl">1.9M+</p><p class="tw-opacity-70 tw-uppercase">UGC creators</p>
        <p class="tw-font-bold tw-text-5xl">428</p><p class="tw-opacity-70 tw-uppercase">Live games</p>
      </div>
    </section>
    <section>
      <p class="tw-w-fit tw-text-md">CREATE</p>
      <p class="mod-h2 tw-text-center">Build and engage with your <br> community in a safe space </p>
      <p class="mod-text-p-h6 tw-max-w-[600px]">Drive sales and push retention with a content pipeline that never runs dry; focused on quality, safety, and <b>your</b> brand. </p>
      <p class="mod-h5 tw-mb-4">Powerful Moderation Tools</p>
      <p class="mod-text-p-md">All content passes through four levels of checks, giving you peace-of-mind that your community and brand are in safe hands.</p>
      <p class="mod-h5 tw-mb-4">Accessible Dashboards</p>
      <p class="mod-text-p-md">From community managers to devs and data analysts, our powerful and intuitive dashboards allow your team to easily get what they need. Safely share access using multiple permission tiers.</p>
      <p class="mod-h5 tw-mb-4">In-game discovery</p>
      <p class="mod-text-p-md">Make UGC available in-game, out of the box. Fully branded menus, console compliant, and memory efficient.</p>
      <p class="mod-h5 tw-mb-4">Community Engagement</p>
      <p class="mod-text-p-md">Run themed events and contests to engage top creators, providing a steady flow of content post-launch. Spotlight events and content to guide lulls in your marketing calendar.</p>
      <p class="mod-h5 tw-mb-4">Rules Engine Moderation</p>
      <p class="mod-text-p-md">Scalable, smart moderation that you control. Define automated rules and actions, and hook into AI or other external tools.</p>
      <p class="mod-h5 tw-mb-4">Advanced Metrics</p>
      <p class="mod-text-p-md">Measure the impact, health, acquisition and retention of your content. Highlight trends, identify top creators, and export actionable insights.</p>
      <p class="mod-h5 tw-mb-4">Insider Invite</p>
      <p class="mod-text-p-md">Give selected creators from your community Early Access to test and create before taking integration live, ensuring a wealth of content on day one.</p>
    </section>
    <section>
      <p class="tw-w-fit tw-text-md">PLAY</p>
      <p class="mod-h2 tw-text-center">Unlimited content: in-game &amp; out </p>
      <p class="mod-text-p-h6 tw-max-w-[600px]">Easily accessible UGC &amp; mods for all your players - in-game and on your website. Drive sales and keep your community invested. </p>
      <p class="mod-h5">Keep them coming back</p>
      <p class="mod-text-p-md">Provide content to drive longtail retention. Games live with mod.io for over two years have maintained daily concurrent user counts within 50% of their peak on average.</p>
      <p class="mod-h5">Feed your hungry community</p>
      <p class="mod-text-p-md">Everyone wants more content. Always. Providing in-game UGC &amp; mods, compared to a third-party source, increases the consumption of UGC by 1500%.</p>
      <p class="mod-h5">Give them what they want</p>
      <p class="mod-text-p-md">Alongside a built-in search engine and filtering, our algorithms automatically surface the highest quality content for your community. Use these insights into trending content to drive future development decisions or marketing strategy.</p>
      <p class="mod-h5">Lead the way on console</p>
      <p class="mod-text-p-md">Providing mods &amp; UGC to your console community is the natural evolution when it comes to content. Under 2% of games on console support UGC. Console communities on mod.io explore five times as much content as their PC counter-parts.</p>
    </section>
    <section>
      <p class="mod-h2 tw-max-w-[25rem]">Trusted and chosen by industry leaders</p>
      <p class="mod-h5 tw-mb-4" id="case-bg3">Baldur's Gate 3</p>
      <p class="mod-text-p-md tw-max-w-80">A critical success for official mod-support! How Baldur's Gate 3 mod support is built using mod.io white-label &amp; cross-platform solutions.</p>
      <p class="mod-h5 tw-mb-4" id="case-snow">SnowRunner</p>
      <p class="mod-text-p-md tw-max-w-80">How SnowRunner's cross-platform mod support contributed to a longer lifecycle, and increased player engagement &amp; conversion.</p>
      <p class="mod-h5 tw-mb-4" id="case-crypt">Crypt of the Necrodancer</p>
      <p class="mod-text-p-md tw-max-w-80">Brace Yourself Games &amp; Vortex Buffer pioneer work to bring cross-platform multiplayer mods, including scripting, from PC to consoles &amp; mobile phones.</p>
    </section>
    <div class="mod-homepage-width tw-text-center" id="home-cta">
      <p class="mod-h2 tw-max-w-lg tw-mx-auto tw-mb-4">Let's unlock your game's community potential</p>
      <p class="mod-text-p-h6 tw-mb-4">Want to know more about what we can do for your game or a demo?</p>
      <div class="tw-flex"><button type="button" id="cta-start"><span>Get started</span></button><a class="mod-btn mod-btn-secondary" href="/contact" id="cta-chat">Chat to our team</a></div>
    </div>
  </main>
  <footer>
    <h6>Resources</h6><a href="/documentation">Documentation</a>
    <h6>Case studies</h6><a href="/case-studies/baldurs-gate-3" id="foot-bg3">Baldur's Gate 3</a>
    <h6>Legal</h6><a href="/terms">Terms of Use</a>
    <p class="tw-text-xs tw-opacity-70" id="copyright"> © 2026 mod.io Pty Ltd </p>
    <p class="tw-text-xs tw-opacity-70" id="iso">ISO 27001 certified</p>
    <span class="tw-whitespace-pre-line tw-text-xs" id="trademark">"PlayStation Family Mark" is a registered trademark or trademark of Sony Interactive Entertainment Inc.
"Nintendo Switch" is a trademark of Nintendo.
 All trademarks are property of their respective owners.</span>
  </footer>
</body></html>`;

test('官网首页深度汉化：固定段落/特性列表/分步/统计/特性卡/案例说明逐条可达', () => {
    const dom = boot(MI_HOME_DEEP_HTML, 'https://mod.io/');
    const d = dom.window.document;
    const t = d.body.textContent;
    /* 每条 [英文原文, 期望中文片段]：中文片段出现即证明该词条在**运行期可达**（不是死词条） */
    const pairs = [
        ['mod.io provides a trusted solution', 'mod.io 为 PC、主机、移动端与 VR 平台上的用户生成内容与游戏内模组提供可靠的分发方案'],
        ['White label integration in-game & out', '游戏内外白标集成'],
        ['End-to-end content management', '端到端内容管理'],
        ['Live metrics & insights dashboards', '实时指标与洞察仪表盘'],
        ['Premium UGC Monetization solutions', '高级 UGC 变现方案'],
        ['Share your UGC goals with us.', '与我们分享你的 UGC 目标'],
        ['Address UGC loading in engine.', '在引擎内接入 UGC 加载'],
        ['Confirm & endorse creation tools.', '确认并认可创作工具'],
        ['Release UGC on all systems.', '在所有平台发布 UGC'],
        ['ENABLE', '接入'],
        ['Cross-platform UGC on', '跨平台 UGC'],
        ['all systems & stores', '覆盖所有平台与商店'],
        ["The revolution isn't coming", '变革已经到来'],
        ['No matter the size of studio or publisher', '无论工作室或发行商规模大小'],
        ['The total UGC & mod toolkit for', 'UGC 与模组工具包，覆盖'],
        ['End to end content management, integrated', '游戏内外一体化的端到端内容管理'],
        ['The solution for all engines', '适用于所有引擎的方案'],
        ["Whether you're using Unreal", '无论你使用 Unreal、Unity 还是自研引擎'],
        ['White Label', '白标'],
        ['Features including custom SSO', '自定义 SSO 与嵌入你站点的 UGC 中心'],
        ['Modular In-Game UI', '模块化游戏内界面'],
        ["Use our pre-built customizable", '轻松展示社区的创造力'],
        ['Targeted releases & moderation', '定向发布与审核'],
        ['Per-platform Moderation allows', '按平台分别审核'],
        ['UGC Monetization Solutions', 'UGC 变现方案'],
        ['A turnkey UGC monetization functionality', '开箱即用的 UGC 变现能力'],
        ['Cross-platform & secured premium UGC Marketplace', '跨平台、安全的高级 UGC 市场'],
        ['The trusted platform for', '顶级发行商与'],
        ['top publishers and studios', '工作室共同信赖的平台'],
        ['Monthly active users', '月活跃用户'],
        ['UGC creators', 'UGC 创作者'],
        ['Live games', '在线游戏'],
        ['Build and engage with your', '与你的社区在安全空间中'],
        ['community in a safe space', '共同构建与互动'],
        ['Drive sales and push retention', '以永不枯竭的内容管线拉动销量与留存'],
        ['brand.', '品牌。'],
        ['Powerful Moderation Tools', '强大的审核工具'],
        ['All content passes through four levels', '所有内容都要经过四层检查'],
        ['Accessible Dashboards', '易用的仪表盘'],
        ['From community managers to devs', '从社区经理到开发与数据分析人员'],
        ['In-game discovery', '游戏内内容发现'],
        ['Make UGC available in-game, out of the box.', '开箱即可在游戏内提供 UGC'],
        ['Community Engagement', '社区运营'],
        ['Run themed events and contests', '举办主题活动与赛事'],
        ['Rules Engine Moderation', '规则引擎审核'],
        ['Scalable, smart moderation', '由你掌控的可扩展智能审核'],
        ['Advanced Metrics', '进阶指标'],
        ['Measure the impact, health', '衡量内容的影响、健康度'],
        ['Insider Invite', '内测邀请'],
        ['Give selected creators from your community Early Access', '提前拿到访问权限进行测试与创作'],
        ['Unlimited content: in-game & out', '内容无限：游戏内与站外'],
        ['Easily accessible UGC & mods', '让所有玩家都能轻松获取 UGC 与模组'],
        ['Keep them coming back', '让玩家持续回归'],
        ['Provide content to drive longtail retention', '用内容驱动长尾留存'],
        ['Feed your hungry community', '满足渴望内容的社区'],
        ['Everyone wants more content', '每个人都想要更多内容'],
        ['Give them what they want', '给他们想要的'],
        ['Alongside a built-in search engine', '除内置搜索与筛选外'],
        ['Lead the way on console', '在主机平台抢占先机'],
        ['Providing mods & UGC to your console community', '为主机社区提供模组与 UGC'],
        ['Trusted and chosen by industry leaders', '行业领袖的选择与信赖'],
        ["A critical success for official mod-support!", "官方模组支持的口碑成功案例！Baldur's Gate 3"],
        ["How SnowRunner's cross-platform mod support", 'SnowRunner 的跨平台模组支持如何延长产品生命周期'],
        ['Brace Yourself Games & Vortex Buffer pioneer work', 'Brace Yourself Games 与 Vortex Buffer 的开创性工作'],
        ["Let's unlock your game's community potential", '释放你的游戏社区潜力'],
        ['Want to know more about what we can do for your game or a demo?', '想进一步了解我们能为你的游戏做些什么，或者看看演示吗？'],
        ['Resources', '资源'],
        ['Case studies', '案例研究'],
        ['Legal', '法律'],
        ['Integrate a game', '接入游戏'],
        ['You have unread notifications', '你有未读通知'],
        ['ISO 27001 certified', 'ISO 27001 认证'],
    ];
    for (const [en, zh] of pairs) {
        assert.ok(!t.includes(en), '英文原文仍可见（词条未命中）：' + en);
        assert.ok(t.includes(zh), '缺少译文：' + en + ' -> ' + zh);
    }
    /* 统计条数字与分步序号原样 */
    assert.ok(t.includes('3.5B+') && t.includes('41.5M+') && t.includes('1.9M+') && t.includes('428'), '统计数字被改写');
    assert.ok(t.includes('90%↑') && t.includes('23%↑') && t.includes('1500%') && t.includes('50%') && t.includes('2%'),
        '文案里的百分比被改写');
    /* 品牌与代号保持原文 */
    for (const brand of ['mod.io', 'Unreal', 'Unity', 'SDK', 'SSO', 'UGC', 'PC', 'VR', 'AI']) {
        assert.ok(t.includes(brand), '品牌/代号被翻译：' + brand);
    }
    dom.window.close();
});

test('官网首页：游戏名（UGC/品牌）、法律免责与版权行一个字节都不动', () => {
    const dom = boot(MI_HOME_DEEP_HTML, 'https://mod.io/');
    const d = dom.window.document;
    assert.strictEqual(d.getElementById('case-bg3').textContent, "Baldur's Gate 3", '案例卡游戏名不得翻译');
    assert.strictEqual(d.getElementById('case-snow').textContent, 'SnowRunner', '案例卡游戏名不得翻译');
    assert.strictEqual(d.getElementById('case-crypt').textContent, 'Crypt of the Necrodancer', '案例卡游戏名不得翻译');
    assert.strictEqual(d.getElementById('foot-bg3').textContent, "Baldur's Gate 3", '页脚案例链接文字不得翻译');
    assert.strictEqual(d.getElementById('copyright').textContent, ' © 2026 mod.io Pty Ltd ', '版权行不得改写');
    const tm = d.getElementById('trademark').textContent;
    assert.ok(tm.includes('"PlayStation Family Mark" is a registered trademark'), '商标声明（法律文本）不得翻译');
    assert.ok(tm.includes('"Nintendo Switch" is a trademark of Nintendo.'), '商标声明（法律文本）不得翻译');
    assert.ok(tm.includes('All trademarks are property of their respective owners.'), '商标声明（法律文本）不得翻译');
    /* 变现段：链接文字单独翻，链接 href 与句末标点节点原样 */
    assert.strictEqual(d.getElementById('monetize-link').textContent, ' 联系我们 ', '内联链接文字未翻译');
    assert.strictEqual(d.getElementById('monetize-link').getAttribute('href'), '/contact', '内联链接 href 被改动');
    assert.ok(d.getElementById('monetize').textContent.trimEnd().endsWith('.'), '句末标点节点被吞掉');
    dom.window.close();
});

test('官网首页：关闭汉化逐字还原（含 <br> 拆分标题与内联链接）', () => {
    const dom = boot(MI_HOME_DEEP_HTML, 'https://mod.io/');
    const d = dom.window.document;
    const api = dom.window.__MODS_ZH__;
    assert.ok(d.body.textContent.includes('跨平台 UGC'), '开启时应有译文');
    api.setEnabled(false);
    const t = d.body.textContent;
    assert.ok(t.includes('Cross-platform UGC on') && t.includes('all systems & stores'), '拆分标题未逐字还原');
    assert.ok(t.includes('The trusted platform for') && t.includes('top publishers and studios'), '信任段未逐字还原');
    assert.ok(t.includes('The total UGC & mod toolkit for') && t.includes('games'), '工具包标题未逐字还原');
    assert.ok(t.includes('Drive sales and push retention with a content pipeline'), 'CREATE 段说明未还原');
    assert.strictEqual(d.getElementById('monetize-link').textContent, ' contact us ', '内联链接文字未还原');
    assert.ok(t.includes('White label integration in-game & out'), '特性列表未还原');
    api.setEnabled(true);
    assert.ok(d.body.textContent.includes('跨平台 UGC'), '再次开启未复原');
    dom.window.close();
});

/* ---------------- 夹具：门户 / 游戏页的筛选条（实机三组原生 <select>） ----------------
 * 实机（2026-12）：
 *   <select class="…"><option value="">All</option><option value="Windows">Windows</option>…
 *   第二组 value="" 与 value="-1" 都是 All（站点自己的两个「全部」），随后是 Last day …
 *   第三组是排序：downloads_today(Trending) / date_live(Recently added) / date_updated(Last updated) /
 *   downloads_total(Most popular) / mods_count_total(Total mods) / name(Alphabetical)
 * 平台项全是品牌/系统名 —— 一个字节都不翻；option 的 value 与选中项也不动。 */
const MI_FILTERS_HTML = `<!DOCTYPE html><html><body>
  <header>
    <input id="search" class="mod-placeholder-input" placeholder="Search  (Ctrl+K)">
    <button id="bell"><span class="sr-only" id="bell-text">You have unread notifications</span></button>
  </header>
  <main>
    <h5>Games</h5>
    <div class="filters">
      <select id="platform" class="tw-flex tw-flex-1">
        <option value="">All</option><option value="Windows">Windows</option><option value="Mac">Mac</option>
        <option value="Linux">Linux</option><option value="Android">Android</option><option value="iOS">iOS</option>
        <option value="XBOX One">XBOX One</option><option value="XBOX Series X/S">XBOX Series X/S</option>
        <option value="PlayStation 4">PlayStation 4</option><option value="PlayStation 5">PlayStation 5</option>
        <option value="Nintendo Switch">Nintendo Switch</option><option value="Nintendo Switch 2">Nintendo Switch 2</option>
        <option value="Oculus">Oculus</option>
      </select>
      <select id="datelive" class="tw-flex tw-flex-1">
        <option value="">All</option><option value="-1">All</option><option value="Last day">Last day</option>
        <option value="Last week">Last week</option><option value="Last month">Last month</option>
        <option value="Last 3 months">Last 3 months</option><option value="Last year">Last year</option>
      </select>
      <select id="sort" class="tw-flex tw-flex-1">
        <option value="downloads_today">Trending</option><option value="date_live">Recently added</option>
        <option value="date_updated">Last updated</option><option value="downloads_total">Most popular</option>
        <option value="mods_count_total">Total mods</option><option value="name">Alphabetical</option>
      </select>
    </div>
    <div id="plain-enum-words">
      <p id="plain-enum-all">All</p><p id="plain-enum-week">Last week</p>
      <p id="plain-enum-sort">Alphabetical</p><p id="plain-enum-trending">Trending</p>
    </div>
  </main>
</body></html>`;

test('门户/游戏页筛选条：站方固定枚举中文化，平台品牌与 option value 原样', () => {
    const dom = boot(MI_FILTERS_HTML, 'https://mod.io/g');
    const d = dom.window.document;
    const texts = sel => Array.from(d.getElementById(sel).options).map(o => o.textContent.trim());
    const values = sel => Array.from(d.getElementById(sel).options).map(o => o.value);
    /* 上线时间 */
    assert.deepStrictEqual(texts('datelive'),
        ['全部', '全部', '最近一天', '最近一周', '最近一月', '最近三个月', '最近一年'], '上线时间枚举未翻译');
    assert.deepStrictEqual(values('datelive'), ['', '-1', 'Last day', 'Last week', 'Last month', 'Last 3 months', 'Last year'],
        'option value 被改写');
    /* 排序 */
    assert.deepStrictEqual(texts('sort'),
        ['热门趋势', '最近添加', '最后更新', '最受欢迎', '模组总数', '按名称排序'], '排序枚举未翻译');
    assert.deepStrictEqual(values('sort'),
        ['downloads_today', 'date_live', 'date_updated', 'downloads_total', 'mods_count_total', 'name'],
        '排序 option value 被改写');
    /* 平台：只有 All 是站方界面词，其余是品牌/系统名，逐项原样 */
    assert.deepStrictEqual(texts('platform'),
        ['全部', 'Windows', 'Mac', 'Linux', 'Android', 'iOS', 'XBOX One', 'XBOX Series X/S',
            'PlayStation 4', 'PlayStation 5', 'Nintendo Switch', 'Nintendo Switch 2', 'Oculus'],
        '平台枚举被误翻');
    /* 搜索框与读屏提示：placeholder/文本都翻 */
    assert.strictEqual(d.getElementById('search').getAttribute('placeholder'), '搜索（Ctrl+K）', '搜索占位符未翻译');
    /* 同样的短词出现在普通正文（非 <select>）里必须原样 —— 定域只在 option 上 */
    assert.deepStrictEqual(['plain-enum-all', 'plain-enum-week', 'plain-enum-sort', 'plain-enum-trending']
        .map(id => d.getElementById(id).textContent),
        ['All', 'Last week', 'Alphabetical', 'Trending'], '普通正文里的筛选短词不得翻译');
    assert.strictEqual(d.getElementById('bell-text').textContent, '你有未读通知', '通知读屏文本未翻译');
    dom.window.close();
});

/* ---------------- 夹具：游戏页卡片的社区自由标签 + 窄屏标签按钮 ----------------
 * 实机（/g/snowrunner）：卡片里的标签是 <button><p class="tw-line-clamp-1 …">Truck</p></button>，
 * 取值由社区自己维护（Truck / Car / 4x4 / Vehicle Tweak / Vehicle New …），不是站方枚举；
 * 同时窄屏标签页按钮是 <button><span class="sr-only">About and support</span></button>（站方固定 UI）。 */
const MI_GAME_TAGS_HTML = `<!DOCTYPE html><html><body>
  <main>
    <h1>SnowRunner</h1>
    <div class="tw-relative lg:tw-hidden"><button class="tw-flex" id="tabs-btn"><span class="sr-only" id="tabs-label">About and support</span></button></div>
    <a href="/g/snowrunner/m/sr-gg-money-trucks-and-trailers" id="card">
      <span class="tw-text-md tw-font-bold tw-line-clamp-2 tw-break-words" id="card-title">GG Money Trucks and Trailers</span>
      <div class="tw-space-y-2 tw-mt-2"><div class="tw-items-center tw-flex tw-space-x-2"><div class="tw-text-xs tw-flex tw-min-h-5">
        <div class="tw-relative tw-max-w-1/2"><button class="tw-w-full tw-py-1 tw-px-2"><p class="tw-line-clamp-1" id="tag-1">Truck</p></button></div>
        <div class="tw-relative tw-max-w-1/2"><button class="tw-w-full tw-py-1 tw-px-2"><p class="tw-line-clamp-1" id="tag-2">Car</p></button></div>
        <div class="tw-relative tw-max-w-1/2"><button class="tw-w-full tw-py-1 tw-px-2"><p class="tw-line-clamp-1" id="tag-3">4x4</p></button></div>
        <div class="tw-relative tw-max-w-1/2"><button class="tw-w-full tw-py-1 tw-px-2"><p class="tw-line-clamp-1" id="tag-4">Vehicle Tweak</p></button></div>
      </div></div></div>
      <button type="button"><span class="tw-transform" id="card-sub">Subscribe</span></button>
    </a>
  </main>
</body></html>`;

test('游戏页：社区自由标签（Truck/Car/4x4/Vehicle Tweak）保持原文，站方 About and support 照翻', () => {
    const dom = boot(MI_GAME_TAGS_HTML, 'https://mod.io/g/snowrunner');
    const d = dom.window.document;
    assert.strictEqual(d.getElementById('tag-1').textContent, 'Truck', '社区自由标签 Truck 被误翻');
    assert.strictEqual(d.getElementById('tag-2').textContent, 'Car', '社区自由标签 Car 被误翻');
    assert.strictEqual(d.getElementById('tag-3').textContent, '4x4', '社区自由标签 4x4 被误翻');
    assert.strictEqual(d.getElementById('tag-4').textContent, 'Vehicle Tweak', '社区自由标签 Vehicle Tweak 被误翻');
    assert.strictEqual(d.getElementById('card-title').textContent, 'GG Money Trucks and Trailers', '卡片标题不得翻译');
    assert.strictEqual(d.getElementById('card-sub').textContent, '订阅', '卡片真实按钮仍要翻译');
    assert.strictEqual(d.getElementById('tabs-label').textContent, '关于与支持', 'About and support 未翻译');
    dom.window.close();
});

test('docs.mod.io 侧栏平台项：Console/Mobile 翻译，PC/VR/API/SDK/引擎品牌保持原文', () => {
    const html = `<!DOCTYPE html><html><body>
      <nav class="menu thin-scrollbar menu_SIkG" id="docs-menu"><ul class="menu__list">
        <li><a class="menu__link" id="m-unreal">Unreal</a></li>
        <li><a class="menu__link" id="m-unity">Unity</a></li>
        <li><a class="menu__link" id="m-sdk">C++ SDK</a></li>
        <li><a class="menu__link" id="m-rest">REST API</a></li>
        <li><a class="menu__link" id="m-pc">PC</a></li>
        <li><a class="menu__link" id="m-console">Console</a></li>
        <li><a class="menu__link" id="m-vr">VR</a></li>
        <li><a class="menu__link" id="m-mobile">Mobile</a></li>
        <li><a class="menu__link" id="m-discord">Discord</a></li>
      </ul></nav>
    </body></html>`;
    const dom = boot(html, 'https://docs.mod.io/');
    const d = dom.window.document;
    assert.strictEqual(d.getElementById('m-console').textContent, '主机', 'Console 未翻译');
    assert.strictEqual(d.getElementById('m-mobile').textContent, '移动端', 'Mobile 未翻译');
    for (const [id, want] of [['m-unreal', 'Unreal'], ['m-unity', 'Unity'], ['m-sdk', 'C++ SDK'],
        ['m-rest', 'REST API'], ['m-pc', 'PC'], ['m-vr', 'VR'], ['m-discord', 'Discord']]) {
        assert.strictEqual(d.getElementById(id).textContent, want, '品牌/代号被翻译：' + want);
    }
    dom.window.close();
});

console.log('[jsdom · mod.io 页尾 CTA 双态（汉化开/关）]');

test('页尾 CTA 判定双态：汉化开启（块内已是中文）与关闭（英文原文）都能被净化命中', () => {
    /* ① 汉化开：块内文案已是译文，仍必须命中 */
    const on = boot(MI_HOME_DEEP_HTML, 'https://mod.io/');
    assert.ok(on.window.document.getElementById('home-cta').textContent.includes('想进一步了解'),
        '汉化开启后块内文案应已是译文');
    assert.strictEqual(on.window.document.getElementById('home-cta').getAttribute('data-modszh-cleanup'), 'ad',
        '汉化开启状态下 CTA 未被标记（判定只认英文？）');
    on.window.close();
    /* ② 汉化关：块内文案回到英文原文，净化重新判定仍必须命中 */
    const off = boot(MI_HOME_DEEP_HTML, 'https://mod.io/');
    const d = off.window.document;
    const api = off.window.__MODS_ZH__;
    api.setEnabled(false);
    assert.ok(d.getElementById('home-cta').textContent.includes('Want to know more about what we can do for your game or a demo?'),
        '关闭汉化后块内文案应回到英文');
    api.setCleanupEnabled(false);
    api.setCleanupEnabled(true);
    assert.strictEqual(d.getElementById('home-cta').getAttribute('data-modszh-cleanup'), 'ad',
        '英文原文状态下 CTA 未被标记');
    off.window.close();
});


console.log('[jsdom · mod.io 游戏内模组列表 /g/<game>/m]');

/* 实机 2026-12（独立干净 Chromium，https://mod.io/g/snowrunner/m，200）：
 * 顶栏三项锚点、平台折叠按钮读屏标签、区块标题 h6、原生筛选 select（真实 option value） */
const MI_INGAME_LIST_HTML = `<!DOCTYPE html><html><body>
  <header class="tw-flex">
    <a class="mod-button-transition tw-size-7 tw-group" href="#" title="mobile menu trigger" id="mobile-menu"><svg></svg></a>
    <a class="mod-button-transition tw-group" href="/g" id="nav-games"><svg></svg>Browse games</a>
    <a class="mod-button-transition tw-group" href="/library" id="nav-library"><svg></svg>My library</a>
    <a class="mod-button-transition tw-group" href="/content" id="nav-content"><svg></svg>My content</a>
    <button class="tw-cursor-default" aria-expanded="false" aria-label="3 more platforms" id="more-platforms">+3</button>
  </header>
  <main>
    <div class="filters">
      <select id="datelive">
        <option value="all">All</option><option value="today">Today</option><option value="last_week">Last week</option>
        <option value="last_month">Last month</option><option value="last_3_months">Last 3 months</option>
        <option value="last_year">Last year</option>
      </select>
      <select id="sort">
        <option value="downloads_today">Trending</option><option value="date_live">Recently added</option>
        <option value="date_updated">Last updated</option><option value="downloads_total">Most popular</option>
        <option value="subscribers_total">Most subscribers</option>
        <option value="ratings_weighted_aggregate">Highest rated</option>
        <option value="name">Alphabetical</option>
      </select>
    </div>
    <div class="sections">
      <a href="/g/snowrunner/m?sort=trending"><h6 class="tw-text-h6 tw-font-bold" id="sec-trending">Trending</h6></a>
      <a href="/g/snowrunner/m?sort=recent"><h6 class="tw-text-h6 tw-font-bold" id="sec-recent">Recently added</h6></a>
      <a href="/g/snowrunner/m?sort=top"><h6 class="tw-text-h6 tw-font-bold" id="sec-top">Top rated</h6></a>
      <a href="/g/snowrunner/m?sort=popular"><h6 class="tw-text-h6 tw-font-bold" id="sec-popular">Most popular</h6></a>
      <a href="/g/snowrunner/m?sort=updated"><h6 class="tw-text-h6 tw-font-bold" id="sec-updated">Last updated</h6></a>
    </div>
    <a href="/g/snowrunner/m/some-mod" id="mod-card"><span id="mod-title">Trending</span></a>
    <a href="/g/snowrunner/u/someone" id="mod-author">Recently added</a>
    <p id="plain-top">Top rated</p>
  </main>
</body></html>`;

test('游戏内模组列表页：顶栏/读屏标签/区块标题/原生筛选中文化，option value 与 UGC 原样', () => {
    const dom = boot(MI_INGAME_LIST_HTML, 'https://mod.io/g/snowrunner/m');
    const d = dom.window.document;
    const texts = sel => Array.from(d.getElementById(sel).options).map(o => o.textContent.trim());
    const values = sel => Array.from(d.getElementById(sel).options).map(o => o.value);
    /* 上线时间：实机取值 All / Today / Last week / Last month / Last 3 months / Last year */
    assert.deepStrictEqual(texts('datelive'),
        ['全部', '今天', '最近一周', '最近一月', '最近三个月', '最近一年'], '上线时间枚举未翻译');
    assert.deepStrictEqual(values('datelive'),
        ['all', 'today', 'last_week', 'last_month', 'last_3_months', 'last_year'], 'option value 被改写');
    /* 排序：实机取值 downloads_today / date_live / date_updated / downloads_total /
     * subscribers_total / ratings_weighted_aggregate / name */
    assert.deepStrictEqual(texts('sort'),
        ['热门趋势', '最近添加', '最后更新', '最受欢迎', '订阅最多', '评分最高', '按名称排序'], '排序枚举未翻译');
    assert.deepStrictEqual(values('sort'),
        ['downloads_today', 'date_live', 'date_updated', 'downloads_total', 'subscribers_total',
            'ratings_weighted_aggregate', 'name'], '排序 option value 被改写');
    /* 顶栏三项 */
    assert.strictEqual(d.getElementById('nav-games').textContent.trim(), '浏览游戏', 'Browse games 未翻译');
    assert.strictEqual(d.getElementById('nav-library').textContent.trim(), '我的库', 'My library 未翻译');
    assert.strictEqual(d.getElementById('nav-content').textContent.trim(), '我的内容', 'My content 未翻译');
    assert.strictEqual(d.getElementById('nav-games').getAttribute('href'), '/g', '导航 href 被改写');
    /* 平台折叠按钮：数字保留 */
    assert.strictEqual(d.getElementById('more-platforms').getAttribute('aria-label'), '还有 3 个平台',
        '3 more platforms 未翻译或数字丢失');
    /* 移动菜单 title */
    assert.strictEqual(d.getElementById('mobile-menu').getAttribute('title'), '打开移动端菜单',
        'mobile menu trigger 未翻译');
    assert.strictEqual(d.getElementById('mobile-menu').getAttribute('href'), '#', '移动菜单 href 被改写');
    /* 区块标题 */
    for (const [id, want] of [['sec-trending', '热门趋势'], ['sec-recent', '最近添加'], ['sec-top', '评分最高'],
        ['sec-popular', '最受欢迎'], ['sec-updated', '最后更新']]) {
        assert.strictEqual(d.getElementById(id).textContent, want, id + ' 未翻译');
    }
    /* UGC 与普通正文：模组卡片标题/作者、正文里的同名单词原样 */
    assert.strictEqual(d.getElementById('mod-title').textContent, 'Trending', '模组卡片标题属 UGC，不得翻译');
    assert.strictEqual(d.getElementById('mod-author').textContent, 'Recently added', '作者链接属 UGC，不得翻译');
    assert.strictEqual(d.getElementById('plain-top').textContent, 'Top rated', '正文里的同名单词不得翻译');
    dom.window.close();
});
console.log('[jsdom · mod.io v1.0.15 实页补采：计数 / 筛选面板 / 悬停气泡 / 徽标 / Add 菜单 / 抽屉]');

/* 实机 2026-12 独立干净 Chromium：https://mod.io/g/drg/m（未登录取页）+ 登录态实点
 * （Add 菜单、统计悬停气泡、聊天抽屉）。下面的类名与层次按实机 DOM 抄写，
 * 只去掉动画长尾类与内联 SVG 的 path 数据；文案逐字来自实页。 */
const MI_LIST_V115_HTML = `<!DOCTYPE html><html><body>
  <header class="tw-flex">
    <a class="mod-button-transition tw-group" href="/g" id="nav-games"><svg></svg>Browse games</a>
    <button class="tw-cursor-default" id="add-trigger" aria-expanded="false">Add</button>
  </header>
  <!-- Add 菜单：body 直属浮层（登录态实点），三个按钮都是真实 <button>，没有 role -->
  <div class="tw-fixed tw-flex tw-flex-col tw-text-left tw-bg-dark-1 mod-global--border-radius tw-shadow-lg tw-z-40" id="add-menu">
    <button class="mod-btn tw-text-white" id="add-mod">Mod</button>
    <button class="mod-btn tw-text-white" id="add-guide">Guide</button>
    <button class="mod-btn tw-text-white" id="add-collection">Collection</button>
  </div>
  <!-- 聊天抽屉：role=menu 浮层（实点 DOM：tw-fixed tw-bg-dark-3 mod-util-scrollbar + tw-z-22） -->
  <div role="menu" class="tw-fixed tw-bg-dark-3 mod-util-scrollbar tw-z-22" id="chat-drawer">
    <div class="mod-text-theme">
      <div class="tw-h-14 tw-flex tw-justify-between">
        <h6 class="tw-font-bold tw-text-h6" id="chat-title">Chat</h6>
      </div>
      <div class="mod-util-scrollbar tw-overflow-y-auto mod-input--text-size">
        <div class="tw-px-4 tw-space-x-2 tw-text-xs"><span id="chat-empty">You do not have any messages</span></div>
        <!-- 聊天消息（同名负例）：聊天抽屉根没有实取的那条 ul 链，消息文本不得翻译 -->
        <div class="tw-px-4 tw-space-x-2 tw-text-sm" id="chat-msg"><span id="chat-msg-privacy">Privacy</span><span id="chat-msg-terms">Terms</span></div>
      </div>
      <div class="mod-content mod-view-text" id="chat-preview">Chat</div>
    </div>
  </div>
  <main>
    <!-- 结果计数：div.tw-w-full.tw-justify-end > div.tw-mr-auto > p.tw-text-md.tw-font-medium.tw-truncate -->
    <div class="tw-w-full tw-justify-end">
      <div class="tw-mr-auto tw-whitespace-nowrap">
        <p class="tw-text-md tw-font-medium tw-truncate" id="result-count">5,155 mods</p>
      </div>
    </div>
    <!-- 筛选条标签：div.mod-bg-input-hover > span.mod-text-p-xs.tw-text-nowrap -->
    <div class="tw-flex tw-gap-x-2">
      <div class="mod-bg-input-hover"><span class="mod-text-p-xs tw-text-nowrap" id="chip-date">Date live: Today</span></div>
      <div class="mod-bg-input-hover"><span class="mod-text-p-xs tw-text-nowrap" id="chip-sort">Sort: Recently added</span></div>
      <div class="mod-bg-input-hover"><span class="mod-text-p-xs tw-text-nowrap" id="chip-sort-mixed">Sort: 最近添加</span></div>
      <div class="mod-bg-input-hover"><span class="mod-text-p-xs tw-text-nowrap" id="chip-mylib">My library: Recently added</span></div>
      <div class="mod-bg-input-hover"><span class="mod-text-p-xs tw-text-nowrap" id="chip-tags">Tags: Truck</span></div>
    </div>
    <!-- 筛选面板：三组折叠，标题在 span.tw-font-medium 里 -->
    <div class="mod-border-theme-1" id="panel-approval">
      <div>
        <button class="tw-w-full tw-text-left tw-p-4" id="acc-approval-btn">
          <div class="tw-justify-between"><span class="tw-font-medium" id="acc-approval">Approval Category</span><svg></svg></div>
        </button>
        <div>
          <label class="mod-input--text-size"><input type="checkbox" checked id="cb-verified"><span id="opt-verified">Verified</span></label>
          <label class="mod-input--text-size"><input type="checkbox" id="cb-approved"><span id="opt-approved">Approved</span></label>
          <label class="mod-input--text-size"><input type="checkbox" id="cb-sandbox"><span id="opt-sandbox">Sandbox</span></label>
        </div>
      </div>
    </div>
    <div class="mod-border-theme-1" id="panel-type">
      <div>
        <button class="tw-w-full tw-text-left tw-p-4" id="acc-type-btn">
          <div class="tw-justify-between"><span class="tw-font-medium" id="acc-type">Type</span><svg></svg></div>
        </button>
        <div>
          <label class="mod-button-transition"><input type="checkbox" id="cb-cosmetic"><span id="opt-cosmetic">Cosmetic</span></label>
          <label class="mod-button-transition"><input type="checkbox" id="cb-audio"><span id="opt-audio">Audio</span></label>
          <label class="mod-button-transition"><input type="checkbox" id="cb-framework"><span id="opt-framework">Framework</span></label>
          <label class="mod-button-transition"><input type="checkbox" id="cb-gameplay"><span id="opt-gameplay">Gameplay</span></label>
          <label class="mod-button-transition"><input type="checkbox" id="cb-qol"><span id="opt-qol">QoL</span></label>
          <label class="mod-button-transition"><input type="checkbox" id="cb-visual"><span id="opt-visual">Visual</span></label>
          <label class="mod-button-transition"><input type="checkbox" id="cb-tools"><span id="opt-tools">Tools</span></label>
        </div>
      </div>
    </div>
    <div class="mod-border-theme-1" id="panel-gv">
      <div>
        <button class="tw-w-full tw-text-left tw-p-4" id="acc-gv-btn">
          <div class="tw-justify-between"><span class="tw-font-medium" id="acc-gv">Game Version</span><svg></svg></div>
        </button>
        <div>
          <label class="mod-input--text-size"><input type="checkbox" id="cb-1390"><span id="gv-1390">1.39.0</span></label>
          <label class="mod-input--text-size"><input type="checkbox" id="cb-1385"><span id="gv-1385">1.38.5</span></label>
        </div>
      </div>
    </div>
    <!-- 卡片 1：徽标 / 标题同名 / 悬停气泡在卡片内 / 溢出计数 / 自由标签
         注意：实机卡片锚点里**嵌套**着作者 <a>（Vue createElement 生成的合法 DOM），而字符串夹具
         走 HTML 解析器——内层 <a> 会触发外层锚点的 adoption-agency 收尾，把已解析的子节点整体
         搬到锚点之后（外层 innerHTML 变空）。因此作者链接放到卡片同级（与既有 MI_GAME_HTML 的
         「作者 A[href*='/u/'] 与卡片同级」口径一致），其余结构保持原型。 -->
    <a href="/g/drg/m/cosmetic-restriction-remover" class="mod-button-transition tw-flex tw-flex-col tw-h-full" id="card-1">
      <div class="tw-relative tw-aspect-video">
        <button type="button" class="mod-input--height-small tw-rounded-full tw-bg-dark-1" id="badge-box-1">
          <p class="tw-line-clamp-1 tw-text-ellipsis" id="badge-1">Cosmetic</p>
        </button>
        <span class="tw-text-md tw-font-bold tw-line-clamp-2 tw-break-words" id="title-1">Cosmetic</span>
        <div class="tw-flex tw-items-center tw-gap-x-1 tw-opacity-50 tw-text-xs">
          <span class="sr-only">Total downloads 9.5M</span><span class="tw-whitespace-nowrap">9.5M</span>
        </div>
        <div class="tw-relative" id="tt-host-1">
          <div class="tw-fixed tw-pointer-events-none"><div class="tw-rounded tw-shadow-md tw-font-normal tw-bg-primary tw-text-primary-text" id="tt-downloads">Total downloads</div></div>
        </div>
        <div class="tw-min-h-5 tw-justify-between">
          <div class="tw-relative tw-hidden"><span class="tw-text-right tw-text-nowrap" id="more-1">+ 3 more</span></div>
        </div>
        <div class="tw-relative tw-max-w-1/2"><button class="tw-w-full tw-py-1 tw-px-2"><p class="tw-line-clamp-1 tw-text-nowrap tw-text-ellipsis" id="free-tag-in-card">Cosmetic</p></button></div>
      </div>
    </a>
    <a href="/g/drg/u/someone" class="tw-truncate tw-font-medium tw-text-xs tw-opacity-70" id="author-1">Gaskellgames</a>
    <!-- 卡片 2：+3 more 写法 / 标题恰好是 "+ 3 more" -->
    <a href="/g/drg/m/another-mod" class="mod-button-transition tw-flex tw-flex-col tw-h-full" id="card-2">
      <div class="tw-relative tw-aspect-video">
        <span class="tw-text-md tw-font-bold tw-line-clamp-2 tw-break-words" id="title-2">+ 3 more</span>
        <div class="tw-min-h-5 tw-justify-between">
          <div class="tw-relative tw-hidden"><span class="tw-text-right tw-text-nowrap" id="more-2">+3 more</span></div>
        </div>
      </div>
    </a>
    <!-- 卡片外的悬停气泡（聊天入口按钮：同结构，主题色换成 *-hover） -->
    <div class="tw-relative" id="tt-host-chat">
      <div class="tw-fixed tw-pointer-events-none"><div class="tw-rounded tw-shadow-md tw-font-normal tw-bg-primary-hover tw-text-primary-hover-text" id="tt-chat">Chat</div></div>
    </div>
    <div class="tw-relative" id="tt-host-today">
      <div class="tw-fixed tw-pointer-events-none"><div class="tw-rounded tw-shadow-md tw-font-normal" id="tt-today">Today\u2019s downloads</div></div>
    </div>
    <div class="tw-relative" id="tt-host-filesize">
      <div class="tw-fixed tw-pointer-events-none"><div class="tw-rounded tw-shadow-md tw-font-normal" id="tt-filesize">Filesize</div></div>
    </div>
    <div class="tw-relative" id="tt-host-updated">
      <div class="tw-fixed tw-pointer-events-none"><div class="tw-rounded tw-shadow-md tw-font-normal" id="tt-updated">Last updated</div></div>
    </div>
    <div class="tw-relative" id="tt-host-notify">
      <div class="tw-fixed tw-pointer-events-none"><div class="tw-rounded tw-shadow-md tw-font-normal" id="tt-notify">Notifications</div></div>
    </div>
    <!-- 结构外的同形文本：全部必须保持原文 -->
    <p id="plain-count">5,155 mods</p>
    <p id="plain-sort">Sort: by downloads and rating</p>
    <p id="plain-approval">Approval Category</p>
    <span id="plain-tools">Tools</span>
    <span id="plain-notifications">Notifications</span>
  </main>
  <!-- 左轨底部按钮弹出的导航抽屉（2026-12 宽屏 1510x950 实页复验：/g/drg/m 点左轨底部按钮
       触发 role=menu 浮层，**不是页脚**）。结构逐字实取；DOM 文本是 Title Case
       （Company / Studios），CSS 只做 uppercase。链接标签的文字在内联 span 里。 -->
  <div role="menu" class="tw-fixed tw-bg-dark-3 tw-z-30" id="nav-drawer">
    <div class="mod-util-scrollbar mod-text-theme tw-overflow-x-hidden">
      <ul class="tw-w-full tw-font-medium tw-space-y-3">
        <li><p class="tw-uppercase tw-font-normal" id="f-company">Company</p></li>
        <li><a class="mod-button-transition" href="/g/add/" id="f-addgame"><span>Add your game</span></a></li>
        <li><a class="mod-button-transition" href="#" id="f-newsletter"><span>Newsletter</span></a></li>
        <li><p class="tw-uppercase tw-font-normal" id="f-studios">Studios</p></li>
        <li><a class="mod-button-transition" href="/terms" id="f-terms"><span>Terms</span></a></li>
        <li><a class="mod-button-transition" href="/aup" id="f-acceptable"><span>Acceptable Use</span></a></li>
        <li><a class="mod-button-transition" href="/privacy" id="f-privacy"><span>Privacy</span></a></li>
        <li><a class="mod-button-transition" href="/refund" id="f-refund"><span>Refund</span></a></li>
        <li><a class="mod-button-transition" href="/monetization" id="f-monetization"><span>Monetization</span></a></li>
        <li><a class="mod-button-transition" href="/bugbounty" id="f-bugbounty"><span>Bug Bounty</span></a></li>
        <li><a class="mod-button-transition" href="/trademarks" id="f-trademarks"><span>Trademarks</span></a></li>
        <li><a class="mod-button-transition" href="/report/dmca" id="f-dmca"><span>DMCA</span></a></li>
      </ul>
    </div>
    <p id="f-legal">These Terms of Service govern your use of mod.io. Our Privacy Policy and Acceptable Use policy form part of them.</p>
    <p id="f-copyright">\u00a9 2026 mod.io Pty Ltd</p>
  </div>
  <!-- 无关抽屉：同一套词条、结构不同（无 role=menu / tw-bg-dark-3，内层是 tw-overflow-y-auto）。
       同名文本必须保持原文 —— 新选择器只认实取的那条链。 -->
  <div class="tw-fixed tw-bg-dark-1 mod-util-scrollbar" id="other-drawer">
    <div class="mod-util-scrollbar mod-text-theme tw-overflow-y-auto">
      <ul class="tw-w-full tw-font-medium tw-space-y-3">
        <li><p class="tw-uppercase tw-font-normal" id="other-company">Company</p></li>
        <li><a class="mod-button-transition" href="/terms" id="other-terms"><span>Terms</span></a></li>
        <li><a class="mod-button-transition" href="/privacy" id="other-privacy"><span>Privacy</span></a></li>
      </ul>
    </div>
  </div>
  <!-- 法律正文（抽屉之外）：同名裸词不得翻译 -->
  <div id="legal-plain"><p id="legal-privacy">Privacy</p><p id="legal-terms">Terms</p></div>
  <!-- 页脚：既有 footer 规则保留（其它页型仍按页脚翻） -->
  <footer id="site-footer"><a href="/terms" id="ft-terms">Terms</a><a href="/dmca" id="ft-dmca">DMCA</a></footer>
</body></html>`;

test('游戏内模组列表 v1.0.15：计数/筛选条前缀/筛选面板/悬停气泡/徽标/溢出计数/Add 菜单/抽屉/页脚', () => {
    const dom = boot(MI_LIST_V115_HTML, 'https://mod.io/g/drg/m');
    const d = dom.window.document;
    const text = id => d.getElementById(id).textContent;
    assert.strictEqual(dom.window.__MODS_ZH__.page, 'mods', '页型应为 mods');

    /* 结果计数：数字与千分位原样 */
    assert.strictEqual(text('result-count'), '5,155 个模组', '结果计数未翻译或数字被改写');
    assert.strictEqual(text('plain-count'), '5,155 mods', '结构外的同形计数不得翻译');

    /* 筛选条：只换前缀，选中值逐字节保留（含已被 option 规则翻过的混态） */
    assert.strictEqual(text('chip-date'), '上线时间：Today', 'Date live: 前缀未翻译');
    assert.strictEqual(text('chip-sort'), '排序：Recently added', 'Sort: 前缀未翻译');
    assert.strictEqual(text('chip-sort-mixed'), '排序：最近添加', '混态下已翻选中值被破坏');
    assert.strictEqual(text('chip-mylib'), '我的库：Recently added', 'My library: 前缀未翻译');
    assert.strictEqual(text('chip-tags'), '标签：Truck', 'Tags: 前缀未翻译或自由标签被改写');
    assert.strictEqual(text('plain-sort'), 'Sort: by downloads and rating', '结构外用 Sort: 开头的正文不得翻译');

    /* 筛选面板：三组标题的真实字面（第一组是 Approval Category） */
    assert.strictEqual(text('acc-approval'), '批准类别', 'Approval Category 未翻译');
    assert.strictEqual(text('acc-type'), '类型', 'Type 未翻译');
    assert.strictEqual(text('acc-gv'), '游戏版本', 'Game Version 未翻译');
    assert.strictEqual(text('plain-approval'), 'Approval Category', '结构外的 Approval Category 不得翻译');
    /* 组内选项 */
    assert.strictEqual(text('opt-verified'), '已验证', 'Verified 选项未翻译');
    assert.strictEqual(text('opt-approved'), '已批准', 'Approved 选项未翻译');
    assert.strictEqual(text('opt-sandbox'), '沙盒', 'Sandbox 选项未翻译');
    assert.deepStrictEqual(
        ['opt-cosmetic', 'opt-audio', 'opt-framework', 'opt-gameplay', 'opt-qol', 'opt-visual', 'opt-tools'].map(text),
        ['外观', '音频', '框架', '玩法', '体验优化', '视觉', '工具'], 'Type 枚举未翻译');
    /* Game Version 下的数字原样 */
    assert.deepStrictEqual(['gv-1390', 'gv-1385'].map(text), ['1.39.0', '1.38.5'], '版本号被改写');
    assert.deepStrictEqual(['cb-verified', 'cb-cosmetic'].map(id => d.getElementById(id).checked), [true, false],
        '复选框状态被改写');

    /* 悬停气泡：卡片内（穿透 a[href*="/m/"] 保护）与卡片外都要可达 */
    assert.strictEqual(text('tt-downloads'), '总下载量', '卡片内悬停气泡未翻译');
    assert.strictEqual(text('tt-today'), '今日下载量', '弯撇号 Today’s downloads 未翻译');
    assert.strictEqual(text('tt-chat'), '聊天', '聊天入口的悬停气泡未翻译');
    assert.strictEqual(text('tt-filesize'), '文件大小', 'Filesize 气泡未翻译');
    assert.strictEqual(text('tt-updated'), '最后更新', 'Last updated 气泡未翻译');
    assert.strictEqual(text('tt-notify'), '通知', 'Notifications 气泡未翻译');
    assert.strictEqual(text('plain-notifications'), 'Notifications', '结构外的 Notifications 不得翻译');

    /* 卡片：DRG 受控类型徽标翻译；同名标题、自由标签与作者原样 */
    assert.strictEqual(text('badge-1'), '外观', 'DRG 卡片类型徽标未翻译');
    assert.strictEqual(text('title-1'), 'Cosmetic', '卡片标题（同名）不得翻译');
    assert.strictEqual(text('free-tag-in-card'), 'Cosmetic', '卡片内自由标签（另一套按钮类）不得翻译');
    assert.strictEqual(text('author-1'), 'Gaskellgames', '作者不得翻译');
    assert.strictEqual(d.getElementById('card-1').getAttribute('href'), '/g/drg/m/cosmetic-restriction-remover',
        '卡片 href 被改写');
    /* 溢出计数：两种写法都覆盖，标题里的同形串不动 */
    assert.strictEqual(text('more-1'), '还有 3 个', '"+ 3 more" 未翻译');
    assert.strictEqual(text('more-2'), '还有 3 个', '"+3 more" 未翻译');
    assert.strictEqual(text('title-2'), '+ 3 more', '标题恰好是溢出计数模板时不得翻译');

    /* Add 菜单：三个标题翻译，按钮与类名/role 一个字节不动 */
    assert.deepStrictEqual(['add-mod', 'add-guide', 'add-collection'].map(text), ['模组', '指南', '合集'],
        'Add 菜单三项未翻译');
    assert.strictEqual(d.getElementById('add-mod').getAttribute('class'), 'mod-btn tw-text-white', '按钮 class 被改写');
    assert.strictEqual(d.getElementById('add-mod').getAttribute('role'), null, '按钮被加了 role');
    assert.strictEqual(d.getElementById('add-menu').querySelectorAll('button').length, 3, '按钮数量被改动');

    /* 聊天抽屉：标题与空态翻译，抽屉里的消息正文（mod-content）与同名消息文本不翻 */
    assert.strictEqual(text('chat-title'), '聊天', '抽屉标题 Chat 未翻译');
    assert.strictEqual(text('chat-empty'), '你没有任何消息', '抽屉空态句未翻译');
    assert.strictEqual(text('chat-preview'), 'Chat', '抽屉里的消息正文（UGC）不得翻译');
    assert.deepStrictEqual(['chat-msg-privacy', 'chat-msg-terms'].map(text), ['Privacy', 'Terms'],
        '聊天消息里的同名文本不得翻译（聊天抽屉不在导航抽屉的链上）');

    /* 左轨底部按钮弹出的导航抽屉：分组标题（li > p）与链接标签（li > a，文字在内联 span）都要翻 */
    assert.strictEqual(text('f-company'), '公司', 'Company 未翻译');
    assert.strictEqual(text('f-studios'), '工作室', 'Studios 未翻译');
    assert.deepStrictEqual(['f-newsletter', 'f-addgame', 'f-terms', 'f-acceptable', 'f-privacy', 'f-refund',
        'f-monetization', 'f-bugbounty', 'f-trademarks'].map(text),
        ['订阅通讯', '添加你的游戏', '条款', '可接受使用', '隐私', '退款', '变现', '漏洞赏金', '商标'],
        '抽屉里的公司 / 法务链接标签未翻译');
    assert.strictEqual(text('f-dmca'), 'DMCA', 'DMCA 应保持原文');
    /* 内联 span 本身也要命中（不是只翻 a 的直接文本节点） */
    assert.strictEqual(d.querySelector('#f-addgame > span').textContent, '添加你的游戏',
        '链接内联 span 里的文本未翻译');
    assert.strictEqual(d.querySelector('#f-trademarks > span').textContent, '商标', '内联 span 未覆盖（Trademarks）');
    assert.deepStrictEqual(['f-addgame', 'f-terms', 'f-acceptable', 'f-privacy', 'f-refund', 'f-monetization',
        'f-bugbounty', 'f-trademarks', 'f-dmca'].map(id => d.getElementById(id).getAttribute('href')),
        ['/g/add/', '/terms', '/aup', '/privacy', '/refund', '/monetization', '/bugbounty', '/trademarks',
            '/report/dmca'], '抽屉链接落点被改写');
    assert.strictEqual(d.getElementById('nav-drawer').getAttribute('role'), 'menu', '抽屉 role 被改写');
    assert.strictEqual(d.getElementById('nav-drawer').querySelectorAll('li').length, 12, '抽屉条目数量被改动');
    assert.strictEqual(text('f-legal'),
        'These Terms of Service govern your use of mod.io. Our Privacy Policy and Acceptable Use policy form part of them.',
        '法务正文不得翻译');
    assert.strictEqual(text('f-copyright'), '© 2026 mod.io Pty Ltd', '版权短模板不得改写');

    /* 同名负例：无关抽屉 / 法律正文裸词 —— 新选择器只认实取的那条链，不按「部分类名」放大 */
    assert.deepStrictEqual(['other-company', 'other-terms', 'other-privacy'].map(text),
        ['Company', 'Terms', 'Privacy'], '无关抽屉里的同名文本不得翻译');
    assert.deepStrictEqual(['legal-privacy', 'legal-terms'].map(text), ['Privacy', 'Terms'],
        '抽屉外的法律正文裸词不得翻译');

    /* 既有 footer 规则保留：页脚里的链接标签照旧翻 */
    assert.deepStrictEqual(['ft-terms', 'ft-dmca'].map(text), ['条款', 'DMCA'], '页脚规则被破坏');
    dom.window.close();
});

test('v1.0.15：同结构同名在别的社区（SnowRunner）不翻 —— 受控类型徽标只对 DRG 生效', () => {
    const html = MI_LIST_V115_HTML.replace('/g/drg/m/cosmetic-restriction-remover',
        '/g/snowrunner/m/sr-gg-money-trucks-and-trailers')
        .replace('/g/drg/m/another-mod', '/g/snowrunner/m/sr-utils')
        .replace('/g/drg/u/someone', '/g/snowrunner/u/gaskellgames');
    const dom = boot(html, 'https://mod.io/g/snowrunner/m');
    const d = dom.window.document;
    const text = id => d.getElementById(id).textContent;
    assert.strictEqual(dom.window.__MODS_ZH__.page, 'mods', '页型应为 mods');
    /* 受控类型**徽标**只在 DRG 取证：SnowRunner 卡片上的同结构同名保持原文 */
    assert.strictEqual(text('badge-1'), 'Cosmetic', '其它社区的同结构卡片徽标不得翻译');
    /* 筛选**面板**是站方共享组件（Type 枚举由站点维护，跨社区一致），照旧翻译 */
    assert.strictEqual(text('opt-cosmetic'), '外观', '站方共享的类型筛选组应仍然翻译');
    assert.strictEqual(text('acc-type'), '类型', '站方共享的折叠组标题应仍然翻译');
    /* 与游戏无关的站方模板仍然生效（结构锚点限定，与社区无关） */
    assert.strictEqual(text('result-count'), '5,155 个模组', '列表计数模板应仍然生效');
    assert.strictEqual(text('chip-sort'), '排序：Recently added', '筛选条前缀应仍然生效');
    assert.strictEqual(text('more-1'), '还有 3 个', '溢出计数模板应仍然生效');
    assert.strictEqual(text('tt-downloads'), '总下载量', '悬停气泡是站方组件，应仍然生效');
    assert.strictEqual(text('add-mod'), '模组', 'Add 菜单是站方组件，应仍然生效');
    dom.window.close();
});

test('v1.0.15：/g/<game>/r 与 /g/<game>/c 列表页可达（详情页仍不扩）', () => {
    for (const url of ['https://mod.io/g/drg/r', 'https://mod.io/g/drg/c', 'https://mod.io/g/drg/r/']) {
        const dom = boot(MI_LIST_V115_HTML, url);
        const d = dom.window.document;
        assert.strictEqual(dom.window.__MODS_ZH__.page, 'mods', url + ' 应判成 mods 页型');
        assert.strictEqual(d.getElementById('result-count').textContent, '5,155 个模组', url + ' 计数未翻译');
        assert.strictEqual(d.getElementById('acc-type').textContent, '类型', url + ' 折叠组标题未翻译');
        dom.window.close();
    }
    /* 详情层本轮不扩：/g/drg/r/<slug> 不是 mods，列表计数与面板规则不装载 */
    const detail = boot(MI_LIST_V115_HTML, 'https://mod.io/g/drg/r/some-guide');
    const dd = detail.window.document;
    assert.strictEqual(detail.window.__MODS_ZH__.page, 'global', '指南详情页不应判成 mods');
    assert.strictEqual(dd.getElementById('result-count').textContent, '5,155 mods',
        '详情页不该装载列表计数规则');
    assert.strictEqual(dd.getElementById('acc-type').textContent, 'Type', '详情页不该装载筛选面板规则');
    detail.window.close();
    /* 既有详情页判定不变 */
    const mod = boot(MI_LIST_V115_HTML, 'https://mod.io/g/drg/m/cosmetic-restriction-remover');
    assert.strictEqual(mod.window.__MODS_ZH__.page, 'mod', '模组详情页仍应判成 mod');
    mod.window.close();
});

await testAsync('v1.0.15：动态注入 / 节点复用 / 开关逐字还原', async () => {
    const dom = boot(MI_LIST_V115_HTML, 'https://mod.io/g/drg/m');
    const d = dom.window.document;
    const api = dom.window.__MODS_ZH__;
    const text = id => d.getElementById(id).textContent;

    /* ① 动态注入：SPA 拉到下一页时新插入的卡片、气泡与 Add 菜单项都要被翻译 */
    const fresh = d.createElement('div');
    fresh.innerHTML = '<a href="/g/drg/m/injected-mod" id="card-3">' +
        '<button type="button" class="tw-rounded-full tw-bg-dark-1" id="badge-box-3">' +
        '<p class="tw-line-clamp-1 tw-text-ellipsis" id="badge-3">Tools</p></button>' +
        '<div class="tw-min-h-5 tw-justify-between"><div class="tw-relative tw-hidden">' +
        '<span class="tw-text-right tw-text-nowrap" id="more-3">+ 2 more</span></div></div></a>' +
        '<div class="mod-bg-input-hover"><span class="mod-text-p-xs tw-text-nowrap" id="chip-injected">' +
        'Sort: Trending</span></div>';
    d.querySelector('main').appendChild(fresh);
    await wait(120);
    assert.strictEqual(text('badge-3'), '工具', '动态插入的 DRG 徽标未翻译');
    assert.strictEqual(text('more-3'), '还有 2 个', '动态插入的溢出计数未翻译');
    assert.strictEqual(text('chip-injected'), '排序：Trending', '动态插入的筛选条前缀未翻译');

    /* ①a2 导航抽屉是点击左轨底部按钮后才挂出的：晚到的 li（p 分组标题 + a 链接，文字在内联 span）
     * 必须由观察器直接翻出来；同一批插进「无关抽屉」的 li 必须保持原文。 */
    const drawerLi = d.createElement('li');
    drawerLi.innerHTML = '<p class="tw-uppercase tw-font-normal" id="f-late-heading">Studios</p>';
    d.querySelector('#nav-drawer ul').appendChild(drawerLi);
    const lateLink = d.createElement('li');
    lateLink.innerHTML = '<a class="mod-button-transition" href="/refund" id="f-late-link">' +
        '<span id="f-late-span">Refund</span></a>';
    d.querySelector('#nav-drawer ul').appendChild(lateLink);
    const otherLi = d.createElement('li');
    otherLi.innerHTML = '<a class="mod-button-transition" href="/terms" id="other-late-link">' +
        '<span id="other-late-span">Terms</span></a>';
    d.querySelector('#other-drawer ul').appendChild(otherLi);
    await wait(120);
    assert.strictEqual(text('f-late-heading'), '工作室', '动态插入的抽屉分组标题未翻译');
    assert.strictEqual(text('f-late-span'), '退款', '动态插入的抽屉链接（内联 span）未翻译');
    assert.strictEqual(d.getElementById('f-late-link').getAttribute('href'), '/refund', '动态插入的抽屉链接落点被改写');
    assert.strictEqual(text('other-late-span'), 'Terms', '动态插入无关抽屉的同名文本不得翻译');

    /* ①b hover 才挂出的浮层：实机形态是「卡片（a[href*="/m/"]，整棵忽略）内新增
     *     div.tw-relative > div.tw-fixed.tw-pointer-events-none > div.tw-rounded…」。
     * 引擎的动态入口只放行「命中 scoped allow 的 ignore 子节点」，因此这里必须在没有
     * rescan 的情况下、仅靠观察器就翻出来（回归基线：修 engine 前这条一定失败）。 */
    const bubble = '<div class="tw-fixed tw-pointer-events-none"><div class="tw-rounded tw-shadow-md ' +
        'tw-font-normal tw-bg-primary tw-text-primary-text" id="ID">TEXT</div></div>';
    const hoverHost = d.createElement('div');
    hoverHost.className = 'tw-relative';
    hoverHost.innerHTML = bubble.replace('ID', 'tt-hover').replace('TEXT', 'Today\u2019s downloads');
    d.getElementById('card-1').querySelector('div.tw-relative').appendChild(hoverHost);
    await wait(120);
    assert.strictEqual(text('tt-hover'), '今日下载量', '已忽略卡片内 hover 插入的浮层未被扫描（engine 动态入口）');

    /* ①c 新卡 wrapper：卡片锚点整棵保护仍然有效（裸文字不翻），卡内的浮层照旧可达 */
    const newCard = d.createElement('div');
    newCard.innerHTML = '<a href="/g/drg/m/newly-loaded" id="card-new">' +
        '<span class="tw-text-md tw-font-bold" id="card-new-title">Subscribe</span>' +
        '<span id="card-new-naked">Total downloads</span></a>';
    d.querySelector('main').appendChild(newCard);
    await wait(120);
    assert.strictEqual(text('card-new-title'), 'Subscribe', '新插入卡片里的标题（同名 UGC）不得翻译');
    assert.strictEqual(text('card-new-naked'), 'Total downloads', '新插入卡片里的裸文字不得翻译');
    d.getElementById('card-new').querySelector('span').insertAdjacentHTML('afterend',
        '<div class="tw-relative"><div class="tw-fixed tw-pointer-events-none">' +
        '<div class="tw-rounded tw-shadow-md tw-font-normal" id="tt-in-newcard">Filesize</div></div></div>');
    await wait(120);
    assert.strictEqual(text('tt-in-newcard'), '文件大小', '新卡片包裹层内的浮层未翻译');

    /* ② 节点复用：站点在同一个节点上换选中值（下拉改变），原文必须跟进 */
    const chip = d.getElementById('chip-sort');
    chip.firstChild.nodeValue = 'Sort: Last updated';
    await wait(120);
    /* 站点在同一个节点上换了选中值：只换前缀，值是站点当前写入的原文（不是 option 词条） */
    assert.strictEqual(text('chip-sort'), '排序：Last updated', '节点复用后前缀未按新值翻译');

    /* ③ 关闭开关：逐字回到站点当前原文（含复用后的新值） */
    api.setEnabled(false);
    assert.deepStrictEqual(
        ['result-count', 'chip-date', 'chip-sort', 'acc-approval', 'opt-cosmetic', 'badge-1', 'more-1',
            'add-mod', 'tt-downloads', 'chat-title', 'chat-empty', 'f-terms'].map(text),
        ['5,155 mods', 'Date live: Today', 'Sort: Last updated', 'Approval Category', 'Cosmetic', 'Cosmetic',
            '+ 3 more', 'Mod', 'Total downloads', 'Chat', 'You do not have any messages', 'Terms'],
        '关闭开关后未逐字还原');

    /* ④ 再打开：同一批节点重新翻译（幂等） */
    api.setEnabled(true);
    assert.deepStrictEqual(
        ['result-count', 'chip-sort', 'acc-approval', 'opt-cosmetic', 'badge-1', 'more-1', 'add-mod',
            'tt-downloads', 'chat-title', 'chat-empty', 'f-terms'].map(text),
        ['5,155 个模组', '排序：Last updated', '批准类别', '外观', '外观', '还有 3 个', '模组',
            '总下载量', '聊天', '你没有任何消息', '条款'],
        '再次开启后未恢复译文');
    dom.window.close();
});

/* ---------------- v1.0.16：列表页筛选面板（Required 组 / Type 新枚举） ---------------- */
const MI_V116_LIST_HTML = `<!DOCTYPE html><html><body><main>
  <div class="mod-border-theme-1"><div>
    <button class="tw-w-full tw-text-left tw-p-4"><div class="tw-justify-between"><span class="tw-font-medium" id="grp-req">Required</span></div></button>
    <div>
      <label class="tw-group mod-input--text-size"><input type="radio"><span class="tw-flex tw-size-5"></span>
        <span id="req-all" style="word-break: break-word;">RequiredByAll</span><span id="req-all-n">364</span></label>
      <label class="tw-group mod-input--text-size"><input type="radio"><span class="tw-flex tw-size-5"></span>
        <span id="req-opt" style="word-break: break-word;">Optional</span><span id="req-opt-n">2,735</span></label>
    </div>
  </div><div>
    <button class="tw-w-full tw-text-left tw-p-4"><div class="tw-justify-between"><span class="tw-font-medium" id="grp-type">Type</span></div></button>
    <div>
      <label class="mod-button-transition"><input type="checkbox"><span id="type-auto">Auto-Verified</span></label>
      <label class="mod-button-transition"><input type="checkbox"><span id="type-anim">Animation</span></label>
    </div>
  </div></div>
  <p id="free-tag-plain">RequiredByAll</p>
</main></body></html>`;

/* ---------------- v1.0.16：详情页（依赖 / 右栏 / 讨论 / 相对时间） ---------------- */
const MI_V116_MOD_HTML = `<!DOCTYPE html><html><body><main>
  <div class="mod-text-p-md" id="dep-sentence">All dependencies need to be installed for this mod to work.</div>
  <div class="mod-text-theme tw-relative tw-block tw-w-full">
    <div class="tw-group tw-flex tw-flex-col"><div><div class="mod-bg-input-hover">
      <span class="tw-flex tw-h-full tw-items-center tw-ml-3 tw-text-nowrap mod-text-p-xs" id="dep-sort-prefix">Sort: </span>
      <select id="dep-sort">
        <option selected value="downloads_total">Most popular</option>
        <option value="date_updated">Date updated</option>
        <option value="ratings_weighted_aggregate">Highest rated</option>
        <option value="filesize">Filesize</option>
        <option value="name">Alphabetical</option>
      </select>
    </div></div></div>
  </div>
  <div class="stats">
    <header class="tw-pt-2 tw-px-4 mod-category-tag"><div><span id="rail-tags">Tags</span></div></header>
    <header class="tw-pt-2 tw-px-4 mod-category-tag"><div><span id="rail-creators">Creators</span></div></header>
    <header class="tw-pt-2 tw-px-4 mod-category-tag"><div><span id="rail-manual">Download files manually</span></div></header>
  </div>
  <div class="tw-relative">
    <div id="comment-1">
      <span class="tw-font-medium" id="comment-author">Rexamidalion</span>
      <div class="tw-relative tw-w-fit tw-inline-block" id="t-27m">27m ago</div>
      <div class="tw-relative tw-w-fit tw-inline-block" id="t-1h">1h ago</div>
      <div class="tw-relative tw-w-fit tw-inline-block" id="t-2h">2h ago</div>
      <div class="tw-relative tw-w-fit tw-inline-block" id="t-6mo">6mo ago</div>
      <div class="tw-relative tw-w-fit tw-inline-block" id="t-2y6mo">2y 6mo ago</div>
      <div class="tw-relative tw-w-fit tw-inline-block" id="t-1w">1w ago</div>
      <div class="mod-content mod-view-text" id="comment-body">Reply posted 3d ago, Creators take note.</div>
      <div><button id="reply-btn">Reply</button></div>
      <textarea id="comment-input" placeholder="Add a comment..."></textarea>
      <p id="ugc-ago">I last played 3d ago and 2y 6mo ago.</p>
    </div>
  </div>
  <!-- 依赖卡片：真机结构是「卡片 <a> 里再套作者 <a>」，HTML 解析器会把外层锚点提前闭合，
       那样时间节点就逃出了 a[href*="/m/"]，测不到真机路径。这里平铺 + 由下面
       「依赖卡片真机结构」用例用 DOM API 重建真实嵌套关系。 -->
  <div class="dep-row">
    <a href="/g/drg/m/drglib" id="dep-card"><span class="tw-font-bold" id="dep-card-title">DRGLib</span></a>
    <a href="/g/drg/u/samamstar"><span class="tw-font-medium" id="dep-card-author">samamstar</span></a>
    <span class="tw-text-nowrap tw-text-dark-text tw-opacity-70 tw-text-xs" id="dep-card-time"> Updated
      <div class="tw-relative tw-w-fit tw-inline-block" id="dep-card-ago">2y 6mo</div> ago </span>
    <button><span id="dep-card-sub">Subscribe</span></button>
  </div>
</main></body></html>`;

/* ---------------- 依赖卡片：真机结构（时间节点在卡片锚点内） ----------------
 * 实测 DOM（$PI_SCRATCH_DIR/mo-v116c.json，mod.io 依赖页）：
 *   <a href="/g/drg/m/drglib" class="…"> <img> <div class="tw-space-y-1">
 *     <span>DRGLib</span> <div class="tw-hidden xs:tw-flex tw-space-x-2">
 *       <a href="/g/drg/u/samamstar"><span>samamstar</span></a>
 *       <span class="…"> • </span>
 *       <span class="tw-text-nowrap tw-text-dark-text tw-opacity-70 tw-text-xs"> Updated
 *         <div class="tw-relative tw-w-fit tw-inline-block">2y 6mo</div> ago </span>
 *   …
 * 这是**锚点套锚点**：HTML 解析器（含 jsdom 的 innerHTML）遇到内层 <a> 会提前闭合外层，
 * 时间 span 就逃出 a[href*="/m/"]，于是用 innerHTML 写的夹具永远测不到真机路径
 * （这正是 v1.0.16 code review 抓到的假绿）。真实页面由框架用 DOM API 构建，
 * 嵌套是合法的，所以这里也用 DOM API 重建。
 */
function depCardDom() {
    const dom = new JSDOM('<!DOCTYPE html><html><body><main id="root"></main></body></html>', {
        url: 'https://mod.io/g/drg/m/x', runScripts: 'outside-only', pretendToBeVisual: true,
    });
    const d = dom.window.document;
    const card = d.createElement('a');
    card.href = '/g/drg/m/drglib';
    card.id = 'dep-card';
    const box = d.createElement('div');
    const title = d.createElement('span');
    title.className = 'tw-font-bold tw-px-2';
    title.textContent = 'DRGLib';
    const meta = d.createElement('div');
    meta.className = 'tw-hidden xs:tw-flex tw-space-x-2';
    const author = d.createElement('a');
    author.href = '/g/drg/u/samamstar';
    const authorName = d.createElement('span');
    authorName.textContent = 'samamstar';
    author.appendChild(authorName);
    const time = d.createElement('span');
    time.className = 'tw-text-nowrap tw-text-dark-text tw-opacity-70 tw-text-xs';
    time.appendChild(d.createTextNode(' Updated '));
    const rel = d.createElement('div');
    rel.className = 'tw-relative tw-w-fit tw-inline-block';
    rel.textContent = '2y 6mo';
    time.appendChild(rel);
    time.appendChild(d.createTextNode(' ago '));
    meta.appendChild(author);
    meta.appendChild(time);
    box.appendChild(title);
    box.appendChild(meta);
    card.appendChild(box);
    d.getElementById('root').appendChild(card);
    return { dom, d, card, title, authorName, time, rel };
}

/* 账户抽屉（登录态实取 DOM，见 docs/evidence/modio-v116-probe.md「账户抽屉」一节） */
const MI_V116_DRAWER_HTML = `<!DOCTYPE html><html><body><main>
  <div role="menu" id="account-drawer">
    <div class="tw-p-5 md:tw-pt-8">
      <a href="/g/drg/u/rexamidalion" id="drawer-avatar">
        <img alt="User avatar" src="avatar.png">
        <div>
          <p class="tw-font-bold tw-text-md tw-truncate tw-max-w-40" id="drawer-username">Rexamidalion</p>
          <p class="tw-font-normal tw-opacity-70" id="drawer-view-profile">View profile</p>
        </div>
      </a>
      <ul class="tw-w-full tw-mb-6 tw-font-medium tw-space-y-3">
        <li><p class="tw-uppercase tw-font-normal tw-opacity-50 tw-mb-6" id="drawer-label">My account</p></li>
        <li><a href="/me/account"><span id="drawer-general">General settings</span></a></li>
        <li><a href="/me/privacy"><span id="drawer-privacy">Privacy</span></a></li>
        <li><a href="/me/access"><span id="drawer-access">Access</span></a></li>
      </ul>
      <button id="drawer-logout"> Log out </button>
    </div>
  </div>
  <div class="tw-relative"><div class="tw-fixed tw-pointer-events-none">
    <div class="tw-rounded tw-shadow-md tw-font-normal" id="avatar-tooltip">My account</div></div></div>
</main></body></html>`;

await testAsync('mod.io v1.0.16 列表页：筛选面板 Required 组与 Type 新枚举中文化，计数与正文同形词不动', async () => {
    const dom = boot(MI_V116_LIST_HTML, 'https://mod.io/g/drg/m');
    const d = dom.window.document;
    const api = dom.window.__MODS_ZH__;
    await wait(120);
    const T = id => d.getElementById(id).textContent.trim();
    assert.strictEqual(T('grp-req'), '必需', '第四组标题 Required 未翻译');
    assert.strictEqual(T('grp-type'), '类型', 'Type 组标题回归失败');
    assert.strictEqual(T('req-all'), '全部必需', 'RequiredByAll 未翻译');
    assert.strictEqual(T('req-all-n'), '364', 'Required 组计数被改动');
    assert.strictEqual(T('req-opt'), '可选', 'Optional 未翻译');
    assert.strictEqual(T('req-opt-n'), '2,735', 'Optional 计数被改动');
    assert.strictEqual(T('type-auto'), '自动验证', 'Type 组 Auto-Verified 未翻译');
    assert.strictEqual(T('type-anim'), '动画', 'Type 组 Animation 未翻译');
    /* 负例：同类结构外的同形文本（正文）不翻 */
    assert.strictEqual(T('free-tag-plain'), 'RequiredByAll', '面板外的同形正文不得翻译');
    api.setEnabled(false);
    assert.strictEqual(T('grp-req'), 'Required', '关闭后组标题未还原');
    assert.strictEqual(T('req-all'), 'RequiredByAll', '关闭后 RequiredByAll 未还原');
    api.setEnabled(true);
    assert.strictEqual(T('req-all'), '全部必需', '再次开启未恢复');
    dom.window.close();
});

await testAsync('mod.io v1.0.16 详情页：依赖说明/排序/右栏标题/相对时间缩写/Reply/占位文案中文化，UGC 与 href 不动', async () => {
    const dom = boot(MI_V116_MOD_HTML, 'https://mod.io/g/drg/m/rebindable-perks');
    const d = dom.window.document;
    const api = dom.window.__MODS_ZH__;
    await wait(120);
    const T = id => d.getElementById(id).textContent.replace(/\s+/g, ' ').trim();

    /* 依赖页说明句 + 前缀 */
    assert.strictEqual(T('dep-sentence'), '本模组的全部依赖项都必须安装才能生效。', '依赖页说明句未翻译');
    assert.strictEqual(T('dep-sort-prefix'), '排序：', '依赖排序前缀未翻译');

    /* 依赖排序是自定义外观的原生 select：枚举中文化，option value 一位不动 */
    assert.deepStrictEqual([...d.getElementById('dep-sort').options].map(o => o.textContent.trim()),
        ['最受欢迎', '更新日期', '评分最高', '文件大小', '按名称排序'], '依赖排序枚举未翻译');
    assert.deepStrictEqual([...d.getElementById('dep-sort').options].map(o => o.value),
        ['downloads_total', 'date_updated', 'ratings_weighted_aggregate', 'filesize', 'name'],
        '依赖排序 option value 被改写');

    /* 右栏分组标题（DOM 是 Title Case，CSS 才转大写） */
    assert.strictEqual(T('rail-tags'), '标签', '右栏 Tags 未翻译');
    assert.strictEqual(T('rail-creators'), '创作者', '右栏 Creators 未翻译');
    assert.strictEqual(T('rail-manual'), '手动下载文件', '右栏 Download files manually 未翻译');

    /* 相对时间缩写与复合形态 */
    assert.strictEqual(T('t-27m'), '27 分钟前', '27m ago 未翻译');
    assert.strictEqual(T('t-1h'), '1 小时前', '1h ago 未翻译');
    assert.strictEqual(T('t-2h'), '2 小时前', '2h ago 未翻译');
    assert.strictEqual(T('t-6mo'), '6 个月前', '6mo ago 未翻译');
    assert.strictEqual(T('t-2y6mo'), '2 年 6 个月前', '复合 2y 6mo ago 未翻译');
    assert.strictEqual(T('t-1w'), '1 周前', '1w ago 未翻译');
    /* 依赖卡片：时间容器在卡片锚点内（默认整棵保护），由 allow 单独放行 */
    assert.strictEqual(T('dep-card-time'), '更新于 2 年 6 个月前', '依赖卡片 Updated 2y 6mo ago 未翻译');

    /* 讨论区：placeholder 走属性通道，Reply 是动作按钮 */
    assert.strictEqual(d.getElementById('comment-input').getAttribute('placeholder'), '添加评论…',
        '讨论区输入框 placeholder 未翻译');
    assert.strictEqual(T('reply-btn'), '回复', '评论动作 Reply 未翻译');

    /* 负例：评论正文（UGC）、作者名、正文里的同形时间串、依赖卡片标题与作者都不动 */
    assert.strictEqual(T('comment-body'), 'Reply posted 3d ago, Creators take note.', '评论正文不得翻译');
    assert.strictEqual(T('comment-author'), 'Rexamidalion', '评论作者名不得翻译');
    assert.strictEqual(T('ugc-ago'), 'I last played 3d ago and 2y 6mo ago.', '正文里的同形时间不得翻译');
    assert.strictEqual(T('dep-card-title'), 'DRGLib', '依赖卡片标题不得翻译');
    assert.strictEqual(T('dep-card-author'), 'samamstar', '依赖卡片作者不得翻译');
    assert.strictEqual(T('dep-card-sub'), '订阅', '依赖卡片 Subscribe 按钮未被翻译');
    assert.strictEqual(d.getElementById('dep-card').getAttribute('href'), '/g/drg/m/drglib',
        '依赖卡片 href 被改动');

    /* 关闭开关逐字还原 */
    api.setEnabled(false);
    assert.strictEqual(T('t-27m'), '27m ago', '关闭后相对时间未还原');
    assert.strictEqual(T('dep-card-time'), 'Updated 2y 6mo ago', '关闭后卡片时间未还原');
    assert.strictEqual(T('reply-btn'), 'Reply', '关闭后 Reply 未还原');
    assert.strictEqual(T('rail-creators'), 'Creators', '关闭后右栏标题未还原');
    assert.strictEqual(d.getElementById('comment-input').getAttribute('placeholder'), 'Add a comment...',
        '关闭后 placeholder 未还原');
    api.setEnabled(true);
    assert.strictEqual(T('t-27m'), '27 分钟前', '再次开启未恢复相对时间');
    dom.window.close();
});

await testAsync('mod.io v1.0.16 账户抽屉：My account / View profile / General settings / Privacy / Access / Log out 中文化，用户名不动', async () => {
    const dom = boot(MI_V116_DRAWER_HTML, 'https://mod.io/g/drg/m/cosmetic-restriction-remover');
    const d = dom.window.document;
    const api = dom.window.__MODS_ZH__;
    await wait(120);
    const T = id => d.getElementById(id).textContent.trim();
    assert.strictEqual(T('drawer-label'), '我的账户', '抽屉 MY ACCOUNT（My account）未翻译');
    assert.strictEqual(T('drawer-view-profile'), '查看个人资料', '抽屉 View profile 未翻译');
    assert.strictEqual(T('drawer-general'), '常规设置', '抽屉 General settings 未翻译');
    assert.strictEqual(T('drawer-privacy'), '隐私', '抽屉 Privacy 未翻译');
    assert.strictEqual(T('drawer-access'), '访问权限', '抽屉 Access 未翻译');
    assert.strictEqual(T('drawer-logout'), '退出登录', '抽屉 Log out 未翻译');
    assert.strictEqual(T('avatar-tooltip'), '我的账户', '左轨头像 tooltip My account 未翻译');
    /* 负例：用户名（UGC）与头像链接落点一个字节都不动 */
    assert.strictEqual(T('drawer-username'), 'Rexamidalion', '抽屉里的用户名不得翻译');
    assert.strictEqual(d.getElementById('drawer-avatar').getAttribute('href'), '/g/drg/u/rexamidalion',
        '头像链接落点被改动');
    api.setEnabled(false);
    assert.strictEqual(T('drawer-label'), 'My account', '关闭后抽屉分组标题未还原');
    assert.strictEqual(T('drawer-logout'), 'Log out', '关闭后 Log out 未还原');
    assert.strictEqual(T('avatar-tooltip'), 'My account', '关闭后头像 tooltip 未还原');
    api.setEnabled(true);
    assert.strictEqual(T('drawer-logout'), '退出登录', '再次开启未恢复抽屉');
    dom.window.close();
});

/* ---------------- v1.0.16 code review B1：真机嵌套依赖卡片的回归 ----------------
 * 用 DOM API 重建真机结构（锚点套锚点），因为 innerHTML 会提前闭合外层 <a>，
 * 那样时间节点逃出 a[href*="/m/"]，测的是一条真机上不存在的路径。
 * 断言三件事：
 *   ① 结构守卫：时间容器**确实**落在卡片锚点内（否则这条用例又是假绿）；
 *   ② 正面：Updated 2y 6mo ago → 更新于 2 年 6 个月前；
 *   ③ 负例：标题 DRGLib 与作者 samamstar（硬 UGC）一个字节都不动，href 不变。 */
await testAsync('mod.io v1.0.16 B1 回归：真机嵌套依赖卡片（时间在 a[href*="/m/"] 内）仍能中文化且不穿透 UGC', async () => {
    const { dom, d, card, title, authorName, time, rel } = depCardDom();
    dom.window.eval(CODE);
    const api = dom.window.__MODS_ZH__;
    await wait(200);
    const txt = el => el.textContent.replace(/\s+/g, ' ').trim();

    /* ① 结构守卫：没有这一条，后面的断言可能又在测一条假路径 */
    assert.ok(time.closest('a[href*="/m/"]'), '夹具结构失真：时间容器没落在卡片锚点内');
    assert.strictEqual(card.getAttribute('href'), '/g/drg/m/drglib', '卡片 href 被改动');

    /* ② 正面：raw 通道 + allow 在 ignore 区里仍然生效 */
    assert.strictEqual(txt(time), '更新于 2 年 6 个月前', '嵌套卡片里的 Updated 2y 6mo ago 未翻译');
    assert.strictEqual(txt(rel), '2 年 6 个月', '嵌套卡片里的 2y 6mo 未翻译');

    /* ③ 负例：硬 UGC 不被 allow 穿透 */
    assert.strictEqual(txt(title), 'DRGLib', '依赖卡片标题（UGC）不得翻译');
    assert.strictEqual(txt(authorName), 'samamstar', '依赖卡片作者（UGC）不得翻译');

    /* 关闭开关逐字还原 */
    api.setEnabled(false);
    assert.strictEqual(txt(time), 'Updated 2y 6mo ago', '关闭后嵌套卡片时间未还原');
    api.setEnabled(true);
    assert.strictEqual(txt(time), '更新于 2 年 6 个月前', '再次开启未恢复嵌套卡片时间');
    dom.window.close();
});

/* ---------------- v1.0.16 code review B2：用户输入区永不被改写 ----------------
 * 缺陷成因：规则 allow 会并进全局 allow 并集（engine 的 scopedAllowSelector），
 * 旧规则写 allow: 'textarea, [placeholder]' 就让**所有** textarea 变成放行区；
 * 而文本通道原本只查 protectedNodes / originals，不查 SKIP_TAGS，
 * 于是用户在评论框里敲出的、与词库同形的草稿会被改写。
 * 修法两道：引擎文本通道硬挡 SKIP_TAGS/contenteditable；规则 allow 收窄为 [placeholder]。 */
await testAsync('mod.io v1.0.16 B2 回归：textarea 内的用户草稿与同形词永不被改写（placeholder 仍翻）', async () => {
    const dom = boot(MI_V116_MOD_HTML, 'https://mod.io/g/drg/m/rebindable-perks');
    const d = dom.window.document;
    const api = dom.window.__MODS_ZH__;
    await wait(120);

    /* 模拟用户正在输入的草稿，取**这条规则 dict 里的那条词**。
     * 关键点：ignore 区的文本本来就走不到全局词库（translateTextNode 里
     * `if (!hit && !ignored) hit = lookup(key)`），所以随便填个 Reply 测不出来；
     * 真正的暴露面是「规则自己 dict 覆盖的词」——旧 allow 写了裸 textarea，
     * lookupScoped 的 mayIgnore 分支就把草稿当成放行控件翻掉了。 */
    const box = d.getElementById('comment-input');
    box.textContent = 'Add a comment...';
    const editor = d.createElement('div');
    editor.setAttribute('contenteditable', 'true');
    editor.id = 'draft-editor';
    editor.textContent = 'Add a comment...';
    box.parentElement.appendChild(editor);
    await wait(200);

    assert.strictEqual(box.textContent, 'Add a comment...', 'textarea 内的用户草稿被改写');
    assert.strictEqual(d.getElementById('draft-editor').textContent, 'Add a comment...',
        'contenteditable 内的用户草稿被改写');
    /* 属性通道不受影响：占位文案照翻 */
    assert.strictEqual(box.getAttribute('placeholder'), '添加评论…', '占位文案未翻译（属性通道被误伤）');
    /* 词库同形词在普通容器里仍然要翻，证明这条测试不是靠整体关掉翻译通过的 */
    assert.strictEqual(d.getElementById('reply-btn').textContent.trim(), '回复',
        '评论动作 Reply 未翻译（对照组失败）');
    dom.window.close();
});

console.log('\n' + passed + ' passed, ' + failures.length + ' failed');
if (failures.length) {
    for (const f of failures) console.error('\n--- ' + f.name + '\n' + (f.error && f.error.stack || f.error));
}
/* 显式退出：jsdom 窗口/定时器不会 100% 释放，避免 CI 里挂住 */
process.exit(failures.length ? 1 : 0);
