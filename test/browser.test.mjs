/* browser.test.mjs —— jsdom 集成测试（真实 DOM + 真实 MutationObserver + 真实选择器）
 *
 * 与 smoke.test.mjs 的分工：
 *   smoke   —— 用自写最小 DOM 跑得快，验证词条/查表/开关的纯逻辑
 *   browser —— 用 jsdom 跑同一份 dist 产物，验证真实 DOM 语义：
 *              属性翻译、UGC 区域跳过、动态插入节点被 MutationObserver 接管
 */

import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert';
import { JSDOM } from 'jsdom';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist', 'mods-zh.user.js');
const CODE = readFileSync(DIST, 'utf8');

const TS_HTML = `<!DOCTYPE html><html><body>
  <nav>
    <a>Communities</a><a>Developers</a><a>Switch to legacy</a>
    <a>Get Manager</a><button>Upload</button><button>Upload package</button>
    <div class="account-menu"><a>Settings</a><a>Teams</a><a>Log Out</a></div>
  </nav>
  <form><input placeholder="Search Mods..."></form>
  <section>
    <div>Sections</div><div>All</div>
    <div>Categories</div><div>Client Mods</div><div>Dev Tools</div>
    <div>Libraries</div><div>Modpacks</div><div>Rundown Mods</div><div>Rundowns</div>
    <div>Other filters</div><div>Deprecated</div><div>NSFW</div>
    <div>Last updated</div>
    <div class="result-count"><strong>1-20</strong> of <strong>868</strong> results</div>
    <div>4 weeks ago</div>
  </section>
  <div class="package-description">A simple and easy to use mod manager</div>
  <div class="author-byline">by <a href="#author">ebkr</a></div>
  <div id="later"></div>
</body></html>`;
const TS_UPLOAD_HTML = `<!DOCTYPE html><html><body>
  <header aria-label="Header"><nav aria-label="Main"><a href="/" aria-label="Home">Home</a></nav></header>
  <main>
    <h1>Upload package</h1>
    <p class="upload__helper-text">Need help formatting your package? Check out the<!-- --> <a href="https://wiki.thunderstore.io/mods/creating-a-package">Thunderstore wiki</a>.</p>
    <p class="upload__helper-text">Review your readme before upload using the<!-- --> <a href="/tools/markdown-preview/">markdown preview tool</a>.</p>
    <p class="upload__helper-text">Uploading a large file? Check your package manifest first with the<!-- --> <a href="/tools/manifest-v1-validator/">package manifest validator</a>.</p>
    <h3>Upload file</h3><p>Upload your package as a ZIP file.</p>
    <label>Choose or drag ZIP file here<span>10GB max</span></label>
    <h3>Team</h3><p>Select the team you want your package to be associated with.</p><input placeholder="Select team"><button aria-label="Toggle options"></button><p>No teams available?</p><a>Create team</a>
    <h3>Communities</h3><p>Select communities you want your package to be listed under.</p><input placeholder="Select communities"><button aria-label="Toggle options"></button>
    <h3>Categories</h3><p>Select descriptive categories to help people discover your package.</p><p>Select a community to view available categories</p>
    <h3>Contains NSFW content</h3><p>Select if your package contains NSFW material. An "NSFW" -tag will be applied to your package.</p><button>No</button><button>Yes</button>
    <h3>Submit</h3><p>Double-check your selections and hit "Submit" when you're ready!</p><button>Reset</button><button>Submit</button>
    <p class="footer-manager__desc">Download Thunderstore Mod Manager for Windows to easily install, update, and manage your mods.</p>
    <p id="long-unmapped">This long static-looking sentence has no approved dictionary entry and must remain unchanged in the localization engine.</p>
    <footer aria-label="Developer links"><a>API Documentation</a><a>Package Format Docs</a><a>Manifest Validator</a><a>Markdown Preview</a><a>Contact Us</a><a>Privacy Policy</a><a>News</a><a>GitHub</a></footer>
  </main>
</body></html>`;

const TS_REQUIRED_HTML = `<!DOCTYPE html><html><body>
  <a class="tabs-item"><span>Required (</span><!-- react text -->0<!-- react text --><span>)</span></a>
  <div class="empty-state"><span>No dependencies</span><span>This package does not require any other packages to work.</span></div>
</body></html>`;

/* 作者列表页 /c/<社区>/p/<作者>/ —— 2026-10-26 抓自
 * https://thunderstore.io/c/gtfo/p/Kaldea/?deprecated=true 的真实 DOM 结构
 * （SVG、广告位与图片地址折叠；作者名 / 模组名 / 描述按真实内容保留，用于断言不被翻译）。
 * 展示控件下拉菜单是 Radix portal，点开才挂载到 <body>，不在此静态夹具里。 */
const TS_AUTHOR_HTML = `<!DOCTYPE html><html><body>
  <header class="page-header"><div class="page-header__content-simple"><div class="page-header__info">
    <h1 class="display display--variant--primary display--size--2 page-header__heading">Mods uploaded by <!-- -->Kaldea</h1>
  </div></div></header>
  <div class="package-search package-search--with-sidebar-ad">
    <div class="package-search__sidebar"><div class="package-search__filters">
      <details class="collapsible" open><summary class="button button--variant--secondary button--size--big button--ghost collapsible__header">Sections<svg></svg></summary>
        <div class="collapsible__content"><div role="radiogroup" class="radio-group" aria-required="false">
          <label class="radio-group__label radio-group__label--selected"><button type="button" role="radio" aria-checked="true" data-state="checked" value="all" class="radio-group__radio"><svg></svg></button><input type="radio" aria-hidden="true" checked value="all">All</label>
        </div></div></details>
      <details class="collapsible" open><summary class="button button--variant--secondary button--size--big button--ghost collapsible__header">Categories<svg></svg></summary>
        <div class="collapsible__content"><ol class="checkbox-list">
          <li><label class="checkbox-list__label checkbox-list__label--off" for="cb-client-mods"><span><button id="cb-client-mods" class="checkbox-list__icon checkbox-list__checkbox-button"><svg></svg></button>Client Mods</span><button class="checkbox-list__icon checkbox-list__exclude-button"><svg></svg></button></label></li>
          <li><label class="checkbox-list__label checkbox-list__label--off" for="cb-dev-tools"><span><button id="cb-dev-tools" class="checkbox-list__icon checkbox-list__checkbox-button"><svg></svg></button>Dev Tools</span><button class="checkbox-list__icon checkbox-list__exclude-button"><svg></svg></button></label></li>
          <li><label class="checkbox-list__label checkbox-list__label--off" for="cb-libraries"><span><button id="cb-libraries" class="checkbox-list__icon checkbox-list__checkbox-button"><svg></svg></button>Libraries</span><button class="checkbox-list__icon checkbox-list__exclude-button"><svg></svg></button></label></li>
          <li><label class="checkbox-list__label checkbox-list__label--off" for="cb-modpacks"><span><button id="cb-modpacks" class="checkbox-list__icon checkbox-list__checkbox-button"><svg></svg></button>Modpacks</span><button class="checkbox-list__icon checkbox-list__exclude-button"><svg></svg></button></label></li>
          <li><label class="checkbox-list__label checkbox-list__label--off" for="cb-rundown-mods"><span><button id="cb-rundown-mods" class="checkbox-list__icon checkbox-list__checkbox-button"><svg></svg></button>Rundown Mods</span><button class="checkbox-list__icon checkbox-list__exclude-button"><svg></svg></button></label></li>
          <li><label class="checkbox-list__label checkbox-list__label--off" for="cb-rundowns"><span><button id="cb-rundowns" class="checkbox-list__icon checkbox-list__checkbox-button"><svg></svg></button>Rundowns</span><button class="checkbox-list__icon checkbox-list__exclude-button"><svg></svg></button></label></li>
        </ol></div></details>
      <details class="collapsible" open><summary class="button button--variant--secondary button--size--big button--ghost collapsible__header">Other filters<svg></svg></summary>
        <div class="collapsible__content"><ol class="checkbox-list">
          <li><label class="checkbox-list__label checkbox-list__label--include" for="cb-deprecated"><span><button id="cb-deprecated" class="checkbox-list__icon checkbox-list__checkbox-button"><svg></svg></button>Deprecated</span></label></li>
          <li><label class="checkbox-list__label checkbox-list__label--off" for="cb-nsfw"><span><button id="cb-nsfw" class="checkbox-list__icon checkbox-list__checkbox-button"><svg></svg></button>NSFW</span></label></li>
        </ol></div></details>
    </div></div>
    <div class="package-search__content">
      <div class="package-search__search-wrapper"><div class="text-input__wrapper text-input__wrapper--variant--primary"><svg></svg><input placeholder="Search Mods..." aria-label="Search mods" id="searchInput" value="Mastaba R66"></div></div>
      <div class="package-search__top-bar"><div class="display-controls">
        <button aria-label="Card layout" type="button" id="cards-trigger" aria-haspopup="menu" aria-expanded="false" class="button button--variant--secondary display-controls__trigger display-controls__trigger--cards"><svg></svg></button>
        <button aria-label="Content width" type="button" id="view-trigger" aria-haspopup="menu" aria-expanded="false" class="button button--variant--secondary display-controls__trigger display-controls__trigger--view"><svg></svg></button>
      </div></div>
      <div class="package-search__search-params"><div class="package-search__results"><p class="package-count"><b>1-3 </b>&nbsp;of&nbsp;<b>3</b>&nbsp;results</p></div></div>
      <div class="package-search__packages"><div class="package-search__grid">
        <div class="card-package card-package--variant--card card-package--size--medium" id="card-deprecated">
          <a tabindex="-1" title="Mastaba R66 ENDFIELD STANDARD ISSUE by Kaldea" class="link card-package__media" href="/c/gtfo/p/Kaldea/Mastaba_R66_ENDFIELD_STANDARD_ISSUE/"><div class="card-package__image-tags"><div class="tag tag--variant--yellow tag--size--small tag--dark"><svg></svg>Deprecated</div></div><div class="image card-package__image-wrapper"><div class="image__content image__content--variant--primary"><img alt="" class="image__src"></div></div></a>
          <div class="card-package__content">
            <div class="card-package__info"><div class="card-package__heading"><a title="Mastaba R66 ENDFIELD STANDARD ISSUE" class="link card-package__title" href="/c/gtfo/p/Kaldea/Mastaba_R66_ENDFIELD_STANDARD_ISSUE/">Mastaba R66 ENDFIELD STANDARD ISSUE</a></div>
            <div class="card-package__author"><span class="card-package__prefix">by</span><a title="Kaldea" class="link link--variant--cyber card-package__link" href="/c/gtfo/p/Kaldea/">Kaldea</a></div></div>
            <p class="card-package__description">Mastaba R66 的终末地风格皮肤。Endfield-style Mastaba R66 skin with floating holographic markings.</p>
            <div class="card-package__tags"><a href="/c/gtfo/?includedCategories=44" class="tag tag--variant--primary tag--size--xsmall tag--dark tag--hoverable"><span>Client Mods</span></a></div>
            <div class="card-package__footer"><div class="card-package__meta"><div class="meta-item meta-item--variant--default meta-item--size--12"><svg></svg>24</div></div><span class="card-package__updated" aria-label="Last Updated"><svg></svg><span> <!-- -->2 days ago</span></span></div>
          </div>
        </div>
        <div class="card-package card-package--variant--card card-package--size--medium" id="card-ugc">
          <a tabindex="-1" title="Libraries by ebkr" class="link card-package__media" href="/c/gtfo/p/ebkr/Libraries/"><div class="image card-package__image-wrapper"><div class="image__content image__content--variant--primary"><img alt="" class="image__src"></div></div></a>
          <div class="card-package__content">
            <div class="card-package__info"><div class="card-package__heading"><a title="Libraries" class="link card-package__title" href="/c/gtfo/p/ebkr/Libraries/">Libraries</a></div>
            <div class="card-package__author"><span class="card-package__prefix">by</span><a title="ebkr" class="link link--variant--cyber card-package__link" href="/c/gtfo/p/ebkr/">ebkr</a></div></div>
            <p class="card-package__description">Deprecated NSFW 说明：All、View 与 Cards 都是用户原文的一部分。</p>
            <div class="card-package__tags"><a href="/c/gtfo/?includedCategories=8" class="tag tag--variant--primary tag--size--xsmall tag--dark tag--hoverable"><span>Libraries</span></a></div>
            <div class="card-package__footer"><div class="card-package__meta"><div class="meta-item meta-item--variant--default meta-item--size--12"><svg></svg>7</div></div><span class="card-package__updated" aria-label="Last Updated"><svg></svg><span> <!-- -->3 weeks ago</span></span></div>
          </div>
        </div>
      </div></div>
    </div>
  </div>
</body></html>`;

/* 真实 /c/riskofrain2/p/Misc/ 片段（2026-10-26 HTTP 200 SSR）：作者名恰好叫 Misc（= 界面词条），
 * 面包屑末段是非链接 <span class="breadcrumbs__segment">，空态为 package-count "No results" +
 * empty-state__title/message（bundle 中 message 为 `Team ${namespace} hasn't uploaded any mods ...`）。 */
/* 真实「无中间层级」面包屑：Home 链接 + 非链接 <span class="breadcrumbs__segment">。
 * 2026-10-26 抓取的 4 个页面（HTTP 200）都是这个结构，末段是**固定 UI**，不是名称：
 *   /communities/                → 面包屑 "Communities"（h1 同名）
 *   /package/create/             → 面包屑 "Upload"（h1 "Upload package"）
 *   /tools/markdown-preview/     → 面包屑 "Markdown Preview"（h1 同名）
 *   /tools/manifest-v1-validator/→ 面包屑 "Manifest Validator"（h1 同名）
 * 与作者/包详情的「末段=动态名称」共用同一个 class，因此保护必须按页型收窄。 */
function breadcrumbPageHTML(label, heading) {
    return `<!DOCTYPE html><html><body>
  <div class="breadcrumbs breadcrumbs--variant--default breadcrumbs--size--medium">
    <a aria-label="Home" data-state="closed" class="link  breadcrumbs__segment breadcrumbs__homelink" href="/" data-discover="true"><span class="breadcrumbs__item-content"><svg></svg></span></a>
    <span class="breadcrumbs__segment"><span class="breadcrumbs__item-content"><span class="breadcrumbs__item-label">${label}</span></span></span>
  </div>
  <header class="page-header page-header--simple"><div class="page-header__content-simple"><div class="page-header__info">
    <h1 class="display display--variant--primary display--size--2 page-header__heading">${heading}</h1>
  </div></div></header>
</body></html>`;
}

const BREADCRUMB_PAGES = [
    ['https://thunderstore.io/communities/', 'communities', 'Communities', 'Communities', '社区', '社区'],
    ['https://thunderstore.io/package/create/', 'upload', 'Upload', 'Upload package', '上传', '上传包'],
    ['https://thunderstore.io/tools/markdown-preview/', 'global', 'Markdown Preview', 'Markdown Preview', 'Markdown 预览', 'Markdown 预览'],
    ['https://thunderstore.io/tools/manifest-v1-validator/', 'global', 'Manifest Validator', 'Manifest Validator', '清单校验器', '清单校验器'],
];

const TS_AUTHOR_MISC_HTML = `<!DOCTYPE html><html><body>
  <nav class="breadcrumbs breadcrumbs--variant--default breadcrumbs--size--medium">
    <a aria-label="Home" class="link breadcrumbs__segment breadcrumbs__homelink" href="/"><span class="breadcrumbs__item-content"><svg></svg></span></a>
    <a class="link link--variant--cyber breadcrumbs__segment" href="/communities/"><span class="breadcrumbs__item-content"><span class="breadcrumbs__item-label">Communities</span></span></a>
    <a class="link link--variant--cyber breadcrumbs__segment" href="/c/riskofrain2/"><span class="breadcrumbs__item-content"><span class="breadcrumbs__item-label">Risk of Rain 2</span></span></a>
    <span class="breadcrumbs__segment"><span class="breadcrumbs__item-content"><span class="breadcrumbs__item-label">Misc</span></span></span>
  </nav>
  <section class="page team">
    <header class="page-header page-header--simple"><div class="page-header__content-simple"><div class="page-header__info">
      <h1 class="display display--variant--primary display--size--2 page-header__heading">Mods uploaded by <!-- -->Misc</h1>
    </div></div></header>
    <div class="package-search package-search--with-sidebar-ad">
      <div class="package-search__sidebar"><div class="package-search__filters">
        <details class="collapsible" open><summary class="button button--variant--secondary button--size--big button--ghost collapsible__header">Sections<svg></svg></summary>
          <div class="collapsible__content"><div role="radiogroup" class="radio-group" aria-required="false">
            <label class="radio-group__label radio-group__label--unselected"><button type="button" role="radio" aria-checked="false" value="all" class="radio-group__radio"><svg></svg></button><input type="radio" value="all">All</label>
            <div class="radio-group__divider" role="presentation"></div>
            <label class="radio-group__label radio-group__label--selected"><button type="button" role="radio" aria-checked="true" value="mods" class="radio-group__radio"><svg></svg></button><input type="radio" checked value="mods">Mods</label>
            <label class="radio-group__label radio-group__label--unselected"><button type="button" role="radio" aria-checked="false" value="modpacks" class="radio-group__radio"><svg></svg></button><input type="radio" value="modpacks">Modpacks</label>
          </div></div></details>
      </div></div>
      <div class="package-search__content">
        <div class="package-search__search-params"><div class="package-search__results"><p class="package-count">No results</p></div></div>
        <div class="package-search__packages"><div class="empty-state no-result">
          <div class="empty-state__icon no-result__ghostbounce"><svg></svg></div>
          <div class="no-result__info">
            <span class="empty-state__title ">It's empty in here</span>
            <span class="empty-state__message ">Team Misc hasn't uploaded any mods for this community yet.</span>
          </div>
        </div></div>
      </div>
    </div>
  </section>
</body></html>`;

/* 极简作者页：只保留面包屑非链接末段 + 页头 + Sections 侧栏，用于把作者名换成任意与 UI 同串的值。
 * splitHeading=true 复现 React 注释拆节点的真实形态，false 复现单文本节点形态。 */
function authorPageHTML(name, splitHeading) {
    const heading = splitHeading ? 'Mods uploaded by <!-- -->' + name : 'Mods uploaded by ' + name;
    return `<!DOCTYPE html><html><body>
  <nav class="breadcrumbs breadcrumbs--variant--default breadcrumbs--size--medium">
    <a aria-label="Home" class="link breadcrumbs__segment breadcrumbs__homelink" href="/"><span class="breadcrumbs__item-content"><svg></svg></span></a>
    <a class="link link--variant--cyber breadcrumbs__segment" href="/communities/"><span class="breadcrumbs__item-content"><span class="breadcrumbs__item-label">Communities</span></span></a>
    <span class="breadcrumbs__segment"><span class="breadcrumbs__item-content"><span class="breadcrumbs__item-label">${name}</span></span></span>
  </nav>
  <section class="page team">
    <header class="page-header page-header--simple"><div class="page-header__content-simple"><div class="page-header__info">
      <h1 class="display display--variant--primary display--size--2 page-header__heading">${heading}</h1>
    </div></div></header>
    <div class="package-search package-search--with-sidebar-ad"><div class="package-search__sidebar"><div class="package-search__filters">
      <details class="collapsible" open><summary class="button button--variant--secondary button--size--big button--ghost collapsible__header">Sections<svg></svg></summary>
        <div class="collapsible__content"><div role="radiogroup" class="radio-group">
          <label class="radio-group__label radio-group__label--unselected"><button type="button" role="radio" aria-checked="false" value="all" class="radio-group__radio"><svg></svg></button><input type="radio" value="all">All</label>
          <label class="radio-group__label radio-group__label--selected"><button type="button" role="radio" aria-checked="true" value="mods" class="radio-group__radio"><svg></svg></button><input type="radio" checked value="mods">Mods</label>
        </div></div></details>
    </div></div></div>
  </section>
</body></html>`;
}

const NX_HTML = `<!DOCTYPE html><html><body>
  <nav><a>MODS</a><a>COLLECTIONS</a></nav>
  <button aria-label="Show search"></button>
  <div>Endorsements</div><div>Unique DLs</div><div>Virus scan</div>
  <div>Virus scan</div><div>Requirements</div>
  <div>06 September 2026, 6:22AM</div><div>122,730 results</div>
  <div class="mod-description">The Unofficial Patch fixes hundreds of bugs</div>
</body></html>`;

const NX_GAMES_HTML = `<!DOCTYPE html><html><body>
  <nav><button>Media</button><button>Community</button><button>Support</button><button>Search/</button><button>Upload</button>
    <button aria-label="Show notifications"></button><a aria-label="View messages"></a><button>Unread notifications</button>
    <button aria-label="Open profile menu"></button><button aria-label="Open navigation menu"></button></nav>
  <h1>All games</h1><p><span>Choose from</span> <b>5,619</b> <span>games</span> <span>to mod</span></p>
  <p>Affiliate link</p><p>Get games to mod, cheaper.</p><a>Discover offers</a>
  <button>Game</button><input placeholder="Search game"><button>Game genre</button>
  <label>Action <span>(952)</span></label><label>Dungeon crawl <span>(20)</span></label><label>Third-Person Shooter <span>(61)</span></label>
  <button>Vortex Support</button><div>No. of mods</div><div>No. of collections</div><button>Collections</button><button aria-label="Bookmark Skyrim Special Edition"></button>
  <a class="game-name">Skyrim Special Edition</a>
  <div class="mod-title">Sample Mod Name</div><div class="mod-description">About this mod</div>
  <footer><h3>Support Nexus Mods</h3><h3>Discover</h3><h3>Network stats</h3><a>Statistics</a><a>Careers</a><a>About us</a><a>Premium features</a>
    <a title="Join us on Discord"></a><span>Kudos</span><span>Served in 0.571s</span></footer>
</body></html>`;

const NX_GAME_HTML = `<!DOCTYPE html><html><body>
  <h2>Trending Mods</h2><a>View all</a><div>No. of endorsements</div>
  <h2>Collections</h2><a>View all</a><h2>Mods</h2>
  <div role="radiogroup" aria-label="Mods filter"><button>New</button><button>Updated</button><button>Trending</button><button>Popular</button><button>Surprise</button></div>
  <button aria-label="Time">All time</button><h2>Media</h2><div role="radiogroup" aria-label="Media filter"><button>Popular</button></div>
  <h2>Latest news</h2><a class="game-name">Skyrim Special Edition</a><div class="mod-title">Sample Mod Name</div>
</body></html>`;

const NX_NEXT_HOME_HTML = `<!DOCTYPE html><html><body>
  <h1>Welcome back,</h1><span class="profile-name">SampleUser</span>
  <button>My games</button><a>Tracking centre</a><a>Download history</a><a>My content</a><a>Add game</a>
  <h2>Trending Mods</h2><h2>Hot Collections</h2><h2>Latest news</h2>
  <button>New</button><button>Updated</button><button>Trending</button><button>Popular</button><button>Surprise</button>
  <button aria-label="Time">All time</button><div class="mod-title">Sample Mod Name</div>
</body></html>`;
const NX_COLLECTION_HTML = `<!DOCTYPE html><html><body>
  <h1>All collections</h1><button>Hide filters</button>
  <button>Game</button><input aria-label="games" placeholder="Search game"><button aria-label="Show games"></button>
  <button>Game version</button><label>1.6.1170.0</label>
  <button>Category</button><label>Essentials <span>(472)</span></label><label>Miscellaneous (598)</label><label>Themed (496)</label>
  <button>Badge</button><label>Official (5)</label><label>Top Pick (10)</label>
  <button>Included Mods</button><label>Collection (4,843)</label><label>Wabbajack list (26)</label>
  <button>Tags</button><input aria-label="Tags"><button>Adult Content</button><label>Hide adult content</label>
  <button>Show filters</button><button>Filter</button><button>Sort</button><button aria-label="Sort by">Highest rated</button>
  <button aria-label="Collections per page">20 items</button><button title="Previous page">Previous page</button><button title="Next page">Next page</button>
  <input aria-label="Jump to page"><button>Go</button>
  <a href="/games/skyrimspecialedition/collections/sample" class="collection-title">Themed</a>
  <p class="collection-description">This collection summary contains original author-written text.</p>
</body></html>`;

const NX_MEDIA_HTML = `<!DOCTYPE html><html><body>
  <h1>Skyrim Special Edition images</h1><button>Hide filters</button><button>Category</button>
  <label>Aesthetics (114,405)</label><label>Combat (4,243)</label><label>Funny (4,543)</label>
  <label>Misc (45,290)</label><label>Narrative (6,156)</label><label>Poses (25,776)</label>
  <label>Screenshot Community Event #18 (3,243)</label><button>Content options</button>
  <button>Show filters</button><button>Filter</button><button>Sort</button><button aria-label="Sort by">Recently added</button>
  <button aria-label="Sort direction">Desc</button><button aria-label="Media per page">20 items</button>
  <button title="Previous page">Previous page</button><button title="Next page">Next page</button>
  <a href="/games/skyrimspecialedition/images/123" class="media-title">Aesthetics</a>
  <p class="media-description">A user-written media description.</p>
</body></html>`;

const NX_NEWS_HTML = `<!DOCTYPE html><html><body>
  <h1>News &amp; Updates</h1><select><option>Jump</option></select>
  <select><option>All time</option><option>24 hrs</option><option>7 days</option><option>14 days</option><option>30 days</option><option>1 year</option><option>Range...</option></select>
  <input placeholder="From"><input placeholder="To">
  <select><option>Recent</option><option>Title</option><option>Author</option><option>Last Comment</option></select>
  <select><option>Asc</option><option>Desc</option></select>
  <select><option>20 items</option><option>40 items</option><option>60 items</option><option>80 items</option></select>
  <button>Learn more</button><h2>Trending Mods</h2>
  <article class="featured-article"><h2>Cyberpunk Modathon 2026</h2><p>Support</p><p>Dwarven Man</p><p>NexusSiteBot</p><p>Dwemer Man</p><p>A simple user description</p><span>readme.txt</span></article>
</body></html>`;
const NX_FORUM_HTML = `<!DOCTYPE html><html><body>
  <nav><a>Browse</a><a>Game Communities</a><a>Forums</a><a>Online Users</a><a>Guidelines</a><a>Staff</a>
    <a>Search</a><a>Events</a><a>Activity</a><a>Explore</a><a>Everywhere</a><a>Topics</a><a>Members</a>
    <a>Community Activity</a><a>Popular Game Communities</a><a>Active Topics</a><a>Tell a friend</a>
    <a>Email</a><a>Share</a><a>Contact Us</a><a>Cookies</a><span>Existing user? Sign In</span></nav>
  <a href="/forum/3-site-updates/">Site Updates</a>
  <a class="ipsDataItem_title" href="/topic/123-site-updates/">Site Updates</a>
  <div class="ipsType_richText">Site Updates</div>
  <div class="ipsDataItem_lastPoster"><span class="ipsDataItem_lastPoster__title">NexusSiteBot</span></div>
  <a href="/forum/12-vortex-support/">Vortex Support</a>
</body></html>`;
const NX_SUPPORT_HTML = `<!DOCTYPE html><html><body>
  <input placeholder="Search the knowledge base"><h2>Policies and Guidelines</h2>
  <h2>Frequently Asked Questions</h2><a>Account Settings</a><a>Website Features</a>
  <div class="prose">A help article about account settings stays in English.</div>
</body></html>`;
const NX_API_HTML = `<!DOCTYPE html><html><body>
  <h2>Legacy APIs</h2><h2>API Stability</h2><h2>Upcoming Changes</h2>
  <button>Request samples</button><button>Response samples</button><h3>Responses</h3>
  <div>PATH PARAMETERS</div><div>QUERY PARAMETERS</div><div>REQUEST BODY SCHEMA:</div>
  <button>Copy</button><button>Expand all</button><button>Collapse all</button><div>AUTHORIZATIONS:</div>
  <pre>GET /v1/games</pre><div class="prose">An API explanation remains unchanged.</div>
</body></html>`;
const NX_ACCOUNT_HTML = `<!DOCTYPE html><html><body>
  <label>Email or Username</label><input aria-label="Email or Username" value="account@example.test">
  <a>Forgot your Password?</a><span>Need an account?</span><a>Register here</a><button>Sign out</button>
  <span class="profile-name">SampleUser</span>
</body></html>`;
const NX_MOD_UI_HTML = `<!DOCTYPE html><html><body>
  <h2>Exclusive media content and more</h2><h3>File information</h3>
  <h3>Credits and distribution permission</h3><h3>Author notes</h3><h3>File credits</h3>
  <a>Donation Points system</a><a>See who endorsed this mod</a><button>Link a new video</button>
  <button>Tracking</button><button>Endorse</button><button>Vote</button>
  <div class="mod-title">Dwarven Man</div><div class="author-byline">NexusSiteBot</div>
  <div class="mod-description">A simple user description</div><a class="file-name">readme.txt</a>
  <article class="featured-article">Dwemer Man</article>
</body></html>`;

/* winSetup 在脚本 eval 之前执行：时序夹具用它在 window 上放大防抖/静默期，
 * 让断言上限与被测量解耦（否则阈值等于被测量，负载一抖就误报）。 */
function boot(html, url, winSetup) {
    const dom = new JSDOM(html, { url, runScripts: 'outside-only', pretendToBeVisual: true });
    if (winSetup) winSetup(dom.window);
    dom.window.eval(CODE);
    return dom;
}

/** 解析期夹具：先跑脚本（body 为空），再注入 body，模拟解析器把 HTML 逐段交给 DOM */
function bootParse(html, url, winSetup) {
    const dom = new JSDOM('<!DOCTYPE html><html><head><title>raw title</title></head><body></body></html>', {
        url, runScripts: 'outside-only', pretendToBeVisual: true,
    });

    if (winSetup) winSetup(dom.window);
    dom.window.eval(CODE);
    return dom;
}

/* 时序夹具：把防抖放大到 1000ms，断言上限用 300ms。
 * 阈值与被测量解耦后，「首批翻译没等防抖」才是一个有余量的断言。 */
const slowDebounce = w => { w.__MODS_ZH_DEBOUNCE_MS__ = 1000; };

const wait = ms => new Promise(r => setTimeout(r, ms));
let passed = 0;
const failures = [];

async function test(name, fn) {
    try {
        await fn();
        passed++;
        console.log('  ok   ' + name);
    } catch (e) {
        failures.push({ name, error: e });
        console.log('  FAIL ' + name + ' -> ' + e.message);
    }
}

console.log('[jsdom · Thunderstore]');

await test('页面文本被替换且 UGC 原文保留', async () => {
    const dom = boot(TS_HTML, 'https://thunderstore.io/c/gtfo/');
    const d = dom.window.document;
    const t = d.body.textContent;
    assert.ok(t.includes('社区'), 'Communities 未翻译：' + t);
    assert.ok(t.includes('上传'), 'Upload 未翻译');
    assert.ok(t.includes('上传包'), 'Upload package 未翻译');
    assert.ok(t.includes('开发者'), 'Developers 未翻译');
    assert.ok(t.includes('切换到旧版'), 'Switch to legacy 未翻译');
    assert.ok(t.includes('获取管理器'), 'Get Manager 未翻译');
    assert.ok(t.includes('设置'), 'Settings 未翻译');
    assert.ok(t.includes('团队'), 'Teams 未翻译');
    assert.ok(t.includes('退出登录'), 'Log Out 未翻译');
    assert.ok(t.includes('分类'), 'Categories 未翻译');
    assert.ok(t.includes('客户端模组'), 'Client Mods 未翻译');
    assert.ok(t.includes('开发工具'), 'Dev Tools 未翻译');
    assert.ok(t.includes('库'), 'Libraries 未翻译');
    assert.ok(t.includes('整合包'), 'Modpacks 未翻译');
    assert.ok(t.includes('远征序列模组'), 'Rundown Mods 未翻译');
    assert.ok(t.includes('远征序列'), 'Rundowns 未翻译');
    assert.ok(t.includes('最后更新'), 'Last updated 未翻译');
    assert.ok(t.includes('1-20， 共 868 条结果') || t.includes('1-20，共 868 条结果'), '拆分节点结果计数未翻译：' + t);
    assert.ok(t.includes('4 周前'), '相对时间未翻译');
    assert.strictEqual(d.querySelector('.author-byline').textContent, '作者 ebkr', '作者前缀 by 未翻译');
    assert.strictEqual(d.querySelector('.author-byline a').textContent, 'ebkr', '作者名不应翻译');
    assert.strictEqual(
        d.querySelector('.package-description').textContent,
        'A simple and easy to use mod manager'
    );
    dom.window.close();
});

await test('placeholder 属性被翻译', async () => {
    const dom = boot(TS_HTML, 'https://thunderstore.io/c/gtfo/');
    assert.strictEqual(dom.window.document.querySelector('input').getAttribute('placeholder'), '搜索模组…');
    dom.window.close();
});

await test('上传页静态文案、控件属性与链接均本地化', async () => {
    const dom = boot(TS_UPLOAD_HTML, 'https://thunderstore.io/package/create/');
    const d = dom.window.document;
    const text = d.body.textContent.replace(/\s+/g, ' ');

    assert.ok(text.includes('上传包'), 'Upload package 标题');
    assert.ok(text.includes('需要帮助格式化软件包？请查看'), '格式帮助说明');
    assert.ok(text.includes('Thunderstore Wiki'), 'Wiki 链接文字');
    assert.ok(text.includes('上传前请先检查 README，并使用'), 'README 帮助说明');
    assert.ok(text.includes('Markdown 预览工具'), 'Markdown 工具链接文字');
    assert.ok(text.includes('上传大文件前，请先使用'), '大文件帮助说明');
    assert.ok(text.includes('软件包清单校验器'), 'manifest validator 链接文字');
    assert.ok(text.includes('上传文件') && text.includes('ZIP 文件'), '上传文件区');
    assert.ok(text.includes('最大 10 GB'), '文件大小限制');
    assert.ok(text.includes('选择要与此软件包关联的团队'), 'Team 说明');
    assert.ok(text.includes('没有可用的团队？') && text.includes('创建团队'), '团队空态');
    assert.ok(text.includes('选择要列出此软件包的社区'), 'Communities 说明');
    assert.ok(text.includes('选择描述性分类'), 'Categories 说明');
    assert.ok(text.includes('包含 NSFW 内容') && text.includes('添加“NSFW”标签'), 'NSFW 说明');
    assert.ok(text.includes('否') && text.includes('是'), 'No/Yes 开关');
    assert.ok(text.includes('重置') && text.includes('提交'), 'Reset/Submit 按钮');
    assert.ok(text.includes('下载 Windows 版 Thunderstore 模组管理器，轻松安装、更新和管理你的模组。'), '超过长度阈值的精确 UI 词条应翻译');
    assert.strictEqual(d.querySelector('#long-unmapped').textContent, 'This long static-looking sentence has no approved dictionary entry and must remain unchanged in the localization engine.');

    assert.strictEqual(d.querySelectorAll('input')[0].getAttribute('placeholder'), '选择团队');
    assert.strictEqual(d.querySelectorAll('input')[1].getAttribute('placeholder'), '选择社区');
    assert.strictEqual(d.querySelector('button[aria-label="切换选项"]')?.getAttribute('aria-label'), '切换选项');
    assert.strictEqual(d.querySelector('header').getAttribute('aria-label'), '页眉');
    assert.strictEqual(d.querySelector('nav').getAttribute('aria-label'), '主要内容');
    assert.strictEqual(d.querySelector('a[aria-label="首页"]').getAttribute('href'), '/');
    assert.strictEqual(d.querySelector('a[href="https://wiki.thunderstore.io/mods/creating-a-package"]').getAttribute('href'), 'https://wiki.thunderstore.io/mods/creating-a-package');
    dom.window.close();
});

await test('Required React 分段计数与 /required 空态被翻译', async () => {
    const dom = boot(TS_REQUIRED_HTML, 'https://thunderstore.io/c/gtfo/p/BepInEx/BepInExPack_GTFO/required');
    const d = dom.window.document;
    assert.strictEqual(dom.window.__MODS_ZH__.page, 'package');
    assert.strictEqual(d.querySelector('.tabs-item').textContent, '必需依赖（0）');
    assert.ok(d.body.textContent.includes('没有依赖项'));
    assert.ok(d.body.textContent.includes('此软件包无需依赖其他软件包即可运行。'));
    dom.window.close();
});

await test('React 注释拆分的单复数结果计数正确且关闭后还原', async () => {
    const html = `<!DOCTYPE html><html><body>
      <p class="package-count"><b>1-20 </b>&nbsp;of&nbsp;<b>868</b>&nbsp;result<!-- -->s</p>
      <p class="package-count"><b>1-1 </b>&nbsp;of&nbsp;<b>1</b>&nbsp;result</p>
    </body></html>`;
    const dom = boot(html, 'https://thunderstore.io/c/gtfo/');
    const [plural, singular] = dom.window.document.querySelectorAll('.package-count');
    const nbsp = String.fromCharCode(160);
    const originals = ['1-20 ' + nbsp + 'of' + nbsp + '868' + nbsp + 'results', '1-1 ' + nbsp + 'of' + nbsp + '1' + nbsp + 'result'];

    assert.strictEqual(plural.textContent, '1-20，共 868 条结果');
    assert.strictEqual(singular.textContent, '1-1，共 1 条结果');
    const api = dom.window.__MODS_ZH__;
    assert.strictEqual(api.stats.nodes, 4, '拆分复数计数只应统计两个标签各自的 of 和结果词');
    api.rescan();
    assert.strictEqual(api.stats.nodes, 4, '重复扫描不得重复计数');
    dom.window.__MODS_ZH__.setEnabled(false);
    assert.deepStrictEqual([plural.textContent, singular.textContent], originals, '关闭后须还原原始 React 文本节点');
    dom.window.close();
});

await test('动态筛选器、排序菜单、分页与 aria-label 被翻译', async () => {
    const html = '<!DOCTYPE html><html><body><div id="late"></div></body></html>';
    const dom = boot(html, 'https://thunderstore.io/c/lethal-company/');
    const d = dom.window.document;
    d.getElementById('late').innerHTML = `
      <section>
        <h2>Filters</h2><button aria-label="Close"></button>
        <div role="combobox">Last updated</div>
        <button aria-label="Card layout"></button><button aria-label="Content width"></button>
        <div role="listbox"><div role="option">Newest</div><div role="option">Most downloaded</div><div role="option">Top rated</div></div>
        <div>Sections</div><button>All</button><button>Mods</button><button>Asset Replacements</button><button>APIs &amp; Libraries</button><button>Modpacks</button>
        <div>Other filters</div><button>Deprecated</button><button>NSFW</button>
        <span aria-label="Last Updated">4 hours ago</span>
        <nav aria-label="Pagination"><button>Next</button></nav>
      </section>`;
    await wait(300);
    const text = d.body.textContent.replace(/\s+/g, ' ');

    assert.strictEqual(d.querySelector('#late h2').textContent, '筛选器', '动态插入的 Filters 标题必须翻译');
    for (const [expected, source] of [
        ['最后更新', 'Last updated'], ['最新发布', 'Newest'], ['下载量最多', 'Most downloaded'],
        ['评分最高', 'Top rated'], ['分区', 'Sections'], ['全部', 'All'], ['模组', 'Mods'],
        ['资源替换', 'Asset Replacements'], ['API 与库', 'APIs & Libraries'], ['整合包', 'Modpacks'],
        ['其他筛选', 'Other filters'], ['已弃用', 'Deprecated'], ['成人内容', 'NSFW'],
        ['4 小时前', '4 hours ago'], ['下一页', 'Next'],
    ]) assert.ok(text.includes(expected), `${source} 未翻译：${text}`);

    assert.strictEqual(d.querySelector('button[aria-label="关闭"]')?.getAttribute('aria-label'), '关闭');
    assert.strictEqual(d.querySelector('button[aria-label="卡片布局"]')?.getAttribute('aria-label'), '卡片布局');
    assert.strictEqual(d.querySelector('button[aria-label="内容宽度"]')?.getAttribute('aria-label'), '内容宽度');
    assert.strictEqual(d.querySelector('span[aria-label="最后更新"]')?.getAttribute('aria-label'), '最后更新');
    assert.strictEqual(d.querySelector('nav').getAttribute('aria-label'), '分页');
    dom.window.close();
});

console.log('[jsdom · Thunderstore 作者列表页]');

await test('作者列表页固定 UI（筛选器/展示控件/徽标/分类标签）中文化且 UGC 原文保留', async () => {
    const dom = boot(TS_AUTHOR_HTML, 'https://thunderstore.io/c/gtfo/p/Kaldea/?deprecated=true');
    const d = dom.window.document;
    const api = dom.window.__MODS_ZH__;

    assert.strictEqual(api.page, 'author', '作者列表页须识别为独立页型并复用社区列表词条');
    assert.strictEqual(d.querySelector('.page-header__heading').textContent, '上传者 Kaldea', '页头只翻前缀，作者名保持原文');

    const sidebar = d.querySelector('.package-search__filters').textContent;
    for (const [expected, source] of [
        ['分区', 'Sections'], ['全部', 'All'], ['分类', 'Categories'],
        ['客户端模组', 'Client Mods'], ['开发工具', 'Dev Tools'], ['库', 'Libraries'],
        ['整合包', 'Modpacks'], ['远征序列模组', 'Rundown Mods'], ['远征序列', 'Rundowns'],
        ['其他筛选', 'Other filters'], ['已弃用', 'Deprecated'], ['成人内容', 'NSFW'],
    ]) assert.ok(sidebar.includes(expected), `${source} 未翻译：${sidebar}`);

    assert.strictEqual(d.querySelector('.display-controls__trigger--cards').getAttribute('aria-label'), '卡片布局');
    assert.strictEqual(d.querySelector('.display-controls__trigger--view').getAttribute('aria-label'), '内容宽度');
    assert.strictEqual(d.querySelector('.package-count').textContent, '1-3，共 3 条结果');

    const deprecatedCard = d.getElementById('card-deprecated');
    assert.strictEqual(deprecatedCard.querySelector('.card-package__title').textContent, 'Mastaba R66 ENDFIELD STANDARD ISSUE', '模组名不得翻译');
    assert.strictEqual(deprecatedCard.querySelector('.card-package__link').textContent, 'Kaldea', '作者名不得翻译');
    assert.strictEqual(deprecatedCard.querySelector('.card-package__prefix').textContent, '作者');
    assert.strictEqual(deprecatedCard.querySelector('.card-package__description').textContent,
        'Mastaba R66 的终末地风格皮肤。Endfield-style Mastaba R66 skin with floating holographic markings.', '描述不得翻译');
    assert.strictEqual(deprecatedCard.querySelector('.card-package__image-tags .tag').textContent, '已弃用', '卡片弃用徽标未翻译');
    assert.strictEqual(deprecatedCard.querySelector('.card-package__tags .tag').textContent, '客户端模组', '卡片分类标签未翻译');
    assert.strictEqual(deprecatedCard.querySelector('.card-package__updated').getAttribute('aria-label'), '最后更新');
    assert.ok(deprecatedCard.querySelector('.card-package__updated').textContent.includes('2 天前'));

    // UGC 与界面词条同串：模组名/描述/作者名保持原文，分类标签（界面枚举）照常翻译
    const ugcCard = d.getElementById('card-ugc');
    assert.strictEqual(ugcCard.querySelector('.card-package__title').textContent, 'Libraries', '与 UI 词条同串的模组名不得翻译');
    assert.strictEqual(ugcCard.querySelector('.card-package__link').textContent, 'ebkr');
    assert.strictEqual(ugcCard.querySelector('.card-package__description').textContent,
        'Deprecated NSFW 说明：All、View 与 Cards 都是用户原文的一部分。', '描述内与 UI 同串的文字不得翻译');
    assert.strictEqual(ugcCard.querySelector('.card-package__tags .tag').textContent, '库', '同一串出现在分类标签里仍应翻译');

    // 链接与属性不得被改写（title 在翻译白名单里，但内容是 UGC）
    const media = deprecatedCard.querySelector('.card-package__media');
    assert.strictEqual(media.getAttribute('title'), 'Mastaba R66 ENDFIELD STANDARD ISSUE by Kaldea');
    assert.strictEqual(media.getAttribute('href'), '/c/gtfo/p/Kaldea/Mastaba_R66_ENDFIELD_STANDARD_ISSUE/');
    assert.strictEqual(deprecatedCard.querySelector('.card-package__title').getAttribute('href'),
        '/c/gtfo/p/Kaldea/Mastaba_R66_ENDFIELD_STANDARD_ISSUE/');

    const search = d.getElementById('searchInput');
    assert.strictEqual(search.getAttribute('placeholder'), '搜索模组…');
    assert.strictEqual(search.getAttribute('aria-label'), '搜索模组');
    assert.strictEqual(search.value, 'Mastaba R66', '输入值必须保持原文');
    dom.window.close();
});

await test('展示控件下拉菜单动态挂载与关闭重开都被翻译', async () => {
    const dom = boot(TS_AUTHOR_HTML, 'https://thunderstore.io/c/gtfo/p/Kaldea/');
    const d = dom.window.document;
    const openMenu = (name, header, options) => {
        const menu = d.createElement('div');
        menu.className = 'display-controls__menu display-controls__menu--' + name;
        menu.setAttribute('role', 'menu');
        menu.innerHTML = '<div class="display-controls__header">' + header + '</div>' + options.map(([value, label]) =>
            '<div class="display-controls__option display-controls__option--' + value + '" role="menuitemradio">' +
            '<button type="button"><svg></svg>' + label + '</button></div>').join('');
        d.body.appendChild(menu);
        return menu;
    };

    const cardsMenu = openMenu('cards', 'Cards', [['grid', 'Grid'], ['list', 'List']]);
    const viewMenu = openMenu('view', 'View', [['compact', 'Compact'], ['wide', 'Wide']]);
    await wait(300);

    const text = d.body.textContent.replace(/\s+/g, ' ');
    for (const [expected, source] of [['卡片', 'Cards'], ['网格', 'Grid'], ['列表', 'List'],
        ['视图', 'View'], ['紧凑', 'Compact'], ['宽屏', 'Wide']]) {
        assert.ok(text.includes(expected), `${source} 未翻译：${text}`);
    }

    // 动态挂载的按钮属性同样要被翻译
    const lateTrigger = d.createElement('button');
    lateTrigger.setAttribute('aria-label', 'Card layout');
    d.body.appendChild(lateTrigger);
    await wait(300);
    assert.strictEqual(lateTrigger.getAttribute('aria-label'), '卡片布局', '动态节点属性未被翻译');

    // Radix 关闭即卸载菜单节点；重开是全新节点，必须被 MutationObserver 再次接管
    cardsMenu.remove();
    viewMenu.remove();
    await wait(200);
    const reopened = openMenu('cards', 'Cards', [['grid', 'Grid'], ['list', 'List']]);
    await wait(300);
    assert.strictEqual(reopened.querySelector('.display-controls__header').textContent, '卡片');
    assert.deepStrictEqual(
        [...reopened.querySelectorAll('.display-controls__option button')].map(b => b.textContent),
        ['网格', '列表'],
        '重开的菜单节点必须被再次翻译'
    );
    dom.window.close();
});

await test('作者列表页关闭中文化后逐字还原', async () => {
    const dom = boot(TS_AUTHOR_HTML, 'https://thunderstore.io/c/gtfo/p/Kaldea/?deprecated=true');
    const d = dom.window.document;
    const api = dom.window.__MODS_ZH__;
    api.setEnabled(false);

    assert.strictEqual(d.querySelector('.page-header__heading').textContent, 'Mods uploaded by Kaldea');
    const sidebar = d.querySelector('.package-search__filters').textContent;
    for (const source of ['Sections', 'All', 'Client Mods', 'Dev Tools', 'Libraries', 'Modpacks',
        'Rundown Mods', 'Rundowns', 'Other filters', 'Deprecated', 'NSFW']) {
        assert.ok(sidebar.includes(source), `${source} 未还原：${sidebar}`);
    }
    assert.strictEqual(d.querySelector('.display-controls__trigger--cards').getAttribute('aria-label'), 'Card layout');
    assert.strictEqual(d.getElementById('searchInput').getAttribute('placeholder'), 'Search Mods...');
    assert.strictEqual(d.getElementById('searchInput').value, 'Mastaba R66');
    assert.strictEqual(d.querySelector('#card-deprecated .card-package__image-tags .tag').textContent, 'Deprecated');
    assert.strictEqual(d.querySelector('#card-deprecated .card-package__prefix').textContent, 'by');

    api.setEnabled(true);
    assert.strictEqual(d.querySelector('.page-header__heading').textContent, '上传者 Kaldea');
    dom.window.close();
});

await test('作者名与界面词条同串：标题前缀与固定 UI 照翻，作者名与面包屑保持原字节', async () => {
    const dom = boot(TS_AUTHOR_MISC_HTML, 'https://thunderstore.io/c/riskofrain2/p/Misc/');
    const d = dom.window.document;
    assert.strictEqual(dom.window.__MODS_ZH__.page, 'author');
    assert.strictEqual(d.querySelector('.page-header__heading').textContent, '上传者 Misc', '作者名 Misc 不得被翻成“杂项”');
    assert.deepStrictEqual([...d.querySelectorAll('.breadcrumbs__item-label')].map(e => e.textContent),
        ['社区', 'Risk of Rain 2', 'Misc'], '面包屑只翻固定项与链接项，作者名保持原文');
    const sidebar = d.querySelector('.package-search__filters').textContent;
    assert.ok(sidebar.includes('分区'), '侧栏 Sections 未翻译：' + sidebar);
    assert.ok(sidebar.includes('全部'), '侧栏 All 未翻译：' + sidebar);
    assert.ok(sidebar.includes('模组'), '侧栏 Mods 未翻译：' + sidebar);
    assert.ok(sidebar.includes('整合包'), '侧栏 Modpacks 未翻译：' + sidebar);

    dom.window.__MODS_ZH__.setEnabled(false);
    assert.strictEqual(d.querySelector('.page-header__heading').textContent, 'Mods uploaded by Misc');
    dom.window.__MODS_ZH__.setEnabled(true);
    assert.strictEqual(d.querySelector('.page-header__heading').textContent, '上传者 Misc');
    dom.window.close();
});

await test('作者名等于 All/Cards/View/Deprecated 等词条时两种页头形态都保持原字节', async () => {
    for (const name of ['Misc', 'Tools', 'All', 'Libraries', 'Cards', 'View', 'Deprecated']) {
        for (const split of [true, false]) {
            const dom = boot(authorPageHTML(name, split), 'https://thunderstore.io/c/gtfo/p/' + name + '/');
            const d = dom.window.document;
            const tag = `${name} / ${split ? 'split' : 'single'}`;
            assert.strictEqual(dom.window.__MODS_ZH__.page, 'author', tag);
            assert.strictEqual(d.querySelector('.page-header__heading').textContent, '上传者 ' + name, tag + ' 作者名被改写');
            assert.strictEqual(d.querySelectorAll('.breadcrumbs__item-label')[1].textContent, name, tag + ' 面包屑作者名被改写');
            assert.strictEqual(d.querySelectorAll('.breadcrumbs__item-label')[0].textContent, '社区', tag + ' 面包屑固定项未翻译');
            const sidebar = d.querySelector('.package-search__filters').textContent;
            assert.ok(sidebar.includes('分区'), tag + ' 侧栏 Sections 未翻译');
            assert.ok(sidebar.includes('全部'), tag + ' 侧栏 All 未翻译（作者名同串不得连累侧栏）');
            dom.window.close();
        }
    }

    // 反向：同一个词在社区页作为分类枚举时必须照常翻译（保护只作用于作者名/面包屑名称）
    const communityDom = boot(`<!DOCTYPE html><html><body>
        <h1 class="display display--variant--primary display--size--3">Lethal Company</h1>
        <ol class="checkbox-list"><li><label class="checkbox-list__label"><span><button class="checkbox-list__icon"></button>Misc</span></label></li>
          <li><label class="checkbox-list__label"><span><button class="checkbox-list__icon"></button>Tools</span></label></li></ol>
      </body></html>`, 'https://thunderstore.io/c/lethal-company/');
    assert.strictEqual(communityDom.window.__MODS_ZH__.page, 'community');
    assert.deepStrictEqual([...communityDom.window.document.querySelectorAll('.checkbox-list__label')].map(e => e.textContent),
        ['杂项', '工具'], '社区页分类 Misc/Tools 仍须翻译');
    communityDom.window.close();
});

await test('真实 Misc 空态与团队提示被翻译且保留团队名', async () => {
    const dom = boot(TS_AUTHOR_MISC_HTML, 'https://thunderstore.io/c/riskofrain2/p/Misc/');
    const d = dom.window.document;
    assert.strictEqual(d.querySelector('.package-count').textContent, '未找到结果');
    assert.strictEqual(d.querySelector('.empty-state__title').textContent, '空空如也');
    assert.strictEqual(d.querySelector('.empty-state__message').textContent, '团队 Misc 还没有为该社区上传任何模组。');

    // 同一空态组件的其它真实分支（bundle 字面）：动态挂载后同样被接管
    const late = d.createElement('div');
    late.className = 'no-result';
    late.innerHTML = '<div class="no-result__info"><span class="empty-state__title">No results found</span>' +
        '<span class="empty-state__message">Make sure all keywords are spelled correctly or try different search parameters.</span></div>' +
        '<button class="no-result__button">Clear all filters</button>' +
        '<div class="empty-state"><span class="empty-state__message">Be the first to upload a mod!</span></div>';
    d.body.appendChild(late);
    await wait(300);
    assert.strictEqual(late.querySelectorAll('.empty-state__title')[0].textContent, '未找到结果');
    assert.ok(late.querySelectorAll('.empty-state__message')[0].textContent.includes('请确认所有关键词拼写正确'),
        late.querySelectorAll('.empty-state__message')[0].textContent);
    assert.strictEqual(late.querySelector('.no-result__button').textContent, '清除所有筛选');
    assert.strictEqual(late.querySelectorAll('.empty-state__message')[1].textContent, '成为第一个上传模组的人！');
    dom.window.close();
});

await test('同一元素的 placeholder / aria-label / title 各自记录原文并在关闭、再开启后正确还原', async () => {
    const html = `<!DOCTYPE html><html><body>
      <input id="multi" placeholder="Search Mods..." aria-label="Search mods" title="Card layout" value="Kaldea">
      <button id="same" aria-label="Close" title="Close">Close</button>
    </body></html>`;
    const dom = boot(html, 'https://thunderstore.io/c/gtfo/');
    const d = dom.window.document;
    const api = dom.window.__MODS_ZH__;
    const multi = d.getElementById('multi');
    const same = d.getElementById('same');

    assert.strictEqual(multi.getAttribute('placeholder'), '搜索模组…');
    assert.strictEqual(multi.getAttribute('aria-label'), '搜索模组');
    assert.strictEqual(multi.getAttribute('title'), '卡片布局');
    assert.strictEqual(multi.value, 'Kaldea', '输入值不得被改写');
    assert.strictEqual(same.getAttribute('aria-label'), '关闭');
    assert.strictEqual(same.getAttribute('title'), '关闭');

    api.rescan();
    api.rescan();
    assert.strictEqual(multi.getAttribute('placeholder'), '搜索模组…', '重复扫描应保持幂等');
    assert.strictEqual(multi.getAttribute('title'), '卡片布局', '重复扫描应保持幂等');

    api.setEnabled(false);
    assert.strictEqual(multi.getAttribute('placeholder'), 'Search Mods...', 'placeholder 必须还原成自己的原文');
    assert.strictEqual(multi.getAttribute('aria-label'), 'Search mods', 'aria-label 必须还原成自己的原文');
    assert.strictEqual(multi.getAttribute('title'), 'Card layout', 'title 必须还原成自己的原文');
    assert.strictEqual(multi.value, 'Kaldea');
    assert.strictEqual(same.getAttribute('aria-label'), 'Close');
    assert.strictEqual(same.getAttribute('title'), 'Close');

    api.setEnabled(true);
    assert.strictEqual(multi.getAttribute('placeholder'), '搜索模组…', '再次开启后应重新翻译');
    assert.strictEqual(multi.getAttribute('aria-label'), '搜索模组');
    assert.strictEqual(multi.getAttribute('title'), '卡片布局');
    assert.strictEqual(multi.value, 'Kaldea');
    dom.window.close();
});

await test('SPA 从社区页切到作者页后按新页型重装配词条并保护作者名', async () => {
    const dom = boot('<!DOCTYPE html><html><body><div id="root"></div></body></html>', 'https://thunderstore.io/c/riskofrain2/');
    const d = dom.window.document;
    const api = dom.window.__MODS_ZH__;
    assert.strictEqual(api.page, 'community');

    d.getElementById('root').innerHTML = `<nav class="breadcrumbs">
        <a class="link breadcrumbs__segment" href="/communities/"><span class="breadcrumbs__item-content"><span class="breadcrumbs__item-label">Communities</span></span></a>
        <span class="breadcrumbs__segment"><span class="breadcrumbs__item-content"><span class="breadcrumbs__item-label">Tools</span></span></span>
      </nav>
      <h1 class="display page-header__heading">Mods uploaded by <!-- -->Tools</h1>
      <div class="package-search__filters"><summary class="collapsible__header">Sections<svg></svg></summary><div role="radiogroup"><label class="radio-group__label">All</label></div></div>`;
    dom.window.history.pushState({}, '', '/c/riskofrain2/p/Tools/');
    await wait(500);

    assert.strictEqual(api.page, 'author', 'SPA 路由变化后页型必须重新判定');
    assert.strictEqual(d.querySelector('.page-header__heading').textContent, '上传者 Tools');
    assert.deepStrictEqual([...d.querySelectorAll('.breadcrumbs__item-label')].map(e => e.textContent), ['社区', 'Tools']);
    assert.ok(d.querySelector('.package-search__filters').textContent.includes('分区'));
    assert.ok(d.querySelector('.package-search__filters').textContent.includes('全部'));
    dom.window.close();
});

await test('单结果计数（无区间）的单文本与 React 拆分形态都翻译，数字与结构保留', async () => {
    const html = `<!DOCTYPE html><html><body>
      <p class="package-count" id="split-single"><b>1 </b>&nbsp;of&nbsp;<b>1</b>&nbsp;result</p>
      <p class="package-count" id="split-last-page"><b>21 </b>&nbsp;of&nbsp;<b>21</b>&nbsp;results</p>
      <p class="package-count" id="split-range"><b>1-3 </b>&nbsp;of&nbsp;<b>3</b>&nbsp;results</p>
      <p class="package-count" id="text-single">1 of 1 result</p>
      <p class="package-count" id="text-nbsp">1&nbsp;of&nbsp;1&nbsp;result</p>
      <p class="package-count" id="text-range">1-3 of 3 results</p>
      <p class="package-description" id="ugc">1 of 1 result</p>
      <div id="late"></div>
    </body></html>`;
    const dom = boot(html, 'https://thunderstore.io/c/gtfo/p/Kaldea/');
    const d = dom.window.document;
    const api = dom.window.__MODS_ZH__;
    const nbsp = String.fromCharCode(160);
    const text = id => d.getElementById(id).textContent;

    assert.strictEqual(text('split-single'), '1，共 1 条结果', '真实 SSR 形态：<b>1 </b>' + nbsp + 'of' + nbsp + '<b>1</b>' + nbsp + 'result');
    assert.strictEqual(text('split-last-page'), '21，共 21 条结果', '末页仅 1 项时数字不带区间、result 为复数');
    assert.strictEqual(text('split-range'), '1-3，共 3 条结果', '原有区间形态不得回归');
    assert.strictEqual(text('text-single'), '1，共 1 条结果', '单文本节点形态');
    assert.strictEqual(text('text-nbsp'), '1，共 1 条结果', '单文本节点 + 不换行空格的空白差异');
    assert.strictEqual(text('text-range'), '1-3，共 3 条结果');
    assert.strictEqual(text('ugc'), '1 of 1 result', '用户描述里恰好是计数格式时不得翻译');

    // 数字节点与加粗结构保留
    const splitBolds = [...d.getElementById('split-single').querySelectorAll('b')].map(b => b.textContent);
    assert.deepStrictEqual(splitBolds, ['1', '1'], '数字节点必须保留且不带多余空格');
    assert.deepStrictEqual([...d.getElementById('split-last-page').querySelectorAll('b')].map(b => b.textContent),
        ['21', '21'], '大数字不得被改写或截断');

    // 关闭后逐字还原（含不换行空格与 <b> 尾随空格）
    api.setEnabled(false);
    assert.strictEqual(text('split-single'), '1 ' + nbsp + 'of' + nbsp + '1' + nbsp + 'result');
    assert.strictEqual(text('split-last-page'), '21 ' + nbsp + 'of' + nbsp + '21' + nbsp + 'results');
    assert.strictEqual(text('split-range'), '1-3 ' + nbsp + 'of' + nbsp + '3' + nbsp + 'results');
    assert.strictEqual(text('text-nbsp'), '1' + nbsp + 'of' + nbsp + '1' + nbsp + 'result');
    assert.strictEqual(text('ugc'), '1 of 1 result');
    api.setEnabled(true);
    assert.strictEqual(text('split-single'), '1，共 1 条结果', '再次开启后应重新翻译');

    // 动态插入（MutationObserver）与重开一致
    d.getElementById('late').innerHTML =
        '<p class="package-count" id="late-single"><b>1 </b>&nbsp;of&nbsp;<b>1</b>&nbsp;result</p>' +
        '<p class="package-count" id="late-plural"><b>7 </b>&nbsp;of&nbsp;<b>7</b>&nbsp;results</p>';
    await wait(300);
    assert.strictEqual(text('late-single'), '1，共 1 条结果', '动态插入的单结果计数未被接管');
    assert.strictEqual(text('late-plural'), '7，共 7 条结果');
    dom.window.close();
});

await test('固定 UI 面包屑（非链接末段）在社区总览/上传/工具页照常翻译且关闭后逐字还原', async () => {
    for (const [url, page, label, heading, expectLabel, expectHeading] of BREADCRUMB_PAGES) {
        const dom = boot(breadcrumbPageHTML(label, heading), url);
        const d = dom.window.document;
        const api = dom.window.__MODS_ZH__;
        const crumbs = () => d.querySelector('.breadcrumbs__item-label').textContent;
        const title = () => d.querySelector('.page-header__heading').textContent;

        assert.strictEqual(api.page, page, url + ' 页型判定');
        assert.strictEqual(crumbs(), expectLabel, url + ' 面包屑末段必须翻译（固定 UI，不是名称）');
        assert.strictEqual(title(), expectHeading, url + ' 页头必须翻译');

        api.setEnabled(false);
        assert.strictEqual(crumbs(), label, url + ' 关闭后面包屑必须逐字还原');
        assert.strictEqual(title(), heading, url + ' 关闭后页头必须逐字还原');
        api.setEnabled(true);
        assert.strictEqual(crumbs(), expectLabel, url + ' 再次开启后应重新翻译');
        dom.window.close();
    }
});

await test('名称保护不下降：包详情与社区页的末级面包屑名称仍保持原文', async () => {
    // 包详情：包名与界面词条同串（Tools），末级面包屑必须原样；页面固定 UI（Changelog）照常翻译
    const pkgDom = boot(`<!DOCTYPE html><html><body>
        <div class="breadcrumbs breadcrumbs--variant--default">
          <a class="link breadcrumbs__segment" href="/communities/"><span class="breadcrumbs__item-content"><span class="breadcrumbs__item-label">Communities</span></span></a>
          <a class="link link--variant--cyber breadcrumbs__segment" href="/c/gtfo/"><span class="breadcrumbs__item-content"><span class="breadcrumbs__item-label">GTFO</span></span></a>
          <span class="breadcrumbs__segment"><span class="breadcrumbs__item-content"><span class="breadcrumbs__item-label">Tools</span></span></span>
        </div>
        <a class="tabs-item"><span>Changelog</span></a><div>Latest version</div>
      </body></html>`, 'https://thunderstore.io/c/gtfo/p/ebkr/Tools/');
    const pd = pkgDom.window.document;
    assert.strictEqual(pkgDom.window.__MODS_ZH__.page, 'package');
    assert.deepStrictEqual([...pd.querySelectorAll('.breadcrumbs__item-label')].map(e => e.textContent),
        ['社区', 'GTFO', 'Tools'], '包名与界面词条同串时不得改写');
    assert.strictEqual(pd.querySelector('.tabs-item').textContent, '更新日志', '详情页固定 UI 仍须翻译');

    // 社区页：社区名与界面词条同串时同样保持原文
    const comDom = boot(`<!DOCTYPE html><html><body>
        <div class="breadcrumbs breadcrumbs--variant--default">
          <a class="link breadcrumbs__segment" href="/communities/"><span class="breadcrumbs__item-content"><span class="breadcrumbs__item-label">Communities</span></span></a>
          <span class="breadcrumbs__segment"><span class="breadcrumbs__item-content"><span class="breadcrumbs__item-label">Tools</span></span></span>
        </div>
        <summary class="collapsible__header">Sections<svg></svg></summary>
      </body></html>`, 'https://thunderstore.io/c/riskofrain2/');
    const cd = comDom.window.document;
    assert.strictEqual(comDom.window.__MODS_ZH__.page, 'community');
    assert.deepStrictEqual([...cd.querySelectorAll('.breadcrumbs__item-label')].map(e => e.textContent),
        ['社区', 'Tools'], '社区名不得被当界面词条翻译');
    assert.strictEqual(cd.querySelector('.collapsible__header').textContent, '分区');
    pkgDom.window.close();
    comDom.window.close();
});

await test('SPA 转换页型时按新页型重装配面包屑保护（不遗留、不丢失）', async () => {
    const communityHTML = `<!DOCTYPE html><html><body><div id="root">
        <div class="breadcrumbs breadcrumbs--variant--default">
          <a class="link breadcrumbs__segment" href="/communities/"><span class="breadcrumbs__item-content"><span class="breadcrumbs__item-label">Communities</span></span></a>
          <span class="breadcrumbs__segment"><span class="breadcrumbs__item-content"><span class="breadcrumbs__item-label">GTFO</span></span></span>
        </div>
        <h1 class="display page-header__heading">GTFO</h1>
      </div></body></html>`;
    const communitiesHTML = `<div class="breadcrumbs breadcrumbs--variant--default">
          <a class="link breadcrumbs__segment" href="/communities/"><span class="breadcrumbs__item-content"><span class="breadcrumbs__item-label">Communities</span></span></a>
          <span class="breadcrumbs__segment"><span class="breadcrumbs__item-content"><span class="breadcrumbs__item-label">Communities</span></span></span>
        </div><h1 class="page-header__heading">Communities</h1>`;
    const authorHTML = `<div class="breadcrumbs breadcrumbs--variant--default">
          <a class="link breadcrumbs__segment" href="/communities/"><span class="breadcrumbs__item-content"><span class="breadcrumbs__item-label">Communities</span></span></a>
          <a class="link link--variant--cyber breadcrumbs__segment" href="/c/riskofrain2/"><span class="breadcrumbs__item-content"><span class="breadcrumbs__item-label">Risk of Rain 2</span></span></a>
          <span class="breadcrumbs__segment"><span class="breadcrumbs__item-content"><span class="breadcrumbs__item-label">Misc</span></span></span>
        </div>
        <h1 class="page-header__heading">Mods uploaded by <!-- -->Misc</h1>`;

    const dom = boot(communityHTML, 'https://thunderstore.io/c/gtfo/');
    const d = dom.window.document;
    const api = dom.window.__MODS_ZH__;
    const labels = () => [...d.querySelectorAll('.breadcrumbs__item-label')].map(e => e.textContent);

    assert.strictEqual(api.page, 'community');
    assert.deepStrictEqual(labels(), ['社区', 'GTFO'], '社区页面包屑名称保持原文');

    // 社区页 → 社区总览：保护必须随页型撤掉，末段 "Communities" 要翻
    d.getElementById('root').innerHTML = communitiesHTML;
    dom.window.history.pushState({}, '', '/communities/');
    await wait(500);
    assert.strictEqual(api.page, 'communities');
    assert.deepStrictEqual(labels(), ['社区', '社区'], 'SPA 切到社区总览后不得沿用作者/社区保护');

    // 社区总览 → 作者页：保护必须随页型装配回来
    d.getElementById('root').innerHTML = authorHTML;
    dom.window.history.pushState({}, '', '/c/riskofrain2/p/Misc/');
    await wait(500);
    assert.strictEqual(api.page, 'author');
    assert.strictEqual(d.querySelector('.page-header__heading').textContent, '上传者 Misc');
    assert.deepStrictEqual(labels(), ['社区', 'Risk of Rain 2', 'Misc'], 'SPA 切到作者页后作者名必须受保护');
    dom.window.close();
});

await test('上传页 ZIP 校验、传输状态与结果文案均翻译且保留 UGC', async () => {
    const dom = boot('<!DOCTYPE html><html><body><main><div id="dynamic-validation"></div></main></body></html>', 'https://thunderstore.io/package/create/');
    const d = dom.window.document;
    d.getElementById('dynamic-validation').innerHTML = `
      <label>Drop ZIP file here</label><input id="category" placeholder="Select categories">
      <p id="zip-type">Please upload a ZIP archive (application/zip).</p>
      <p id="zip-required">Please choose a ZIP file before submitting.</p>
      <p id="zip-errors">Please fix the problems with your .zip file before submitting.</p>
      <p id="form-errors">Please review the form errors above and submit again.</p>
      <p id="test-tip">If you need to test your mod, you can import it locally through the 'Import local mod' option in your mod manager's settings.</p>
      <p id="bepinex">You have BepInEx.dll in your .zip file. BepInEx should probably be a dependency in your manifest.json file instead.</p>
      <p id="assembly">You have Assembly-CSharp.dll in your .zip file. Your package may be removed if you do not have permission to distribute this file.</p>
      <p id="modpack">If you're making a modpack, do not include the files for each mod in your .zip file. Instead, put the dependency string for each mod inside your manifest.json file.</p>
      <p id="case">The file names of manifest.json, icon.png, and README.md are case-sensitive.</p>
      <p id="extensions">Your manifest.json, icon.png, and README.md files must have the correct file extensions.</p>
      <p id="root">Your manifest, icon, and README files should be at the root of the .zip file. You can prevent this by compressing the contents of a folder, rather than the folder itself.</p>
      <p id="missing-extension">Your manifest.json, icon.png, or README.md file is missing its file extension.</p>
      <p id="missing-manifest">Your package is missing a manifest.json file!</p>
      <p id="missing-icon">Your package is missing an icon.png file!</p>
      <p id="missing-readme">Your package is missing a README.md file!</p>
      <p id="dll-count">You have 11 .dll files in your .zip file. Some of these files may be unnecessary.</p>
      <p id="http-error">HTTP error: 503</p>
      <p id="etag-error">ETAG missing on part upload: 12</p>
      <p id="poll-error">Error polling submission status: Unknown error</p>
      <p id="multi-upload-error">Upload failed with errors: UPLOAD_FAILED: Network error</p>
      <p id="poll-http">Error polling submission status: HTTP error: 503</p>
      <p id="poll-network">Error polling submission status: Network error</p>
      <p id="multi-http">Upload failed with errors: UPLOAD_FAILED: HTTP error: 502</p>
      <p id="multi-etag">Upload failed with errors: ETAG_MISSING: ETAG missing on part upload: 9</p>
      <p id="upload-state">Upload already running</p><p id="unknown">Unknown error</p>
      <div role="progressbar" aria-label="Upload progress"></div><p id="uploading">Uploading… 42%</p>
      <p id="submitting">Submitting…</p><p id="processing">Processing…</p>
      <button id="retry">Retry Status Check</button><span id="success">Success!</span>
      <p id="listed">The package is listed in<!-- --> <b>2</b><!-- --> communities<!-- -->:</p>
      <p id="listed-singular">The package is listed in<!-- --> <b>1</b><!-- --> community<!-- -->:</p>
      <a id="view">View listing</a><span id="link">Link</span>
      <p class="package-description" id="ugc">Your package is missing a manifest.json file!</p>`;
    await wait(300);

    const expected = [
        ['zip-type', '请上传 ZIP 压缩包（application/zip）。'],
        ['zip-required', '提交前请选择 ZIP 文件。'],
        ['zip-errors', '请先修复 ZIP 文件中的问题，再提交。'],
        ['form-errors', '请修正上方表单错误后重新提交。'],
        ['test-tip', '如果需要测试模组，可在模组管理器设置中选择“导入本地模组”。'],
        ['bepinex', 'ZIP 压缩包中包含 BepInEx.dll。建议在 manifest.json 中将 BepInEx 声明为依赖项。'],
        ['assembly', 'ZIP 压缩包中包含 Assembly-CSharp.dll。若无权分发该文件，你的软件包可能会被移除。'],
        ['modpack', '如果正在制作模组整合包，请勿将各模组文件打包进 ZIP；请在 manifest.json 中填写每个模组的依赖项字符串。'],
        ['case', 'manifest.json、icon.png 和 README.md 文件名区分大小写。'],
        ['extensions', 'manifest.json、icon.png 和 README.md 文件必须使用正确的扩展名。'],
        ['root', 'manifest、icon 和 README 文件应位于 ZIP 压缩包根目录。压缩文件夹内的内容，而不是文件夹本身，即可避免此问题。'],
        ['missing-extension', 'manifest.json、icon.png 或 README.md 文件缺少扩展名。'],
        ['missing-manifest', '软件包缺少 manifest.json 文件！'],
        ['missing-icon', '软件包缺少 icon.png 文件！'],
        ['missing-readme', '软件包缺少 README.md 文件！'],
        ['dll-count', 'ZIP 压缩包中包含 11 个 .dll 文件，其中某些可能并非必需。'],
        ['http-error', 'HTTP 错误：503'],
        ['etag-error', '分片 12 缺少 ETag。'],
        ['poll-error', '查询提交状态失败：未知错误'],
        ['multi-upload-error', '上传失败：网络错误'],
        ['poll-http', '查询提交状态失败：HTTP 错误：503'],
        ['poll-network', '查询提交状态失败：网络错误'],
        ['multi-http', '上传失败：HTTP 错误：502'],
        ['multi-etag', '上传失败：分片 9 缺少 ETag。'],
        ['upload-state', '上传已在进行中。'],
        ['unknown', '未知错误'],
        ['uploading', '正在上传… 42%'],
        ['submitting', '正在提交…'],
        ['processing', '正在处理中…'],
        ['retry', '重试状态检查'],
        ['success', '成功！'],
        ['listed', '软件包已发布到 2 个社区：'],
        ['listed-singular', '软件包已发布到 1 个社区：'],
        ['view', '查看软件包页面'],
        ['link', '链接'],
    ];
    for (const [id, text] of expected) {
        assert.strictEqual(d.getElementById(id).textContent.trim(), text, id + ' 翻译不匹配');
    }
    assert.strictEqual(d.querySelector('#dynamic-validation label').textContent.trim(), '将 ZIP 文件拖放到此处');
    assert.strictEqual(d.querySelector('#category').getAttribute('placeholder'), '选择分类');
    assert.strictEqual(d.querySelector('[role="progressbar"]').getAttribute('aria-label'), '上传进度');
    assert.strictEqual(d.getElementById('ugc').textContent, 'Your package is missing a manifest.json file!', '用户描述不应翻译');
    dom.window.__MODS_ZH__.setEnabled(false);
    assert.strictEqual(d.getElementById('listed').textContent, 'The package is listed in 2 communities:');
    assert.strictEqual(d.getElementById('listed-singular').textContent, 'The package is listed in 1 community:');
    dom.window.close();
});

await test('动态插入节点被 MutationObserver 接管', async () => {
    const dom = boot(TS_HTML, 'https://thunderstore.io/c/gtfo/');
    const d = dom.window.document;
    const later = d.getElementById('later');
    later.innerHTML = '<div>Filters</div><div>Pinned</div><div>2 hours ago</div>';
    await wait(300);
    const t = later.textContent;
    assert.ok(t.includes('筛选器'), '动态节点 Filters 未翻译：' + t);
    assert.ok(t.includes('置顶'), '动态节点 Pinned 未翻译');
    assert.ok(t.includes('2 小时前'), '动态节点时间未翻译');
    dom.window.close();
});

await test('关闭开关后原文逐字还原', async () => {
    const dom = boot(TS_HTML, 'https://thunderstore.io/c/gtfo/');
    const d = dom.window.document;
    const api = dom.window.__MODS_ZH__;
    assert.ok(api, '调试出口 __MODS_ZH__ 缺失');
    assert.ok(d.body.textContent.includes('社区'));
    api.setEnabled(false);
    assert.ok(d.body.textContent.includes('Communities'), '还原失败');
    assert.strictEqual(d.querySelector('input').getAttribute('placeholder'), 'Search Mods...');
    api.setEnabled(true);
    assert.ok(d.body.textContent.includes('社区'));
    dom.window.close();
});

console.log('[jsdom · Nexus Mods]');

await test('游戏目录公共导航、筛选与页脚 UI 翻译且保留动态名称', async () => {
    const dom = boot(NX_GAMES_HTML, 'https://www.nexusmods.com/games');
    const d = dom.window.document;
    const text = d.body.textContent;
    for (const [source, translated] of [
        ['Media', '媒体'], ['Community', '社区'], ['Support', '支持'], ['Upload', '上传'],
        ['Unread notifications', '未读通知'],

        ['Discover', '发现'], ['Network stats', '站点数据'], ['Kudos', '赞许'],
        ['Choose from', '可供选择'], ['games', '款游戏'], ['Game genre', '游戏类型'],
        ['Action', '动作'], ['Dungeon crawl', '地牢探索'], ['Third-Person Shooter', '第三人称射击'],
        ['Get games to mod, cheaper.', '更便宜地购买可添加模组的游戏。'], ['Discover offers', '探索优惠'],
        ['Vortex Support', 'Vortex 支持'], ['No. of mods', '模组数'],
        ['No. of collections', '合集数'], ['Support Nexus Mods', '支持 NEXUS MODS'],
        ['Statistics', '统计'], ['Careers', '招聘'], ['About us', '关于我们'],
    ]) assert.ok(text.includes(translated), `${source} 未翻译：${text}`);
    for (const [source, translated] of [
        ['Show notifications', '显示通知'], ['View messages', '查看消息'],
        ['Open profile menu', '打开个人菜单'], ['Open navigation menu', '打开导航菜单'],
    ]) {
        const element = [...d.querySelectorAll('[aria-label]')].find(e => e.getAttribute('aria-label') === translated);
        assert.ok(element, `${source} aria-label 未翻译`);
    }
    assert.strictEqual(d.querySelector('input').getAttribute('placeholder'), '搜索游戏');
    assert.strictEqual(d.querySelector('[aria-label^="收藏 "]').getAttribute('aria-label'), '收藏 Skyrim Special Edition');
    assert.strictEqual(d.querySelector('.game-name').textContent, 'Skyrim Special Edition');
    assert.strictEqual(d.querySelector('.mod-title').textContent, 'Sample Mod Name');
    assert.strictEqual(d.querySelector('.mod-description').textContent, 'About this mod');
    const api = dom.window.__MODS_ZH__;
    api.setEnabled(false);
    assert.strictEqual(d.querySelector('.game-name').textContent, 'Skyrim Special Edition');
    assert.strictEqual(d.querySelector('[aria-label]').getAttribute('aria-label'), 'Show notifications');
    dom.window.close();
});

await test('游戏主页的趋势、媒体、时间筛选翻译且保留游戏名', async () => {
    const dom = boot(NX_GAME_HTML, 'https://www.nexusmods.com/games/skyrimspecialedition');
    const d = dom.window.document;
    const text = d.body.textContent;
    for (const [source, translated] of [
        ['Trending Mods', '趋势模组'], ['View all', '查看全部'], ['No. of endorsements', '认可数'],
        ['New', '最新'], ['Updated', '已更新'], ['Trending', '热门趋势'], ['Popular', '热门'],
        ['Surprise', '随机'], ['All time', '所有时间'], ['Media', '媒体'], ['Latest news', '最新消息'],
    ]) assert.ok(text.includes(translated), `${source} 未翻译：${text}`);
    assert.strictEqual(d.querySelector('.game-name').textContent, 'Skyrim Special Edition');
    assert.strictEqual(d.querySelector('.mod-title').textContent, 'Sample Mod Name');
    dom.window.close();
});

await test('next Nexus 首页固定控件翻译且账户与动态条目原样保留', async () => {
    const dom = boot(NX_NEXT_HOME_HTML, 'https://next.nexusmods.com/');
    const d = dom.window.document;
    const text = d.body.textContent;
    for (const [source, translated] of [
        ['Welcome back,', '欢迎回来，'], ['My games', '我的游戏'], ['Tracking centre', '追踪中心'],
        ['Download history', '下载历史'], ['My content', '我的内容'], ['Add game', '添加游戏'],
        ['Hot Collections', '热门合集'], ['Latest news', '最新消息'], ['All time', '所有时间'],
    ]) assert.ok(text.includes(translated), `${source} 未翻译：${text}`);
    assert.strictEqual(d.querySelector('.profile-name').textContent, 'SampleUser');
    assert.strictEqual(d.querySelector('.mod-title').textContent, 'Sample Mod Name');
    dom.window.close();
});
await test('合集页分类、徽章、排序和分页 UI 翻译且保护合集名', async () => {
    const dom = boot(NX_COLLECTION_HTML, 'https://www.nexusmods.com/collections');
    const d = dom.window.document;
    const text = d.body.textContent;
    for (const [source, translated] of [
        ['All collections', '所有合集'], ['Hide filters', '收起筛选'], ['Game version', '游戏版本'],
        ['Category', '分类'], ['Essentials', '必备'], ['Miscellaneous', '杂项'], ['Themed', '主题'],
        ['Badge', '徽章'], ['Official', '官方'], ['Top Pick', '精选'], ['Included Mods', '包含的模组'],
        ['Collection', '合集'], ['Wabbajack list', 'Wabbajack 列表'], ['Tags', '标签'],
        ['Adult Content', '成人内容'], ['Show filters', '展开筛选'], ['Filter', '筛选'],
        ['Sort', '排序'], ['Previous page', '上一页'], ['Next page', '下一页'], ['20 items', '每页 20 项'],
    ]) assert.ok(text.includes(translated), `${source} 未翻译：${text}`);
    assert.strictEqual(d.querySelector('.collection-title').textContent, 'Themed');
    assert.strictEqual(d.querySelector('.collection-description').textContent, 'This collection summary contains original author-written text.');
    assert.strictEqual(d.querySelector('label').textContent, '1.6.1170.0');
    const counted = [...d.querySelectorAll('label')].find(el => el.textContent.includes('(598)'));
    assert.strictEqual(counted.textContent, '杂项 (598)');
    const api = dom.window.__MODS_ZH__;
    api.setEnabled(false);
    assert.strictEqual(counted.textContent, 'Miscellaneous (598)');
    api.setEnabled(true);
    assert.strictEqual(counted.textContent, '杂项 (598)');
    dom.window.close();
});

await test('媒体页固定分类、分页属性和动态媒体标题保护', async () => {
    const dom = boot(NX_MEDIA_HTML, 'https://www.nexusmods.com/games/skyrimspecialedition/images');
    const d = dom.window.document;
    const text = d.body.textContent;
    for (const [source, translated] of [
        ['Category', '分类'], ['Aesthetics', '美学'], ['Combat', '战斗'], ['Funny', '搞笑'],
        ['Misc', '杂项'], ['Narrative', '叙事'], ['Poses', '姿势'],
        ['Screenshot Community Event #18', '截图社区活动 #18'], ['Content options', '内容选项'],
        ['Desc', '降序'], ['20 items', '每页 20 项'],
        ['Previous page', '上一页'], ['Next page', '下一页'],
    ]) assert.ok(text.includes(translated), `${source} 未翻译：${text}`);
    assert.strictEqual(d.querySelector('.media-title').textContent, 'Aesthetics');
    assert.strictEqual(d.querySelector('.media-description').textContent, 'A user-written media description.');
    assert.strictEqual(d.querySelector('[title="上一页"]').getAttribute('title'), '上一页');
    assert.strictEqual(d.querySelector('[aria-label="排序方向"]').getAttribute('aria-label'), '排序方向');
    dom.window.close();
});

await test('论坛导航与固定版块翻译，主题标题和帖子正文原样保留', async () => {
    const dom = boot(NX_FORUM_HTML, 'https://forums.nexusmods.com/');
    const d = dom.window.document;
    const text = d.body.textContent;
    for (const translated of ['浏览', '游戏社区', '论坛', '在线用户', '指南', '工作人员', '搜索', '活动', '动态', '探索', '全站', '主题', '社区动态', '热门游戏社区', '活跃主题', '推荐给朋友', '邮箱', '分享', '联系我们', 'Cookie 设置', '已有账号？登录', '网站更新', 'Vortex 支持']) {
        assert.ok(text.includes(translated), `${translated} should translate`);
    }
    assert.strictEqual(d.querySelector('a[href="/forum/3-site-updates/"]').textContent, '网站更新');
    assert.strictEqual(d.querySelector('a[href*="/topic/"]').textContent, 'Site Updates');
    assert.strictEqual(d.querySelector('.ipsType_richText').textContent, 'Site Updates');
    assert.strictEqual(d.querySelector('.ipsDataItem_lastPoster__title').textContent, 'NexusSiteBot');
    dom.window.close();
});

await test('Help Center 固定控件翻译且文章正文保留', async () => {
    const dom = boot(NX_SUPPORT_HTML, 'https://help.nexusmods.com/');
    const d = dom.window.document;
    for (const translated of ['政策与指南', '常见问题', '账号设置', '网站功能']) assert.ok(d.body.textContent.includes(translated), translated);
    assert.strictEqual(d.querySelector('input').getAttribute('placeholder'), '搜索知识库');
    assert.strictEqual(d.querySelector('.prose').textContent, 'A help article about account settings stays in English.');
    dom.window.close();
});

/* Help Center 首页的真实卡片结构（Help Scout 模板，2026-12 无登录抓取）：
 *   <a class="category" id="category-10" href="/category/10-policies-and-guidelines">
 *     <h3>Policies and Guidelines</h3>
 *     <p>Important documents regarding the use of Nexus Mods services.</p>
 *     <p class="article-count"><span class="notranslate">16</span> articles</p>
 *   </a>
 * 四张卡片里只有前两张带说明段；文章数由「数字节点 + 标签节点」拼成；
 * 搜索无结果时站点显示 <div id="noResults" style="display:none;">No results found</div>。
 * 正文（.prose / article）不属于任何规则，必须原样。 */
const NX_HELP_CARDS_HTML = `<!DOCTYPE html><html><body>
  <header class="navbar"><a class="brand" href="/"><img alt="Nexus Mods Site Help"></a></header>
  <section id="docsSearch">
    <form action="/search" method="GET" id="searchBar">
      <input type="text" name="query" class="search-query" placeholder="Search the knowledge base" aria-label="Search the knowledge base" value="">
      <button type="submit" aria-label="Search"><i class="icon-search"></i><span>Search</span></button>
      <div id="serp-dd" style="display:none;"><ul class="result"></ul></div>
    </form>
  </section>
  <div id="noResults" style="display:none;">No results found</div>
  <section class="category-list">
    <a class="category" id="category-10" href="/category/10-policies-and-guidelines">
      <h3 id="cat-1-title">Policies and Guidelines</h3>
      <p id="cat-1-desc">Important documents regarding the use of Nexus Mods services.</p>
      <p class="article-count"><span class="notranslate" id="cat-1-count">16</span> articles </p>
    </a>
    <a class="category" id="category-26" href="/category/26-frequently-asked-questions">
      <h3 id="cat-2-title">Frequently Asked Questions</h3>
      <p id="cat-2-desc">Answers to many questions regarding Nexus Mods websites and services.</p>
      <p class="article-count"><span class="notranslate" id="cat-2-count">32</span> articles </p>
    </a>
    <a class="category" id="category-6" href="/category/6-user-settings">
      <h3 id="cat-3-title">Account Settings</h3>
      <p class="article-count"><span class="notranslate" id="cat-3-count">10</span> articles </p>
    </a>
    <a class="category" id="category-11" href="/category/11-website-features">
      <h3 id="cat-4-title">Website Features</h3>
      <p class="article-count"><span class="notranslate" id="cat-4-count">7</span> articles </p>
    </a>
  </section>
  <article class="article" id="help-body">
    <p id="help-body-1">Important documents regarding the use of Nexus Mods services.</p>
    <p id="help-body-2">Answers to many questions regarding Nexus Mods websites and services.</p>
  </article>
</body></html>`;

await test('Help Center 首页卡片：两条栏目说明与动态文章数翻译，正文与计数数字原样', async () => {
    const dom = boot(NX_HELP_CARDS_HTML, 'https://help.nexusmods.com/');
    const d = dom.window.document;
    const text = id => {
        const el = d.getElementById(id);
        assert.ok(el, '夹具缺少节点 ' + id);
        return el.textContent;
    };
    /* 栏目标题（既有词库） */
    assert.strictEqual(text('cat-1-title'), '政策与指南');
    assert.strictEqual(text('cat-2-title'), '常见问题');
    assert.strictEqual(text('cat-3-title'), '账号设置');
    assert.strictEqual(text('cat-4-title'), '网站功能');
    /* 两条栏目说明（v1.0.13 新增） */
    assert.strictEqual(text('cat-1-desc'), '使用 Nexus Mods 服务的重要文档。', '栏目说明 1 未翻译');
    assert.strictEqual(text('cat-2-desc'), '关于 Nexus Mods 网站与服务各类问题的解答。', '栏目说明 2 未翻译');
    /* 动态文章数：数字节点原样，标签节点翻 */
    for (const [card, count, n] of [['1', 'cat-1-count', '16'], ['2', 'cat-2-count', '32'],
        ['3', 'cat-3-count', '10'], ['4', 'cat-4-count', '7']]) {
        const p = d.getElementById('cat-' + card + '-desc') ? d.getElementById('cat-' + card + '-desc').parentElement
            : d.getElementById(count).closest('.article-count');
        assert.strictEqual(p.querySelector('.article-count') ? p.querySelector('.article-count').textContent.trim() : p.textContent.trim(),
            n + ' 篇文章', '第 ' + card + ' 张卡片的文章数未翻译（数字必须原样）');
        assert.strictEqual(d.getElementById(count).textContent, n, '计数数字被改写');
    }
    /* 搜索按钮与无结果空态（站点自己的固定文案） */
    assert.strictEqual(d.querySelector('button[type="submit"]').getAttribute('aria-label'), '搜索', '搜索按钮 aria-label 未翻译');
    assert.strictEqual(d.getElementById('noResults').textContent, '未找到结果', '搜索空态未翻译');
    /* 帮助文章正文里的同形整句（不在 a.category 卡片里）：一个字节都不动。
     * 正文容器不是 .prose（ignore 里的那一族），因此这里真的在考验 scoped 规则的定域。 */
    assert.strictEqual(d.getElementById('help-body-1').textContent,
        'Important documents regarding the use of Nexus Mods services.', '正文里的栏目说明同句不得翻译');
    assert.strictEqual(d.getElementById('help-body-2').textContent,
        'Answers to many questions regarding Nexus Mods websites and services.', '正文里的第二条同句不得翻译');
    dom.window.close();
});

await test('API Docs 固定导航和控件翻译，代码与说明保留原文', async () => {
    const dom = boot(NX_API_HTML, 'https://api-docs.nexusmods.com/');
    const d = dom.window.document;
    for (const translated of ['旧版 API', 'API 稳定性', '即将变更', '请求示例', '响应示例', '响应', '路径参数', '查询参数', '请求正文架构：', '复制', '全部展开', '全部折叠', '授权：']) assert.ok(d.body.textContent.includes(translated), translated);
    assert.strictEqual(d.querySelector('pre').textContent, 'GET /v1/games');
    assert.strictEqual(d.querySelector('.prose').textContent, 'An API explanation remains unchanged.');
    dom.window.close();
});

await test('账户表单固定标签翻译且账户值保留', async () => {
    const dom = boot(NX_ACCOUNT_HTML, 'https://users.nexusmods.com/auth/sign_in');
    const d = dom.window.document;
    for (const translated of ['邮箱或用户名', '忘记密码？', '还没有账号？', '在此注册', '退出登录']) assert.ok(d.body.textContent.includes(translated), translated);
    assert.strictEqual(d.querySelector('input').getAttribute('aria-label'), '邮箱或用户名');
    assert.strictEqual(d.querySelector('input').value, 'account@example.test');
    assert.strictEqual(d.querySelector('.profile-name').textContent, 'SampleUser');
    dom.window.close();
});

await test('模组详情控件翻译且标题、作者、说明和文件名保留', async () => {
    const dom = boot(NX_MOD_UI_HTML, 'https://www.nexusmods.com/skyrimspecialedition/mods/196306');
    const d = dom.window.document;
    for (const translated of ['独家媒体内容及更多', '文件信息', '致谢与分发许可', '作者说明', '文件鸣谢', '捐赠点数系统', '查看认可此模组的用户', '关联新视频', '追踪', '认可', '投票']) assert.ok(d.body.textContent.includes(translated), translated);
    assert.strictEqual(d.querySelector('.mod-title').textContent, 'Dwarven Man');
    assert.strictEqual(d.querySelector('.author-byline').textContent, 'NexusSiteBot');
    assert.strictEqual(d.querySelector('.mod-description').textContent, 'A simple user description');
    assert.strictEqual(d.querySelector('.file-name').textContent, 'readme.txt');
    assert.strictEqual(d.querySelector('.featured-article').textContent, 'Dwemer Man');
    dom.window.close();
});

await test('新闻筛选器翻译但新闻标题与正文保留', async () => {
    const dom = boot(NX_NEWS_HTML, 'https://www.nexusmods.com/news');
    const d = dom.window.document;
    const text = d.body.textContent;
    for (const [source, translated] of [
        ['News & Updates', '新闻与动态'], ['Jump', '跳转'], ['All time', '所有时间'],
        ['24 hrs', '24 小时'], ['7 days', '7 天'], ['14 days', '14 天'], ['30 days', '30 天'],
        ['1 year', '1 年'], ['Range...', '自选范围…'], ['Recent', '最近'], ['Title', '标题'],
        ['Author', '作者'], ['Last Comment', '最新评论'], ['Asc', '升序'], ['Desc', '降序'],
        ['20 items', '每页 20 项'], ['Learn more', '了解更多'],
    ]) assert.ok(text.includes(translated), `${source} 未翻译：${text}`);
    assert.strictEqual(d.querySelector('.featured-article h2').textContent, 'Cyberpunk Modathon 2026');
    assert.strictEqual(d.querySelector('.featured-article p').textContent, 'Support');
    for (const value of ['Cyberpunk Modathon 2026', 'Dwarven Man', 'NexusSiteBot', 'Dwemer Man', 'A simple user description', 'readme.txt']) {
        assert.ok(d.body.textContent.includes(value), `${value} should remain original UGC`);
    }
    assert.ok(d.body.textContent.includes('趋势模组'), '页面固定栏目标题应翻译');
    dom.window.close();
});
await test('导航、统计标签、日期与计数被替换', async () => {
    const dom = boot(NX_HTML, 'https://www.nexusmods.com/skyrimspecialedition/mods/266');
    const d = dom.window.document;
    const t = d.body.textContent;
    assert.ok(t.includes('模组'), 'MODS 未翻译');
    assert.ok(t.includes('合集'), 'COLLECTIONS 未翻译');
    assert.ok(t.includes('认可数'), 'Endorsements 未翻译');
    assert.ok(t.includes('独立下载'), 'Unique DLs 未翻译');
    assert.ok(t.includes('病毒扫描'), 'Virus scan 未翻译');
    assert.ok(t.includes('前置要求'), 'Requirements 未翻译');
    assert.ok(t.includes('2026年9月6日 06:22'), '日期未转换：' + t);
    assert.ok(t.includes('共 122,730 条结果'), '结果计数未转换');
    assert.strictEqual(dom.window.document.querySelector('button').getAttribute('aria-label'), '显示搜索');
    dom.window.close();
});

await test('mod 描述区域保持原文', async () => {
    const dom = boot(NX_HTML, 'https://www.nexusmods.com/skyrimspecialedition/mods/266');
    assert.strictEqual(
        dom.window.document.querySelector('.mod-description').textContent,
        'The Unofficial Patch fixes hundreds of bugs'
    );
    dom.window.close();
});

await test('页面类型按 URL 判定', async () => {
    const mod = boot(NX_HTML, 'https://www.nexusmods.com/skyrimspecialedition/mods/266');
    assert.strictEqual(mod.window.__MODS_ZH__.page, 'mod');
    mod.window.close();

    const browse = boot(NX_HTML, 'https://www.nexusmods.com/games/skyrimspecialedition/mods');
    assert.strictEqual(browse.window.__MODS_ZH__.page, 'browse');
    browse.window.close();

    const ts = boot(TS_HTML, 'https://thunderstore.io/c/gtfo/p/BepInEx/BepInExPack_GTFO/');
    assert.strictEqual(ts.window.__MODS_ZH__.page, 'package');
    ts.window.close();
});

await test('Nexus routes classify audited page groups', async () => {
    const cases = [
        ['https://www.nexusmods.com/games', 'games'],
        ['https://next.nexusmods.com/', 'home'],
        ['https://www.nexusmods.com/games/skyrimspecialedition', 'game'],
        ['https://www.nexusmods.com/games/skyrimspecialedition/mods', 'browse'],
        ['https://www.nexusmods.com/games/skyrimspecialedition/collections', 'collection'],
        ['https://www.nexusmods.com/collections', 'collection'],
        ['https://www.nexusmods.com/games/skyrimspecialedition/images', 'media'],
        ['https://www.nexusmods.com/games/skyrimspecialedition/videos', 'media'],
        ['https://www.nexusmods.com/news', 'news'],
        ['https://www.nexusmods.com/newsletter', 'global'],
        ['https://forums.nexusmods.com/', 'forums'],
        ['https://help.nexusmods.com/', 'support'],
        ['https://wiki.nexusmods.com/', 'support'],
        ['https://users.nexusmods.com/auth/sign_in', 'account'],
        ['https://www.nexusmods.com/skyrimspecialedition/mods/196306', 'mod'],
    ];
    for (const [url, page] of cases) {
        const dom = boot(NX_HTML, url);
        assert.strictEqual(dom.window.__MODS_ZH__.page, page, url);
        dom.window.close();
    }
});
/* ------------------------------------------------------------------ Nexus 模组浏览页（7 Days To Die）
 * 取证：docs/evidence/nexus-browse-2026-10-27.txt
 *  - 分类筛选：分类名与计数是两个相邻 span（label > p > span.truncate + span.text-neutral-subdued），
 *    同节点形态 "Avatars (10)" 也存在于其它页型/截图中；
 *  - 卡片分类元数据是 a[data-e2eid="mod-tile-category"]，href 同时含 /games/ 与 ?categoryName=；
 *  - 时间范围是 HeadlessUI Popover（选项为按钮内单节点文本），已选 chip 是
 *    button[data-e2eid^="remove-filter-"] 内的 "Time range: 28 Days"；
 *  - 页大小下拉的 label 是大写 "20 Items"（生产 JS 字面量，见证据文件）。
 */

const NX_BROWSE_7DTD_CATS = [
    ['Avatars', '10'], ['Cheats', '4'], ['Creatures', '12'], ['Environment', '5'],
    ['Items - Food', '8'], ['Items and Loot', '29'], ['Maps', '7'], ['Prefabs', '18'],
    ['Quests', '4'], ['Vehicles', '370'], ['XML Edits', '484'], ['Zombies', '195'],
    ['Audio', '227'], ['Crafting', '826'], ['Gameplay', '2,634'], ['Miscellaneous', '320'],
    ['Overhauls', '207'], ['User Interface', '699'], ['Utilities', '224'],
    ['Visuals and Graphics', '197'], ['Weapons', '502'],
];

const NX_BROWSE_CAT_ZH = {
    'Avatars': '头像', 'Cheats': '作弊', 'Creatures': '生物', 'Environment': '环境',
    'Items - Food': '物品 - 食品', 'Items and Loot': '物品与战利品', 'Maps': '地图',
    'Prefabs': '预制建筑', 'Quests': '任务', 'Vehicles': '载具', 'XML Edits': 'XML 修改',
    'Zombies': '僵尸', 'Audio': '音频', 'Crafting': '制作', 'Gameplay': '玩法',
    'Miscellaneous': '杂项', 'Overhauls': '大修', 'User Interface': '用户界面',
    'Utilities': '实用工具', 'Visuals and Graphics': '视觉与画面', 'Weapons': '武器',
};

function nxBrowseCategoryRows(cats) {
    return cats.map(([name, count], i) =>
        '<div class="group/checkbox flex gap-x-2 cursor-pointer">' +
        '<span role="checkbox" aria-checked="false" data-e2eid="checkbox-filter-' + i + '"></span>' +
        '<label for="cat' + i + '"><p class="text-body-md flex gap-x-1">' +
        '<span class="truncate text-neutral-moderate">' + name + '</span>' +
        '<span class="text-neutral-subdued">(' + count + ')</span>' +
        '</p></label></div>').join('');
}

function nxBrowsePage(opts) {
    const gameId = (opts && opts.gameId) || '7daystodie';
    const gameName = (opts && opts.gameName) || '7 Days To Die';
    const cats = (opts && opts.cats) || NX_BROWSE_7DTD_CATS;
    return `<!DOCTYPE html><html><body>
  <nav aria-label="Breadcrumb navigation">
    <a href="https://www.nexusmods.com">Home</a>
    <a href="https://www.nexusmods.com/games/${gameId}">${gameName}</a>
    <span>Mods</span>
  </nav>
  <div class="flex flex-col justify-between space-y-6 gap-x-2 md:flex-row md:items-center">
    <div class="flex min-w-0 grow flex-col gap-x-6 gap-y-4 sm:flex-row sm:items-center">
      <div class="space-y-1.5">
        <h1 class="text-heading-md sm:text-heading-lg text-neutral-strong flex items-center gap-x-2 font-semibold"><span class="line-clamp-2 break-words">${gameName} mods</span></h1>
      </div>
    </div>
  </div>
  <p class="text-body-md text-neutral-moderate min-w-0"><span class="font-semibold text-neutral-strong">Try Premium free</span> - unlock faster downloads &amp; 1-click installs</p>
  <div class="flex gap-x-2"><a class="nxm-button" href="https://users.nexusmods.com/account/billing/premium">Start free trial</a><button type="button" aria-label="Close">X</button></div>
  <div aria-label="Filters panel" id="filters-panel" role="region">
    <button type="button" aria-expanded="true">Hide filters</button>
    <div data-e2eid="category-filter"><div class="-m-1 space-y-2 p-1 scrollbar max-h-96 overflow-auto">
      ${nxBrowseCategoryRows(cats)}
      <div class="group/checkbox flex gap-x-2"><label for="cat-counted"><p class="text-body-md flex gap-x-1" data-nodeform="counted">Zombies (195)</p></label></div>
    </div></div>
  </div>
  <div class="flex items-center gap-x-3">
    <div class="relative"><button type="button" aria-label="Time" aria-expanded="false" class="group/select flex min-h-9 shrink-0 items-center justify-center gap-x-1 rounded"><span class="text-body-lg sm:text-body-md grow truncate text-left">28 Days</span></button></div>
    <div class="relative"><button type="button" aria-label="Mods per page" data-e2eid="select-mods-per-page" class="group/select flex min-h-9 shrink-0 items-center justify-center gap-x-1 rounded"><span class="text-body-lg sm:text-body-md grow truncate text-left">20 Items</span></button></div>
  </div>
  <div class="flex flex-wrap gap-2">
    <button type="button" data-e2eid="remove-filter-time-range-28-days"><div class="relative"><span class="flex items-center gap-x-1 px-2"><span class="sr-only">Remove filter for </span><span class="text-body-sm grow text-left">Time range: 28 Days</span></span></div></button>
    <button type="button" data-e2eid="remove-all-filters">Clear all</button>
  </div>
  <div>9,479 results</div>
  <div class="mods-grid">
    <div class="group/mod-tile flex min-h-108 flex-col rounded bg-surface-mid" data-e2eid="mod-tile">
      <a data-e2eid="mod-tile-title" href="https://www.nexusmods.com/${gameId}/mods/13366">Vehicles</a>
      <a data-e2eid="user-link" href="https://www.nexusmods.com/profile/Avatars?gameId=1059"><span class="truncate">Avatars</span></a>
      <div class="flex flex-col"><a class="nxm-link text-body-sm inline" data-e2eid="mod-tile-category" href="https://www.nexusmods.com/games/${gameId}/mods?categoryName=Vehicles">Vehicles</a></div>
      <div data-e2eid="mod-tile-summary">28 Days later: Cheats and 20 Items appear.</div>
      <p data-e2eid="mod-tile-updated"><span><time datetime="2026-10-27T02:09:01.000Z">4 minutes ago</time></span></p>
    </div>
    <div class="group/mod-tile flex min-h-108 flex-col rounded bg-surface-mid" data-e2eid="mod-tile">
      <a data-e2eid="mod-tile-title" href="https://www.nexusmods.com/${gameId}/mods/2">Gameplay</a>
      <a data-e2eid="user-link" href="https://www.nexusmods.com/profile/28-Days?gameId=1059"><span class="truncate">28 Days</span></a>
      <div class="flex flex-col"><a class="nxm-link text-body-sm inline" data-e2eid="mod-tile-category" href="https://www.nexusmods.com/games/${gameId}/mods?categoryName=Items%20and%20Loot">Items and Loot</a></div>
      <div data-e2eid="mod-tile-summary">A user description mentioning Avatars (10) and Quests.</div>
    </div>
  </div>
</body></html>`;
}

const NX_TIME_PANEL_HTML = `<div id="headlessui-popover-panel-_r_7t_" class="scrollbar z-dropdown flex flex-col overflow-auto rounded border border-stroke-weak bg-surface-mid py-1.5 text-left shadow-md">
  <button type="button"><span class="flex items-center gap-x-3"><span class="text-body-md line-clamp-2 grow text-left">All time</span></span></button>
  <button type="button"><span class="flex items-center gap-x-3"><span class="text-body-md line-clamp-2 grow text-left">24 Hours</span></span></button>
  <button type="button"><span class="flex items-center gap-x-3"><span class="text-body-md line-clamp-2 grow text-left">7 Days</span></span></button>
  <button type="button"><span class="flex items-center gap-x-3"><span class="text-body-md line-clamp-2 grow text-left">14 Days</span></span></button>
  <button type="button"><span class="flex items-center gap-x-3"><span class="text-body-md line-clamp-2 grow text-left">28 Days</span></span></button>
  <button type="button"><span class="flex items-center gap-x-3"><span class="text-body-md line-clamp-2 grow text-left">1 Year</span></span></button>
  <div class="mt-1.5 border-t border-stroke-weak pt-1.5"><form class="space-y-2 px-3 py-2"><div class="flex items-end gap-x-2">
    <div class="space-y-1"><p class="text-body-sm text-neutral-subdued">From</p><div class="w-full min-w-0">
      <label class="mb-2 flex gap-x-1 text-sm sr-only" for="datepicker-from"><span class="text-body-md text-neutral-strong">From date</span></label>
      <input id="datepicker-from" type="date" placeholder="From" name="from" max="2026-10-27"></div></div>
    <div class="space-y-1"><p class="text-body-sm text-neutral-subdued">To</p><div class="w-full min-w-0">
      <label class="mb-2 flex gap-x-1 text-sm sr-only" for="datepicker-to"><span class="text-body-md text-neutral-strong">To date</span></label>
      <input id="datepicker-to" type="date" placeholder="To" name="to" max="2026-10-27"></div></div>
    <button type="submit" class="nxm-button nxm-button-secondary"><span>Go</span></button>
  </div></form></div>
</div>`;

console.log('');
console.log('[jsdom · Nexus Mods 浏览页固定 UI]');

await test('浏览页分类筛选：拆分节点与同节点计数都翻译且计数原样保留', async () => {
    const dom = boot(nxBrowsePage(), 'https://www.nexusmods.com/games/7daystodie/mods?timeRange=28');
    const d = dom.window.document;
    const rows = [...d.querySelectorAll('[data-e2eid="category-filter"] [data-e2eid^="checkbox-filter-"]')];
    assert.strictEqual(rows.length, NX_BROWSE_7DTD_CATS.length, '夹具分类行数量');
    NX_BROWSE_7DTD_CATS.forEach(([name, count], i) => {
        const row = rows[i].parentElement;
        assert.strictEqual(row.querySelector('label span.truncate').textContent, NX_BROWSE_CAT_ZH[name],
            '分类名 ' + name + ' 未翻译');
        assert.strictEqual(row.querySelector('label span.text-neutral-subdued').textContent, '(' + count + ')',
            '计数节点必须原样保留：' + name);
    });
    assert.strictEqual(d.querySelector('[data-nodeform="counted"]').textContent, '僵尸 (195)',
        '同节点形态 "Zombies (195)" 应保留计数');
    assert.ok(!/[A-Za-z]{3}/.test(d.querySelector('[data-e2eid="category-filter"]').textContent.replace(/\b(Audio|XML)\b/g, '')),
        '分类面板不得残留英文词：' + d.querySelector('[data-e2eid="category-filter"]').textContent);
    dom.window.close();
});

await test('浏览页卡片分类元数据翻译，标题/作者/描述与同名 UGC 保持原字节', async () => {
    const dom = boot(nxBrowsePage(), 'https://www.nexusmods.com/games/7daystodie/mods');
    const d = dom.window.document;
    const tiles = [...d.querySelectorAll('[data-e2eid="mod-tile"]')];
    assert.strictEqual(tiles.length, 2);

    assert.strictEqual(tiles[0].querySelector('[data-e2eid="mod-tile-category"]').textContent, '载具',
        '卡片分类值 Vehicles 应翻译（href 含 /games/ 但属固定分类元数据）');
    assert.strictEqual(tiles[0].querySelector('[data-e2eid="mod-tile-title"]').textContent, 'Vehicles',
        'mod 标题恰好叫 Vehicles 时必须保持原字节');
    assert.strictEqual(tiles[0].querySelector('[data-e2eid="user-link"]').textContent, 'Avatars',
        '作者名恰好叫 Avatars 时必须保持原字节');
    assert.strictEqual(tiles[0].querySelector('[data-e2eid="mod-tile-summary"]').textContent,
        '28 Days later: Cheats and 20 Items appear.', '用户描述必须保持原字节');

    assert.strictEqual(tiles[1].querySelector('[data-e2eid="mod-tile-category"]').textContent, '物品与战利品');
    assert.strictEqual(tiles[1].querySelector('[data-e2eid="mod-tile-title"]').textContent, 'Gameplay',
        'mod 标题恰好等于界面词条 Gameplay 时必须保持原字节');
    assert.strictEqual(tiles[1].querySelector('[data-e2eid="user-link"]').textContent, '28 Days',
        '作者名恰好叫 28 Days 时必须保持原字节');
    assert.strictEqual(tiles[1].querySelector('[data-e2eid="mod-tile-summary"]').textContent,
        'A user description mentioning Avatars (10) and Quests.');
    dom.window.close();
});

await test('浏览页页头只换固定 " mods" 后缀并保留游戏名，mod 详情页 h1 不受影响', async () => {
    const dom = boot(nxBrowsePage(), 'https://www.nexusmods.com/games/7daystodie/mods');
    const d = dom.window.document;
    assert.strictEqual(d.querySelector('h1 > span.line-clamp-2').textContent, '7 Days To Die 模组',
        '页头应只替换固定后缀');
    assert.strictEqual(d.querySelector('nav[aria-label] a[href*="/games/"]').textContent, '7 Days To Die',
        '面包屑里的游戏名不得翻译');
    dom.window.close();

    const sky = boot(nxBrowsePage({ gameId: 'skyrimspecialedition', gameName: 'Skyrim Special Edition' }),
        'https://www.nexusmods.com/games/skyrimspecialedition/mods');
    assert.strictEqual(sky.window.document.querySelector('h1 > span.line-clamp-2').textContent,
        'Skyrim Special Edition 模组');
    sky.window.close();

    const mod = boot('<!DOCTYPE html><html><body><h1><span>Vehicles mods</span></h1><h1>Skyrim Special Edition mods</h1></body></html>',
        'https://www.nexusmods.com/7daystodie/mods/13366');
    const md = mod.window.document;
    assert.deepStrictEqual([...md.querySelectorAll('h1')].map(h => h.textContent),
        ['Vehicles mods', 'Skyrim Special Edition mods'], 'mod 详情页标题不得被页头规则改写');
    mod.window.close();
});

await test('会员横幅整句与 CTA 翻译', async () => {
    const dom = boot(nxBrowsePage(), 'https://www.nexusmods.com/games/7daystodie/mods');
    const d = dom.window.document;
    const banner = d.querySelector('p.text-body-md.text-neutral-moderate');
    assert.strictEqual(banner.textContent, '免费试用 Premium - 解锁更快的下载速度与一键安装',
        '横幅由 span + 文本节点拆分，需整体可读：' + banner.textContent);
    assert.strictEqual(banner.querySelector('span').textContent, '免费试用 Premium',
        '粗体 span 的译文不得带前导空格');
    assert.strictEqual(d.querySelector('a[href*="account/billing/premium"]').textContent, '免费试用');
    dom.window.close();
});

await test('时间范围下拉首次打开、关闭后重新插入都被翻译（含 From/To 与 placeholder）', async () => {
    const dom = boot(nxBrowsePage(), 'https://www.nexusmods.com/games/7daystodie/mods?timeRange=28');
    const d = dom.window.document;

    const expectations = [
        ['All time', '所有时间'], ['24 Hours', '24 小时'], ['7 Days', '7 天'],
        ['14 Days', '14 天'], ['28 Days', '28 天'], ['1 Year', '1 年'],
        ['From', '起始日期'], ['To', '截止日期'], ['Go', '跳转'],
    ];

    const assertPanel = (label) => {
        const panel = d.querySelector('[id^="headlessui-popover-panel"]');
        assert.ok(panel, label + '：面板未挂载');
        const opts = [...panel.querySelectorAll('button[type="button"] > span > span')].map(s => s.textContent);
        assert.deepStrictEqual(opts, ['所有时间', '24 小时', '7 天', '14 天', '28 天', '1 年'],
            label + '：时间选项译文 ' + JSON.stringify(opts));
        const labels = [...panel.querySelectorAll('form p')].map(p => p.textContent);
        assert.deepStrictEqual(labels, ['起始日期', '截止日期'], label + '：From/To 标签');
        const srOnly = [...panel.querySelectorAll('label.sr-only span')].map(s => s.textContent);
        assert.deepStrictEqual(srOnly, ['起始日期', '截止日期'], label + '：From date/To date');
        assert.strictEqual(panel.querySelector('input[name="from"]').getAttribute('placeholder'), '起始日期');
        assert.strictEqual(panel.querySelector('input[name="to"]').getAttribute('placeholder'), '截止日期');
        assert.strictEqual(panel.querySelector('button[type="submit"]').textContent.trim(), '跳转');
        for (const [en, zh] of expectations) assert.ok(zh.length > 0, en);
    };

    // 首次打开：节点由 HeadlessUI 动态插入
    d.body.insertAdjacentHTML('beforeend', NX_TIME_PANEL_HTML);
    await wait(200);
    assertPanel('首次打开');

    // 关闭：面板被整体移除，再插回一份全新节点
    d.querySelector('[id^="headlessui-popover-panel"]').remove();
    await wait(20);
    d.body.insertAdjacentHTML('beforeend', NX_TIME_PANEL_HTML);
    await wait(200);
    assertPanel('关闭后重新打开');

    // 关闭开关后属性逐字还原（同一宿主上的 placeholder 各自独立）
    const api = dom.window.__MODS_ZH__;
    api.setEnabled(false);
    const restored = d.querySelector('[id^="headlessui-popover-panel"]');
    assert.strictEqual(restored.querySelector('input[name="from"]').getAttribute('placeholder'), 'From');
    assert.strictEqual(restored.querySelector('input[name="to"]').getAttribute('placeholder'), 'To');
    assert.strictEqual(restored.querySelector('button[type="submit"]').textContent.trim(), 'Go');
    assert.deepStrictEqual([...restored.querySelectorAll('button[type="button"] > span > span')].map(s => s.textContent),
        ['All time', '24 Hours', '7 Days', '14 Days', '28 Days', '1 Year'], '关闭后时间选项逐字还原');
    dom.window.close();
});

await test('已选筛选 chip、Clear all 与页大小大写变体翻译且数字保留', async () => {
    const dom = boot(nxBrowsePage(), 'https://www.nexusmods.com/games/7daystodie/mods?timeRange=28');
    const d = dom.window.document;
    const chip = d.querySelector('[data-e2eid="remove-filter-time-range-28-days"]');
    assert.strictEqual(chip.querySelector('.text-body-sm').textContent, '时间范围：28 天');
    assert.strictEqual(chip.querySelector('.sr-only').textContent.trim(), '移除筛选');
    assert.strictEqual(d.querySelector('[data-e2eid="remove-all-filters"]').textContent, '全部清除');

    const selects = [...d.querySelectorAll('[class~="group/select"]')];
    assert.strictEqual(selects[0].textContent.trim(), '28 天', '时间下拉当前值');
    assert.strictEqual(selects[1].textContent.trim(), '每页 20 项', '页大小大写 "20 Items" 变体');
    assert.strictEqual(d.querySelector('button[aria-label="每页模组数"]') ? 1 : 0, 1, 'aria-label 仍应翻译');

    // 小写 / 复数 / 数字变体
    const variants = boot(`<!DOCTYPE html><html><body>
      <div class="flex flex-wrap gap-2">
        <button type="button" data-e2eid="remove-filter-time-range-7-days"><span class="text-body-sm">Time range: 7 Days</span></button>
        <button type="button" data-e2eid="remove-filter-time-range-custom"><span class="text-body-sm">Time range: custom</span></button>
      </div>
      <button type="button" class="group/select"><span>20 items</span></button>
      <button type="button" class="group/select"><span>1 year</span></button>
      <div>9,479 results</div>
      <time>4 minutes ago</time>
    </body></html>`, 'https://www.nexusmods.com/games/7daystodie/mods');
    const vd = variants.window.document;
    assert.deepStrictEqual([...vd.querySelectorAll('[data-e2eid^="remove-filter-"]')].map(b => b.textContent.trim()),
        ['时间范围：7 天', '时间范围：自定义'], 'chip 的日期值与自定义值都要保留含义');
    assert.deepStrictEqual([...vd.querySelectorAll('[class~="group/select"]')].map(b => b.textContent.trim()),
        ['每页 20 项', '1 年'], '大小写变体');
    assert.ok(vd.body.textContent.includes('共 9,479 条结果'), '结果计数数字保留');
    assert.ok(vd.body.textContent.includes('4 分钟前'), '相对时间数字保留');
    variants.window.close();
    dom.window.close();
});

await test('浏览页关闭开关逐字还原（含分类/页头/chip/属性）并再次启用恢复', async () => {
    const dom = boot(nxBrowsePage(), 'https://www.nexusmods.com/games/7daystodie/mods?timeRange=28');
    const d = dom.window.document;
    const api = dom.window.__MODS_ZH__;
    assert.ok(api, '调试出口 __MODS_ZH__ 缺失');
    d.body.insertAdjacentHTML('beforeend', NX_TIME_PANEL_HTML);
    await wait(200);

    const panel = () => d.querySelector('[id^="headlessui-popover-panel"]');
    assert.strictEqual(d.querySelector('h1 > span').textContent, '7 Days To Die 模组');

    api.setEnabled(false);

    assert.strictEqual(d.querySelector('h1 > span').textContent, '7 Days To Die mods', '页头未还原');
    const firstRow = d.querySelector('[data-e2eid^="checkbox-filter-"]').parentElement;
    assert.strictEqual(firstRow.querySelector('label span.truncate').textContent, 'Avatars', '分类名未还原');
    assert.strictEqual(d.querySelector('[data-nodeform="counted"]').textContent, 'Zombies (195)', '同节点计数未还原');
    assert.strictEqual(d.querySelector('[data-e2eid="mod-tile-category"]').textContent, 'Vehicles', '卡片分类未还原');
    assert.strictEqual(d.querySelector('[data-e2eid="mod-tile-title"]').textContent, 'Vehicles', '标题本就不该改');
    assert.strictEqual(d.querySelector('[data-e2eid="remove-filter-time-range-28-days"] .text-body-sm').textContent,
        'Time range: 28 Days');
    assert.strictEqual(d.querySelector('[data-e2eid="remove-all-filters"]').textContent, 'Clear all');
    assert.deepStrictEqual([...d.querySelectorAll('[class~="group/select"]')].map(b => b.textContent.trim()),
        ['28 Days', '20 Items']);
    assert.strictEqual(panel().querySelector('input[name="from"]').getAttribute('placeholder'), 'From');
    assert.strictEqual(d.querySelector('p.text-body-md.text-neutral-moderate').textContent,
        'Try Premium free - unlock faster downloads & 1-click installs', '横幅未逐字还原');

    api.setEnabled(true);
    assert.strictEqual(d.querySelector('h1 > span').textContent, '7 Days To Die 模组', '再次开启未恢复');
    assert.strictEqual(d.querySelector('[data-e2eid="remove-all-filters"]').textContent, '全部清除');
    assert.strictEqual(panel().querySelector('input[name="from"]').getAttribute('placeholder'), '起始日期');
    dom.window.close();
});

await test('浏览页 SPA 路由内异步更新与跨游戏切换都按页型上下文翻译', async () => {
    const dom = boot(nxBrowsePage(), 'https://www.nexusmods.com/games/7daystodie/mods');
    const d = dom.window.document;
    const api = dom.window.__MODS_ZH__;
    assert.strictEqual(api.page, 'browse');

    // 异步追加一张新卡片（列表翻页/无限滚动形态）
    d.querySelector('[data-e2eid="mod-tile"]').insertAdjacentHTML('afterend',
        '<div data-e2eid="mod-tile"><a data-e2eid="mod-tile-title" href="https://www.nexusmods.com/7daystodie/mods/3">Zombies</a>' +
        '<div><a data-e2eid="mod-tile-category" href="https://www.nexusmods.com/games/7daystodie/mods?categoryName=Zombies">Zombies</a></div></div>');
    await wait(200);
    const added = [...d.querySelectorAll('[data-e2eid="mod-tile"]')][1];
    assert.strictEqual(added.querySelector('[data-e2eid="mod-tile-category"]').textContent, '僵尸', '异步插入的分类未翻译');
    assert.strictEqual(added.querySelector('[data-e2eid="mod-tile-title"]').textContent, 'Zombies', '异步插入的标题不得翻译');

    // SPA 切到另一款游戏的浏览页：仍是 browse 页型，上下文规则继续生效
    dom.window.history.pushState({}, '', '/games/skyrimspecialedition/mods');
    await wait(400);
    assert.strictEqual(api.page, 'browse');
    d.body.insertAdjacentHTML('beforeend',
        '<div data-e2eid="mod-tile"><div><a data-e2eid="mod-tile-category" href="https://www.nexusmods.com/games/skyrimspecialedition/mods?categoryName=Immersion">Immersion</a></div></div>');
    await wait(200);
    const last = [...d.querySelectorAll('[data-e2eid="mod-tile-category"]')].pop();
    assert.strictEqual(last.textContent, '沉浸感', '切换游戏后卡片分类仍应翻译');
    dom.window.close();
});

await test('浏览页分类与筛选上下文不溢出到 mod 详情页/其它页型', async () => {
    const html = `<!DOCTYPE html><html><body>
      <div data-e2eid="mod-tile-category"><a href="https://www.nexusmods.com/games/7daystodie/mods?categoryName=Vehicles">Vehicles</a></div>
      <h1 class="text-heading-md"><span class="line-clamp-2 break-words">Vehicles mods</span></h1>
      <div class="flex flex-wrap gap-2"><button type="button" data-e2eid="remove-all-filters">Clear all</button></div>
      <button type="button" class="group/select"><span>28 Days</span></button>
      <button type="button" aria-label="Time" class="group/select"><span>28 Days</span></button>
    </body></html>`;
    const mod = boot(html, 'https://www.nexusmods.com/7daystodie/mods/13366');
    const md = mod.window.document;
    assert.strictEqual(md.querySelector('[data-e2eid="mod-tile-category"]').textContent, 'Vehicles',
        'mod 页不得套用浏览页分类规则');
    assert.strictEqual(md.querySelector('h1 span').textContent, 'Vehicles mods');
    assert.strictEqual(md.querySelector('[data-e2eid="remove-all-filters"]').textContent, 'Clear all');
    assert.deepStrictEqual([...md.querySelectorAll('[class~="group/select"]')].map(b => b.textContent.trim()),
        ['28 Days', '28 Days'], 'mod 页不得套用时间范围规则');
    mod.window.close();
});
console.log('');
console.log('[jsdom · Nexus Mods 浏览页固定 UI 补充：页大小营销说明与搜索条件 chip]');

/* 真实 DOM（2026-10-27 实机，/games/7daystodie/mods 页大小下拉面板 id^="headlessui-listbox-options"）：
 *   <div class="mt-4 md:hidden"><p class="text-body-sm text-translucent-moderate">
 *     <span>View more results for mods, collections and media with </span>
 *     <a class="nxm-link nxm-link-variant-secondary text-premium-strong" href="…/premium">premium</a>
 *     <span>.</span></p></div>
 * 三节点拆分，故逐节点按固定 UI 文案翻译（首节点带尾随空格）。 */
const NX_PERPAGE_PANEL_HTML = `<div id="headlessui-listbox-options-_r_8e_" class="z-dropdown flex flex-col rounded border border-stroke-weak bg-surface-mid text-left shadow-md" tabindex="0" role="listbox" data-headlessui-state="open">
  <div class="scrollbar flex max-h-128 flex-col overflow-auto py-1.5">
    <div role="option" id="headlessui-listbox-option-1" aria-selected="true" class="w-full px-3 py-2"><span class="flex items-center gap-x-3"><span class="text-body-md flex min-w-0 grow items-center gap-x-1 text-left"><span class="line-clamp-2 grow">20 Items</span></span></span></div>
    <div role="option" id="headlessui-listbox-option-2" aria-disabled="true" class="w-full px-3 py-2 opacity-40"><span class="flex items-center gap-x-3"><span class="text-body-md flex min-w-0 grow items-center gap-x-1 text-left"><span class="line-clamp-2 grow">40 Items</span></span></span></div>
  </div>
  <div class="mt-4 md:hidden"><p class="text-body-sm text-translucent-moderate"><span>View more results for mods, collections and media with </span><a class="nxm-link nxm-link-variant-secondary text-premium-strong" href="https://www.nexusmods.com/premium">premium</a><span>.</span></p></div>
  <div class="mt-1.5 hidden border-t border-stroke-weak px-3 pt-3.5 pb-1.5 md:block"><div class="flex items-center justify-between gap-x-4"><p class="text-heading-xs text-neutral-strong"><span>Learn more</span><span class="block text-premium-strong">with premium</span></p></div><p class="text-body-sm text-translucent-moderate mt-2.5 mb-4">Browse more results for mods, collections and media everywhere.</p></div>
</div>`;

/* 真实 DOM（同上，搜索条件筛选后）：chip 是 button[data-e2eid^="remove-filter-<field>-"]，
 * 标签为单个文本节点 "Title: <用户输入>"（生产 bundle 里是 `${humanize(field)}: ${value}`），
 * 实测值含冒号、空格、$1、$&、反引号与中文。 */
const NX_SEARCH_CHIP_CASES = [
    ['title', 'Title: 24 Hours: Avatars $1 中文 x', '标题：24 Hours: Avatars $1 中文 x'],
    ['description', 'Description: Author: $& $` 值', '描述：Author: $& $` 值'],
    ['author', 'Author: Vehicles', '作者：Vehicles'],
    ['uploader', 'Uploader: 28 Days', '上传者：28 Days'],
];

function nxSearchChipHTML(field, label) {
    return '<button type="button" data-e2eid="remove-filter-' + field + '-x">' +
        '<div class="relative"><span class="flex items-center gap-x-1 px-2">' +
        '<span class="sr-only">Remove filter for </span>' +
        '<span class="text-body-sm grow text-left">' + label + '</span>' +
        '<svg viewBox="0 0 24 24" role="presentation" class="shrink-0"></svg>' +
        '</span></div></button>';
}

function nxSearchChipsPage() {
    const chips = NX_SEARCH_CHIP_CASES.map(([field, label]) => nxSearchChipHTML(field, label)).join('');
    return `<!DOCTYPE html><html><body>
  <div class="flex flex-wrap gap-2">${chips}<button type="button" data-e2eid="remove-all-filters">Clear all</button></div>
  <div class="mods-grid">
    <div data-e2eid="mod-tile">
      <a data-e2eid="mod-tile-title" href="https://www.nexusmods.com/7daystodie/mods/1">Title: 24 Hours: Avatars $1 中文 x</a>
      <a data-e2eid="user-link" href="https://www.nexusmods.com/profile/Author"><span class="truncate">Author: Vehicles</span></a>
      <div data-e2eid="mod-tile-summary">View more results for mods, collections and media with premium.</div>
      <div><a data-e2eid="mod-tile-category" href="https://www.nexusmods.com/games/7daystodie/mods?categoryName=Vehicles">Vehicles</a></div>
    </div>
  </div>
  <div id="plain-marketing">
    <p id="plain-desktop-body">Browse more results for mods, collections and media everywhere.</p>
    <p id="plain-learn-more">Learn more</p>
    <p id="plain-with-premium">with premium</p>
  </div>
</body></html>`;
}

await test('页大小下拉营销说明（窄屏 md:hidden + 桌面 md:block 两块）翻译，首次打开/关闭重开/禁用还原都对', async () => {
    const dom = boot(nxBrowsePage(), 'https://www.nexusmods.com/games/7daystodie/mods');
    const d = dom.window.document;
    const api = dom.window.__MODS_ZH__;

    const mountPanel = () => {
        d.body.insertAdjacentHTML('beforeend', NX_PERPAGE_PANEL_HTML);
        return d.querySelector('[id^="headlessui-listbox-options"]');
    };
    const marketing = panel => panel.querySelector('div.mt-4 p');
    /* 桌面版营销块（md:block）：<p class="text-heading-xs"><span>Learn more</span>
     * <span class="block text-premium-strong">with premium</span></p> + 一段整句说明 */
    const desktop = panel => panel.querySelector('div[class~="md:block"]');
    const DESKTOP_ZH = {
        head: ['了解更多', '高级会员权益'],
        body: '随处浏览更多模组、合集与媒体结果。',
    };
    const DESKTOP_EN = {
        head: ['Learn more', 'with premium'],
        body: 'Browse more results for mods, collections and media everywhere.',
    };
    const desktopParts = (label) => {
        const box = desktop(d.querySelector('[id^="headlessui-listbox-options"]'));
        assert.ok(box, label + '：桌面版营销块（div.md:block）不存在');
        return {
            head: [...box.querySelectorAll('p.text-heading-xs span')].map(n => n.textContent),
            body: box.querySelector('p.text-body-sm').textContent,
        };
    };
    const assertTranslated = (label) => {
        const panel = d.querySelector('[id^="headlessui-listbox-options"]');
        assert.ok(panel, label + '：面板不存在');
        const p = marketing(panel);
        const parts = ['查看更多模组、合集与媒体结果，需升级为 ', '高级会员', '。'];
        assert.deepStrictEqual([...p.querySelectorAll('span, a')].map(n => n.textContent), parts,
            label + '：营销说明三节点译文 ' + JSON.stringify([...p.querySelectorAll('span, a')].map(n => n.textContent)));
        assert.deepStrictEqual([...panel.querySelectorAll('[role="option"] span.line-clamp-2')].map(n => n.textContent),
            ['每页 20 项', '每页 40 项'], label + '：页大小选项');
        assert.strictEqual(p.querySelector('a').getAttribute('href'), 'https://www.nexusmods.com/premium',
            label + '：链接 href 不得改动');
        /* 桌面版三节点：旧 dist 在 ≥md 视口实测仍是英文，这里逐节点锁死 */
        assert.deepStrictEqual(desktopParts(label), DESKTOP_ZH, label + '：桌面版营销块译文');
    };

    mountPanel();
    await wait(250);
    assertTranslated('首次打开');

    d.querySelector('[id^="headlessui-listbox-options"]').remove();
    await wait(30);
    mountPanel();
    await wait(250);
    assertTranslated('关闭后重新打开');

    api.setEnabled(false);
    const restored = marketing(d.querySelector('[id^="headlessui-listbox-options"]'));
    assert.deepStrictEqual([...restored.querySelectorAll('span, a')].map(n => n.textContent),
        ['View more results for mods, collections and media with ', 'premium', '.'],
        '关闭后营销说明必须逐字还原（含首节点尾随空格）');
    assert.deepStrictEqual(desktopParts('关闭后'), DESKTOP_EN, '关闭后桌面版营销块未逐字还原');
    api.setEnabled(true);
    assertTranslated('再次开启');
    dom.window.close();
});

await test('营销说明同串出现在 mod 标题/描述时保持原字节（只有固定 UI 面板才翻）', async () => {
    const dom = boot(nxSearchChipsPage(), 'https://www.nexusmods.com/games/7daystodie/mods');
    const d = dom.window.document;
    await wait(200);
    const tile = d.querySelector('[data-e2eid="mod-tile"]');
    assert.strictEqual(tile.querySelector('[data-e2eid="mod-tile-summary"]').textContent,
        'View more results for mods, collections and media with premium.', 'mod 描述里的同串不得翻译');
    assert.strictEqual(tile.querySelector('[data-e2eid="mod-tile-title"]').textContent,
        'Title: 24 Hours: Avatars $1 中文 x', 'mod 标题里的同串不得翻译');
    /* 桌面版营销块的三条文案在普通正文里（不在 listbox 面板里）同样一个字节都不动 */
    assert.strictEqual(d.getElementById('plain-desktop-body').textContent,
        'Browse more results for mods, collections and media everywhere.', '正文里的桌面版整句不得翻译');
    assert.strictEqual(d.getElementById('plain-learn-more').textContent, 'Learn more',
        '正文里的 Learn more 不得翻译');
    assert.strictEqual(d.getElementById('plain-with-premium').textContent, 'with premium',
        '正文里的 with premium 不得翻译');

    // 同一串进入固定 UI 面板（页大小下拉）时才翻译
    d.body.insertAdjacentHTML('beforeend', NX_PERPAGE_PANEL_HTML);
    await wait(250);
    const p = d.querySelector('div.mt-4 p');
    assert.strictEqual(p.textContent, '查看更多模组、合集与媒体结果，需升级为 高级会员。');
    dom.window.close();
});

await test('已选搜索条件 chip：四种前缀翻译，用户输入值逐字节保留', async () => {
    const dom = boot(nxSearchChipsPage(), 'https://www.nexusmods.com/games/7daystodie/mods');
    const d = dom.window.document;
    const api = dom.window.__MODS_ZH__;
    await wait(200);

    for (const [field, label, expected] of NX_SEARCH_CHIP_CASES) {
        const chip = d.querySelector('[data-e2eid="remove-filter-' + field + '-x"]');
        assert.ok(chip, '缺少 chip：' + field);
        assert.strictEqual(chip.querySelector('.text-body-sm').textContent, expected,
            field + '：chip 前缀译文/值被改动');
        assert.strictEqual(chip.querySelector('.sr-only').textContent.trim(), '移除筛选', 'sr-only 无障碍文案');
    }
    assert.strictEqual(d.querySelector('[data-e2eid="remove-all-filters"]').textContent, '全部清除');

    api.setEnabled(false);
    for (const [field, label] of NX_SEARCH_CHIP_CASES) {
        assert.strictEqual(d.querySelector('[data-e2eid="remove-filter-' + field + '-x"] .text-body-sm').textContent,
            label, field + '：关闭后未逐字还原');
    }
    api.setEnabled(true);
    assert.strictEqual(d.querySelector('[data-e2eid="remove-filter-title-x"] .text-body-sm').textContent,
        '标题：24 Hours: Avatars $1 中文 x', '再次开启未恢复');
    dom.window.close();
});

await test('chip 同串出现在 mod 标题/描述/作者名时不得翻译（无无界替换）', async () => {
    const dom = boot(nxSearchChipsPage(), 'https://www.nexusmods.com/games/7daystodie/mods');
    const d = dom.window.document;
    await wait(200);
    const tile = d.querySelector('[data-e2eid="mod-tile"]');
    assert.strictEqual(tile.querySelector('[data-e2eid="mod-tile-title"]').textContent,
        'Title: 24 Hours: Avatars $1 中文 x', 'mod 标题里的 "Title: …" 不得翻');
    assert.strictEqual(tile.querySelector('[data-e2eid="user-link"]').textContent,
        'Author: Vehicles', '作者名里的 "Author: …" 不得翻');
    assert.strictEqual(tile.querySelector('[data-e2eid="mod-tile-category"]').textContent, '载具');

    // 非 chip 容器的普通固定 UI 文本也不得被前缀规则改写
    d.body.insertAdjacentHTML('beforeend',
        '<div id="plain"><span class="text-body-sm">Title: 24 Hours: Avatars $1 中文 x</span></div>');
    await wait(200);
    assert.strictEqual(d.getElementById('plain').textContent, 'Title: 24 Hours: Avatars $1 中文 x',
        'chip 前缀规则只在 chip 容器内生效');
    dom.window.close();
});
console.log('');
console.log('[jsdom · Code Review 定点回归：SPA 原文保真 / 站点原地改写 / Items 与横幅作用域]');

await test('SPA 切页往返后关闭开关：导航与分类的原文不丢，逐字还原', async () => {
    const dom = boot(nxBrowsePage(), 'https://www.nexusmods.com/games/7daystodie/mods');
    const d = dom.window.document;
    const api = dom.window.__MODS_ZH__;

    // 站点级导航与分类筛选（均为翻译后仍保留在 DOM 的节点）
    d.body.insertAdjacentHTML('afterbegin', '<header><button>GAMES</button><button>MODS</button></header>');
    await wait(200);
    assert.ok(d.querySelector('header').textContent.includes('游戏'), '导航未翻译');
    assert.strictEqual(d.querySelector('[data-e2eid="category-filter"] label span.truncate').textContent, '头像');

    // 浏览页 → mod 详情页（pushState，SPA 不销毁导航/筛选节点）
    dom.window.history.pushState({}, '', '/games/7daystodie/mods/999');
    await wait(120);
    assert.strictEqual(api.page, 'mod', '页型未切换');

    // popstate 回到浏览页
    dom.window.history.pushState({}, '', '/games/7daystodie/mods');
    dom.window.dispatchEvent(new dom.window.PopStateEvent('popstate'));
    await wait(120);
    assert.strictEqual(api.page, 'browse', '页型未切回');

    api.setEnabled(false);
    assert.strictEqual(d.querySelector('header').textContent, 'GAMESMODS',
        'SPA 切页后导航原文丢失：' + d.querySelector('header').textContent);
    assert.strictEqual(d.querySelector('[data-e2eid="category-filter"] label span.truncate').textContent, 'Avatars',
        'SPA 切页后分类原文丢失');
    assert.strictEqual(d.querySelector('[data-e2eid="remove-filter-time-range-28-days"] .text-body-sm').textContent,
        'Time range: 28 Days', 'SPA 切页后 chip 原文丢失');

    api.setEnabled(true);
    assert.ok(d.querySelector('header').textContent.includes('游戏'), '再次开启未恢复翻译');
    assert.strictEqual(d.querySelector('[data-e2eid="category-filter"] label span.truncate').textContent, '头像');
    dom.window.close();
});

await test('站点原地改写同一文本节点：以站点新值为准，关闭后不恢复旧值', async () => {
    const dom = boot(nxSearchChipsPage(), 'https://www.nexusmods.com/games/7daystodie/mods');
    const d = dom.window.document;
    const api = dom.window.__MODS_ZH__;
    await wait(200);

    const spanOf = field => d.querySelector('[data-e2eid="remove-filter-' + field + '-x"] .text-body-sm');
    const author = spanOf('author');
    assert.strictEqual(author.textContent, '作者：Vehicles');

    // 站点原地改写（同一个 Text 节点）
    const textNode = author.firstChild;
    textNode.nodeValue = 'Author: Vehicles 2';
    await wait(250);
    assert.strictEqual(author.textContent, '作者：Vehicles 2', '站点改写后应重新翻译新值');

    textNode.nodeValue = 'Author: $& 中文  双空格';
    await wait(250);
    assert.strictEqual(author.textContent, '作者：$& 中文  双空格', '多次改写后仍按原始文本保值');

    api.setEnabled(false);
    assert.strictEqual(author.textContent, 'Author: $& 中文  双空格',
        '关闭开关必须恢复站点当前值，而不是第一次翻译前的旧值');
    api.setEnabled(true);
    assert.strictEqual(author.textContent, '作者：$& 中文  双空格', '再次开启未重新翻译');
    api.setEnabled(false);
    assert.strictEqual(author.textContent, 'Author: $& 中文  双空格', '二次关闭仍要恢复站点值');

    // 站点在本脚本写入之后再改写（翻译态被覆盖）
    api.setEnabled(true);
    await wait(120);
    author.firstChild.nodeValue = 'Author: Vehicles 3';
    await wait(250);
    assert.strictEqual(author.textContent, '作者：Vehicles 3');
    api.setEnabled(false);
    assert.strictEqual(author.textContent, 'Author: Vehicles 3');

    // 站点改成"没有词条的新文本"：不能在关闭时被旧原文覆盖
    api.setEnabled(true);
    await wait(120);
    author.firstChild.nodeValue = 'a plain site value';
    await wait(250);
    assert.strictEqual(author.textContent, 'a plain site value', '无词条的新文本不应被翻译');
    api.setEnabled(false);
    assert.strictEqual(author.textContent, 'a plain site value', '关闭时必须恢复站点当前文本（含无词条值）');
    dom.window.close();
});

await test('站点原地改写属性：同一宿主多个属性各自独立，关闭后恢复站点新值', async () => {
    const dom = boot(nxBrowsePage(), 'https://www.nexusmods.com/games/7daystodie/mods');
    const d = dom.window.document;
    const api = dom.window.__MODS_ZH__;
    d.body.insertAdjacentHTML('beforeend', NX_TIME_PANEL_HTML);
    await wait(250);

    const input = d.querySelector('[id^="headlessui-popover-panel"] input[name="from"]');
    assert.strictEqual(input.getAttribute('placeholder'), '起始日期');
    input.setAttribute('aria-label', 'From');
    input.setAttribute('placeholder', 'From date');
    await wait(250);
    assert.strictEqual(input.getAttribute('placeholder'), '起始日期', '新占位符未翻译');
    assert.strictEqual(input.getAttribute('aria-label'), '起始日期', '新增属性未翻译');

    // 站点把属性改成"没有词条的新值"：也不能在关闭时被旧原文覆盖
    input.setAttribute('placeholder', 'From date (updated)');
    await wait(200);
    assert.strictEqual(input.getAttribute('placeholder'), 'From date (updated)', '无词条的新值不应被翻译');

    api.setEnabled(false);
    assert.strictEqual(input.getAttribute('placeholder'), 'From date (updated)', '属性还原必须用站点当前值（含无词条值）');
    assert.strictEqual(input.getAttribute('aria-label'), 'From', 'aria-label 独立还原');
    api.setEnabled(true);
    assert.strictEqual(input.getAttribute('aria-label'), '起始日期');
    assert.strictEqual(input.getAttribute('placeholder'), 'From date (updated)');
    dom.window.close();
});

await test('Items 分页规则只作用于分页控件：mod 详情正文与用户 title/summary 保持原文', async () => {
    const browse = boot(nxBrowsePage(), 'https://www.nexusmods.com/games/7daystodie/mods');
    const bd = browse.window.document;
    await wait(200);
    assert.strictEqual(bd.querySelector('[data-e2eid="select-mods-per-page"] span').textContent, '每页 20 项',
        '真实分页控件必须仍翻译');
    assert.strictEqual(bd.querySelector('[data-e2eid="mod-tile-summary"]').textContent,
        '28 Days later: Cheats and 20 Items appear.', '用户摘要里的同串不得翻译');
    browse.window.close();

    // 大小写 / 单数变体：分页控件上下文（浏览页）翻，同页普通正文不翻
    const ctl = boot(`<!DOCTYPE html><html><body>
      <button type="button" class="group/select"><span>1 Item</span></button>
      <button type="button" class="group/select"><span>40 Items</span></button>
      <div id="plain"><p>20 Items</p><p>1 Item</p></div>
    </body></html>`, 'https://www.nexusmods.com/games/7daystodie/mods');
    const cd = ctl.window.document;
    await wait(200);
    assert.deepStrictEqual([...cd.querySelectorAll('[class~="group/select"]')].map(b => b.textContent.trim()),
        ['每页 1 项', '每页 40 项'], '分页控件的单数/大写变体应翻译');
    assert.deepStrictEqual([...cd.querySelectorAll('#plain p')].map(p => p.textContent), ['20 Items', '1 Item'],
        '普通正文里的 "20 Items" / "1 Item" 不得翻译');
    ctl.window.close();

    // mod 详情页：同样没有分页控件上下文，正文保持原文
    const det = boot('<!DOCTYPE html><html><body><article id="mod-detail"><p>20 Items</p><p>1 Item</p></article></body></html>',
        'https://www.nexusmods.com/games/7daystodie/mods/999');
    const dd = det.window.document;
    await wait(200);
    assert.deepStrictEqual([...dd.querySelectorAll('#mod-detail p')].map(p => p.textContent), ['20 Items', '1 Item'],
        'mod 详情正文不得翻译');
    det.window.close();
});

await test('Try Premium free 只在会员横幅容器内翻译，详情正文同串保持原文', async () => {
    const browse = boot(nxBrowsePage(), 'https://www.nexusmods.com/games/7daystodie/mods');
    const bd = browse.window.document;
    await wait(200);
    const banner = bd.querySelector('p.text-body-md.text-neutral-moderate');
    assert.strictEqual(banner.textContent, '免费试用 Premium - 解锁更快的下载速度与一键安装', '横幅必须仍翻译');
    browse.window.close();

    // mod 详情页：同结构横幅翻，普通段落/标题里的同串不翻
    const det = boot(`<!DOCTYPE html><html><body>
      <p class="text-body-md text-neutral-moderate min-w-0"><span class="font-semibold text-neutral-strong">Try Premium free</span> - unlock faster downloads &amp; 1-click installs</p>
      <h1><span>Try Premium free</span></h1>
      <article class="mod-description"><p>Try Premium free</p><p>- unlock faster downloads &amp; 1-click installs</p></article>
    </body></html>`, 'https://www.nexusmods.com/games/7daystodie/mods/999');
    const dd = det.window.document;
    await wait(200);
    assert.strictEqual(dd.querySelector('body > p').textContent, '免费试用 Premium - 解锁更快的下载速度与一键安装',
        '站点级横幅在 mod 页也应翻译');
    assert.strictEqual(dd.querySelector('h1').textContent, 'Try Premium free', 'mod 标题里的同串不得翻译');
    assert.deepStrictEqual([...dd.querySelectorAll('.mod-description p')].map(p => p.textContent),
        ['Try Premium free', '- unlock faster downloads & 1-click installs'], '描述正文里的同串不得翻译');
    det.window.close();
});
console.log('');
console.log('[jsdom · 关闭期间站点改写：再次开启/关闭不得复活过期原文]');

/* 真实时序（独立复验给出）：
 *   启用 → 关闭（restoreAll 删 lastWritten，但 originals 保留旧值）→ 站点在关闭期间改写同一节点
 *   → 再次启用（refreshOriginal 因 lastWritten===undefined 直接 return）→ 再关闭 → 旧原文复活。
 * 覆盖 text / 同一元素多属性 / 非词条新值 / 可翻译新值 / 输入 value 不变 / 关闭期间移除属性。 */
const NX_ATTR_PANEL_HTML = `<!DOCTYPE html><html><body>
  <div id="headlessui-popover-panel-mz" class="z-dropdown flex flex-col rounded border" role="dialog">
    <form class="space-y-2 px-3 py-2">
      <input id="mz-attr-host" type="date" placeholder="From" aria-label="To" title="Go" value="keep-me">
      <input id="mz-attr-host2" type="date" placeholder="From" aria-label="To" title="Go">
    </form>
  </div>
</body></html>`;

const nxChipSpan = (d, field) => d.querySelector('[data-e2eid="remove-filter-' + field + '-x"] .text-body-sm');

await test('关闭期间站点改写文本节点（非词条新值）：再次开启/关闭都保持站点新值', async () => {
    const dom = boot(nxSearchChipsPage(), 'https://www.nexusmods.com/games/7daystodie/mods');
    const d = dom.window.document;
    const api = dom.window.__MODS_ZH__;
    await wait(200);

    const span = nxChipSpan(d, 'author');
    assert.strictEqual(span.textContent, '作者：Vehicles');
    const node = span.firstChild;

    api.setEnabled(false);
    assert.strictEqual(span.textContent, 'Author: Vehicles', '关闭后应逐字还原');

    // 站点在关闭期间改写同一 Text 节点（无词条）
    node.nodeValue = 'a plain site value';
    api.setEnabled(true);
    assert.strictEqual(span.textContent, 'a plain site value', '无词条的新值不应被翻译');

    api.setEnabled(false);
    assert.strictEqual(span.textContent, 'a plain site value',
        '关闭不能复活旧原文（实际 ' + JSON.stringify(span.textContent) + '）');

    api.setEnabled(true);
    api.setEnabled(false);
    assert.strictEqual(span.textContent, 'a plain site value', '二次开关仍不得复活旧值');
    dom.window.close();
});

await test('关闭期间站点改写文本节点（新的可翻译原文）：按新值翻译，关闭后恢复新值', async () => {
    const dom = boot(nxSearchChipsPage(), 'https://www.nexusmods.com/games/7daystodie/mods');
    const d = dom.window.document;
    const api = dom.window.__MODS_ZH__;
    await wait(200);

    const span = nxChipSpan(d, 'author');
    const node = span.firstChild;
    api.setEnabled(false);
    node.nodeValue = 'Author: Vehicles 9';
    api.setEnabled(true);
    assert.strictEqual(span.textContent, '作者：Vehicles 9', '新可翻译原文应按新值翻译');
    api.setEnabled(false);
    assert.strictEqual(span.textContent, 'Author: Vehicles 9', '关闭应恢复新值而不是最初的 Vehicles');
    dom.window.close();
});

await test('关闭期间站点改写属性：非词条/可翻译新值都保留，多属性独立，输入 value 不变', async () => {
    const dom = boot(NX_ATTR_PANEL_HTML, 'https://www.nexusmods.com/games/7daystodie/mods');
    const d = dom.window.document;
    const api = dom.window.__MODS_ZH__;
    await wait(200);

    const el = d.getElementById('mz-attr-host');
    const other = d.getElementById('mz-attr-host2');
    assert.strictEqual(el.getAttribute('placeholder'), '起始日期');
    assert.strictEqual(el.getAttribute('aria-label'), '截止日期');
    assert.strictEqual(el.getAttribute('title'), '跳转');
    assert.strictEqual(el.getAttribute('value'), 'keep-me', '输入 value 不得被改动');

    api.setEnabled(false);
    assert.strictEqual(el.getAttribute('placeholder'), 'From');
    assert.strictEqual(el.getAttribute('aria-label'), 'To');
    assert.strictEqual(el.getAttribute('title'), 'Go');
    assert.strictEqual(el.getAttribute('value'), 'keep-me');

    // 关闭期间站点改写：placeholder → 非词条新值；aria-label → 可翻译新值
    el.setAttribute('placeholder', 'Site placeholder');
    el.setAttribute('aria-label', 'From date');
    api.setEnabled(true);
    assert.strictEqual(el.getAttribute('placeholder'), 'Site placeholder', '无词条新值不应被翻译');
    assert.strictEqual(el.getAttribute('aria-label'), '起始日期', '新的可翻译值应翻译');
    assert.strictEqual(el.getAttribute('value'), 'keep-me', '输入 value 不得被改动');

    api.setEnabled(false);
    assert.strictEqual(el.getAttribute('placeholder'), 'Site placeholder',
        '关闭不能复活旧占位符 From（实际 ' + JSON.stringify(el.getAttribute('placeholder')) + '）');
    assert.strictEqual(el.getAttribute('aria-label'), 'From date', '关闭应恢复新 aria-label 而不是 To');
    assert.strictEqual(el.getAttribute('title'), 'Go', '未改动的属性照常还原');
    assert.strictEqual(el.getAttribute('value'), 'keep-me');

    // 同一宿主的另一个元素不受影响
    assert.strictEqual(other.getAttribute('placeholder'), 'From');
    assert.strictEqual(other.getAttribute('value'), null);
    dom.window.close();
});

await test('关闭期间站点移除属性：再次开启/关闭不得复活该属性', async () => {
    const dom = boot(NX_ATTR_PANEL_HTML, 'https://www.nexusmods.com/games/7daystodie/mods');
    const d = dom.window.document;
    const api = dom.window.__MODS_ZH__;
    await wait(200);

    const el = d.getElementById('mz-attr-host');
    assert.strictEqual(el.getAttribute('title'), '跳转');

    api.setEnabled(false);
    el.removeAttribute('title');
    api.setEnabled(true);
    assert.strictEqual(el.hasAttribute('title'), false, '已移除的 title 不应被重新翻译出来');
    api.setEnabled(false);
    assert.strictEqual(el.hasAttribute('title'), false, '关闭不能复活站点已移除的属性');

    // 其它属性仍照常工作（不破坏 placeholder / aria-label 的还原能力）
    assert.strictEqual(el.getAttribute('placeholder'), 'From');
    assert.strictEqual(el.getAttribute('aria-label'), 'To');
    dom.window.close();
});

await test('textarea 的 placeholder 在开关往返后逐字不变，input 的 aria-label/title 照常翻译还原', async () => {
    // 说明：TEXTAREA 在引擎里属 SKIP_TAGS，scanRoot 会整元素跳过（translateAttributes 里的
    // TEXTAREA 豁免在 scanRoot 过滤之后不可达，属既有行为，本轮不改）。这条用例只锁定
    // "属性恢复收窄不能损坏 textarea 上的既有属性"，以及 input 的 aria-label/title 仍各自独立还原。
    const html = `<!DOCTYPE html><html><body>
      <div id="headlessui-popover-panel-mz" class="z-dropdown" role="dialog">
        <textarea id="mz-ta" placeholder="From" aria-label="To" title="Go"></textarea>
        <input id="mz-inp" placeholder="From" aria-label="To" title="Go">
      </div>
    </body></html>`;
    const dom = boot(html, 'https://www.nexusmods.com/games/7daystodie/mods');
    const d = dom.window.document;
    const api = dom.window.__MODS_ZH__;
    await wait(200);

    const ta = d.getElementById('mz-ta');
    const before = ['placeholder', 'aria-label', 'title'].map(a => ta.getAttribute(a));
    const inp = d.getElementById('mz-inp');
    assert.strictEqual(inp.getAttribute('aria-label'), '截止日期');
    assert.strictEqual(inp.getAttribute('title'), '跳转');

    api.setEnabled(false);
    assert.deepStrictEqual(['placeholder', 'aria-label', 'title'].map(a => ta.getAttribute(a)), before,
        'textarea 上的属性在开关往返后必须逐字不变');
    assert.strictEqual(inp.getAttribute('aria-label'), 'To');
    assert.strictEqual(inp.getAttribute('title'), 'Go');
    api.setEnabled(true);
    assert.strictEqual(inp.getAttribute('aria-label'), '截止日期', '再次开启后 aria-label 仍应翻译');
    dom.window.close();
});

await test('重复扫描与 SPA 往返不改变"关闭期间站点新值"的结论', async () => {
    const dom = boot(nxSearchChipsPage(), 'https://www.nexusmods.com/games/7daystodie/mods');
    const d = dom.window.document;
    const api = dom.window.__MODS_ZH__;
    await wait(200);

    const span = nxChipSpan(d, 'author');
    api.setEnabled(false);
    span.firstChild.nodeValue = 'plain spa value';
    api.setEnabled(true);
    api.rescan();
    api.rescan();
    await wait(200);
    assert.strictEqual(span.textContent, 'plain spa value', '重复扫描后仍不应翻译非词条新值');

    dom.window.history.pushState({}, '', '/games/7daystodie/mods/999');
    await wait(120);
    dom.window.history.pushState({}, '', '/games/7daystodie/mods');
    dom.window.dispatchEvent(new dom.window.PopStateEvent('popstate'));
    await wait(150);
    assert.strictEqual(api.page, 'browse');

    api.rescan();
    api.setEnabled(false);
    assert.strictEqual(span.textContent, 'plain spa value', 'SPA 往返 + 重扫后关闭仍不得复活旧值');

    // 开启状态下站点改写后"立刻关闭"（不等 80ms 防抖）：也不能复活过期原文
    api.setEnabled(true);
    await wait(150);
    span.firstChild.nodeValue = 'immediate site value';
    api.setEnabled(false);
    assert.strictEqual(span.textContent, 'immediate site value', '关闭前未及观察的站点改写不得被旧原文覆盖');
    dom.window.close();
});
/* ---- v1.0.10：解析期/动态首帧翻译（不依赖 DCL 与 80ms 防抖） ---- */

await test('解析期首批翻译：Thunderstore 注入后的下一个任务内完成（不等 DCL/80ms）', async () => {
    const dom = bootParse('', 'https://thunderstore.io/c/gtfo/', slowDebounce);
    const d = dom.window.document;
    const t0 = Date.now();
    d.body.innerHTML = '<nav><a>Communities</a><a>Developers</a></nav>' +
        '<form><input placeholder="Search Mods..."></form><div>Get Manager</div>';
    await wait(0);
    const cost = Date.now() - t0;
    assert.strictEqual(d.querySelectorAll('nav a')[0].textContent, '社区', '首批静态 UI 未在首帧前翻译');
    assert.strictEqual(d.querySelectorAll('nav a')[1].textContent, '开发者');
    assert.strictEqual(d.querySelector('input').getAttribute('placeholder'), '搜索模组…', '属性未在首帧前翻译');
    assert.strictEqual(d.querySelector('div').textContent, '获取管理器');
    assert.ok(cost < 300, '不应等待 1000ms 防抖或 DCL，实际 ' + cost + 'ms');
    dom.window.close();
});

await test('解析期首批翻译：Nexus 注入后的下一个任务内完成（不等 DCL/80ms）', async () => {
    const dom = bootParse('', 'https://www.nexusmods.com/skyrimspecialedition/mods/123', slowDebounce);
    const d = dom.window.document;
    const t0 = Date.now();
    d.body.innerHTML = '<nav><a>MODS</a><a>COLLECTIONS</a></nav><div>Endorsements</div><div>Virus scan</div>';
    await wait(0);
    const cost = Date.now() - t0;
    assert.strictEqual(d.querySelectorAll('nav a')[0].textContent, '模组');
    assert.strictEqual(d.querySelectorAll('nav a')[1].textContent, '合集');
    assert.strictEqual(d.querySelectorAll('div')[0].textContent, '认可数');
    assert.strictEqual(d.querySelectorAll('div')[1].textContent, '病毒扫描');
    assert.ok(cost < 300, '不应等待 1000ms 防抖或 DCL，实际 ' + cost + 'ms');
    dom.window.close();
});

await test('动态插入的根节点自身属性（placeholder/title/aria-label）在下一个任务内翻译', async () => {
    const dom = boot('<!DOCTYPE html><html><body><div id="host"></div></body></html>', 'https://thunderstore.io/c/gtfo/', slowDebounce);
    const d = dom.window.document;
    const t0 = Date.now();
    const btn = d.createElement('button');
    btn.setAttribute('aria-label', 'Card layout');
    btn.setAttribute('title', 'Cards');
    d.body.appendChild(btn);
    const input = d.createElement('input');
    input.setAttribute('placeholder', 'Search Mods...');
    d.body.appendChild(input);
    await wait(0);
    const cost = Date.now() - t0;
    assert.strictEqual(btn.getAttribute('aria-label'), '卡片布局', '动态根节点 aria-label 未翻译');
    assert.strictEqual(btn.getAttribute('title'), '卡片');
    assert.strictEqual(input.getAttribute('placeholder'), '搜索模组…', '动态根节点 placeholder 未翻译');
    assert.ok(cost < 300, '不应等待 1000ms 防抖，实际 ' + cost + 'ms');
    dom.window.close();
});

await test('动态插入的容器自身：拆分结果计数与列表摘要按父上下文翻译', async () => {
    const dom = boot('<!DOCTYPE html><html><body><main></main></body></html>', 'https://thunderstore.io/c/gtfo/p/Kaldea/', slowDebounce);
    const d = dom.window.document;
    const nbsp = String.fromCharCode(160);
    const t0 = Date.now();
    const count = d.createElement('p');
    count.className = 'package-count';
    count.innerHTML = '<b>1 </b>' + nbsp + 'of' + nbsp + '<b>1</b>' + nbsp + 'result';
    d.querySelector('main').appendChild(count);
    const upload = boot('<!DOCTYPE html><html><body><main></main></body></html>', 'https://thunderstore.io/package/create/', slowDebounce);
    const d2 = upload.window.document;
    const listed = d2.createElement('p');
    listed.innerHTML = 'The package is listed in<!-- --> <b>2</b><!-- --> communities<!-- -->:';
    d2.querySelector('main').appendChild(listed);
    await wait(0);
    const cost = Date.now() - t0;
    assert.strictEqual(count.textContent, '1，共 1 条结果', '动态插入的拆分计数未被接管');
    assert.strictEqual(listed.textContent, '软件包已发布到 2 个社区：', '动态插入的列表摘要未被接管');
    assert.ok(cost < 300, '不应等待 1000ms 防抖，实际 ' + cost + 'ms');
    dom.window.close();
    upload.window.close();
});

await test('React 水合把文本改回英文：下一个任务内再翻，关闭开关逐字还原站点当前值', async () => {
    const dom = boot('<!DOCTYPE html><html><body><nav><a id="x">Communities</a></nav></body></html>', 'https://thunderstore.io/c/gtfo/');
    const d = dom.window.document;
    const api = dom.window.__MODS_ZH__;
    const link = d.getElementById('x');
    assert.strictEqual(link.textContent, '社区');
    link.firstChild.nodeValue = 'Communities';       // 水合：站点把节点换回自己的英文文本
    await wait(0);
    assert.strictEqual(link.textContent, '社区', '水合覆盖后未及时重翻');
    api.setEnabled(false);
    assert.strictEqual(link.textContent, 'Communities', '关闭开关必须还原站点当前值');
    dom.window.close();
});

await test('解析期/动态翻译不污染 head 与 UGC，且幂等（重复回调不重复计数）', async () => {
    const dom = bootParse('', 'https://thunderstore.io/c/gtfo/');
    const d = dom.window.document;
    const api = dom.window.__MODS_ZH__;
    d.body.innerHTML = '<div class="markdown">Communities</div><div class="package-description">Developers</div>';
    await wait(0);
    await wait(0);
    assert.strictEqual(d.querySelector('.markdown').textContent, 'Communities', 'UGC 不得被翻译');
    assert.strictEqual(d.querySelector('.package-description').textContent, 'Developers', 'UGC 不得被翻译');
    assert.strictEqual(d.title, 'raw title', 'head/title 不得被改动');
    const before = api.stats.nodes;
    await wait(120);
    assert.strictEqual(api.stats.nodes, before, '重复回调不得重复计数（幂等）');
    dom.window.close();
});

/* ------------------------------------------------------------------ v1.0.11
 * 夹具按 2026-12 生产 SSR / 线上 bundle 逐字还原（出处见 docs/evidence/thunderstore-detail-2026-12.md）：
 *   上传页   /package/create/   六条 .form-section__header-texts .form-section__description
 *   卡片     .card-package__updated > time（相对时间库本身会输出 yesterday / last week / last month）
 *   统计提示 Radix Tooltip：<div class="tooltip" data-state="delayed-open">6,685 Downloads
 *   详情页   .package-listing-sidebar__content（Dependants 拆成「数字」+「 other mods」两个文本节点）
 *            .package-categories-and-tags__body（官方分类标签，链接带 includedCategories=）
 *   顶栏菜单 navigation-header__dropdown-profile / navigation-header__teams-dropdown
 */
const TS_UPLOAD_FORM_HTML = `<!DOCTYPE html><html><body>
  <main>
    <h1>Upload package</h1>
    <div class="form-sections">
      <section class="form-section"><header class="form-section__header"><div class="form-section__header-texts">
        <h3 class="heading heading--variant--primary heading--size--3">Upload file</h3>
        <div class="form-section__description" id="d1">Upload your package as a ZIP file.</div>
      </div></header><div class="form-section__content"><label class="drag-n-drop"><span class="drag-n-drop__main-text">Choose or drag ZIP file here</span><span class="drag-n-drop__sub-text">10GB max</span></label></div></section>
      <section class="form-section"><header class="form-section__header"><div class="form-section__header-texts">
        <h3 class="heading heading--variant--primary heading--size--3">Team</h3>
        <div class="form-section__description" id="d2">Select the team you want your package to be associated with.</div>
      </div></header><div class="form-section__content"><div class="upload__no-teams"><p class="upload__no-teams-text">No teams available?</p><a class="link community__item" href="/teams/"><span>Create team</span></a></div></div></section>
      <section class="form-section"><header class="form-section__header"><div class="form-section__header-texts">
        <h3 class="heading heading--variant--primary heading--size--3">Communities</h3>
        <div class="form-section__description" id="d3">Select communities you want your package to be listed under.</div>
      </div></header><div class="form-section__content"></div></section>
      <section class="form-section"><header class="form-section__header"><div class="form-section__header-texts">
        <h3 class="heading heading--variant--primary heading--size--3">Categories</h3>
        <div class="form-section__description" id="d4">Select descriptive categories to help people discover your package.</div>
      </div></header><div class="form-section__content"><p class="upload__category-placeholder">Select a community to view available categories</p></div></section>
      <section class="form-section"><header class="form-section__header"><div class="form-section__header-texts">
        <h3 class="heading heading--variant--primary heading--size--3">Contains NSFW content</h3>
        <div class="form-section__description" id="d5">Select if your package contains NSFW material. An "NSFW" -tag will be applied to your package.</div>
      </div></header></section>
      <section class="form-section"><header class="form-section__header"><div class="form-section__header-texts">
        <h3 class="heading heading--variant--primary heading--size--3">Submit</h3>
        <div class="form-section__description" id="d6">Double-check your selections and hit "Submit" when you're ready!</div>
      </div></header></section>
    </div>
    <p class="package-description" id="ugc-desc">Upload your package as a ZIP file.</p>
    <div class="markdown" id="ugc-md"><p>Select the team you want your package to be associated with.</p></div>
    <div class="form-section__description" id="outside">Select communities you want your package to be listed under.</div>
  </main>
</body></html>`;

await test('上传页六条表单区说明（真实 .form-section__header-texts 结构）全部中文化，UGC 与容器外同串保持原文', async () => {
    const dom = boot(TS_UPLOAD_FORM_HTML, 'https://thunderstore.io/package/create/');
    const d = dom.window.document;
    const api = dom.window.__MODS_ZH__;
    assert.strictEqual(api.page, 'upload', '页型判定');
    const expect = {
        d1: '请将软件包以 ZIP 文件格式上传。',
        d2: '选择要与此软件包关联的团队。',
        d3: '选择要列出此软件包的社区。',
        d4: '选择描述性分类，方便其他人发现你的软件包。',
        d5: '请选择软件包是否包含 NSFW 内容；选中后将为软件包添加“NSFW”标签。',
        d6: '请仔细核对所选内容，确认无误后点击“提交”！',
    };
    for (const id of Object.keys(expect)) {
        assert.strictEqual(d.getElementById(id).textContent, expect[id], '表单说明未翻译：' + id + ' -> ' + d.getElementById(id).textContent);
    }
    /* 同区块标题、空态与占位照常（它们不在 ignore 里，原本就能翻） */
    assert.ok(d.body.textContent.includes('上传文件'));
    assert.ok(d.body.textContent.includes('没有可用的团队？') && d.body.textContent.includes('创建团队'));
    assert.ok(d.body.textContent.includes('选择一个社区以查看可用分类'));
    assert.ok(d.body.textContent.includes('最大 10 GB'));
    /* 负例：描述/README 里的同串是 UGC，一律不翻 */
    assert.strictEqual(d.getElementById('ugc-desc').textContent, 'Upload your package as a ZIP file.', '描述区 UGC 不得翻译');
    assert.strictEqual(d.getElementById('ugc-md').textContent, 'Select the team you want your package to be associated with.', 'README 不得翻译');
    /* 负例：放行只针对 .form-section__header-texts 里的说明容器，容器外同串不动 */
    assert.strictEqual(d.getElementById('outside').textContent, 'Select communities you want your package to be listed under.', '放行范围溢出到容器外');
    api.setEnabled(false);
    for (const id of Object.keys(expect)) {
        assert.ok(/^[A-Z]/.test(d.getElementById(id).textContent), '关闭后未逐字还原：' + id + ' -> ' + d.getElementById(id).textContent);
    }
    assert.strictEqual(d.getElementById('d5').textContent, 'Select if your package contains NSFW material. An "NSFW" -tag will be applied to your package.');
    api.setEnabled(true);
    assert.strictEqual(d.getElementById('d1').textContent, expect.d1, '再次开启后应恢复中文');
    dom.window.close();
});

await test('卡片更新时间：无数字相对时间变体（yesterday / last week / last month）与拆节点都翻译，描述同串保持原文', async () => {
    const cases = [
        ['last month', ' 上个月'],
        ['yesterday', ' 昨天'],
        ['last week', ' 上周'],
        ['last year', ' 去年'],
        ['an hour ago', ' 1 小时前'],
        ['a minute ago', ' 1 分钟前'],
        ['3 hours ago', ' 3 小时前'],
        ['9 months ago', ' 9 个月前'],
        ['2 weeks ago', ' 2 周前'],
        ['just now', ' 刚刚'],
    ];
    const cards = cases.map(([en], i) => `
      <div class="card-package" id="card${i}">
        <p class="card-package__description">Updated yesterday and last month.</p>
        <div class="card-package__footer"><span class="card-package__updated" aria-label="Last Updated">
          <time datetime="2026-10-31T20:08:37.633Z"> <!-- -->${en}</time>
        </span></div>
      </div>`).join('');
    /* 负例：这些同串出现在非相对时间组件里（用户名/团队名/普通文本），一个字节都不动 */
    const extras = `
      <div id="plain-yesterday">yesterday</div>
      <a id="team-lastmonth" href="/c/gtfo/p/last month/">last month</a>
      <p class="card-package__meta" id="meta-lastweek">last week</p>
      <time id="plain-time">last month</time>`;
    const dom = boot('<!DOCTYPE html><html><body>' + cards + extras + '</body></html>', 'https://thunderstore.io/c/gtfo/');
    const d = dom.window.document;
    cases.forEach(([en, zh], i) => {
        const card = d.getElementById('card' + i);
        assert.strictEqual(card.querySelector('time').textContent, zh, '相对时间未翻译：' + en + ' -> ' + card.querySelector('time').textContent);
        assert.strictEqual(card.querySelector('.card-package__updated').getAttribute('aria-label'), '最后更新', 'Last Updated aria-label 未翻译');
        assert.strictEqual(card.querySelector('.card-package__description').textContent, 'Updated yesterday and last month.', '卡片描述 UGC 不得翻译');
    });
    /* 负例：无 datetime 的 time、团队名、普通文本里的同串都不翻 */
    assert.strictEqual(d.getElementById('plain-yesterday').textContent, 'yesterday', '普通文本里的 yesterday 不得翻译');
    assert.strictEqual(d.getElementById('team-lastmonth').textContent, 'last month', '团队名 last month 不得翻译');
    assert.strictEqual(d.getElementById('meta-lastweek').textContent, 'last week', '非 <time datetime> 容器的 last week 不得翻译');
    assert.strictEqual(d.getElementById('plain-time').textContent, 'last month', '缺 datetime 的 <time> 不得翻译（锚点是 time[datetime]）');
    const api = dom.window.__MODS_ZH__;
    api.setEnabled(false);
    cases.forEach(([en], i) => {
        assert.strictEqual(d.querySelector('#card' + i + ' time').textContent, ' ' + en, '关闭后未逐字还原：' + en);
    });
    dom.window.close();
});

await test('卡片统计悬浮/focus 提示（Radix tooltip portal）：保留数字与千分位、单复数与 0，UGC 同串不动', async () => {
    const html = `<!DOCTYPE html><html><body>
      <div class="card-package__meta">
        <div data-state="closed" class="meta-item meta-item--variant--default meta-item--size--12">305K</div>
        <button data-state="closed" class="meta-item meta-item--variant--default meta-item--size--12">0</button>
      </div>
      <p class="card-package__description" id="ugc">Lists 6,685 Downloads and 0 Likes on the card.</p>
      <div id="late"></div>
    </body></html>`;
    const dom = boot(html, 'https://thunderstore.io/c/gtfo/');
    const d = dom.window.document;
    const api = dom.window.__MODS_ZH__;
    /* 悬浮/focus 才挂载 portal：动态插入，走 MutationObserver 解析期同一条路径 */
    d.getElementById('late').innerHTML = `
      <div data-radix-popper-content-wrapper="">
        <div class="tooltip" data-state="delayed-open" data-side="bottom" id="t1">6,685 Downloads<svg class="__arrow"></svg></div>
        <div class="tooltip" data-state="delayed-open" data-side="bottom" id="t2">0 Likes<svg class="__arrow"></svg></div>
        <div class="tooltip" data-state="delayed-open" data-side="bottom" id="t3">1 Download<svg class="__arrow"></svg></div>
        <div class="tooltip" data-state="delayed-open" data-side="bottom" id="t4">12,345 Packages<svg class="__arrow"></svg></div>
        <div class="tooltip" data-state="delayed-open" data-side="bottom" id="t5">6685 downloads<svg class="__arrow"></svg></div>
        <div class="tooltip" data-state="delayed-open" data-side="bottom" id="t6">1 like<svg class="__arrow"></svg></div>
        <div class="tooltip" data-state="delayed-open" data-side="bottom" id="t7">Some other hint</div>
        <div class="markdown"><div class="tooltip" id="t8">6,685 Downloads</div></div>
      </div>`;
    await wait(0);
    const expect = {
        t1: '6,685 次下载',
        t2: '0 个赞',
        t3: '1 次下载',
        t4: '12,345 个软件包',
        t5: '6685 次下载',
        t6: '1 个赞',
        t7: 'Some other hint',
        t8: '6,685 Downloads',
    };
    for (const id of Object.keys(expect)) {
        assert.strictEqual(d.getElementById(id).textContent, expect[id], '统计提示未按模板翻译：' + id + ' -> ' + d.getElementById(id).textContent);
    }
    assert.strictEqual(d.getElementById('ugc').textContent, 'Lists 6,685 Downloads and 0 Likes on the card.', '描述里的同串不得翻译');
    const before = api.stats.nodes;
    api.rescan();
    assert.strictEqual(d.getElementById('t1').textContent, '6,685 次下载');
    assert.strictEqual(api.stats.nodes, before, '重复扫描不得重复计数');
    api.setEnabled(false);
    assert.strictEqual(d.getElementById('t1').textContent, '6,685 Downloads', '关闭后未逐字还原 portal 文本');
    assert.strictEqual(d.getElementById('t5').textContent, '6685 downloads');
    dom.window.close();
});

await test('详情页（ForgeCore 真实结构）：侧栏分类标签、Dependants 拆节点、更新时间都中文化，README 与同名链接保持原文', async () => {
    const html = `<!DOCTYPE html><html><body>
      <div class="package-listing-sidebar">
        <div class="package-listing-sidebar__item"><div class="package-listing-sidebar__label">Last Updated</div>
          <div class="package-listing-sidebar__content" id="updated"><span><time datetime="2026-10-31T20:08:37.633Z"> <!-- -->last month</time></span></div></div>
        <div class="package-listing-sidebar__item"><div class="package-listing-sidebar__label">Downloads</div>
          <div class="package-listing-sidebar__content"><span>2.2K</span></div></div>
        <div class="package-listing-sidebar__item"><div class="package-listing-sidebar__label">Dependants</div>
          <div class="package-listing-sidebar__content" id="deps"><a class="link" href="/c/gtfo/p/NAinfini/ForgeCore/dependants/">14<!-- --> other mods</a></div></div>
        <div class="package-listing-sidebar__item"><div class="package-listing-sidebar__label">Dependants</div>
          <div class="package-listing-sidebar__content" id="deps1"><a class="link" href="/c/gtfo/p/NAinfini/ForgeCore/dependants/">1<!-- --> other mod</a></div></div>
        <div class="package-listing-sidebar__item"><div class="package-listing-sidebar__label">Dependants</div>
          <div class="package-listing-sidebar__content" id="deps0"><a class="link" href="/c/gtfo/p/NAinfini/ForgeCore/dependants/">0<!-- --> other mods</a></div></div>
      </div>
      <div class="package-categories-and-tags"><div class="package-categories-and-tags__section">
        <h4 class="heading heading--variant--primary heading--size--4">Categories</h4>
        <div class="package-categories-and-tags__body" id="tags">
          <a class="tag tag--variant--primary tag--size--small tag--hoverable" href="/c/gtfo/?includedCategories=2988">AI Generated</a>
          <a class="tag tag--variant--primary tag--size--small tag--hoverable" href="/c/gtfo/?includedCategories=48">Libraries</a>
        </div>
      </div></div>
      <div class="markdown" id="readme"><p>AI Generated assets and Libraries live in the README.</p></div>
      <div class="package-listing-sidebar__content" id="author-link"><a class="link" href="/c/gtfo/p/Someone/Libraries/">Libraries</a></div>
      <div class="package-listing-sidebar__content" id="not-deps"><a class="link" href="/c/gtfo/p/Someone/Other/">14 other mods</a></div>
    </body></html>`;
    const dom = boot(html, 'https://thunderstore.io/c/gtfo/p/NAinfini/ForgeCore/');
    const d = dom.window.document;
    const api = dom.window.__MODS_ZH__;
    assert.strictEqual(api.page, 'package');
    assert.strictEqual(d.querySelector('#updated time').textContent, ' 上个月', '详情侧栏更新时间未翻译');
    assert.strictEqual(d.getElementById('deps').textContent, '14 个其他模组', 'Dependants 拆节点未翻译：' + d.getElementById('deps').textContent);
    assert.strictEqual(d.getElementById('deps1').textContent, '1 个其他模组', '单数形态');
    assert.strictEqual(d.getElementById('deps0').textContent, '0 个其他模组', '零值形态');
    const tags = [...d.querySelectorAll('#tags a')].map(a => a.textContent);
    assert.deepStrictEqual(tags, ['AI 生成', '库'], '侧栏官方分类标签未复用枚举表：' + tags.join(' / '));
    assert.deepStrictEqual(
        [...d.querySelectorAll('#tags a')].map(a => a.getAttribute('href')),
        ['/c/gtfo/?includedCategories=2988', '/c/gtfo/?includedCategories=48'],
        '标签链接不得改动'
    );
    assert.strictEqual(d.getElementById('readme').textContent, 'AI Generated assets and Libraries live in the README.', 'README 同串不得翻译');
    assert.strictEqual(d.getElementById('author-link').textContent, 'Libraries', '分类容器外的同名链接不得翻译');
    assert.strictEqual(d.getElementById('not-deps').textContent, '14 other mods', '非 dependants 链接里的同串不得翻译');
    api.setEnabled(false);
    assert.strictEqual(d.querySelector('#updated time').textContent, ' last month');
    assert.strictEqual(d.getElementById('deps').textContent, '14 other mods');
    assert.deepStrictEqual([...d.querySelectorAll('#tags a')].map(a => a.textContent), ['AI Generated', 'Libraries']);
    dom.window.close();
});

await test('顶栏用户/团队菜单（点击才挂载）：My profile / All Teams 翻译，用户名与同名团队保持原文', async () => {
    const dom = boot('<!DOCTYPE html><html><body><div id="late"></div></body></html>', 'https://thunderstore.io/c/gtfo/p/NAinfini/ForgeCore/');
    const d = dom.window.document;
    const api = dom.window.__MODS_ZH__;
    d.getElementById('late').innerHTML = `
      <div class="dropdown__content">
        <a class="dropdown__item navigation-header__avatar" href="/settings/linked-accounts/">
          <span class="navigation-header__dropdown-details">
            <span class="navigation-header__dropdown-name" id="uname">HawChow</span>
            <span class="navigation-header__dropdown-profile" id="profile">My profile</span>
          </span>
        </a>
        <a class="dropdown__item navigation-header__dropdown-item" href="/djangoadmin/" id="admin">Admin</a>
        <div class="navigation-header__teams-dropdown" id="teams">
          <div class="navigation-header__teams-filter"><input id="filter" placeholder="Filter teams..." aria-label="Filter teams" type="search"></div>
          <a class="dropdown__item navigation-header__dropdown-item" href="/settings/teams/" id="all-teams">All Teams</a>
          <div class="navigation-header__teams-list">
            <a class="dropdown__item navigation-header__dropdown-item" href="/c/gtfo/p/HawChow/" id="team-real">HawChow</a>
            <a class="dropdown__item navigation-header__dropdown-item" href="/c/gtfo/p/All Teams/" id="team-samename">All Teams</a>
          </div>
        </div>
        <a class="dropdown__item navigation-header__dropdown-item" href="/settings/linked-accounts/" id="settings">Settings</a>
        <a class="dropdown__item navigation-header__dropdown-item" href="/accounts/logout/" id="logout">Log Out</a>
      </div>
      <nav class="mobile-navigation__popover" aria-label="Mobile user menu">
        <a class="mobile-navigation__avatar" href="/settings/linked-accounts/">
          <span class="mobile-navigation__user-details">
            <span class="mobile-navigation__user-name" id="m-uname">HawChow</span>
            <span class="mobile-navigation__user-profile" id="m-profile">My profile</span>
          </span>
        </a>
        <a class="mobile-navigation__popover-item mobile-navigation__popover--thick" href="/settings/teams/" id="m-all-teams">All Teams</a>
        <a class="mobile-navigation__popover-item mobile-navigation__popover--thin" href="/c/gtfo/p/All Teams/" id="m-team-samename"><span class="mobile-navigation__popover-text">All Teams</span></a>
      </nav>`;
    await wait(0);
    assert.strictEqual(d.getElementById('profile').textContent, '我的个人主页', 'My profile 未翻译');
    assert.strictEqual(d.getElementById('uname').textContent, 'HawChow', '用户名不得翻译');
    assert.strictEqual(d.getElementById('all-teams').textContent, '所有团队', 'All Teams 未翻译');
    assert.strictEqual(d.getElementById('team-real').textContent, 'HawChow', '真实团队名不得翻译');
    assert.strictEqual(d.getElementById('team-samename').textContent, 'All Teams', '与界面同名的团队名不得翻译');
    assert.strictEqual(d.getElementById('admin').textContent, '管理后台', 'Admin 未翻译');
    assert.strictEqual(d.getElementById('filter').getAttribute('placeholder'), '筛选团队…', 'Filter teams placeholder 未翻译');
    assert.strictEqual(d.getElementById('filter').getAttribute('aria-label'), '筛选团队', 'Filter teams aria-label 未翻译');
    assert.strictEqual(d.getElementById('settings').textContent, '设置');
    assert.strictEqual(d.getElementById('logout').textContent, '退出登录');
    assert.strictEqual(d.getElementById('m-profile').textContent, '我的个人主页', '移动端 My profile 未翻译');
    assert.strictEqual(d.getElementById('m-uname').textContent, 'HawChow', '移动端用户名不得翻译');
    assert.strictEqual(d.getElementById('m-all-teams').textContent, '所有团队', '移动端 All Teams 未翻译');
    assert.strictEqual(d.getElementById('m-team-samename').textContent, 'All Teams', '移动端同名团队名不得翻译');
    api.setEnabled(false);
    assert.strictEqual(d.getElementById('profile').textContent, 'My profile');
    assert.strictEqual(d.getElementById('all-teams').textContent, 'All Teams');
    assert.strictEqual(d.getElementById('filter').getAttribute('placeholder'), 'Filter teams...');
    dom.window.close();
});

await test('页脚版权行：SSR 整节点与水合拆分插值都只换模板词，年份/主体/href/图标与还原都对', async () => {
    /* 真实 DOM（2026-12 抓取）：<div class="footer-copyright__footnote">© 2026 Thunderstore and
     * contributors.<!-- --> <span>This page is<!-- --> <a href="https://github.com/thunderstore-io/
     * thunderstore-ui/" aria-label="This page is open source, link to Thunderstore UIs Github page"
     * class="link footer-link footer-link--secondary">open-source ❤</a></span></div> */
    const footnote = (holder) => `<div class="footer-copyright__footnote" id="fn">© 2026 ${holder} and contributors.<!-- --> <span>This page is<!-- --> <a href="https://github.com/thunderstore-io/thunderstore-ui/" aria-label="This page is open source, link to Thunderstore UIs Github page" class="link footer-link footer-link--secondary" id="os">open-source ❤</a></span></div>`;
    const html = `<!DOCTYPE html><html><body>
      <footer class="footer__section footer__section--copyright"><div class="footer__inner"><div class="footer-copyright">${footnote('Thunderstore')}</div></div></footer>
      <p id="plain">This page is a footnote about © 2026 Somebody and contributors.</p>
    </body></html>`;
    const dom = boot(html, 'https://thunderstore.io/c/gtfo/');
    const d = dom.window.document;
    const api = dom.window.__MODS_ZH__;
    const link = d.getElementById('os');
    const original = '© 2026 Thunderstore and contributors. This page is open-source ❤';

    /* ① SSR 整节点形态 */
    assert.strictEqual(d.getElementById('fn').textContent, '© 2026 Thunderstore 及贡献者。 本页 开源 ❤',
        '整节点版权行未按模板翻译：' + d.getElementById('fn').textContent);
    assert.strictEqual(link.getAttribute('href'), 'https://github.com/thunderstore-io/thunderstore-ui/', 'href 不得改动');
    assert.strictEqual(link.getAttribute('aria-label'), '本页面为开源项目，查看 Thunderstore UI 的 GitHub 页面', 'aria-label 未翻译');
    assert.strictEqual(d.getElementById('os'), link, '内联链接节点身份不得改变');
    /* 负例：普通文本里的同串不是页脚，不得翻译 */
    assert.strictEqual(d.getElementById('plain').textContent, 'This page is a footnote about © 2026 Somebody and contributors.', '页脚外的同串不得翻译');

    /* ② 关闭逐字还原 */
    api.setEnabled(false);
    assert.strictEqual(d.getElementById('fn').textContent, original, '关闭后未逐字还原页脚');
    assert.strictEqual(d.getElementById('os'), link, '还原后内联链接仍是同一节点');
    api.setEnabled(true);
    assert.strictEqual(d.getElementById('fn').textContent, '© 2026 Thunderstore 及贡献者。 本页 开源 ❤');

    /* ③ 水合把年份与主体拆成多个节点（截图里的 Overwolf Ltd） */
    d.querySelector('.footer-copyright').innerHTML =
        '<div class="footer-copyright__footnote" id="fn">© <!-- -->2026<!-- --> Overwolf Ltd and contributors.<!-- --> <span>This page is<!-- --> <a href="https://github.com/thunderstore-io/thunderstore-ui/" aria-label="This page is open source, link to Thunderstore UIs Github page" class="link footer-link footer-link--secondary" id="os">open-source ❤</a></span></div>';
    await wait(0);
    assert.strictEqual(d.getElementById('fn').textContent, '© 2026 Overwolf Ltd 及贡献者。 本页 开源 ❤',
        '水合拆分形态未翻译：' + d.getElementById('fn').textContent);
    assert.strictEqual(d.getElementById('os').getAttribute('href'), 'https://github.com/thunderstore-io/thunderstore-ui/', '重绘后 href 不得改动');
    dom.window.close();
});

console.log('');
console.log('[jsdom · Thunderstore 作者 Manage Package 弹窗 / Nexus FILES 与合集页]');

/* 真实结构（2026-12）：v2 弹窗来自生产 bundle packageListing-CPND-PWj.js，
 * legacy 弹窗外壳来自上游公共 TS UI builder/src/components/PackageManagement/*。
 * 触发器在 .package-listing__management，弹层由 portal 挂到 body。 */
const TS_MANAGE_MODAL_HTML = `<!DOCTYPE html><html><body>
  <div class="package-listing__management" id="mgmt">
    <button class="button" id="mp-trigger"><svg></svg>Manage Package</button>
    <button class="button" id="rev-trigger"><svg></svg>Review</button>
    <a class="button" id="admin" aria-label="Package Admin" href="/djangoadmin/repository/package/?q="><svg></svg></a>
  </div>
  <div class="modal modal__content modal--variant--default modal--size--medium" role="dialog" id="mp-modal">
    <h2 class="modal__title" id="mp-title">Manage Package</h2>
    <div class="modal__body">
      <div class="alert alert--variant--info"><span class="alert__content">Changes might take several minutes to show publicly! Info shown below is always up to date.</span></div>
      <section class="manage-package__block">
        <p class="manage-package__label">Package status</p>
        <span class="tag tag--variant--green tag--size--small">Not deprecated</span>
      </section>
      <section class="manage-package__block">
        <p class="manage-package__label">Edit categories</p>
        <div class="multiselect"><input id="cat-input" placeholder="Select categories">
          <div class="multiselect__values"><span class="tag" id="chip-qol">Quality of Life</span><span class="tag" id="chip-lib">Libraries</span></div>
          <ul class="multiselect__menu" id="cat-menu" role="listbox">
            <li role="option" id="opt-qol">Quality of Life</li>
            <li role="option" id="opt-exp">Experimental</li>
          </ul>
        </div>
      </section>
      <section class="manage-package__block">
        <p class="manage-package__label">Listed</p>
        <p class="manage-package__description">Control if the package is listed on Thunderstore (in any community).</p>
        <div class="alert alert--variant--danger"><span class="alert__content">When you unlist the package, this page too will become unavailable.</span></div>
        <button class="button" id="unlist">Unlist</button>
      </section>
    </div>
    <div class="modal__footer">
      <button class="button" id="deprecate">Deprecate</button>
      <button class="button" id="save">Save changes</button>
    </div>
  </div>
  <div class="package-listing__package-content-section">
    <div class="alert alert--variant--warning" id="dep-warning"><span class="alert__content">This package has been deprecated and may no longer be maintained. We recommend looking for an alternative.</span></div>
  </div>
  <div class="toast" id="toast"><span class="toast__icon"></span><span class="toast__content" id="toast-text">Package deprecated</span></div>
  <p class="package-description" id="ugc-desc">A mod that literally says Quality of Life, Experimental and Unlist in its description.</p>
</body></html>`;

/* legacy 弹窗：.modal > .modal-dialog > .modal-content > .modal-header > .modal-title */
const TS_MANAGE_LEGACY_HTML = `<!DOCTYPE html><html><body>
  <button class="btn btn-primary" aria-label="Manage Package" id="legacy-trigger"><span class="fa fa-cog"></span>&nbsp;&nbsp;Manage Package</button>
  <div class="modal" role="dialog" id="legacy-modal">
    <div class="modal-dialog modal-dialog-centered" role="document">
      <div class="modal-content">
        <div class="modal-header"><div class="modal-title" id="legacy-title">Manage Package</div>
          <button type="button" class="close" aria-label="Close"><span aria-hidden="true">×</span></button></div>
        <div class="modal-body">
          <div class="alert alert-primary">Changes might take several minutes to show publicly! Info shown below is always up to date.</div>
          <div class="mt-3"><h6>Package Status</h6><div class="text-success" id="legacy-status">Active</div></div>
          <div class="mt-3"><h6>Edit categories</h6><div class="w-100"><div id="legacy-select"></div></div></div>
          <div class="alert alert-warning mt-2 mb-0"><p class="mb-0" id="legacy-saving">Saving...</p></div>
        </div>
        <div class="modal-footer d-flex justify-content-between">
          <form method="POST" action="#"><input type="submit" class="btn btn-warning text-capitalize mr-2" name="deprecate" value="deprecate" id="legacy-deprecate"></form>
          <button type="button" class="btn btn-success" id="legacy-save">Save changes</button>
        </div>
      </div>
    </div>
  </div>
</body></html>`;

await test('Manage Package（v2）：标题/状态/分类/下架/弃用/警告/反馈全部中文化，UGC 不动', async () => {
    const dom = boot(TS_MANAGE_MODAL_HTML, 'https://thunderstore.io/c/gtfo/p/HawChow/My_Pack/');
    const d = dom.window.document;
    assert.strictEqual(d.getElementById('mp-trigger').textContent, '管理模组', '触发器未翻译');
    assert.strictEqual(d.getElementById('mp-title').textContent, '管理模组', '弹窗标题未翻译');
    const modalText = d.getElementById('mp-modal').textContent;
    assert.ok(modalText.includes('软件包状态'), 'Package status 未翻译');
    assert.ok(modalText.includes('未弃用'), 'Not deprecated 未翻译');
    assert.ok(modalText.includes('编辑分类'), 'Edit categories 未翻译');
    assert.strictEqual(d.getElementById('cat-input').getAttribute('placeholder'), '选择分类', 'Select categories placeholder 未翻译');
    assert.ok(modalText.includes('已上架'), 'Listed 未翻译');
    assert.ok(modalText.includes('变更可能需要几分钟才会公开显示'), 'info 警告未翻译');
    assert.ok(modalText.includes('下架后，本页面也将无法访问。'), 'danger 警告未翻译');
    assert.strictEqual(d.getElementById('unlist').textContent, '下架');
    assert.strictEqual(d.getElementById('deprecate').textContent, '标记为已弃用', '弃用口径应为「标记为已弃用」');
    assert.strictEqual(d.getElementById('save').textContent, '保存更改');
    assert.strictEqual(d.getElementById('dep-warning').textContent,
        '此软件包已被标记为弃用，可能不再维护。建议寻找替代方案。', '已弃用提示条未翻译');
    assert.strictEqual(d.getElementById('toast-text').textContent, '软件包已标记为弃用', 'Toast 反馈未翻译');
    /* 分类枚举（已选项 chip + 选项面板）复用 TS_ENUM_ZH */
    assert.strictEqual(d.getElementById('chip-qol').textContent, '体验优化', '已选分类 chip 未翻译');
    assert.strictEqual(d.getElementById('chip-lib').textContent, '库', '已选分类 chip（Libraries）未翻译');
    assert.strictEqual(d.getElementById('opt-qol').textContent, '体验优化', '分类选项未翻译');
    assert.strictEqual(d.getElementById('opt-exp').textContent, '实验性', '分类选项（Experimental）未翻译');
    /* 负例：描述正文里的同串不被牵连；管理员入口 aria-label 单独命中 */
    assert.strictEqual(d.getElementById('ugc-desc').textContent,
        'A mod that literally says Quality of Life, Experimental and Unlist in its description.',
        '描述正文不得翻译');
    assert.strictEqual(d.getElementById('admin').getAttribute('aria-label'), '软件包管理后台', '管理入口 aria-label 未翻译');
    assert.strictEqual(d.getElementById('rev-trigger').textContent, '审核', 'Review 未翻译');
    /* 关闭逐字还原 */
    const api = dom.window.__MODS_ZH__;
    api.setEnabled(false);
    assert.strictEqual(d.getElementById('mp-title').textContent, 'Manage Package', '关闭后标题未还原');
    assert.strictEqual(d.getElementById('chip-qol').textContent, 'Quality of Life', '关闭后分类 chip 未还原');
    api.setEnabled(true);
    assert.strictEqual(d.getElementById('mp-title').textContent, '管理模组', '再次开启未复原');
    dom.window.close();
});

await test('Manage Package 标题已翻成「管理模组」后锚点依然生效（新插入节点继续翻译）', async () => {
    const dom = boot(TS_MANAGE_MODAL_HTML, 'https://thunderstore.io/c/gtfo/p/HawChow/My_Pack/');
    const d = dom.window.document;
    const api = dom.window.__MODS_ZH__;
    assert.strictEqual(d.getElementById('mp-title').textContent, '管理模组');
    api.rescan();
    assert.strictEqual(d.getElementById('mp-title').textContent, '管理模组', '重复扫描不得改写标题');
    d.getElementById('deprecate').textContent = 'Undeprecate';
    await wait(20);
    api.rescan();
    assert.strictEqual(d.getElementById('deprecate').textContent, '取消弃用标记',
        '标题已中文化后锚点失效，动态按钮未翻译');
    d.getElementById('unlist').textContent = 'Confirm unlist';
    await wait(20);
    api.rescan();
    assert.strictEqual(d.getElementById('unlist').textContent, '确认下架', '动态确认态未翻译');
    dom.window.close();
});

await test('Manage Package（legacy TS UI 外壳）：.modal-content 同一套词条命中，submit value 不动', async () => {
    const dom = boot(TS_MANAGE_LEGACY_HTML, 'https://thunderstore.io/c/gtfo/p/HawChow/My_Pack/');
    const d = dom.window.document;
    const api = dom.window.__MODS_ZH__;
    assert.strictEqual(d.getElementById('legacy-trigger').getAttribute('aria-label'), '管理模组', '触发器 aria-label 未翻译');
    /* code review N8：legacy 触发器的锚点就是被翻译的那个 aria-label，翻完之后
     * `[aria-label="Manage Package"]` 不再命中，同一颗按钮里的可见文本会永久留英文。
     * 锚点写成双态（'Manage Package' / '管理模组'）后，文本也必须一起翻。 */
    assert.strictEqual(d.getElementById('legacy-trigger').textContent.replace(/\s+/g, ' ').trim(),
        '管理模组', 'legacy 触发器可见文本未翻译（锚点自毁）');
    /* 首帧的文本通道先于属性通道执行，所以锚点自毁只在「站点重渲染文本之后」暴露：
     * aria-label 已被改成「管理模组」，若锚点仍是单态英文，重扫就再也命不中这颗按钮。 */
    const trigger = d.getElementById('legacy-trigger');
    trigger.lastChild.nodeValue = '  Manage Package';
    await wait(20);
    api.rescan();
    assert.strictEqual(trigger.textContent.replace(/\s+/g, ' ').trim(), '管理模组',
        '站点重渲染触发器文本后锚点失效，可见文本永久留英文');
    assert.strictEqual(d.getElementById('legacy-title').textContent, '管理模组', 'legacy 标题未翻译');
    assert.ok(d.getElementById('legacy-modal').textContent.includes('软件包状态'), 'legacy Package Status 未翻译');
    assert.strictEqual(d.getElementById('legacy-status').textContent, '正常', 'legacy Active 未翻译');
    assert.ok(d.getElementById('legacy-modal').textContent.includes('编辑分类'), 'legacy Edit categories 未翻译');
    assert.strictEqual(d.getElementById('legacy-saving').textContent, '正在保存…', 'legacy Saving... 未翻译');
    assert.strictEqual(d.getElementById('legacy-save').textContent, '保存更改');
    /* 已知局限：legacy 弃用按钮文字来自 <input type="submit" value="deprecate">（CSS text-capitalize），
     * 引擎只翻文本节点与 placeholder/aria-label/title，不碰 input 的 value，避免误伤用户输入。 */
    assert.strictEqual(d.getElementById('legacy-deprecate').getAttribute('value'), 'deprecate', 'submit value 不得改写');
    dom.window.close();
});

/* Nexus 旧文件页真实结构（2026-12 抓取 /skyrimspecialedition/mods/266?tab=files） */
const NX_FILES_HTML = `<!DOCTYPE html><html><body>
  <div id="mod_files" class="container tab-files condensed">
    <div class="tabbed-section tabbed-block files-tabs" id="file-container-main-files">
      <div class="file-category-header"><h2>Main files</h2></div>
      <div class="accordionitems"><dl class="accordion">
        <dt id="file-1" class="file-expander-header clearfix accopen" data-name="Manual download">
          <div style="display: flex;">
            <p id="file-name">Manual download</p>
            <div class="file-download-stats clearfix"><ul class="stats">
              <li class="stat-uploaddate"><div class="statitem">
                <div class="titlestat" id="stat-uploaded">Date uploaded</div>
                <div class="stat"><time datetime="2026-12-04T12:21:00">04 December 2026, 12:21PM</time></div>
              </div></li>
              <li><div class="statitem"><div class="titlestat" id="stat-size">File size</div><div class="stat">175.7MB</div></div></li>
            </ul></div>
          </div>
        </dt>
      </dl></div>
    </div>
    <div class="tabbed-section files-tabs" id="file-container-optional-files">
      <div class="file-category-header"><h2 id="optional-heading">Optional files</h2></div>
    </div>
    <div class="tabbed-block"><div class="inline-flex actions">
      <a class="btn-ajax-manifest" id="preview-link">Preview file contents</a>
    </div>
    <a href="/skyrimspecialedition/mods/266?tab=files&amp;version_history=850248" id="version-link">Version<span> history</span></a>
    <a href="/skyrimspecialedition/mods/266?tab=files&amp;file_id=1&amp;nmm=1" id="archive-link">File archive</a></div>
    <mod-download-modal id="dl-modal"><div><button id="mm">Mod manager download</button><button id="manual">Manual download</button></div></mod-download-modal>
  </div>
  <div class="mod-description" id="nx-desc">Manual download is the fallback when Vortex is not installed. Optional files can be skipped.</div>
</body></html>`;

const NX_COLLECTIONS_HTML = `<!DOCTYPE html><html><body>
  <h1 class="text-heading-md"><span class="line-clamp-2 break-words" id="col-h1">Skyrim Special Edition collections</span></h1>
  <h3 class="text-body-lg text-neutral-subdued"><span id="col-lead">Install hundreds of mods with the click of a button. </span><a class="nxm-link" href="https://modding.wiki/en/nexusmods/collections/about" id="col-link">Learn more about collections</a><span>.</span></h3>
  <div class="card"><p class="text-title-sm flex items-center gap-x-0.5 rounded-b px-1.5 py-1 bg-info-weak text-info-50"><svg></svg><span class="px-0.5 leading-5" id="badge">Easy install</span></p></div>
  <h1 id="all-h1">All collections</h1>
  <h1 id="ugc-h1">My collections of everything</h1>
</body></html>`;

await test('Nexus 旧文件页：分段/动作/元数据中文化，作者文件名与描述同名保持原文', async () => {
    const dom = boot(NX_FILES_HTML, 'https://www.nexusmods.com/skyrimspecialedition/mods/266');
    const d = dom.window.document;
    assert.strictEqual(d.getElementById('file-container-main-files').querySelector('h2').textContent, '主文件', 'Main files 未翻译');
    assert.strictEqual(d.getElementById('optional-heading').textContent, '可选文件', 'Optional files 未翻译');
    assert.strictEqual(d.getElementById('preview-link').textContent, '预览文件内容', 'Preview file contents 未翻译');
    assert.strictEqual(d.getElementById('archive-link').textContent, '文件归档', 'File archive 未翻译');
    /* Version history 常被拆成两个文本节点：Version 由词库翻、尾部节点由 rawPatterns 补齐 */
    assert.strictEqual(d.getElementById('version-link').textContent, '版本历史', 'Version history（拆节点）未翻译');
    assert.strictEqual(d.getElementById('stat-uploaded').textContent, '上传日期', 'Date uploaded 未翻译');
    assert.strictEqual(d.getElementById('stat-size').textContent, '文件大小', 'File size 未翻译');
    assert.strictEqual(d.querySelector('#mm').textContent, '模组管理器下载', 'Mod manager download 未翻译');
    assert.strictEqual(d.querySelector('#manual').textContent, '手动下载', 'Manual download 按钮未翻译');
    /* 负例：作者给文件起名 Manual download，文件名节点不得被翻 */
    assert.strictEqual(d.getElementById('file-name').textContent, 'Manual download', '作者文件名不得翻译');
    assert.strictEqual(d.getElementById('nx-desc').textContent,
        'Manual download is the fallback when Vortex is not installed. Optional files can be skipped.',
        '描述正文不得翻译');
    dom.window.close();
});

await test('Nexus 合集页：游戏名保留、后缀与说明/徽章中文化，All collections 与 UGC 标题不动', async () => {
    const dom = boot(NX_COLLECTIONS_HTML, 'https://www.nexusmods.com/games/skyrimspecialedition/collections');
    const d = dom.window.document;
    assert.strictEqual(d.getElementById('col-h1').textContent, 'Skyrim Special Edition 合集', '合集页标题未翻译');
    assert.strictEqual(d.getElementById('col-lead').textContent, '一键安装数百个模组。 ', '合集页说明未翻译');
    assert.strictEqual(d.getElementById('col-link').textContent, '了解合集的运作方式', 'Learn more about collections 未翻译');
    assert.strictEqual(d.getElementById('col-link').getAttribute('href'),
        'https://modding.wiki/en/nexusmods/collections/about', '内联链接 href 不得改动');
    assert.strictEqual(d.getElementById('badge').textContent, '一键安装', 'Easy install 徽章未翻译');
    assert.strictEqual(d.getElementById('all-h1').textContent, '所有合集', 'All collections 未翻译');
    assert.strictEqual(d.getElementById('ugc-h1').textContent, 'My collections of everything', '用户标题不得翻译');
    dom.window.close();
});

/* 页头无障碍跳转链接 / 旧页导航 title / 页脚 Instagram（v1.0.14 实机项） */
const NX_CHROME_HTML = `<!DOCTYPE html><html><body>
  <header aria-label="Header">
    <a href="#mainContent" class="sr-only focus:opacity-100" id="skip">Skip to content</a>
    <a class="headlogo" href="/" title="Nexus Mods home" id="logo">Nexus Mods</a>
    <a class="nav-interact rj-notifications" href="/notifications" title="You have unread notifications" id="bell"><svg></svg></a>
    <a class="nav-interact rj-messages" href="/messages" title="View forum messages" id="mail"><svg></svg></a>
    <button class="nav-interact" id="gear"><img src="/assets/images/icons/notifications/preferences-cog.svg" alt="Notification preferences" title="Notification preferences"></button>
  </header>
  <main>
    <a href="#mainContent" id="main-skip">Skip to content</a>
    <a href="https://www.instagram.com/nexusmodsofficial" title="Follow us on Instagram" id="ugc-insta">@someone</a>
    <div class="mod-description" id="ugc-desc">Skip to content is written here by the author.</div>
  </main>
  <footer aria-label="Desktop footer">
    <a href="https://www.instagram.com/nexusmodsofficial" title="Follow us on Instagram" id="footer-insta"><svg></svg></a>
    <a href="https://x.com/nexusmods" title="Follow us on X" id="footer-x"><svg></svg></a>
  </footer>
</body></html>`;

await test('页头跳转链接、页脚 Instagram 与旧页导航 title 翻译，页外同名锚点与正文原文不动', async () => {
    const dom = boot(NX_CHROME_HTML, 'https://www.nexusmods.com/games/skyrimspecialedition/mods/');
    const d = dom.window.document;
    assert.strictEqual(d.getElementById('skip').textContent, '跳到主要内容', '页头 Skip to content 未翻译');
    assert.strictEqual(d.getElementById('skip').getAttribute('href'), '#mainContent', '跳转链接 href 不得改动');
    assert.strictEqual(d.getElementById('main-skip').textContent, 'Skip to content', '正文区的同名锚点不得翻译');
    assert.strictEqual(d.getElementById('footer-insta').getAttribute('title'), '关注 Instagram', '页脚 Instagram 标题未翻译');
    assert.strictEqual(d.getElementById('ugc-insta').getAttribute('title'), 'Follow us on Instagram',
        '页脚外的同名链接标题不得翻译');
    assert.strictEqual(d.getElementById('footer-x').getAttribute('title'), '关注 X', '既有 X 标题口径应保持');
    assert.strictEqual(d.getElementById('logo').getAttribute('title'), 'Nexus Mods 首页', '旧页 headlogo 标题未翻译');
    assert.strictEqual(d.getElementById('bell').getAttribute('title'), '你有未读通知', '通知图标标题未翻译');
    assert.strictEqual(d.getElementById('mail').getAttribute('title'), '查看论坛消息', '私信图标标题未翻译');
    const gear = d.querySelector('#gear img');
    assert.strictEqual(gear.getAttribute('title'), '通知偏好设置', '通知齿轮 title 未翻译');
    assert.strictEqual(gear.getAttribute('alt'), 'Notification preferences', 'alt 不在属性白名单，应保持原文');
    assert.strictEqual(d.getElementById('ugc-desc').textContent, 'Skip to content is written here by the author.',
        '描述正文不得翻译');
    dom.window.close();
});

/* 合集卡片里的官方徽章（徽章在 a[href*="/collections/"] 内，命中合集链接 ignore）与徽章提示 */
const NX_COLLECTION_CARD_HTML = `<!DOCTYPE html><html><body>
  <h1><span>Skyrim Special Edition collections</span></h1>
  <a class="relative block" href="https://www.nexusmods.com/games/skyrimspecialedition/collections/abc" id="col-card">
    <p class="text-title-xs flex items-center gap-x-0.5 rounded-b px-1.5 py-1 bg-info-weak text-info-50 rounded-b-xs"><svg></svg><span class="px-0.5 leading-5" id="card-badge">Top pick</span></p>
    <h2 data-e2eid="mod-tile-title" id="card-title">Easy install</h2>
    <p data-e2eid="mod-tile-summary" id="card-summary">Highly reliable setup and install.</p>
  </a>
  <div id="_r_1_"><div class="z-tooltip" role="tooltip"><span id="tip-easy">Highly reliable setup and install.</span></div></div>
  <div id="_r_2_"><div class="z-tooltip" role="tooltip"><span id="tip-top">Handpicked by Nexus Mods for quality and reliability.</span></div></div>
  <p id="body-top">Handpicked by Nexus Mods for quality and reliability.</p>
</body></html>`;

await test('合集卡片徽章穿过合集链接 ignore 定域翻译，卡片标题/摘要与正文同句保持原文，徽章提示按整句翻译', async () => {
    const dom = boot(NX_COLLECTION_CARD_HTML, 'https://www.nexusmods.com/games/skyrimspecialedition/collections');
    const d = dom.window.document;
    assert.strictEqual(d.getElementById('card-badge').textContent, '精选', 'Top pick 徽章未翻译');
    assert.strictEqual(d.getElementById('card-title').textContent, 'Easy install', '卡片标题属 UGC，不得翻译');
    assert.strictEqual(d.getElementById('card-summary').textContent, 'Highly reliable setup and install.',
        '卡片摘要属 UGC，不得翻译');
    assert.strictEqual(d.getElementById('tip-easy').textContent, '安装与配置高度可靠。', 'Easy install 提示未翻译');
    assert.strictEqual(d.getElementById('tip-top').textContent, '由 Nexus Mods 精心挑选，品质可靠。', 'Top pick 提示未翻译');
    assert.strictEqual(d.getElementById('body-top').textContent,
        'Handpicked by Nexus Mods for quality and reliability.', '提示句只应在 z-tooltip 内翻译');
    dom.window.close();
});

/* ================= v1.0.15：内容偏好面板 / 游戏页区块 / 列表控件 / 旧详情页评论区 =================
 * 真实 DOM 来源见 docs/evidence/nexus-chrome-2026-12.md 第 7~12 节；
 * 夹具里保留实机类名与结构，站内用户内容写成明显的 UGC 句子用于反例。 */

const NX_CONTENT_PREFS_HTML = `<!DOCTYPE html><html><body>
  <button id="headlessui-popover-button-7" class="nxm-button nxm-button-secondary" aria-haspopup="dialog">
    <span id="prefs-trigger">Content preferences</span></button>
  <div id="headlessui-popover-panel-9" class="z-dropdown scrollbar overflow-y-auto">
    <h2 id="prefs-title">Content preferences</h2>
    <p class="text-body-sm text-neutral-subdued" id="prefs-everywhere">These preferences apply everywhere.</p>
    <a class="nxm-link" id="prefs-link" href="/settings/content-blocking">Manage blocked content</a>
    <p class="text-body-md text-neutral-moderate" id="prefs-adult">Adult content</p>
    <p class="text-body-sm text-neutral-subdued" id="prefs-blur-reveal">Blurred content can be revealed on click</p>
    <p class="text-body-md text-neutral-moderate" id="prefs-hide">Hide adult content</p>
    <p class="text-body-md text-neutral-moderate" id="prefs-show-blur">Show adult content with blur</p>
    <p class="text-body-md text-neutral-moderate" id="prefs-show">Show adult content</p>
    <p class="text-body-sm text-neutral-subdued" id="prefs-types">Specify what type(s) of adult content you'd like to see</p>
    <p class="text-body-md text-neutral-moderate" id="type-extreme">Extreme violence</p>
    <p class="text-body-md text-neutral-moderate" id="type-sexualised">Sexualised</p>
    <p class="text-body-md text-neutral-moderate" id="type-swearing">Swearing/Profanity</p>
    <p class="text-body-md text-neutral-moderate" id="type-porn">Pornographic</p>
    <p class="text-body-md text-neutral-moderate" id="type-suicide">Suicide</p>
    <p class="text-body-md text-neutral-moderate" id="type-selfharm">Self-harm</p>
    <p class="text-body-md text-neutral-moderate" id="type-depression">Depression</p>
    <p class="text-body-md text-neutral-moderate" id="type-body">Body stigma</p>
    <p class="text-body-md text-neutral-moderate" id="type-eating">Eating disorder</p>
    <p class="text-body-md text-neutral-moderate" id="type-substances">Harmful substances</p>
    <p class="text-body-md text-neutral-moderate" id="prefs-ai">AI usage</p>
    <p class="text-body-sm text-neutral-subdued" id="prefs-ai-types">Specify what type(s) of AI-related content you'd like to see</p>
    <p class="text-body-md text-neutral-moderate" id="ai-gen">AI-Generated Content</p>
    <p class="text-body-sm text-neutral-subdued" id="ai-gen-desc">AI produced the majority of the code, or the UI, or the voices, the dialogue, the translations, music or other assets.</p>
    <p class="text-body-md text-neutral-moderate" id="ai-assisted">AI Assisted</p>
    <p class="text-body-sm text-neutral-subdued" id="ai-assisted-desc">Developer-led code, content, or mod assets, with limited AI involvement, AI texture upscaling, AI audio upscaling/cleaning, AI concept art not in final mod content.</p>
    <p class="text-body-md text-neutral-moderate" id="ai-media">AI Media</p>
    <p class="text-body-sm text-neutral-subdued" id="ai-media-desc">AI promotional art, thumbnails, videos, mod page descriptions or media outside of the mod content in-game.</p>
  </div>
  <p id="body-ai">AI usage</p>
  <p id="body-extreme">Extreme violence</p>
  <div class="mod-description" id="ugc-prefs">Content preferences and AI usage are described by the author here.</div>
</body></html>`;

await test('Nexus 内容偏好面板：成人内容/AI 段整句中文化，面板外同形句子与 UGC 不动，官方链接 href 不变', async () => {
    const dom = boot(NX_CONTENT_PREFS_HTML, 'https://www.nexusmods.com/games/skyrimspecialedition/mods/');
    const d = dom.window.document;
    await wait(120);
    const T = id => d.getElementById(id).textContent;
    assert.strictEqual(T('prefs-title'), '内容偏好', 'Content preferences 未翻译');
    assert.strictEqual(T('prefs-everywhere'), '这些偏好适用于全站。', 'These preferences apply everywhere. 未翻译');
    assert.strictEqual(T('prefs-adult'), '成人内容', 'Adult content 未翻译');
    assert.strictEqual(T('prefs-blur-reveal'), '模糊内容可点击后显示', '模糊说明未翻译');
    assert.strictEqual(T('prefs-hide'), '隐藏成人内容', 'Hide adult content 未翻译');
    assert.strictEqual(T('prefs-show-blur'), '显示成人内容（模糊）', 'Show adult content with blur 未翻译');
    assert.strictEqual(T('prefs-show'), '显示成人内容', 'Show adult content 未翻译');
    assert.strictEqual(T('prefs-types'), '指定你想看到的成人内容类型', '成人内容类型说明未翻译');
    for (const [id, zh] of [['type-extreme', '极端暴力'], ['type-sexualised', '性化内容'],
        ['type-swearing', '脏话 / 粗俗用语'], ['type-porn', '色情内容'], ['type-suicide', '自杀'],
        ['type-selfharm', '自残'], ['type-depression', '抑郁'], ['type-body', '身材歧视'],
        ['type-eating', '饮食失调'], ['type-substances', '有害物质']]) {
        assert.strictEqual(T(id), zh, id + ' 未翻译');
    }
    assert.strictEqual(T('prefs-ai'), 'AI 使用', 'AI usage 未翻译');
    assert.strictEqual(T('prefs-ai-types'), '指定你想看到的 AI 相关内容类型', 'AI 类型说明未翻译');
    assert.strictEqual(T('ai-gen'), 'AI 生成内容', 'AI-Generated Content 未翻译');
    assert.ok(T('ai-gen-desc').startsWith('AI 生成了大部分代码'), 'AI 生成说明未翻译：' + T('ai-gen-desc'));
    assert.strictEqual(T('ai-assisted'), 'AI 辅助', 'AI Assisted 未翻译');
    assert.ok(T('ai-assisted-desc').indexOf('AI 参与有限') !== -1, 'AI 辅助说明未翻译');
    assert.strictEqual(T('ai-media'), 'AI 媒体', 'AI Media 未翻译');
    assert.ok(T('ai-media-desc').indexOf('模组内容之外的 AI 宣传图') !== -1, 'AI 媒体说明未翻译');
    assert.strictEqual(d.getElementById('prefs-link').getAttribute('href'), '/settings/content-blocking',
        '官方内容屏蔽链接 href 被改动');
    /* 负例：不在面板里（没有官方 /settings/content-blocking 落点）的同名句子保持原文 */
    assert.strictEqual(T('body-ai'), 'AI usage', '面板外的 AI usage 不得翻译');
    assert.strictEqual(T('body-extreme'), 'Extreme violence', '面板外的 Extreme violence 不得翻译');
    assert.strictEqual(T('ugc-prefs'), 'Content preferences and AI usage are described by the author here.',
        '描述正文不得翻译');
    dom.window.close();
});

const NX_GAME_ROWS_HTML = `<!DOCTYPE html><html><body>
  <section class="flex flex-col gap-4"><div class="flex items-center justify-between">
    <h2 id="row-mods">Mods<span id="row-mods-count">18,392</span></h2>
    <a class="nxm-link nxm-link-variant-secondary" id="row-mods-link" href="/games/helldivers2/mods">View all</a>
  </div></section>
  <section class="flex flex-col gap-4"><div class="flex items-center justify-between">
    <h2 id="row-collections">Collections<span id="row-collections-count">412</span></h2>
    <a class="nxm-link nxm-link-variant-secondary" id="row-collections-link" href="/games/helldivers2/collections">View all</a>
  </div></section>
  <section class="flex flex-col gap-4"><div class="flex items-center justify-between">
    <h2 id="row-media">Media<span id="row-media-count">5,001</span></h2>
    <a class="nxm-link nxm-link-variant-secondary" id="row-media-link" href="/games/helldivers2/media">View all</a>
  </div></section>
  <div class="flex items-center justify-between" id="plain-row">
    <a class="nxm-link" id="plain-link" href="/games/helldivers2/mods">View all</a></div>
  <div role="group" id="time-group">
    <button id="time-24">24 Hours</button><button id="time-7">7 Days</button>
    <button id="time-14">14 Days</button><button id="time-28">28 Days</button><button id="time-1y">1 Year</button>
  </div>
  <div id="new-mod-notice" class="new-mod-author">
    <span id="notice-text">Showing max 1 new mod per author.</span>
    <a id="notice-show-all" href="#">Show all</a>
  </div>
  <div id="author-more" class="author-row">+3 mods from this author</div>
  <div class="mod-description" id="ugc-game">24 Hours and 7 Days are mentioned by the author.</div>
</body></html>`;

await test('Nexus 游戏页区块：Mods/Collections/Media 与相邻计数、View all 定域翻译，时间范围与作者行中文化，UGC 不动', async () => {
    const dom = boot(NX_GAME_ROWS_HTML, 'https://www.nexusmods.com/games/helldivers2');
    const d = dom.window.document;
    await wait(120);
    const T = id => d.getElementById(id).textContent;
    assert.strictEqual(T('row-mods'), '模组18,392', 'Mods 区块行未翻译或计数被改：' + T('row-mods'));
    assert.strictEqual(T('row-collections'), '合集412', 'Collections 区块行未翻译');
    assert.strictEqual(T('row-media'), '媒体5,001', 'Media 区块行未翻译');
    for (const id of ['row-mods-link', 'row-collections-link', 'row-media-link']) {
        assert.strictEqual(T(id), '查看全部', id + ' 的 View all 未翻译');
    }
    assert.strictEqual(d.getElementById('row-mods-link').getAttribute('href'), '/games/helldivers2/mods',
        'View all 链接 href 不得改动');
    /* 负例：不在 section 区块行里的同形链接仍被 /games/ 链接保护拦住（无 allow） */
    assert.strictEqual(T('plain-link'), 'View all', '区块行外的 View all 链接不得翻译');
    assert.strictEqual(T('time-24'), '24 小时', '24 Hours 未翻译');
    assert.strictEqual(T('time-7'), '7 天', '7 Days 未翻译');
    assert.strictEqual(T('time-14'), '14 天', '14 Days 未翻译');
    assert.strictEqual(T('time-28'), '28 天', '28 Days 未翻译');
    assert.strictEqual(T('time-1y'), '1 年', '1 Year 未翻译');
    assert.strictEqual(T('notice-text'), '每位作者最多显示 1 个新模组。', '作者上限提示未翻译');
    assert.strictEqual(T('notice-show-all'), '全部显示', 'Show all 未翻译');
    assert.strictEqual(T('author-more'), '该作者另有 3 个模组', '+N mods from this author 未翻译');
    assert.strictEqual(T('ugc-game'), '24 Hours and 7 Days are mentioned by the author.', '描述正文不得翻译');
    dom.window.close();
});

const NX_LISTBOX_HTML = `<!DOCTYPE html><html><body>
  <button id="headlessui-listbox-button-4" class="nxm-button" aria-label="Display">Display</button>
  <div role="listbox" class="z-dropdown" id="display-listbox">
    <span class="line-clamp-2 grow" id="opt-standard">Standard</span>
    <span class="line-clamp-2 grow" id="opt-compact">Compact</span>
    <span class="line-clamp-2 grow" id="opt-list">List</span>
    <span class="line-clamp-2 grow" id="opt-last-updated">Last Updated</span>
    <span id="prefs-lead">Customise your </span><a class="nxm-link nxm-link-variant-secondary nxm-link-info"
      id="prefs-inline-link" href="/settings/preferences">preference</a>
  </div>
  <div id="_r_9_"><div class="z-tooltip" role="tooltip"><span id="download-tip">Total number of downloads, updates every 15 minutes.</span></div></div>
  <div class="mod-description" id="ugc-browse">Standard and Compact are words in the description.</div>
</body></html>`;

await test('Nexus 列表控件：Standard/Compact/List 与 Last Updated 中文化，拆节点偏好链接保留 a 与 href，下载提示句翻译', async () => {
    const dom = boot(NX_LISTBOX_HTML, 'https://www.nexusmods.com/games/skyrimspecialedition/mods/');
    const d = dom.window.document;
    await wait(120);
    const T = id => d.getElementById(id).textContent;
    assert.strictEqual(T('opt-standard'), '标准', 'Standard 未翻译');
    assert.strictEqual(T('opt-compact'), '紧凑', 'Compact 未翻译');
    assert.strictEqual(T('opt-list'), '列表', 'List 未翻译');
    assert.strictEqual(T('opt-last-updated'), '最后更新', 'Last Updated 在 listbox 里未翻译');
    assert.strictEqual(T('prefs-lead'), '自定义你的', 'Customise your 拆节点未翻译');
    assert.strictEqual(T('prefs-inline-link'), '偏好', 'preference 拆节点未翻译');
    assert.strictEqual(d.getElementById('prefs-inline-link').getAttribute('href'), '/settings/preferences',
        '偏好链接 href 被改动');
    assert.strictEqual(d.getElementById('prefs-inline-link').tagName, 'A', '偏好链接元素被替换');
    assert.strictEqual(T('download-tip'), '下载总次数，每 15 分钟更新一次。', '下载提示未翻译');
    assert.strictEqual(T('ugc-browse'), 'Standard and Compact are words in the description.', '描述正文不得翻译');
    dom.window.close();
});

const NX_OLD_DETAIL_HTML = `<!DOCTYPE html><html><body>
  <header aria-label="Header"><nav><a href="/search" id="old-search">Search</a><a href="/upload" id="old-upload">Upload</a></nav></header>
  <ol aria-label="Breadcrumb navigation" id="old-crumb"><li><a id="old-crumb-mods" href="/helldivers2/mods">Mods</a></li>
    <li><a id="old-crumb-ui" href="/helldivers2/mods?cat=14">User Interface</a></li></ol>
  <div id="action-media"><div class="drop-down"><button class="btn"><span class="flex-label" id="lbl-add-media">Add media</span></button></div></div>
  <ul class="modactions"><li><a class="toggle-track-mod" href="/"><span class="flex-label" id="lbl-track">Track</span></a></li>
    <li><a class="btn" href="/"><span class="flex-label" id="lbl-manual">Manual</span></a></li></ul>
  <div class="sideitems side-tags"><div class="sideitem"><a class="popup-btn-ajax" href="#"><span id="lbl-tag-this-mod">Tag this mod</span></a></div></div>
  <ul class="modtabs">
    <li class="mod-page-tab-description"><a href="?tab=description"><span class="tab-label" id="tab-description">Description</span></a></li>
    <li class="mod-page-tab-files"><a href="?tab=files"><span class="tab-label" id="tab-files">Files</span></a><span class="tab-count" id="tab-files-count">128</span></li>
    <li class="mod-page-tab-images"><a href="?tab=images"><span class="tab-label" id="tab-images">Images</span></a><span class="tab-count" id="tab-images-count">54</span></li>
    <li class="mod-page-tab-videos"><a href="?tab=videos"><span class="tab-label" id="tab-videos">Videos</span></a></li>
    <li class="mod-page-tab-posts"><a href="?tab=posts"><span class="tab-label" id="tab-posts">Posts</span></a><span class="tab-count" id="tab-posts-count">53</span></li>
    <li class="mod-page-tab-bugs"><a href="?tab=bugs"><span class="tab-label" id="tab-bugs">Bugs</span></a></li>
    <li class="mod-page-tab-logs"><a href="?tab=logs"><span class="tab-label" id="tab-logs">Logs</span></a></li>
    <li class="mod-page-tab-stats"><a href="?tab=stats"><span class="tab-label" id="tab-stats">Stats</span></a></li>
  </ul>
  <button class="rj-vortex-button" id="rj-vortex-button">Learn more</button>
  <a class="rj-link" id="old-report-abuse" href="#">Report Abuse</a>
  <div id="comment-container-wrapper">
    <div class="comment-search"><input id="comment_search" class="form-field" placeholder="Search comments..."></div>
  </div>
  <div id="comment-container">
    <h2 id="comment-count">13 comments</h2>
    <div class="comment-nav"><div class="pagination"><span class="navlabel" id="comment-navlabel">Pages</span><a href="#" id="comment-page-2">2</a></div></div>
    <a id="add-comment" href="#"><span class="flex-label" id="lbl-add-comment">Add comment</span></a>
    <div class="comment-head"><div class="comment-details"><ul class="clearfix">
      <li><span class="status-supporter" id="comment-supporter">supporter</span></li>
      <li><span class="status-user" id="comment-member">member</span></li>
      <li id="comment-kudos">12 kudos</li></ul></div>
      <div class="comment-content" id="user-comment-body">Report this? Reply here. supporter 12 kudos — author text stays.</div>
      <ul class="actions"><li><a class="popup-btn-ajax" href="#" id="comment-report"><span class="flex-label" id="lbl-comment-report">Report</span></a></li>
        <li><a id="button-reply-to-5" href="#"><span class="flex-label" id="lbl-comment-reply">Reply</span></a></li></ul></div>
    <div id="add-comment-form-0" class="comment-reply"><div>
      <h3 id="editor-title">Add a new comment</h3>
      <div class="wysibb-toolbar">
        <div class="wysibb-toolbar-btn wbb-select wbb-fontsize"><span class="val" id="editor-fontsize">12</span></div>
        <div class="wysibb-toolbar-btn wbb-select wbb-fontfamily"><span class="val" id="editor-fontfamily">Verdana</span></div>
      </div>
      <div class="choice-list"><label><span class="check-label" id="editor-emoticons">Use emoticons</span></label></div>
      <div class="wysibb-text-editor" id="editor-body" contenteditable="true">Draft comment text with Report and Reply words.</div>
      <ul class="actions">
        <li><a class="submit-comment" href="#" id="editor-submit"><span id="lbl-editor-submit">Submit</span></a></li>
        <li><a class="btn" href="#" id="editor-cancel"><span id="lbl-editor-cancel">Cancel</span></a></li>
      </ul>
    </div></div>
  </div>
  <div class="modal" id="report-modal">
    <h3 id="report-title">Report a mod</h3>
    <li id="report-1">I'm having problems using this mod</li>
    <li id="report-2">The mod does not work as expected.</li>
    <li id="report-3">I don't like this content</li>
    <li id="report-4">The mod features content that I disagree with.</li>
    <li id="report-5">I believe this mod is breaking the rules</li>
    <li id="report-6">This mod doesn't comply with the community guidelines.</li>
    <p id="report-guide">Read our <a id="report-guide-link" href="https://help.nexusmods.com/">Reporting Guidelines</a> to learn more about our rules.</p>
    <button id="report-next">Next</button>
  </div>
  <div class="mod-description" id="ugc-old-detail">Track and Manual are words in the author description; Add media too.</div>
</body></html>`;

await test('Nexus 旧详情页：动作/标签页/面包屑/评论固定 UI/WysiBB 编辑器/举报弹窗逐项中文化，正文与快捷键不动', async () => {
    const dom = boot(NX_OLD_DETAIL_HTML, 'https://www.nexusmods.com/helldivers2/mods/10652?tab=posts');
    const d = dom.window.document;
    await wait(120);
    const T = id => d.getElementById(id).textContent;
    assert.strictEqual(T('old-search'), '搜索', '旧页导航 Search 未翻译');
    assert.strictEqual(T('old-upload'), '上传', '旧页导航 Upload 未翻译');
    assert.strictEqual(T('old-crumb-mods'), '模组', '面包屑 Mods 未翻译');
    assert.strictEqual(T('old-crumb-ui'), '用户界面', '面包屑 User Interface 未翻译');
    assert.strictEqual(T('lbl-add-media'), '添加媒体', 'Add media 未翻译');
    assert.strictEqual(T('lbl-track'), '追踪', 'Track 未翻译');
    assert.strictEqual(T('lbl-manual'), '手动', 'Manual 未翻译');
    assert.strictEqual(T('lbl-tag-this-mod'), '为此模组添加标签', 'Tag this mod 未翻译');
    for (const [id, zh] of [['tab-description', '描述'], ['tab-files', '文件'], ['tab-images', '图片'],
        ['tab-videos', '视频'], ['tab-posts', '帖子'], ['tab-bugs', '缺陷'], ['tab-logs', '日志'],
        ['tab-stats', '统计']]) {
        assert.strictEqual(T(id), zh, id + ' 未翻译');
    }
    assert.strictEqual(T('tab-files-count'), '128', '标签页计数不得翻译');
    assert.strictEqual(T('tab-posts-count'), '53', '标签页计数不得翻译');
    assert.strictEqual(T('rj-vortex-button'), '了解更多', '旧 Vortex 按钮 Learn more 未翻译');
    assert.strictEqual(T('old-report-abuse'), '举报滥用', 'Report Abuse 未翻译');
    assert.strictEqual(d.getElementById('comment_search').getAttribute('placeholder'), '搜索评论…',
        'Search comments... 占位符未翻译');
    assert.strictEqual(T('comment-count'), '13 条评论', '评论区主标题未翻译');
    assert.strictEqual(T('comment-navlabel'), '页数', 'Pages 未翻译');
    assert.strictEqual(T('lbl-add-comment'), '添加评论', 'Add comment 未翻译');
    assert.strictEqual(T('comment-supporter'), '支持者', 'supporter 徽章未翻译');
    assert.strictEqual(T('comment-member'), '成员', 'member 徽章未翻译');
    assert.strictEqual(T('comment-kudos'), '12 赞许', 'N kudos 未翻译');
    assert.strictEqual(T('lbl-comment-report'), '举报', '评论 Report 未翻译');
    assert.strictEqual(T('lbl-comment-reply'), '回复', '评论 Reply 未翻译');
    assert.strictEqual(T('user-comment-body'), 'Report this? Reply here. supporter 12 kudos — author text stays.',
        '用户评论正文不得翻译');
    assert.strictEqual(T('editor-title'), '添加新评论', 'Add a new comment 未翻译');
    assert.strictEqual(T('editor-fontsize'), '12', '字号当前值不得翻译');
    assert.strictEqual(T('editor-fontfamily'), 'Verdana', '字体当前值不得翻译');
    assert.strictEqual(T('editor-emoticons'), '使用表情', 'Use emoticons 未翻译');
    assert.strictEqual(T('lbl-editor-submit'), '提交', 'Submit 未翻译');
    assert.strictEqual(T('lbl-editor-cancel'), '取消', 'Cancel 未翻译');
    assert.strictEqual(T('editor-body'), 'Draft comment text with Report and Reply words.', '编辑器正文不得翻译');
    assert.strictEqual(T('report-title'), '举报模组', 'Report a mod 未翻译');
    assert.strictEqual(T('report-1'), '我在使用此模组时遇到问题', '举报选项 1 未翻译');
    assert.strictEqual(T('report-2'), '模组未按预期工作。', '举报选项 2 未翻译');
    assert.strictEqual(T('report-3'), '我不喜欢此内容', '举报选项 3 未翻译');
    assert.strictEqual(T('report-4'), '此模组包含我不认同的内容。', '举报选项 4 未翻译');
    assert.strictEqual(T('report-5'), '我认为此模组违反了规则', '举报选项 5 未翻译');
    assert.strictEqual(T('report-6'), '此模组不符合社区准则。', '举报选项 6 未翻译');
    assert.strictEqual(T('report-guide'), '阅读我们的举报准则，了解更多规则。', '举报准则拆句未翻译');
    assert.strictEqual(d.getElementById('report-guide-link').getAttribute('href'), 'https://help.nexusmods.com/',
        '举报准则链接 href 被改动');
    assert.strictEqual(T('report-next'), '下一步', 'Next 未翻译');
    assert.strictEqual(T('ugc-old-detail'), 'Track and Manual are words in the author description; Add media too.',
        '描述正文不得翻译');
    /* WysiBB 悬浮提示是 hover 时才挂载的临时节点：动态插入后由观察器接管，
     * 只翻动作名，快捷键节点 [ctrl+shift+1] 逐字节保留 */
    const tip = d.createElement('span');
    tip.className = 'btn-tooltip';
    tip.id = 'wysibb-tip';
    tip.innerHTML = 'Insert image <ins class="decoration"></ins><span class="tthotkey" id="wysibb-hotkey">[ctrl+shift+1]</span>';
    d.body.appendChild(tip);
    await wait(200);
    assert.strictEqual(tip.textContent, '插入图片[ctrl+shift+1]', 'WysiBB 提示未翻译或快捷键被改：' + tip.textContent);
    assert.strictEqual(d.getElementById('wysibb-hotkey').textContent, '[ctrl+shift+1]', '快捷键节点不得改动');
    dom.window.close();
});

const NX_CARDS_HTML = `<!DOCTYPE html><html><body>
  <section class="flex flex-col flex-wrap justify-between gap-3">
    <div class="flex flex-col gap-2 rounded-sm bg-surface-translucent-low backdrop-blur-xs" id="steam-affiliate-card">
      <div class="flex items-center gap-2">
        <a class="nxm-button nxm-button-secondary-filled-strong" id="steam-buy-now"
           href="https://www.instant-gaming.com/en/9575-buy-helldivers-2-pc-game-steam-europe-and-us-and-canada/"><span id="steam-buy-label">Buy now</span></a>
      </div>
      <p class="text-body-sm" id="steam-affiliate-label">Affiliate link</p>
    </div>
    <div class="flex flex-col gap-2 rounded-sm bg-surface-translucent-low backdrop-blur-xs" id="vortex-card">
      <p class="text-body-sm" id="vortex-sentence">The powerful open-source mod manager from Nexus Mods.</p>
      <button class="nxm-button nxm-button-secondary" id="vortex-learn-more">LEARN MORE</button>
    </div>
  </section>
  <p id="body-buy-now">Buy now</p>
</body></html>`;

await test('Nexus Steam 联盟卡与 Vortex 卡：Buy now / Affiliate link / Vortex 句 / LEARN MORE 中文化，购买 href 与卡外同形文案不动', async () => {
    const dom = boot(NX_CARDS_HTML, 'https://www.nexusmods.com/games/helldivers2/mods/10652');
    const d = dom.window.document;
    await wait(120);
    const T = id => d.getElementById(id).textContent;
    assert.strictEqual(T('steam-buy-label'), '立即购买', 'Buy now 未翻译');
    assert.strictEqual(T('steam-affiliate-label'), '联盟链接', 'Affiliate link 未翻译');
    assert.strictEqual(d.getElementById('steam-buy-now').getAttribute('href'),
        'https://www.instant-gaming.com/en/9575-buy-helldivers-2-pc-game-steam-europe-and-us-and-canada/',
        '购买链接 href 被改动');
    assert.strictEqual(T('vortex-sentence'), '来自 Nexus Mods 的强大开源模组管理器。', 'Vortex 说明未翻译');
    assert.strictEqual(T('vortex-learn-more'), '了解更多', 'LEARN MORE 未翻译');
    assert.strictEqual(T('body-buy-now'), 'Buy now', '卡片外的同形文案不得翻译');
    dom.window.close();
});

const NX_PREMIUM_HERO_HTML = `<!DOCTYPE html><html><body>
  <section class="flex items-center justify-center">
    <div class="w-full space-y-8 rounded-lg border border-premium-moderate bg-center p-6" id="premium-hero">
      <div class="flex flex-col items-start gap-6">
        <div class="flex flex-col gap-y-3">
          <p class="text-heading-sm" id="hero-title">Get fast downloads with <span id="hero-title-premium">premium</span></p>
          <div class="flex flex-col gap-y-2">
            <p class="text-body-xl text-translucent-moderate" id="hero-copy">Try Premium free to <strong id="hero-emphasis">auto-install collections</strong>, get <span id="hero-emphasis-2">uncapped download speeds</span> and <span id="hero-emphasis-3">browse ad-free</span>.</p>
            <p class="text-body-xl text-translucent-moderate" id="hero-copy-single">Try Premium free to auto-install collections, get uncapped download speeds and browse ad-free.</p>
          </div>
        </div>
        <div><a class="nxm-button" id="hero-cta" href="https://users.nexusmods.com/account/billing/premium"><span>Start free trial</span></a></div>
      </div>
    </div>
  </section>
  <p id="body-premium">Try Premium free to auto-install collections, get uncapped download speeds and browse ad-free.</p>
</body></html>`;

await test('Nexus Premium 大图：视觉标题与试用说明（整句/拆句/强调节点）中文化，CTA 官方落点不动，卡外同句保持原文', async () => {
    const dom = boot(NX_PREMIUM_HERO_HTML, 'https://www.nexusmods.com/games/helldivers2/mods/10652');
    const d = dom.window.document;
    await wait(120);
    const T = id => d.getElementById(id).textContent;
    assert.strictEqual(T('hero-title'), '开通会员，下载更快', '视觉标题未翻译');
    assert.strictEqual(T('hero-copy'), '免费试用 Premium，自动安装合集，不限速下载与无广告浏览。',
        '强调节点拆句未翻译：' + T('hero-copy'));
    assert.strictEqual(T('hero-copy-single'), '免费试用 Premium：自动安装合集、不限速下载，并无广告浏览。',
        '整句形态未翻译');
    assert.strictEqual(d.getElementById('hero-cta').getAttribute('href'),
        'https://users.nexusmods.com/account/billing/premium', '官方账单落点被改动');
    assert.strictEqual(T('body-premium'),
        'Try Premium free to auto-install collections, get uncapped download speeds and browse ad-free.',
        '大图卡外的同句正文不得翻译');
    dom.window.close();
});

/* ---- v1.0.15 补：游戏页页头三标签（真实 DOM `section[aria-labelledby="game-header"]`）----
 * 真实结构是「标签链接 + 相邻 <p> 计数」，与区块行的 `View all` 是两个结构；
 * 这组用例锁三标签文案、数字与 href，并确认卡片标题（硬 UGC）与卡外同形文本不受影响。 */
const NX_GAME_HEADER_HTML = `<!DOCTYPE html><html><body>
  <section aria-labelledby="game-header">
    <h1 id="game-title">Helldivers 2</h1>
    <div class="flex gap-x-4">
      <div class="flex items-baseline gap-x-1">
        <a class="nxm-link nxm-link-variant-secondary nxm-link-strong text-body-md"
           id="tab-mods-link" href="/games/helldivers2/mods">Mods</a>
        <p class="text-body-sm text-neutral-subdued" id="tab-mods-count">18,392</p>
      </div>
      <div class="flex items-baseline gap-x-1">
        <a class="nxm-link nxm-link-variant-secondary nxm-link-strong text-body-md"
           id="tab-collections-link" href="/games/helldivers2/collections">Collections</a>
        <p class="text-body-sm text-neutral-subdued" id="tab-collections-count">412</p>
      </div>
      <div class="flex items-baseline gap-x-1">
        <a class="nxm-link nxm-link-variant-secondary nxm-link-strong text-body-md"
           id="tab-media-link" href="/games/helldivers2/media">Media</a>
        <p class="text-body-sm text-neutral-subdued" id="tab-media-count">5,001</p>
      </div>
    </div>
    <a class="nxm-link nxm-link-variant-secondary" id="header-view-all"
       href="/games/helldivers2/mods">View all</a>
  </section>
  <section class="flex flex-col gap-4">
    <a class="relative block" id="card-link" href="/games/helldivers2/mods/10652">
      <h2 data-e2eid="mod-tile-title" id="card-title">Mods</h2>
      <p data-e2eid="mod-tile-summary" id="card-summary">Mods and Collections mentioned by the author.</p>
    </a>
  </section>
  <!-- 正文里的同形单词由既有全站词库负责，不属于本条规则的定域范围 -->
</body></html>`;

await test('Nexus 游戏页页头三标签：Mods/Collections/Media 与相邻计数、链接 href 定域翻译，卡片与卡外同形文本不动', async () => {
    const dom = boot(NX_GAME_HEADER_HTML, 'https://www.nexusmods.com/games/helldivers2');
    const d = dom.window.document;
    await wait(120);
    const T = id => d.getElementById(id).textContent;
    assert.strictEqual(T('tab-mods-link'), '模组', '页头 Mods 标签未翻译：' + T('tab-mods-link'));
    assert.strictEqual(T('tab-collections-link'), '合集', '页头 Collections 标签未翻译');
    assert.strictEqual(T('tab-media-link'), '媒体', '页头 Media 标签未翻译');
    assert.strictEqual(T('tab-mods-count'), '18,392', 'Mods 计数被改动');
    assert.strictEqual(T('tab-collections-count'), '412', 'Collections 计数被改动');
    assert.strictEqual(T('tab-media-count'), '5,001', 'Media 计数被改动');
    const hrefs = {
        'tab-mods-link': '/games/helldivers2/mods',
        'tab-collections-link': '/games/helldivers2/collections',
        'tab-media-link': '/games/helldivers2/media',
    };
    for (const [id, href] of Object.entries(hrefs)) {
        assert.strictEqual(d.getElementById(id).getAttribute('href'), href, id + ' 的 href 被改动');
    }
    /* 负例 1：页头里不在三标签结构内的 View all 链接（本文档没有区块行）保持原文 */
    assert.strictEqual(T('header-view-all'), 'View all', '三标签结构外的 View all 不得翻译');
    /* 负例 2：卡片标题/摘要属硬 UGC，标题恰好叫 Mods 也不翻 */
    assert.strictEqual(T('card-title'), 'Mods', '卡片标题不得翻译');
    assert.strictEqual(T('card-summary'), 'Mods and Collections mentioned by the author.', '卡片摘要不得翻译');
    dom.window.close();
});

/* ---- v1.0.15 补：Premium 大图 / 顶部窄条两处外壳里的试用 CTA ---- */
const NX_PREMIUM_CTA_HTML = `<!DOCTYPE html><html><body>
  <section class="flex items-center justify-center">
    <div class="w-full space-y-8 rounded-lg border border-premium-moderate bg-center p-6" id="premium-hero">
      <div><a class="nxm-button" id="hero-cta"
        href="https://users.nexusmods.com/account/billing/premium"><span>Start free trial</span></a></div>
    </div>
  </section>
  <div class="relative flex justify-between gap-3 bg-premium-weak px-3 py-2.5" id="promo-shell">
    <a class="nxm-button nxm-button-sm" id="strip-cta"
       href="https://users.nexusmods.com/account/billing/premium">Start free trial</a>
  </div>
  <div class="relative flex justify-between gap-3 bg-premium-weak px-3 py-2.5" id="promo-shell-billing">
    <a class="nxm-button nxm-button-sm" id="strip-billing"
       href="https://users.nexusmods.com/account/billing/history">Start free trial</a>
  </div>
  <a class="nxm-button" id="account-manage"
     href="https://users.nexusmods.com/account/billing/history">Start free trial</a>
</body></html>`;

await test('Nexus Premium CTA：大图与顶部窄条的官方试用入口统一译作「免费试用」，href 不动，关闭开关后逐字还原', async () => {
    const dom = boot(NX_PREMIUM_CTA_HTML, 'https://www.nexusmods.com/games/helldivers2');
    const d = dom.window.document;
    const api = dom.window.__MODS_ZH__;
    await wait(120);
    const T = id => d.getElementById(id).textContent;
    assert.strictEqual(T('hero-cta'), '免费试用', '大图 CTA 未统一译作免费试用：' + T('hero-cta'));
    assert.strictEqual(T('strip-cta'), '免费试用', '顶部窄条 CTA 未统一译作免费试用：' + T('strip-cta'));
    assert.strictEqual(d.getElementById('hero-cta').getAttribute('href'),
        'https://users.nexusmods.com/account/billing/premium', '大图 CTA 的官方落点被改动');
    assert.strictEqual(d.getElementById('strip-cta').getAttribute('href'),
        'https://users.nexusmods.com/account/billing/premium', '窄条 CTA 的官方落点被改动');
    /* 负例：功能性账单入口（外壳内但落点不是官方会员页 / 外壳外的账号入口）一律保持原文 */
    assert.strictEqual(T('strip-billing'), 'Start free trial', '外壳内的功能性账单入口不得翻译');
    assert.strictEqual(T('account-manage'), 'Start free trial', '外壳外的账号账单入口不得翻译');
    /* 关闭开关后逐字还原原文 */
    api.setEnabled(false);
    assert.strictEqual(T('hero-cta'), 'Start free trial', '关闭后大图 CTA 未还原原文');
    assert.strictEqual(T('strip-cta'), 'Start free trial', '关闭后窄条 CTA 未还原原文');
    api.setEnabled(true);
    assert.strictEqual(T('hero-cta'), '免费试用', '再次开启后大图 CTA 未恢复译文');
    dom.window.close();
});

/* ---- v1.0.16 补：分类树全量 / 排序按钮当前值 / Premium 推广卡 / 卡片菜单读屏标签 / 枚举下拉 ----
 * 结构全部来自登录态实页取证（docs/evidence/nexus-v116-probe.md §1~§3）：
 *   · 分类名与计数是两个相邻 span（名称在 span.truncate）→ 逐名称精确命中；
 *   · 排序当前值在**触发按钮** span 里（按钮不在 headlessui-listbox-options 面板内）；
 *   · Premium 卡三个漏译点：Get more / with Premium 两个 span、说明句被 <br> 拆两段、Go Premium 链接；
 *   · 卡片菜单按钮 aria-label="Mod options"（browse 页型词库没有这条）。
 * 负例覆盖「同名 UGC 不翻」：卡片标题叫 Cheating、正文里写了 Quality of life 都保持原文。 */
const NX_V116_HTML = `<!DOCTYPE html><html><body>
  <div data-e2eid="category-filter" id="cat-filter">
    <div class="group/checkbox"><span role="checkbox"></span><label><p class="text-body-md flex gap-x-1">
      <span class="truncate" id="cat-qol">Quality of life</span>
      <span class="text-neutral-subdued" id="cat-qol-n">(12)</span></p></label></div>
    <div class="group/checkbox"><span role="checkbox"></span><label><p class="text-body-md flex gap-x-1">
      <span class="truncate" id="cat-qol-title">Quality of Life</span>
      <span class="text-neutral-subdued">(3)</span></p></label></div>
    <div class="group/checkbox"><span role="checkbox"></span><label><p class="text-body-md flex gap-x-1">
      <span class="truncate" id="cat-preset">Character Preset</span>
      <span class="text-neutral-subdued">(5)</span></p></label></div>
    <div class="group/checkbox"><span role="checkbox"></span><label><p class="text-body-md flex gap-x-1">
      <span class="truncate" id="cat-utilities">Utilities for Players</span>
      <span class="text-neutral-subdued">(4)</span></p></label></div>
    <div class="group/checkbox"><span role="checkbox"></span><label><p class="text-body-md flex gap-x-1">
      <span class="truncate" id="cat-vfx">Visual Effects/Particles</span>
      <span class="text-neutral-subdued">(8)</span></p></label></div>
    <div class="group/checkbox"><span role="checkbox"></span><label><p class="text-body-md flex gap-x-1">
      <span class="truncate" id="cat-lighting">Lighting</span>
      <span class="text-neutral-subdued">(2)</span></p></label></div>
    <div class="group/checkbox"><span role="checkbox"></span><label><p class="text-body-md flex gap-x-1">
      <span class="truncate" id="cat-ai">AI-Generated Content</span>
      <span class="text-neutral-subdued">(7)</span></p></label></div>
    <div class="group/checkbox"><span role="checkbox"></span><label><p class="text-body-md flex gap-x-1">
      <span class="truncate" id="cat-perf">Performance Optimization</span>
      <span class="text-neutral-subdued">(6)</span></p></label></div>
    <div class="group/checkbox"><span role="checkbox"></span><label><p class="text-body-md flex gap-x-1">
      <span class="truncate" id="cat-translation">Translation</span>
      <span class="text-neutral-subdued">(1)</span></p></label></div>
  </div>
  <button aria-label="排序依据" data-e2eid="select-sort-by" id="sort-btn">
    <span id="sort-value">Last Updated</span><svg role="presentation"></svg></button>
  <button aria-label="显示" data-e2eid="select-display" id="display-btn">
    <span id="display-value">Compact</span></button>
  <button aria-label="排序方向" data-e2eid="select-sort-direction" id="dir-btn">
    <span id="dir-value">Descending</span></button>
  <div id="headlessui-listbox-options-v116" role="listbox">
    <div class="mt-1.5 hidden border-t px-3 md:block" id="premium-card">
      <div><p><span id="prem-get">Get more</span><span id="prem-with">with Premium</span></p></div>
      <p><span id="prem-a">View more results for mods,</span><br><span id="prem-b"> collections and media everywhere.</span></p>
      <a id="prem-link" href="https://www.nexusmods.com/premium"><span id="prem-go">Go Premium</span></a>
    </div>
  </div>
  <div role="listbox" id="tag-dropdown"><div id="tag-option">Cheating</div></div>
  <button aria-label="Mod options" id="headlessui-menu-button-v116" aria-haspopup="menu"></button>
  <a href="/escapefromduckov/mods/92" data-e2eid="mod-tile-title"><span id="nx-title">Cheating</span></a>
  <p id="nx-body">Quality of life and Cheating are common words in a mod description.</p>
</body></html>`;

await test('Nexus v1.0.16：分类树全量/排序当前值/Premium 推广卡/卡片菜单 aria-label 中文化，同名 UGC 与 href 不动', async () => {
    const dom = boot(NX_V116_HTML, 'https://www.nexusmods.com/games/escapefromduckov/mods');
    const d = dom.window.document;
    const api = dom.window.__MODS_ZH__;
    await wait(120);
    const T = id => d.getElementById(id).textContent.trim();

    /* ① 分类树：名称逐个命中，计数节点一位不动 */
    assert.strictEqual(T('cat-qol'), '体验优化', '分类树 Quality of life 未翻译');
    assert.strictEqual(T('cat-qol-n'), '(12)', '分类计数被改动');
    assert.strictEqual(T('cat-qol-title'), '体验优化', '分类树 Quality of Life（首字母大写）未翻译');
    assert.strictEqual(T('cat-preset'), '角色预设', 'Character Preset 未翻译');
    assert.strictEqual(T('cat-utilities'), '玩家实用工具', 'Utilities for Players 未翻译');
    assert.strictEqual(T('cat-vfx'), '视觉效果 / 粒子', 'Visual Effects/Particles 未翻译');
    assert.strictEqual(T('cat-lighting'), '光照', 'Lighting 未翻译');
    assert.strictEqual(T('cat-ai'), 'AI 生成内容', 'AI-Generated Content 未翻译');
    assert.strictEqual(T('cat-perf'), '性能优化', 'Performance Optimization 未翻译');
    assert.strictEqual(T('cat-translation'), '翻译', 'Translation 未翻译');

    /* ② 排序按钮当前值（触发按钮不在 listbox 面板里）与显示密度 */
    assert.strictEqual(T('sort-value'), '最后更新', '排序按钮当前值 Last Updated 未翻译');
    /* 排序方向按钮当前值（真机 nx-browse.html 该按钮 span 文本 = Descending） */
    assert.strictEqual(T('dir-value'), '降序', '排序方向按钮当前值 Descending 未翻译');
    assert.strictEqual(T('display-value'), '紧凑', '显示密度当前值 Compact 未翻译');

    /* ③ Premium 推广卡：两个 span 各自命中、说明句两个文本节点分别命中、CTA 只改文本 */
    assert.strictEqual(T('prem-get'), '获取更多', 'Premium 卡 Get more 未翻译');
    assert.strictEqual(T('prem-with'), '高级会员权益', 'Premium 卡 with Premium 未翻译');
    assert.strictEqual(T('prem-a'), '随处查看更多模组、', 'Premium 卡说明句第一段未翻译');
    assert.strictEqual(T('prem-b'), '合集与媒体结果。', 'Premium 卡说明句第二段（<br> 之后）未翻译');
    assert.strictEqual(T('prem-go'), '开通会员', 'Premium 卡 Go Premium 未翻译');
    assert.strictEqual(d.getElementById('prem-link').getAttribute('href'),
        'https://www.nexusmods.com/premium', 'Premium CTA 的 href 被改动');

    /* ④ 枚举下拉（语义容器 [role=listbox]）与卡片菜单按钮的读屏标签 */
    assert.strictEqual(T('tag-option'), '作弊', '枚举下拉里的策展标签未翻译');
    assert.strictEqual(d.getElementById('headlessui-menu-button-v116').getAttribute('aria-label'),
        '模组选项', '卡片菜单按钮 aria-label 未翻译');

    /* ⑤ 负例：卡片标题（硬 UGC）与正文里的同形词一个字节都不动 */
    assert.strictEqual(T('nx-title'), 'Cheating', '卡片标题恰好叫 Cheating 时不得翻译');
    assert.strictEqual(T('nx-body'),
        'Quality of life and Cheating are common words in a mod description.', '正文里的同形词不得翻译');

    /* ⑥ 关闭开关逐字还原，再开启复原 */
    api.setEnabled(false);
    assert.strictEqual(T('cat-qol'), 'Quality of life', '关闭后分类名未还原');
    assert.strictEqual(T('sort-value'), 'Last Updated', '关闭后排序当前值未还原');
    assert.strictEqual(T('dir-value'), 'Descending', '关闭后排序方向当前值未还原');
    assert.strictEqual(T('prem-go'), 'Go Premium', '关闭后 Go Premium 未还原');
    assert.strictEqual(d.getElementById('headlessui-menu-button-v116').getAttribute('aria-label'),
        'Mod options', '关闭后卡片菜单 aria-label 未还原');
    api.setEnabled(true);
    assert.strictEqual(T('cat-qol'), '体验优化', '再次开启后分类名未恢复');
    assert.strictEqual(T('sort-value'), '最后更新', '再次开启后排序当前值未恢复');
    dom.window.close();
});

/* ---------------- v1.0.16 code review N1：枚举 listbox 不得收得过宽 ----------------
 * 缺陷面：`NX_TAG_VOCAB` 里 Gameplay / Lighting / Translation / Cheating 这些词
 * 与用户**自由标签**撞名概率不低；规则原本写 `pages: 'all'`，mod 页/个人页上的任意
 * `[role="listbox"]` 都参与查表。本站策展枚举只出现在浏览/游戏/合集/媒体四类列表页，
 * 因此页型收窄 + 排除筛选 chip 的移除按钮。
 * 这条用例锁两件事：① 列表页的策展枚举仍然翻；② mod 页上的自由标签一个字节都不动。 */
const NX_N1_FREETAG_HTML = `<!DOCTYPE html><html><body>
  <div role="listbox" id="freetag-list">
    <div id="freetag-a">Lighting</div>
    <div id="freetag-b">Gameplay</div>
    <div id="freetag-c">Cheating</div>
  </div>
</body></html>`;

await test('Nexus v1.0.16 N1：mod 页上的自由标签 listbox 不被枚举词表改写', async () => {
    const dom = boot(NX_N1_FREETAG_HTML, 'https://www.nexusmods.com/skyrimspecialedition/mods/12345');
    const d = dom.window.document;
    await wait(120);
    const T = id => d.getElementById(id).textContent.trim();
    assert.strictEqual(T('freetag-a'), 'Lighting', 'mod 页自由标签 Lighting 被翻译（listbox 规则过宽）');
    assert.strictEqual(T('freetag-b'), 'Gameplay', 'mod 页自由标签 Gameplay 被翻译（listbox 规则过宽）');
    assert.strictEqual(T('freetag-c'), 'Cheating', 'mod 页自由标签 Cheating 被翻译（listbox 规则过宽）');
    dom.window.close();
});

await test('Nexus v1.0.16 N1 对照：同样的 listbox 在浏览列表页仍然翻（收窄不是关掉）', async () => {
    const dom = boot(NX_N1_FREETAG_HTML, 'https://www.nexusmods.com/games/skyrimspecialedition/mods');
    const d = dom.window.document;
    await wait(120);
    const T = id => d.getElementById(id).textContent.trim();
    assert.strictEqual(T('freetag-a'), '光照', '浏览页策展枚举 Lighting 未翻译（收窄收过头）');
    assert.strictEqual(T('freetag-b'), '玩法', '浏览页策展枚举 Gameplay 未翻译（收窄收过头）');
    dom.window.close();
});

/* ---------------- v1.0.17：Thunderstore 排序下拉（用户报告默认项 Trending 未汉化） ----------------
 * 实页结构（2026-12-10 headless Chrome，docs/evidence/thunderstore-sort-v117.md）：
 *   触发器 #packageOrder 的当前值是夹在两个 <svg> 之间的**裸文本节点**；
 *   菜单项是 Radix portal 挂到 body 的 button[role=menuitemradio].select__option。
 * 站点 bundle 的默认值是 V(){ return Z() ? "trending" : "last-updated" } ⇒ 默认排序就是 Trending。 */
const TS_SORT_HTML = `<!DOCTYPE html><html><body>
  <div class="package-search">
    <div class="package-search__listing-actions">
      <div class="package-search__sorting">
        <button type="button" id="packageOrder" aria-haspopup="menu" aria-expanded="false" data-state="closed"
                class="button button--variant--secondary button--size--medium select__trigger select__trigger--variant--default select__trigger--size--medium">
          <svg data-prefix="fas" data-icon="arrow-trend-up" class="svg-inline--fa fa-arrow-trend-up icon icon--inline" role="img" aria-hidden="true"></svg>Trending<svg data-prefix="fas" data-icon="caret-down" class="svg-inline--fa fa-caret-down icon icon--inline" role="img" aria-hidden="true"></svg>
        </button>
      </div>
    </div>
    <div class="package-search__packages">
      <div class="card-package">
        <a class="card-package__title" id="ugc-title" href="/c/gtfo/p/Someone/Trending/">Trending</a>
        <div class="card-package__description" id="ugc-desc">New &amp; Trending pack for GTFO.</div>
        <div id="ugc-plain">Trending</div>
      </div>
    </div>
  </div>
</body></html>`;

/* 菜单是点开才挂到 body 的 portal，用 DOM API 构造（innerHTML 拼不出真实层级关系时更稳） */
function tsSortMenu(d, labels) {
    const wrap = d.createElement('div');
    wrap.setAttribute('data-radix-popper-content-wrapper', '');
    const content = d.createElement('div');
    content.setAttribute('role', 'menu');
    content.className = 'dropdown dropdown--variant--primary select';
    const group = d.createElement('div');
    group.setAttribute('role', 'group');
    group.className = 'dropdown__radio-group';
    labels.forEach((text, i) => {
        const b = d.createElement('button');
        b.type = 'button';
        b.setAttribute('role', 'menuitemradio');
        b.setAttribute('aria-checked', i === 0 ? 'true' : 'false');
        b.setAttribute('data-state', i === 0 ? 'checked' : 'unchecked');
        b.className = 'dropdown__item dropdown__item--variant--primary select__option';
        b.appendChild(d.createTextNode(text));
        group.appendChild(b);
    });
    content.appendChild(group);
    wrap.appendChild(content);
    return wrap;
}

const TS_SORT_LABELS = ['Trending', 'New & Trending', 'Last updated', 'Newest', 'Most downloaded', 'Top rated'];
const TS_SORT_ZH = ['热门趋势', '最新与热门趋势', '最后更新', '最新发布', '下载量最多', '评分最高'];

await test('Thunderstore v1.0.17：社区页排序触发器与菜单项全部中文化', async () => {
    const dom = boot(TS_SORT_HTML, 'https://thunderstore.io/c/gtfo/');
    const d = dom.window.document;
    await wait(120);
    assert.strictEqual(d.getElementById('packageOrder').textContent.replace(/\s+/g, ' ').trim(),
        '热门趋势', '排序触发器当前值 Trending 未翻译');
    d.body.appendChild(tsSortMenu(d, TS_SORT_LABELS));
    await wait(180);
    const got = [...d.querySelectorAll('[role="menuitemradio"][class*="select__option"]')]
        .map(b => b.textContent.trim());
    assert.deepStrictEqual(got, TS_SORT_ZH, '排序菜单项未全部中文化：' + JSON.stringify(got));
    /* 开关关闭：触发器与菜单项逐字还原 */
    const api = dom.window.__MODS_ZH__;
    api.setEnabled(false);
    assert.strictEqual(d.getElementById('packageOrder').textContent.replace(/\s+/g, ' ').trim(),
        'Trending', '关闭开关后触发器未还原');
    assert.deepStrictEqual([...d.querySelectorAll('[role="menuitemradio"][class*="select__option"]')]
        .map(b => b.textContent.trim()), TS_SORT_LABELS, '关闭开关后菜单项未还原');
    dom.window.close();
});

await test('Thunderstore v1.0.17：排序词条不穿透 UGC（标题/描述/无容器文本）', async () => {
    const dom = boot(TS_SORT_HTML, 'https://thunderstore.io/c/gtfo/');
    const d = dom.window.document;
    await wait(120);
    assert.strictEqual(d.getElementById('ugc-title').textContent.trim(), 'Trending',
        '模组标题里的 Trending 被改写');
    assert.strictEqual(d.getElementById('ugc-title').getAttribute('href'),
        '/c/gtfo/p/Someone/Trending/', '模组链接被改写');
    assert.strictEqual(d.getElementById('ugc-desc').textContent.trim(),
        'New & Trending pack for GTFO.', '描述里的 New & Trending 被改写');
    assert.strictEqual(d.getElementById('ugc-plain').textContent.trim(), 'Trending',
        '排序词条泄漏到页面级（无容器文本被改写）');
    dom.window.close();
});

await test('Thunderstore v1.0.17：作者页同样翻译，首页不翻译（页型收窄不是关掉也不是放开）', async () => {
    const author = boot(TS_SORT_HTML, 'https://thunderstore.io/c/gtfo/p/BepInEx/');
    await wait(120);
    assert.strictEqual(author.window.document.getElementById('packageOrder')
        .textContent.replace(/\s+/g, ' ').trim(), '热门趋势', '作者页排序触发器未翻译');
    author.window.close();

    const home = boot(TS_SORT_HTML, 'https://thunderstore.io/');
    await wait(120);
    assert.strictEqual(home.window.document.getElementById('packageOrder')
        .textContent.replace(/\s+/g, ' ').trim(), 'Trending', '首页不该命中排序规则（页型收窄失效）');
    home.window.close();
});

/* 社区总览 /communities/ 的排序下拉：锚点就是被翻译的 aria-label，必须双态 */
const TS_COMMUNITIES_SORT_HTML = `<!DOCTYPE html><html><body>
  <div class="communities__sort">
    <button type="button" id="cs-trigger" aria-label="Sort communities by" aria-haspopup="menu" data-state="closed"
            class="button button--variant--secondary select__trigger select__trigger--variant--default">
      <svg data-icon="fire" class="icon" aria-hidden="true"></svg>Popular
    </button>
  </div>
</body></html>`;

await test('Thunderstore v1.0.17：社区总览排序下拉（aria-label 双态锚点 + 选项）', async () => {
    const dom = boot(TS_COMMUNITIES_SORT_HTML, 'https://thunderstore.io/communities/');
    const d = dom.window.document;
    const api = dom.window.__MODS_ZH__;
    await wait(120);
    const trig = d.getElementById('cs-trigger');
    assert.strictEqual(trig.getAttribute('aria-label'), '按社区排序', 'Sort communities by 未翻译');
    assert.strictEqual(trig.textContent.replace(/\s+/g, ' ').trim(), '热门', '触发器当前值 Popular 未翻译');
    d.body.appendChild(tsSortMenu(d, ['Name', 'Latest', 'Popular']));
    await wait(180);
    assert.deepStrictEqual([...d.querySelectorAll('[role="menuitemradio"][class*="select__option"]')]
        .map(b => b.textContent.trim()), ['名称', '最新', '热门'], '社区总览排序选项未中文化');
    /* 站点重渲染路径：aria-label 已是中文，单态英文锚点会失效，双态必须仍然命中 */
    trig.lastChild.nodeValue = ' Popular';
    await wait(20);
    api.rescan();
    assert.strictEqual(trig.textContent.replace(/\s+/g, ' ').trim(), '热门',
        '站点重渲染后双态锚点失效，可见文本永久留英文');
    dom.window.close();
});

/* ============================ v1.0.18 回归 ============================ */

const NX_V118_SHADOW_HTML = `<!DOCTYPE html><html><body>
  <div id="wrap"><mod-download-modal></mod-download-modal></div>
  <p class="note">Later</p>
</body></html>`;

await test('Shadow DOM：开放 root 内的文案被翻译，关闭开关逐字还原，再开启复译', async () => {
    const dom = boot(NX_V118_SHADOW_HTML, 'https://www.nexusmods.com/helldivers2/mods/16741?tab=files');
    const d = dom.window.document;
    const api = dom.window.__MODS_ZH__;
    const host = d.querySelector('mod-download-modal');
    const sr = host.attachShadow({ mode: 'open' });
    sr.innerHTML = '<button class="dl"><span>Manual</span></button>';
    api.rescan();
    await wait(40);
    assert.ok(sr.textContent.includes('手动'), 'shadow root 内 Manual 未翻译：' + sr.textContent);
    api.setEnabled(false);
    assert.ok(sr.textContent.includes('Manual'), '关闭开关后 shadow 内译文未还原：' + sr.textContent);
    api.setEnabled(true);
    await wait(40);
    assert.ok(sr.textContent.includes('手动'), '重新开启后 shadow 内未复译：' + sr.textContent);
    dom.window.close();
});

await test('Shadow DOM：组件反复挂载后登记数与观察器都有界（F1 泄漏回归）', async () => {
    const dom = boot('<!DOCTYPE html><html><body><div id="mount"></div></body></html>',
        'https://www.nexusmods.com/helldivers2/mods/16741');
    const d = dom.window.document;
    const api = dom.window.__MODS_ZH__;
    const mount = d.getElementById('mount');
    for (let i = 0; i < 40; i++) {
        const el = d.createElement('x-widget');
        mount.appendChild(el);
        try { el.attachShadow({ mode: 'open' }).innerHTML = '<span>Upload</span>'; } catch (e) { /* 不支持就不测这轮 */ }
        api.rescan();
        el.remove();
    }
    api.rescan();
    const info = api.shadow;
    assert.ok(info.roots <= 24, 'shadow 登记数应受上限约束，实际 ' + info.roots);
    assert.ok(info.observers <= 24, 'shadow 观察器数应受上限约束，实际 ' + info.observers);
    dom.window.close();
});

/* 宿主 isConnected 与「被上限淘汰但仍挂在文档上」两条：父会话复核补的回归。
 * 30 个组件同时挂着（超过 24 上限），关开关时**每一个仍在文档上的 root** 都必须还原，
 * 不能因为被淘汰过就留下中文残影；把宿主全部摘掉后，登记表与观察器都要清零。 */
await test('Shadow DOM：宿主卸载即清观察器；被上限淘汰但仍挂着的 root 关开关时照样逐字还原', async () => {
    const dom = boot('<!DOCTYPE html><html><body><div id="mount"></div></body></html>',
        'https://www.nexusmods.com/helldivers2/mods/16741');
    const d = dom.window.document;
    const api = dom.window.__MODS_ZH__;
    const mount = d.getElementById('mount');
    const mounted = [];
    for (let i = 0; i < 30; i++) {
        const el = d.createElement('x-widget');
        mount.appendChild(el);
        const sr = el.attachShadow({ mode: 'open' });
        sr.innerHTML = '<button><span>Manual</span></button>';
        mounted.push({ el, sr });
    }
    api.rescan();
    await wait(40);
    assert.ok(api.shadow.roots <= 24, '登记数应受上限约束，实际 ' + api.shadow.roots);
    assert.ok(mounted.every(m => m.sr.textContent.includes('手动')),
        '仍在文档上的 root 都应翻译：' + mounted.map(m => m.sr.textContent).join(' | '));
    api.setEnabled(false);
    assert.deepStrictEqual(mounted.filter(m => m.sr.textContent.includes('手动')).map(m => m.el.tagName), [],
        '关开关后被上限淘汰但仍挂着的 root 未还原：' +
        mounted.map((m, i) => i + ':' + m.sr.textContent).join(' | '));
    for (const m of mounted) m.el.remove();
    api.rescan();
    assert.strictEqual(api.shadow.observers, 0, '宿主卸载后观察器应清零，实际 ' + api.shadow.observers);
    assert.strictEqual(api.shadow.roots, 0, '宿主卸载后登记应清零，实际 ' + api.shadow.roots);
    dom.window.close();
});

const NX_V118_NAV_HTML = `<!DOCTYPE html><html><body>
  <header><nav>
    <a href="https://next.nexusmods.com/upload"><div class="section-content"><i class="material-icons">cloud_upload</i><span>UPLOAD A <strong>MOD</strong></span></div></a>
  </nav></header>
  <div class="mod-description" id="ugc"><span>UPLOAD A <strong>MOD</strong></span></div>
  <a href="https://www.nexusmods.com/helldivers2/mods" id="prose-link"><i class="material-icons">build</i><span>UPLOAD A <strong>MOD</strong></span> for fun</a>
  <div class="user-card"><a href="/users/someone" id="card-link"><i class="material-icons">person</i><span>UPLOAD A <strong>MOD</strong></span></a></div>
</body></html>`;

await test('拆词导航动作：只改已取证容器（页头/组件宿主/动作落点），作者正文与同形卡片链接不动（F2）', async () => {
    const dom = boot(NX_V118_NAV_HTML, 'https://www.nexusmods.com/helldivers2/mods/16741');
    const d = dom.window.document;
    const nav = d.querySelector('nav');
    assert.ok(nav.textContent.includes('上传模组'), '导航动作未翻译（图标字形应被剔除后比对）：' + nav.textContent);
    assert.ok(!/上传\s+模组/.test(nav.textContent), '中文不应带空格：' + nav.textContent);
    assert.strictEqual(d.getElementById('ugc').textContent.replace(/\s+/g, ' ').trim(), 'UPLOAD A MOD',
        '描述正文里的同形句子被改写：' + d.getElementById('ugc').textContent);
    assert.ok(d.getElementById('prose-link').textContent.includes('UPLOAD A'),
        '带额外文字的链接不应命中：' + d.getElementById('prose-link').textContent);
    assert.ok(d.getElementById('card-link').textContent.includes('UPLOAD A') &&
        !d.getElementById('card-link').textContent.includes('上传'),
        '未取证容器里的同形链接不应命中：' + d.getElementById('card-link').textContent);
    dom.window.close();
});

const NX_V118_MOD_HTML = `<!DOCTYPE html><html><body>
  <ul id="breadcrumb" class="clearfix mod-crumb">
    <li><a href="/">Home</a></li>
    <li><a href="https://www.nexusmods.com/games/helldivers2">Helldivers 2</a></li>
    <li><a href="https://www.nexusmods.com/games/helldivers2/mods">Mods</a></li>
    <li><a href="https://www.nexusmods.com/games/helldivers2/mods?categoryName=Armour">Armour</a></li>
    <li>Bunny (The First Descendant)</li>
  </ul>
  <div class="sideitems side-tags">
    <h2>Mod tags</h2>
    <div class="sideitem clearfix"><ul class="tags">
      <li><a class="btn inline-flex" href="https://www.nexusmods.com/games/helldivers2/mods/?tags_yes[]=1039&amp;tag=Replacer"><svg class="icon icon-tag"></svg><span class="flex-label">Replacer</span></a></li>
      <li><a class="btn inline-flex" href="https://www.nexusmods.com/games/helldivers2/mods/?tags_yes[]=1065&amp;tag=Models%2FMeshes"><svg class="icon icon-tag"></svg><span class="flex-label">Models/Meshes</span></a></li>
    </ul></div>
  </div>
  <li id="action-media"><a href="https://www.nexusmods.com/helldivers2/videos/add/">Link a new video</a></li>
  <div class="mod-title" id="ugc-title">Replacer</div>
</body></html>`;

await test('v1.0.18 Nexus：面包屑（含 /games/ ignore）、标签徽标与视频动作靠 allow 命中，UGC 不动', async () => {
    const dom = boot(NX_V118_MOD_HTML, 'https://www.nexusmods.com/helldivers2/mods/16741');
    const d = dom.window.document;
    const crumb = d.getElementById('breadcrumb');
    assert.ok(crumb.textContent.includes('模组'), '面包屑 Mods 未翻译：' + crumb.textContent);
    assert.ok(crumb.textContent.includes('护甲'), '面包屑 Armour 未翻译：' + crumb.textContent);
    assert.ok(crumb.textContent.includes('Helldivers 2'), '游戏名被改写：' + crumb.textContent);
    assert.ok(crumb.textContent.includes('Bunny (The First Descendant)'), '模组名被改写：' + crumb.textContent);
    const tags = d.querySelector('.side-tags');
    assert.ok(tags.textContent.includes('替换'), '标签 Replacer 未翻译：' + tags.textContent);
    assert.ok(tags.textContent.includes('模型/网格'), '标签 Models/Meshes 未翻译：' + tags.textContent);
    assert.strictEqual(d.querySelector('#action-media a').textContent.trim(), '关联新视频', 'Link a new video 未翻译');
    assert.strictEqual(d.getElementById('ugc-title').textContent.trim(), 'Replacer', 'UGC 标题被改写');
    dom.window.close();
});

const MI_V118_HTML = `<!DOCTYPE html><html><body>
  <div class="tw-flex tw-gap-2"><button class="mod-btn-secondary"><div class="tw-flex"><span>Link account</span></div></button></div>
  <div class="mod-border-theme-1">
    <label class="mod-button-transition"><input type="checkbox"><span class="tw-flex"></span><span>Johnny Silverhand</span><span class="tw-ml-auto">6</span></label>
    <label class="mod-button-transition"><input type="checkbox"><span class="tw-flex"></span><span>Animations</span></label>
  </div>
  <h2>Johnny Silverhand</h2>
</body></html>`;

await test('v1.0.18 mod.io：Link account 与 Cyberpunk 分类树（人物分类 / Animations）中文化，h2 不动', async () => {
    const dom = boot(MI_V118_HTML, 'https://mod.io/g/cyberpunk-2077/m');
    const d = dom.window.document;
    assert.ok(d.body.textContent.includes('关联账户'), 'Link account 未翻译：' + d.body.textContent.slice(0, 200));
    const panel = d.querySelector('.mod-border-theme-1');
    assert.ok(panel.textContent.includes('强尼·银手'), '人物分类未翻译：' + panel.textContent);
    assert.ok(panel.textContent.includes('动画'), 'Animations 未翻译：' + panel.textContent);
    assert.ok(panel.textContent.includes('6'), '计数被改动：' + panel.textContent);
    assert.strictEqual(d.querySelector('h2').textContent.trim(), 'Johnny Silverhand', 'h2（UGC 保护）被改写');
    dom.window.close();
});

/* ---- v1.0.18 / F4：mod.io 排序是自定义 dialog 菜单（不是原生 select），动态打开后才挂树 ---- */
const MI_V118_SORT_HTML = `<!DOCTYPE html><html><body>
  <div class="tw-flex tw-gap-2"><button id="sort-trigger" aria-label="Sort by Trending" class="tw-flex">Trending</button></div>
  <div class="tw-flex"><select id="time-select"><option value="" disabled selected>All</option><option value="Today">Today</option><option value="Last week">Last week</option></select></div>
  <h2>Trending</h2>
</body></html>`;

await test('v1.0.18 mod.io：排序触发器（可见值 + aria-label）与原生 select 选项各自中文化，value 不动', async () => {
    const dom = boot(MI_V118_SORT_HTML, 'https://mod.io/g');
    const d = dom.window.document;
    const trig = d.getElementById('sort-trigger');
    assert.strictEqual(trig.textContent.trim(), '热门趋势', '触发器可见值未翻译：' + trig.textContent);
    assert.strictEqual(trig.getAttribute('aria-label'), '排序依据：热门趋势',
        'aria-label 未翻译：' + trig.getAttribute('aria-label'));
    const sel = d.getElementById('time-select');
    const opts = [...sel.options].map(o => o.textContent.trim() + '=' + o.value);
    assert.deepStrictEqual(opts, ['全部=', '今天=Today', '最近一周=Last week'], 'select 选项未中文化或 value 被改：' + opts.join(' | '));
    assert.strictEqual(sel.value, '', 'select 选中值被改动');
    assert.strictEqual(d.querySelector('h2').textContent.trim(), 'Trending', 'h2（UGC 保护）被改写');
    dom.window.close();
});

await test('v1.0.18 mod.io：排序菜单动态打开后，选项行/标题/关闭中文化，未收录选项与点击行为不变', async () => {
    const dom = boot(MI_V118_SORT_HTML, 'https://mod.io/g');
    const d = dom.window.document;
    await wait(30);
    const dlg = d.createElement('div');
    dlg.setAttribute('role', 'dialog');
    dlg.setAttribute('aria-modal', 'true');
    dlg.setAttribute('aria-labelledby', 'sort-heading');
    dlg.innerHTML =
        '<div id="sort-heading"><h2 class="tw-text-h6 tw-font-bold">Sort by</h2></div>' +
        '<button class="tw-flex tw-items-center tw-overflow-hidden">Close</button>' +
        '<ul>' +
        '<li><button class="tw-flex tw-items-center tw-justify-between tw-w-full tw-px-6 tw-py-3">Trending</button></li>' +
        '<li><button class="tw-flex tw-items-center tw-justify-between tw-w-full tw-px-6 tw-py-3">Recently added</button></li>' +
        '<li><button class="tw-flex tw-items-center tw-justify-between tw-w-full tw-px-6 tw-py-3">Most popular</button></li>' +
        '<li><button class="tw-flex tw-items-center tw-justify-between tw-w-full tw-px-6 tw-py-3">Brand new</button></li>' +
        '</ul>';
    let clicks = 0;
    dlg.querySelectorAll('li button')[2].addEventListener('click', () => { clicks++; });
    d.body.appendChild(dlg);
    await wait(120);
    assert.strictEqual(dlg.querySelector('h2').textContent.trim(), '排序依据', '菜单标题未翻译');
    assert.strictEqual(dlg.querySelector('button').textContent.trim(), '关闭', '关闭按钮未翻译');
    const rows = [...dlg.querySelectorAll('li button')].map(b => b.textContent.trim());
    assert.deepStrictEqual(rows, ['热门趋势', '最近添加', '最受欢迎', 'Brand new'],
        '菜单选项行翻译不符：' + rows.join(' | '));
    dlg.querySelectorAll('li button')[2].click();
    assert.strictEqual(clicks, 1, '翻译后点击行为应不变');
    dom.window.close();
});

/* ---- v1.0.18 / F4：Nexus 标签建议弹层的状态图例与「全大写 + 括号计数」 ---- */
const NX_V118_TAGGING_HTML = `<!DOCTYPE html><html><body>
  <div class="popup-mod-tagging popup" id="tagging">
    <h2>Suggest tags for this mod</h2>
    <ul class="legend">
      <li>Tags confirmed by the author</li>
      <li>Tags confirmed by users</li>
      <li>Tags not confirmed yet</li>
      <li>Tags rejected by the author</li>
    </ul>
    <h3>Adult Content</h3>
    <ul class="tags">
      <li><span class="tag-name">MODELS/MESHES (99)</span><i class="material-icons">lock</i></li>
      <li><span class="tag-name">BODY STIGMA (0)</span><i class="material-icons">add</i></li>
      <li><span class="tag-name">CUSTOM THING (3)</span></li>
    </ul>
  </div>
</body></html>`;

await test('v1.0.18 Nexus：标签建议弹层四条状态图例 + 全大写标签名（计数/图标/未收录名保留）', async () => {
    const dom = boot(NX_V118_TAGGING_HTML, 'https://www.nexusmods.com/helldivers2/mods/16741');
    const d = dom.window.document;
    const popup = d.getElementById('tagging');
    const text = popup.textContent.replace(/\s+/g, ' ');
    assert.ok(text.includes('为此模组推荐标签'), '弹层标题未翻译：' + text);
    assert.ok(text.includes('作者已确认的标签'), 'Tags confirmed by the author 未翻译：' + text);
    assert.ok(text.includes('用户已确认的标签'), 'Tags confirmed by users 未翻译：' + text);
    assert.ok(text.includes('尚未确认的标签'), 'Tags not confirmed yet 未翻译：' + text);
    assert.ok(text.includes('作者已拒绝的标签'), 'Tags rejected by the author 未翻译：' + text);
    assert.ok(text.includes('成人内容'), '分组名未翻译：' + text);
    const names = [...popup.querySelectorAll('.tag-name')].map(n => n.textContent.trim());
    assert.deepStrictEqual(names, ['模型/网格 (99)', 'BODY STIGMA (0)', 'CUSTOM THING (3)'],
        '建议标签名/计数/未收录名处理不符：' + names.join(' | '));
    const icons = [...popup.querySelectorAll('i.material-icons')].map(i => i.textContent.trim());
    assert.deepStrictEqual(icons, ['lock', 'add'], '图标字形被改写：' + icons.join(' | '));
    dom.window.close();
});

console.log('\n' + passed + ' passed, ' + failures.length + ' failed');
if (failures.length) {
    for (const f of failures) console.error('\n--- ' + f.name + '\n' + (f.error && f.error.stack || f.error));
    process.exit(1);
}
