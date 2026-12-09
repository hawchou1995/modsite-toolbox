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
      <span>Platforms:</span><div>All</div><div>Windows</div>
      <span>Date live:</span><div>All</div><div>Last day</div>
    </div>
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
    <div>Trending</div>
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
    assert.ok(d.body.textContent.includes('mod.io provides a trusted solution'), '长段营销正文不在词表，保持原文');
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
    assert.ok(d.getElementById('home-cta').textContent.includes('Want to know more about what we can do for your game or a demo?'),
        '关闭后块内文案被改动');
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

console.log('\n' + passed + ' passed, ' + failures.length + ' failed');
if (failures.length) {
    for (const f of failures) console.error('\n--- ' + f.name + '\n' + (f.error && f.error.stack || f.error));
}
/* 显式退出：jsdom 窗口/定时器不会 100% 释放，避免 CI 里挂住 */
process.exit(failures.length ? 1 : 0);
