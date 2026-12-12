/* /ext（浏览器扩展下载页）的文案补丁
 * 跟 lang-late.js 一个套路：只往 window.TRANSLATIONS 里补键，没写的语种由 i18n.js 的 t() 回落英文。
 * 这里的键都以 ext 开头，避免和主站 UI 撞名。
 */
(function () {
  'use strict';
  var L = {
    'en': {
      extH1: 'Floating window',
      extSub: 'Install once, play in a little floating window on any page · desktop or mobile picked automatically',
      extDlMine: '⬇️ Download for my browser',
      extPlayWeb: '🖥️ Play web version first',
      extDetected: 'Detected browser',
      extDetectTip: 'One click downloads the build for it',
      extDlBtn: 'Download {b}',
      extDl: 'Download',
      extSrcOnly: 'Source only',
      extFive: '🧩 Five browser builds',
      extInstall: '📦 How to install',
      extFit: '✓ fits you',
      extMvXcode: 'Xcode project',

      extHChrome: 'Chromium based; load it unpacked in developer mode',
      extHEdge: 'Same engine as Chrome; load it in edge://extensions',
      extHOpera: 'Load it unpacked in opera://extensions',
      extHFirefox: 'Load it temporarily via about:debugging, or sign it on AMO',
      extHSafari: 'Local dev only: signed in Xcode, expires every 7 days',
      extSafariWarn: 'Others cannot install this — share the Chrome build instead',

      extS1Lead: 'Download the zip → unzip it into a folder you keep → open your extensions page:',
      extS1Tail: '→ turn on Developer mode at the top right → “Load unpacked” → pick that folder. Do not delete the folder, the extension disappears with it.',
      extS2Lead: 'Download the xpi → type this in the address bar:',
      extS2Tail: '→ “Load Temporary Add-on” → pick the xpi. Temporary add-ons are gone after every restart; for the long run publish it on AMO to get signed.',
      extS3Lead: 'Download the Xcode project → after unzipping, keep safari-proj/ and safari/ side by side (the project references the files in safari/ by relative path, moving it breaks the build) → open safari-proj/SnakeOnline Float/SnakeOnline Float.xcodeproj → pick your team in Signing & Capabilities → Run once',
      extS3Tail: '→ then enable it in Safari → Settings → Extensions. A free Apple ID works too; the certificate expires after 7 days, just run it again.',

      extNoteTitle: '💡 Notes',
      extNote1: 'A compatibility layer is built in: one package runs on all five browsers, detects the browser at runtime, and picks desktop or mobile mode by itself. The panel title shows which browser you are in.',
      extNote2: 'A few sites hard-code their iframe allow-list, so the panel stays blank there; click ⧉ in the title bar to play it in a new tab.',
      extBack: 'Back to downloads'
    },

    'zh-CN': {
      extH1: '浮窗扩展',
      extSub: '装一次，任意网页右下角浮个小窗玩 · 电脑版 / 手机版自动挑',
      extDlMine: '⬇️ 下载我的浏览器版',
      extPlayWeb: '🖥️ 先去玩网页版',
      extDetected: '检测到你的浏览器',
      extDetectTip: '点一下，直接下载对应的安装包',
      extDlBtn: '下载 {b} 版',
      extDl: '下载',
      extSrcOnly: '只要源码',
      extFive: '🧩 五个浏览器版本',
      extInstall: '📦 安装方法',
      extFit: '✓ 适合你',
      extMvXcode: 'Xcode 工程',

      extHChrome: 'Chromium 内核，开发者模式加载已解压的扩展',
      extHEdge: '和 Chrome 同源，edge://extensions 里加载',
      extHOpera: 'opera://extensions 里加载已解压的扩展',
      extHFirefox: 'about:debugging 临时载入，或上架 AMO 签名',
      extHSafari: '仅本机开发用：Xcode 签名，7 天到期要重签',
      extSafariWarn: '别人装不了，要分享请用 Chrome 版',

      extS1Lead: '下载 zip → 解压到一个固定文件夹 → 打开扩展管理页：',
      extS1Tail: '→ 打开右上角「开发者模式」→「加载已解压的扩展程序」→ 选那个文件夹。文件夹别删，删了扩展就没了。',
      extS2Lead: '下载 xpi → 地址栏输入：',
      extS2Tail: '→「临时载入附加组件」→ 选那个 xpi。临时载入每次重启浏览器都要重做，想长期用得走 AMO 签名。',
      extS3Lead: '下载 Xcode 工程 → 解压后把 safari-proj/ 和 safari/ 放在同一层（工程按相对路径引用 safari/ 里的文件，挪走就报错）→ 用 Xcode 打开 safari-proj/SnakeOnline Float/SnakeOnline Float.xcodeproj → Signing & Capabilities 里选自己的团队 → Run 一次',
      extS3Tail: '→ 再到 Safari「设置 → 扩展」里勾上。免费 Apple ID 也能签，证书 7 天过期，过期重跑一次。',

      extNoteTitle: '💡 说明',
      extNote1: '扩展里内置了兼容层：同一个包能跑五个浏览器，运行时自动识别浏览器、自动选电脑版或手机版，面板标题会写当前浏览器名。',
      extNote2: '少数网站自己写死了 iframe 白名单，面板会是空白，点标题栏的 ⧉ 在新标签页玩即可。',
      extBack: '返回下载中心'
    },

    'zh-TW': {
      extH1: '浮窗擴充功能',
      extSub: '裝一次，任意網頁右下角浮個小窗玩 · 電腦版 / 手機版自動挑',
      extDlMine: '⬇️ 下載我的瀏覽器版',
      extPlayWeb: '🖥️ 先去玩網頁版',
      extDetected: '偵測到你的瀏覽器',
      extDetectTip: '點一下，直接下載對應的安裝包',
      extDlBtn: '下載 {b} 版',
      extDl: '下載',
      extSrcOnly: '只要原始碼',
      extFive: '🧩 五個瀏覽器版本',
      extInstall: '📦 安裝方法',
      extFit: '✓ 適合你',
      extMvXcode: 'Xcode 專案',

      extHChrome: 'Chromium 核心，開發人員模式載入已解壓縮的擴充功能',
      extHEdge: '和 Chrome 同源，edge://extensions 裡載入',
      extHOpera: 'opera://extensions 裡載入已解壓縮的擴充功能',
      extHFirefox: 'about:debugging 臨時載入，或上架 AMO 簽章',
      extHSafari: '僅本機開發用：Xcode 簽名，7 天到期要重簽',
      extSafariWarn: '別人裝不了，要分享請用 Chrome 版',

      extS1Lead: '下載 zip → 解壓縮到一個固定資料夾 → 開啟擴充功能管理頁：',
      extS1Tail: '→ 開啟右上角「開發人員模式」→「載入未封裝項目」→ 選那個資料夾。資料夾別刪，刪了擴充功能就沒了。',
      extS2Lead: '下載 xpi → 網址列輸入：',
      extS2Tail: '→「載入臨時附加元件」→ 選那個 xpi。臨時載入每次重啟瀏覽器都要重做，想長期用得走 AMO 簽章。',
      extS3Lead: '下載 Xcode 專案 → 解壓縮後把 safari-proj/ 和 safari/ 放在同一層（專案以相對路徑引用 safari/ 裡的檔案，移走就報錯）→ 用 Xcode 開啟 safari-proj/SnakeOnline Float/SnakeOnline Float.xcodeproj → Signing & Capabilities 裡選自己的團隊 → Run 一次',
      extS3Tail: '→ 再到 Safari「設定 → 擴充功能」裡勾上。免費 Apple ID 也能簽，憑證 7 天過期，過期重跑一次。',

      extNoteTitle: '💡 說明',
      extNote1: '擴充功能內建了相容層：同一個包能跑五個瀏覽器，執行時自動偵測瀏覽器、自動選電腦版或手機版，面板標題會寫目前瀏覽器名。',
      extNote2: '少數網站自己寫死了 iframe 白名單，面板會是空白，點標題列的 ⧉ 在新分頁玩即可。',
      extBack: '返回下載中心'
    },

    'ja': {
      extH1: 'フローティング拡張',
      extSub: '一度入れるだけで、どのページでも右下の小窓で遊べます · PC / モバイル版は自動で切り替え',
      extDlMine: '⬇️ このブラウザ用をダウンロード',
      extPlayWeb: '🖥️ まずはWeb版で遊ぶ',
      extDetected: '検出したブラウザ',
      extDetectTip: 'クリックで対応するパッケージを直接ダウンロード',
      extDlBtn: '{b} 版をダウンロード',
      extDl: 'ダウンロード',
      extSrcOnly: 'ソースのみ',
      extFive: '🧩 5つのブラウザ版',
      extInstall: '📦 インストール方法',
      extFit: '✓ あなた向け',
      extMvXcode: 'Xcode プロジェクト',

      extHChrome: 'Chromium 系。開発者モードで「パッケージ化されていない拡張機能」として読み込み',
      extHEdge: 'Chrome と同じエンジン。edge://extensions で読み込み',
      extHOpera: 'opera://extensions で展開済み拡張を読み込み',
      extHFirefox: 'about:debugging で一時的に読み込むか、AMO で署名',
      extHSafari: '自分の Mac 専用：Xcode で署名、7 日で失効',
      extSafariWarn: '他の人はインストールできません。配布は Chrome 版で',

      extS1Lead: 'zip をダウンロード → 消さないフォルダに解凍 → 拡張機能の管理ページを開く：',
      extS1Tail: '→ 右上の「デベロッパーモード」を入 → 「パッケージ化されていない拡張機能を読み込む」→ そのフォルダを選ぶ。フォルダを消すと拡張も消えます。',
      extS2Lead: 'xpi をダウンロード → アドレスバーに：',
      extS2Tail: '→「一時的なアドオンを読み込む」→ xpi を選ぶ。再起動のたびにやり直しが必要で、常用するなら AMO で署名してください。',
      extS3Lead: 'Xcode プロジェクトをダウンロード → 解凍後 safari-proj/ と safari/ を同じ階層に置く（プロジェクトは safari/ 内のファイルを相対パスで参照するため、動かすとビルドできません）→ safari-proj/SnakeOnline Float/SnakeOnline Float.xcodeproj を Xcode で開く → Signing & Capabilities で自分のチームを選ぶ → 一度 Run',
      extS3Tail: '→ Safari の「設定 → 機能拡張」で有効化。無料の Apple ID でも署名でき、証明書は 7 日で切れるので再実行してください。',

      extNoteTitle: '💡 補足',
      extNote1: '互換レイヤーを内蔵しているので、1つのパッケージで5ブラウザすべてに対応。実行時にブラウザを判定し、PC / モバイル版を自動で選びます。パネルのタイトルに現在のブラウザ名が出ます。',
      extNote2: '一部のサイトは iframe の許可リストを固定しているため、パネルが真っ白になります。その場合はタイトルバーの ⧉ で新しいタブで遊んでください。',
      extBack: 'ダウンロード一覧へ戻る'
    },

    'ko': {
      extH1: '플로팅 확장',
      extSub: '한 번 설치하면 어느 페이지든 오른쪽 아래 작은 창에서 플레이 · PC / 모바일 버전 자동 선택',
      extDlMine: '⬇️ 내 브라우저용 다운로드',
      extPlayWeb: '🖥️ 먼저 웹 버전으로 플레이',
      extDetected: '감지된 브라우저',
      extDetectTip: '한 번 누르면 해당 설치 파일을 바로 받습니다',
      extDlBtn: '{b} 버전 다운로드',
      extDl: '다운로드',
      extSrcOnly: '소스만',
      extFive: '🧩 다섯 가지 브라우저 버전',
      extInstall: '📦 설치 방법',
      extFit: '✓ 내 브라우저',
      extMvXcode: 'Xcode 프로젝트',

      extHChrome: 'Chromium 기반, 개발자 모드에서 압축 해제된 확장 로드',
      extHEdge: 'Chrome과 같은 엔진, edge://extensions 에서 로드',
      extHOpera: 'opera://extensions 에서 압축 해제된 확장 로드',
      extHFirefox: 'about:debugging 으로 임시 로드하거나 AMO 서명',
      extHSafari: '내 Mac 전용: Xcode 서명, 7일 후 만료',
      extSafariWarn: '다른 사람은 설치할 수 없습니다. 공유는 Chrome 버전으로',

      extS1Lead: 'zip 다운로드 → 지우지 않을 폴더에 압축 해제 → 확장 관리 페이지 열기:',
      extS1Tail: '→ 오른쪽 위 "개발자 모드" 켜기 → "압축 해제된 확장 프로그램을 로드" → 그 폴더 선택. 폴더를 지우면 확장도 사라집니다.',
      extS2Lead: 'xpi 다운로드 → 주소창에 입력:',
      extS2Tail: '→ "임시 부가 기능 로드" → 그 xpi 선택. 임시 로드는 재시작할 때마다 다시 해야 하고, 오래 쓰려면 AMO 서명이 필요합니다.',
      extS3Lead: 'Xcode 프로젝트 다운로드 → 압축을 풀고 safari-proj/ 와 safari/ 를 같은 위치에 두세요(프로젝트가 safari/ 안의 파일을 상대 경로로 참조하므로 옮기면 빌드가 깨집니다) → safari-proj/SnakeOnline Float/SnakeOnline Float.xcodeproj 열기 → Signing & Capabilities 에서 팀 선택 → 한 번 Run',
      extS3Tail: '→ Safari "설정 → 확장 프로그램"에서 켜면 됩니다. 무료 Apple ID로도 서명되며 인증서는 7일 후 만료되니 다시 실행하세요.',

      extNoteTitle: '💡 참고',
      extNote1: '호환 계층이 내장되어 있어 하나의 패키지로 다섯 브라우저에서 모두 동작합니다. 실행 시 브라우저를 감지해 PC/모바일 버전을 자동으로 고르고, 패널 제목에 현재 브라우저 이름이 표시됩니다.',
      extNote2: '일부 사이트는 iframe 허용 목록이 고정되어 있어 패널이 비어 보입니다. 그럴 때는 제목 표시줄의 ⧉ 를 눌러 새 탭에서 플레이하세요.',
      extBack: '다운로드 목록으로'
    }
  };

  var T = window.TRANSLATIONS || (window.TRANSLATIONS = {});
  for (var code in L) {
    if (!Object.prototype.hasOwnProperty.call(L, code)) continue;
    var d = T[code] || (T[code] = {});
    for (var k in L[code]) d[k] = L[code][k];
  }
})();
