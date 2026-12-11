#!/usr/bin/env node
/*
 * 联机贪吃蛇 · 浮窗：一次生成五个浏览器的安装包
 *
 *   node build-ext.js           打包全部
 *   node build-ext.js chrome    只打某一个（chrome|edge|opera|firefox|safari）
 *
 * 五个包共用 extension/ 这一份源码（compat.js 在运行时自动识别浏览器、抹平 API 差异），
 * 差别只在 manifest：Chromium 系用 MV3 + action，Firefox 用 MV2 + browser_action，
 * Safari 由 Xcode 的 safari-web-extension-converter 转成应用工程。
 */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const ROOT = __dirname;
const SRC = path.join(ROOT, 'extension');
const OUT = path.join(ROOT, 'dist-ext');
const REL = path.join(ROOT, 'dist', 'ext');   // 站点上直接可下载的那份

const VERSION = JSON.parse(fs.readFileSync(path.join(SRC, 'manifest.json'), 'utf8')).version;
const FILES = ['manifest.json', 'compat.js', 'background.js', 'content.js', 'README.md'];
const COPY = [...FILES, 'icons'];
const only = (process.argv[2] || '').toLowerCase();
const want = (id) => !only || only === id;

const log = (...a) => console.log(...a);
const sh = (cmd, args, opts = {}) => execFileSync(cmd, args, { stdio: 'inherit', ...opts });

// 转换器给 app 起的 bundle id 是按 app 名字拼的（us.ci.snake-online.SnakeOnline-Float），
// 扩展是 <bundle-identifier>.Extension，前缀对不上时 Xcode 会拒签
// （Embedded binary's bundle identifier is not prefixed with the parent app's）。
// 这里统一成：app = us.ci.snake-online.float，扩展 = 前者 + ".Extension"。
function fixSafariBundleIds(projDir) {
  const dir = path.join(projDir, 'SnakeOnline Float');
  const files = [
    path.join(dir, 'SnakeOnline Float.xcodeproj', 'project.xcproj'),
    path.join(dir, 'SnakeOnline Float.xcodeproj', 'project.pbxproj')
  ].filter((f) => fs.existsSync(f));
  const BASE = 'us.ci.snake-online.float';
  for (const f of files) {
    let t = fs.readFileSync(f, 'utf8');
    const ids = [...t.matchAll(/"PRODUCT_BUNDLE_IDENTIFIER":\s*"([^"]+)"/g)].map((m) => m[1]);
    const appId = ids.find((x) => !/\.Extension$/.test(x));
    if (appId && appId !== BASE) {
      t = t.split(appId).join(BASE);
      fs.writeFileSync(f, t);
      log(`  bundle id 归一：${appId} → ${BASE}`);
    }
  }
}

function rmrf(p) {
  if (fs.existsSync(p)) fs.rmSync(p, { recursive: true, force: true });
}

function copySrc(dest) {
  rmrf(dest);
  fs.mkdirSync(dest, { recursive: true });
  for (const f of COPY) {
    fs.cpSync(path.join(SRC, f), path.join(dest, f), { recursive: true });
  }
}

const base = JSON.parse(fs.readFileSync(path.join(SRC, 'manifest.json'), 'utf8'));

// —— 各浏览器的 manifest ——
function chromiumManifest(extra = {}) {
  const m = JSON.parse(JSON.stringify(base));
  m.name = '联机贪吃蛇 · 浮窗';
  delete m.minimum_chrome_version;
  return Object.assign(m, extra);
}

// Firefox 只认 MV2 的 background.scripts（MV3 的 service_worker 在旧版本里不生效），
// 图标 API 叫 browser_action，补注入用 tabs.executeScript，这些 compat.js 里都兜住了。
function firefoxManifest() {
  const m = chromiumManifest();
  m.manifest_version = 2;
  m.version = VERSION;
  m.browser_specific_settings = {
    gecko: { id: 'float@snake-online.us.ci', strict_min_version: '115.0' }
  };
  m.browser_action = m.action;
  delete m.action;
  m.background = { scripts: ['compat.js', 'background.js'], persistent: false };
  m.permissions = ['storage', 'cookies', 'tabs', 'activeTab', '<all_urls>'];
  delete m.host_permissions;
  delete m.minimum_edge_version;
  m.content_scripts[0].js = ['compat.js', 'content.js'];
  m.commands = base.commands;
  return m;
}

function writeManifest(dir, manifest) {
  fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
}

function zip(dir, outFile) {
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  rmrf(outFile);
  sh('zip', ['-qr', outFile, '.'], { cwd: dir });
  const kb = (fs.statSync(outFile).size / 1024).toFixed(1);
  log(`  → ${path.relative(ROOT, outFile)} (${kb} KB)`);
  return outFile;
}

// 1. Chrome / Edge / Opera —— 同一套 MV3，只是名字和商店要求略有不同
for (const [id, manifest] of [
  ['chrome', chromiumManifest({ minimum_chrome_version: '114' })],
  ['edge', chromiumManifest({ minimum_edge_version: '114' })],
  ['opera', chromiumManifest({})]
]) {
  if (!want(id)) continue;
  const dir = path.join(OUT, id);
  copySrc(dir);
  writeManifest(dir, manifest);
  zip(dir, path.join(REL, `SnakeOnline-ext-${id}.zip`));
}

// 2. Firefox —— MV2 + gecko id，产物用 .xpi 后缀
if (want('firefox')) {
  const dir = path.join(OUT, 'firefox');
  copySrc(dir);
  writeManifest(dir, firefoxManifest());
  zip(dir, path.join(REL, 'SnakeOnline-ext-firefox.xpi'));
}

// 3. Safari —— 先用 MV3 源码，交给 Xcode 转成应用工程
if (want('safari')) {
  const dir = path.join(OUT, 'safari');
  copySrc(dir);
  writeManifest(dir, chromiumManifest({}));
  // Safari 不认 chrome 的 minimum 字段，去掉；browser 命名空间它自己提供
  const m = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
  delete m.minimum_chrome_version;
  delete m.minimum_edge_version;
  writeManifest(dir, m);

  const projDir = path.join(OUT, 'safari-proj');
  rmrf(projDir);
  fs.mkdirSync(projDir, { recursive: true });
  try {
    sh('xcrun', [
      'safari-web-extension-converter', dir,
      '--project-location', projDir,
      '--app-name', 'SnakeOnline Float',
      '--bundle-identifier', 'us.ci.snake-online.float',
      '--macos-only', '--no-open', '--no-prompt', '--force'
    ]);
    log('  Safari 工程已生成：dist-ext/safari-proj');
    fixSafariBundleIds(projDir);
  } catch (e) {
    log('  ! Safari 工程生成失败（需要 Xcode 命令行工具）：', e.message);
  }
  zip(dir, path.join(REL, 'SnakeOnline-ext-safari.zip'));

  // 注意：转换器不复制源文件，工程里是按 ../../../safari/xxx 引用的。
  // 所以 xcode 包必须把工程和源目录一起、按原相对位置装进去，单独发工程会全红。
  if (fs.existsSync(projDir)) {
    const packDir = path.join(OUT, 'safari-pack');
    rmrf(packDir);
    fs.mkdirSync(packDir, { recursive: true });
    fs.cpSync(projDir, path.join(packDir, 'safari-proj'), { recursive: true });
    fs.cpSync(dir, path.join(packDir, 'safari'), { recursive: true });
    zip(packDir, path.join(REL, 'SnakeOnline-ext-safari-xcode.zip'));
  }
}

log(`\n完成，版本 ${VERSION}；下载目录 dist/ext/`);
