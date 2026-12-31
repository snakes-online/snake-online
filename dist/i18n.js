'use strict';
/*
 * 多人联机贪吃蛇 · 多语言（纯脚本，无模块、无构建）
 * 对外暴露：LANG_LIST / TRANSLATIONS / setLang / getLang / t / applyI18n
 *
 * 为了文件体积可控，各语言先用「定长数组」写，再按 KEYS 顺序组装成
 * TRANSLATIONS['xx'] = { key: '文案' }。数组顺序必须与 KEYS 完全一致。
 */
(function(global){
  var LANG_LIST = [
    { code:'en',    name:'English' },
    { code:'en-GB', name:'English (UK)' },
    { code:'uk',    name:'Українська' },
    { code:'cs',    name:'Čeština' },
    { code:'zh-CN', name:'简体中文' },
    { code:'zh-TW', name:'繁体中文' },
    { code:'hu',    name:'Magyar' },
    { code:'es',    name:'Español' },
    { code:'fa',    name:'فارسی' },
    { code:'fr',    name:'Français' },
    { code:'de',    name:'Deutsch' },
    { code:'pl',    name:'Polski' },
    { code:'id',    name:'Indonesian' },
    { code:'fi',    name:'Suomi' },
    { code:'ml',    name:'മലയാളം' },
    { code:'ja',    name:'日本語' },
    { code:'nl',    name:'Nederlands' },
    { code:'it',    name:'Italiano' },
    { code:'ru',    name:'Русский' },
    { code:'pt-PT', name:'Português (Portugal)' },
    { code:'pt-BR', name:'Português (Brasil)' },
    { code:'eo',    name:'Esperanto' },
    { code:'ko',    name:'한국어' },
    { code:'ar',    name:'العربي' },
    { code:'vi',    name:'Tiếng Việt' },
    { code:'da',    name:'Dansk' },
    { code:'el',    name:'Ελληνικά' },
    { code:'tr',    name:'Türkçe' },
    { code:'no',    name:'Norsk' },
    { code:'ro',    name:'Română' },
    { code:'ka',    name:'ქართული' },
    { code:'af',    name:'Afrikaans' },
    { code:'sq',    name:'Shqip' },
    { code:'am',    name:'አማርኛ' },
    { code:'az',    name:'Azərbaycan' },
    { code:'be',    name:'Беларуская' },
    { code:'bn',    name:'বাংলা' },
    { code:'bs',    name:'Bosanski' },
    { code:'bg',    name:'Български' },
    { code:'ca',    name:'Català' },
    { code:'cy',    name:'Cymraeg' },
    { code:'et',    name:'Eesti' },
    { code:'eu',    name:'Euskara' },
    { code:'ga',    name:'Gaeilge' },
    { code:'gl',    name:'Galego' },
    { code:'hr',    name:'Hrvatski' },
    { code:'is',    name:'Íslenska' },
    { code:'he',    name:'עברית' },
    { code:'hi',    name:'हिन्दी' },
    { code:'hy',    name:'Հայերեն' },
    { code:'km',    name:'ខ្មែរ' },
    { code:'kk',    name:'Қазақша' },
    { code:'ky',    name:'Кыргызча' },
    { code:'lo',    name:'ລາວ' },
    { code:'lt',    name:'Lietuvių' },
    { code:'lv',    name:'Latviešu' },
    { code:'mk',    name:'Македонски' },
    { code:'mt',    name:'Malti' },
    { code:'mn',    name:'Монгол' },
    { code:'my',    name:'မြန်မာ' },
    { code:'ne',    name:'नेपाली' },
    { code:'nb',    name:'Norsk bokmål' },
    { code:'nn',    name:'Norsk nynorsk' },
    { code:'uz',    name:'Oʻzbekcha' },
    { code:'pa',    name:'ਪੰਜਾਬੀ' },
    { code:'sr',    name:'Српски' },
    { code:'si',    name:'සිංහල' },
    { code:'sk',    name:'Slovenčina' },
    { code:'sl',    name:'Slovenščina' },
    { code:'sv',    name:'Svenska' },
    { code:'sw',    name:'Kiswahili' },
    { code:'ta',    name:'தமிழ்' },
    { code:'te',    name:'తెలుగు' },
    { code:'th',    name:'ไทย' },
    { code:'ur',    name:'اردو' }
  ];

  // 从右往左书写的语言
  var RTL = { ar:1, fa:1, he:1, ur:1 };

  // 文案 key（顺序即各语言数组的顺序，每 10 个一组方便核对）
  var KEYS = [
    'appTitle','authSub','login','register','username','password','email','code6','sendCode','noMailTip',
    'captchaPh','refreshImg','captchaAlt','foot1','foot2','guest','best','logout','deleteAccount','roomList',
    'refresh','createRoom','roomName','passOptional','createJoin','solo','lobbyChat','chatPh','friends','allPlayers',
    'searchPh','rank','scoreZero','onlineZero','pingDash','enterPrefix','slow','normal','fast','ultra',
    'enterRoom','died','roundScore','respawn','members','leaveRoom','roomChat','roomChatPh','settings','dm',
    'close','dmPh','send','roomPwdPrompt','needRoomName','roomPwdTag','roomMeta','noRooms','friendWants','nowFriends',
    'friendMsg','accept','reject','chat','requested','addFriend','noFriends','noSearch','noPlayers','reqSent',
    'reqFail','loading','loadFail','noHistory','me','meSuffix','reconnecting','roomFull','errEmail','errEmailFormat',
    'errEmailRequired','sending','sendFailed','codeSent','seconds','resend','errCodeNet','errNeedCode','errNeedCaptcha','opFailed',
    'regLoginFailed','networkError','confirmDelete','promptPwd','deleted','deleteFailed','deleteNet','noLandscape','score','online',
    'ping','dlTitle','dlHead','dlSub','dlPlayWeb','dlPlayMobile','dlSecDesktop','dlSecMobile','dlSecScratch','dlDownload','dlMacMeta','dlWinMeta','dlLinuxMeta','dlAndroidMeta','dlIosName','dlIosMeta','dlSb3Name','dlSb3Meta','dlTipsTitle','dlTip1','dlTip2','dlTip3','dlTip4','dlTip5','dlFooter'
  ];

  var RAW = {
    'en': [
      '🐍 Multiplayer Snake','Sign up → Lobby → Create or join a room','Log in','Sign up','Username','Password (4-32 chars)','Email (required to sign up)','6-digit code','Send code','Type the 4 characters in the picture to sign up','4 characters in the picture','New image','verification image','⌨️ Desktop: arrows / WASD, Space to respawn','🍎 Eat food to grow. Wall, yourself or another snake = game over','Guest','Best {n}','Log out','Delete account','🏠 Rooms','Refresh','➕ Create room','Room name','Password (optional)','Create & join','🤖 Solo (vs Doubao)','💬 Lobby chat','Say something...','👥 Friends','🌐 All players','Search players...','🏆 Leaderboard','Score 0','Online 0','Ping -','Enter: ','Slow','Normal','Fast','Turbo','Enter room','You died 💀','Score this round:','Respawn','👥 Players','Leave room','💬 Room chat','Chat (Enter to send)','⚙️ Settings','Private chat','Close','Message (Enter to send)','Send','Room password:','Enter a room name first','🔒 Locked','Host {name} · {n}/{max}','No rooms yet. Create one!','🙋 {name} wants to be your friend','🤝 You and {name} are friends now','💬 {name}: {text}','Accept','Reject','Chat','Requested','Add friend','No friends yet. Add one below','No player with that name','No other players yet','Request sent','Request failed','Loading…','Load failed','No messages yet. Say hi!','Me',' (you)','Disconnected, reconnecting…','Room is full','Enter your email first','Email should look like abc@example.com','Email is required to sign up','Sending…','Could not send','Code sent to {email}. If you can’t find it, check your spam folder.','{n}s','Send again','Network error, code not sent','Tap “Send code” then enter the 6 digits','Type the 4 characters from the picture','Something went wrong','Signed up, but login failed','Network error','This deletes your account and scores forever. Sure?','Enter password to confirm:','Account deleted. Thanks for playing!','Delete failed','Network error, not deleted','Auto-rotate not supported, rotate the phone','Score {n}','Online {n}','Ping {n}ms','Snake Online – Multiplayer Battles & Download Center','Snake Online','Multiplayer · Room battles · Leaderboards · Cross-platform clients','🖥️ Play in browser','📱 Play on mobile','📦 Desktop clients','📱 Mobile clients','🧩 Scratch / TurboWarp','Download','Snake Online.app · DMG · Universal Intel/Apple Silicon · Drag to Applications','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','snake-game · DEB package · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (unsigned)','IPA · Self-sign required · Install with Sideloadly / AltStore','🎮 Scratch 3 project file','.sb3 · Open in TurboWarp, click the green flag · Fullscreen web build is always up to date','💡 Tips','The web version needs no download — sign up / log in / rooms / chat / leaderboard','Fullscreen client = built-in TurboWarp + multiplayer extension; enter username and password when prompted','Web client = the full site built in; opens straight to the login screen','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','The iOS IPA is unsigned — sign it yourself with Sideloadly / AltStore / Xcode','🐍 Snake Online · Real-time multiplayer · Supports 50ms ultra mode'
    ],
    'zh-CN': [
      '🐍 多人联机贪吃蛇','注册账号 → 进大厅 → 创建或加入房间','登录','注册','用户名（字母/数字/中文）','密码（4-32 位）','邮箱（注册必填，用于账号追溯）','6 位验证码','发送验证码','照图片里的 4 个字符填写就能注册','图片里的 4 个字符','换一张','图片验证码','⌨️ 电脑：方向键 / WASD 控制，死亡后空格重生','🍎 吃食物变长，撞墙 / 撞自己 / 撞别人 = 失败','游客','最高分 {n}','退出','注销账号','🏠 房间列表','刷新','➕ 创建房间','房间名','密码（可选）','创建并加入','🤖 单人模式（对战豆包）','💬 大厅聊天','说点什么...','👥 好友','🌐 所有玩家','搜索玩家名...','🏆 排行榜','得分 0','在线 0 人','延迟 -','进入：','慢速','标准','快速','超快','进入房间','你挂了 💀','本局得分：','马上重生（空格）','👥 房间成员','离开房间','💬 房间聊天','聊天（按 Enter 发送）','⚙️ 设置','私聊','关闭','发消息（Enter 发送）','发送','输入房间密码：','请先填房间名','🔒 有密码','房主 {name} · {n}/{max} 人','暂无房间，创建一个吧！','🙋 {name} 想加你为好友','🤝 你和 {name} 成为好友了','💬 {name}：{text}','同意','拒绝','聊天','已申请','加好友','还没有好友，去下面「所有玩家」里加一个吧','没搜到这个名字','除了你还没有别的玩家','申请已发送','申请失败','加载中…','加载失败','还没聊过，打个招呼吧','我','（你）','连接断开，正在重连…','房间已满','先填邮箱','邮箱格式不对，要像 abc@example.com 这样','注册要填邮箱（用于账号追溯）','发送中…','发送失败','验证码已发到 {email}，如果没有找到，请检查你的垃圾邮箱','{n} 秒','重新发送','网络错误，验证码没发出去','先点「发送验证码」，再把收到的 6 位数字填上','照图片填一下 4 个字符','操作失败','注册后登录失败','网络错误','注销账号会永久删除账号和排行榜成绩，确定吗？','输入密码确认注销：','账号已注销，感谢游玩','注销失败','网络错误，注销失败','不支持自动横屏，请手动旋转手机','得分 {n}','在线 {n} 人','延迟 {n}ms','联机贪吃蛇 - 多人在线对战 · 下载中心','联机贪吃蛇','多人联机 · 房间对战 · 排行榜 · 跨平台客户端','🖥️ 网页版立即玩','📱 手机版立即玩','📦 桌面客户端','📱 手机客户端','🧩 Scratch / TurboWarp','下载','Snake Online.app · DMG · Intel/Apple Silicon 通用 · 拖到「应用程序」安装','Setup.exe · 32/64 位通用 · 非 XP 用 WebView2 · XP 用浏览器','snake-game · DEB 包 · Debian / Ubuntu / 深度','com.snake.game · APK · Android 5.0+','🍎 iOS（未签名）','IPA · 需自行签名 · 用 Sideloadly / AltStore 安装','🎮 Scratch 3 工程文件','.sb3 · 导入 TurboWarp 点绿旗即玩 · 全屏打开最新网页版，永不落伍','💡 使用提示','网页版无需下载，打开即玩，支持账号注册 / 登录 / 房间系统 / 聊天 / 排行榜','全屏版客户端 = 内置 TurboWarp + 联机扩展，启动后按积木提示输入用户名和密码','网页版客户端 = 内置完整网页，打开就是登录界面','Windows XP 用浏览器 · Windows 7 及以上用 WebView2 · 32 位与 64 位 · Intel/AMD 与 ARM 通用','iOS IPA 未签名，需要通过 Sideloadly / AltStore / Xcode 自签安装','🐍 联机贪吃蛇 · 多人实时对战 · 支持 50ms 超快模式'
    ],
    'zh-TW': [
      '🐍 多人連線貪吃蛇','註冊帳號 → 進大廳 → 建立或加入房間','登入','註冊','使用者名稱（字母/數字/中文）','密碼（4-32 位）','電子郵件（註冊必填，用於帳號追溯）','6 位驗證碼','傳送驗證碼','照圖片裡的 4 個字元填寫就能註冊','圖片裡的 4 個字元','換一張','圖片驗證碼','⌨️ 電腦：方向鍵 / WASD 控制，死亡後按空白鍵重生','🍎 吃食物變長，撞牆 / 撞自己 / 撞別人 = 失敗','訪客','最高分 {n}','登出','刪除帳號','🏠 房間列表','重新整理','➕ 建立房間','房間名稱','密碼（選填）','建立並加入','🤖 單人模式（對戰豆包）','💬 大廳聊天','說點什麼...','👥 好友','🌐 所有玩家','搜尋玩家名稱...','🏆 排行榜','得分 0','線上 0 人','延遲 -','進入：','慢速','標準','快速','超快','進入房間','你掛了 💀','本局得分：','馬上重生（空白鍵）','👥 房間成員','離開房間','💬 房間聊天','聊天（按 Enter 送出）','⚙️ 設定','私聊','關閉','發送訊息（Enter 送出）','傳送','輸入房間密碼：','請先填房間名稱','🔒 有密碼','房主 {name} · {n}/{max} 人','暫無房間，建立一個吧！','🙋 {name} 想加你為好友','🤝 你和 {name} 成為好友了','💬 {name}：{text}','同意','拒絕','聊天','已申請','加好友','還沒有好友，去下面「所有玩家」裡加一個吧','沒搜到這個名字','除了你還沒有別的玩家','申請已送出','申請失敗','載入中…','載入失敗','還沒聊過，打個招呼吧','我','（你）','連線中斷，正在重新連線…','房間已滿','先填電子郵件','電子郵件格式不對，要像 abc@example.com 這樣','註冊要填電子郵件（用於帳號追溯）','傳送中…','傳送失敗','驗證碼已寄到 {email}，如果沒有找到，請檢查你的垃圾郵件匣','{n} 秒','重新傳送','網路錯誤，驗證碼沒寄出','先點「傳送驗證碼」，再把收到的 6 位數字填上','照圖片填一下 4 個字元','操作失敗','註冊後登入失敗','網路錯誤','刪除帳號會永久刪除帳號和排行榜成績，確定嗎？','輸入密碼確認刪除：','帳號已刪除，感謝遊玩','刪除失敗','網路錯誤，刪除失敗','不支援自動橫屏，請手動旋轉手機','得分 {n}','線上 {n} 人','延遲 {n}ms','聯機貪吃蛇 - 多人線上對戰 · 下載中心','聯機貪吃蛇','多人聯機 · 房間對戰 · 排行榜 · 跨平台客戶端','🖥️ 網頁版立即玩','📱 手機版立即玩','📦 桌面客戶端','📱 手機客戶端','🧩 Scratch / TurboWarp','下載','Snake Online.app · DMG · Intel/Apple Silicon 通用 · 拖到「應用程式」安裝','Setup.exe · 32/64 位元通用 · ARM/AMD 通用 · 無需 WebView2','snake-game · DEB 套件 · Debian / Ubuntu / 深度','com.snake.game · APK · Android 5.0+','🍎 iOS（未簽名）','IPA · 需自行簽名 · 用 Sideloadly / AltStore 安裝','🎮 Scratch 3 專案檔','.sb3 · 匯入 TurboWarp 點綠旗即玩 · 全螢幕開啟最新網頁版，永不過時','💡 使用提示','網頁版無需下載，開啟即玩，支援帳號註冊 / 登入 / 房間系統 / 聊天 / 排行榜','全螢幕版客戶端 = 內建 TurboWarp + 聯機擴充，啟動後依積木提示輸入使用者名稱和密碼','網頁版客戶端 = 內建完整網頁，開啟就是登入畫面','支援 Windows XP / 7 / 8 / 10 / 11 · 32 位元與 64 位元 · Intel/AMD 與 ARM 通用','iOS IPA 未簽名，需透過 Sideloadly / AltStore / Xcode 自簽安裝','🐍 聯機貪吃蛇 · 多人即時對戰 · 支援 50ms 超快模式'
    ],
    'uk': [
      '🐍 Багатокористувацька змійка','Реєстрація → Лобі → Створи або приєднайся до кімнати','Увійти','Реєстрація','Ім’я користувача','Пароль (4-32 символи)','Ел. пошта (потрібна для реєстрації)','6-значний код','Надіслати код','Введи 4 символи з картинки, щоб зареєструватися','4 символи з картинки','Інша картинка','картинка-капча','⌨️ Комп’ютер: стрілки / WASD, пробіл — відродження','🍎 Їж їжу, щоб рости. Стіна, своє тіло чи інша змійка = кінець','Гість','Рекорд {n}','Вийти','Видалити акаунт','🏠 Кімнати','Оновити','➕ Створити кімнату','Назва кімнати','Пароль (необов’язково)','Створити й увійти','🤖 Соло (проти Дубао)','💬 Чат лобі','Напиши щось...','👥 Друзі','🌐 Усі гравці','Пошук гравців...','🏆 Рейтинг','Очки 0','Онлайн 0','Пінг -','Вхід: ','Повільно','Звичайно','Швидко','Дуже швидко','Увійти в кімнату','Ти загинув 💀','Очки за гру:','Відродитися','👥 Гравці','Вийти з кімнати','💬 Чат кімнати','Чат (Enter — надіслати)','⚙️ Налаштування','Особистий чат','Закрити','Повідомлення (Enter — надіслати)','Надіслати','Пароль кімнати:','Спочатку введи назву кімнати','🔒 З паролем','Власник {name} · {n}/{max}','Кімнат ще немає. Створи одну!','🙋 {name} хоче додати тебе в друзі','🤝 Тепер ви з {name} друзі','💬 {name}: {text}','Прийняти','Відхилити','Чат','Запит надіслано','Додати друга','Друзів ще немає. Додай когось нижче','Гравця з таким ім’ям не знайдено','Інших гравців ще немає','Запит надіслано','Запит не вдався','Завантаження…','Не вдалося завантажити','Повідомлень ще немає. Привітайся!','Я',' (ти)','З’єднання втрачено, підключаємося…','Кімната заповнена','Спочатку введи ел. пошту','Пошта має бути як abc@example.com','Для реєстрації потрібна пошта','Надсилаємо…','Не вдалося надіслати','Код надіслано на {email} (перевір спам)','{n} с','Надіслати ще','Помилка мережі, код не надіслано','Натисни «Надіслати код» і введи 6 цифр','Введи 4 символи з картинки','Щось пішло не так','Реєстрація успішна, але вхід не вдався','Помилка мережі','Акаунт і результати буде видалено назавжди. Точно?','Введи пароль для підтвердження:','Акаунт видалено. Дякуємо за гру!','Не вдалося видалити','Помилка мережі, не видалено','Автоповорот не підтримується, поверни телефон','Очки {n}','Онлайн {n}','Пінг {n}мс','Snake Online – багатокористувацькі битви та центр завантажень','Змія онлайн','Багатокористувацька гра · Кімнатні битви · Таблиці лідерів · Кросплатформні клієнти','🖥️ Грайте в браузері','📱 Грайте на мобільному пристрої','📦 Настільні клієнти','📱 Мобільні клієнти','🧩 Скретч / TurboWarp','Завантажити','Snake Online.app · Інсталятор DMG · Власне вікно WKWebView','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','snake-game · Пакет DEB · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (без підпису)','IPA · Потрібен самостійний підпис · Встановити за допомогою Sideloadly / AltStore','🎮 Файл проекту Scratch 3','.sb3 · Відкрийте в TurboWarp, клацніть зелений прапорець · Повноекранна веб-версія завжди актуальна','💡 Поради','Веб-версію не потрібно завантажувати — зареєструйтесь / увійдіть / кімнати / чат / таблицю лідерів','Повноекранний клієнт = вбудований TurboWarp + розширення для мультиплеєра; введіть ім’я користувача та пароль, коли буде запропоновано','Веб-клієнт = повний вбудований сайт; відкривається прямо на екран входу','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','IPA для iOS непідписаний — підпишіть його самостійно за допомогою Sideloadly / AltStore / Xcode','🐍 Snake Online · Багатокористувацька гра в реальному часі · Підтримує ультрарежим 50 мс'
    ],
    'cs': [
      '🐍 Multiplayer had','Registrace → Lobby → Vytvoř nebo se připoj k místnosti','Přihlásit se','Registrovat se','Uživatelské jméno','Heslo (4-32 znaků)','E-mail (povinný pro registraci)','6místný kód','Poslat kód','Napiš 4 znaky z obrázku a můžeš se registrovat','4 znaky z obrázku','Jiný obrázek','obrázek s kódem','⌨️ Počítač: šipky / WASD, mezerník = znovuzrození','🍎 Jez jídlo a rostl. Zeď, ty sám nebo jiný had = konec','Host','Nejlepší {n}','Odhlásit','Smazat účet','🏠 Místnosti','Obnovit','➕ Vytvořit místnost','Název místnosti','Heslo (nepovinné)','Vytvořit a připojit','🤖 Sólo (proti Doubao)','💬 Chat v lobby','Napiš něco...','👥 Přátelé','🌐 Všichni hráči','Hledat hráče...','🏆 Žebříček','Skóre 0','Online 0','Ping -','Vstup: ','Pomalu','Normálně','Rychle','Turbo','Vstoupit do místnosti','Zemřel jsi 💀','Skóre této hry:','Znovuzrození','👥 Hráči','Opustit místnost','💬 Chat místnosti','Chat (Enter odešle)','⚙️ Nastavení','Soukromý chat','Zavřít','Zpráva (Enter odešle)','Poslat','Heslo místnosti:','Nejdřív zadej název místnosti','🔒 Zamčeno','Hostitel {name} · {n}/{max}','Zatím žádné místnosti. Vytvoř jednu!','🙋 {name} si tě chce přidat mezi přátele','🤝 Ty a {name} jste teď přátelé','💬 {name}: {text}','Přijmout','Odmítnout','Chat','Odesláno','Přidat přítele','Zatím žádní přátelé. Přidej si někoho níže','Hráč s tímto jménem není','Zatím žádní další hráči','Žádost odeslána','Žádost selhala','Načítání…','Načtení selhalo','Zatím žádné zprávy. Pozdrav!','Já',' (ty)','Odpojeno, připojuji znovu…','Místnost je plná','Nejdřív vyplň e-mail','E-mail má vypadat jako abc@example.com','Pro registraci je potřeba e-mail','Odesílám…','Nepodařilo se odeslat','Kód poslán na {email} (zkontroluj spam)','{n} s','Poslat znovu','Chyba sítě, kód neodeslán','Klikni na „Poslat kód“ a vlož 6 číslic','Napiš 4 znaky z obrázku','Něco se pokazilo','Registrace prošla, ale přihlášení selhalo','Chyba sítě','Účet i skóre se smažou navždy. Jsi si jistý?','Zadej heslo pro potvrzení:','Účet smazán. Díky za hru!','Smazání selhalo','Chyba sítě, nesmazáno','Automatické otočení není podporováno, otoč telefon','Skóre {n}','Online {n}','Ping {n} ms','Snake Online – Bitvy pro více hráčů a centrum stahování','Snake Online','Multiplayer · Bitvy v místnostech · Žebříčky · Klienti napříč platformami','🖥️ Hrajte v prohlížeči','📱 Hrajte na mobilu','📦 Desktopové klienty','📱 Mobilní klienti','🧩 Scratch / TurboWarp','Stáhnout','Snake Online.app · Instalační program DMG · Nativní okno WKWebView','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','snake-game · DEB balíček · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (nepodepsané)','IPA · Vyžaduje se vlastní podpis · Instalujte pomocí Sideloadly / AltStore','🎮 Soubor projektu Scratch 3','.sb3 · Otevřít v TurboWarpu, kliknout na zelenou vlajku · Celoobrazovkové webové sestavení je vždy aktuální','💡 Tipy','Webová verze nepotřebuje stahování — zaregistrujte se / přihlaste se / místnosti / chat / žebříček','Celoobrazovkový klient = vestavěný TurboWarp + rozšíření pro více hráčů; po zobrazení výzvy zadejte uživatelské jméno a heslo','Webový klient = vestavěný celý web; otevře se přímo na přihlašovací obrazovce','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','iOS IPA je nepodepsaný – podepište jej sami pomocí Sideloadly / AltStore / Xcode','🐍 Snake Online · Multiplayer v reálném čase · Podporuje 50ms ultra režim'
    ],
    'hu': [
      '🐍 Többjátékos kígyó','Regisztrálj → Lobby → Hozz létre vagy lépj be szobába','Bejelentkezés','Regisztráció','Felhasználónév','Jelszó (4-32 karakter)','E-mail (regisztrációhoz kötelező)','6 jegyű kód','Kód küldése','Írd be a képen látható 4 karaktert a regisztrációhoz','4 karakter a képen','Másik kép','captcha kép','⌨️ Számítógép: nyilak / WASD, szóköz = újjászületés','🍎 Egyél, hogy nőj. Fal, magad vagy más kígyó = vége','Vendég','Rekord {n}','Kilépés','Fiók törlése','🏠 Szobák','Frissítés','➕ Szoba létrehozása','Szobanév','Jelszó (nem kötelező)','Létrehozás és belépés','🤖 Egyedül (Doubao ellen)','💬 Lobby csevegés','Írj valamit...','👥 Barátok','🌐 Minden játékos','Játékos keresése...','🏆 Ranglista','Pont 0','Online 0','Ping -','Belépés: ','Lassú','Normál','Gyors','Turbo','Belépés a szobába','Meghaltál 💀','Pont ebben a körben:','Újjászületés','👥 Játékosok','Kilépés a szobából','💬 Szoba csevegés','Csevegés (Enter küld)','⚙️ Beállítások','Privát csevegés','Bezárás','Üzenet (Enter küld)','Küldés','Szoba jelszava:','Előbb add meg a szoba nevét','🔒 Jelszavas','Házigazda {name} · {n}/{max}','Még nincs szoba. Hozz létre egyet!','🙋 {name} barátkozni szeretne veled','🤝 Te és {name} most barátok vagytok','💬 {name}: {text}','Elfogad','Elutasít','Csevegés','Elküldve','Barát hozzáadása','Még nincs barátod. Adj hozzá valakit lent','Nincs ilyen nevű játékos','Még nincs más játékos','Kérés elküldve','A kérés nem sikerült','Betöltés…','A betöltés nem sikerült','Még nincs üzenet. Köszönj!','Én',' (te)','Kapcsolat megszakadt, újracsatlakozás…','A szoba tele van','Előbb add meg az e-mailt','Az e-mail legyen ilyen: abc@example.com','Regisztrációhoz e-mail kell','Küldés…','Nem sikerült elküldeni','Kód elküldve ide: {email} (nézd a spamet is)','{n} mp','Újraküldés','Hálózati hiba, a kód nem ment el','Nyomd meg a „Kód küldése” gombot, majd írd be a 6 számot','Írd be a kép 4 karakterét','Valami hiba történt','Sikerült a regisztráció, de a belépés nem','Hálózati hiba','A fiók és a pontok véglegesen törlődnek. Biztos?','Add meg a jelszót megerősítéshez:','Fiók törölve. Kösz a játékot!','A törlés nem sikerült','Hálózati hiba, nem törlődött','Az automatikus forgatás nem támogatott, fordítsd el a telefont','Pont {n}','Online {n}','Ping {n} ms','Snake Online – Többjátékos csaták és letöltőközpont','Snake Online','Többjátékos · Szobacsaták · Ranglista · Platformok közötti kliensek','🖥️ Játssz a böngészőben','📱 Játssz mobilon','📦 Asztali kliensek','📱 Mobil kliensek','🧩 Scratch / TurboWarp','Letöltés','Snake Online.app · DMG telepítő · Natív WKWebView ablak','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','snake-game · DEB csomag · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (aláírás nélküli)','IPA · Önaláírás szükséges · Telepítés a Sideloadly / AltStore segítségével','🎮 Scratch 3 projektfájl','.sb3 · Nyissa meg a TurboWarp alkalmazásban, kattintson a zöld zászlóra · A teljes képernyős webépítés mindig naprakész','💡 Tippek','A webes verziót nem kell letölteni - regisztrálj / jelentkezz be / szobák / csevegés / ranglista','Teljes képernyős kliens = beépített TurboWarp + többjátékos bővítmény; írja be a felhasználónevet és a jelszót, amikor a rendszer kéri','Web kliens = a teljes beépített webhely; közvetlenül a bejelentkezési képernyőre nyílik meg','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','Az iOS IPA aláírás nélküli – írja alá saját maga a Sideloadly / AltStore / Xcode segítségével','🐍 Snake Online · Valós idejű többjátékos · Támogatja az 50 ms ultra módot'
    ],
    'es': [
      '🐍 Serpiente multijugador','Regístrate → Sala → Crea o únete a una partida','Entrar','Registrarse','Usuario','Contraseña (4-32 caracteres)','Correo (obligatorio para registrarse)','Código de 6 dígitos','Enviar código','Escribe los 4 caracteres de la imagen para registrarte','4 caracteres de la imagen','Otra imagen','imagen de verificación','⌨️ Ordenador: flechas / WASD, espacio para renacer','🍎 Come para crecer. Muro, tú mismo u otra serpiente = fin','Invitado','Récord {n}','Salir','Borrar cuenta','🏠 Salas','Actualizar','➕ Crear sala','Nombre de la sala','Contraseña (opcional)','Crear y unirse','🤖 Solo (contra Doubao)','💬 Chat de la sala','Di algo...','👥 Amigos','🌐 Todos los jugadores','Buscar jugadores...','🏆 Clasificación','Puntos 0','En línea 0','Ping -','Entrar: ','Lenta','Normal','Rápida','Turbo','Entrar a la sala','Has muerto 💀','Puntos de esta ronda:','Renacer','👥 Jugadores','Salir de la sala','💬 Chat de la sala','Chat (Enter para enviar)','⚙️ Ajustes','Chat privado','Cerrar','Mensaje (Enter para enviar)','Enviar','Contraseña de la sala:','Escribe el nombre de la sala primero','🔒 Con contraseña','Dueño {name} · {n}/{max}','Aún no hay salas. ¡Crea una!','🙋 {name} quiere ser tu amigo','🤝 Tú y {name} ya sois amigos','💬 {name}: {text}','Aceptar','Rechazar','Chat','Solicitado','Añadir amigo','Aún no tienes amigos. Añade uno abajo','No hay ningún jugador con ese nombre','Aún no hay otros jugadores','Solicitud enviada','Solicitud fallida','Cargando…','Error al cargar','Aún no hay mensajes. ¡Saluda!','Yo',' (tú)','Desconectado, reconectando…','La sala está llena','Escribe tu correo primero','El correo debe ser como abc@example.com','Para registrarte hace falta el correo','Enviando…','No se pudo enviar','Código enviado a {email} (mira el spam)','{n} s','Enviar otra vez','Error de red, código no enviado','Pulsa “Enviar código” y escribe los 6 dígitos','Escribe los 4 caracteres de la imagen','Algo salió mal','El registro funcionó, pero el acceso falló','Error de red','Se borrarán la cuenta y los puntos para siempre. ¿Seguro?','Escribe la contraseña para confirmar:','Cuenta borrada. ¡Gracias por jugar!','No se pudo borrar','Error de red, no se borró','Giro automático no compatible, gira el móvil','Puntos {n}','En línea {n}','Ping {n} ms','Snake Online: batallas multijugador y centro de descargas','Snake Online','Multijugador · salas · clasificación · multijugador multiplataforma','🖥️ Jugar en el navegador','📱 Jugar en móvil','📦 Clientes de escritorio','📱 Clientes móviles','🧩 Scratch / TurboWarp','Descargar','Snake Online.app · instalador DMG · ventana nativa WKWebView','Setup.exe · 32/64 bits · ARM/AMD universal · Sin WebView2','snake-game · paquete DEB · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (sin firmar)','IPA · firma propia · instalar con Sideloadly / AltStore','🎮 Archivo de proyecto Scratch 3','.sb3 · ábrelo en TurboWarp y pulsa la bandera verde · la versión web siempre al día','💡 Consejos','La versión web no requiere descarga: registro, inicio de sesión, salas, chat y clasificación','El cliente a pantalla completa incluye TurboWarp y la extensión multijugador; introduzca usuario y contraseña','Cliente web = el sitio completo integrado; abre la pantalla de inicio de sesión','Compatible con Windows XP / 7 / 8 / 10 / 11 · 32/64 bits · Intel/AMD y ARM','El IPA de iOS no está firmado; fírmalo con Sideloadly / AltStore / Xcode','🐍 Snake Online · multijugador en tiempo real · modo ultra de 50 ms'
    ],
    'fa': [
      '🐍 مار چندنفره','ثبت‌نام → سالن → ساخت یا ورود به اتاق','ورود','ثبت‌نام','نام کاربری','رمز عبور (۴ تا ۳۲ نویسه)','ایمیل (برای ثبت‌نام لازم است)','کد ۶ رقمی','ارسال کد','برای ثبت‌نام ۴ نویسهٔ تصویر را بنویس','۴ نویسهٔ تصویر','تصویر دیگر','تصویر کپچا','⌨️ رایانه: کلیدهای جهت / WASD، فاصله برای تولد دوباره','🍎 غذا بخور تا رشد کنی. دیوار، خودت یا مار دیگر = پایان','مهمان','رکورد {n}','خروج','حذف حساب','🏠 اتاق‌ها','به‌روزرسانی','➕ ساخت اتاق','نام اتاق','رمز (اختیاری)','بساز و وارد شو','🤖 تک‌نفره (با دوبائو)','💬 گفتگوی سالن','چیزی بنویس...','👥 دوستان','🌐 همهٔ بازیکنان','جستجوی بازیکن...','🏆 جدول امتیاز','امتیاز ۰','آنلاین ۰','پینگ -','ورود: ','آهسته','معمولی','سریع','خیلی سریع','ورود به اتاق','مُردی 💀','امتیاز این دست:','تولد دوباره','👥 بازیکنان','ترک اتاق','💬 گفتگوی اتاق','گفتگو (Enter برای ارسال)','⚙️ تنظیمات','گفتگوی خصوصی','بستن','پیام (Enter برای ارسال)','ارسال','رمز اتاق:','اول نام اتاق را بنویس','🔒 رمزدار','میزبان {name} · {n}/{max}','هنوز اتاقی نیست. یکی بساز!','🙋 {name} می‌خواهد دوستت شود','🤝 تو و {name} دوست شدید','💬 {name}: {text}','قبول','رد','گفتگو','درخواست شد','افزودن دوست','هنوز دوستی نداری. پایین یکی اضافه کن','بازیکنی با این نام نیست','هنوز بازیکن دیگری نیست','درخواست ارسال شد','درخواست ناموفق','در حال بارگذاری…','بارگذاری نشد','هنوز پیامی نیست. سلام کن!','من',' (تو)','قطع شد، در حال اتصال…','اتاق پر است','اول ایمیل را بنویس','ایمیل باید مثل abc@example.com باشد','برای ثبت‌نام ایمیل لازم است','در حال ارسال…','ارسال نشد','کد به {email} ارسال شد (پوشهٔ هرزنامه را هم ببین)','{n} ثانیه','ارسال دوباره','خطای شبکه، کد ارسال نشد','دکمهٔ «ارسال کد» را بزن و ۶ رقم را بنویس','۴ نویسهٔ تصویر را بنویس','مشکلی پیش آمد','ثبت‌نام شد ولی ورود نشد','خطای شبکه','حساب و امتیازها برای همیشه حذف می‌شوند. مطمئنی؟','برای تأیید رمز را بنویس:','حساب حذف شد. ممنون که بازی کردی!','حذف نشد','خطای شبکه، حذف نشد','چرخش خودکار پشتیبانی نمی‌شود، گوشی را بچرخان','امتیاز {n}','آنلاین {n}','پینگ {n} میلی‌ثانیه','Snake Online – نبردهای چند نفره و مرکز دانلود','مار آنلاین','چند نفره · نبردهای اتاقی · تابلوهای امتیازات · مشتریان بین پلتفرمی','🖥️ بازی در مرورگر','📱 بازی در موبایل','📦 مشتریان دسکتاپ','📱 مشتریان موبایل','🧩 خراش / TurboWarp','دانلود کنید','Snake Online.app · نصب کننده DMG · پنجره WKWebView بومی','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','مار بازی · بسته DEB · دبیان / اوبونتو / دیپین','com.snake.game · APK · Android 5.0+','🍎 iOS (بدون امضا)','IPA · امضای خودکار لازم است · نصب با Sideloadly / AltStore','🎮 فایل پروژه Scratch 3','.sb3 · در TurboWarp باز کنید، روی پرچم سبز کلیک کنید · ساخت وب تمام صفحه همیشه به روز است','💡 نکات','نسخه وب نیازی به دانلود ندارد — ثبت نام / ورود به سیستم / اتاق / چت / تابلوی امتیازات','کلاینت تمام صفحه = TurboWarp داخلی + افزونه چند نفره. وقتی از شما خواسته شد نام کاربری و رمز عبور را وارد کنید','سرویس گیرنده وب = سایت کامل ساخته شده است. مستقیماً به صفحه ورود باز می شود','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','IPA iOS بدون امضا است - خودتان آن را با Sideloadly / AltStore / Xcode امضا کنید','🐍 Snake Online · چند نفره بلادرنگ · از حالت اولترا 50 میلی ثانیه پشتیبانی می کند'
    ],
    'fr': [
      '🐍 Serpent multijoueur','Inscris-toi → Salon → Crée ou rejoins une partie','Connexion','Inscription','Nom d’utilisateur','Mot de passe (4-32 caractères)','E-mail (obligatoire pour l’inscription)','Code à 6 chiffres','Envoyer le code','Tape les 4 caractères de l’image pour t’inscrire','4 caractères de l’image','Autre image','image de vérification','⌨️ Ordinateur : flèches / WASD, espace pour renaître','🍎 Mange pour grandir. Mur, toi-même ou un autre serpent = fin','Invité','Record {n}','Déconnexion','Supprimer le compte','🏠 Salons','Actualiser','➕ Créer un salon','Nom du salon','Mot de passe (facultatif)','Créer et rejoindre','🤖 Solo (contre Doubao)','💬 Chat du salon','Dis quelque chose...','👥 Amis','🌐 Tous les joueurs','Chercher des joueurs...','🏆 Classement','Score 0','En ligne 0','Ping -','Entrer : ','Lent','Normal','Rapide','Turbo','Entrer dans le salon','Tu es mort 💀','Score de la partie :','Renaître','👥 Joueurs','Quitter le salon','💬 Chat du salon','Chat (Entrée pour envoyer)','⚙️ Réglages','Discussion privée','Fermer','Message (Entrée pour envoyer)','Envoyer','Mot de passe du salon :','Donne d’abord un nom au salon','🔒 Verrouillé','Hôte {name} · {n}/{max}','Pas encore de salon. Crées-en un !','🙋 {name} veut être ton ami','🤝 Toi et {name} êtes amis','💬 {name} : {text}','Accepter','Refuser','Chat','Demandé','Ajouter un ami','Pas encore d’amis. Ajoutes-en un plus bas','Aucun joueur de ce nom','Pas encore d’autres joueurs','Demande envoyée','Demande échouée','Chargement…','Chargement impossible','Pas encore de messages. Dis bonjour !','Moi',' (toi)','Déconnecté, reconnexion…','Le salon est plein','Mets d’abord ton e-mail','L’e-mail doit ressembler à abc@example.com','L’e-mail est obligatoire pour l’inscription','Envoi…','Envoi impossible','Code envoyé à {email} (regarde les spams)','{n} s','Renvoyer','Erreur réseau, code non envoyé','Clique sur « Envoyer le code » puis tape les 6 chiffres','Tape les 4 caractères de l’image','Un problème est survenu','Inscription réussie mais connexion impossible','Erreur réseau','Ton compte et tes scores seront supprimés pour toujours. Sûr ?','Mot de passe pour confirmer :','Compte supprimé. Merci d’avoir joué !','Suppression impossible','Erreur réseau, rien n’a été supprimé','Rotation auto non prise en charge, tourne le téléphone','Score {n}','En ligne {n}','Ping {n} ms','Snake Online : batailles multijoueur et téléchargements','Snake Online','Multijoueur · salons · classements · multi-plateforme','🖥️ Jouer dans le navigateur','📱 Jouer sur mobile','📦 Clients de bureau','📱 Clients mobiles','🧩 Scratch / TurboWarp','Télécharger','Snake Online.app · installateur DMG · fenêtre native WKWebView','Setup.exe · 32/64 bits · ARM/AMD universel · Sans WebView2','snake-game · paquet DEB · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (non signé)','IPA · auto-signature requise · installer avec Sideloadly / AltStore','🎮 Fichier de projet Scratch 3','.sb3 · ouvrez-le dans TurboWarp et cliquez sur le drapeau vert · la version web toujours à jour','💡 Astuces','La version web ne nécessite aucun téléchargement : inscription, connexion, salons, chat et classement','Le client plein écran intègre TurboWarp et l’extension multijoueur ; saisissez identifiant et mot de passe','Client web = le site complet intégré ; ouvre directement l’écran de connexion','Fonctionne sur Windows XP / 7 / 8 / 10 / 11 · 32/64 bits · Intel/AMD et ARM','L’IPA iOS n’est pas signé : signez-le avec Sideloadly / AltStore / Xcode','🐍 Snake Online · multijoueur temps réel · mode ultra 50 ms'
    ],
    'de': [
      '🐍 Mehrspieler-Schlange','Anmelden → Lobby → Raum erstellen oder beitreten','Einloggen','Registrieren','Benutzername','Passwort (4-32 Zeichen)','E-Mail (für Registrierung nötig)','6-stelliger Code','Code senden','Tippe die 4 Zeichen im Bild ein, um dich anzumelden','4 Zeichen im Bild','Neues Bild','Captcha-Bild','⌨️ Computer: Pfeile / WASD, Leertaste zum Neustart','🍎 Iss, um zu wachsen. Wand, dich selbst oder andere = Ende','Gast','Bestwert {n}','Ausloggen','Konto löschen','🏠 Räume','Aktualisieren','➕ Raum erstellen','Raumname','Passwort (optional)','Erstellen & beitreten','🤖 Solo (gegen Doubao)','💬 Lobby-Chat','Sag etwas...','👥 Freunde','🌐 Alle Spieler','Spieler suchen...','🏆 Rangliste','Punkte 0','Online 0','Ping -','Beitreten: ','Langsam','Normal','Schnell','Turbo','Raum betreten','Du bist tot 💀','Punkte dieser Runde:','Neustart','👥 Spieler','Raum verlassen','💬 Raum-Chat','Chat (Enter zum Senden)','⚙️ Einstellungen','Privatchat','Schließen','Nachricht (Enter zum Senden)','Senden','Raumpasswort:','Gib zuerst einen Raumnamen ein','🔒 Gesperrt','Host {name} · {n}/{max}','Noch keine Räume. Erstelle einen!','🙋 {name} möchte dein Freund sein','🤝 Du und {name} seid jetzt Freunde','💬 {name}: {text}','Annehmen','Ablehnen','Chat','Angefragt','Freund hinzufügen','Noch keine Freunde. Füge unten einen hinzu','Kein Spieler mit diesem Namen','Noch keine anderen Spieler','Anfrage gesendet','Anfrage fehlgeschlagen','Lädt…','Laden fehlgeschlagen','Noch keine Nachrichten. Sag Hallo!','Ich',' (du)','Verbindung weg, verbinde neu…','Der Raum ist voll','Gib zuerst deine E-Mail ein','E-Mail muss wie abc@example.com aussehen','Für die Registrierung ist E-Mail nötig','Senden…','Senden fehlgeschlagen','Code an {email} gesendet (auch Spam prüfen)','{n} s','Erneut senden','Netzwerkfehler, Code nicht gesendet','Klicke auf „Code senden“ und gib die 6 Ziffern ein','Tippe die 4 Zeichen aus dem Bild ein','Etwas ist schiefgelaufen','Registrierung okay, Login fehlgeschlagen','Netzwerkfehler','Konto und Punkte werden für immer gelöscht. Sicher?','Passwort zur Bestätigung:','Konto gelöscht. Danke fürs Spielen!','Löschen fehlgeschlagen','Netzwerkfehler, nichts gelöscht','Auto-Drehen nicht möglich, dreh das Handy','Punkte {n}','Online {n}','Ping {n} ms','Snake Online – Mehrspieler-Duelle & Download-Center','Snake Online','Mehrspieler · Räume · Rangliste · plattformübergreifend','🖥️ Im Browser spielen','📱 Auf dem Handy spielen','📦 Desktop-Clients','📱 Mobile Clients','🧩 Scratch / TurboWarp','Herunterladen','Snake Online.app · DMG-Installer · natives WKWebView-Fenster','Setup.exe · 32/64-Bit · ARM/AMD universell · Kein WebView2','snake-game · DEB-Paket · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (unsigniert)','IPA · Selbstsignierung nötig · Installation via Sideloadly / AltStore','🎮 Scratch-3-Projektdatei','.sb3 · in TurboWarp öffnen und grüne Flagge klicken · Web-Version immer aktuell','💡 Hinweise','Webversion ohne Download: Registrierung, Login, Räume, Chat, Rangliste','Vollbild-Client = integriertes TurboWarp + Multiplayer-Erweiterung; Benutzername und Passwort eingeben','Web-Client = komplette Website integriert; öffnet direkt den Login','Läuft auf Windows XP / 7 / 8 / 10 / 11 · 32/64-Bit · Intel/AMD & ARM','Das iOS-IPA ist unsigniert — mit Sideloadly / AltStore / Xcode selbst signieren','🐍 Snake Online · Echtzeit-Multiplayer · 50-ms-Ultra-Modus'
    ],
    'pl': [
      '🐍 Wąż wieloosobowy','Zarejestruj się → Lobby → Utwórz lub dołącz do pokoju','Zaloguj','Zarejestruj','Nazwa użytkownika','Hasło (4-32 znaki)','E-mail (wymagany do rejestracji)','6-cyfrowy kod','Wyślij kod','Wpisz 4 znaki z obrazka, aby się zarejestrować','4 znaki z obrazka','Inny obrazek','obrazek captcha','⌨️ Komputer: strzałki / WASD, spacja = odrodzenie','🍎 Jedz, aby rosnąć. Ściana, ty lub inny wąż = koniec','Gość','Rekord {n}','Wyloguj','Usuń konto','🏠 Pokoje','Odśwież','➕ Utwórz pokój','Nazwa pokoju','Hasło (opcjonalne)','Utwórz i dołącz','🤖 Solo (z Doubao)','💬 Czat lobby','Napisz coś...','👥 Znajomi','🌐 Wszyscy gracze','Szukaj graczy...','🏆 Ranking','Punkty 0','Online 0','Ping -','Wejście: ','Wolno','Normalnie','Szybko','Turbo','Wejdź do pokoju','Nie żyjesz 💀','Punkty w tej rundzie:','Odrodź się','👥 Gracze','Wyjdź z pokoju','💬 Czat pokoju','Czat (Enter wysyła)','⚙️ Ustawienia','Czat prywatny','Zamknij','Wiadomość (Enter wysyła)','Wyślij','Hasło pokoju:','Najpierw wpisz nazwę pokoju','🔒 Z hasłem','Właściciel {name} · {n}/{max}','Brak pokoi. Utwórz jeden!','🙋 {name} chce zostać twoim znajomym','🤝 Ty i {name} jesteście znajomymi','💬 {name}: {text}','Przyjmij','Odrzuć','Czat','Wysłano','Dodaj znajomego','Brak znajomych. Dodaj kogoś niżej','Nie ma gracza o tej nazwie','Nie ma jeszcze innych graczy','Zaproszenie wysłane','Zaproszenie nieudane','Ładowanie…','Nie udało się wczytać','Brak wiadomości. Przywitaj się!','Ja',' (ty)','Rozłączono, łączę ponownie…','Pokój jest pełny','Najpierw wpisz e-mail','E-mail powinien wyglądać jak abc@example.com','Do rejestracji potrzebny jest e-mail','Wysyłanie…','Nie udało się wysłać','Kod wysłany na {email} (sprawdź spam)','{n} s','Wyślij ponownie','Błąd sieci, kod nie wysłany','Kliknij „Wyślij kod” i wpisz 6 cyfr','Wpisz 4 znaki z obrazka','Coś poszło nie tak','Rejestracja OK, ale logowanie nie','Błąd sieci','Konto i wyniki zostaną usunięte na zawsze. Pewnie?','Wpisz hasło, aby potwierdzić:','Konto usunięte. Dzięki za grę!','Usuwanie nie udało się','Błąd sieci, nie usunięto','Auto-obrót nieobsługiwany, obróć telefon','Punkty {n}','Online {n}','Ping {n} ms','Snake Online – bitwy wieloosobowe i centrum pobierania','Wąż w Internecie','Tryb wieloosobowy · Bitwy w pokojach · Tablice wyników · Klienci wieloplatformowi','🖥️ Graj w przeglądarce','📱 Graj na telefonie komórkowym','📦 Klienci stacjonarni','📱 Klienci mobilni','🧩 Scratch / TurboWarp','Pobierz','Snake Online.app · Instalator DMG · Natywne okno WKWebView','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','gra w węża · Pakiet DEB · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0 lub nowszy','🍎 iOS (bez znaku)','IPA · Wymagany podpis własny · Zainstaluj za pomocą Sideloadly / AltStore','🎮 Plik projektu Scratch 3','.sb3 · Otwórz w TurboWarp, kliknij zieloną flagę · Pełnoekranowa wersja internetowa jest zawsze aktualna','💡 Wskazówki','Wersja internetowa nie wymaga pobierania — zarejestruj się / zaloguj / pokoje / czat / tabela wyników','Klient pełnoekranowy = wbudowany TurboWarp + rozszerzenie dla wielu graczy; po wyświetleniu monitu wprowadź nazwę użytkownika i hasło','Klient sieciowy = wbudowana pełna witryna; otwiera się bezpośrednio do ekranu logowania','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','iOS IPA jest niepodpisany — podpisz go samodzielnie za pomocą Sideloadly/AltStore/Xcode','🐍 Snake Online · Tryb dla wielu graczy w czasie rzeczywistym · Obsługuje tryb ultra 50 ms'
    ],
    'id': [
      '🐍 Ular Multiplayer','Daftar → Lobi → Buat atau gabung ruang','Masuk','Daftar','Nama pengguna','Kata sandi (4-32 karakter)','Email (wajib saat daftar)','Kode 6 digit','Kirim kode','Ketik 4 karakter di gambar untuk daftar','4 karakter di gambar','Gambar lain','gambar verifikasi','⌨️ Komputer: panah / WASD, spasi untuk lahir lagi','🍎 Makan agar tumbuh. Dinding, diri sendiri, atau ular lain = selesai','Tamu','Rekor {n}','Keluar','Hapus akun','🏠 Ruang','Segarkan','➕ Buat ruang','Nama ruang','Kata sandi (opsional)','Buat & gabung','🤖 Solo (lawan Doubao)','💬 Obrolan lobi','Katakan sesuatu...','👥 Teman','🌐 Semua pemain','Cari pemain...','🏆 Peringkat','Skor 0','Online 0','Ping -','Masuk: ','Pelan','Normal','Cepat','Turbo','Masuk ruang','Kamu mati 💀','Skor ronde ini:','Lahir lagi','👥 Pemain','Tinggalkan ruang','💬 Obrolan ruang','Obrolan (Enter untuk kirim)','⚙️ Pengaturan','Obrolan pribadi','Tutup','Pesan (Enter untuk kirim)','Kirim','Kata sandi ruang:','Isi nama ruang dulu','🔒 Terkunci','Tuan rumah {name} · {n}/{max}','Belum ada ruang. Buat satu!','🙋 {name} ingin berteman denganmu','🤝 Kamu dan {name} sekarang berteman','💬 {name}: {text}','Terima','Tolak','Obrolan','Diminta','Tambah teman','Belum ada teman. Tambah di bawah','Tidak ada pemain dengan nama itu','Belum ada pemain lain','Permintaan terkirim','Permintaan gagal','Memuat…','Gagal memuat','Belum ada pesan. Sapa dulu!','Saya',' (kamu)','Terputus, menyambung ulang…','Ruang penuh','Isi email dulu','Email harus seperti abc@example.com','Email wajib untuk daftar','Mengirim…','Gagal mengirim','Kode dikirim ke {email} (cek spam)','{n} dtk','Kirim lagi','Kesalahan jaringan, kode tidak terkirim','Tekan “Kirim kode” lalu isi 6 digit','Ketik 4 karakter dari gambar','Ada yang salah','Daftar berhasil, tapi masuk gagal','Kesalahan jaringan','Akun dan skor akan dihapus selamanya. Yakin?','Isi kata sandi untuk konfirmasi:','Akun dihapus. Terima kasih sudah bermain!','Gagal menghapus','Kesalahan jaringan, tidak dihapus','Putar otomatis tidak didukung, putar ponsel','Skor {n}','Online {n}','Ping {n}ms','Snake Online – Pertarungan Multi Pemain & Pusat Unduhan','Ular Daring','Multipemain · Pertarungan ruangan · Papan Peringkat · Klien lintas platform','🖥️ Mainkan di browser','📱 Mainkan di ponsel','📦 Klien desktop','📱 Klien seluler','🧩 Gores / TurboWarp','Unduh','Snake Online.app · Penginstal DMG · Jendela WKWebView asli','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','permainan ular · Paket DEB · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (tidak ditandatangani)','IPA · Diperlukan tanda tangan sendiri · Instal dengan Sideloadly / AltStore','🎮 Gores 3 file proyek','.sb3 · Buka di TurboWarp, klik bendera hijau · Pembuatan web layar penuh selalu terbaru','💡 Kiat','Versi web tidak perlu diunduh — daftar / masuk / ruangan / obrolan / papan peringkat','Klien layar penuh = TurboWarp + ekstensi multipemain bawaan; masukkan nama pengguna dan kata sandi saat diminta','Klien web = situs lengkap yang ada di dalamnya; terbuka langsung ke layar login','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','IPA iOS tidak ditandatangani — tanda tangani sendiri dengan Sideloadly / AltStore / Xcode','🐍 Snake Online · Multiplayer waktu nyata · Mendukung mode ultra 50ms'
    ],
    'fi': [
      '🐍 Moninpeli-mato','Rekisteröidy → Aula → Luo tai liity huoneeseen','Kirjaudu','Rekisteröidy','Käyttäjänimi','Salasana (4-32 merkkiä)','Sähköposti (pakollinen rekisteröinnissä)','6-numeroinen koodi','Lähetä koodi','Kirjoita kuvan 4 merkkiä rekisteröityäksesi','Kuvan 4 merkkiä','Uusi kuva','vahvistuskuva','⌨️ Tietokone: nuolet / WASD, välilyönti = uusi elämä','🍎 Syö kasvaaksesi. Seinä, itse tai toinen mato = loppu','Vieras','Ennätys {n}','Kirjaudu ulos','Poista tili','🏠 Huoneet','Päivitä','➕ Luo huone','Huoneen nimi','Salasana (valinnainen)','Luo ja liity','🤖 Yksin (Doubaota vastaan)','💬 Aulan chat','Sano jotain...','👥 Kaverit','🌐 Kaikki pelaajat','Hae pelaajia...','🏆 Tulostaulu','Pisteet 0','Paikalla 0','Ping -','Liity: ','Hidas','Normaali','Nopea','Turbo','Liity huoneeseen','Kuolit 💀','Tämän kierroksen pisteet:','Uusi elämä','👥 Pelaajat','Poistu huoneesta','💬 Huoneen chat','Chat (Enter lähettää)','⚙️ Asetukset','Yksityisviesti','Sulje','Viesti (Enter lähettää)','Lähetä','Huoneen salasana:','Anna ensin huoneen nimi','🔒 Lukittu','Isäntä {name} · {n}/{max}','Ei huoneita. Luo sellainen!','🙋 {name} haluaa kaveriksesi','🤝 Sinä ja {name} olette nyt kavereita','💬 {name}: {text}','Hyväksy','Hylkää','Chat','Pyydetty','Lisää kaveri','Ei vielä kavereita. Lisää yksi alta','Ei pelaajaa tuolla nimellä','Ei vielä muita pelaajia','Pyyntö lähetetty','Pyyntö epäonnistui','Ladataan…','Lataus epäonnistui','Ei vielä viestejä. Sano moi!','Minä',' (sinä)','Yhteys katkesi, yhdistetään…','Huone on täynnä','Anna ensin sähköposti','Sähköpostin pitää näyttää tältä: abc@example.com','Rekisteröinti vaatii sähköpostin','Lähetetään…','Lähetys epäonnistui','Koodi lähetetty osoitteeseen {email} (tarkista roskaposti)','{n} s','Lähetä uudelleen','Verkkovirhe, koodia ei lähetetty','Paina ”Lähetä koodi” ja kirjoita 6 numeroa','Kirjoita kuvan 4 merkkiä','Jokin meni vikaan','Rekisteröinti onnistui, kirjautuminen ei','Verkkovirhe','Tili ja pisteet poistetaan pysyvästi. Varma?','Anna salasana vahvistukseksi:','Tili poistettu. Kiitos pelaamisesta!','Poisto epäonnistui','Verkkovirhe, ei poistettu','Automaattikääntö ei tuettu, käännä puhelin','Pisteet {n}','Paikalla {n}','Ping {n} ms','Snake Online – Moninpelit ja latauskeskus','Snake verkossa','Moninpeli · Huonetaistelut · Tulostaulukot · Multiplatform-asiakkaat','🖥️ Pelaa selaimessa','📱 Pelaa mobiililaitteella','📦 Työpöytäasiakkaat','📱 Mobiiliasiakkaat','🧩 Scratch / TurboWarp','Lataa','Snake Online.app · DMG-asennusohjelma · Alkuperäinen WKWebView-ikkuna','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','käärmepeli · DEB-paketti · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (allekirjoittamaton)','IPA · Itse allekirjoitus vaaditaan · Asenna Sideloadlyn / AltStoren avulla','🎮 Scratch 3 -projektitiedosto','.sb3 · Avaa TurboWarpissa, napsauta vihreää lippua · Koko näytön verkkoversio on aina ajan tasalla','💡 Vinkkejä','Verkkoversiota ei tarvitse ladata - rekisteröidy / kirjaudu sisään / huoneet / chat / tulostaulukko','Koko näytön asiakas = sisäänrakennettu TurboWarp + moninpelilaajennus; anna käyttäjätunnus ja salasana pyydettäessä','Web-asiakas = koko sivusto sisäänrakennettu; avautuu suoraan kirjautumisnäyttöön','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','iOS IPA on allekirjoittamaton – allekirjoita se itse Sideloadlylla / AltStorella / Xcodella','🐍 Snake Online · Reaaliaikainen moninpeli · Tukee 50 ms ultratilaa'
    ],
    'ml': [
      '🐍 മൾട്ടിപ്ലെയർ പാമ്പ്','സൈൻ അപ്പ് → ലോബി → റൂം ഉണ്ടാക്കുക അല്ലെങ്കിൽ ചേരുക','ലോഗിൻ','സൈൻ അപ്പ്','ഉപയോക്തൃനാമം','പാസ്വേഡ് (4-32 അക്ഷരം)','ഇമെയിൽ (സൈൻ അപ്പിന് വേണം)','6 അക്ക കോഡ്','കോഡ് അയയ്ക്കുക','രജിസ്റ്റർ ചെയ്യാൻ ചിത്രത്തിലെ 4 അക്ഷരങ്ങൾ എഴുതുക','ചിത്രത്തിലെ 4 അക്ഷരങ്ങൾ','മറ്റൊരു ചിത്രം','വെരിഫിക്കേഷൻ ചിത്രം','⌨️ കമ്പ്യൂട്ടർ: അമ്പുകൾ / WASD, സ്പേസ് = വീണ്ടും ജനിക്കാൻ','🍎 ഭക്ഷണം തിന്ന് വളരുക. ചുവര്, നിങ്ങൾ അല്ലെങ്കിൽ മറ്റൊരു പാമ്പ് = തീരും','അതിഥി','റെക്കോർഡ് {n}','ലോഗ് ഔട്ട്','അക്കൗണ്ട് ഡിലീറ്റ്','🏠 റൂമുകൾ','പുതുക്കുക','➕ റൂം ഉണ്ടാക്കുക','റൂം പേര്','പാസ്വേഡ് (ഓപ്ഷണൽ)','ഉണ്ടാക്കി ചേരുക','🤖 സോളോ (ദൗബാവോയ്ക്കെതിരെ)','💬 ലോബി ചാറ്റ്','എന്തെങ്കിലും പറയൂ...','👥 സുഹൃത്തുക്കൾ','🌐 എല്ലാ കളിക്കാരും','കളിക്കാരെ തിരയുക...','🏆 ലീഡർബോർഡ്','സ്കോർ 0','ഓൺലൈൻ 0','പിംഗ് -','പ്രവേശനം: ','പതിയെ','സാധാരണ','വേഗം','വളരെ വേഗം','റൂമിൽ ചേരുക','നിങ്ങൾ മരിച്ചു 💀','ഈ റൗണ്ടിലെ സ്കോർ:','വീണ്ടും ജനിക്കുക','👥 കളിക്കാർ','റൂം വിടുക','💬 റൂം ചാറ്റ്','ചാറ്റ് (Enter അയയ്ക്കാൻ)','⚙️ ക്രമീകരണം','സ്വകാര്യ ചാറ്റ്','അടയ്ക്കുക','സന്ദേശം (Enter അയയ്ക്കാൻ)','അയയ്ക്കുക','റൂം പാസ്വേഡ്:','ആദ്യം റൂം പേര് എഴുതുക','🔒 ലോക്ക്','ഹോസ്റ്റ് {name} · {n}/{max}','റൂമുകൾ ഇല്ല. ഒന്നുണ്ടാക്കൂ!','🙋 {name} നിങ്ങളുടെ സുഹൃത്താകാൻ ആഗ്രഹിക്കുന്നു','🤝 നിങ്ങളും {name} ഉം ഇപ്പോൾ സുഹൃത്തുക്കളാണ്','💬 {name}: {text}','സ്വീകരിക്കുക','നിരസിക്കുക','ചാറ്റ്','അഭ്യർത്ഥിച്ചു','സുഹൃത്തിനെ ചേർക്കുക','സുഹൃത്തുക്കൾ ഇല്ല. താഴെ ഒരാളെ ചേർക്കുക','ആ പേരിൽ കളിക്കാരനില്ല','മറ്റ് കളിക്കാരില്ല','അഭ്യർത്ഥന അയച്ചു','അഭ്യർത്ഥന പരാജയപ്പെട്ടു','ലോഡ് ചെയ്യുന്നു…','ലോഡ് പരാജയപ്പെട്ടു','സന്ദേശങ്ങൾ ഇല്ല. ഹായ് പറയൂ!','ഞാൻ',' (നിങ്ങൾ)','വിച്ഛേദിച്ചു, വീണ്ടും ബന്ധിപ്പിക്കുന്നു…','റൂം നിറഞ്ഞു','ആദ്യം ഇമെയിൽ എഴുതുക','ഇമെയിൽ abc@example.com പോലെ ആയിരിക്കണം','സൈൻ അപ്പിന് ഇമെയിൽ വേണം','അയയ്ക്കുന്നു…','അയയ്ക്കാൻ കഴിഞ്ഞില്ല','{email} ലേക്ക് കോഡ് അയച്ചു (സ്പാം നോക്കുക)','{n} സെ','വീണ്ടും അയയ്ക്കുക','നെറ്റ്വർക്ക് പിശക്, കോഡ് അയച്ചില്ല','“കോഡ് അയയ്ക്കുക” അമർത്തി 6 അക്കങ്ങൾ എഴുതുക','ചിത്രത്തിലെ 4 അക്ഷരങ്ങൾ എഴുതുക','എന്തോ കുഴപ്പമുണ്ടായി','സൈൻ അപ്പ് കഴിഞ്ഞു, ലോഗിൻ പരാജയപ്പെട്ടു','നെറ്റ്വർക്ക് പിശക്','അക്കൗണ്ടും സ്കോറും എന്നെന്നേക്കുമായി ഡിലീറ്റാകും. ഉറപ്പാണോ?','സ്ഥിരീകരിക്കാൻ പാസ്വേഡ് എഴുതുക:','അക്കൗണ്ട് ഡിലീറ്റ് ചെയ്തു. കളിച്ചതിന് നന്ദി!','ഡിലീറ്റ് പരാജയപ്പെട്ടു','നെറ്റ്വർക്ക് പിശക്, ഡിലീറ്റ് ചെയ്തില്ല','ഓട്ടോ റൊട്ടേറ്റ് പിന്തുണയില്ല, ഫോൺ തിരിക്കുക','സ്കോർ {n}','ഓൺലൈൻ {n}','പിംഗ് {n}ms','സ്നേക്ക് ഓൺലൈൻ - മൾട്ടിപ്ലെയർ യുദ്ധങ്ങളും ഡൗൺലോഡ് കേന്ദ്രവും','പാമ്പ് ഓൺലൈൻ','മൾട്ടിപ്ലെയർ · റൂം യുദ്ധങ്ങൾ · ലീഡർബോർഡുകൾ · ക്രോസ്-പ്ലാറ്റ്ഫോം ക്ലയൻ്റുകൾ','🖥️ ബ്രൗസറിൽ പ്ലേ ചെയ്യുക','📱 മൊബൈലിൽ പ്ലേ ചെയ്യുക','📦 ഡെസ്ക്ടോപ്പ് ക്ലയൻ്റുകൾ','📱 മൊബൈൽ ക്ലയൻ്റുകൾ','🧩 സ്ക്രാച്ച് / ടർബോവാർപ്പ്','ഡൗൺലോഡ് ചെയ്യുക','Snake Online.app · DMG ഇൻസ്റ്റാളർ · നേറ്റീവ് WKWebView വിൻഡോ','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','പാമ്പ്-ഗെയിം · DEB പാക്കേജ് · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (ഒപ്പ് ചെയ്യാത്തത്)','IPA · സ്വയം ഒപ്പ് ആവശ്യമാണ് · Sideloadly / AltStore ഉപയോഗിച്ച് ഇൻസ്റ്റാൾ ചെയ്യുക','🎮 സ്ക്രാച്ച് 3 പ്രോജക്റ്റ് ഫയൽ','.sb3 · TurboWarp-ൽ തുറക്കുക, പച്ച പതാകയിൽ ക്ലിക്ക് ചെയ്യുക · ഫുൾസ്‌ക്രീൻ വെബ് ബിൽഡ് എപ്പോഴും കാലികമാണ്','💡 നുറുങ്ങുകൾ','വെബ് പതിപ്പിന് ഡൗൺലോഡ് ആവശ്യമില്ല - സൈൻ അപ്പ് / ലോഗ് ഇൻ / റൂമുകൾ / ചാറ്റ് / ലീഡർബോർഡ്','ഫുൾസ്ക്രീൻ ക്ലയൻ്റ് = ബിൽറ്റ്-ഇൻ TurboWarp + മൾട്ടിപ്ലെയർ എക്സ്റ്റൻഷൻ; ആവശ്യപ്പെടുമ്പോൾ ഉപയോക്തൃനാമവും പാസ്‌വേഡും നൽകുക','വെബ് ക്ലയൻ്റ് = ബിൽറ്റ് ഇൻ ചെയ്ത മുഴുവൻ സൈറ്റ്; ലോഗിൻ സ്ക്രീനിലേക്ക് നേരിട്ട് തുറക്കുന്നു','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','iOS IPA ഒപ്പിട്ടിട്ടില്ല - Sideloadly / AltStore / Xcode ഉപയോഗിച്ച് സ്വയം ഒപ്പിടുക','🐍 സ്നേക്ക് ഓൺലൈൻ · തത്സമയ മൾട്ടിപ്ലെയർ · 50ms അൾട്രാ മോഡ് പിന്തുണയ്ക്കുന്നു'
    ],
    'ja': [
      '🐍 みんなでスネーク','登録 → ロビー → 部屋を作るか参加','ログイン','新規登録','ユーザー名','パスワード（4〜32文字）','メール（登録に必要）','6桁のコード','コードを送る','画像の4文字を入力して登録','画像の4文字','別の画像','画像認証','⌨️ PC：矢印キー / WASD、スペースで復活','🍎 エサで伸びる。壁・自分・他のヘビに当たると終了','ゲスト','最高 {n}','ログアウト','アカウント削除','🏠 部屋一覧','更新','➕ 部屋を作る','部屋名','パスワード（任意）','作って参加','🤖 ひとりで（豆包と対戦）','💬 ロビーチャット','何か話そう...','👥 フレンド','🌐 全プレイヤー','プレイヤーを検索...','🏆 ランキング','スコア 0','オンライン 0','遅延 -','入室：','ゆっくり','ふつう','はやい','とても速い','部屋に入る','やられた 💀','今回のスコア：','復活する','👥 プレイヤー','部屋を出る','💬 部屋チャット','チャット（Enterで送信）','⚙️ 設定','個人チャット','閉じる','メッセージ（Enterで送信）','送信','部屋のパスワード：','先に部屋名を入れてね','🔒 パスあり','ホスト {name} · {n}/{max}','まだ部屋がないよ。作ってみよう！','🙋 {name} がフレンドになりたがっています','🤝 {name} とフレンドになりました','💬 {name}：{text}','承認','拒否','チャット','申請済み','フレンド追加','フレンドがいません。下から追加しよう','その名前のプレイヤーはいません','まだ他のプレイヤーがいません','申請を送りました','申請に失敗','読み込み中…','読み込み失敗','まだメッセージなし。あいさつしよう！','自分','（あなた）','切断されました。再接続中…','部屋が満員です','先にメールを入れてね','メールは abc@example.com の形で','登録にはメールが必要です','送信中…','送信できませんでした','{email} にコードを送りました（迷惑メールも見てね）','{n} 秒','もう一度送る','ネットワークエラー、コード未送信','「コードを送る」を押して6桁を入力','画像の4文字を入力してね','何かうまくいきませんでした','登録はできたけどログイン失敗','ネットワークエラー','アカウントとスコアが永久に消えます。本当に？','確認のためパスワードを入力：','アカウントを削除しました。遊んでくれてありがとう！','削除に失敗','ネットワークエラー、削除できません','自動横画面に非対応。スマホを回してね','スコア {n}','オンライン {n}','遅延 {n}ms','スネークオンライン – オンライン対戦・ダウンロード','スネークオンライン','マルチプレイ・ルーム対戦・ランキング・クロスプラットフォーム','🖥️ ブラウザ版ですぐ遊ぶ','📱 スマホ版ですぐ遊ぶ','📦 デスクトップ版','📱 モバイル版','🧩 Scratch / TurboWarp','ダウンロード','Snake Online.app · DMG · Intel/Apple Silicon 共通','Setup.exe · 32/64-bit · ARM/AMD 共通 · WebView2 不要','snake-game · DEB パッケージ · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS（未署名）','IPA · 自己署名が必要 · Sideloadly / AltStore でインストール','🎮 Scratch 3 プロジェクトファイル','.sb3 · TurboWarp で読み込み、緑の旗を押すだけ · 最新のWeb版を全画面で','💡 ヒント','Web版はダウンロード不要、開けばすぐ遊べます（登録・ログイン・ルーム・チャット・ランキング）','全画面クライアント = TurboWarp 内蔵＋オンライン拡張。起動後にユーザー名とパスワードを入力','Webクライアント = サイト全体を内蔵。開くとすぐログイン画面','Windows XP / 7 / 8 / 10 / 11 対応 · 32/64-bit · Intel/AMD・ARM 共通','iOS の IPA は未署名です。Sideloadly / AltStore / Xcode で自己署名してください','🐍 スネークオンライン · リアルタイム対戦 · 50ms ウルトラモード対応'
    ],
    'nl': [
      '🐍 Multiplayer-slang','Registreer → Lobby → Maak of join een kamer','Inloggen','Registreren','Gebruikersnaam','Wachtwoord (4-32 tekens)','E-mail (nodig om te registreren)','6-cijferige code','Code sturen','Typ de 4 tekens op de afbeelding om te registreren','4 tekens op de afbeelding','Andere afbeelding','verificatieafbeelding','⌨️ Computer: pijlen / WASD, spatie = opnieuw','🍎 Eet om te groeien. Muur, jezelf of een andere slang = einde','Gast','Record {n}','Uitloggen','Account verwijderen','🏠 Kamers','Vernieuwen','➕ Kamer maken','Kamernaam','Wachtwoord (optioneel)','Maken en joinen','🤖 Solo (tegen Doubao)','💬 Lobbychat','Zeg iets...','👥 Vrienden','🌐 Alle spelers','Spelers zoeken...','🏆 Ranglijst','Score 0','Online 0','Ping -','Binnen: ','Langzaam','Normaal','Snel','Turbo','Kamer binnen','Je bent dood 💀','Score deze ronde:','Opnieuw','👥 Spelers','Kamer verlaten','💬 Kamerchat','Chat (Enter om te sturen)','⚙️ Instellingen','Privéchat','Sluiten','Bericht (Enter om te sturen)','Sturen','Kamerwachtwoord:','Vul eerst een kamernaam in','🔒 Op slot','Host {name} · {n}/{max}','Nog geen kamers. Maak er een!','🙋 {name} wil je vriend zijn','🤝 Jij en {name} zijn nu vrienden','💬 {name}: {text}','Accepteren','Weigeren','Chat','Aangevraagd','Vriend toevoegen','Nog geen vrienden. Voeg er hieronder een toe','Geen speler met die naam','Nog geen andere spelers','Verzoek verstuurd','Verzoek mislukt','Laden…','Laden mislukt','Nog geen berichten. Zeg hallo!','Ik',' (jij)','Verbinding weg, opnieuw verbinden…','Kamer is vol','Vul eerst je e-mail in','E-mail moet lijken op abc@example.com','E-mail is nodig om te registreren','Versturen…','Versturen mislukt','Code gestuurd naar {email} (check spam)','{n} s','Opnieuw sturen','Netwerkfout, code niet verstuurd','Klik op “Code sturen” en vul de 6 cijfers in','Typ de 4 tekens van de afbeelding','Er ging iets mis','Registratie gelukt, inloggen niet','Netwerkfout','Je account en scores worden voor altijd verwijderd. Zeker?','Vul wachtwoord in om te bevestigen:','Account verwijderd. Bedankt voor het spelen!','Verwijderen mislukt','Netwerkfout, niets verwijderd','Auto-draaien niet ondersteund, draai je telefoon','Score {n}','Online {n}','Ping {n} ms','Snake Online – Multiplayergevechten en downloadcentrum','Slang online','Multiplayer · Kamergevechten · Leaderboards · Platformoverschrijdende clients','🖥️ Speel in de browser','📱 Speel op mobiel','📦 Desktopclients','📱 Mobiele klanten','🧩 Kras/TurboWarp','Downloaden','Snake Online.app · DMG-installatieprogramma · Native WKWebView-venster','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','snake-game · DEB-pakket · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (niet ondertekend)','IPA · Zelfondertekening vereist · Installeer met Sideloadly / AltStore','🎮 Scratch 3-projectbestand','.sb3 · Open in TurboWarp, klik op de groene vlag · Webbuild op volledig scherm is altijd up-to-date','💡Tips','De webversie hoeft niet te worden gedownload: meld u aan / log in / rooms / chat / leaderboard','Client op volledig scherm = ingebouwde TurboWarp + multiplayer-extensie; voer gebruikersnaam en wachtwoord in wanneer daarom wordt gevraagd','Webclient = de volledige ingebouwde site; opent rechtstreeks naar het inlogscherm','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','De iOS IPA is niet ondertekend: onderteken deze zelf met Sideloadly / AltStore / Xcode','🐍 Snake Online · Realtime multiplayer · Ondersteunt 50 ms ultra-modus'
    ],
    'it': [
      '🐍 Serpente multigiocatore','Registrati → Sala → Crea o unisciti a una stanza','Accedi','Registrati','Nome utente','Password (4-32 caratteri)','Email (obbligatoria per registrarsi)','Codice a 6 cifre','Invia codice','Scrivi i 4 caratteri dell’immagine per registrarti','4 caratteri dell’immagine','Altra immagine','immagine di verifica','⌨️ Computer: frecce / WASD, spazio per rinascere','🍎 Mangia per crescere. Muro, te stesso o un altro serpente = fine','Ospite','Record {n}','Esci','Elimina account','🏠 Stanze','Aggiorna','➕ Crea stanza','Nome stanza','Password (facoltativa)','Crea e unisciti','🤖 Solo (contro Doubao)','💬 Chat della sala','Di’ qualcosa...','👥 Amici','🌐 Tutti i giocatori','Cerca giocatori...','🏆 Classifica','Punti 0','Online 0','Ping -','Entra: ','Lento','Normale','Veloce','Turbo','Entra nella stanza','Sei morto 💀','Punti di questa partita:','Rinasci','👥 Giocatori','Esci dalla stanza','💬 Chat della stanza','Chat (Invio per inviare)','⚙️ Impostazioni','Chat privata','Chiudi','Messaggio (Invio per inviare)','Invia','Password della stanza:','Scrivi prima il nome della stanza','🔒 Bloccata','Host {name} · {n}/{max}','Ancora nessuna stanza. Creane una!','🙋 {name} vuole essere tuo amico','🤝 Tu e {name} ora siete amici','💬 {name}: {text}','Accetta','Rifiuta','Chat','Richiesto','Aggiungi amico','Ancora nessun amico. Aggiungine uno sotto','Nessun giocatore con quel nome','Ancora nessun altro giocatore','Richiesta inviata','Richiesta fallita','Caricamento…','Caricamento fallito','Ancora nessun messaggio. Saluta!','Io',' (tu)','Disconnesso, riconnessione…','La stanza è piena','Scrivi prima la tua email','L’email deve essere come abc@example.com','Per registrarti serve l’email','Invio…','Invio non riuscito','Codice inviato a {email} (controlla lo spam)','{n} s','Invia di nuovo','Errore di rete, codice non inviato','Premi “Invia codice” e scrivi le 6 cifre','Scrivi i 4 caratteri dell’immagine','Qualcosa è andato storto','Registrazione ok, accesso fallito','Errore di rete','Account e punti saranno cancellati per sempre. Sicuro?','Scrivi la password per confermare:','Account eliminato. Grazie per aver giocato!','Eliminazione non riuscita','Errore di rete, non eliminato','Rotazione auto non supportata, gira il telefono','Punti {n}','Online {n}','Ping {n} ms','Snake Online – Battaglie multigiocatore e centro download','Serpente in linea','Multigiocatore · Battaglie in camera · Classifiche · Client multipiattaforma','🖥️ Gioca nel browser','📱 Gioca su cellulare','📦 Client desktop','📱Client mobili','🧩Gratta/TurboWarp','Scarica','Snake Online.app · Programma di installazione DMG · Finestra WKWebView nativa','Setup.exe · 32/64 bit · ARM/AMD universale · Senza WebView2','gioco del serpente · Pacchetto DEB · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (non firmato)','IPA · Autofirmazione richiesta · Installazione con Sideloadly/AltStore','🎮 File di progetto Scratch 3','.sb3 · Apri in TurboWarp, fai clic sulla bandiera verde · La creazione web a schermo intero è sempre aggiornata','💡 Suggerimenti','La versione web non necessita di download: registrati/accedi/stanze/chat/classifica','Client a schermo intero = TurboWarp integrato + estensione multiplayer; inserisci nome utente e password quando richiesto','Client Web = sito completo integrato; si apre direttamente alla schermata di accesso','Funziona su Windows XP / 7 / 8 / 10 / 11 · 32/64 bit · Intel/AMD e ARM','L\'IPA iOS non è firmato: firmalo tu stesso con Sideloadly/AltStore/Xcode','🐍 Snake Online · Multigiocatore in tempo reale · Supporta la modalità ultra da 50 ms'
    ],
    'ru': [
      '🐍 Многопользовательская змейка','Регистрация → Лобби → Создай или присоединись к комнате','Войти','Регистрация','Имя пользователя','Пароль (4-32 символа)','Почта (нужна для регистрации)','Код из 6 цифр','Отправить код','Введи 4 символа с картинки, чтобы зарегистрироваться','4 символа с картинки','Другая картинка','картинка-капча','⌨️ Компьютер: стрелки / WASD, пробел — возрождение','🍎 Ешь еду, чтобы расти. Стена, ты сам или другая змейка = конец','Гость','Рекорд {n}','Выйти','Удалить аккаунт','🏠 Комнаты','Обновить','➕ Создать комнату','Название комнаты','Пароль (необязательно)','Создать и войти','🤖 Один (против Дубао)','💬 Чат лобби','Напиши что-нибудь...','👥 Друзья','🌐 Все игроки','Поиск игроков...','🏆 Рейтинг','Очки 0','Онлайн 0','Пинг -','Вход: ','Медленно','Обычно','Быстро','Очень быстро','Войти в комнату','Ты погиб 💀','Очки за игру:','Возродиться','👥 Игроки','Выйти из комнаты','💬 Чат комнаты','Чат (Enter — отправить)','⚙️ Настройки','Личный чат','Закрыть','Сообщение (Enter — отправить)','Отправить','Пароль комнаты:','Сначала введи название комнаты','🔒 С паролем','Хозяин {name} · {n}/{max}','Комнат пока нет. Создай одну!','🙋 {name} хочет добавить тебя в друзья','🤝 Теперь вы с {name} друзья','💬 {name}: {text}','Принять','Отклонить','Чат','Запрос отправлен','Добавить друга','Друзей пока нет. Добавь кого-нибудь ниже','Игрок с таким именем не найден','Других игроков пока нет','Запрос отправлен','Запрос не удался','Загрузка…','Не удалось загрузить','Сообщений пока нет. Поздоровайся!','Я',' (ты)','Связь потеряна, подключаемся…','Комната заполнена','Сначала введи почту','Почта должна быть как abc@example.com','Для регистрации нужна почта','Отправляем…','Не удалось отправить','Код отправлен на {email} (проверь спам)','{n} с','Отправить снова','Ошибка сети, код не отправлен','Нажми «Отправить код» и введи 6 цифр','Введи 4 символа с картинки','Что-то пошло не так','Регистрация прошла, но вход не удался','Ошибка сети','Аккаунт и рекорды удалятся навсегда. Точно?','Введи пароль для подтверждения:','Аккаунт удалён. Спасибо за игру!','Не удалось удалить','Ошибка сети, не удалено','Автоповорот не поддерживается, поверни телефон','Очки {n}','Онлайн {n}','Пинг {n} мс','Змейка Онлайн — сетевая игра и центр загрузок','Змейка Онлайн','Мультиплеер · комнаты · рейтинг · кроссплатформа','🖥️ Играть в браузере','📱 Играть на мобильном','📦 Клиент для ПК','📱 Мобильный клиент','🧩 Scratch / TurboWarp','Скачать','Snake Online.app · DMG-установщик · нативное окно WKWebView','Setup.exe · 32/64-бит · ARM/AMD универсальный · Без WebView2','snake-game · пакет DEB · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (без подписи)','IPA · требуется самоподпись · установка через Sideloadly / AltStore','🎮 проект Scratch 3','.sb3 · откройте в TurboWarp и нажмите зелёный флажок · последняя веб-версия всегда актуальна','💡 Советы','Веб-версия без загрузки: регистрация, вход, комнаты, чат, рейтинг','Полноэкранный клиент = встроенный TurboWarp + онлайн-расширение; введите имя и пароль','Веб-клиент = встроенный полный сайт, сразу открывается экран входа','Работает на Windows XP / 7 / 8 / 10 / 11 · 32/64-бит · Intel/AMD и ARM','IPA для iOS без подписи — подпишите через Sideloadly / AltStore / Xcode','🐍 Змейка Онлайн · игра в реальном времени · режим 50 мс'
    ],
    'pt-PT': [
      '🐍 Serpente multijogador','Regista-te → Sala → Cria ou entra numa sala','Entrar','Registar','Nome de utilizador','Palavra-passe (4-32 caracteres)','Email (obrigatório para registar)','Código de 6 dígitos','Enviar código','Escreve os 4 caracteres da imagem para te registares','4 caracteres da imagem','Outra imagem','imagem de verificação','⌨️ Computador: setas / WASD, espaço para renascer','🍎 Come para crescer. Parede, tu ou outra serpente = fim','Convidado','Recorde {n}','Sair','Apagar conta','🏠 Salas','Atualizar','➕ Criar sala','Nome da sala','Palavra-passe (opcional)','Criar e entrar','🤖 Sozinho (contra Doubao)','💬 Chat da sala','Diz algo...','👥 Amigos','🌐 Todos os jogadores','Procurar jogadores...','🏆 Classificação','Pontos 0','Online 0','Ping -','Entrar: ','Lento','Normal','Rápido','Turbo','Entrar na sala','Morreste 💀','Pontos desta ronda:','Renascer','👥 Jogadores','Sair da sala','💬 Chat da sala','Chat (Enter para enviar)','⚙️ Definições','Chat privado','Fechar','Mensagem (Enter para enviar)','Enviar','Palavra-passe da sala:','Escreve primeiro o nome da sala','🔒 Com palavra-passe','Dono {name} · {n}/{max}','Ainda não há salas. Cria uma!','🙋 {name} quer ser teu amigo','🤝 Tu e {name} agora são amigos','💬 {name}: {text}','Aceitar','Recusar','Chat','Pedido enviado','Adicionar amigo','Ainda não tens amigos. Adiciona um abaixo','Nenhum jogador com esse nome','Ainda não há outros jogadores','Pedido enviado','Pedido falhou','A carregar…','Falha ao carregar','Ainda não há mensagens. Diz olá!','Eu',' (tu)','Desligado, a reconectar…','A sala está cheia','Escreve primeiro o teu email','O email deve ser como abc@example.com','O email é obrigatório para registar','A enviar…','Não foi possível enviar','Código enviado para {email} (vê o spam)','{n} s','Enviar outra vez','Erro de rede, código não enviado','Carrega em “Enviar código” e escreve os 6 dígitos','Escreve os 4 caracteres da imagem','Algo correu mal','Registo feito, mas o login falhou','Erro de rede','A conta e os pontos serão apagados para sempre. Tens a certeza?','Escreve a palavra-passe para confirmar:','Conta apagada. Obrigado por jogares!','Não foi possível apagar','Erro de rede, nada apagado','Rodar automático não suportado, roda o telemóvel','Pontos {n}','Online {n}','Ping {n} ms','Snake Online – Batalhas multijogador e centro de download','Cobra on-line','Multiplayer · Room battles · Leaderboards · Cross-platform clients','🖥️ Jogue no navegador','📱 Jogue no celular','📦 Clientes de desktop','📱 Clientes móveis','🧩 Scratch/TurboWarp','Baixar','Snake Online.app · Instalador DMG · Janela WKWebView nativa','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','jogo de cobra · Pacote DEB · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (não assinado)','IPA · Autoassinatura necessária · Instalar com Sideloadly / AltStore','🎮 Arquivo de projeto Scratch 3','.sb3 · Open in TurboWarp, click the green flag · Fullscreen web build is always up to date','💡 Dicas','A versão web não precisa de download – inscreva-se / faça login / salas / bate-papo / tabela de classificação','Cliente de tela cheia = TurboWarp integrado + extensão multijogador; digite nome de usuário e senha quando solicitado','Cliente Web = o site completo integrado; abre direto na tela de login','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','O IPA do iOS não está assinado – assine você mesmo com Sideloadly/AltStore/Xcode','🐍 Snake Online · Multijogador em tempo real · Suporta modo ultra de 50 ms'
    ],
    'pt-BR': [
      '🐍 Cobra multijogador','Cadastre-se → Salão → Crie ou entre em uma sala','Entrar','Cadastrar','Nome de usuário','Senha (4-32 caracteres)','E-mail (obrigatório para cadastrar)','Código de 6 dígitos','Enviar código','Digite os 4 caracteres da imagem para se cadastrar','4 caracteres da imagem','Outra imagem','imagem de verificação','⌨️ Computador: setas / WASD, espaço para renascer','🍎 Coma para crescer. Parede, você ou outra cobra = fim','Convidado','Recorde {n}','Sair','Apagar conta','🏠 Salas','Atualizar','➕ Criar sala','Nome da sala','Senha (opcional)','Criar e entrar','🤖 Sozinho (contra Doubao)','💬 Chat do salão','Diga algo...','👥 Amigos','🌐 Todos os jogadores','Buscar jogadores...','🏆 Classificação','Pontos 0','Online 0','Ping -','Entrar: ','Lento','Normal','Rápido','Turbo','Entrar na sala','Você morreu 💀','Pontos desta rodada:','Renascer','👥 Jogadores','Sair da sala','💬 Chat da sala','Chat (Enter para enviar)','⚙️ Configurações','Chat privado','Fechar','Mensagem (Enter para enviar)','Enviar','Senha da sala:','Digite o nome da sala primeiro','🔒 Com senha','Dono {name} · {n}/{max}','Ainda não há salas. Crie uma!','🙋 {name} quer ser seu amigo','🤝 Você e {name} agora são amigos','💬 {name}: {text}','Aceitar','Recusar','Chat','Solicitado','Adicionar amigo','Ainda não tem amigos. Adicione um abaixo','Nenhum jogador com esse nome','Ainda não há outros jogadores','Solicitação enviada','Solicitação falhou','Carregando…','Falha ao carregar','Ainda não há mensagens. Diga oi!','Eu',' (você)','Desconectado, reconectando…','A sala está cheia','Digite seu e-mail primeiro','O e-mail deve ser como abc@example.com','O e-mail é obrigatório para cadastrar','Enviando…','Não foi possível enviar','Código enviado para {email} (veja o spam)','{n} s','Enviar de novo','Erro de rede, código não enviado','Toque em “Enviar código” e digite os 6 dígitos','Digite os 4 caracteres da imagem','Algo deu errado','Cadastro feito, mas o login falhou','Erro de rede','A conta e os pontos serão apagados para sempre. Tem certeza?','Digite a senha para confirmar:','Conta apagada. Obrigado por jogar!','Não foi possível apagar','Erro de rede, nada apagado','Rotação automática não suportada, gire o celular','Pontos {n}','Online {n}','Ping {n} ms','Snake Online – Batalhas multijogador e centro de download','Cobra on-line','Multijogador · Batalhas em salas · Tabelas de classificação · Clientes multiplataforma','🖥️ Jogue no navegador','📱 Jogue no celular','📦 Clientes de desktop','📱 Clientes móveis','🧩 Scratch/TurboWarp','Baixar','Snake Online.app · Instalador DMG · Janela WKWebView nativa','Setup.exe · 32/64 bits · ARM/AMD universal · Sem WebView2','jogo de cobra · Pacote DEB · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (não assinado)','IPA · Autoassinatura necessária · Instalar com Sideloadly / AltStore','🎮 Arquivo de projeto Scratch 3','.sb3 · Abra no TurboWarp, clique na bandeira verde · A construção da web em tela cheia está sempre atualizada','💡 Dicas','A versão web não precisa de download – inscreva-se / faça login / salas / bate-papo / tabela de classificação','Cliente de tela cheia = TurboWarp integrado + extensão multijogador; digite nome de usuário e senha quando solicitado','Cliente Web = o site completo integrado; abre direto na tela de login','Funciona no Windows XP / 7 / 8 / 10 / 11 · 32 e 64 bits · Intel/AMD e ARM','O IPA do iOS não está assinado – assine você mesmo com Sideloadly/AltStore/Xcode','🐍 Snake Online · Multijogador em tempo real · Suporta modo ultra de 50 ms'
    ],
    'eo': [
      '🐍 Plurpersona serpento','Registriĝu → Salono → Kreu aŭ aliĝu al ĉambro','Ensaluti','Registriĝi','Uzantnomo','Pasvorto (4-32 signoj)','Retpoŝto (necesa por registriĝo)','6-cifera kodo','Sendi kodon','Tajpu la 4 signojn en la bildo por registriĝi','4 signoj en la bildo','Alia bildo','bildo de kontrolo','⌨️ Komputilo: sagoj / WASD, spaco por reviviĝi','🍎 Manĝu por kreski. Muro, vi mem aŭ alia serpento = fino','Gasto','Rekordo {n}','Elsaluti','Forigi konton','🏠 Ĉambroj','Refreŝigi','➕ Krei ĉambron','Ĉambra nomo','Pasvorto (laŭvola)','Krei kaj aliĝi','🤖 Sole (kontraŭ Doubao)','💬 Salona babilejo','Diru ion...','👥 Amikoj','🌐 Ĉiuj ludantoj','Serĉi ludantojn...','🏆 Rangotabelo','Poentoj 0','Enline 0','Ping -','Eniri: ','Malrapide','Normale','Rapide','Tre rapide','Eniri ĉambron','Vi mortis 💀','Poentoj de ĉi tiu raŭndo:','Reviviĝi','👥 Ludantoj','Forlasi ĉambron','💬 Ĉambra babilejo','Babilejo (Enter por sendi)','⚙️ Agordoj','Privata babilejo','Fermi','Mesaĝo (Enter por sendi)','Sendi','Ĉambra pasvorto:','Unue tajpu ĉambran nomon','🔒 Ŝlosita','Gastiganto {name} · {n}/{max}','Ankoraŭ neniuj ĉambroj. Kreu unu!','🙋 {name} volas amikiĝi kun vi','🤝 Vi kaj {name} nun estas amikoj','💬 {name}: {text}','Akcepti','Rifuzi','Babilejo','Petita','Aldoni amikon','Ankoraŭ neniuj amikoj. Aldonu unu malsupre','Neniu ludanto kun tiu nomo','Ankoraŭ neniuj aliaj ludantoj','Peto sendita','Peto malsukcesis','Ŝargado…','Ŝargo malsukcesis','Ankoraŭ neniuj mesaĝoj. Salutu!','Mi',' (vi)','Malkonektita, rekonektante…','Ĉambro plenas','Unue tajpu vian retpoŝton','Retpoŝto simu al abc@example.com','Retpoŝto necesas por registriĝo','Sendante…','Ne eblis sendi','Kodo sendita al {email} (kontrolu spamon)','{n} s','Sendi denove','Reta eraro, kodo ne sendita','Premu “Sendi kodon” kaj tajpu la 6 ciferojn','Tajpu la 4 signojn el la bildo','Io misfunkciis','Registriĝo sukcesis, sed ensaluto malsukcesis','Reta eraro','La konto kaj poentoj foriĝos por ĉiam. Ĉu certe?','Tajpu pasvorton por konfirmi:','Konto forigita. Dankon pro ludi!','Forigo malsukcesis','Reta eraro, ne forigita','Aŭtomata turnado ne subtenata, turnu la telefonon','Poentoj {n}','Enline {n}','Ping {n} ms','Snake Online - Plurludantaj Bataloj kaj Elŝuta Centro','Serpento Enreta','Plurludanto · Ĉambraj bataloj · Poŝttabuloj · Multiplatformaj klientoj','🖥️ Ludu en retumilo','📱 Ludu per poŝtelefono','📦 Tablaj klientoj','📱 Poŝtelefonaj klientoj','🧩 Skrap/TurboWarp','Elŝutu','Snake Online.app · DMG-instalilo · Denaska WKWebView-fenestro','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','serpento-ludo · DEB-pakaĵo · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (nesubskribita)','IPA · Mem-signo bezonata · Instalu kun Sideloadly / AltStore','🎮 Scratch 3-projektdosiero','.sb3 · Malfermu en TurboWarp, alklaku la verdan flagon · Plenekrana retejo-konstruo ĉiam estas ĝisdatigita','💡 Konsiletoj','La TTT-versio bezonas neniun elŝuton — registriĝu / ensalutu / ĉambrojn / babili / gvidtabulo','Plenekrana kliento = enkonstruita TurboWarp + plurludanta etendaĵo; enigu uzantnomon kaj pasvorton kiam oni petas','TTT-kliento = la plena retejo enkonstruita; malfermiĝas rekte al la ensaluta ekrano','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','La iOS IPA estas nesubskribita - subskribu ĝin mem per Sideloadly / AltStore / Xcode','🐍 Serpento Enreta · Realtempa plurludanto · Elportas 50ms ultra-reĝimon'
    ],
    'ko': [
      '🐍 멀티플레이 뱀','가입 → 로비 → 방 만들기 또는 참가','로그인','가입하기','사용자 이름','비밀번호 (4-32자)','이메일 (가입 시 필수)','6자리 코드','코드 보내기','그림 속 4글자를 입력하면 가입돼요','그림 속 4글자','다른 그림','그림 인증','⌨️ 컴퓨터: 방향키 / WASD, 스페이스로 부활','🍎 먹이를 먹으면 길어져요. 벽·나 자신·다른 뱀에 닿으면 끝','손님','최고 {n}','로그아웃','계정 삭제','🏠 방 목록','새로고침','➕ 방 만들기','방 이름','비밀번호 (선택)','만들고 참가','🤖 혼자 하기 (도우바오와 대전)','💬 로비 채팅','무슨 말이든 해봐요...','👥 친구','🌐 모든 플레이어','플레이어 검색...','🏆 순위표','점수 0','접속 0','지연 -','입장: ','느리게','보통','빠르게','아주 빠르게','방 들어가기','죽었어요 💀','이번 판 점수:','부활하기','👥 플레이어','방 나가기','💬 방 채팅','채팅 (Enter로 전송)','⚙️ 설정','개인 채팅','닫기','메시지 (Enter로 전송)','보내기','방 비밀번호:','먼저 방 이름을 입력해요','🔒 잠김','방장 {name} · {n}/{max}','아직 방이 없어요. 만들어 봐요!','🙋 {name} 님이 친구를 원해요','🤝 {name} 님과 친구가 됐어요','💬 {name}: {text}','수락','거절','채팅','신청함','친구 추가','아직 친구가 없어요. 아래에서 추가해요','그 이름의 플레이어가 없어요','아직 다른 플레이어가 없어요','신청을 보냈어요','신청 실패','불러오는 중…','불러오기 실패','아직 메시지가 없어요. 인사해 봐요!','나',' (너)','연결 끊김, 다시 연결 중…','방이 가득 찼어요','먼저 이메일을 입력해요','이메일은 abc@example.com 형식이어야 해요','가입에는 이메일이 필요해요','보내는 중…','보내지 못했어요','{email} 로 코드를 보냈어요 (스팸함도 확인)','{n}초','다시 보내기','네트워크 오류, 코드가 안 갔어요','“코드 보내기”를 누르고 6자리를 입력해요','그림 속 4글자를 입력해요','문제가 생겼어요','가입은 됐지만 로그인 실패','네트워크 오류','계정과 점수가 영구히 삭제돼요. 정말요?','확인을 위해 비밀번호를 입력:','계정을 삭제했어요. 놀아줘서 고마워요!','삭제 실패','네트워크 오류, 삭제 안 됨','자동 가로 모드를 지원하지 않아요. 폰을 돌려 주세요','점수 {n}','접속 {n}','지연 {n}ms','Snake Online – 멀티플레이어 전투 및 다운로드 센터','스네이크 온라인','멀티플레이어 · 룸 배틀 · 순위표 · 크로스 플랫폼 클라이언트','🖥️ 브라우저에서 플레이','📱 모바일에서 플레이','📦 데스크톱 클라이언트','📱 모바일 클라이언트','🧩 스크래치/터보워프','다운로드','Snake Online.app · DMG · Intel/Apple Silicon 공용','Setup.exe · 32/64-bit · ARM/AMD 통합 · WebView2 불필요','뱀 게임 · DEB 패키지 · Debian / Ubuntu / Deepin','com.snake.game · APK · 안드로이드 5.0+','🍎 iOS(서명되지 않음)','IPA · 자체 서명 필요 · Sideloadly/AltStore로 설치','🎮 스크래치 3 프로젝트 파일','.sb3 · TurboWarp에서 열고 녹색 플래그를 클릭합니다. · 전체 화면 웹 빌드가 항상 최신 상태입니다.','💡 팁','웹 버전은 다운로드가 필요하지 않습니다. 가입/로그인/방/채팅/리더보드','전체 화면 클라이언트 = 내장 TurboWarp + 멀티플레이어 확장; 메시지가 나타나면 사용자 이름과 비밀번호를 입력하세요','웹 클라이언트 = 내장된 전체 사이트; 로그인 화면으로 바로 열립니다','Windows XP / 7 / 8 / 10 / 11 지원 · 32/64-bit · Intel/AMD & ARM','iOS IPA는 서명되지 않았습니다. Sideloadly/AltStore/Xcode를 사용하여 직접 서명하세요.','🐍 Snake Online · 실시간 멀티플레이어 · 50ms 울트라 모드 지원'
    ],
    'ar': [
      '🐍 ثعبان جماعي','سجّل → الردهة → أنشئ غرفة أو انضم إليها','تسجيل الدخول','إنشاء حساب','اسم المستخدم','كلمة المرور (4-32 حرفًا)','البريد الإلكتروني (مطلوب للتسجيل)','رمز من 6 أرقام','إرسال الرمز','اكتب الأحرف الأربعة في الصورة للتسجيل','الأحرف الأربعة في الصورة','صورة أخرى','صورة التحقق','⌨️ الكمبيوتر: الأسهم / WASD، المسافة للعودة','🍎 كُل لتنمو. الجدار أو نفسك أو ثعبان آخر = النهاية','ضيف','الأفضل {n}','تسجيل الخروج','حذف الحساب','🏠 الغرف','تحديث','➕ إنشاء غرفة','اسم الغرفة','كلمة المرور (اختياري)','أنشئ وانضم','🤖 فردي (ضد دوباو)','💬 دردشة الردهة','قل شيئًا...','👥 الأصدقاء','🌐 كل اللاعبين','ابحث عن لاعبين...','🏆 لوحة الصدارة','النقاط 0','متصل 0','الاستجابة -','دخول: ','بطيء','عادي','سريع','سريع جدًا','ادخل الغرفة','لقد مِت 💀','نقاط هذه الجولة:','عُد للحياة','👥 اللاعبون','مغادرة الغرفة','💬 دردشة الغرفة','دردشة (Enter للإرسال)','⚙️ الإعدادات','دردشة خاصة','إغلاق','رسالة (Enter للإرسال)','إرسال','كلمة مرور الغرفة:','اكتب اسم الغرفة أولًا','🔒 مقفلة','المضيف {name} · {n}/{max}','لا توجد غرف بعد. أنشئ واحدة!','🙋 {name} يريد أن يصبح صديقك','🤝 أنت و{name} صديقان الآن','💬 {name}: {text}','قبول','رفض','دردشة','تم الطلب','إضافة صديق','لا أصدقاء بعد. أضف واحدًا بالأسفل','لا يوجد لاعب بهذا الاسم','لا يوجد لاعبون آخرون بعد','تم إرسال الطلب','فشل الطلب','جارٍ التحميل…','فشل التحميل','لا رسائل بعد. قل مرحبًا!','أنا',' (أنت)','انقطع الاتصال، جارٍ إعادة الاتصال…','الغرفة ممتلئة','اكتب بريدك أولًا','يجب أن يكون البريد مثل abc@example.com','البريد مطلوب للتسجيل','جارٍ الإرسال…','تعذّر الإرسال','أُرسل الرمز إلى {email} (تحقق من المهملات)','{n} ث','إرسال مرة أخرى','خطأ بالشبكة، لم يُرسل الرمز','اضغط «إرسال الرمز» واكتب الأرقام الستة','اكتب الأحرف الأربعة من الصورة','حدث خطأ ما','تم التسجيل لكن الدخول فشل','خطأ بالشبكة','سيُحذف الحساب والنقاط نهائيًا. متأكد؟','اكتب كلمة المرور للتأكيد:','تم حذف الحساب. شكرًا للعب!','فشل الحذف','خطأ بالشبكة، لم يُحذف','التدوير التلقائي غير مدعوم، أدر الهاتف','النقاط {n}','متصل {n}','الاستجابة {n} مللي ثانية','Snake Online – معارك متعددة اللاعبين ومركز التنزيل','ثعبان اون لاين','متعددة اللاعبين · معارك الغرفة · المتصدرين · عملاء عبر الأنظمة الأساسية','🖥️ العب في المتصفح','📱 العب على الهاتف المحمول','📦 عملاء سطح المكتب','📱 عملاء الجوال','🧩 سكراتش / توربو وارب','تحميل','Snake Online.app · مثبت DMG · نافذة WKWebView الأصلية','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','لعبة الثعبان · حزمة DEB · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (غير موقع)','IPA · التوقيع الذاتي مطلوب · التثبيت باستخدام Sideloadly / AltStore','🎮 ملف مشروع سكراتش 3','.sb3 · افتح في TurboWarp، انقر فوق العلم الأخضر. · يتم تحديث إنشاء الويب بملء الشاشة دائمًا','💡 نصائح','لا يحتاج إصدار الويب إلى التنزيل - الاشتراك / تسجيل الدخول / الغرف / الدردشة / المتصدرين','عميل ملء الشاشة = ملحق TurboWarp + متعدد اللاعبين مدمج؛ أدخل اسم المستخدم وكلمة المرور عندما يُطلب منك ذلك','عميل الويب = الموقع الكامل المضمن؛ يفتح مباشرة على شاشة تسجيل الدخول','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','إن iOS IPA غير موقع - قم بتسجيله بنفسك باستخدام Sideloadly / AltStore / Xcode','🐍 Snake Online · لعبة متعددة اللاعبين في الوقت الفعلي · تدعم الوضع الفائق بسرعة 50 مللي ثانية'
    ],
    'vi': [
      '🐍 Rắn nhiều người chơi','Đăng ký → Sảnh → Tạo hoặc vào phòng','Đăng nhập','Đăng ký','Tên người dùng','Mật khẩu (4-32 ký tự)','Email (bắt buộc khi đăng ký)','Mã 6 chữ số','Gửi mã','Nhập 4 ký tự trong hình để đăng ký','4 ký tự trong hình','Ảnh khác','ảnh xác minh','⌨️ Máy tính: phím mũi tên / WASD, phím cách để hồi sinh','🍎 Ăn để dài ra. Tường, chính bạn hay rắn khác = kết thúc','Khách','Kỷ lục {n}','Đăng xuất','Xóa tài khoản','🏠 Phòng','Làm mới','➕ Tạo phòng','Tên phòng','Mật khẩu (không bắt buộc)','Tạo và vào','🤖 Một mình (đấu với Doubao)','💬 Chat sảnh','Nói gì đó...','👥 Bạn bè','🌐 Tất cả người chơi','Tìm người chơi...','🏆 Bảng xếp hạng','Điểm 0','Trực tuyến 0','Độ trễ -','Vào: ','Chậm','Thường','Nhanh','Siêu nhanh','Vào phòng','Bạn đã chết 💀','Điểm ván này:','Hồi sinh','👥 Người chơi','Rời phòng','💬 Chat phòng','Chat (Enter để gửi)','⚙️ Cài đặt','Chat riêng','Đóng','Tin nhắn (Enter để gửi)','Gửi','Mật khẩu phòng:','Nhập tên phòng trước','🔒 Có mật khẩu','Chủ phòng {name} · {n}/{max}','Chưa có phòng. Tạo một phòng đi!','🙋 {name} muốn kết bạn với bạn','🤝 Bạn và {name} đã là bạn bè','💬 {name}: {text}','Đồng ý','Từ chối','Chat','Đã gửi','Kết bạn','Chưa có bạn. Thêm một người bên dưới','Không tìm thấy người chơi đó','Chưa có người chơi khác','Đã gửi lời mời','Gửi lời mời thất bại','Đang tải…','Tải thất bại','Chưa có tin nhắn. Chào một câu đi!','Tôi',' (bạn)','Mất kết nối, đang kết nối lại…','Phòng đã đầy','Nhập email trước','Email phải giống abc@example.com','Cần email để đăng ký','Đang gửi…','Không gửi được','Đã gửi mã tới {email} (kiểm tra thư rác)','{n} giây','Gửi lại','Lỗi mạng, chưa gửi mã','Bấm “Gửi mã” rồi nhập 6 chữ số','Nhập 4 ký tự trong hình','Có gì đó không ổn','Đăng ký xong nhưng đăng nhập thất bại','Lỗi mạng','Tài khoản và điểm sẽ bị xóa vĩnh viễn. Chắc chưa?','Nhập mật khẩu để xác nhận:','Đã xóa tài khoản. Cảm ơn đã chơi!','Xóa thất bại','Lỗi mạng, chưa xóa','Không hỗ trợ tự xoay, hãy xoay điện thoại','Điểm {n}','Trực tuyến {n}','Độ trễ {n}ms','Snake Online – Trận chiến nhiều người chơi & Trung tâm tải xuống','Rắn trực tuyến','Nhiều người chơi · Trận chiến trong phòng · Bảng xếp hạng · Khách hàng đa nền tảng','🖥️ Chơi trên trình duyệt','📱 Chơi trên thiết bị di động','📦 Máy khách để bàn','📱 Khách hàng di động','🧩 Scratch / TurboWarp','Tải xuống','Snake Online.app · Trình cài đặt DMG · Cửa sổ WKWebView gốc','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','trò chơi rắn · Gói DEB · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (chưa ký)','IPA · Yêu cầu tự ký · Cài đặt bằng Sideloadly / AltStore','🎮 Hồ sơ dự án Scratch 3','.sb3 · Mở trong TurboWarp, nhấp vào cờ xanh · Bản dựng web toàn màn hình luôn được cập nhật','💡 Lời khuyên','Phiên bản web không cần tải xuống - đăng ký / đăng nhập / phòng / trò chuyện / bảng xếp hạng','Máy khách toàn màn hình = TurboWarp tích hợp + tiện ích mở rộng nhiều người chơi; nhập tên người dùng và mật khẩu khi được nhắc','Máy khách web = trang web đầy đủ được tích hợp sẵn; mở thẳng đến màn hình đăng nhập','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','IPA iOS chưa được ký - hãy tự ký tên bằng Sideloadly / AltStore / Xcode','🐍 Rắn trực tuyến · Nhiều người chơi trong thời gian thực · Hỗ trợ chế độ siêu 50ms'
    ],
    'da': [
      '🐍 Multiplayer-slange','Tilmeld → Lobby → Opret eller join et rum','Log ind','Tilmeld','Brugernavn','Adgangskode (4-32 tegn)','E-mail (kræves ved tilmelding)','6-cifret kode','Send kode','Skriv de 4 tegn i billedet for at tilmelde dig','4 tegn i billedet','Nyt billede','bekræftelsesbillede','⌨️ Computer: pile / WASD, mellemrum = genopstå','🍎 Spis for at vokse. Væg, dig selv eller en anden slange = slut','Gæst','Rekord {n}','Log ud','Slet konto','🏠 Rum','Opdater','➕ Opret rum','Rumnavn','Adgangskode (valgfri)','Opret og join','🤖 Solo (mod Doubao)','💬 Lobbychat','Sig noget...','👥 Venner','🌐 Alle spillere','Søg spillere...','🏆 Rangliste','Point 0','Online 0','Ping -','Kom ind: ','Langsom','Normal','Hurtig','Turbo','Gå ind i rummet','Du døde 💀','Point i denne runde:','Genopstå','👥 Spillere','Forlad rummet','💬 Rumchat','Chat (Enter for at sende)','⚙️ Indstillinger','Privat chat','Luk','Besked (Enter for at sende)','Send','Rummets adgangskode:','Skriv først et rumnavn','🔒 Låst','Vært {name} · {n}/{max}','Ingen rum endnu. Opret et!','🙋 {name} vil være din ven','🤝 Du og {name} er nu venner','💬 {name}: {text}','Accepter','Afvis','Chat','Anmodet','Tilføj ven','Ingen venner endnu. Tilføj en nedenfor','Ingen spiller med det navn','Ingen andre spillere endnu','Anmodning sendt','Anmodning mislykkedes','Indlæser…','Indlæsning mislykkedes','Ingen beskeder endnu. Sig hej!','Mig',' (dig)','Forbindelse mistet, forbinder igen…','Rummet er fuldt','Skriv først din e-mail','E-mail skal se ud som abc@example.com','E-mail kræves for at tilmelde sig','Sender…','Kunne ikke sende','Kode sendt til {email} (tjek spam)','{n} s','Send igen','Netværksfejl, kode ikke sendt','Tryk på “Send kode” og skriv de 6 cifre','Skriv de 4 tegn fra billedet','Noget gik galt','Tilmelding lykkedes, login mislykkedes','Netværksfejl','Konto og point slettes for altid. Sikker?','Skriv adgangskode for at bekræfte:','Konto slettet. Tak for spillet!','Sletning mislykkedes','Netværksfejl, intet slettet','Auto-rotation understøttes ikke, drej telefonen','Point {n}','Online {n}','Ping {n} ms','Snake Online – Multiplayer Battles & Download Center','Snake online','Multiplayer · Rumkampe · Leaderboards · Klienter på tværs af platforme','🖥️ Spil i browser','📱 Spil på mobilen','📦 Desktop-klienter','📱 Mobilkunder','🧩 Scratch / TurboWarp','Download','Snake Online.app · DMG-installationsprogram · Native WKWebView-vindue','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','snake-game · DEB-pakke · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (usigneret)','IPA · Selvsignering påkrævet · Installer med Sideloadly / AltStore','🎮 Scratch 3 projektfil','.sb3 · Åbn i TurboWarp, klik på det grønne flag · Webbuild i fuld skærm er altid opdateret','💡 Tips','Webversionen behøver ingen download - tilmeld dig / log ind / rum / chat / leaderboard','Fuldskærmsklient = indbygget TurboWarp + multiplayer-udvidelse; indtast brugernavn og adgangskode, når du bliver bedt om det','Webklient = hele webstedet indbygget; åbner direkte til login-skærmen','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','iOS IPA\'en er usigneret - signer den selv med Sideloadly / AltStore / Xcode','🐍 Snake Online · Multiplayer i realtid · Understøtter 50 ms ultra-tilstand'
    ],
    'el': [
      '🐍 Φιδάκι για πολλούς','Εγγραφή → Λόμπι → Δημιούργησε ή μπες σε δωμάτιο','Σύνδεση','Εγγραφή','Όνομα χρήστη','Κωδικός (4-32 χαρακτήρες)','Email (απαιτείται για εγγραφή)','6ψήφιος κωδικός','Αποστολή κωδικού','Γράψε τους 4 χαρακτήρες της εικόνας για εγγραφή','4 χαρακτήρες στην εικόνα','Άλλη εικόνα','εικόνα επαλήθευσης','⌨️ Υπολογιστής: βελάκια / WASD, κενό για αναγέννηση','🍎 Φάε για να μεγαλώσεις. Τοίχος, εσύ ή άλλο φίδι = τέλος','Επισκέπτης','Ρεκόρ {n}','Αποσύνδεση','Διαγραφή λογαριασμού','🏠 Δωμάτια','Ανανέωση','➕ Δημιουργία δωματίου','Όνομα δωματίου','Κωδικός (προαιρετικός)','Δημιουργία και είσοδος','🤖 Μόνος (με Doubao)','💬 Συνομιλία λόμπι','Πες κάτι...','👥 Φίλοι','🌐 Όλοι οι παίκτες','Αναζήτηση παικτών...','🏆 Κατάταξη','Πόντοι 0','Σε σύνδεση 0','Καθυστέρηση -','Είσοδος: ','Αργά','Κανονικά','Γρήγορα','Πολύ γρήγορα','Μπες στο δωμάτιο','Πέθανες 💀','Πόντοι γύρου:','Αναγέννηση','👥 Παίκτες','Έξοδος από δωμάτιο','💬 Συνομιλία δωματίου','Συνομιλία (Enter για αποστολή)','⚙️ Ρυθμίσεις','Ιδιωτική συνομιλία','Κλείσιμο','Μήνυμα (Enter για αποστολή)','Αποστολή','Κωδικός δωματίου:','Γράψε πρώτα όνομα δωματίου','🔒 Κλειδωμένο','Οικοδεσπότης {name} · {n}/{max}','Δεν υπάρχουν δωμάτια. Φτιάξε ένα!','🙋 Ο/Η {name} θέλει να γίνει φίλος σου','🤝 Εσύ και ο/η {name} είστε φίλοι','💬 {name}: {text}','Αποδοχή','Απόρριψη','Συνομιλία','Ζητήθηκε','Προσθήκη φίλου','Δεν έχεις φίλους. Πρόσθεσε έναν παρακάτω','Δεν υπάρχει παίκτης με αυτό το όνομα','Δεν υπάρχουν άλλοι παίκτες','Το αίτημα στάλθηκε','Το αίτημα απέτυχε','Φόρτωση…','Η φόρτωση απέτυχε','Δεν υπάρχουν μηνύματα. Πες γεια!','Εγώ',' (εσύ)','Αποσυνδέθηκε, επανασύνδεση…','Το δωμάτιο είναι γεμάτο','Γράψε πρώτα το email σου','Το email πρέπει να είναι σαν abc@example.com','Χρειάζεται email για εγγραφή','Αποστολή…','Δεν στάλθηκε','Ο κωδικός στάλθηκε στο {email} (δες spam)','{n} δευτ.','Αποστολή ξανά','Σφάλμα δικτύου, δεν στάλθηκε','Πάτησε «Αποστολή κωδικού» και γράψε τα 6 ψηφία','Γράψε τους 4 χαρακτήρες της εικόνας','Κάτι πήγε στραβά','Η εγγραφή έγινε, η σύνδεση όχι','Σφάλμα δικτύου','Ο λογαριασμός και οι πόντοι θα διαγραφούν για πάντα. Σίγουρα;','Γράψε τον κωδικό για επιβεβαίωση:','Ο λογαριασμός διαγράφηκε. Ευχαριστούμε που έπαιξες!','Η διαγραφή απέτυχε','Σφάλμα δικτύου, δεν διαγράφηκε','Δεν υποστηρίζεται αυτόματη περιστροφή, γύρνα το κινητό','Πόντοι {n}','Σε σύνδεση {n}','Καθυστέρηση {n}ms','Snake Online – Multiplayer Battles & Download Center','Snake Online','Πολλαπλοί παίκτες · Μάχες δωματίων · Πίνακες κατάταξης · Πελάτες πολλαπλών πλατφορμών','🖥️ Παίξτε στο πρόγραμμα περιήγησης','📱 Παίξτε στο κινητό','📦 Πελάτες για επιτραπέζιους υπολογιστές','📱 Πελάτες για κινητά','🧩 Scratch / TurboWarp','Λήψη','Snake Online.app · Πρόγραμμα εγκατάστασης DMG · Εγγενές παράθυρο WKWebView','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','snake-game · πακέτο DEB · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (ανυπόγραφο)','IPA · Απαιτείται αυτο-υπογραφή · Εγκατάσταση με Sideloadly / AltStore','🎮 Αρχείο έργου Scratch 3','.sb3 · Ανοίξτε στο TurboWarp, κάντε κλικ στην πράσινη σημαία · Η κατασκευή ιστού πλήρους οθόνης είναι πάντα ενημερωμένη','💡 Συμβουλές','Η έκδοση web δεν χρειάζεται λήψη — εγγραφείτε / συνδεθείτε / δωμάτια / συνομιλία / leaderboard','Πλήρης οθόνη πελάτης = ενσωματωμένη επέκταση TurboWarp + για πολλούς παίκτες. πληκτρολογήστε όνομα χρήστη και κωδικό πρόσβασης όταν σας ζητηθεί','Web client = ο πλήρης ενσωματωμένος ιστότοπος. ανοίγει κατευθείαν στην οθόνη σύνδεσης','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','Το iOS IPA δεν είναι υπογεγραμμένο — υπογράψτε το μόνοι σας με το Sideloadly / AltStore / Xcode','🐍 Snake Online · Multiplayer σε πραγματικό χρόνο · Υποστηρίζει λειτουργία ultra 50ms'
    ],
    'tr': [
      '🐍 Çok oyunculu yılan','Kayıt ol → Lobi → Oda oluştur veya katıl','Giriş','Kayıt ol','Kullanıcı adı','Şifre (4-32 karakter)','E-posta (kayıt için gerekli)','6 haneli kod','Kod gönder','Kayıt olmak için resimdeki 4 karakteri yaz','Resimdeki 4 karakter','Başka resim','doğrulama resmi','⌨️ Bilgisayar: oklar / WASD, boşluk = yeniden doğ','🍎 Yemek ye ve büyü. Duvar, kendin veya başka yılan = son','Misafir','Rekor {n}','Çıkış','Hesabı sil','🏠 Odalar','Yenile','➕ Oda oluştur','Oda adı','Şifre (isteğe bağlı)','Oluştur ve katıl','🤖 Tek kişi (Doubao’ya karşı)','💬 Lobi sohbeti','Bir şey söyle...','👥 Arkadaşlar','🌐 Tüm oyuncular','Oyuncu ara...','🏆 Sıralama','Puan 0','Çevrimiçi 0','Gecikme -','Giriş: ','Yavaş','Normal','Hızlı','Turbo','Odaya gir','Öldün 💀','Bu turun puanı:','Yeniden doğ','👥 Oyuncular','Odadan çık','💬 Oda sohbeti','Sohbet (Göndermek için Enter)','⚙️ Ayarlar','Özel sohbet','Kapat','Mesaj (Göndermek için Enter)','Gönder','Oda şifresi:','Önce oda adını yaz','🔒 Kilitli','Kurucu {name} · {n}/{max}','Henüz oda yok. Bir tane oluştur!','🙋 {name} arkadaşın olmak istiyor','🤝 Sen ve {name} artık arkadaşsınız','💬 {name}: {text}','Kabul et','Reddet','Sohbet','İstek gönderildi','Arkadaş ekle','Henüz arkadaş yok. Aşağıdan birini ekle','Bu isimde oyuncu yok','Henüz başka oyuncu yok','İstek gönderildi','İstek başarısız','Yükleniyor…','Yükleme başarısız','Henüz mesaj yok. Selam ver!','Ben',' (sen)','Bağlantı koptu, yeniden bağlanıyor…','Oda dolu','Önce e-postanı yaz','E-posta abc@example.com gibi olmalı','Kayıt için e-posta gerekli','Gönderiliyor…','Gönderilemedi','Kod {email} adresine gönderildi (spama bak)','{n} sn','Tekrar gönder','Ağ hatası, kod gönderilmedi','“Kod gönder”e bas ve 6 haneyi yaz','Resimdeki 4 karakteri yaz','Bir şeyler ters gitti','Kayıt oldu ama giriş başarısız','Ağ hatası','Hesap ve puanlar kalıcı olarak silinecek. Emin misin?','Onaylamak için şifreyi yaz:','Hesap silindi. Oynadığın için teşekkürler!','Silme başarısız','Ağ hatası, silinmedi','Otomatik döndürme desteklenmiyor, telefonu çevir','Puan {n}','Çevrimiçi {n}','Gecikme {n}ms','Snake Online – Çok Oyunculu Savaşlar ve İndirme Merkezi','Yılan Çevrimiçi','Çok oyunculu · Oda savaşları · Skor tabloları · Çapraz platform istemcileri','🖥️ Tarayıcıda oyna','📱 Mobil cihazda oyna','📦 Masaüstü istemcileri','📱 Mobil istemciler','🧩 Kazı Kazan / TurboWarp','İndir','Snake Online.app · DMG yükleyicisi · Yerel WKWebView penceresi','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','yılan oyunu · DEB paketi · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎iOS (imzasız)','IPA · Kendi kendine imzalama gerekli · Sideloadly / AltStore ile yükleyin','🎮 Scratch 3 proje dosyası','.sb3 · TurboWarp\'ta açın, yeşil bayrağa tıklayın · Tam ekran web yapısı her zaman günceldir','💡 İpuçları','Web sürümünün indirilmesi gerekmez; kaydolun / giriş yapın / odalar / sohbet / skor tablosu','Tam ekran istemci = yerleşik TurboWarp + çok oyunculu uzantı; istendiğinde kullanıcı adınızı ve şifrenizi girin','Web istemcisi = yerleşik sitenin tamamı; doğrudan giriş ekranına açılır','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','iOS IPA\'sı imzasızdır; Sideloadly / AltStore / Xcode ile kendiniz imzalayın','🐍 Snake Online · Gerçek zamanlı çok oyunculu · 50 ms ultra modu destekler'
    ],
    'no': [
      '🐍 Flerspiller-slange','Registrer → Lobby → Lag eller bli med i et rom','Logg inn','Registrer','Brukernavn','Passord (4-32 tegn)','E-post (kreves for registrering)','6-sifret kode','Send kode','Skriv de 4 tegnene i bildet for å registrere deg','4 tegn i bildet','Nytt bilde','bekreftelsesbilde','⌨️ Datamaskin: piler / WASD, mellomrom = gjenoppstå','🍎 Spis for å vokse. Vegg, deg selv eller en annen slange = slutt','Gjest','Rekord {n}','Logg ut','Slett konto','🏠 Rom','Oppdater','➕ Lag rom','Romnavn','Passord (valgfritt)','Lag og bli med','🤖 Alene (mot Doubao)','💬 Lobbyprat','Si noe...','👥 Venner','🌐 Alle spillere','Søk spillere...','🏆 Rangliste','Poeng 0','Pålogget 0','Ping -','Bli med: ','Treg','Normal','Rask','Turbo','Gå inn i rommet','Du døde 💀','Poeng denne runden:','Gjenoppstå','👥 Spillere','Forlat rommet','💬 Romprat','Prat (Enter for å sende)','⚙️ Innstillinger','Privat prat','Lukk','Melding (Enter for å sende)','Send','Rompassord:','Skriv et romnavn først','🔒 Låst','Vert {name} · {n}/{max}','Ingen rom ennå. Lag ett!','🙋 {name} vil være vennen din','🤝 Du og {name} er venner nå','💬 {name}: {text}','Godta','Avslå','Prat','Forespurt','Legg til venn','Ingen venner ennå. Legg til en nedenfor','Ingen spiller med det navnet','Ingen andre spillere ennå','Forespørsel sendt','Forespørsel feilet','Laster…','Lasting feilet','Ingen meldinger ennå. Si hei!','Meg',' (deg)','Frakoblet, kobler til igjen…','Rommet er fullt','Skriv e-posten din først','E-post må se ut som abc@example.com','E-post kreves for registrering','Sender…','Kunne ikke sende','Kode sendt til {email} (sjekk spam)','{n} s','Send igjen','Nettverksfeil, kode ikke sendt','Trykk «Send kode» og skriv de 6 sifrene','Skriv de 4 tegnene fra bildet','Noe gikk galt','Registrering ok, innlogging feilet','Nettverksfeil','Konto og poeng slettes for alltid. Sikker?','Skriv passord for å bekrefte:','Konto slettet. Takk for spillet!','Sletting feilet','Nettverksfeil, ikke slettet','Auto-rotasjon støttes ikke, snu telefonen','Poeng {n}','Pålogget {n}','Ping {n} ms','Snake Online – Flerspillerkamper og nedlastingssenter','Snake på nett','Flerspiller · Romkamper · Leaderboards · Klienter på tvers av plattformer','🖥️ Spill i nettleseren','📱 Spill på mobil','📦 Desktop-klienter','📱 Mobilkunder','🧩 Scratch / TurboWarp','Last ned','Snake Online.app · DMG-installasjonsprogram · Native WKWebView-vindu','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','snake-game · DEB-pakke · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (usignert)','IPA · Selvsignering kreves · Installer med Sideloadly / AltStore','🎮 Scratch 3 prosjektfil','.sb3 · Åpne i TurboWarp, klikk på det grønne flagget · Fullskjerms nettbygging er alltid oppdatert','💡 Tips','Nettversjonen trenger ingen nedlasting - registrer deg / logg inn / rom / chat / leaderboard','Fullskjermklient = innebygd TurboWarp + flerspillerutvidelse; skriv inn brukernavn og passord når du blir bedt om det','Nettklient = hele nettstedet innebygd; åpnes rett til påloggingsskjermen','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','iOS IPA er usignert - signer den selv med Sideloadly / AltStore / Xcode','🐍 Snake Online · Sanntids flerspiller · Støtter 50ms ultramodus'
    ],
    'ro': [
      '🐍 Șarpe multiplayer','Înregistrează-te → Lobby → Creează sau intră într-o cameră','Conectare','Înregistrare','Nume de utilizator','Parolă (4-32 caractere)','Email (obligatoriu la înregistrare)','Cod din 6 cifre','Trimite codul','Scrie cele 4 caractere din imagine ca să te înregistrezi','4 caractere din imagine','Altă imagine','imagine de verificare','⌨️ Calculator: săgeți / WASD, spațiu = renaștere','🍎 Mănâncă să crești. Perete, tu sau alt șarpe = sfârșit','Oaspete','Record {n}','Deconectare','Șterge contul','🏠 Camere','Reîncarcă','➕ Creează cameră','Numele camerei','Parolă (opțional)','Creează și intră','🤖 Singur (contra Doubao)','💬 Chat lobby','Spune ceva...','👥 Prieteni','🌐 Toți jucătorii','Caută jucători...','🏆 Clasament','Puncte 0','Online 0','Ping -','Intră: ','Lent','Normal','Rapid','Turbo','Intră în cameră','Ai murit 💀','Puncte runda asta:','Renaște','👥 Jucători','Ieși din cameră','💬 Chat cameră','Chat (Enter pentru trimitere)','⚙️ Setări','Chat privat','Închide','Mesaj (Enter pentru trimitere)','Trimite','Parola camerei:','Scrie mai întâi numele camerei','🔒 Cu parolă','Gazdă {name} · {n}/{max}','Încă nicio cameră. Creează una!','🙋 {name} vrea să-ți fie prieten','🤝 Tu și {name} sunteți prieteni acum','💬 {name}: {text}','Acceptă','Refuză','Chat','Trimis','Adaugă prieten','Încă niciun prieten. Adaugă unul mai jos','Nu există jucător cu acest nume','Încă niciun alt jucător','Cerere trimisă','Cererea a eșuat','Se încarcă…','Încărcarea a eșuat','Încă niciun mesaj. Salută!','Eu',' (tu)','Deconectat, se reconectează…','Camera este plină','Scrie mai întâi emailul','Emailul trebuie să fie ca abc@example.com','Emailul e necesar la înregistrare','Se trimite…','Nu s-a putut trimite','Cod trimis la {email} (verifică spam)','{n} s','Trimite din nou','Eroare de rețea, codul nu a fost trimis','Apasă „Trimite codul” și scrie cele 6 cifre','Scrie cele 4 caractere din imagine','Ceva a mers greșit','Înregistrare reușită, dar conectarea a eșuat','Eroare de rețea','Contul și punctele vor fi șterse definitiv. Sigur?','Scrie parola pentru confirmare:','Cont șters. Mulțumim că ai jucat!','Ștergerea a eșuat','Eroare de rețea, nu s-a șters','Rotirea automată nu e acceptată, rotește telefonul','Puncte {n}','Online {n}','Ping {n} ms','Snake Online – Bătălii multiplayer și centru de descărcare','Snake Online','Multiplayer · Bătălii în cameră · Clasamente · Clienți multiplatforme','🖥️ Joacă în browser','📱 Joacă pe mobil','📦 Clienți desktop','📱 Clienți de telefonie mobilă','🧩 Scratch / TurboWarp','Descărcați','Snake Online.app · Instalator DMG · Fereastra nativă WKWebView','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','joc-șarpe · Pachetul DEB · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (nesemnat)','IPA · Este necesară autosemnarea · Instalați cu Sideloadly / AltStore','🎮 Fișier proiect Scratch 3','.sb3 · Deschideți în TurboWarp, faceți clic pe steag verde · Crearea web pe ecran complet este întotdeauna actualizată','💡 Sfaturi','Versiunea web nu necesită descărcare - înscriere / autentificare / camere / chat / clasament','Client ecran complet = TurboWarp încorporat + extensie multiplayer; introduceți numele de utilizator și parola când vi se solicită','Web client = site-ul complet integrat; se deschide direct la ecranul de conectare','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','IPA iOS este nesemnat - semnați-l singur cu Sideloadly / AltStore / Xcode','🐍 Snake Online · Multiplayer în timp real · Acceptă modul ultra de 50 ms'
    ],
    'ka': [
      '🐍 მრავალმოთამაშიანი გველი','რეგისტრაცია → ლობი → შექმენი ან შეუერთდი ოთახს','შესვლა','რეგისტრაცია','მომხმარებლის სახელი','პაროლი (4-32 სიმბოლო)','ელფოსტა (საჭიროა რეგისტრაციისთვის)','6-ნიშნა კოდი','კოდის გაგზავნა','ჩაწერე სურათის 4 სიმბოლო რეგისტრაციისთვის','4 სიმბოლო სურათზე','სხვა სურათი','ვერიფიკაციის სურათი','⌨️ კომპიუტერი: ისრები / WASD, space = აღდგომა','🍎 ჭამე და გაიზარდე. კედელი, შენ თვითონ ან სხვა გველი = დასასრული','სტუმარი','რეკორდი {n}','გასვლა','ანგარიშის წაშლა','🏠 ოთახები','განახლება','➕ ოთახის შექმნა','ოთახის სახელი','პაროლი (არასავალდებულო)','შექმნა და შესვლა','🤖 მარტო (დუბაოს წინააღმდეგ)','💬 ლობის ჩატი','თქვი რამე...','👥 მეგობრები','🌐 ყველა მოთამაშე','მოთამაშეების ძებნა...','🏆 რეიტინგი','ქულები 0','ონლაინ 0','პინგი -','შესვლა: ','ნელა','ჩვეულებრივი','სწრაფად','ძალიან სწრაფად','ოთახში შესვლა','მოკვდი 💀','ამ რაუნდის ქულები:','აღდგომა','👥 მოთამაშეები','ოთახიდან გასვლა','💬 ოთახის ჩატი','ჩატი (Enter გაგზავნა)','⚙️ პარამეტრები','პირადი ჩატი','დახურვა','შეტყობინება (Enter გაგზავნა)','გაგზავნა','ოთახის პაროლი:','ჯერ ოთახის სახელი ჩაწერე','🔒 ჩაკეტილი','მასპინძელი {name} · {n}/{max}','ჯერ არცერთი ოთახი. შექმენი ერთი!','🙋 {name} შენი მეგობარი უნდა იყოს','🤝 შენ და {name} ახლა მეგობრები ხართ','💬 {name}: {text}','მიღება','უარი','ჩატი','გაგზავნილია','მეგობრის დამატება','ჯერ მეგობრები არ გყავს. დაამატე ქვემოთ','ასეთი სახელის მოთამაშე არ არის','ჯერ სხვა მოთამაშეები არ არიან','მოთხოვნა გაგზავნილია','მოთხოვნა ვერ გაიგზავნა','იტვირთება…','ჩატვირთვა ვერ მოხდა','ჯერ შეტყობინებები არ არის. მიესალმე!','მე',' (შენ)','კავშირი გაწყდა, ხელახლა ვუკავშირდები…','ოთახი სავსეა','ჯერ ელფოსტა ჩაწერე','ელფოსტა უნდა იყოს როგორც abc@example.com','რეგისტრაციისთვის ელფოსტა საჭიროა','იგზავნება…','ვერ გაიგზავნა','კოდი გაიგზავნა {email}-ზე (შეამოწმე სპამი)','{n} წმ','ხელახლა გაგზავნა','ქსელის შეცდომა, კოდი არ გაიგზავნა','დააჭირე „კოდის გაგზავნა“ და ჩაწერე 6 ციფრი','ჩაწერე სურათის 4 სიმბოლო','რაღაც არასწორად წავიდა','რეგისტრაცია შესრულდა, შესვლა ვერ მოხდა','ქსელის შეცდომა','ანგარიში და ქულები სამუდამოდ წაიშლება. დარწმუნებული ხარ?','დასადასტურებლად ჩაწერე პაროლი:','ანგარიში წაშლილია. მადლობა თამაშისთვის!','წაშლა ვერ მოხდა','ქსელის შეცდომა, არ წაიშალა','ავტომატური ბრუნვა არ არის მხარდაჭერილი, მოატრიალე ტელეფონი','ქულები {n}','ონლაინ {n}','პინგი {n}მმ','Snake Online – Multiplayer Battles & Download Center','Snake ონლაინ','მრავალმოთამაშიანი · ოთახის ბრძოლები · ლიდერბორდები · პლატფორმის კლიენტები','🖥️ ითამაშეთ ბრაუზერში','📱 ითამაშეთ მობილურზე','📦 დესკტოპ კლიენტები','📱 მობილური კლიენტები','🧩 Scratch / TurboWarp','ჩამოტვირთვა','Snake Online.app · DMG ინსტალერი · მშობლიური WKWebView ფანჯარა','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','გველის თამაში · DEB პაკეტი · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (ხელმოუწერელი)','IPA · საჭიროა თვითმოწერა · დააინსტალირეთ Sideloadly / AltStore-ით','🎮 Scratch 3 პროექტის ფაილი','.sb3 · გახსენით TurboWarp-ში, დააწკაპუნეთ მწვანე დროშაზე · სრულეკრანიანი ვებ-კონსტრუქცია ყოველთვის განახლებულია','💡 რჩევები','ვებ ვერსიას არ სჭირდება ჩამოტვირთვა — დარეგისტრირდით / შედით / ოთახები / ჩატი / ლიდერბორდი','სრული ეკრანის კლიენტი = ჩაშენებული TurboWarp + მრავალმოთამაშიანი გაფართოება; მოთხოვნისას შეიყვანეთ მომხმარებლის სახელი და პაროლი','ვებ კლიენტი = ჩაშენებული სრული საიტი; იხსნება პირდაპირ შესვლის ეკრანზე','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','iOS IPA ხელმოუწერელია — ხელი მოაწერეთ მას Sideloadly / AltStore / Xcode-ით','🐍 Snake Online · რეალურ დროში მულტიპლეერი · 50ms ულტრა რეჟიმის მხარდაჭერა'
    ],
    'af': [
      '🐍 Multiplayer-slang','Registreer → Lobby → Skep of sluit by ’n kamer aan','Teken in','Registreer','Gebruikersnaam','Wagwoord (4-32 karakters)','E-pos (nodig om te registreer)','6-syferkode','Stuur kode','Tik die 4 karakters in die prent om te registreer','4 karakters in die prent','Nuwe prent','verifikasieprent','⌨️ Rekenaar: pyle / WASD, spasie = herleef','🍎 Eet om te groei. Muur, jy self of ’n ander slang = einde','Gas','Rekord {n}','Teken uit','Vee rekening uit','🏠 Kamers','Verfris','➕ Skep kamer','Kamernaam','Wagwoord (opsioneel)','Skep en sluit aan','🤖 Alleen (teen Doubao)','💬 Lobbygesprek','Sê iets...','👥 Vriende','🌐 Alle spelers','Soek spelers...','🏆 Ranglys','Punte 0','Aanlyn 0','Ping -','Betree: ','Stadig','Normaal','Vinnig','Turbo','Gaan kamer in','Jy het gesterf 💀','Punte hierdie ronde:','Herleef','👥 Spelers','Verlaat kamer','💬 Kamergesprek','Gesprek (Enter om te stuur)','⚙️ Instellings','Privaat gesprek','Maak toe','Boodskap (Enter om te stuur)','Stuur','Kamerwagwoord:','Tik eers ’n kamernaam','🔒 Gesluit','Gasheer {name} · {n}/{max}','Nog geen kamers. Skep een!','🙋 {name} wil jou vriend wees','🤝 Jy en {name} is nou vriende','💬 {name}: {text}','Aanvaar','Weier','Gesprek','Aangevra','Voeg vriend by','Nog geen vriende. Voeg een hieronder by','Geen speler met daardie naam nie','Nog geen ander spelers nie','Versoek gestuur','Versoek misluk','Laai…','Laai misluk','Nog geen boodskappe. Sê hallo!','Ek',' (jy)','Verbinding verloor, herverbind…','Kamer is vol','Tik eers jou e-pos','E-pos moet soos abc@example.com lyk','E-pos is nodig om te registreer','Stuur…','Kon nie stuur nie','Kode gestuur na {email} (kyk gemorspos)','{n} s','Stuur weer','Netwerkfout, kode nie gestuur nie','Druk “Stuur kode” en tik die 6 syfers','Tik die 4 karakters uit die prent','Iets het verkeerd gegaan','Registrasie reg, maar inteken misluk','Netwerkfout','Rekening en punte word vir altyd uitgevee. Seker?','Tik wagwoord om te bevestig:','Rekening uitgevee. Dankie vir speel!','Uitvee misluk','Netwerkfout, niks uitgevee nie','Outo-draai nie ondersteun nie, draai jou foon','Punte {n}','Aanlyn {n}','Ping {n} ms','Snake Online – Multiplayer-gevegte en aflaaisentrum','Slang aanlyn','Multispeler · Kamergevegte · Ranglyste · Kruisplatformkliënte','🖥️ Speel in blaaier','📱 Speel op selfoon','📦 Desktop-kliënte','📱 Mobiele kliënte','🧩 Kras / TurboWarp','Laai af','Snake Online.app · DMG-installeerder · Inheemse WKWebView-venster','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','slangspeletjie · DEB-pakket · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (ongeteken)','IPA · Self-teken vereis · Installeer met Sideloadly / AltStore','🎮 Kras 3 projeklêer','.sb3 · Maak oop in TurboWarp, klik op die groen vlag · Volskerm-webbou is altyd op datum','💡 Wenke','Die webweergawe hoef nie afgelaai te word nie - teken aan / meld aan / kamers / klets / ranglys','Volskermkliënt = ingeboude TurboWarp + multiplayer-uitbreiding; voer gebruikersnaam en wagwoord in wanneer gevra word','Webkliënt = die volledige webwerf wat ingebou is; maak reguit oop na die aanmeldskerm','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','Die iOS IPA is ongeteken - teken dit self met Sideloadly / AltStore / Xcode','🐍 Slang aanlyn · Intydse multiplayer · Ondersteun 50ms ultra-modus'
    ],
    'sq': [
      '🐍 Gjarpri shumëlojtarësh','Regjistrohu → Lobi → Krijo ose hyr në dhomë','Hyr','Regjistrohu','Emri i përdoruesit','Fjalëkalimi (4-32 karaktere)','Email (i detyrueshëm për regjistrim)','Kod 6-shifror','Dërgo kodin','Shkruaj 4 karakteret në foto për t’u regjistruar','4 karakteret në foto','Foto tjetër','foto verifikimi','⌨️ Kompjuter: shigjetat / WASD, hapësira = ringjallje','🍎 Ha ushqim për t’u rritur. Muri, ti vetë ose gjarpër tjetër = fund','Mysafir','Rekordi {n}','Dil','Fshi llogarinë','🏠 Dhomat','Rifresko','➕ Krijo dhomë','Emri i dhomës','Fjalëkalimi (opsional)','Krijo dhe hyr','🤖 Vetëm (kundër Doubao)','💬 Biseda e lobit','Thuaj diçka...','👥 Miqtë','🌐 Të gjithë lojtarët','Kërko lojtarë...','🏆 Renditja','Pikët 0','Online 0','Ping -','Hyr: ','Ngadalë','Normal','Shpejt','Turbo','Hyr në dhomë','Ke vdekur 💀','Pikët e këtij raundi:','Ringjallu','👥 Lojtarët','Dil nga dhoma','💬 Biseda e dhomës','Bisedë (Enter për të dërguar)','⚙️ Cilësimet','Bisedë private','Mbyll','Mesazh (Enter për të dërguar)','Dërgo','Fjalëkalimi i dhomës:','Shkruaj fillimisht emrin e dhomës','🔒 Me fjalëkalim','Pritësi {name} · {n}/{max}','Nuk ka dhoma. Krijo një!','🙋 {name} dëshiron të jetë miku yt','🤝 Ti dhe {name} jeni miq tani','💬 {name}: {text}','Prano','Refuzo','Bisedë','Kërkuar','Shto mik','Nuk ke miq. Shto një më poshtë','Nuk ka lojtar me atë emër','Nuk ka lojtarë të tjerë','Kërkesa u dërgua','Kërkesa dështoi','Duke u ngarkuar…','Ngarkimi dështoi','Nuk ka mesazhe. Përshëndet!','Unë',' (ti)','U shkëput, po rilidhet…','Dhoma është plot','Shkruaj emailin më parë','Emaili duhet si abc@example.com','Emaili kërkohet për regjistrim','Duke dërguar…','Nuk u dërgua','Kodi u dërgua në {email} (kontrollo spam)','{n} s','Dërgo përsëri','Gabim rrjeti, kodi nuk u dërgua','Shtyp “Dërgo kodin” dhe shkruaj 6 shifrat','Shkruaj 4 karakteret e fotos','Diçka shkoi keq','Regjistrimi u krye, hyrja dështoi','Gabim rrjeti','Llogaria dhe pikët do të fshihen përgjithmonë. Je i sigurt?','Shkruaj fjalëkalimin për konfirmim:','Llogaria u fshi. Faleminderit që luajte!','Fshirja dështoi','Gabim rrjeti, nuk u fshi','Rrotullimi automatik nuk mbështetet, rrotullo telefonin','Pikët {n}','Online {n}','Ping {n} ms','Snake Online – Betejat me shumë lojtarë dhe Qendra e shkarkimit','Snake Online','Multiplayer · Betejat e dhomave · Tabelat e drejtuesve · Klientët ndër-platformë','🖥️ Luaj në shfletues','📱 Luaj në celular','📦 Klientë desktop','📱 Klientë celularë','🧩 Scratch / TurboWarp','Shkarkoni','Snake Online.app · Instaluesi DMG · Dritarja vendase WKWebView','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','lojë gjarpëri · paketë DEB · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (i panënshkruar)','IPA · Kërkohet vetë-nënshkrimi · Instalo me Sideloadly / AltStore','🎮 Scratch 3 project','.sb3 · Hape në TurboWarp, kliko flamurin jeshil · Ndërtimi i uebit me ekran të plotë është gjithmonë i përditësuar','💡 Këshilla','Versioni i uebit nuk ka nevojë për shkarkim - regjistrohu / identifikohu / dhoma / biseda / tabela drejtuese','Klient me ekran të plotë = TurboWarp i integruar + zgjatje me shumë lojtarë; shkruani emrin e përdoruesit dhe fjalëkalimin kur ju kërkohet','Web klient = faqja e plotë e integruar; hapet direkt në ekranin e hyrjes','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','IPA-ja e iOS është e panënshkruar — nënshkruani vetë me Sideloadly / AltStore / Xcode','🐍 Snake Online · Lojë me shumë lojtarë në kohë reale · Mbështet modalitetin ultra 50ms'
    ],
    'am': [
      '🐍 ባለብዙ ተጫዋች እባብ','ይመዝገቡ → ሎቢ → ክፍል ይፍጠሩ ወይም ይቀላቀሉ','ግባ','ይመዝገቡ','የተጠቃሚ ስም','የይለፍ ቃል (4-32 ፊደሎች)','ኢሜይል (ለምዝገባ ያስፈልጋል)','ባለ6 አሃዝ ኮድ','ኮድ ላክ','ለመመዝገብ በምስሉ ያሉትን 4 ፊደሎች ይጻፉ','በምስሉ ያሉ 4 ፊደሎች','ሌላ ምስል','የማረጋገጫ ምስል','⌨️ ኮምፒውተር፦ ቀስቶች / WASD፣ ስፔስ = እንደገና መኖር','🍎 ለማደግ ይብሉ። ግድግዳ፣ እራስዎ ወይም ሌላ እባብ = መጨረሻ','እንግዳ','ከፍተኛ {n}','ውጣ','መለያ ሰርዝ','🏠 ክፍሎች','አድስ','➕ ክፍል ፍጠር','የክፍሉ ስም','የይለፍ ቃል (አማራጭ)','ፍጠር እና ተቀላቀል','🤖 ብቻዬን (ከዱባኦ ጋር)','💬 የሎቢ ውይይት','የሆነ ተናገር...','👥 ጓደኞች','🌐 ሁሉም ተጫዋቾች','ተጫዋቾችን ፈልግ...','🏆 ደረጃ ሰንጠረዥ','ነጥብ 0','በመስመር 0','ፒንግ -','ግባ፦ ','ቀስ','መደበኛ','ፈጣን','በጣም ፈጣን','ክፍል ግባ','ሞተሃል 💀','የዚህ ዙር ነጥብ፦','እንደገና ተነሳ','👥 ተጫዋቾች','ክፍሉን ልቀቅ','💬 የክፍል ውይይት','ውይይት (Enter ለመላክ)','⚙️ ቅንብሮች','የግል ውይይት','ዝጋ','መልእክት (Enter ለመላክ)','ላክ','የክፍል የይለፍ ቃል፦','መጀመሪያ የክፍል ስም ይጻፉ','🔒 ተቆልፏል','አስተናጋጅ {name} · {n}/{max}','እስካሁን ክፍል የለም። አንዱን ፍጠር!','🙋 {name} ጓደኛዎ መሆን ይፈልጋል','🤝 አንተና {name} አሁን ጓደኞች ናችሁ','💬 {name}: {text}','ተቀበል','አትቀበል','ውይይት','ተጠይቋል','ጓደኛ ጨምር','እስካሁን ጓደኛ የለም። ከታች አንዱን ጨምር','በዚህ ስም ተጫዋች የለም','እስካሁን ሌሎች ተጫዋቾች የሉም','ጥያቄ ተልኳል','ጥያቄ አልተሳካም','በመጫን ላይ…','መጫን አልተሳካም','እስካሁን መልእክት የለም። ሰላም በል!','እኔ',' (አንተ)','ግንኙነት ተቋርጧል፣ በድጋሚ በመገናኘት ላይ…','ክፍሉ ሙሉ ነው','መጀመሪያ ኢሜይልዎን ይጻፉ','ኢሜይል እንደ abc@example.com መሆን አለበት','ለመመዝገብ ኢሜይል ያስፈልጋል','በመላክ ላይ…','መላክ አልተቻለም','ኮድ ወደ {email} ተልኳል (ስፓምን ተመልከት)','{n} ሰከንድ','እንደገና ላክ','የኔትወርክ ስህተት፣ ኮድ አልተላከም','“ኮድ ላክ” ን ተጭነህ 6 አሃዞችን ጻፍ','በምስሉ ያሉትን 4 ፊደሎች ጻፍ','የሆነ ችግር ተፈጥሯል','ተመዝግበዋል ግን መግባት አልተሳካም','የኔትወርክ ስህተት','መለያውና ነጥቦቹ ለዘላለም ይሰረዛሉ። እርግጠኛ ነህ?','ለማረጋገጥ የይለፍ ቃል ጻፍ፦','መለያ ተሰርዟል። ስለተጫወትክ አመሰግናለሁ!','መሰረዝ አልተሳካም','የኔትወርክ ስህተት፣ አልተሰረዘም','ራስሰር ማሽከርከር አይደገፍም፣ ስልኩን አዙር','ነጥብ {n}','በመስመር {n}','ፒንግ {n} ሚሴ','እባብ በመስመር ላይ - ባለብዙ ተጫዋች ውጊያዎች እና የማውረድ ማእከል','እባብ በመስመር ላይ','ባለብዙ ተጫዋች · የክፍል ውጊያዎች · የመሪዎች ሰሌዳዎች · የመድረክ ተሻጋሪ ደንበኞች','🖥️ በአሳሽ ውስጥ ይጫወቱ','📱 በሞባይል ይጫወቱ','📦 የዴስክቶፕ ደንበኞች','📱 የሞባይል ደንበኞች','🧩 Scratch / TurboWarp','አውርድ','Snake Online.app · DMG ጫኚ · ቤተኛ WKWebView መስኮት','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','የእባብ ጨዋታ · DEB ጥቅል · ዴቢያን / ኡቡንቱ / Deepin','com.snake.game · APK · አንድሮይድ 5.0+','🍎 iOS (ያልተፈረመ)','IPA · ራስን መፈረም ያስፈልጋል · ከጎን መጫን / AltStore ጋር ጫን','🎮 የጭረት 3 የፕሮጀክት ፋይል','.sb3 · በ TurboWarp ውስጥ ይክፈቱ፣ አረንጓዴውን ባንዲራ ጠቅ ያድርጉ · የሙሉ ስክሪን ድር ግንባታ ሁልጊዜ ወቅታዊ ነው።','💡 ጠቃሚ ምክሮች','የድር ሥሪት ምንም ማውረድ አያስፈልገውም - ይመዝገቡ / ይግቡ / ክፍሎች / ውይይት / የመሪዎች ሰሌዳ','ባለ ሙሉ ማያ ገጽ ደንበኛ = አብሮ የተሰራ TurboWarp + ባለብዙ ተጫዋች ቅጥያ; ሲጠየቁ የተጠቃሚ ስም እና የይለፍ ቃል ያስገቡ','የድር ደንበኛ = የተገነባው ሙሉ ጣቢያ; በቀጥታ ወደ የመግቢያ ማያ ገጽ ይከፈታል','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','የiOS አይፒኤ አልተፈረመም - በ Sideloadly / AltStore / Xcode እራስዎ ይፈርሙ','🐍 Snake Online · Real-time Multiplayer · 50ms ultra mode ይደግፋል'
    ],
    'az': [
      '🐍 Çoxoyunçulu ilan','Qeydiyyat → Lobi → Otaq yarat və ya qoşul','Daxil ol','Qeydiyyat','İstifadəçi adı','Şifrə (4-32 simvol)','E-poçt (qeydiyyat üçün lazımdır)','6 rəqəmli kod','Kodu göndər','Qeydiyyat üçün şəkildəki 4 simvolu yaz','Şəkildəki 4 simvol','Başqa şəkil','təsdiq şəkli','⌨️ Kompüter: oxlar / WASD, boşluq = yenidən doğul','🍎 Yemək ye və böyü. Divar, özün və ya başqa ilan = son','Qonaq','Rekord {n}','Çıxış','Hesabı sil','🏠 Otaqlar','Yenilə','➕ Otaq yarat','Otağın adı','Şifrə (istəyə bağlı)','Yarat və qoşul','🤖 Tək (Doubao ilə)','💬 Lobi söhbəti','Nəsə de...','👥 Dostlar','🌐 Bütün oyunçular','Oyunçu axtar...','🏆 Liderlər lövhəsi','Xal 0','Onlayn 0','Ping -','Daxil ol: ','Yavaş','Normal','Sürətli','Turbo','Otağa gir','Öldün 💀','Bu raundun xalı:','Yenidən doğul','👥 Oyunçular','Otaqdan çıx','💬 Otaq söhbəti','Söhbət (Göndərmək üçün Enter)','⚙️ Ayarlar','Şəxsi söhbət','Bağla','Mesaj (Göndərmək üçün Enter)','Göndər','Otaq şifrəsi:','Əvvəlcə otaq adı yaz','🔒 Kilidli','Ev sahibi {name} · {n}/{max}','Hələ otaq yoxdur. Birini yarat!','🙋 {name} dostun olmaq istəyir','🤝 Sən və {name} artıq dostsunuz','💬 {name}: {text}','Qəbul et','Rədd et','Söhbət','Sorğu göndərildi','Dost əlavə et','Hələ dostun yoxdur. Aşağıdan birini əlavə et','Bu adda oyunçu yoxdur','Hələ başqa oyunçu yoxdur','Sorğu göndərildi','Sorğu alınmadı','Yüklənir…','Yükləmə alınmadı','Hələ mesaj yoxdur. Salam de!','Mən',' (sən)','Əlaqə kəsildi, yenidən qoşuluram…','Otaq doludur','Əvvəlcə e-poçtunu yaz','E-poçt abc@example.com kimi olmalıdır','Qeydiyyat üçün e-poçt lazımdır','Göndərilir…','Göndərilə bilmədi','Kod {email} ünvanına göndərildi (spama bax)','{n} san','Yenidən göndər','Şəbəkə xətası, kod göndərilmədi','“Kodu göndər” düyməsini bas və 6 rəqəmi yaz','Şəkildəki 4 simvolu yaz','Nəsə səhv getdi','Qeydiyyat oldu, giriş alınmadı','Şəbəkə xətası','Hesab və xallar birdəfəlik silinəcək. Əminsən?','Təsdiq üçün şifrəni yaz:','Hesab silindi. Oynadığın üçün təşəkkürlər!','Silinmə alınmadı','Şəbəkə xətası, silinmədi','Avtomatik fırlanma dəstəklənmir, telefonu çevir','Xal {n}','Onlayn {n}','Ping {n} ms','Snake Online – Çox Oyunçulu Döyüşlər və Yükləmə Mərkəzi','Snake Online','Multiplayer · Otaq döyüşləri · Liderlər lövhələri · Platformalar arası müştərilər','🖥️ Brauzerdə oynayın','📱 Mobildə oynayın','📦 Masaüstü müştərilər','📱 Mobil müştərilər','🧩 Scratch / TurboWarp','Yüklə','Snake Online.app · DMG quraşdırıcısı · Yerli WKWebView pəncərəsi','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','ilan oyunu · DEB paketi · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (imzasız)','IPA · Öz-özünə işarə tələb olunur · Sideloadly / AltStore ilə quraşdırın','🎮 Scratch 3 layihə faylı','.sb3 · TurboWarp-da açın, yaşıl bayraq üzərinə klikləyin · Tam ekran veb quruluşu həmişə yenilənir','💡 Məsləhətlər','Veb versiyasını yükləməyə ehtiyac yoxdur - qeydiyyatdan keçin / daxil olun / otaqlar / söhbət / liderlər lövhəsi','Tam ekran müştəri = daxili TurboWarp + multiplayer genişləndirilməsi; istənildikdə istifadəçi adı və parol daxil edin','Veb müştəri = quraşdırılmış tam sayt; birbaşa giriş ekranına açılır','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','iOS IPA imzasızdır - Sideloadly / AltStore / Xcode ilə özünüz imzalayın','🐍 Snake Online · Real vaxt rejimində multiplayer · 50ms ultra rejimi dəstəkləyir'
    ],
    'be': [
      '🐍 Шматкарыстальніцкая змейка','Рэгістрацыя → Лобі → Ствары або далучыся да пакоя','Увайсці','Рэгістрацыя','Імя карыстальніка','Пароль (4-32 сімвалы)','Пошта (патрэбна для рэгістрацыі)','Код з 6 лічбаў','Адправіць код','Увядзі 4 сімвалы з карцінкі, каб зарэгістравацца','4 сімвалы з карцінкі','Іншая карцінка','карцінка-капча','⌨️ Камп’ютар: стрэлкі / WASD, прабел — адраджэнне','🍎 Еш ежу, каб расці. Сцяна, ты сам або іншая змейка = канец','Госць','Рэкорд {n}','Выйсці','Выдаліць акаўнт','🏠 Пакой','Абнавіць','➕ Стварыць пакой','Назва пакоя','Пароль (неабавязкова)','Стварыць і ўвайсці','🤖 Адзін (супраць Дубао)','💬 Чат лобі','Напішы што-небудзь...','👥 Сябры','🌐 Усе гульцы','Пошук гульцоў...','🏆 Рэйтынг','Ачкі 0','Анлайн 0','Пінг -','Уваход: ','Павольна','Звычайна','Хутка','Вельмі хутка','Увайсці ў пакой','Ты загінуў 💀','Ачкі за гульню:','Адрадзіцца','👥 Гульцы','Выйсці з пакоя','💬 Чат пакоя','Чат (Enter — адправіць)','⚙️ Налады','Асабісты чат','Закрыць','Паведамленне (Enter — адправіць)','Адправіць','Пароль пакоя:','Спачатку ўвядзі назву пакоя','🔒 З паролем','Гаспадар {name} · {n}/{max}','Пакояў пакуль няма. Ствары адзін!','🙋 {name} хоча дадаць цябе ў сябры','🤝 Цяпер вы з {name} сябры','💬 {name}: {text}','Прыняць','Адхіліць','Чат','Запыт адпраўлены','Дадаць сябра','Сяброў пакуль няма. Дадай кагосьці ніжэй','Гульца з такім імем не знойдзена','Іншых гульцоў пакуль няма','Запыт адпраўлены','Запыт не ўдаўся','Загрузка…','Не ўдалося загрузіць','Паведамленняў пакуль няма. Павітайся!','Я',' (ты)','Сувязь страчана, падключаемся…','Пакой запоўнены','Спачатку ўвядзі пошту','Пошта павінна быць як abc@example.com','Для рэгістрацыі патрэбна пошта','Адпраўляем…','Не ўдалося адправіць','Код адпраўлены на {email} (правер спам)','{n} с','Адправіць зноў','Памылка сеткі, код не адпраўлены','Націсні «Адправіць код» і ўвядзі 6 лічбаў','Увядзі 4 сімвалы з карцінкі','Нешта пайшло не так','Рэгістрацыя прайшла, але ўваход не ўдаўся','Памылка сеткі','Акаўнт і рэкорды выдаляцца назаўсёды. Дакладна?','Увядзі пароль для пацверджання:','Акаўнт выдалены. Дзякуй за гульню!','Не ўдалося выдаліць','Памылка сеткі, не выдалена','Аўтапаварот не падтрымліваецца, павярні тэлефон','Ачкі {n}','Анлайн {n}','Пінг {n} мс','Snake Online – шматкарыстальніцкія бітвы і цэнтр загрузак','Змейка онлайн','Шматкарыстальніцкая гульня · Бітвы ў пакоях · Табліцы лідэраў · Кросплатформенныя кліенты','🖥️ Гуляць у браўзеры','📱 Гуляйце на мабільным тэлефоне','📦 Настольныя кліенты','📱 Мабільныя кліенты','🧩 Скрэтч / TurboWarp','Спампаваць','Snake Online.app · Праграма ўсталёўкі DMG · Уласнае акно WKWebView','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','гульня-змея · Пакет DEB · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (без подпісу)','IPA · Патрабуецца самападпісванне · Усталяваць з дапамогай Sideloadly / AltStore','🎮 Файл праекта Scratch 3','.sb3 · Адкрыйце ў TurboWarp, пстрыкніце зялёны сцяг · Поўнаэкранная вэб-зборка заўсёды актуальная','💡 Парады','Вэб-версію спампоўваць не трэба — зарэгіструйцеся / увайдзіце / пакоі / чат / табліцу лідэраў','Поўнаэкранны кліент = убудаваны TurboWarp + шматкарыстальніцкае пашырэнне; увядзіце імя карыстальніка і пароль, калі будзе прапанавана','Вэб-кліент = убудаваны поўны сайт; адкрываецца прама на экране ўваходу','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','IPA для iOS непадпісаны — падпішыце яго самастойна з дапамогай Sideloadly / AltStore / Xcode','🐍 Snake Online · Шматкарыстальніцкая гульня ў рэжыме рэальнага часу · Падтрымлівае ультрарэжым 50 мс'
    ],
    'bn': [
      '🐍 মাল্টিপ্লেয়ার সাপ','সাইন আপ → লবি → রুম বানাও বা যোগ দাও','লগ ইন','সাইন আপ','ইউজারনেম','পাসওয়ার্ড (৪-৩২ অক্ষর)','ইমেল (সাইন আপে দরকার)','৬ সংখ্যার কোড','কোড পাঠাও','সাইন আপ করতে ছবির ৪টি অক্ষর লেখো','ছবির ৪টি অক্ষর','অন্য ছবি','যাচাইয়ের ছবি','⌨️ কম্পিউটার: তীর / WASD, স্পেস = আবার জন্ম','🍎 খাও এবং বড় হও। দেয়াল, নিজে বা অন্য সাপ = শেষ','অতিথি','সেরা {n}','লগ আউট','অ্যাকাউন্ট মুছো','🏠 রুম','রিফ্রেশ','➕ রুম বানাও','রুমের নাম','পাসওয়ার্ড (ঐচ্ছিক)','বানাও ও যোগ দাও','🤖 একা (দোবাওয়ের সাথে)','💬 লবি চ্যাট','কিছু বলো...','👥 বন্ধু','🌐 সব খেলোয়াড়','খেলোয়াড় খোঁজো...','🏆 লিডারবোর্ড','স্কোর ০','অনলাইন ০','পিং -','প্রবেশ: ','ধীর','স্বাভাবিক','দ্রুত','খুব দ্রুত','রুমে ঢুকো','তুমি মরে গেছো 💀','এই রাউন্ডের স্কোর:','আবার জন্ম','👥 খেলোয়াড়','রুম ছাড়ো','💬 রুম চ্যাট','চ্যাট (Enter পাঠাতে)','⚙️ সেটিংস','ব্যক্তিগত চ্যাট','বন্ধ','বার্তা (Enter পাঠাতে)','পাঠাও','রুমের পাসওয়ার্ড:','আগে রুমের নাম লেখো','🔒 লক করা','হোস্ট {name} · {n}/{max}','এখনো রুম নেই। একটা বানাও!','🙋 {name} তোমার বন্ধু হতে চায়','🤝 তুমি আর {name} এখন বন্ধু','💬 {name}: {text}','গ্রহণ','প্রত্যাখ্যান','চ্যাট','অনুরোধ পাঠানো','বন্ধু যোগ করো','এখনো বন্ধু নেই। নিচে একজনকে যোগ করো','এই নামে কোনো খেলোয়াড় নেই','এখনো অন্য খেলোয়াড় নেই','অনুরোধ পাঠানো হয়েছে','অনুরোধ ব্যর্থ','লোড হচ্ছে…','লোড ব্যর্থ','এখনো কোনো বার্তা নেই। হাই বলো!','আমি',' (তুমি)','সংযোগ কেটে গেছে, আবার যুক্ত হচ্ছে…','রুম ভরা','আগে ইমেল লেখো','ইমেল abc@example.com এর মতো হতে হবে','সাইন আপে ইমেল দরকার','পাঠানো হচ্ছে…','পাঠানো যায়নি','{email} এ কোড পাঠানো হয়েছে (স্প্যাম দেখো)','{n} সেকেন্ড','আবার পাঠাও','নেটওয়ার্ক সমস্যা, কোড পাঠানো হয়নি','“কোড পাঠাও” চেপে ৬টি সংখ্যা লেখো','ছবির ৪টি অক্ষর লেখো','কিছু ভুল হয়েছে','সাইন আপ হয়েছে, লগ ইন ব্যর্থ','নেটওয়ার্ক সমস্যা','অ্যাকাউন্ট ও স্কোর চিরতরে মুছে যাবে। নিশ্চিত?','নিশ্চিত করতে পাসওয়ার্ড লেখো:','অ্যাকাউন্ট মুছে গেছে। খেলার জন্য ধন্যবাদ!','মোছা ব্যর্থ','নেটওয়ার্ক সমস্যা, মোছা হয়নি','অটো-ঘোরানো সমর্থিত নয়, ফোন ঘোরাও','স্কোর {n}','অনলাইন {n}','পিং {n}ms','স্নেক অনলাইন - মাল্টিপ্লেয়ার যুদ্ধ এবং ডাউনলোড কেন্দ্র','সাপ অনলাইন','মাল্টিপ্লেয়ার · রুম যুদ্ধ · লিডারবোর্ড · ক্রস-প্ল্যাটফর্ম ক্লায়েন্ট','🖥️ ব্রাউজারে খেলুন','📱 মোবাইলে খেলুন','📦 ডেস্কটপ ক্লায়েন্ট','📱 মোবাইল ক্লায়েন্ট','🧩 স্ক্র্যাচ / টার্বোওয়ার্প','ডাউনলোড করুন','Snake Online.app · DMG ইনস্টলার · স্থানীয় WKWebView উইন্ডো','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','স্নেক-গেম · DEB প্যাকেজ · ডেবিয়ান / উবুন্টু / দীপিন','com.snake.game · APK · Android 5.0+','🍎 iOS (স্বাক্ষরবিহীন)','IPA · স্ব-সাইন প্রয়োজন · Sideloadly / AltStore দিয়ে ইনস্টল করুন','🎮 স্ক্র্যাচ 3 প্রকল্প ফাইল','.sb3 · TurboWarp-এ খুলুন, সবুজ পতাকায় ক্লিক করুন · ফুলস্ক্রিন ওয়েব বিল্ড সর্বদা আপ টু ডেট','💡 টিপস','ওয়েব সংস্করণটির কোনো ডাউনলোডের প্রয়োজন নেই — সাইন আপ/লগ ইন/রুম/চ্যাট/লিডারবোর্ড','ফুলস্ক্রিন ক্লায়েন্ট = অন্তর্নির্মিত TurboWarp + মাল্টিপ্লেয়ার এক্সটেনশন; অনুরোধ করা হলে ব্যবহারকারীর নাম এবং পাসওয়ার্ড লিখুন','ওয়েব ক্লায়েন্ট = সম্পূর্ণ সাইট বিল্ট ইন; সরাসরি লগইন স্ক্রিনে খোলে','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','iOS IPA স্বাক্ষরবিহীন — সাইডলোডলি/AltStore/Xcode দিয়ে নিজে সাইন ইন করুন','🐍 স্নেক অনলাইন · রিয়েল-টাইম মাল্টিপ্লেয়ার · 50ms আল্ট্রা মোড সমর্থন করে'
    ],
    'bs': [
      '🐍 Višeigračka zmija','Registruj se → Lobby → Napravi ili se pridruži sobi','Prijava','Registracija','Korisničko ime','Lozinka (4-32 znaka)','Email (obavezan za registraciju)','Šestocifreni kod','Pošalji kod','Upiši 4 znaka sa slike da se registruješ','4 znaka sa slike','Druga slika','slika za provjeru','⌨️ Računar: strelice / WASD, razmak = oživljavanje','🍎 Jedi da rasteš. Zid, ti ili druga zmija = kraj','Gost','Rekord {n}','Odjava','Izbriši račun','🏠 Sobe','Osvježi','➕ Napravi sobu','Naziv sobe','Lozinka (opcionalno)','Napravi i pridruži se','🤖 Sam (protiv Doubaoa)','💬 Chat u lobbyju','Reci nešto...','👥 Prijatelji','🌐 Svi igrači','Traži igrače...','🏆 Rang lista','Bodovi 0','Online 0','Ping -','Ulaz: ','Sporo','Normalno','Brzo','Turbo','Uđi u sobu','Umro si 💀','Bodovi ove runde:','Oživi','👥 Igrači','Napusti sobu','💬 Chat sobe','Chat (Enter za slanje)','⚙️ Postavke','Privatni chat','Zatvori','Poruka (Enter za slanje)','Pošalji','Lozinka sobe:','Prvo upiši naziv sobe','🔒 Sa lozinkom','Domaćin {name} · {n}/{max}','Još nema soba. Napravi jednu!','🙋 {name} želi biti tvoj prijatelj','🤝 Ti i {name} ste sada prijatelji','💬 {name}: {text}','Prihvati','Odbij','Chat','Poslano','Dodaj prijatelja','Još nemaš prijatelja. Dodaj nekoga ispod','Nema igrača s tim imenom','Još nema drugih igrača','Zahtjev poslan','Zahtjev nije uspio','Učitavanje…','Učitavanje nije uspjelo','Još nema poruka. Reci zdravo!','Ja',' (ti)','Veza prekinuta, ponovno povezivanje…','Soba je puna','Prvo upiši svoj email','Email treba izgledati kao abc@example.com','Email je potreban za registraciju','Šaljem…','Slanje nije uspjelo','Kod poslan na {email} (provjeri spam)','{n} s','Pošalji ponovo','Mrežna greška, kod nije poslan','Klikni „Pošalji kod“ pa upiši 6 cifara','Upiši 4 znaka sa slike','Nešto je pošlo po zlu','Registracija uspjela, prijava nije','Mrežna greška','Račun i bodovi bit će trajno izbrisani. Sigurno?','Upiši lozinku za potvrdu:','Račun izbrisan. Hvala što si igrao!','Brisanje nije uspjelo','Mrežna greška, nije izbrisano','Automatsko rotiranje nije podržano, okreni telefon','Bodovi {n}','Online {n}','Ping {n} ms','Snake Online – Bitke za više igrača i centar za preuzimanje','Snake Online','Multiplayer · Sobne bitke · Leaderboards · Cross-platform klijenti','🖥️ Igrajte u pretraživaču','📱 Igrajte na mobilnom telefonu','📦 Desktop klijenti','📱 Mobilni klijenti','🧩 Scratch / TurboWarp','Preuzmi','Snake Online.app · DMG instalater · Native WKWebView prozor','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','snake-game · DEB paket · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (nepotpisan)','IPA · Potrebno je samopotpisivanje · Instalirajte sa Sideloadly / AltStore','🎮 Scratch 3 projektni fajl','.sb3 · Otvorite u TurboWarp, kliknite na zelenu zastavicu · Web build preko cijelog ekrana je uvijek ažuran','💡 Savjeti','Za web verziju nije potrebno preuzimanje — prijavite se / prijavite se / sobe / chat / rang liste','Klijent za cijeli ekran = ugrađeni TurboWarp + proširenje za više igrača; unesite korisničko ime i lozinku kada se to od vas zatraži','Web klijent = kompletan sajt ugrađen; otvara se direktno na ekran za prijavu','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','iOS IPA je nepotpisan — potpišite ga sami sa Sideloadly / AltStore / Xcode','🐍 Snake Online · Multiplayer u realnom vremenu · Podržava ultra mod 50ms'
    ],
    'bg': [
      '🐍 Многопотребителска змия','Регистрация → Лоби → Създай или влез в стая','Вход','Регистрация','Потребителско име','Парола (4-32 знака)','Имейл (нужен за регистрация)','6-цифрен код','Изпрати код','Въведи 4 символа от картинката, за да се регистрираш','4 символа от картинката','Друга картинка','картинка за проверка','⌨️ Компютър: стрелки / WASD, интервал = прераждане','🍎 Яж, за да растеш. Стена, ти или друга змия = край','Гост','Рекорд {n}','Изход','Изтрий профил','🏠 Стаи','Обнови','➕ Създай стая','Име на стаята','Парола (по избор)','Създай и влез','🤖 Сам (срещу Doubao)','💬 Чат в лобито','Кажи нещо...','👥 Приятели','🌐 Всички играчи','Търси играчи...','🏆 Класация','Точки 0','Онлайн 0','Пинг -','Вход: ','Бавно','Нормално','Бързо','Турбо','Влез в стаята','Умря 💀','Точки от този рунд:','Прероди се','👥 Играчи','Излез от стаята','💬 Чат на стаята','Чат (Enter за изпращане)','⚙️ Настройки','Личен чат','Затвори','Съобщение (Enter за изпращане)','Изпрати','Парола на стаята:','Първо въведи име на стая','🔒 Заключена','Домакин {name} · {n}/{max}','Още няма стаи. Създай една!','🙋 {name} иска да ти е приятел','🤝 Ти и {name} вече сте приятели','💬 {name}: {text}','Приеми','Откажи','Чат','Изпратено','Добави приятел','Още нямаш приятели. Добави някого отдолу','Няма играч с това име','Още няма други играчи','Заявката е изпратена','Заявката не успя','Зареждане…','Зареждането не успя','Още няма съобщения. Поздрави!','Аз',' (ти)','Връзката прекъсна, свързваме отново…','Стаята е пълна','Първо въведи имейла си','Имейлът трябва да е като abc@example.com','За регистрация е нужен имейл','Изпращаме…','Неуспешно изпращане','Кодът е изпратен на {email} (провери спам)','{n} сек','Изпрати отново','Мрежова грешка, кодът не е изпратен','Натисни „Изпрати код“ и въведи 6-те цифри','Въведи 4-те символа от картинката','Нещо се обърка','Регистрацията мина, но входът не','Мрежова грешка','Профилът и точките ще бъдат изтрити завинаги. Сигурен ли си?','Въведи парола за потвърждение:','Профилът е изтрит. Благодарим за играта!','Изтриването не успя','Мрежова грешка, не е изтрито','Автоматичното завъртане не се поддържа, завърти телефона','Точки {n}','Онлайн {n}','Пинг {n} мс','Snake Online – мултиплейър битки и център за изтегляне','Змия онлайн','Мултиплейър · Битки в стаята · Класации · Клиенти за различни платформи','🖥️ Играйте в браузър','📱 Играйте на мобилно устройство','📦 Настолни клиенти','📱 Мобилни клиенти','🧩 Scratch / TurboWarp','Изтегляне','Snake Online.app · DMG инсталатор · Нативен WKWebView прозорец','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','змийска игра · DEB пакет · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (неподписано)','IPA · Изисква се самоподписване · Инсталирайте със Sideloadly / AltStore','🎮 Файл на проекта Scratch 3','.sb3 · Отворете в TurboWarp, щракнете върху зеления флаг · Уеб компилацията на цял екран е винаги актуална','💡 Съвети','Уеб версията не се нуждае от изтегляне — регистрирайте се / влезте / стаи / чат / класация','Клиент на цял екран = вграден TurboWarp + мултиплейър разширение; въведете потребителско име и парола, когато бъдете подканени','Уеб клиент = вграденият пълен сайт; отваря направо към екрана за вход','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','iOS IPA е неподписан — подпишете го сами със Sideloadly / AltStore / Xcode','🐍 Snake Online · Мултиплейър в реално време · Поддържа 50ms ултра режим'
    ],
    'ca': [
      '🐍 Serp multijugador','Registra’t → Sala → Crea o uneix-te a una partida','Entra','Registra’t','Nom d’usuari','Contrasenya (4-32 caràcters)','Correu (obligatori per registrar-se)','Codi de 6 xifres','Envia el codi','Escriu els 4 caràcters de la imatge per registrar-te','4 caràcters de la imatge','Una altra imatge','imatge de verificació','⌨️ Ordinador: fletxes / WASD, espai per renéixer','🍎 Menja per créixer. Paret, tu mateix o una altra serp = fi','Convidat','Rècord {n}','Surt','Esborra el compte','🏠 Sales','Actualitza','➕ Crea una sala','Nom de la sala','Contrasenya (opcional)','Crea i uneix-te','🤖 Sol (contra Doubao)','💬 Xat de la sala','Digues alguna cosa...','👥 Amics','🌐 Tots els jugadors','Cerca jugadors...','🏆 Classificació','Punts 0','En línia 0','Ping -','Entra: ','Lent','Normal','Ràpid','Turbo','Entra a la sala','Has mort 💀','Punts d’aquesta ronda:','Renéixer','👥 Jugadors','Surt de la sala','💬 Xat de la sala','Xat (Enter per enviar)','⚙️ Ajustos','Xat privat','Tanca','Missatge (Enter per enviar)','Envia','Contrasenya de la sala:','Escriu primer el nom de la sala','🔒 Amb contrasenya','Amfitrió {name} · {n}/{max}','Encara no hi ha sales. Crea’n una!','🙋 {name} vol ser el teu amic','🤝 Tu i {name} ja sou amics','💬 {name}: {text}','Accepta','Rebutja','Xat','Sol·licitat','Afegeix un amic','Encara no tens amics. Afegeix-ne un a sota','No hi ha cap jugador amb aquest nom','Encara no hi ha altres jugadors','Sol·licitud enviada','La sol·licitud ha fallat','Carregant…','No s’ha pogut carregar','Encara no hi ha missatges. Saluda!','Jo',' (tu)','Desconnectat, reconnectant…','La sala és plena','Escriu primer el teu correu','El correu ha de ser com abc@example.com','Cal correu per registrar-se','Enviant…','No s’ha pogut enviar','Codi enviat a {email} (revisa l’spam)','{n} s','Envia de nou','Error de xarxa, codi no enviat','Prem “Envia el codi” i escriu les 6 xifres','Escriu els 4 caràcters de la imatge','Alguna cosa ha fallat','Registre fet, però l’accés ha fallat','Error de xarxa','El compte i els punts s’esborraran per sempre. Segur?','Escriu la contrasenya per confirmar:','Compte esborrat. Gràcies per jugar!','No s’ha pogut esborrar','Error de xarxa, no s’ha esborrat','Rotació automàtica no suportada, gira el mòbil','Punts {n}','En línia {n}','Ping {n} ms','Snake Online - Centre de descàrregues i batalles multijugador','Serp en línia','Multijugador · Lluites en sala · Taules de classificació · Clients multiplataforma','🖥️ Juga al navegador','📱 Juga al mòbil','📦 Clients d\'escriptori','📱 Clients mòbils','🧩 Scratch / TurboWarp','Descarregar','Snake Online.app · Instal·lador de DMG · Finestra WKWebView nativa','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','snake-game · Paquet DEB · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (sense signar)','IPA · Cal signar automàticament · Instal·lar amb Sideloadly / AltStore','🎮 Fitxer de projecte Scratch 3','.sb3 · Obriu a TurboWarp, feu clic a la bandera verda · La creació web de pantalla completa està sempre actualitzada','💡 Consells','La versió web no necessita descàrrega: registreu / inicieu sessió / sales / xat / classificació','Client de pantalla completa = TurboWarp integrat + extensió multijugador; introduïu el nom d\'usuari i la contrasenya quan se us demani','Client web = el lloc complet integrat; s\'obre directament a la pantalla d\'inici de sessió','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','L\'IPA d\'iOS no està signat: signeu-lo vosaltres mateixos amb Sideloadly / AltStore / Xcode','🐍 Snake Online · Multijugador en temps real · Admet el mode ultra de 50 ms'
    ],
    'cy': [
      '🐍 Neidr aml-chwaraewr','Cofrestra → Lobi → Crëa neu ymuno ag ystafell','Mewngofnodi','Cofrestra','Enw defnyddiwr','Cyfrinair (4-32 nod)','E-bost (angen i gofrestru)','Cod 6 digid','Anfon cod','Teipia’r 4 nodyn yn y llun i gofrestru','4 nodyn yn y llun','Llun arall','llun dilysu','⌨️ Cyfrifiadur: saethau / WASD, bwlch = adfywio','🍎 Bwyta i dyfu. Wal, ti dy hun neu neidr arall = diwedd','Gwestai','Record {n}','Allgofnodi','Dileu cyfrif','🏠 Ystafelloedd','Adnewyddu','➕ Crëa ystafell','Enw ystafell','Cyfrinair (dewisol)','Crëa ac ymuno','🤖 Ar fy mhen fy hun (yn erbyn Doubao)','💬 Sgwrs y lobi','Dwed rywbeth...','👥 Ffrindiau','🌐 Pob chwaraewr','Chwilio chwaraewyr...','🏆 Bwrdd arwain','Sgôr 0','Ar-lein 0','Ping -','Mynediad: ','Araf','Normal','Cyflym','Cyflym iawn','Mynd i’r ystafell','Wyt wedi marw 💀','Sgôr y rownd hon:','Adfywio','👥 Chwaraewyr','Gadael yr ystafell','💬 Sgwrs yr ystafell','Sgwrs (Enter i anfon)','⚙️ Gosodiadau','Sgwrs breifat','Cau','Neges (Enter i anfon)','Anfon','Cyfrinair yr ystafell:','Teipia enw ystafell yn gyntaf','🔒 Wedi cloi','Gwesteiwr {name} · {n}/{max}','Nid oes ystafelloedd eto. Crëa un!','🙋 Mae {name} eisiau bod yn ffrind i ti','🤝 Rwyt ti a {name} yn ffrindiau nawr','💬 {name}: {text}','Derbyn','Gwrthod','Sgwrs','Wedi gofyn','Ychwanegu ffrind','Nid oes ffrindiau eto. Ychwanega un isod','Nid oes chwaraewr â’r enw hwnnw','Nid oes chwaraewyr eraill eto','Cais wedi’i anfon','Methodd y cais','Wrthi’n llwytho…','Methodd llwytho','Nid oes negeseuon eto. Dwed helo!','Fi',' (ti)','Cysylltiad wedi torri, ailgysylltu…','Mae’r ystafell yn llawn','Teipia dy e-bost yn gyntaf','Dylai’r e-bost fod fel abc@example.com','Mae angen e-bost i gofrestru','Wrthi’n anfon…','Methu anfon','Cod wedi’i anfon i {email} (gwêl sbam)','{n} e','Anfon eto','Gwall rhwydwaith, cod heb ei anfon','Pwysa “Anfon cod” a theipio’r 6 digid','Teipia’r 4 nodyn o’r llun','Aeth rhywbeth o’i le','Cofrestru’n iawn, mewngofnodi’n methu','Gwall rhwydwaith','Bydd y cyfrif a’r sgorau’n cael eu dileu am byth. Siŵr?','Teipia gyfrinair i gadarnhau:','Cyfrif wedi’i ddileu. Diolch am chwarae!','Methu dileu','Gwall rhwydwaith, heb ddileu','Nid yw troi awtomatig yn cael ei gefnogi, trow dy ffôn','Sgôr {n}','Ar-lein {n}','Ping {n} ms','Neidr Ar-lein - Brwydrau Aml-chwaraewr a Chanolfan Lawrlwytho','Neidr Ar-lein','Aml-chwaraewr · Brwydrau ystafell · Byrddau arweinwyr · Cleientiaid traws-lwyfan','🖥️ Chwarae yn y porwr','📱 Chwarae ar ffôn symudol','📦 Cleientiaid bwrdd gwaith','📱 Cleientiaid symudol','🧩 Scratch / TurboWarp','Lawrlwythwch','Snake Online.app · Gosodwr DMG · Ffenestr WKWebView brodorol','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','gêm neidr · pecyn DEB · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (heb ei lofnodi)','IPA · Hunan-arwydd yn ofynnol · Gosod gyda Sideloadly / AltStore','🎮 Ffeil prosiect Scratch 3','.sb3 · Ar agor yn TurboWarp, cliciwch ar y faner werdd · Mae adeiladu gwe sgrin lawn bob amser yn gyfredol','💡 Awgrymiadau','Nid oes angen lawrlwytho\'r fersiwn we - cofrestrwch / mewngofnodi / ystafelloedd / sgwrsio / bwrdd arweinwyr','Cleient sgrin lawn = estyniad aml-chwaraewr TurboWarp + adeiledig; rhowch enw defnyddiwr a chyfrinair pan ofynnir i chi','Cleient gwe = y wefan lawn wedi\'i chynnwys; yn agor yn syth i\'r sgrin mewngofnodi','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','Mae\'r IPA iOS heb ei lofnodi - llofnodwch ef eich hun gyda Sideloadly / AltStore / Xcode','🐍 Snake Online · Aml-chwaraewr amser real · Yn cefnogi modd ultra 50ms'
    ],
    'et': [
      '🐍 Mitmikmängu uss','Registreeru → Fuajee → Loo või liitu ruumiga','Logi sisse','Registreeru','Kasutajanimi','Parool (4-32 tähemärki)','E-post (registreerimiseks vajalik)','6-kohaline kood','Saada kood','Registreerumiseks kirjuta pildil olevad 4 tähemärki','Pildil olevad 4 tähemärki','Teine pilt','kontrollpilt','⌨️ Arvuti: nooled / WASD, tühik = taassünd','🍎 Söö, et kasvada. Sein, sina ise või teine uss = lõpp','Külaline','Rekord {n}','Logi välja','Kustuta konto','🏠 Ruumid','Värskenda','➕ Loo ruum','Ruumi nimi','Parool (valikuline)','Loo ja liitu','🤖 Üksi (Doubao vastu)','💬 Fuajee vestlus','Ütle midagi...','👥 Sõbrad','🌐 Kõik mängijad','Otsi mängijaid...','🏆 Edetabel','Punktid 0','Võrgus 0','Ping -','Sisene: ','Aeglane','Tavaline','Kiire','Turbo','Sisene ruumi','Sa surid 💀','Selle vooru punktid:','Taassünd','👥 Mängijad','Lahku ruumist','💬 Ruumi vestlus','Vestlus (Enter saadab)','⚙️ Seaded','Privaatvestlus','Sulge','Sõnum (Enter saadab)','Saada','Ruumi parool:','Kirjuta esmalt ruumi nimi','🔒 Lukustatud','Võõrustaja {name} · {n}/{max}','Ruumid puuduvad. Loo üks!','🙋 {name} tahab sinu sõber olla','🤝 Sina ja {name} olete nüüd sõbrad','💬 {name}: {text}','Nõustu','Keeldu','Vestlus','Küsitud','Lisa sõber','Sõpru veel pole. Lisa keegi allpool','Sellise nimega mängijat pole','Teisi mängijaid veel pole','Taotlus saadetud','Taotlus ebaõnnestus','Laadimine…','Laadimine ebaõnnestus','Sõnumeid veel pole. Ütle tere!','Mina',' (sina)','Ühendus katkes, ühendan uuesti…','Ruum on täis','Kirjuta esmalt oma e-post','E-post peaks olema nagu abc@example.com','Registreerimiseks on e-post vajalik','Saadan…','Ei saanud saata','Kood saadetud aadressile {email} (kontrolli rämpsposti)','{n} s','Saada uuesti','Võrguviga, koodi ei saadetud','Vajuta „Saada kood“ ja kirjuta 6 numbrit','Kirjuta pildilt 4 tähemärki','Midagi läks valesti','Registreerimine õnnestus, sisselogimine mitte','Võrguviga','Konto ja punktid kustutatakse jäädavalt. Kindel?','Kirjuta kinnitamiseks parool:','Konto kustutatud. Aitäh mängimast!','Kustutamine ebaõnnestus','Võrguviga, ei kustutatud','Automaatpööramine pole toetatud, pööra telefoni','Punktid {n}','Võrgus {n}','Ping {n} ms','Snake Online – mitme mängijaga lahingud ja allalaadimiskeskus','Madu Internetis','Mitmikmäng · Ruumilahingud · Edetabelid · Platvormidevahelised kliendid','🖥️ Mängige brauseris','📱 Mängige mobiilis','📦 Lauaarvuti kliendid','📱 Mobiilikliendid','🧩 Scratch / TurboWarp','Laadi alla','Snake Online.app · DMG installer · Native WKWebView aken','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','snake-game · DEB pakett · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (allkirjata)','IPA · Nõutav iseallkirjastamine · Installige Sideloadly / AltStore\'iga','🎮 Scratch 3 projektifail','.sb3 · Avage TurboWarpis, klõpsake rohelist lippu · Täisekraani veebiversioon on alati ajakohane','💡 Näpunäiteid','Veebiversioon ei vaja allalaadimist — registreeru / logi sisse / ruumid / vestlus / edetabel','Täisekraani klient = sisseehitatud TurboWarp + mitme mängijaga laiendus; sisestage küsimisel kasutajanimi ja parool','Veebiklient = kogu sait sisseehitatud; avaneb otse sisselogimiskuvale','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','iOS-i IPA on allkirjastamata – allkirjastage see ise Sideloadly / AltStore / Xcode\'iga','🐍 Snake Online · Reaalajas mitme mängijaga mäng · Toetab 50 ms ultrarežiimi'
    ],
    'eu': [
      '🐍 Suge jokalari anitzekoa','Erregistratu → Lobby → Sortu edo sartu gela batean','Hasi saioa','Erregistratu','Erabiltzaile-izena','Pasahitza (4-32 karaktere)','Posta (erregistratzeko beharrezkoa)','6 digituko kodea','Bidali kodea','Idatzi irudiko 4 karaktereak erregistratzeko','Irudiaren 4 karaktereak','Beste irudi bat','egiaztapen-irudia','⌨️ Ordenagailua: geziak / WASD, zuriunea = berpiztu','🍎 Jan hazteko. Horma, zu zeu edo beste suge bat = amaiera','Gonbidatua','Errekorra {n}','Atera','Ezabatu kontua','🏠 Gelak','Freskatu','➕ Sortu gela','Gelaren izena','Pasahitza (aukerakoa)','Sortu eta sartu','🤖 Bakarrik (Doubaoren aurka)','💬 Lobby txata','Esan zerbait...','👥 Lagunak','🌐 Jokalari guztiak','Bilatu jokalariak...','🏆 Sailkapena','Puntuak 0','Linean 0','Ping -','Sartu: ','Motel','Normala','Azkar','Oso azkar','Sartu gelan','Hil zara 💀','Txanda honetako puntuak:','Berpiztu','👥 Jokalariak','Irten gelatik','💬 Gelako txata','Txata (Enter bidaltzeko)','⚙️ Ezarpenak','Txat pribatua','Itxi','Mezua (Enter bidaltzeko)','Bidali','Gelaren pasahitza:','Idatzi gela-izena lehenago','🔒 Giltzapetuta','Ostalaria {name} · {n}/{max}','Oraindik ez dago gelarik. Sortu bat!','🙋 {name} zure laguna izan nahi du','🤝 Zu eta {name} orain lagunak zarete','💬 {name}: {text}','Onartu','Ukatu','Txata','Eskatuta','Gehitu laguna','Oraindik ez duzu lagunik. Gehitu bat behean','Ez dago izen horretako jokalariarik','Oraindik ez dago beste jokalaririk','Eskaera bidalita','Eskaerak huts egin du','Kargatzen…','Kargatzeak huts egin du','Oraindik ez dago mezurik. Esan kaixo!','Ni',' (zu)','Deskonektatuta, berriro konektatzen…','Gela beteta dago','Idatzi zure posta lehenago','Postak abc@example.com itxura izan behar du','Erregistratzeko posta behar da','Bidaltzen…','Ezin izan da bidali','Kodea {email} helbidera bidali da (begiratu spam-a)','{n} s','Bidali berriro','Sare-errorea, kodea ez da bidali','Sakatu “Bidali kodea” eta idatzi 6 digituek','Idatzi irudiko 4 karaktereak','Zerbait gaizki joan da','Erregistroa ondo, saio-hasiera huts','Sare-errorea','Kontua eta puntuak betiko ezabatuko dira. Ziur?','Idatzi pasahitza berresteko:','Kontua ezabatuta. Eskerrik asko jokatzeagatik!','Ezabaketak huts egin du','Sare-errorea, ez da ezabatu','Biraketa automatikoa ez dago onartuta, biratu telefonoa','Puntuak {n}','Linean {n}','Ping {n} ms','Snake Online - Jokalari anitzeko borrokak eta deskarga zentroa','Snake Online','Jokalari anitzeko · Geletako borrokak · Sailkapenak · Plataforma anitzeko bezeroak','🖥️ Jolastu arakatzailean','📱 Jolastu mugikorrean','📦 Mahaigaineko bezeroak','📱 Mugikorreko bezeroak','🧩 Scratch / TurboWarp','Deskargatu','Snake Online.app · DMG instalatzailea · WKWebView leiho natiboa','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','snake-game · DEB paketea · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (sinatu gabe)','IPA · Norberaren sinadura behar da · Instalatu Sideloadly / AltStore-rekin','🎮 Scratch 3 proiektuaren fitxategia','.sb3 · Ireki TurboWarp-en, egin klik bandera berdea · Pantaila osoko web eraikuntza beti eguneratuta dago','💡 Aholkuak','Web bertsioak ez du deskargatu behar - erregistratu / saioa hasi / gelak / txata / sailkapena','Pantaila osoko bezeroa = TurboWarp integratua + jokalari anitzeko luzapena; sartu erabiltzaile-izena eta pasahitza eskatzen dionean','Web bezeroa = eraikitako gune osoa; zuzenean saioa hasteko pantailara irekitzen da','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','iOS IPA sinatu gabe dago - sinatu zeure burua Sideloadly / AltStore / Xcode-rekin','🐍 Snake Online · Denbora errealeko jokalari anitzeko · 50 ms-ko ultra modua onartzen du'
    ],
    'ga': [
      '🐍 Nathair ilimreoirí','Cláraigh → Stocsheomra → Cruthaigh nó téigh isteach i seomra','Logáil isteach','Cláraigh','Ainm úsáideora','Pasfhocal (4-32 carachtar)','Ríomhphost (riachtanach chun clárú)','Cód 6 dhigit','Seol cód','Clóscríobh na 4 charachtar sa phictiúr chun clárú','4 charachtar sa phictiúr','Pictiúr nua','pictiúr fíoraithe','⌨️ Ríomhaire: saigheada / WASD, spás chun athbheochan','🍎 Ith bia chun fás. Balla, tú féin nó nathair eile = deireadh','Aoi','Ardscór {n}','Logáil amach','Scrios cuntas','🏠 Seomraí','Athnuaigh','➕ Cruthaigh seomra','Ainm seomra','Pasfhocal (roghnach)','Cruthaigh agus téigh isteach','🤖 Aonair (i gcoinne Doubao)','💬 Comhrá an stocsheomra','Abair rud éigin...','👥 Cairde','🌐 Gach imreoir','Cuardaigh imreoirí...','🏆 Clár na mbuaiteoirí','Scór 0','Ar líne 0','Ping -','Isteach: ','Mall','Gnáth','Tapa','Ró-thapa','Téigh isteach sa seomra','Fuair tú bás 💀','Scór an bhabhta seo:','Athbheoigh','👥 Imreoirí','Fág an seomra','💬 Comhrá an tseomra','Comhrá (Enter chun seoladh)','⚙️ Socruithe','Comhrá príobháideach','Dún','Teachtaireacht (Enter chun seoladh)','Seol','Pasfhocal an tseomra:','Iontráil ainm seomra ar dtús','🔒 Faoi ghlas','Óstach {name} · {n}/{max}','Níl aon seomra ann fós. Cruthaigh ceann!','🙋 Teastaíonn ó {name} a bheith ina chara agat','🤝 Tá tú féin agus {name} in bhur gcairde anois','💬 {name}: {text}','Glac','Diúltaigh','Comhrá','Iarrtha','Cuir cara leis','Níl aon chairde agat fós. Cuir ceann leis thíos','Níor aimsíodh imreoir leis an ainm sin','Níl aon imreoir eile ann fós','Iarratas seolta','Theip ar an iarratas','Ag lódáil…','Theip ar an lódáil','Níl aon teachtaireacht fós. Abair hé!','Mé',' (tú)','Dícheangailte, ag athcheangal…','Tá an seomra lán','Iontráil do ríomhphost ar dtús','Ba chóir an ríomhphost a bheith cosúil le abc@example.com','Tá ríomhphost ag teastáil chun clárú','Ag seoladh…','Theip ar sheoladh','Cód seolta chuig {email} (seiceáil spam)','{n} s','Seol arís','Earráid líonra, níor seoladh an cód','Brúigh “Seol cód” agus iontráil na 6 dhigit','Clóscríobh na 4 charachtar ón bpictiúr','Chuaigh rud éigin mícheart','Cláraíodh go maith, ach theip ar logáil isteach','Earráid líonra','Scriosfar do chuntas agus do scóir go deo. An bhfuil tú cinnte?','Iontráil pasfhocal le deimhniú:','Scriosadh an cuntas. Go raibh maith agat as imirt!','Theip ar scriosadh','Earráid líonra, níor scriosadh','Ní thacaítear le rothlú uathoibríoch, rothlaigh an fón','Scór {n}','Ar líne {n}','Ping {n}ms','Nathair Ar Líne - Cathanna Il-imreora & Ionad Íoslódála','Cluiche Snake ar líne','Il-imreoir · Cathanna seomra · Cláir cheannairí · Cliaint tras-ardáin','🖥️ Seinn sa bhrabhsálaí','📱 Seinn ar shoghluaiste','📦 Cliant deisce','📱 Cliaint shoghluaiste','🧩 Scratch / TurboWarp','Íosluchtaigh','Snake Online.app · Suiteálaí DMG · Fuinneog dhúchasach WKWebView','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','cluiche nathair · pacáiste DEB · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (gan síniú)','IPA · Féinchomhartha ag teastáil · Suiteáil le Sideloadly / AltStore','🎮 Comhad tionscadail Scratch 3','.sb3 · Oscail i TurboWarp, cliceáil ar an mbratach glas · Bíonn tógáil gréasáin lánscáileáin cothrom le dáta i gcónaí','💡 Leideanna','Ní gá an leagan gréasáin a íoslódáil - cláraigh / logáil isteach / seomraí / comhrá / clár ceannairí','Cliant lánscáileáin = síneadh il-imreora TurboWarp + ionsuite; cuir isteach ainm úsáideora agus pasfhocal nuair a iarrtar ort é','Cliant Gréasáin = an suíomh iomlán ionsuite; osclaíonn díreach go dtí an scáileán logáil isteach','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','Níl an IPA iOS sínithe - sínigh tú féin é le Sideloadly / AltStore / Xcode','🐍 Snake Online · Il-imreoir fíor-ama · Tacaíonn sé le mód ultra 50ms'
    ],
    'gl': [
      '🐍 Serpe multixogador','Rexístrate → Vestíbulo → Crea ou únete a unha sala','Iniciar sesión','Rexístrate','Nome de usuario','Contrasinal (4-32 caracteres)','Correo (obrigatorio para rexistrarse)','Código de 6 díxitos','Enviar código','Escribe os 4 caracteres da imaxe para rexistrarte','4 caracteres da imaxe','Nova imaxe','imaxe de verificación','⌨️ Ordenador: frechas / WASD, espazo para revivir','🍎 Come para medrar. Parede, ti mesmo ou outra serpe = fin','Convidado','Récord {n}','Saír','Borrar conta','🏠 Salas','Actualizar','➕ Crear sala','Nome da sala','Contrasinal (opcional)','Crear e entrar','🤖 Solo (contra Doubao)','💬 Chat do vestíbulo','Di algo...','👥 Amigos','🌐 Todos os xogadores','Buscar xogadores...','🏆 Clasificación','Puntos 0','En liña 0','Ping -','Entrar: ','Lento','Normal','Rápido','Turbo','Entrar na sala','Morriches 💀','Puntos desta rolda:','Revivir','👥 Xogadores','Saír da sala','💬 Chat da sala','Chat (Enter para enviar)','⚙️ Axustes','Chat privado','Pechar','Mensaxe (Enter para enviar)','Enviar','Contrasinal da sala:','Escribe primeiro o nome da sala','🔒 Pechada','Anfitrión {name} · {n}/{max}','Aínda non hai salas. Crea unha!','🙋 {name} quere ser o teu amigo','🤝 {name} e ti xa sodes amigos','💬 {name}: {text}','Aceptar','Rexeitar','Chat','Solicitado','Engadir amigo','Aínda non tes amigos. Engade un abaixo','Non hai ningún xogador con ese nome','Aínda non hai outros xogadores','Solicitude enviada','A solicitude fallou','Cargando…','Erro ao cargar','Aínda non hai mensaxes. Di ola!','Eu',' (ti)','Desconectado, reconectando…','A sala está chea','Escribe primeiro o correo','O correo debe ser como abc@example.com','O correo é obrigatorio para rexistrarse','Enviando…','Non se puido enviar','Código enviado a {email} (mira o spam)','{n} s','Enviar de novo','Erro de rede, código non enviado','Preme “Enviar código” e escribe os 6 díxitos','Escribe os 4 caracteres da imaxe','Algo saíu mal','Rexistrado, pero o acceso fallou','Erro de rede','Isto borra a túa conta e os puntos para sempre. Seguro?','Escribe o contrasinal para confirmar:','Conta borrada. Grazas por xogar!','Erro ao borrar','Erro de rede, non se borrou','Non se admite xiro automático, xira o teléfono','Puntos {n}','En liña {n}','Ping {n}ms','Snake Online - Centro de descargas e batallas multixogador','Serpe en liña','Multixogador · Batallas en sala · Clasificacións · Clientes multiplataforma','🖥️ Xoga no navegador','📱 Xoga no móbil','📦 Clientes de escritorio','📱 Clientes móbiles','🧩 Scratch / TurboWarp','Descargar','Snake Online.app · Instalador de DMG · Ventá WKWebView nativa','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','snake-game · Paquete DEB · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (sen asinar)','IPA · Requírese autofirma · Instalar con Sideloadly/AltStore','🎮 Arquivo do proxecto Scratch 3','.sb3 · Abre en TurboWarp, fai clic na bandeira verde · A creación web a pantalla completa está sempre actualizada','💡 Consellos','A versión web non necesita descarga: rexistrarse / iniciar sesión / salas / chat / táboa de clasificación','Cliente de pantalla completa = TurboWarp integrado + extensión multixogador; introduza o nome de usuario e o contrasinal cando se lle solicite','Cliente web = o sitio completo integrado; ábrese directamente na pantalla de inicio de sesión','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','A IPA de iOS non está asinada: asínaa ti mesmo con Sideloadly / AltStore / Xcode','🐍 Snake Online · Multixogador en tempo real · Admite o modo ultra de 50 ms'
    ],
    'hr': [
      '🐍 Zmija za više igrača','Registriraj se → Predvorje → Stvori ili se pridruži sobi','Prijava','Registracija','Korisničko ime','Lozinka (4-32 znaka)','E-pošta (obavezna za registraciju)','6-znamenkasti kod','Pošalji kod','Upiši 4 znaka sa slike da se registriraš','4 znaka sa slike','Nova slika','slika za provjeru','⌨️ Računalo: strelice / WASD, razmak za oživljavanje','🍎 Jedi hranu da rasteš. Zid, ti sam ili druga zmija = kraj','Gost','Rekord {n}','Odjava','Izbriši račun','🏠 Sobe','Osvježi','➕ Stvori sobu','Naziv sobe','Lozinka (neobavezno)','Stvori i pridruži se','🤖 Samostalno (protiv Doubaoa)','💬 Chat predvorja','Reci nešto...','👥 Prijatelji','🌐 Svi igrači','Traži igrače...','🏆 Ljestvica','Bodovi 0','Online 0','Ping -','Ulaz: ','Sporo','Normalno','Brzo','Turbo','Uđi u sobu','Umro si 💀','Bodovi ovog kruga:','Oživi','👥 Igrači','Napusti sobu','💬 Chat sobe','Chat (Enter za slanje)','⚙️ Postavke','Privatni chat','Zatvori','Poruka (Enter za slanje)','Pošalji','Lozinka sobe:','Prvo upiši naziv sobe','🔒 Zaključano','Domaćin {name} · {n}/{max}','Još nema soba. Stvori jednu!','🙋 {name} želi biti tvoj prijatelj','🤝 Ti i {name} ste sada prijatelji','💬 {name}: {text}','Prihvati','Odbij','Chat','Poslano','Dodaj prijatelja','Još nemaš prijatelja. Dodaj nekoga ispod','Nema igrača s tim imenom','Još nema drugih igrača','Zahtjev poslan','Zahtjev nije uspio','Učitavanje…','Učitavanje nije uspjelo','Još nema poruka. Reci bok!','Ja',' (ti)','Veza prekinuta, ponovno spajanje…','Soba je puna','Prvo upiši e-poštu','E-pošta treba izgledati kao abc@example.com','E-pošta je obavezna za registraciju','Slanje…','Slanje nije uspjelo','Kod poslan na {email} (provjeri spam)','{n} s','Pošalji ponovno','Mrežna greška, kod nije poslan','Klikni “Pošalji kod” pa upiši 6 znamenki','Upiši 4 znaka sa slike','Nešto je pošlo po zlu','Registracija uspješna, prijava nije','Mrežna greška','Ovo trajno briše račun i bodove. Sigurno?','Upiši lozinku za potvrdu:','Račun izbrisan. Hvala na igri!','Brisanje nije uspjelo','Mrežna greška, nije izbrisano','Automatsko zakretanje nije podržano, okreni telefon','Bodovi {n}','Online {n}','Ping {n}ms','Snake Online – bitke za više igrača i centar za preuzimanje','Zmija Online','Više igrača · Borbe u sobi · Ploče s najboljim rezultatima · Klijenti s više platformi','🖥️ Igrajte u pregledniku','📱 Igrajte na mobitelu','📦 Stolni klijenti','📱 Mobilni klijenti','🧩 Scratch / TurboWarp','preuzimanje','Snake Online.app · DMG instalacijski program · Izvorni WKWebView prozor','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','zmija-igra · DEB paket · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (nepotpisano)','IPA · Potreban samopotpis · Instalirajte sa Sideloadly / AltStore','🎮 Projektna datoteka Scratch 3','.sb3 · Otvorite u TurboWarpu, kliknite zelenu zastavicu · Izrada weba preko cijelog zaslona uvijek je ažurirana','💡 Savjeti','Web verziju ne treba preuzimati — prijavite se / prijavite se / sobe / chat / ploča s najboljim rezultatima','Cijeli zaslon klijent = ugrađeni TurboWarp + proširenje za više igrača; unesite korisničko ime i lozinku kada se to od vas zatraži','Web klijent = cijela ugrađena stranica; otvara ravno na zaslonu za prijavu','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','iOS IPA nije potpisan — potpišite ga sami pomoću Sideloadly / AltStore / Xcode','🐍 Snake Online · Više igrača u stvarnom vremenu · Podržava 50ms ultra mod'
    ],
    'is': [
      '🐍 Fjölspilara snákur','Skráðu þig → Anddyri → Búðu til eða farðu í herbergi','Innskráning','Nýskráning','Notandanafn','Lykilorð (4-32 stafir)','Netfang (nauðsynlegt við nýskráningu)','6 stafa kóði','Senda kóða','Skrifaðu 4 stafina á myndinni til að skrá þig','4 stafir á myndinni','Ný mynd','staðfestingarmynd','⌨️ Tölva: örvar / WASD, bil = endurfæðing','🍎 Borðaðu til að stækka. Veggur, þú sjálfur eða annar snákur = búið','Gestur','Met {n}','Útskráning','Eyða reikningi','🏠 Herbergi','Endurhlaða','➕ Búa til herbergi','Nafn herbergis','Lykilorð (valfrjálst)','Búa til og fara inn','🤖 Einn (gegn Doubao)','💬 Spjall í anddyri','Segðu eitthvað...','👥 Vinir','🌐 Allir leikmenn','Leita að leikmönnum...','🏆 Stigatafla','Stig 0','Á netinu 0','Ping -','Inn: ','Hægt','Venjulegt','Hratt','Ofurhratt','Fara í herbergi','Þú dóst 💀','Stig í þessari umferð:','Endurfæðast','👥 Leikmenn','Fara úr herbergi','💬 Spjall herbergis','Spjall (Enter til að senda)','⚙️ Stillingar','Einkaspjall','Loka','Skilaboð (Enter til að senda)','Senda','Lykilorð herbergis:','Skrifaðu fyrst nafn herbergis','🔒 Læst','Gestgjafi {name} · {n}/{max}','Engin herbergi enn. Búðu til eitt!','🙋 {name} vill vera vinur þinn','🤝 Þú og {name} eruð nú vinir','💬 {name}: {text}','Samþykkja','Hafna','Spjall','Beðið','Bæta við vini','Engir vinir enn. Bættu við einum fyrir neðan','Enginn leikmaður með þetta nafn','Engir aðrir leikmenn enn','Beiðni send','Beiðni mistókst','Hleð…','Hleðsla mistókst','Engin skilaboð enn. Segðu hæ!','Ég',' (þú)','Tenging rofin, endurtengi…','Herbergið er fullt','Skrifaðu fyrst netfang','Netfang ætti að vera eins og abc@example.com','Netfang er nauðsynlegt við nýskráningu','Sendi…','Tókst ekki að senda','Kóði sendur á {email} (athugaðu ruslpóst)','{n} s','Senda aftur','Netvilla, kóði ekki sendur','Ýttu á “Senda kóða” og skrifaðu 6 tölustafi','Skrifaðu 4 stafina af myndinni','Eitthvað fór úrskeiðis','Nýskráning tókst, innskráning ekki','Netvilla','Þetta eyðir reikningnum og stigum varanlega. Viss?','Skrifaðu lykilorð til að staðfesta:','Reikningi eytt. Takk fyrir leikinn!','Eyðing mistókst','Netvilla, ekki eytt','Sjálfvirk snúningur ekki studdur, snúaðu símanum','Stig {n}','Á netinu {n}','Ping {n}ms','Snake Online – Fjölspilunarbardaga og niðurhalsmiðstöð','Snake á netinu','Fjölspilun · Herbergisbardagar · Stigatöflur · Viðskiptavinir á vettvangi','🖥️ Spilaðu í vafra','📱 Spilaðu í farsíma','📦 Skrifborðsbiðlarar','📱 Farsíma viðskiptavinir','🧩 Scratch / TurboWarp','Sækja','Snake Online.app · DMG uppsetningarforrit · Native WKWebView gluggi','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','snákaleikur · DEB pakki · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (óundirritað)','IPA · Sjálfsmerki krafist · Settu upp með Sideloadly / AltStore','🎮 Skrapa 3 verkefnaskrá','.sb3 · Opnaðu í TurboWarp, smelltu á græna fánann · Fullskjár vefsmíði er alltaf uppfærð','💡 Ráð','Vefútgáfan þarf ekki að hlaða niður - skráðu þig / skráðu þig inn / herbergi / spjall / stigatöflu','Fullskjár viðskiptavinur = innbyggður TurboWarp + fjölspilunarviðbót; sláðu inn notandanafn og lykilorð þegar beðið er um það','Vefbiðlari = öll síða innbyggð; opnast beint á innskráningarskjáinn','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','iOS IPA er óundirritað - skrifaðu undir það sjálfur með Sideloadly / AltStore / Xcode','🐍 Snake Online · Rauntíma fjölspilun · Styður 50ms ofurham'
    ],
    'he': [
      '🐍 נחש רב-משתתפים','הרשמה → לובי → צור חדר או הצטרף','התחברות','הרשמה','שם משתמש','סיסמה (4-32 תווים)','אימייל (חובה להרשמה)','קוד בן 6 ספרות','שלח קוד','הקלד 4 תווים מהתמונה כדי להירשם','4 תווים בתמונה','תמונה אחרת','תמונת אימות','⌨️ מחשב: חצים / WASD, רווח לתחייה','🍎 אכול כדי לגדול. קיר, עצמך או נחש אחר = סוף','אורח','שיא {n}','התנתק','מחק חשבון','🏠 חדרים','רענן','➕ צור חדר','שם החדר','סיסמה (אופציונלי)','צור והצטרף','🤖 לבד (נגד דובאו)','💬 צ׳אט בלובי','תגיד משהו...','👥 חברים','🌐 כל השחקנים','חפש שחקנים...','🏆 טבלת מובילים','ניקוד 0','מקוון 0','פינג -','כניסה: ','איטי','רגיל','מהיר','מהיר מאוד','היכנס לחדר','מתת 💀','ניקוד הסיבוב:','תחייה','👥 שחקנים','צא מהחדר','💬 צ׳אט החדר','צ׳אט (Enter לשליחה)','⚙️ הגדרות','צ׳אט פרטי','סגור','הודעה (Enter לשליחה)','שלח','סיסמת החדר:','קודם כל כתוב שם חדר','🔒 נעול','מארח {name} · {n}/{max}','אין חדרים עדיין. צור אחד!','🙋 {name} רוצה להיות חבר שלך','🤝 אתה ו{name} עכשיו חברים','💬 {name}: {text}','אשר','דחה','צ׳אט','נשלחה בקשה','הוסף חבר','אין חברים עדיין. הוסף אחד למטה','אין שחקן בשם הזה','אין עדיין שחקנים אחרים','הבקשה נשלחה','הבקשה נכשלה','טוען…','הטעינה נכשלה','אין הודעות עדיין. תגיד שלום!','אני',' (אתה)','החיבור נותק, מתחבר מחדש…','החדר מלא','כתוב קודם אימייל','האימייל צריך להיראות כמו abc@example.com','חובה אימייל כדי להירשם','שולח…','לא הצלחתי לשלוח','קוד נשלח ל-{email} (בדוק ספאם)','{n} שנ׳','שלח שוב','שגיאת רשת, הקוד לא נשלח','לחץ “שלח קוד” והקלד 6 ספרות','הקלד 4 תווים מהתמונה','משהו השתבש','נרשמת, אבל ההתחברות נכשלה','שגיאת רשת','זה ימחק את החשבון והניקוד לתמיד. בטוח?','הקלד סיסמה לאישור:','החשבון נמחק. תודה ששיחקת!','המחיקה נכשלה','שגיאת רשת, לא נמחק','סיבוב אוטומטי לא נתמך, סובב את הטלפון','ניקוד {n}','מקוון {n}','פינג {n}ms','Snake Online - קרבות מרובי משתתפים ומרכז הורדות','נחש באינטרנט','רב משתתפים · קרבות חדרים · לוחות הישגים · לקוחות חוצי פלטפורמות','🖥️ שחקו בדפדפן','📱 שחקו בנייד','📦 לקוחות שולחניים','📱 לקוחות ניידים','🧩 Scratch / TurboWarp','הורד','Snake Online.app · מתקין DMG · חלון מקורי WKWebView','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','נחש-משחק · חבילת DEB · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (לא חתום)','IPA · נדרש חתימה עצמית · התקן עם Sideloadly / AltStore','🎮 קובץ פרויקט שריטה 3','.sb3 · פתח ב-TurboWarp, לחץ על הדגל הירוק · בניית אתרים במסך מלא תמיד מעודכנת','💡 טיפים','גרסת האינטרנט אינה זקוקה להורדה - הירשם / התחבר / חדרים / צ\'אט / Leaderboard','לקוח מסך מלא = TurboWarp מובנה + הרחבה מרובה משתתפים; הזן שם משתמש וסיסמה כאשר תתבקש','לקוח אינטרנט = האתר המלא המובנה; נפתח ישירות למסך הכניסה','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','IPA של iOS אינו חתום - חתום עליו בעצמך עם Sideloadly / AltStore / Xcode','🐍 Snake Online · מרובה משתתפים בזמן אמת · תומך במצב אולטרה של 50ms'
    ],
    'hi': [
      '🐍 मल्टीप्लेयर साँप','साइन अप → लॉबी → कमरा बनाएँ या जॉइन करें','लॉग इन','साइन अप','यूज़रनेम','पासवर्ड (4-32 अक्षर)','ईमेल (साइन अप के लिए ज़रूरी)','6 अंकों का कोड','कोड भेजें','साइन अप करने के लिए तस्वीर के 4 अक्षर लिखें','तस्वीर के 4 अक्षर','दूसरी तस्वीर','सत्यापन तस्वीर','⌨️ कंप्यूटर: तीर / WASD, स्पेस से फिर जिएँ','🍎 खाओ और बढ़ो। दीवार, खुद या दूसरा साँप = खेल खत्म','मेहमान','सर्वश्रेष्ठ {n}','लॉग आउट','खाता हटाएँ','🏠 कमरे','रिफ़्रेश','➕ कमरा बनाएँ','कमरे का नाम','पासवर्ड (वैकल्पिक)','बनाएँ और जॉइन करें','🤖 अकेले (Doubao के साथ)','💬 लॉबी चैट','कुछ कहें...','👥 दोस्त','🌐 सभी खिलाड़ी','खिलाड़ी खोजें...','🏆 लीडरबोर्ड','स्कोर 0','ऑनलाइन 0','पिंग -','इन: ','धीमा','सामान्य','तेज़','बहुत तेज़','कमरे में जाएँ','तुम मर गए 💀','इस राउंड का स्कोर:','फिर जिएँ','👥 खिलाड़ी','कमरा छोड़ें','💬 कमरे की चैट','चैट (भेजने के लिए Enter)','⚙️ सेटिंग','निजी चैट','बंद करें','संदेश (भेजने के लिए Enter)','भेजें','कमरे का पासवर्ड:','पहले कमरे का नाम लिखें','🔒 लॉक','होस्ट {name} · {n}/{max}','अभी कोई कमरा नहीं। एक बनाएँ!','🙋 {name} तुम्हारा दोस्त बनना चाहता है','🤝 तुम और {name} अब दोस्त हो','💬 {name}: {text}','स्वीकार','मना करें','चैट','भेजा गया','दोस्त जोड़ें','अभी कोई दोस्त नहीं। नीचे एक जोड़ें','इस नाम का कोई खिलाड़ी नहीं','अभी कोई दूसरा खिलाड़ी नहीं','अनुरोध भेजा गया','अनुरोध असफल','लोड हो रहा है…','लोड असफल','अभी कोई संदेश नहीं। नमस्ते कहें!','मैं',' (तुम)','कनेक्शन टूटा, फिर जुड़ रहे हैं…','कमरा भर गया','पहले ईमेल लिखें','ईमेल abc@example.com जैसा होना चाहिए','साइन अप के लिए ईमेल ज़रूरी है','भेज रहे हैं…','भेजा नहीं जा सका','कोड {email} पर भेजा गया (स्पैम देखें)','{n} से','फिर भेजें','नेटवर्क गड़बड़ी, कोड नहीं गया','“कोड भेजें” दबाएँ और 6 अंक लिखें','तस्वीर के 4 अक्षर लिखें','कुछ गड़बड़ हो गई','साइन अप हुआ, लॉगिन नहीं','नेटवर्क गड़बड़ी','इससे खाता और स्कोर हमेशा के लिए मिट जाएँगे। पक्का?','पुष्टि के लिए पासवर्ड लिखें:','खाता मिट गया। खेलने के लिए शुक्रिया!','हटाया नहीं जा सका','नेटवर्क गड़बड़ी, नहीं हटा','ऑटो-रोटेट समर्थित नहीं, फ़ोन घुमाएँ','स्कोर {n}','ऑनलाइन {n}','पिंग {n}ms','स्नेक ऑनलाइन - मल्टीप्लेयर बैटल और डाउनलोड सेंटर','साँप ऑनलाइन','मल्टीप्लेयर · कमरे की लड़ाई · लीडरबोर्ड · क्रॉस-प्लेटफ़ॉर्म क्लाइंट','🖥️ ब्राउज़र में खेलें','📱 मोबाइल पर खेलें','📦 डेस्कटॉप क्लाइंट','📱 मोबाइल ग्राहक','🧩 स्क्रैच / टर्बोवार्प','डाउनलोड करें','स्नेक.ऐप · डीएमजी इंस्टॉलर · नेटिव WKWebView विंडो','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','साँप-खेल · डीईबी पैकेज · डेबियन / उबंटू / दीपिन','com.snake.game · एपीके · एंड्रॉइड 5.0+','🍎 आईओएस (अहस्ताक्षरित)','आईपीए · स्व-हस्ताक्षर आवश्यक · साइडलोडली/ऑल्टस्टोर के साथ इंस्टॉल करें','🎮 स्क्रैच 3 प्रोजेक्ट फ़ाइल','.sb3 · TurboWarp में खोलें, हरे झंडे पर क्लिक करें · फुलस्क्रीन वेब बिल्ड हमेशा अपडेट रहता है','💡टिप्स','वेब संस्करण को डाउनलोड करने की आवश्यकता नहीं है - साइन अप / लॉग इन / रूम / चैट / लीडरबोर्ड','फुलस्क्रीन क्लाइंट = बिल्ट-इन TurboWarp + मल्टीप्लेयर एक्सटेंशन; संकेत मिलने पर उपयोगकर्ता नाम और पासवर्ड दर्ज करें','वेब क्लाइंट = निर्मित पूरी साइट; सीधे लॉगिन स्क्रीन पर खुलता है','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','iOS IPA अहस्ताक्षरित है - इसे स्वयं Sideloadly / AltStore / Xcode से हस्ताक्षरित करें','🐍 स्नेक ऑनलाइन · रीयल-टाइम मल्टीप्लेयर · 50 एमएस अल्ट्रा मोड का समर्थन करता है'
    ],
    'hy': [
      '🐍 Բազմախաղացող օձ','Գրանցում → Նախասրահ → Ստեղծիր կամ միացիր սենյակին','Մուտք','Գրանցում','Օգտանուն','Գաղտնաբառ (4-32 նիշ)','Էլ. փոստ (պարտադիր գրանցման համար)','6-նիշ կոդ','Ուղարկել կոդ','Գրանցվելու համար գրիր նկարի 4 նիշերը','Նկարի 4 նիշերը','Նոր նկար','հաստատման նկար','⌨️ Համակարգիչ՝ սլաքներ / WASD, բացատ՝ վերակենդանանալ','🍎 Կեր, որ մեծանաս։ Պատ, դու կամ ուրիշ օձ = վերջ','Հյուր','Ռեկորդ {n}','Դուրս գալ','Ջնջել հաշիվը','🏠 Սենյակներ','Թարմացնել','➕ Ստեղծել սենյակ','Սենյակի անուն','Գաղտնաբառ (ըստ ցանկության)','Ստեղծել և միանալ','🤖 Մենակ (Դուբաոյի դեմ)','💬 Նախասրահի չատ','Մի բան ասա...','👥 Ընկերներ','🌐 Բոլոր խաղացողները','Փնտրել խաղացողներ...','🏆 Առաջատարներ','Միավոր 0','Առցանց 0','Պինգ -','Մուտք՝ ','Դանդաղ','Սովորական','Արագ','Գերբարձր','Մտնել սենյակ','Դու մեռար 💀','Այս փուլի միավորները՝','Վերակենդանանալ','👥 Խաղացողներ','Լքել սենյակը','💬 Սենյակի չատ','Չատ (Enter՝ ուղարկել)','⚙️ Կարգավորումներ','Անձնական չատ','Փակել','Հաղորդագրություն (Enter՝ ուղարկել)','Ուղարկել','Սենյակի գաղտնաբառը՝','Նախ գրիր սենյակի անունը','🔒 Փակ','Հյուրընկալող {name} · {n}/{max}','Դեռ սենյակներ չկան։ Ստեղծիր մեկը։','🙋 {name}-ը ուզում է ընկերանալ քեզ հետ','🤝 Դու և {name}-ը հիմա ընկերներ եք','💬 {name}՝ {text}','Ընդունել','Մերժել','Չատ','Ուղարկված','Ավելացնել ընկեր','Դեռ ընկերներ չունես։ Ավելացրու մեկին ներքևում','Այդ անունով խաղացող չկա','Դեռ ուրիշ խաղացողներ չկան','Հարցումն ուղարկված է','Հարցումը ձախողվեց','Բեռնում…','Բեռնումը ձախողվեց','Դեռ հաղորդագրություններ չկան։ Ողջունիր։','Ես',' (դու)','Կապը կտրվեց, վերամիանում ենք…','Սենյակը լրիվ է','Նախ գրիր էլ. փոստը','Էլ. փոստը պետք է լինի ինչպես abc@example.com','Գրանցման համար էլ. փոստ է պետք','Ուղարկում…','Չհաջողվեց ուղարկել','Կոդն ուղարկվեց {email}-ին (ստուգիր սպամը)','{n} վրկ','Ուղարկել նորից','Ցանցի սխալ, կոդը չուղարկվեց','Սեղմիր «Ուղարկել կոդ» և գրիր 6 թվանշանները','Գրիր նկարի 4 նիշերը','Ինչ-որ բան սխալ գնաց','Գրանցումը եղավ, մուտքը՝ ոչ','Ցանցի սխալ','Սա ընդմիշտ կջնջի հաշիվդ և միավորներդ։ Վստա՞հ ես։','Հաստատելու համար գրիր գաղտնաբառը՝','Հաշիվը ջնջված է։ Շնորհակալություն խաղալու համար։','Ջնջումը ձախողվեց','Ցանցի սխալ, չջնջվեց','Ինքնապտույտը չի աջակցվում, պտտիր հեռախոսը','Միավոր {n}','Առցանց {n}','Պինգ {n}ms','Snake Online – Multiplayer Battles & Download Center','Snake Online','Multiplayer · Սենյակի մարտեր · Առաջատարներ · Cross-platform հաճախորդներ','🖥️ Խաղացեք բրաուզերում','📱 Խաղալ բջջայինով','📦 Սեղանի հաճախորդներ','📱 Բջջային կապի հաճախորդներ','🧩 Scratch / TurboWarp','Բեռնել','Snake Online.app · DMG տեղադրող · Native WKWebView պատուհան','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','օձ-խաղ · DEB փաթեթ · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (անստորագիր)','IPA · Պահանջվում է ինքնաստորագրում · Տեղադրեք Sideloadly / AltStore-ի միջոցով','🎮 Scratch 3 նախագծի ֆայլ','.sb3 · Բացեք TurboWarp-ում, սեղմեք կանաչ դրոշի վրա · Ամբողջ էկրանով վեբ կառուցումը միշտ թարմացված է','💡 Խորհուրդներ','Վեբ տարբերակը ներբեռնման կարիք չունի — գրանցվեք / մուտք գործեք / սենյակներ / զրուցարան / առաջատարների տախտակ','Ամբողջ էկրանով հաճախորդ = ներկառուցված TurboWarp + բազմախաղացող ընդլայնում; մուտքագրեք օգտանունը և գաղտնաբառը, երբ հուշում են','Վեբ հաճախորդ = ներկառուցված ամբողջական կայքը; բացվում է անմիջապես մուտքի էկրանին','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','iOS IPA-ն ստորագրված չէ. ստորագրեք այն ինքներդ Sideloadly / AltStore / Xcode-ի միջոցով','🐍 Snake Online · Իրական ժամանակի մուլտիպլեյեր · Աջակցում է 50ms ուլտրա ռեժիմին'
    ],
    'km': [
      '🐍 ពស់ពហុអ្នកលេង','ចុះឈ្មោះ → កន្លែងរង់ចាំ → បង្កើត ឬចូលបន្ទប់','ចូល','ចុះឈ្មោះ','ឈ្មោះអ្នកប្រើ','ពាក្យសម្ងាត់ (4-32 តួ)','អ៊ីមែល (ត្រូវការដើម្បីចុះឈ្មោះ)','លេខកូដ 6 ខ្ទង់','ផ្ញើកូដ','វាយ 4 តួអក្សរក្នុងរូបដើម្បីចុះឈ្មោះ','4 តួអក្សរក្នុងរូប','រូបថ្មី','រូបផ្ទៀងផ្ទាត់','⌨️ កុំព្យូទ័រ៖ សញ្ញាព្រួញ / WASD ចន្លោះដើម្បីរស់ឡើងវិញ','🍎 ញ៉ាំដើម្បីធំឡើង។ ជញ្ជាំង ខ្លួនឯង ឬពស់ផ្សេង = ចប់','ភ្ញៀវ','កំណត់ត្រា {n}','ចាកចេញ','លុបគណនី','🏠 បន្ទប់','ផ្ទុកឡើងវិញ','➕ បង្កើតបន្ទប់','ឈ្មោះបន្ទប់','ពាក្យសម្ងាត់ (ស្រេចចិត្ត)','បង្កើត និងចូល','🤖 លេងម្នាក់ឯង (ប្រឆាំង Doubao)','💬 ជជែកកន្លែងរង់ចាំ','និយាយអ្វីមួយ...','👥 មិត្តភក្តិ','🌐 អ្នកលេងទាំងអស់','ស្វែងរកអ្នកលេង...','🏆 តារាងពិន្ទុ','ពិន្ទុ 0','អនឡាញ 0','Ping -','ចូល៖ ','យឺត','ធម្មតា','លឿន','លឿនបំផុត','ចូលបន្ទប់','អ្នកស្លាប់ 💀','ពិន្ទុវិនេះ៖','រស់ឡើងវិញ','👥 អ្នកលេង','ចាកចេញពីបន្ទប់','💬 ជជែកក្នុងបន្ទប់','ជជែក (Enter ដើម្បីផ្ញើ)','⚙️ ការកំណត់','ជជែកឯកជន','បិទ','សារ (Enter ដើម្បីផ្ញើ)','ផ្ញើ','ពាក្យសម្ងាត់បន្ទប់៖','សរសេរឈ្មោះបន្ទប់មុន','🔒 ចាក់សោ','ម្ចាស់ {name} · {n}/{max}','មិនទាន់មានបន្ទប់។ បង្កើតមួយ!','🙋 {name} ចង់ក្លាយជាមិត្តរបស់អ្នក','🤝 អ្នក និង {name} ឥឡូវជាមិត្តគ្នា','💬 {name}៖ {text}','យល់ព្រម','បដិសេធ','ជជែក','បានស្នើ','បន្ថែមមិត្ត','មិនទាន់មានមិត្ត។ បន្ថែមមួយខាងក្រោម','រកមិនឃើញអ្នកលេងឈ្មោះនេះ','មិនទាន់មានអ្នកលេងផ្សេង','បានផ្ញើសំណើ','សំណើបរាជ័យ','កំពុងផ្ទុក…','ផ្ទុកបរាជ័យ','មិនទាន់មានសារ។ សូមស្វាគមន៍!','ខ្ញុំ',' (អ្នក)','ការតភ្ជាប់ដាច់ កំពុងភ្ជាប់ឡើងវិញ…','បន្ទប់ពេញ','សរសេរអ៊ីមែលមុន','អ៊ីមែលគួរដូច abc@example.com','ត្រូវការអ៊ីមែលដើម្បីចុះឈ្មោះ','កំពុងផ្ញើ…','ផ្ញើបរាជ័យ','បានផ្ញើកូដទៅ {email} (ពិនិត្យ spam)','{n} វិ','ផ្ញើម្តងទៀត','បណ្តាញខុស កូដមិនបានផ្ញើ','ចុច “ផ្ញើកូដ” រួចវាយ 6 ខ្ទង់','វាយ 4 តួអក្សរពីរូប','មានអ្វីខុស','ចុះឈ្មោះបាន តែចូលមិនបាន','បណ្តាញខុស','នេះនឹងលុបគណនី និងពិន្ទុជារៀងរហូត។ ប្រាកដ?','វាយពាក្យសម្ងាត់ដើម្បីបញ្ជាក់៖','គណនីត្រូវបានលុប។ អរគុណសម្រាប់ការលេង!','លុបបរាជ័យ','បណ្តាញខុស មិនបានលុប','មិនគាំទ្រការបង្វិលស្វ័យប្រវត្តិ សូមបង្វិលទូរស័ព្ទ','ពិន្ទុ {n}','អនឡាញ {n}','Ping {n}ms','Snake Online - សមរភូមិអ្នកលេងច្រើន និងមជ្ឈមណ្ឌលទាញយក','ពស់អនឡាញ','អ្នកលេងច្រើន · ការប្រយុទ្ធក្នុងបន្ទប់ · តារាងពិន្ទុ · អតិថិជនឆ្លងវេទិកា','🖥️ លេងនៅក្នុងកម្មវិធីរុករក','📱លេងនៅលើទូរស័ព្ទ','📦 អតិថិជនកុំព្យូទ័រ','📱អតិថិជនទូរស័ព្ទចល័ត','🧩 កោស / TurboWarp','ទាញយក','Snake Online.app · កម្មវិធីដំឡើង DMG · បង្អួច WKWebView ដើម','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','ហ្គេមពស់ · កញ្ចប់ DEB · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (មិនបានចុះហត្ថលេខា)','IPA · តម្រូវឱ្យចុះហត្ថលេខាដោយខ្លួនឯង · ដំឡើងជាមួយ Sideloadly / AltStore','🎮 ឯកសារគម្រោង Scratch 3','.sb3 · បើកក្នុង TurboWarp ចុចទង់ពណ៌បៃតង · ការបង្កើតគេហទំព័រពេញអេក្រង់គឺតែងតែទាន់សម័យ','💡 គន្លឹះ','កំណែគេហទំព័រមិនត្រូវការការទាញយកទេ — ចុះឈ្មោះ/ចូល/បន្ទប់/ជជែក/តារាងពិន្ទុ','ម៉ាស៊ីនភ្ញៀវពេញអេក្រង់ = ភ្ជាប់មកជាមួយ TurboWarp + ផ្នែកបន្ថែមអ្នកលេងច្រើន; បញ្ចូលឈ្មោះអ្នកប្រើប្រាស់ និងពាក្យសម្ងាត់នៅពេលត្រូវបានសួរ','ម៉ាស៊ីនភ្ញៀវបណ្តាញ = គេហទំព័រពេញលេញដែលបានសាងសង់ឡើងនៅក្នុង; បើកត្រង់ទៅអេក្រង់ចូល','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','ប្រព័ន្ធប្រតិបត្តិការ iOS IPA មិនត្រូវបានចុះហត្ថលេខា — ចុះហត្ថលេខាដោយខ្លួនឯងជាមួយ Sideloadly / AltStore / Xcode','🐍 Snake Online · អ្នកលេងច្រើនក្នុងពេលជាក់ស្តែង · គាំទ្ររបៀបជ្រុល 50ms'
    ],
    'kk': [
      '🐍 Көпойыншық жылан','Тіркелу → Лобби → Бөлме құру немесе кіру','Кіру','Тіркелу','Пайдаланушы аты','Құпия сөз (4-32 таңба)','Эл. пошта (тіркелуге міндетті)','6 таңбалы код','Код жіберу','Тіркелу үшін суреттегі 4 таңбаны жаз','Суреттегі 4 таңба','Басқа сурет','тексеру суреті','⌨️ Компьютер: бағыттауыштар / WASD, бос орын — қайта тірілу','🍎 Өсу үшін же. Қабырға, өзің немесе басқа жылан = ойын бітті','Қонақ','Рекорд {n}','Шығу','Аккаунтты жою','🏠 Бөлмелер','Жаңарту','➕ Бөлме құру','Бөлме аты','Құпия сөз (міндетті емес)','Құру және кіру','🤖 Жалғыз (Doubao-ға қарсы)','💬 Лобби чаты','Бірдеңе жаз...','👥 Достар','🌐 Барлық ойыншылар','Ойыншыларды іздеу...','🏆 Көшбасшылар','Ұпай 0','Желіде 0','Ping -','Кіру: ','Баяу','Қалыпты','Жылдам','Өте жылдам','Бөлмеге кіру','Сен өлдің 💀','Осы раундтағы ұпай:','Қайта тірілу','👥 Ойыншылар','Бөлмеден шығу','💬 Бөлме чаты','Чат (Enter — жіберу)','⚙️ Параметрлер','Жеке чат','Жабу','Хабарлама (Enter — жіберу)','Жіберу','Бөлме құпия сөзі:','Алдымен бөлме атын жаз','🔒 Құлыпталған','Қожайын {name} · {n}/{max}','Әзірге бөлме жоқ. Біреуін құр!','🙋 {name} сенің досың болғысы келеді','🤝 Сен және {name} енді доссыңдар','💬 {name}: {text}','Қабылдау','Бас тарту','Чат','Сұраныс жіберілді','Дос қосу','Әзірге дос жоқ. Төменнен біреуін қос','Бұл атпен ойыншы жоқ','Әзірге басқа ойыншы жоқ','Сұраныс жіберілді','Сұраныс сәтсіз','Жүктелуде…','Жүктеу сәтсіз','Әзірге хабарлама жоқ. Сәлем де!','Мен',' (сен)','Байланыс үзілді, қайта қосылуда…','Бөлме толы','Алдымен поштаны жаз','Пошта abc@example.com тәрізді болуы керек','Тіркелу үшін пошта міндетті','Жіберілуде…','Жіберу сәтсіз','Код {email} мекенжайына жіберілді (спамды тексер)','{n} сек','Қайта жіберу','Желі қатесі, код жіберілмеді','“Код жіберу” басып, 6 цифрды жаз','Суреттегі 4 таңбаны жаз','Бірдеңе дұрыс болмады','Тіркелу сәтті, кіру сәтсіз','Желі қатесі','Бұл аккаунт пен ұпайларды мәңгі жояды. Сенімдісің бе?','Растау үшін құпия сөзді жаз:','Аккаунт жойылды. Ойнағаның үшін рахмет!','Жою сәтсіз','Желі қатесі, жойылмады','Автошалану қолдаусыз, телефонды бұр','Ұпай {n}','Желіде {n}','Ping {n}ms','Snake Online – көп ойыншы шайқастары және жүктеу орталығы','Жылан онлайн','Көп ойыншы · Бөлмедегі шайқастар · Көшбасшылар тақтасы · Кросс-платформалық клиенттер','🖥️ Браузерде ойнаңыз','📱 Ұялы телефонда ойнаңыз','📦 Жұмыс үстеліндегі клиенттер','📱 Мобильді клиенттер','🧩 Scratch / TurboWarp','Жүктеп алу','Snake Online.app · DMG орнатушысы · жергілікті WKWebView терезесі','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','жылан ойыны · DEB пакеті · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (қол қойылмаған)','IPA · Өздігінен қол қою қажет · Sideloadly / AltStore арқылы орнату','🎮 Scratch 3 жоба файлы','.sb3 · TurboWarp бағдарламасында ашыңыз, жасыл жалаушаны басыңыз · Толық экранды веб құрастыру әрқашан жаңартылған','💡 Кеңестер','Веб-нұсқаны жүктеп алудың қажеті жоқ — тіркелу / кіру / бөлмелер / чат / көшбасшылар тақтасы','Толық экранды клиент = кіріктірілген TurboWarp + көп ойыншы кеңейтімі; сұралғанда пайдаланушы аты мен құпия сөзді енгізіңіз','Веб-клиент = енгізілген толық сайт; тікелей кіру экранына ашылады','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','iOS IPA қолтаңбасы жоқ — оған Sideloadly/AltStore/Xcode арқылы өзіңіз қол қойыңыз','🐍 Snake Online · Нақты уақыттағы мультипликатор · 50 мс ультра режимін қолдайды'
    ],
    'ky': [
      '🐍 Көп оюнчу жылан','Каттоо → Лобби → Бөлмө түзүү же кирүү','Кирүү','Каттоо','Колдонуучу аты','Сырсөз (4-32 белги)','Эл. почта (каттоо үчүн милдеттүү)','6 сандан турган код','Код жөнөтүү','Каттоо үчүн сүрөттөгү 4 белгини жаз','Сүрөттөгү 4 белги','Башка сүрөт','текшерүү сүрөтү','⌨️ Компьютер: багыттоолор / WASD, боштук — кайра тирилүү','🍎 Өсүү үчүн же. Дубал, өзүң же башка жылан = оюн бүттү','Конок','Рекорд {n}','Чыгуу','Аккаунтту өчүрүү','🏠 Бөлмөлөр','Жаңыртуу','➕ Бөлмө түзүү','Бөлмө аты','Сырсөз (милдеттүү эмес)','Түзүү жана кирүү','🤖 Жалгыз (Doubao-го каршы)','💬 Лобби чаты','Бир нерсе жаз...','👥 Достар','🌐 Бардык оюнчулар','Оюнчуларды издөө...','🏆 Лидерлер','Упай 0','Тармакта 0','Ping -','Кирүү: ','Жай','Кадимки','Тез','Өтө тез','Бөлмөгө кирүү','Сен өлдүң 💀','Бул раунддагы упай:','Кайра тирилүү','👥 Оюнчулар','Бөлмөдөн чыгуу','💬 Бөлмө чаты','Чат (Enter — жөнөтүү)','⚙️ Жөндөөлөр','Жеке чат','Жабуу','Билдирүү (Enter — жөнөтүү)','Жөнөтүү','Бөлмөнүн сырсөзү:','Алгач бөлмө атын жаз','🔒 Кулпуланган','Ээси {name} · {n}/{max}','Азырынча бөлмө жок. Бирөөнү түз!','🙋 {name} сенин досуң болгусу келет','🤝 Сен жана {name} эми доссуңар','💬 {name}: {text}','Кабыл алуу','Баш тартуу','Чат','Сурам жөнөтүлдү','Дос кошуу','Азырынча дос жок. Төмөндөн бирөөнү кош','Бул аттагы оюнчу жок','Азырынча башка оюнчу жок','Сурам жөнөтүлдү','Сурам ишке ашпады','Жүктөлүүдө…','Жүктөө ишке ашпады','Азырынча билдирүү жок. Салам де!','Мен',' (сен)','Байланыш үзүлдү, кайра туташууда…','Бөлмө толду','Алгач почтаны жаз','Почта abc@example.com сыяктуу болушу керек','Каттоо үчүн почта милдеттүү','Жөнөтүлүүдө…','Жөнөтүү ишке ашпады','Код {email} дарегине жөнөтүлдү (спамды текшер)','{n} сек','Кайра жөнөтүү','Тармак катасы, код жөнөтүлгөн жок','“Код жөнөтүү” басып, 6 цифраны жаз','Сүрөттөгү 4 белгини жаз','Бир нерсе туура эмес болду','Каттоо ийгиликтүү, кирүү ийгиликсиз','Тармак катасы','Бул аккаунт менен упайларды түбөлүк өчүрөт. Ишенесиңби?','Ырастоо үчүн сырсөздү жаз:','Аккаунт өчүрүлдү. Ойногонуң үчүн ыракмат!','Өчүрүү ишке ашпады','Тармак катасы, өчүрүлгөн жок','Автоайландыруу колдоого алынбайт, телефонду бура','Упай {n}','Тармакта {n}','Ping {n}ms','Snake Online – Көп оюнчу салгылашуулар жана жүктөө борбору','Snake Online','Көп оюнчу · Бөлмө салгылашуулары · Лидер такталары · Платформалар аралык кардарлар','🖥️ Браузерде ойноңуз','📱 Мобилдик телефондо ойноңуз','📦 Иш тактадагы кардарлар','📱 Мобилдик кардарлар','🧩 Scratch / TurboWarp','Жүктөп алуу','Snake Online.app · DMG орнотуучусу · Native WKWebView терезеси','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','жылан оюну · DEB пакети · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (кол коюлбаган)','IPA · Өзүн-өзү кирүү керек · Sideloadly / AltStore менен орнотуу','🎮 Scratch 3 долбоорунун файлы','.sb3 · TurboWarp менен ачыңыз, жашыл желекчени басыңыз · Толук экрандагы веб түзүлүшү ар дайым жаңырып турат','💡 Кеңештер','Веб версиясын жүктөп алуунун кереги жок — катталуу / кирүү / бөлмөлөр / чат / лидер тактасы','Толук экран кардары = орнотулган TurboWarp + көп оюнчу кеңейтүүсү; суралганда колдонуучунун атын жана паролду киргизиңиз','Веб кардар = толугу менен камтылган сайт; кирүү экранына түз ачылат','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','iOS IPA кол коюла элек — ага Sideloadly / AltStore / Xcode менен өзүңүз кол коюңуз','🐍 Snake Online · Реалдуу убактагы көп оюнчу · 50 мс ультра режимин колдойт'
    ],
    'lo': [
      '🐍 ງູຫຼາຍຜູ້ຫຼິ້ນ','ລົງທະບຽນ → ຫ້ອງໂຖງ → ສ້າງ ຫຼື ເຂົ້າຫ້ອງ','ເຂົ້າສູ່ລະບົບ','ລົງທະບຽນ','ຊື່ຜູ້ໃຊ້','ລະຫັດຜ່ານ (4-32 ຕົວ)','ອີເມວ (ຕ້ອງມີເພື່ອລົງທະບຽນ)','ລະຫັດ 6 ໂຕເລກ','ສົ່ງລະຫັດ','ພິມ 4 ຕົວອັກສອນໃນຮູບເພື່ອລົງທະບຽນ','4 ຕົວອັກສອນໃນຮູບ','ຮູບໃໝ່','ຮູບຢືນຢັນ','⌨️ ຄອມພິວເຕີ: ລູກສອນ / WASD, ຊ່ອງວ່າງເພື່ອຟື້ນຄືນ','🍎 ກິນເພື່ອໃຫຍ່ຂຶ້ນ. ກຳແພງ, ຕົວເອງ ຫຼື ງູອື່ນ = ຈົບ','ແຂກ','ສະຖິຕິ {n}','ອອກ','ລຶບບັນຊີ','🏠 ຫ້ອງ','ໂຫຼດຄືນ','➕ ສ້າງຫ້ອງ','ຊື່ຫ້ອງ','ລະຫັດຜ່ານ (ບໍ່ບັງຄັບ)','ສ້າງແລ້ວເຂົ້າ','🤖 ຜູ້ດຽວ (ຕໍ່ Doubao)','💬 ແຊັດຫ້ອງໂຖງ','ເວົ້າຫຍັງສັກຢ່າງ...','👥 ໝູ່','🌐 ຜູ້ຫຼິ້ນທັງໝົດ','ຄົ້ນຫາຜູ້ຫຼິ້ນ...','🏆 ຕາຕະລາງຄະແນນ','ຄະແນນ 0','ອອນໄລນ໌ 0','Ping -','ເຂົ້າ: ','ຊ້າ','ປົກກະຕິ','ໄວ','ໄວທີ່ສຸດ','ເຂົ້າຫ້ອງ','ເຈົ້າຕາຍ 💀','ຄະແນນຮອບນີ້:','ຟື້ນຄືນ','👥 ຜູ້ຫຼິ້ນ','ອອກຈາກຫ້ອງ','💬 ແຊັດໃນຫ້ອງ','ແຊັດ (Enter ເພື່ອສົ່ງ)','⚙️ ການຕັ້ງຄ່າ','ແຊັດສ່ວນຕົວ','ປິດ','ຂໍ້ຄວາມ (Enter ເພື່ອສົ່ງ)','ສົ່ງ','ລະຫັດຜ່ານຫ້ອງ:','ພິມຊື່ຫ້ອງກ່ອນ','🔒 ລັອກ','ເຈົ້າຂອງ {name} · {n}/{max}','ຍັງບໍ່ມີຫ້ອງ. ສ້າງສັກຫ້ອງ!','🙋 {name} ຢາກເປັນໝູ່ເຈົ້າ','🤝 ເຈົ້າ ແລະ {name} ເປັນໝູ່ກັນແລ້ວ','💬 {name}: {text}','ຍອມຮັບ','ປະຕິເສດ','ແຊັດ','ສົ່ງຄຳຂໍແລ້ວ','ເພີ່ມໝູ່','ຍັງບໍ່ມີໝູ່. ເພີ່ມຄົນໜຶ່ງລຸ່ມນີ້','ບໍ່ພົບຜູ້ຫຼິ້ນຊື່ນີ້','ຍັງບໍ່ມີຜູ້ຫຼິ້ນອື່ນ','ສົ່ງຄຳຂໍແລ້ວ','ຄຳຂໍລົ້ມເຫຼວ','ກຳລັງໂຫຼດ…','ໂຫຼດລົ້ມເຫຼວ','ຍັງບໍ່ມີຂໍ້ຄວາມ. ທັກທາຍ!','ຂ້ອຍ',' (ເຈົ້າ)','ການເຊື່ອມຕໍ່ຂາດ, ກຳລັງເຊື່ອມຄືນ…','ຫ້ອງເຕັມ','ພິມອີເມວກ່ອນ','ອີເມວຄວນຄື abc@example.com','ຕ້ອງມີອີເມວເພື່ອລົງທະບຽນ','ກຳລັງສົ່ງ…','ສົ່ງບໍ່ໄດ້','ສົ່ງລະຫັດໄປ {email} ແລ້ວ (ເບິ່ງ spam)','{n} ວິ','ສົ່ງຄືນ','ເຄືອຂ່າຍຜິດ, ລະຫັດບໍ່ຖືກສົ່ງ','ກົດ “ສົ່ງລະຫັດ” ແລ້ວພິມ 6 ໂຕເລກ','ພິມ 4 ຕົວອັກສອນຈາກຮູບ','ມີບາງຢ່າງຜິດພາດ','ລົງທະບຽນໄດ້ ແຕ່ເຂົ້າບໍ່ໄດ້','ເຄືອຂ່າຍຜິດ','ສິ່ງນີ້ຈະລຶບບັນຊີ ແລະ ຄະແນນຕະຫຼອດໄປ. ແນ່ໃຈບໍ່?','ພິມລະຫັດຜ່ານເພື່ອຢືນຢັນ:','ລຶບບັນຊີແລ້ວ. ຂອບໃຈທີ່ຫຼິ້ນ!','ລຶບລົ້ມເຫຼວ','ເຄືອຂ່າຍຜິດ, ບໍ່ໄດ້ລຶບ','ບໍ່ຮອງຮັບການໝຸນອັດຕະໂນມັດ, ໝຸນໂທລະສັບ','ຄະແນນ {n}','ອອນໄລນ໌ {n}','Ping {n}ms','ງູອອນໄລນ໌ – ຮົບຫຼາຍຜູ້ຫຼິ້ນ & ສູນດາວໂຫຼດ','ງູອອນໄລນ໌','ຜູ້ຫຼິ້ນຫຼາຍຄົນ · ການຕໍ່ສູ້ໃນຫ້ອງ · ກະດານຜູ້ນຳ · ລູກຄ້າຂ້າມເວທີ','🖥️ ຫຼິ້ນໃນ browser','📱ຫຼິ້ນໃນມືຖື','📦 ລູກຄ້າຕັ້ງໂຕະ','📱ລູກຄ້າມືຖື','🧩 ຮອຍຂີດຂ່ວນ / TurboWarp','ດາວໂຫຼດ','Snake Online.app · DMG · Drag to Applications · Repair tool included','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','ເກມງູ · ຊຸດ DEB · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (ບໍ່ໄດ້ເຊັນ)','IPA · ຕ້ອງການເຊັນຊື່ດ້ວຍຕົນເອງ · ຕິດຕັ້ງດ້ວຍ Sideloadly / AltStore','🎮 ໄຟລ໌ໂຄງການ Scratch 3','.sb3 · ເປີດໃນ TurboWarp, ຄລິກທີ່ທຸງສີຂຽວ · ການສ້າງເວັບເຕັມຈໍແມ່ນອັບເດດສະເໝີ.','💡ເຄັດລັບ','ເວີຊັ່ນເວັບຕ້ອງການບໍ່ມີການດາວໂຫຼດ — ລົງທະບຽນ / ເຂົ້າສູ່ລະບົບ / ຫ້ອງ / ສົນທະນາ / ກະດານຈັດອັນດັບ','ລູກຄ້າເຕັມຈໍ = ຕົວຂະຫຍາຍ TurboWarp + multiplayer; ໃສ່ຊື່ຜູ້ໃຊ້ ແລະລະຫັດຜ່ານເມື່ອຖືກຖາມ','ລູກຄ້າເວັບ = ເວັບໄຊທ໌ເຕັມທີ່ສ້າງຂຶ້ນ; ເປີດຊື່ໄປຫາໜ້າຈໍເຂົ້າສູ່ລະບົບ','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','iOS IPA ບໍ່ຖືກເຊັນ — ເຊັນມັນດ້ວຍ Sideloadly / AltStore / Xcode','🐍 Snake Online · ຜູ້ນຫຼາຍເວລາຈິງ · ຮອງຮັບໂໝດ ultra 50ms'
    ],
    'lt': [
      '🐍 Daugelio žaidėjų gyvatė','Registruokis → Laukiamasis → Sukurk arba prisijunk prie kambario','Prisijungti','Registruotis','Vartotojo vardas','Slaptažodis (4-32 simboliai)','El. paštas (būtinas registracijai)','6 skaitmenų kodas','Siųsti kodą','Įvesk 4 paveikslėlio simbolius, kad užsiregistruotum','4 simboliai paveikslėlyje','Kitas paveikslėlis','patikros paveikslėlis','⌨️ Kompiuteris: rodyklės / WASD, tarpas – atgimti','🍎 Valgyk ir augk. Siena, tu pats ar kita gyvatė = pabaiga','Svečias','Rekordas {n}','Atsijungti','Ištrinti paskyrą','🏠 Kambariai','Atnaujinti','➕ Sukurti kambarį','Kambario pavadinimas','Slaptažodis (neprivalomas)','Sukurti ir prisijungti','🤖 Vienas (prieš Doubao)','💬 Laukiamojo pokalbis','Pasakyk ką nors...','👥 Draugai','🌐 Visi žaidėjai','Ieškoti žaidėjų...','🏆 Lyderių lentelė','Taškai 0','Prisijungę 0','Ping -','Įeiti: ','Lėtai','Įprastai','Greitai','Labai greitai','Įeiti į kambarį','Tu mirėsi 💀','Šio raundo taškai:','Atgimti','👥 Žaidėjai','Išeiti iš kambario','💬 Kambario pokalbis','Pokalbis (Enter – siųsti)','⚙️ Nustatymai','Privatus pokalbis','Uždaryti','Žinutė (Enter – siųsti)','Siųsti','Kambario slaptažodis:','Pirmiausia įvesk kambario pavadinimą','🔒 Užrakinta','Šeimininkas {name} · {n}/{max}','Kambarių dar nėra. Sukurk vieną!','🙋 {name} nori būti tavo draugas','🤝 Tu ir {name} dabar draugai','💬 {name}: {text}','Priimti','Atmesti','Pokalbis','Išsiųsta','Pridėti draugą','Draugų dar nėra. Pridėk vieną žemiau','Nėra žaidėjo tokiu vardu','Kitų žaidėjų dar nėra','Užklausa išsiųsta','Užklausa nepavyko','Įkeliama…','Įkelti nepavyko','Žinučių dar nėra. Pasakyk labas!','Aš',' (tu)','Ryšys nutrūko, jungiamasi iš naujo…','Kambarys pilnas','Pirmiausia įvesk el. paštą','El. paštas turi atrodyti kaip abc@example.com','Registracijai būtinas el. paštas','Siunčiama…','Nepavyko išsiųsti','Kodas išsiųstas į {email} (patikrink šlamštą)','{n} s','Siųsti dar kartą','Tinklo klaida, kodas neišsiųstas','Spausk „Siųsti kodą“ ir įvesk 6 skaitmenis','Įvesk 4 simbolius iš paveikslėlio','Kažkas nepavyko','Registracija pavyko, prisijungti nepavyko','Tinklo klaida','Tai visam laikui ištrins paskyrą ir taškus. Tikrai?','Įvesk slaptažodį patvirtinimui:','Paskyra ištrinta. Ačiū, kad žaidei!','Ištrinti nepavyko','Tinklo klaida, neištrinta','Automatinis pasukimas nepalaikomas, pasuk telefoną','Taškai {n}','Prisijungę {n}','Ping {n}ms','„Snake Online“ – kelių žaidėjų kovos ir atsisiuntimo centras','Gyvatė internete','Kelių žaidėjų žaidimas · Kambarių mūšiai · Lyderių lentelės · Kelių platformų klientai','🖥️ Žaisti naršyklėje','📱 Žaisk mobiliajame telefone','📦 Staliniai klientai','📱 Mobilieji klientai','🧩 Scratch / TurboWarp','Atsisiųsti','Snake Online.app · DMG diegimo programa · Vietinis WKWebView langas','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','snake-game · DEB paketas · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (nepasirašytas)','IPA · Reikalingas savarankiškas pasirašymas · Įdiekite naudodami Sideloadly / AltStore','🎮 Scratch 3 projekto failas','.sb3 · Atidarykite TurboWarp, spustelėkite žalią vėliavėlę · Viso ekrano žiniatinklio kūrimas visada atnaujintas','💡 Patarimai','Žiniatinklio versijos atsisiųsti nereikia – prisiregistruokite / prisijunkite / kambariai / pokalbiai / lyderių lentelė','Viso ekrano klientas = įmontuotas TurboWarp + kelių žaidėjų plėtinys; įveskite vartotojo vardą ir slaptažodį, kai būsite paraginti','Žiniatinklio klientas = visa integruota svetainė; atsidaro tiesiai į prisijungimo ekraną','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','„IOS“ IPA nepasirašyta – pasirašykite jį patys naudodami „Sideloadly“ / „AltStore“ / „Xcode“.','🐍 Snake Online · Realaus laiko kelių žaidėjų žaidimas · Palaiko 50 ms ultra režimą'
    ],
    'lv': [
      '🐍 Vairāku spēlētāju čūska','Reģistrējies → Uzgaidāmā → Izveido vai pievienojies istabai','Pieteikties','Reģistrēties','Lietotājvārds','Parole (4-32 rakstzīmes)','E-pasts (obligāts reģistrācijai)','6 ciparu kods','Nosūtīt kodu','Ievadi 4 attēla rakstzīmes, lai reģistrētos','4 rakstzīmes attēlā','Cits attēls','verifikācijas attēls','⌨️ Dators: bultiņas / WASD, atstarpe – atdzimt','🍎 Ēd, lai augtu. Siena, tu pats vai cita čūska = beigas','Viesis','Rekords {n}','Iziet','Dzēst kontu','🏠 Istabas','Atsvaidzināt','➕ Izveidot istabu','Istabas nosaukums','Parole (neobligāta)','Izveidot un pievienoties','🤖 Viens (pret Doubao)','💬 Uzgaidāmās tērzēšana','Pasaki kaut ko...','👥 Draugi','🌐 Visi spēlētāji','Meklēt spēlētājus...','🏆 Līderu saraksts','Punkti 0','Tiešsaistē 0','Ping -','Ieeja: ','Lēni','Parasti','Ātri','Ļoti ātri','Ieiet istabā','Tu nomiri 💀','Šīs kārtas punkti:','Atdzimt','👥 Spēlētāji','Iziet no istabas','💬 Istabas tērzēšana','Tērzēšana (Enter – nosūtīt)','⚙️ Iestatījumi','Privātā tērzēšana','Aizvērt','Ziņa (Enter – nosūtīt)','Nosūtīt','Istabas parole:','Vispirms ieraksti istabas nosaukumu','🔒 Aizslēgta','Saimnieks {name} · {n}/{max}','Istabu vēl nav. Izveido vienu!','🙋 {name} grib būt tavs draugs','🤝 Tu un {name} tagad esat draugi','💬 {name}: {text}','Pieņemt','Noraidīt','Tērzēšana','Nosūtīts','Pievienot draugu','Draugu vēl nav. Pievieno kādu zemāk','Nav spēlētāja ar šādu vārdu','Citu spēlētāju vēl nav','Pieprasījums nosūtīts','Pieprasījums neizdevās','Ielādē…','Ielāde neizdevās','Ziņu vēl nav. Pasaki sveiki!','Es',' (tu)','Savienojums pārtrūka, pievienojas no jauna…','Istaba ir pilna','Vispirms ieraksti e-pastu','E-pastam jāizskatās kā abc@example.com','Reģistrācijai nepieciešams e-pasts','Sūta…','Neizdevās nosūtīt','Kods nosūtīts uz {email} (pārbaudi surogātpastu)','{n} s','Nosūtīt vēlreiz','Tīkla kļūda, kods nav nosūtīts','Spied “Nosūtīt kodu” un ievadi 6 ciparus','Ievadi 4 rakstzīmes no attēla','Kaut kas nogāja greizi','Reģistrācija izdevās, pieteikšanās ne','Tīkla kļūda','Tas neatgriezeniski dzēsīs kontu un punktus. Droši?','Ievadi paroli, lai apstiprinātu:','Konts dzēsts. Paldies par spēli!','Dzēšana neizdevās','Tīkla kļūda, nav dzēsts','Automātiskā pagriešana nav atbalstīta, pagriez telefonu','Punkti {n}','Tiešsaistē {n}','Ping {n}ms','Snake Online — vairāku spēlētāju cīņas un lejupielādes centrs','Snake tiešsaistē','Vairāku spēlētāju spēle · Istabu cīņas · Līderu saraksti · Vairāku platformu klienti','🖥️ Spēlējiet pārlūkprogrammā','📱 Spēlējiet mobilajā ierīcē','📦 Galddatoru klienti','📱 Mobilie klienti','🧩 Scratch / TurboWarp','Lejupielādēt','Snake Online.app · DMG instalētājs · Vietējais WKWebView logs','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','snake-game · DEB pakotne · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (neparakstīts)','IPA · Nepieciešama pašparakstīšanās · Instalējiet ar Sideloadly / AltStore','🎮 Scratch 3 projekta fails','.sb3 · Atveriet programmā TurboWarp, noklikšķiniet uz zaļā karoga · Pilnekrāna tīmekļa versija vienmēr ir atjaunināta','💡 Padomi','Tīmekļa versijai nav nepieciešama lejupielāde — reģistrējieties / piesakieties / telpas / tērzēšana / līderu saraksts','Pilnekrāna klients = iebūvēts TurboWarp + vairāku spēlētāju paplašinājums; ievadiet lietotājvārdu un paroli, kad tas tiek prasīts','Web klients = visa vietne iebūvēta; tiek atvērts tieši pieteikšanās ekrānā','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','iOS IPA ir neparakstīts — parakstiet to pats, izmantojot Sideloadly / AltStore / Xcode','🐍 Snake Online · Reāllaika vairāku spēlētāju spēle · Atbalsta 50 ms ultra režīmu'
    ],
    'mk': [
      '🐍 Змија за повеќе играчи','Регистрирај се → Лоби → Создај или влези во соба','Најава','Регистрација','Корисничко име','Лозинка (4-32 знаци)','Е-пошта (задолжителна за регистрација)','Код од 6 цифри','Испрати код','Впиши ги 4 знаци од сликата за да се регистрираш','4 знаци од сликата','Нова слика','слика за проверка','⌨️ Компјутер: стрелки / WASD, празно место за оживување','🍎 Јади за да растеш. Ѕид, ти самиот или друга змија = крај','Гостин','Рекорд {n}','Одјава','Избриши сметка','🏠 Соби','Освежи','➕ Создај соба','Име на соба','Лозинка (незадолжително)','Создај и влези','🤖 Сам (против Doubao)','💬 Чат во лоби','Кажи нешто...','👥 Пријатели','🌐 Сите играчи','Пребарај играчи...','🏆 Ранг-листа','Поени 0','Онлајн 0','Ping -','Влез: ','Бавно','Нормално','Брзо','Многу брзо','Влези во соба','Загина 💀','Поени во оваа рунда:','Оживеј','👥 Играчи','Напушти соба','💬 Чат во соба','Чат (Enter за испраќање)','⚙️ Поставки','Приватен чат','Затвори','Порака (Enter за испраќање)','Испрати','Лозинка на собата:','Прво впиши име на соба','🔒 Заклучена','Домаќин {name} · {n}/{max}','Сè уште нема соби. Создај една!','🙋 {name} сака да биде твој пријател','🤝 Ти и {name} сега сте пријатели','💬 {name}: {text}','Прифати','Одбиј','Чат','Испратено','Додај пријател','Сè уште немаш пријатели. Додај некого подолу','Нема играч со тоа име','Сè уште нема други играчи','Барањето е испратено','Барањето не успеа','Вчитување…','Вчитувањето не успеа','Сè уште нема пораки. Кажи здраво!','Јас',' (ти)','Врската прекина, повторно поврзување…','Собата е полна','Прво впиши е-пошта','Е-поштата треба да изгледа како abc@example.com','Е-поштата е задолжителна за регистрација','Испраќање…','Не успеа испраќањето','Кодот е испратен на {email} (провери спам)','{n} сек','Испрати повторно','Мрежна грешка, кодот не е испратен','Кликни „Испрати код“ и впиши 6 цифри','Впиши ги 4 знаци од сликата','Нешто тргна наопаку','Регистрацијата успеа, најавата не','Мрежна грешка','Ова трајно ќе ја избрише сметката и поените. Сигурно?','Впиши лозинка за потврда:','Сметката е избришана. Благодариме за играта!','Бришењето не успеа','Мрежна грешка, не е избришано','Автоматското ротирање не е поддржано, заврти го телефонот','Поени {n}','Онлајн {n}','Ping {n}ms','Snake Online – Центар за битки и преземања со повеќе играчи','Змија онлајн','Мултиплеер · Битки во соба · Табли на водачи · Клиенти на повеќе платформи','🖥️ Играј во прелистувач','📱 Играј на мобилен','📦 Десктоп клиенти','📱 Мобилни клиенти','🧩 Скреч / TurboWarp','Преземи','Snake Online.app · Инсталатор на DMG · Прозорец за мајчин WKWebView','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','змија-игра · DEB пакет · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (непотпишан)','IPA · Потребно е самопотпишување · Инсталирајте со Sideloadly / AltStore','🎮 Скреч 3 проектна датотека','.sb3 · Отворете во TurboWarp, кликнете на зеленото знаменце · Веб-изградбата на цел екран е секогаш ажурирана','💡 Совети','Веб-верзијата не треба преземање - регистрирајте се / најавите / соби / разговор / табла на водачи','Клиент на цел екран = вграден TurboWarp + екстензија за повеќе играчи; внесете корисничко име и лозинка кога ќе биде побарано','Веб-клиент = целосно вградена локација; се отвора директно на екранот за најавување','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','iOS IPA е непотпишана - потпишете ја сами со Sideloadly / AltStore / Xcode','🐍 Snake Online · Мултиплеер во реално време · Поддржува ултра режим од 50 ms'
    ],
    'mt': [
      '🐍 Serp b’ħafna plejers','Irreġistra → Lobby → Oħloq jew ingħaqad ma’ kamra','Idħol','Irreġistra','Isem tal-utent','Password (4-32 karattru)','Email (meħtieġ biex tirreġistra)','Kodiċi ta’ 6 ċifri','Ibgħat il-kodiċi','Ikteb l-4 karattri fl-istampa biex tirreġistra','4 karattri fl-istampa','Stampa oħra','stampa tal-verifika','⌨️ Kompjuter: vleġeġ / WASD, spazju biex tirxoxta','🍎 Ikel biex tikber. Ħajt, int stess jew serp ieħor = tmiem','Mistieden','L-aħjar {n}','Oħroġ','Ħassar il-kont','🏠 Kmamar','Aġġorna','➕ Oħloq kamra','Isem il-kamra','Password (mhux obbligatorju)','Oħloq u ingħaqad','🤖 Waħdi (kontra Doubao)','💬 Chat tal-lobby','Għid xi ħaġa...','👥 Ħbieb','🌐 Il-plejers kollha','Fittex plejers...','🏆 Klassifika','Punti 0','Onlajn 0','Ping -','Idħol: ','Bil-mod','Normali','Mgħaġġel','Ħafna mgħaġġel','Idħol fil-kamra','Mint 💀','Punti ta’ dan ir-round:','Erġa’ ħaj','👥 Plejers','Ħalli l-kamra','💬 Chat tal-kamra','Chat (Enter biex tibgħat)','⚙️ Settings','Chat privat','Agħlaq','Messaġġ (Enter biex tibgħat)','Ibgħat','Password tal-kamra:','Ikteb l-isem tal-kamra l-ewwel','🔒 Msakkra','Ospitu {name} · {n}/{max}','Għad m’hemmx kmamar. Oħloq waħda!','🙋 {name} irid ikun ħabib tiegħek','🤝 Int u {name} issa ħbieb','💬 {name}: {text}','Aċċetta','Irrifjuta','Chat','Mibgħut','Żid ħabib','Għad m’għandekx ħbieb. Żid wieħed hawn taħt','M’hemmx plejer b’dan l-isem','Għad m’hemmx plejers oħra','It-talba ntbagħtet','It-talba falliet','Qed jitgħabba…','It-tagħbija falliet','Għad m’hemmx messaġġi. Għid bonjour!','Jien',' (int)','Il-konnessjoni nqatgħet, qed nerġa’ nqabbad…','Il-kamra mimlija','Ikteb l-email l-ewwel','L-email għandha tkun bħal abc@example.com','L-email hija meħtieġa biex tirreġistra','Qed jibgħat…','Ma ntbagħatx','Kodiċi mibgħut lil {email} (iċċekkja l-ispam)','{n} s','Ibgħat mill-ġdid','Żball tan-netwerk, il-kodiċi ma ntbagħatx','Agħfas “Ibgħat il-kodiċi” u ikteb 6 ċifri','Ikteb l-4 karattri mill-istampa','Xi ħaġa marret ħażin','Irreġistrajt, imma d-dħul falla','Żball tan-netwerk','Dan iħassar il-kont u l-punti għal dejjem. Żgur?','Ikteb il-password biex tikkonferma:','Il-kont tħassar. Grazzi talli lgħabt!','Il-ħassir falla','Żball tan-netwerk, ma tħassarx','Rotazzjoni awtomatika mhix appoġġjata, dawwar il-mowbajl','Punti {n}','Onlajn {n}','Ping {n}ms','Snake Online – Battalji Multiplayer & Ċentru tat-Tniżżil','Serp Online','Multiplayer · Battalji tal-kamra · Leaderboards · Klijenti cross-platform','🖥️ Ilgħab fil-browser','📱 Ilgħab fuq il-mowbajl','📦 Klijenti tad-desktop','📱 Klijenti mobbli','🧩 Scratch / TurboWarp','Niżżel','Snake Online.app · Installatur DMG · Tieqa Nattiva WKWebView','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','logħba tas-serp · Pakkett DEB · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (mhux iffirmat)','IPA · Meħtieġa awto-sinjal · Installa b\'Sideloadly / AltStore','🎮 Scratch 3 fajl tal-proġett','.sb3 · Iftaħ f\'TurboWarp, ikklikkja l-bandiera ħadra · Il-bini tal-web fuq skrin sħiħ huwa dejjem aġġornat','💡 Għajnuniet','Il-verżjoni tal-web m\'għandha bżonn l-ebda tniżżil — iffirma / idħol / kmamar / chat / leaderboard','Klijent tal-iskrin sħiħ = TurboWarp integrat + estensjoni multiplayer; daħħal l-isem tal-utent u l-password meta tintalab','Web client = is-sit sħiħ mibni; tiftaħ dritt għall-iskrin tal-login','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','L-iOS IPA mhix iffirmata — iffirmaha lilek innifsek b\'Sideloadly / AltStore / Xcode','🐍 Snake Online · Multiplayer f\'ħin reali · Jappoġġja l-modalità ultra 50ms'
    ],
    'mn': [
      '🐍 Олон тоглогчийн могой','Бүртгүүлэх → Лобби → Өрөө үүсгэх эсвэл нэгдэх','Нэвтрэх','Бүртгүүлэх','Хэрэглэгчийн нэр','Нууц үг (4-32 тэмдэгт)','Имэйл (бүртгүүлэхэд заавал)','6 оронтой код','Код илгээх','Бүртгүүлэхийн тулд зураг дээрх 4 тэмдэгтийг бич','Зураг дээрх 4 тэмдэгт','Өөр зураг','баталгаажуулах зураг','⌨️ Компьютер: сумнууд / WASD, зай — дахин амилах','🍎 Өсөхийн тулд ид. Хана, өөрөө эсвэл өөр могой = тоглоом дууслаа','Зочин','Дээд {n}','Гарах','Бүртгэл устгах','🏠 Өрөөнүүд','Сэргээх','➕ Өрөө үүсгэх','Өрөөний нэр','Нууц үг (заавал биш)','Үүсгэж нэгдэх','🤖 Ганцаараа (Doubao-той)','💬 Лобби чат','Ямар нэгэн зүйл хэл...','👥 Найзууд','🌐 Бүх тоглогчид','Тоглогч хайх...','🏆 Тэргүүлэгчид','Оноо 0','Онлайн 0','Ping -','Орох: ','Удаан','Хэвийн','Хурдан','Маш хурдан','Өрөөнд орох','Чи үхлээ 💀','Энэ тойргийн оноо:','Дахин амилах','👥 Тоглогчид','Өрөөнөөс гарах','💬 Өрөөний чат','Чат (Enter — илгээх)','⚙️ Тохиргоо','Хувийн чат','Хаах','Мессеж (Enter — илгээх)','Илгээх','Өрөөний нууц үг:','Эхлээд өрөөний нэрийг бич','🔒 Цоожтой','Эзэн {name} · {n}/{max}','Одоохондоо өрөө байхгүй. Нэгийг үүсгэ!','🙋 {name} чиний найз болохыг хүсэж байна','🤝 Чи болон {name} одоо найзууд','💬 {name}: {text}','Хүлээн авах','Татгалзах','Чат','Илгээсэн','Найз нэмэх','Одоохондоо найз байхгүй. Доороос нэгийг нэм','Ийм нэртэй тоглогч байхгүй','Одоохондоо өөр тоглогч байхгүй','Хүсэлт илгээгдлээ','Хүсэлт амжилтгүй','Ачаалж байна…','Ачаалал амжилтгүй','Одоохондоо мессеж байхгүй. Сайн уу гэж хэл!','Би',' (чи)','Холболт тасарлаа, дахин холбогдож байна…','Өрөө дүүрсэн','Эхлээд имэйлээ бич','Имэйл abc@example.com шиг байх ёстой','Бүртгүүлэхэд имэйл заавал','Илгээж байна…','Илгээж чадсангүй','Код {email} руу илгээгдлээ (спам шалга)','{n} сек','Дахин илгээх','Сүлжээний алдаа, код илгээгдсэнгүй','“Код илгээх” дараад 6 орон бич','Зураг дээрх 4 тэмдэгтийг бич','Ямар нэгэн зүйл буруу болсон','Бүртгэгдлээ, гэхдээ нэвтэрч чадсангүй','Сүлжээний алдаа','Энэ бүртгэл болон оноог бүрмөсөн устана. Итгэлтэй байна уу?','Баталгаажуулах нууц үгээ бич:','Бүртгэл устлаа. Тоглосонд баярлалаа!','Устгаж чадсангүй','Сүлжээний алдаа, устаагүй','Автомат эргэлт дэмжигдэхгүй, утсаа эргүүл','Оноо {n}','Онлайн {n}','Ping {n}ms','Могойн онлайн – Олон тоглогчийн тулаан ба татаж авах төв','Могой онлайн','Олон тоглогч · Өрөөний тулаан · Тэргүүлэгчдийн самбар · Хөндлөн платформ үйлчлүүлэгчид','🖥️ Хөтөч дээр тоглуулаарай','📱 Гар утсан дээрээ тогло','📦 Ширээний үйлчлүүлэгчид','📱 Гар утасны үйлчлүүлэгчид','🧩 Scratch / TurboWarp','Татаж авах','Snake Online.app · DMG суулгагч · Уугуул WKWebView цонх','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','могой тоглоом · DEB багц · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (гарын үсэггүй)','IPA · Өөрөө гарын үсэг зурах шаардлагатай · Sideloadly / AltStore ашиглан суулгана','🎮 Scratch 3 төслийн файл','.sb3 · TurboWarp дээр нээгээд, ногоон туг дээр товшино уу · Бүтэн дэлгэцийн вэб бүтээх нь үргэлж шинэчлэгддэг.','💡 Зөвлөмж','Вэб хувилбарыг татаж авах шаардлагагүй - бүртгүүлэх / нэвтрэх / өрөөнүүд / чат / тэргүүлэгчдийн самбар','Бүтэн дэлгэцийн клиент = суурилагдсан TurboWarp + олон тоглогчийн өргөтгөл; асуух үед хэрэглэгчийн нэр, нууц үгээ оруулна уу','Вэб үйлчлүүлэгч = бүтнээр нь суулгасан сайт; Нэвтрэх дэлгэц рүү шууд нээгдэнэ','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','iOS IPA нь гарын үсэг зураагүй байна - Sideloadly / AltStore / Xcode ашиглан өөрөө гарын үсэг зурна уу','🐍 Snake Online · Бодит цагийн олон тоглогч · 50ms хэт горимыг дэмждэг'
    ],
    'my': [
      '🐍 မြွေဂိမ်း (အများသုံး)','စာရင်းသွင်း → ဧည့်ခန်း → အခန်းဖန်တီး သို့မဟုတ် ဝင်ရောက်','အကောင့်ဝင်ရန်','စာရင်းသွင်းရန်','အသုံးပြုသူအမည်','စကားဝှက် (4-32 လုံး)','အီးမေးလ် (စာရင်းသွင်းရန် လိုအပ်)','ဂဏန်း 6 လုံး ကုဒ်','ကုဒ်ပို့ရန်','စာရင်းသွင်းရန် ပုံထဲမှ စာလုံး 4 လုံး ရိုက်ထည့်','ပုံထဲမှ စာလုံး 4 လုံး','ပုံအသစ်','အတည်ပြုပုံ','⌨️ ကွန်ပျူတာ: မြှားများ / WASD၊ ကွက်လပ်ဖြင့် ပြန်ရှင်သန်','🍎 စားပြီး ကြီးထွား။ နံရံ၊ မိမိ သို့မဟုတ် အခြားမြွေ = ပြီးဆုံး','ဧည့်သည်','စံချိန် {n}','ထွက်ရန်','အကောင့်ဖျက်ရန်','🏠 အခန်းများ','ပြန်လည်စတင်ရန်','➕ အခန်းဖန်တီးရန်','အခန်းအမည်','စကားဝှက် (မလိုအပ်)','ဖန်တီးပြီး ဝင်ရန်','🤖 တစ်ယောက်တည်း (Doubao နှင့်)','💬 ဧည့်ခန်း ချတ်','တစ်ခုခု ပြော...','👥 မိတ်ဆွေများ','🌐 ကစားသမားအားလုံး','ကစားသမား ရှာရန်...','🏆 ထိပ်တန်းစာရင်း','အမှတ် 0','အွန်လိုင်း 0','Ping -','ဝင်ရန်: ','နှေး','ပုံမှန်','မြန်','အလွန်မြန်','အခန်းထဲ ဝင်ရန်','သင်သေသွားပြီ 💀','ဒီပတ် အမှတ်:','ပြန်ရှင်သန်ရန်','👥 ကစားသမားများ','အခန်းမှ ထွက်ရန်','💬 အခန်းချတ်','ချတ် (ပို့ရန် Enter)','⚙️ ဆက်တင်','ကိုယ်ပိုင် ချတ်','ပိတ်ရန်','စာ (ပို့ရန် Enter)','ပို့ရန်','အခန်း စကားဝှက်:','အခန်းအမည် အရင်ရိုက်ပါ','🔒 သော့ခတ်ထား','အိမ်ရှင် {name} · {n}/{max}','အခန်း မရှိသေးပါ။ တစ်ခု ဖန်တီး!','🙋 {name} သင့်မိတ်ဆွေ ဖြစ်ချင်သည်','🤝 သင် နှင့် {name} ယခု မိတ်ဆွေ ဖြစ်ပြီ','💬 {name}: {text}','လက်ခံရန်','ငြင်းပယ်ရန်','ချတ်','တောင်းဆိုပြီး','မိတ်ဆွေ ထည့်ရန်','မိတ်ဆွေ မရှိသေးပါ။ အောက်တွင် တစ်ခု ထည့်ပါ','ဒီအမည်နှင့် ကစားသမား မရှိ','အခြား ကစားသမား မရှိသေးပါ','တောင်းဆိုမှု ပို့ပြီး','တောင်းဆိုမှု မအောင်မြင်','ဖွင့်နေသည်…','ဖွင့်၍ မရပါ','စာ မရှိသေးပါ။ မင်္ဂလာပါ ပြောပါ!','ကျွန်ုပ်',' (သင်)','ချိတ်ဆက်မှု ပြတ်သွား၊ ပြန်ချိတ်နေသည်…','အခန်း ပြည့်နေသည်','အီးမေးလ် အရင်ရိုက်ပါ','အီးမေးလ်က abc@example.com ကဲ့သို့ ဖြစ်ရမည်','စာရင်းသွင်းရန် အီးမေးလ် လိုအပ်','ပို့နေသည်…','ပို့၍ မရပါ','ကုဒ်ကို {email} သို့ ပို့ပြီး (spam စစ်ပါ)','{n} စက္ကန့်','ပြန်ပို့ရန်','ကွန်ရက် အမှား၊ ကုဒ် မပို့ရသေး','“ကုဒ်ပို့ရန်” နှိပ်ပြီး ဂဏန်း 6 လုံး ရိုက်ပါ','ပုံထဲမှ စာလုံး 4 လုံး ရိုက်ပါ','တစ်ခုခု မှားသွားသည်','စာရင်းသွင်းပြီး၊ ဝင်၍ မရပါ','ကွန်ရက် အမှား','ဤသည် အကောင့်နှင့် အမှတ်များကို အပြီးအပိုင် ဖျက်မည်။ သေချာလား?','အတည်ပြုရန် စကားဝှက် ရိုက်ပါ:','အကောင့် ဖျက်ပြီး။ ကစားပေးသည့်အတွက် ကျေးဇူးတင်ပါ!','ဖျက်၍ မရပါ','ကွန်ရက် အမှား၊ မဖျက်ရသေး','အလိုအလျောက် လှည့်ခြင်း မပံ့ပိုးပါ၊ ဖုန်းကို လှည့်ပါ','အမှတ် {n}','အွန်လိုင်း {n}','Ping {n}ms','Snake အွန်လိုင်း - ဂိမ်းကစားသူအများအပြားနှင့် ဒေါင်းလုဒ်စင်တာ','မြွေ အွန်လိုင်း','ကစားသူအများအပြား · အခန်းတွင်းတိုက်ပွဲများ · ဦးဆောင်ဘုတ်အဖွဲ့ · ပလပ်ဖောင်းဖြတ်ကျော်ဖောက်သည်များ','🖥️ browser တွင်ကစားပါ။','📱 မိုဘိုင်းတွင် ကစားပါ။','📦 Desktop ဖောက်သည်များ','📱 မိုဘိုင်းဖုန်းလိုင်းများ','🧩 ခြစ်ရာ/TurboWarp','ဒေါင်းလုဒ်လုပ်ပါ။','Snake Online.app · DMG ထည့်သွင်းသူ · Native WKWebView ဝင်းဒိုး','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','မြွေဂိမ်း · DEB အထုပ် · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (လက်မှတ်မထိုးထားသော)','IPA · ကိုယ်တိုင်လက်မှတ်ထိုးရန် လိုအပ်သည် · Sideloadly / AltStore ဖြင့် ထည့်သွင်းပါ။','🎮 Scratch 3 ပရောဂျက်ဖိုင်','.sb3 · TurboWarp တွင်ဖွင့်ပြီး အစိမ်းရောင်အလံကို နှိပ်ပါ · မျက်နှာပြင်အပြည့် ဝဘ်တည်ဆောက်မှုသည် အမြဲတမ်းနောက်ဆုံးပေါ်ဖြစ်သည်','💡 အကြံပြုချက်များ','ဝဘ်ဗားရှင်းသည် ဒေါင်းလုဒ်လုပ်ရန်မလိုအပ်ပါ — အကောင့်ဖွင့်ခြင်း/ဝင်ရောက်ခြင်း/အခန်းများ/ချတ်လုပ်ခြင်း/ခေါင်းဆောင်ဘုတ်','မျက်နှာပြင်အပြည့် ကလိုင်းယင့် = ပါ၀င်သော TurboWarp + များစွာသော ကစားသူ တိုးချဲ့မှု။ မေးလာသောအခါတွင် အသုံးပြုသူအမည်နှင့် စကားဝှက်ကို ထည့်သွင်းပါ။','ဝဘ်ဖောက်သည် = တည်ဆောက်ထားသော ဆိုက်အပြည့်အစုံ၊ လော့ဂ်အင်စခရင်ကို တိုက်ရိုက်ဖွင့်သည်။','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','iOS IPA ကို လက်မှတ်မထိုးထားပါ — Sideloadly / AltStore / Xcode ဖြင့် သင်ကိုယ်တိုင် လက်မှတ်ထိုးပါ။','🐍 Snake အွန်လိုင်း · အချိန်နှင့်တပြေးညီ ကစားသူ · 50ms ultra mode ကို ပံ့ပိုးသည်။'
    ],
    'ne': [
      '🐍 बहुखेलाडी सर्प','दर्ता → लबी → कोठा बनाऊ वा सामेल हौ','लग इन','दर्ता','प्रयोगकर्ता नाम','पासवर्ड (4-32 अक्षर)','इमेल (दर्ताका लागि अनिवार्य)','६ अंकको कोड','कोड पठाऊ','दर्ता गर्न तस्बिरका ४ अक्षर लेख','तस्बिरका ४ अक्षर','अर्को तस्बिर','प्रमाणीकरण तस्बिर','⌨️ कम्प्युटर: तीर / WASD, स्पेसले पुनर्जीवन','🍎 खाएर बढ। भित्ता, आफै वा अर्को सर्प = खेल सकियो','पाहुना','उत्कृष्ट {n}','लग आउट','खाता मेटाऊ','🏠 कोठाहरू','रिफ्रेस','➕ कोठा बनाऊ','कोठाको नाम','पासवर्ड (वैकल्पिक)','बनाऊ र सामेल हौ','🤖 एक्लै (Doubao सँग)','💬 लबी च्याट','केही भन...','👥 साथीहरू','🌐 सबै खेलाडी','खेलाडी खोज...','🏆 लिडरबोर्ड','स्कोर ०','अनलाइन ०','Ping -','प्रवेश: ','ढिलो','सामान्य','छिटो','धेरै छिटो','कोठामा जाऊ','तिमी मर्‍यौ 💀','यो राउन्डको स्कोर:','पुनर्जीवन','👥 खेलाडी','कोठा छोड','💬 कोठाको च्याट','च्याट (पठाउन Enter)','⚙️ सेटिङ','निजी च्याट','बन्द','सन्देश (पठाउन Enter)','पठाऊ','कोठाको पासवर्ड:','पहिले कोठाको नाम लेख','🔒 ताला लगाइएको','होस्ट {name} · {n}/{max}','अझै कोठा छैन। एउटा बनाऊ!','🙋 {name} तिम्रो साथी बन्न चाहन्छ','🤝 तिमी र {name} अब साथी भए','💬 {name}: {text}','स्वीकार','अस्वीकार','च्याट','अनुरोध गरियो','साथी थप','अझै साथी छैन। तल एउटा थप','यो नामको खेलाडी छैन','अझै अरू खेलाडी छैन','अनुरोध पठाइयो','अनुरोध असफल','लोड हुँदै…','लोड असफल','अझै सन्देश छैन। नमस्ते भन!','म',' (तिमी)','जडान टुट्यो, पुनः जोडिँदै…','कोठा भरियो','पहिले इमेल लेख','इमेल abc@example.com जस्तो हुनुपर्छ','दर्ताका लागि इमेल अनिवार्य','पठाउँदै…','पठाउन सकिएन','कोड {email} मा पठाइयो (स्प्याम हेर)','{n} से','फेरि पठाऊ','नेटवर्क गडबड, कोड गएन','“कोड पठाऊ” थिच र ६ अंक लेख','तस्बिरका ४ अक्षर लेख','केही गडबड भयो','दर्ता भयो, लगइन भएन','नेटवर्क गडबड','यसले खाता र स्कोर सधैंका लागि मेटाउनेछ। पक्का?','पुष्टि गर्न पासवर्ड लेख:','खाता मेटियो। खेलेकोमा धन्यवाद!','मेटाउन सकिएन','नेटवर्क गडबड, मेटिएन','स्वतः घुमाउने समर्थित छैन, फोन घुमाऊ','स्कोर {n}','अनलाइन {n}','Ping {n}ms','स्नेक अनलाइन - मल्टिप्लेयर लडाई र डाउनलोड केन्द्र','सर्प अनलाइन','मल्टिप्लेयर · कोठा युद्धहरू · लिडरबोर्डहरू · क्रस-प्लेटफर्म ग्राहकहरू','🖥️ ब्राउजरमा प्ले गर्नुहोस्','📱 मोबाइलमा खेल्नुहोस्','📦 डेस्कटप क्लाइन्टहरू','📱 मोबाइल ग्राहकहरु','🧩 स्क्र्याच / टर्बोवार्प','डाउनलोड गर्नुहोस्','Snake Online.app · DMG स्थापनाकर्ता · मूल WKWebView विन्डो','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','साँप खेल · DEB प्याकेज · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (हस्ताक्षर नगरिएको)','IPA · सेल्फ साइन आवश्यक · Sideloadly / AltStore सँग स्थापना गर्नुहोस्','🎮 स्क्र्याच 3 परियोजना फाइल','.sb3 · TurboWarp मा खोल्नुहोस्, हरियो झण्डा क्लिक गर्नुहोस् · फुलस्क्रिन वेब निर्माण सधैं अद्यावधिक हुन्छ','💡 सुझावहरू','वेब संस्करण डाउनलोड गर्न आवश्यक छैन — साइन अप / लग इन / कोठा / च्याट / लिडरबोर्ड','फुलस्क्रिन क्लाइन्ट = बिल्ट-इन टर्बोवार्प + मल्टिप्लेयर विस्तार; संकेत गर्दा प्रयोगकर्ता नाम र पासवर्ड प्रविष्ट गर्नुहोस्','वेब क्लाइन्ट = पूर्ण साइट निर्मित; सीधा लगइन स्क्रिनमा खुल्छ','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','iOS IPA अहस्ताक्षरित छ - यसलाई Sideloadly / AltStore / Xcode मार्फत आफैं साइन इन गर्नुहोस्','🐍 Snake Online · वास्तविक समय मल्टिप्लेयर · 50ms अल्ट्रा मोड समर्थन गर्दछ'
    ],
    'nb': [
      '🐍 Flerspiller-slange','Registrer deg → Lobby → Lag eller bli med i et rom','Logg inn','Registrer deg','Brukernavn','Passord (4-32 tegn)','E-post (påkrevd for registrering)','6-sifret kode','Send kode','Skriv de 4 tegnene i bildet for å registrere deg','4 tegn i bildet','Nytt bilde','bekreftelsesbilde','⌨️ Datamaskin: piltaster / WASD, mellomrom for å gjenoppstå','🍎 Spis for å vokse. Vegg, deg selv eller en annen slange = slutt','Gjest','Beste {n}','Logg ut','Slett konto','🏠 Rom','Oppdater','➕ Lag rom','Romnavn','Passord (valgfritt)','Lag og bli med','🤖 Alene (mot Doubao)','💬 Lobbychat','Si noe...','👥 Venner','🌐 Alle spillere','Søk spillere...','🏆 Ledertavle','Poeng 0','Online 0','Ping -','Inn: ','Treg','Normal','Rask','Turbo','Gå inn i rommet','Du døde 💀','Poeng denne runden:','Gjenoppstå','👥 Spillere','Forlat rommet','💬 Romchat','Chat (Enter for å sende)','⚙️ Innstillinger','Privat chat','Lukk','Melding (Enter for å sende)','Send','Rompassord:','Skriv romnavn først','🔒 Låst','Vert {name} · {n}/{max}','Ingen rom ennå. Lag ett!','🙋 {name} vil være vennen din','🤝 Du og {name} er venner nå','💬 {name}: {text}','Godta','Avslå','Chat','Forespurt','Legg til venn','Ingen venner ennå. Legg til en nedenfor','Ingen spiller med det navnet','Ingen andre spillere ennå','Forespørsel sendt','Forespørselen mislyktes','Laster…','Kunne ikke laste','Ingen meldinger ennå. Si hei!','Meg',' (deg)','Tilkoblingen brøt, kobler til på nytt…','Rommet er fullt','Skriv e-post først','E-posten skal se ut som abc@example.com','E-post er påkrevd for registrering','Sender…','Kunne ikke sende','Kode sendt til {email} (sjekk søppelpost)','{n} s','Send på nytt','Nettverksfeil, koden ble ikke sendt','Trykk «Send kode» og skriv 6 sifre','Skriv de 4 tegnene fra bildet','Noe gikk galt','Registrert, men innlogging mislyktes','Nettverksfeil','Dette sletter kontoen og poengene for alltid. Sikker?','Skriv passord for å bekrefte:','Kontoen er slettet. Takk for at du spilte!','Sletting mislyktes','Nettverksfeil, ikke slettet','Autorotasjon støttes ikke, roter telefonen','Poeng {n}','Online {n}','Ping {n}ms','Snake Online – Flerspillerkamper og nedlastingssenter','Snake på nett','Flerspiller · Romkamper · Leaderboards · Klienter på tvers av plattformer','🖥️ Spill i nettleseren','📱 Spill på mobil','📦 Desktop-klienter','📱 Mobilkunder','🧩 Scratch / TurboWarp','Last ned','Snake Online.app · DMG-installasjonsprogram · Native WKWebView-vindu','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','snake-game · DEB-pakke · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (usignert)','IPA · Selvsignering kreves · Installer med Sideloadly / AltStore','🎮 Scratch 3 prosjektfil','.sb3 · Åpne i TurboWarp, klikk på det grønne flagget · Fullskjerms nettbygging er alltid oppdatert','💡 Tips','Nettversjonen trenger ingen nedlasting - registrer deg / logg inn / rom / chat / leaderboard','Fullskjermklient = innebygd TurboWarp + flerspillerutvidelse; skriv inn brukernavn og passord når du blir bedt om det','Nettklient = hele nettstedet innebygd; åpnes rett til påloggingsskjermen','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','iOS IPA er usignert - signer den selv med Sideloadly / AltStore / Xcode','🐍 Snake Online · Sanntids flerspiller · Støtter 50ms ultramodus'
    ],
    'nn': [
      '🐍 Fleirspelar-slange','Registrer deg → Lobby → Lag eller bli med i eit rom','Logg inn','Registrer deg','Brukarnamn','Passord (4-32 teikn)','E-post (påkravd for registrering)','6-sifra kode','Send kode','Skriv dei 4 teikna i biletet for å registrere deg','4 teikn i biletet','Nytt bilete','stadfestingsbilete','⌨️ Datamaskin: piltastar / WASD, mellomrom for å gjenoppstå','🍎 Et for å vekse. Vegg, deg sjølv eller ein annan slange = slutt','Gjest','Beste {n}','Logg ut','Slett konto','🏠 Rom','Oppdater','➕ Lag rom','Romnamn','Passord (valfritt)','Lag og bli med','🤖 Åleine (mot Doubao)','💬 Lobbyprat','Sei noko...','👥 Venner','🌐 Alle spelarar','Søk spelarar...','🏆 Leiertavle','Poeng 0','På nett 0','Ping -','Inn: ','Sakte','Normal','Rask','Turbo','Gå inn i rommet','Du døydde 💀','Poeng denne runden:','Gjenoppstå','👥 Spelarar','Forlat rommet','💬 Romprat','Prat (Enter for å sende)','⚙️ Innstillingar','Privat prat','Lukk','Melding (Enter for å sende)','Send','Rompassord:','Skriv romnamn først','🔒 Låst','Vert {name} · {n}/{max}','Ingen rom enno. Lag eitt!','🙋 {name} vil vere venen din','🤝 Du og {name} er venner no','💬 {name}: {text}','Godta','Avslå','Prat','Forespurt','Legg til ven','Ingen venner enno. Legg til ein nedanfor','Ingen spelar med det namnet','Ingen andre spelarar enno','Førespurnaden er send','Førespurnaden mislukkast','Lastar…','Kunne ikkje laste','Ingen meldingar enno. Sei hei!','Meg',' (deg)','Tilkoplinga braut, koplar til på nytt…','Rommet er fullt','Skriv e-post først','E-posten skal sjå ut som abc@example.com','E-post er påkravd for registrering','Sender…','Kunne ikkje sende','Kode send til {email} (sjekk søppelpost)','{n} s','Send på nytt','Nettverksfeil, koden vart ikkje send','Trykk «Send kode» og skriv 6 siffer','Skriv dei 4 teikna frå biletet','Noko gjekk gale','Registrert, men innlogging mislukkast','Nettverksfeil','Dette slettar kontoen og poenga for alltid. Sikker?','Skriv passord for å stadfeste:','Kontoen er sletta. Takk for at du spelte!','Sletting mislukkast','Nettverksfeil, ikkje sletta','Autorotasjon er ikkje støtta, roter telefonen','Poeng {n}','På nett {n}','Ping {n}ms','Snake Online – Flerspillerkamper og nedlastingssenter','Snake på nett','Flerspiller · Romkamper · Leaderboards · Klienter på tvers av plattformer','🖥️ Spill i nettleseren','📱 Spill på mobil','📦 Desktop-klienter','📱 Mobilkunder','🧩 Scratch / TurboWarp','Last ned','Snake Online.app · DMG-installasjonsprogram · Native WKWebView-vindu','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','snake-game · DEB-pakke · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (usignert)','IPA · Selvsignering kreves · Installer med Sideloadly / AltStore','🎮 Scratch 3 prosjektfil','.sb3 · Åpne i TurboWarp, klikk på det grønne flagget · Fullskjerms nettbygging er alltid oppdatert','💡 Tips','Nettversjonen trenger ingen nedlasting - registrer deg / logg inn / rom / chat / leaderboard','Fullskjermklient = innebygd TurboWarp + flerspillerutvidelse; skriv inn brukernavn og passord når du blir bedt om det','Nettklient = hele nettstedet innebygd; åpnes rett til påloggingsskjermen','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','iOS IPA er usignert - signer den selv med Sideloadly / AltStore / Xcode','🐍 Snake Online · Sanntids flerspiller · Støtter 50ms ultramodus'
    ],
    'uz': [
      '🐍 Ko‘p o‘yinchi ilon','Ro‘yxatdan o‘t → Lobbi → Xona yarat yoki qo‘shil','Kirish','Ro‘yxatdan o‘tish','Foydalanuvchi nomi','Parol (4-32 belgi)','Email (ro‘yxatdan o‘tish uchun shart)','6 xonali kod','Kod yuborish','Ro‘yxatdan o‘tish uchun rasmdagi 4 belgini yoz','Rasmdagi 4 belgi','Boshqa rasm','tekshirish rasmi','⌨️ Kompyuter: strelkalar / WASD, bo‘sh joy — qayta tirilish','🍎 O‘sish uchun ye. Devor, o‘zing yoki boshqa ilon = o‘yin tugadi','Mehmon','Rekord {n}','Chiqish','Hisobni o‘chirish','🏠 Xonalar','Yangilash','➕ Xona yaratish','Xona nomi','Parol (ixtiyoriy)','Yarat va qo‘shil','🤖 Yolg‘iz (Doubaoga qarshi)','💬 Lobbi chati','Nimadir yoz...','👥 Do‘stlar','🌐 Barcha o‘yinchilar','O‘yinchilarni qidirish...','🏆 Peshlavhalar','Ball 0','Onlayn 0','Ping -','Kirish: ','Sekin','Oddiy','Tez','Juda tez','Xonaga kirish','Sen o‘lding 💀','Bu raunddagi ball:','Qayta tirilish','👥 O‘yinchilar','Xonadan chiqish','💬 Xona chati','Chat (yuborish uchun Enter)','⚙️ Sozlamalar','Shaxsiy chat','Yopish','Xabar (yuborish uchun Enter)','Yuborish','Xona paroli:','Avval xona nomini yoz','🔒 Qulflangan','Egasi {name} · {n}/{max}','Hali xonalar yo‘q. Bittasini yarat!','🙋 {name} sening do‘sting bo‘lishni xohlaydi','🤝 Sen va {name} endi do‘stsiz','💬 {name}: {text}','Qabul qilish','Rad etish','Chat','So‘rov yuborildi','Do‘st qo‘shish','Hali do‘stlar yo‘q. Quyidan bittasini qo‘sh','Bu nomdagi o‘yinchi yo‘q','Hali boshqa o‘yinchilar yo‘q','So‘rov yuborildi','So‘rov muvaffaqiyatsiz','Yuklanmoqda…','Yuklash muvaffaqiyatsiz','Hali xabarlar yo‘q. Salom de!','Men',' (sen)','Aloqa uzildi, qayta ulanmoqda…','Xona to‘la','Avval emailni yoz','Email abc@example.com kabi bo‘lishi kerak','Ro‘yxatdan o‘tish uchun email shart','Yuborilmoqda…','Yuborib bo‘lmadi','Kod {email} manziliga yuborildi (spamni tekshir)','{n} son','Qayta yuborish','Tarmoq xatosi, kod yuborilmadi','“Kod yuborish” ni bos va 6 raqamni yoz','Rasmdagi 4 belgini yoz','Nimadir xato ketdi','Ro‘yxatdan o‘tding, lekin kirib bo‘lmadi','Tarmoq xatosi','Bu hisob va ballarni butunlay o‘chiradi. Ishonchingiz komilmi?','Tasdiqlash uchun parolni yoz:','Hisob o‘chirildi. O‘ynaganingiz uchun rahmat!','O‘chirib bo‘lmadi','Tarmoq xatosi, o‘chirilmadi','Avtomatik burish qo‘llanmaydi, telefonni bur','Ball {n}','Onlayn {n}','Ping {n}ms','Snake Online - Ko\'p o\'yinchi janglari va yuklab olish markazi','Snake onlayn','Ko\'p o\'yinchi · Xona janglari · Peshqadamlar jadvali · O\'zaro platforma mijozlari','🖥️ Brauzerda oʻynang','📱 Mobilda o\'ynang','📦 Ish stoli mijozlari','📱 Mobil mijozlar','🧩 Scratch / TurboWarp','Yuklab olish','Snake Online.app · DMG o\'rnatuvchisi · Mahalliy WKWebView oynasi','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','ilon o\'yini · DEB to\'plami · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (imzosiz)','IPA · O\'z-o\'zidan imzo kerak · Sideloadly / AltStore bilan o\'rnating','🎮 Scratch 3 loyiha fayli','.sb3 · TurboWarp-da oching, yashil bayroqni bosing · To\'liq ekranli veb-qurilish har doim yangilanadi','💡 Maslahatlar','Veb-versiyani yuklab olishning hojati yo\'q - ro\'yxatdan o\'tish / tizimga kirish / xonalar / chat / peshqadamlar','To\'liq ekranli mijoz = o\'rnatilgan TurboWarp + ko\'p o\'yinchi kengaytmasi; so\'ralganda foydalanuvchi nomi va parolni kiriting','Veb mijoz = o\'rnatilgan to\'liq sayt; to\'g\'ridan-to\'g\'ri kirish ekraniga ochiladi','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','iOS IPA imzolanmagan - uni Sideloadly / AltStore / Xcode bilan o\'zingiz imzolang','🐍 Snake Online · Haqiqiy vaqtda multiplayer · 50ms ultra rejimini qo\'llab-quvvatlaydi'
    ],
    'pa': [
      '🐍 ਮਲਟੀਪਲੇਅਰ ਸੱਪ','ਸਾਈਨ ਅੱਪ → ਲਾਬੀ → ਕਮਰਾ ਬਣਾਓ ਜਾਂ ਜੁੜੋ','ਲੌਗ ਇਨ','ਸਾਈਨ ਅੱਪ','ਯੂਜ਼ਰਨੇਮ','ਪਾਸਵਰਡ (4-32 ਅੱਖਰ)','ਈਮੇਲ (ਸਾਈਨ ਅੱਪ ਲਈ ਲਾਜ਼ਮੀ)','6 ਅੰਕਾਂ ਦਾ ਕੋਡ','ਕੋਡ ਭੇਜੋ','ਸਾਈਨ ਅੱਪ ਲਈ ਤਸਵੀਰ ਦੇ 4 ਅੱਖਰ ਲਿਖੋ','ਤਸਵੀਰ ਦੇ 4 ਅੱਖਰ','ਹੋਰ ਤਸਵੀਰ','ਤਸਦੀਕ ਤਸਵੀਰ','⌨️ ਕੰਪਿਊਟਰ: ਤੀਰ / WASD, ਸਪੇਸ ਨਾਲ ਦੁਬਾਰਾ ਜੀਓ','🍎 ਖਾਓ ਤੇ ਵਧੋ। ਕੰਧ, ਆਪਣੇ ਆਪ ਜਾਂ ਹੋਰ ਸੱਪ = ਖੇਡ ਖਤਮ','ਮਹਿਮਾਨ','ਸਭ ਤੋਂ ਵਧੀਆ {n}','ਲੌਗ ਆਉਟ','ਖਾਤਾ ਮਿਟਾਓ','🏠 ਕਮਰੇ','ਰਿਫ਼ਰੈਸ਼','➕ ਕਮਰਾ ਬਣਾਓ','ਕਮਰੇ ਦਾ ਨਾਮ','ਪਾਸਵਰਡ (ਚੋਣਵਾਂ)','ਬਣਾਓ ਤੇ ਜੁੜੋ','🤖 ਇਕੱਲਾ (Doubao ਨਾਲ)','💬 ਲਾਬੀ ਚੈਟ','ਕੁਝ ਕਹੋ...','👥 ਦੋਸਤ','🌐 ਸਾਰੇ ਖਿਡਾਰੀ','ਖਿਡਾਰੀ ਲੱਭੋ...','🏆 ਲੀਡਰਬੋਰਡ','ਸਕੋਰ 0','ਆਨਲਾਈਨ 0','Ping -','ਵੜੋ: ','ਹੌਲੀ','ਆਮ','ਤੇਜ਼','ਬਹੁਤ ਤੇਜ਼','ਕਮਰੇ ਵਿੱਚ ਜਾਓ','ਤੂੰ ਮਰ ਗਿਆ 💀','ਇਸ ਰਾਊਂਡ ਦਾ ਸਕੋਰ:','ਦੁਬਾਰਾ ਜੀਓ','👥 ਖਿਡਾਰੀ','ਕਮਰਾ ਛੱਡੋ','💬 ਕਮਰੇ ਦੀ ਚੈਟ','ਚੈਟ (ਭੇਜਣ ਲਈ Enter)','⚙️ ਸੈਟਿੰਗਾਂ','ਨਿੱਜੀ ਚੈਟ','ਬੰਦ ਕਰੋ','ਸੁਨੇਹਾ (ਭੇਜਣ ਲਈ Enter)','ਭੇਜੋ','ਕਮਰੇ ਦਾ ਪਾਸਵਰਡ:','ਪਹਿਲਾਂ ਕਮਰੇ ਦਾ ਨਾਮ ਲਿਖੋ','🔒 ਤਾਲਾ','ਮੇਜ਼ਬਾਨ {name} · {n}/{max}','ਹਾਲੇ ਕੋਈ ਕਮਰਾ ਨਹੀਂ। ਇੱਕ ਬਣਾਓ!','🙋 {name} ਤੇਰਾ ਦੋਸਤ ਬਣਨਾ ਚਾਹੁੰਦਾ ਹੈ','🤝 ਤੂੰ ਅਤੇ {name} ਹੁਣ ਦੋਸਤ ਹੋ','💬 {name}: {text}','ਸਵੀਕਾਰ','ਇਨਕਾਰ','ਚੈਟ','ਭੇਜਿਆ','ਦੋਸਤ ਜੋੜੋ','ਹਾਲੇ ਕੋਈ ਦੋਸਤ ਨਹੀਂ। ਹੇਠਾਂ ਇੱਕ ਜੋੜੋ','ਇਸ ਨਾਮ ਦਾ ਕੋਈ ਖਿਡਾਰੀ ਨਹੀਂ','ਹਾਲੇ ਹੋਰ ਖਿਡਾਰੀ ਨਹੀਂ','ਬੇਨਤੀ ਭੇਜੀ','ਬੇਨਤੀ ਅਸਫਲ','ਲੋਡ ਹੋ ਰਿਹਾ…','ਲੋਡ ਅਸਫਲ','ਹਾਲੇ ਕੋਈ ਸੁਨੇਹਾ ਨਹੀਂ। ਸਤਿ ਸ੍ਰੀ ਅਕਾਲ!','ਮੈਂ',' (ਤੂੰ)','ਕਨੈਕਸ਼ਨ ਟੁੱਟਾ, ਦੁਬਾਰਾ ਜੁੜ ਰਿਹਾ…','ਕਮਰਾ ਭਰ ਗਿਆ','ਪਹਿਲਾਂ ਈਮੇਲ ਲਿਖੋ','ਈਮੇਲ abc@example.com ਵਰਗੀ ਹੋਣੀ ਚਾਹੀਦੀ ਹੈ','ਸਾਈਨ ਅੱਪ ਲਈ ਈਮੇਲ ਲਾਜ਼ਮੀ','ਭੇਜ ਰਿਹਾ…','ਭੇਜ ਨਹੀਂ ਸਕੇ','ਕੋਡ {email} ਨੂੰ ਭੇਜਿਆ (ਸਪੈਮ ਵੇਖੋ)','{n} ਸਕਿੰਟ','ਦੁਬਾਰਾ ਭੇਜੋ','ਨੈੱਟਵਰਕ ਗੜਬੜ, ਕੋਡ ਨਹੀਂ ਗਿਆ','“ਕੋਡ ਭੇਜੋ” ਦਬਾਓ ਤੇ 6 ਅੰਕ ਲਿਖੋ','ਤਸਵੀਰ ਦੇ 4 ਅੱਖਰ ਲਿਖੋ','ਕੁਝ ਗੜਬੜ ਹੋ ਗਈ','ਸਾਈਨ ਅੱਪ ਹੋਇਆ, ਲੌਗਇਨ ਨਹੀਂ','ਨੈੱਟਵਰਕ ਗੜਬੜ','ਇਹ ਖਾਤਾ ਤੇ ਸਕੋਰ ਹਮੇਸ਼ਾ ਲਈ ਮਿਟਾ ਦੇਵੇਗਾ। ਪੱਕਾ?','ਪੁਸ਼ਟੀ ਲਈ ਪਾਸਵਰਡ ਲਿਖੋ:','ਖਾਤਾ ਮਿਟ ਗਿਆ। ਖੇਡਣ ਲਈ ਧੰਨਵਾਦ!','ਮਿਟਾ ਨਹੀਂ ਸਕੇ','ਨੈੱਟਵਰਕ ਗੜਬੜ, ਨਹੀਂ ਮਿਟਿਆ','ਆਟੋ-ਰੋਟੇਟ ਸਮਰਥਿਤ ਨਹੀਂ, ਫ਼ੋਨ ਘੁਮਾਓ','ਸਕੋਰ {n}','ਆਨਲਾਈਨ {n}','Ping {n}ms','ਸੱਪ ਔਨਲਾਈਨ - ਮਲਟੀਪਲੇਅਰ ਬੈਟਲਸ ਅਤੇ ਡਾਉਨਲੋਡ ਸੈਂਟਰ','ਸੱਪ ਆਨਲਾਈਨ','ਮਲਟੀਪਲੇਅਰ · ਕਮਰੇ ਦੀਆਂ ਲੜਾਈਆਂ · ਲੀਡਰਬੋਰਡਸ · ਕਰਾਸ-ਪਲੇਟਫਾਰਮ ਕਲਾਇੰਟਸ','🖥️ ਬ੍ਰਾਊਜ਼ਰ ਵਿੱਚ ਚਲਾਓ','📱 ਮੋਬਾਈਲ \'ਤੇ ਚਲਾਓ','📦 ਡੈਸਕਟਾਪ ਕਲਾਇੰਟ','📱 ਮੋਬਾਈਲ ਗਾਹਕ','🧩 ਸਕ੍ਰੈਚ / ਟਰਬੋਵਾਰਪ','ਡਾਊਨਲੋਡ ਕਰੋ','Snake Online.app · DMG ਇੰਸਟਾਲਰ · ਮੂਲ WKWebView ਵਿੰਡੋ','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','ਸੱਪ-ਗੇਮ · DEB ਪੈਕੇਜ · ਡੇਬੀਅਨ / ਉਬੰਟੂ / ਦੀਪਿਨ','com.snake.game · APK · Android 5.0+','🍎 iOS (ਹਸਤਾਖਰਿਤ ਨਹੀਂ)','IPA · ਸਵੈ-ਸਾਇਨ ਲੋੜੀਂਦਾ · Sideloadly / AltStore ਨਾਲ ਸਥਾਪਿਤ ਕਰੋ','🎮 ਸਕ੍ਰੈਚ 3 ਪ੍ਰੋਜੈਕਟ ਫਾਈਲ','.sb3 · TurboWarp ਵਿੱਚ ਖੋਲ੍ਹੋ, ਹਰੇ ਝੰਡੇ \'ਤੇ ਕਲਿੱਕ ਕਰੋ · ਪੂਰੀ ਸਕਰੀਨ ਵੈੱਬ ਬਿਲਡ ਹਮੇਸ਼ਾ ਅੱਪ ਟੂ ਡੇਟ ਹੁੰਦੀ ਹੈ','💡 ਸੁਝਾਅ','ਵੈੱਬ ਸੰਸਕਰਣ ਨੂੰ ਕਿਸੇ ਡਾਉਨਲੋਡ ਦੀ ਲੋੜ ਨਹੀਂ ਹੈ - ਸਾਈਨ ਅੱਪ / ਲੌਗ ਇਨ / ਰੂਮ / ਚੈਟ / ਲੀਡਰਬੋਰਡ','ਫੁੱਲਸਕ੍ਰੀਨ ਕਲਾਇੰਟ = ਬਿਲਟ-ਇਨ ਟਰਬੋਵਾਰਪ + ਮਲਟੀਪਲੇਅਰ ਐਕਸਟੈਂਸ਼ਨ; ਜਦੋਂ ਪੁੱਛਿਆ ਜਾਵੇ ਤਾਂ ਉਪਭੋਗਤਾ ਨਾਮ ਅਤੇ ਪਾਸਵਰਡ ਦਰਜ ਕਰੋ','ਵੈੱਬ ਕਲਾਇੰਟ = ਪੂਰੀ ਸਾਈਟ ਬਿਲਟ ਇਨ; ਸਿੱਧਾ ਲੌਗਇਨ ਸਕ੍ਰੀਨ ਤੇ ਖੁੱਲ੍ਹਦਾ ਹੈ','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','ਆਈਓਐਸ ਆਈਪੀਏ ਹਸਤਾਖਰਿਤ ਨਹੀਂ ਹੈ — ਇਸ ਨੂੰ ਆਪਣੇ ਆਪ Sideloadly / AltStore / Xcode ਨਾਲ ਦਸਤਖਤ ਕਰੋ','🐍 ਸਨੇਕ ਔਨਲਾਈਨ · ਰੀਅਲ-ਟਾਈਮ ਮਲਟੀਪਲੇਅਰ · 50ms ਅਲਟਰਾ ਮੋਡ ਦਾ ਸਮਰਥਨ ਕਰਦਾ ਹੈ'
    ],
    'sr': [
      '🐍 Змија за више играча','Региструј се → Предворје → Направи или се придружи соби','Пријава','Регистрација','Корисничко име','Лозинка (4-32 знака)','Имејл (обавезан за регистрацију)','Код од 6 цифара','Пошаљи код','Упиши 4 знака са слике да се региструјеш','4 знака са слике','Нова слика','слика за проверу','⌨️ Рачунар: стрелице / WASD, размак за оживљавање','🍎 Једи да растеш. Зид, ти сам или друга змија = крај','Гост','Рекорд {n}','Одјава','Избриши налог','🏠 Собе','Освежи','➕ Направи собу','Назив собе','Лозинка (није обавезна)','Направи и придружи се','🤖 Сам (против Doubao)','💬 Ћаскање у предворју','Реци нешто...','👥 Пријатељи','🌐 Сви играчи','Тражи играче...','🏆 Ранг листа','Поени 0','Онлајн 0','Ping -','Улаз: ','Споро','Нормално','Брзо','Турбо','Уђи у собу','Умро си 💀','Поени ове рунде:','Оживи','👥 Играчи','Напусти собу','💬 Ћаскање у соби','Ћаскање (Enter за слање)','⚙️ Подешавања','Приватно ћаскање','Затвори','Порука (Enter за слање)','Пошаљи','Лозинка собе:','Прво упиши назив собе','🔒 Закључана','Домаћин {name} · {n}/{max}','Још нема соба. Направи једну!','🙋 {name} жели да буде твој пријатељ','🤝 Ти и {name} сте сада пријатељи','💬 {name}: {text}','Прихвати','Одбиј','Ћаскање','Послато','Додај пријатеља','Још немаш пријатеље. Додај неког испод','Нема играча с тим именом','Још нема других играча','Захтев је послат','Захтев није успео','Учитавање…','Учитавање није успело','Још нема порука. Реци здраво!','Ја',' (ти)','Веза прекинута, поновно повезивање…','Соба је пуна','Прво упиши имејл','Имејл треба да изгледа као abc@example.com','Имејл је обавезан за регистрацију','Шаље се…','Слање није успело','Код послат на {email} (провери спам)','{n} сек','Пошаљи поново','Грешка мреже, код није послат','Кликни „Пошаљи код“ и упиши 6 цифара','Упиши 4 знака са слике','Нешто је пошло наопако','Регистрација успела, пријава није','Грешка мреже','Ово трајно брише налог и поене. Сигурно?','Упиши лозинку за потврду:','Налог је избрисан. Хвала на игри!','Брисање није успело','Грешка мреже, није избрисано','Аутоматско окретање није подржано, окрени телефон','Поени {n}','Онлајн {n}','Ping {n}ms','Снаке Онлине – Битке за више играча и центар за преузимање','Снаке Онлине','Мултиплаиер · Борбе у собама · Леадербоардс · Цросс-платформ цлиентс','🖥 Играјте у прегледачу','📱 Играјте на мобилном телефону','📦 Десктоп клијенти','📱 Мобилни клијенти','🧩 Сцратцх / ТурбоВарп','Преузми','Снаке.апп · ДМГ инсталатер · Нативе ВКВебВиев прозор','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','снаке-гаме · ДЕБ пакет · Дебиан / Убунту / Деепин','цом.снаке.гаме · АПК · Андроид 5.0+','🍎 иОС (непотписан)','ИПА · Потребно је самопотписивање · Инсталирајте са Сиделоадли / АлтСторе','🎮 Сцратцх 3 пројектну датотеку','.сб3 · Отворите у ТурбоВарп-у, кликните на зелену заставицу · Веб верзија преко целог екрана је увек ажурирана','💡 Савети','Веб верзији није потребно преузимање — пријавите се / пријавите се / собе / ћаскање / ранг листа','Клијент преко целог екрана = уграђени ТурбоВарп + проширење за више играча; унесите корисничко име и лозинку када се то од вас затражи','Веб клијент = комплетан сајт уграђен; отвара се право на екран за пријаву','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','иОС ИПА је непотписан — потпишите га сами помоћу Сиделоадли / АлтСторе / Ксцоде','🐍 Снаке Онлине · Мултиплаиер у реалном времену · Подржава ултра режим од 50 мс'
    ],
    'si': [
      '🐍 බහු ක්‍රීඩක සර්පයා','ලියාපදිංචි වන්න → ලොබි → කාමරයක් සාදන්න හෝ එකතු වන්න','පිවිසෙන්න','ලියාපදිංචි වන්න','පරිශීලක නම','මුරපදය (4-32 අක්ෂර)','ඊමේල් (ලියාපදිංචියට අවශ්‍ය)','ඉලක්කම් 6 කේතය','කේතය යවන්න','ලියාපදිංචි වීමට පින්තූරයේ අක්ෂර 4 ලියන්න','පින්තූරයේ අක්ෂර 4','වෙනත් පින්තූරයක්','සත්‍යාපන පින්තූරය','⌨️ පරිගණකය: ඊතල / WASD, හිස් අවකාශයෙන් නැවත ජීවත් වන්න','🍎 කන්න, ලොකු වන්න. බිත්තිය, ඔබ හෝ වෙනත් සර්පයෙක් = අවසානය','අමුත්තා','හොඳම {n}','පිටවන්න','ගිණුම මකන්න','🏠 කාමර','නැවුම් කරන්න','➕ කාමරයක් සාදන්න','කාමරයේ නම','මුරපදය (අත්‍යවශ්‍ය නැත)','සාදා එකතු වන්න','🤖 තනිව (Doubao සමඟ)','💬 ලොබි චැට්','මොකක් හරි කියන්න...','👥 මිතුරන්','🌐 සියලු ක්‍රීඩකයින්','ක්‍රීඩකයින් සොයන්න...','🏆 ශ්‍රේණිගත ලැයිස්තුව','ලකුණු 0','ඔන්ලයින් 0','Ping -','ඇතුල් වන්න: ','හෙමින්','සාමාන්‍ය','වේගයෙන්','ඉතා වේගයෙන්','කාමරයට යන්න','ඔබ මැරුණා 💀','මෙම වටයේ ලකුණු:','නැවත ජීවත් වන්න','👥 ක්‍රීඩකයින්','කාමරයෙන් පිටවන්න','💬 කාමර චැට්','චැට් (යැවීමට Enter)','⚙️ සැකසුම්','පෞද්ගලික චැට්','වසන්න','පණිවිඩය (යැවීමට Enter)','යවන්න','කාමර මුරපදය:','මුලින්ම කාමරයේ නම ලියන්න','🔒 අගුළු දමා ඇත','සත්කාරක {name} · {n}/{max}','තවම කාමර නැත. එකක් සාදන්න!','🙋 {name} ඔබේ මිතුරා වීමට කැමතියි','🤝 ඔබ සහ {name} දැන් මිතුරන්','💬 {name}: {text}','පිළිගන්න','ප්‍රතික්ෂේප','චැට්','ඉල්ලා ඇත','මිතුරා එකතු කරන්න','තවම මිතුරන් නැත. පහතින් එකක් එකතු කරන්න','එම නමින් ක්‍රීඩකයෙක් නැත','තවම වෙනත් ක්‍රීඩකයින් නැත','ඉල්ලීම යවා ඇත','ඉල්ලීම අසාර්ථකයි','පූරණය වෙමින්…','පූරණය අසාර්ථකයි','තවම පණිවිඩ නැත. ආයුබෝවන් කියන්න!','මම',' (ඔබ)','සම්බන්ධතාවය බිඳුණා, නැවත සම්බන්ධ වෙමින්…','කාමරය පිරී ඇත','මුලින්ම ඊමේල් ලියන්න','ඊමේල් abc@example.com වගේ විය යුතුයි','ලියාපදිංචියට ඊමේල් අවශ්‍යයි','යවමින්…','යැවිය නොහැක','කේතය {email} වෙත යවා ඇත (spam බලන්න)','{n} තත්','නැවත යවන්න','ජාල දෝෂය, කේතය යැවී නැත','“කේතය යවන්න” ඔබා ඉලක්කම් 6 ලියන්න','පින්තූරයේ අක්ෂර 4 ලියන්න','මොකක් හරි වැරදුණා','ලියාපදිංචි වුණා, පිවිසිය නොහැක','ජාල දෝෂය','මෙය ගිණුම සහ ලකුණු සදාකාලිකව මකයි. විශ්වාසද?','තහවුරු කිරීමට මුරපදය ලියන්න:','ගිණුම මකා ඇත. ක්‍රීඩා කළාට ස්තූතියි!','මැකීම අසාර්ථකයි','ජාල දෝෂය, මකා නැත','ස්වයංක්‍රීය කරකැවීම සහාය නොදක්වයි, දුරකථනය කරකවන්න','ලකුණු {n}','ඔන්ලයින් {n}','Ping {n}ms','Snake Online - බහු ක්‍රීඩක සටන් සහ බාගැනීම් මධ්‍යස්ථානය','සර්ප ඔන්ලයින්','බහු ක්‍රීඩකයා · කාමර සටන් · ප්‍රමුඛ පුවරු · හරස් වේදිකා සේවාදායකයන්','🖥️ බ්‍රවුසරයේ සෙල්ලම් කරන්න','📱 ජංගම දුරකථනයෙන් සෙල්ලම් කරන්න','📦 ඩෙස්ක්ටොප් සේවාදායකයින්','📱 ජංගම සේවාලාභීන්','🧩 Scratch / TurboWarp','බාගන්න','Snake Online.app · DMG ස්ථාපකය · දේශීය WKWebView කවුළුව','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','සර්ප ක්‍රීඩාව · DEB පැකේජය · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (අත්සන් නොකළ)','IPA · ස්වයං-අත්සන අවශ්‍යයි · Sideloadly / AltStore සමඟ ස්ථාපනය කරන්න','🎮 Scratch 3 ව්‍යාපෘති ගොනුව','.sb3 · TurboWarp හි විවෘත කරන්න, හරිත කොඩිය ක්ලික් කරන්න · සම්පූර්ණ තිර වෙබ් ගොඩනැගීම සැමවිටම යාවත්කාලීන වේ','💡 ඉඟි','වෙබ් අනුවාදයට බාගැනීමක් අවශ්‍ය නොවේ - ලියාපදිංචි වීම / ලොග් වීම / කාමර / කතාබස් / ප්‍රමුඛ පුවරුව','සම්පූර්ණ තිර සේවාලාභියා = තනා ඇති TurboWarp + බහු ක්‍රීඩක දිගුව; විමසූ විට පරිශීලක නාමය සහ මුරපදය ඇතුළත් කරන්න','වෙබ් සේවාදායකයා = සම්පූර්ණ වෙබ් අඩවිය ගොඩනගා ඇත; පිවිසුම් තිරය වෙත කෙලින්ම විවෘත වේ','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','iOS IPA අත්සන් කර නැත - Sideloadly / AltStore / Xcode සමඟ එය අත්සන් කරන්න','🐍 Snake Online · Real-time multiplayer · 50ms ultra mode සඳහා සහය දක්වයි'
    ],
    'sk': [
      '🐍 Viacihráčska hadíka','Zaregistruj sa → Lobby → Vytvor alebo sa pridaj do miestnosti','Prihlásiť sa','Registrovať sa','Používateľské meno','Heslo (4-32 znakov)','E-mail (povinný pri registrácii)','6-cifrový kód','Poslať kód','Na registráciu napíš 4 znaky z obrázka','4 znaky z obrázka','Iný obrázok','overovací obrázok','⌨️ Počítač: šípky / WASD, medzerník na oživenie','🍎 Jedz a rasti. Stena, ty sám alebo iná hadíka = koniec','Hosť','Rekord {n}','Odhlásiť sa','Zmazať účet','🏠 Miestnosti','Obnoviť','➕ Vytvoriť miestnosť','Názov miestnosti','Heslo (nepovinné)','Vytvoriť a pripojiť','🤖 Sám (proti Doubao)','💬 Lobby chat','Povedz niečo...','👥 Priatelia','🌐 Všetci hráči','Hľadať hráčov...','🏆 Rebríček','Body 0','Online 0','Ping -','Vstup: ','Pomaly','Normálne','Rýchlo','Turbo','Vstúpiť do miestnosti','Zomrel si 💀','Body v tomto kole:','Oživnúť','👥 Hráči','Opustiť miestnosť','💬 Chat miestnosti','Chat (Enter na odoslanie)','⚙️ Nastavenia','Súkromný chat','Zavrieť','Správa (Enter na odoslanie)','Poslať','Heslo miestnosti:','Najprv napíš názov miestnosti','🔒 Zamknuté','Hostiteľ {name} · {n}/{max}','Zatiaľ žiadne miestnosti. Vytvor jednu!','🙋 {name} chce byť tvoj priateľ','🤝 Ty a {name} ste teraz priatelia','💬 {name}: {text}','Prijať','Odmietnuť','Chat','Odoslané','Pridať priateľa','Zatiaľ žiadni priatelia. Pridaj niekoho nižšie','Žiadny hráč s týmto menom','Zatiaľ žiadni ďalší hráči','Žiadosť odoslaná','Žiadosť zlyhala','Načítava sa…','Načítanie zlyhalo','Zatiaľ žiadne správy. Pozdrav!','Ja',' (ty)','Pripojenie prerušené, opätovné pripájanie…','Miestnosť je plná','Najprv napíš e-mail','E-mail má vyzerať ako abc@example.com','Na registráciu je potrebný e-mail','Odosiela sa…','Nepodarilo sa odoslať','Kód odoslaný na {email} (pozri spam)','{n} s','Poslať znova','Chyba siete, kód nebol odoslaný','Stlač „Poslať kód“ a napíš 6 číslic','Napíš 4 znaky z obrázka','Niečo sa pokazilo','Registrácia prebehla, prihlásenie nie','Chyba siete','Toto natrvalo zmaže účet a body. Isté?','Napíš heslo na potvrdenie:','Účet zmazaný. Ďakujeme za hru!','Mazanie zlyhalo','Chyba siete, nezmazané','Automatické otáčanie nie je podporované, otoč telefón','Body {n}','Online {n}','Ping {n}ms','Snake Online – Multiplayer Battles & Download Center','Snake Online','Multiplayer · Bitky v miestnostiach · Rebríčky · Klienti na rôznych platformách','🖥️ Hrajte v prehliadači','📱 Hrajte na mobile','📦 Desktop klienti','📱 Mobilní klienti','🧩 Scratch / TurboWarp','Stiahnuť','Snake Online.app · Inštalátor DMG · Natívne okno WKWebView','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','hadia hra · balík DEB · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (nepodpísané)','IPA · Vyžaduje sa vlastný podpis · Inštalácia pomocou Sideloadly / AltStore','🎮 Súbor projektu Scratch 3','.sb3 · Otvorte v TurboWarpe, kliknite na zelenú vlajku · Vytvorenie webu na celú obrazovku je vždy aktuálne','💡 Tipy','Webovú verziu netreba sťahovať — zaregistrujte sa / prihláste sa / miestnosti / chat / výsledková tabuľka','Celoobrazovkový klient = vstavaný TurboWarp + rozšírenie pre viacerých hráčov; po zobrazení výzvy zadajte používateľské meno a heslo','Webový klient = celá vstavaná stránka; otvorí sa priamo na prihlasovaciu obrazovku','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','iOS IPA je nepodpísaný – podpíšte ho sami pomocou Sideloadly / AltStore / Xcode','🐍 Snake Online · Multiplayer v reálnom čase · Podporuje 50 ms ultra režim'
    ],
    'sl': [
      '🐍 Kača za več igralcev','Registriraj se → Preddverje → Ustvari ali se pridruži sobi','Prijava','Registracija','Uporabniško ime','Geslo (4-32 znakov)','E-pošta (obvezna za registracijo)','6-mestna koda','Pošlji kodo','Za registracijo vpiši 4 znake s slike','4 znaki na sliki','Nova slika','potrditvena slika','⌨️ Računalnik: puščice / WASD, presledek za oživitev','🍎 Jej in rasti. Stena, ti sam ali druga kača = konec','Gost','Rekord {n}','Odjava','Izbriši račun','🏠 Sobe','Osveži','➕ Ustvari sobo','Ime sobe','Geslo (neobvezno)','Ustvari in se pridruži','🤖 Sam (proti Doubao)','💬 Klepet v preddverju','Reci kaj...','👥 Prijatelji','🌐 Vsi igralci','Išči igralce...','🏆 Lestvica','Točke 0','Na spletu 0','Ping -','Vstop: ','Počasi','Normalno','Hitro','Turbo','Vstopi v sobo','Umrl si 💀','Točke te runde:','Oživi','👥 Igralci','Zapusti sobo','💬 Klepet sobe','Klepet (Enter za pošiljanje)','⚙️ Nastavitve','Zasebni klepet','Zapri','Sporočilo (Enter za pošiljanje)','Pošlji','Geslo sobe:','Najprej vpiši ime sobe','🔒 Zaklenjeno','Gostitelj {name} · {n}/{max}','Sob še ni. Ustvari eno!','🙋 {name} želi biti tvoj prijatelj','🤝 Ti in {name} sta zdaj prijatelja','💬 {name}: {text}','Sprejmi','Zavrni','Klepet','Poslano','Dodaj prijatelja','Prijateljev še ni. Dodaj koga spodaj','Ni igralca s tem imenom','Drugih igralcev še ni','Zahteva poslana','Zahteva ni uspela','Nalaganje…','Nalaganje ni uspelo','Sporočil še ni. Reci zdravo!','Jaz',' (ti)','Povezava prekinjena, ponovno povezovanje…','Soba je polna','Najprej vpiši e-pošto','E-pošta mora izgledati kot abc@example.com','Za registracijo je potrebna e-pošta','Pošiljanje…','Ni bilo mogoče poslati','Koda poslana na {email} (preveri neželeno pošto)','{n} s','Pošlji znova','Omrežna napaka, koda ni bila poslana','Pritisni »Pošlji kodo« in vpiši 6 številk','Vpiši 4 znake s slike','Nekaj je šlo narobe','Registracija uspela, prijava ne','Omrežna napaka','To trajno izbriše račun in točke. Prepričan?','Vpiši geslo za potrditev:','Račun izbrisan. Hvala za igro!','Brisanje ni uspelo','Omrežna napaka, ni izbrisano','Samodejno vrtenje ni podprto, obrni telefon','Točke {n}','Na spletu {n}','Ping {n}ms','Snake Online – bitke za več igralcev in center za prenose','Kača na spletu','Več igralcev · Sobne bitke · Lestvice najboljših · Odjemalci na več platformah','🖥️ Igrajte v brskalniku','📱 Igrajte na mobilniku','📦 Namizni odjemalci','📱 Mobilni odjemalci','🧩 Scratch / TurboWarp','Prenos','Snake Online.app · Namestitveni program DMG · Izvorno okno WKWebView','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','kača-igra · Paket DEB · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (nepodpisano)','IPA · Zahtevan samopodpis · Namestite s Sideloadly / AltStore','🎮 Projektna datoteka Scratch 3','.sb3 · Odprite v TurboWarp, kliknite zeleno zastavico · Celozaslonska spletna zgradba je vedno posodobljena','💡 Nasveti','Spletne različice ni treba prenesti — prijavite se / prijavite se / sobe / klepet / lestvica najboljših','Celozaslonski odjemalec = vgrajen TurboWarp + razširitev za več igralcev; ob pozivu vnesite uporabniško ime in geslo','Spletni odjemalec = vgrajeno celotno spletno mesto; odpre naravnost na prijavni zaslon','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','iOS IPA je nepodpisan — podpišite ga sami s Sideloadly / AltStore / Xcode','🐍 Snake Online · Igra za več igralcev v realnem času · Podpira ultra način 50 ms'
    ],
    'sv': [
      '🐍 Orm för flera spelare','Registrera dig → Lobby → Skapa eller gå med i ett rum','Logga in','Registrera dig','Användarnamn','Lösenord (4-32 tecken)','E-post (krävs för registrering)','6-siffrig kod','Skicka kod','Skriv de 4 tecknen i bilden för att registrera dig','4 tecken i bilden','Ny bild','verifieringsbild','⌨️ Dator: piltangenter / WASD, mellanslag för att återuppstå','🍎 Ät för att växa. Vägg, du själv eller en annan orm = slut','Gäst','Bästa {n}','Logga ut','Radera konto','🏠 Rum','Uppdatera','➕ Skapa rum','Rumsnamn','Lösenord (valfritt)','Skapa och gå med','🤖 Själv (mot Doubao)','💬 Lobbychatt','Säg något...','👥 Vänner','🌐 Alla spelare','Sök spelare...','🏆 Topplista','Poäng 0','Online 0','Ping -','In: ','Långsam','Normal','Snabb','Turbo','Gå in i rummet','Du dog 💀','Poäng denna runda:','Återuppstå','👥 Spelare','Lämna rummet','💬 Rumchatt','Chatt (Enter för att skicka)','⚙️ Inställningar','Privat chatt','Stäng','Meddelande (Enter för att skicka)','Skicka','Rumslösenord:','Skriv rumsnamn först','🔒 Låst','Värd {name} · {n}/{max}','Inga rum än. Skapa ett!','🙋 {name} vill vara din vän','🤝 Du och {name} är vänner nu','💬 {name}: {text}','Acceptera','Avböj','Chatta','Begärt','Lägg till vän','Inga vänner än. Lägg till en nedan','Ingen spelare med det namnet','Inga andra spelare än','Förfrågan skickad','Förfrågan misslyckades','Laddar…','Laddningen misslyckades','Inga meddelanden än. Säg hej!','Jag',' (du)','Anslutningen bröts, återansluter…','Rummet är fullt','Skriv e-post först','E-posten ska se ut som abc@example.com','E-post krävs för registrering','Skickar…','Kunde inte skicka','Kod skickad till {email} (kolla skräppost)','{n} s','Skicka igen','Nätverksfel, koden skickades inte','Tryck ”Skicka kod” och skriv 6 siffror','Skriv de 4 tecknen från bilden','Något gick fel','Registrerad, men inloggningen misslyckades','Nätverksfel','Detta raderar kontot och poängen för alltid. Säker?','Skriv lösenord för att bekräfta:','Kontot raderat. Tack för att du spelade!','Raderingen misslyckades','Nätverksfel, inte raderat','Autorotation stöds inte, rotera telefonen','Poäng {n}','Online {n}','Ping {n}ms','Snake Online – Multiplayer Battles & Download Center','Snake online','Multiplayer · Rumsstrider · Leaderboards · Cross-platform-klienter','🖥️ Spela i webbläsaren','📱 Spela på mobilen','📦 Desktop-klienter','📱 Mobila kunder','🧩 Scratch / TurboWarp','Ladda ner','Snake Online.app · DMG-installationsprogram · Native WKWebView-fönster','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','snake-game · DEB-paket · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (osignerad)','IPA · Självsignering krävs · Installera med Sideloadly / AltStore','🎮 Scratch 3 projektfil','.sb3 · Öppna i TurboWarp, klicka på den gröna flaggan · Helskärmswebbbygget är alltid uppdaterat','💡 Tips','Webbversionen behöver ingen nedladdning - registrera dig / logga in / rum / chatt / leaderboard','Helskärmsklient = inbyggd TurboWarp + multiplayer-tillägg; ange användarnamn och lösenord när du uppmanas','Webbklient = hela webbplatsen inbyggd; öppnas direkt till inloggningsskärmen','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','iOS IPA är osignerad - signera den själv med Sideloadly / AltStore / Xcode','🐍 Snake Online · Multiplayer i realtid · Stöder 50ms ultraläge'
    ],
    'sw': [
      '🐍 Nyoka wa wachezaji wengi','Jisajili → Lobby → Unda au jiunge na chumba','Ingia','Jisajili','Jina la mtumiaji','Nenosiri (herufi 4-32)','Barua pepe (lazima kujisajili)','Msimbo wa tarakimu 6','Tuma msimbo','Andika herufi 4 za picha ili ujisajili','Herufi 4 za picha','Picha nyingine','picha ya uthibitisho','⌨️ Kompyuta: mishale / WASD, nafasi ili ufufuke','🍎 Kula ili ukue. Ukuta, wewe mwenyewe au nyoka mwingine = mwisho','Mgeni','Bora {n}','Toka','Futa akaunti','🏠 Vyumba','Sasisha','➕ Unda chumba','Jina la chumba','Nenosiri (si lazima)','Unda na ujiunge','🤖 Peke yako (dhidi ya Doubao)','💬 Gumzo la lobby','Sema kitu...','👥 Marafiki','🌐 Wachezaji wote','Tafuta wachezaji...','🏆 Orodha ya juu','Alama 0','Mtandaoni 0','Ping -','Ingia: ','Polepole','Kawaida','Haraka','Haraka sana','Ingia chumbani','Umekufa 💀','Alama za raundi hii:','Fufuka','👥 Wachezaji','Ondoka chumbani','💬 Gumzo la chumba','Gumzo (Enter kutuma)','⚙️ Mipangilio','Gumzo la faragha','Funga','Ujumbe (Enter kutuma)','Tuma','Nenosiri la chumba:','Andika jina la chumba kwanza','🔒 Imefungwa','Mwenyeji {name} · {n}/{max}','Hakuna vyumba bado. Unda kimoja!','🙋 {name} anataka kuwa rafiki yako','🤝 Wewe na {name} ni marafiki sasa','💬 {name}: {text}','Kubali','Kataa','Gumzo','Imeombwa','Ongeza rafiki','Hakuna marafiki bado. Ongeza mmoja chini','Hakuna mchezaji kwa jina hilo','Hakuna wachezaji wengine bado','Ombi limetumwa','Ombi limeshindikana','Inapakia…','Upakiaji umeshindikana','Hakuna ujumbe bado. Sema habari!','Mimi',' (wewe)','Muunganisho umekatika, inaunganisha tena…','Chumba kimejaa','Andika barua pepe kwanza','Barua pepe inapaswa kufanana na abc@example.com','Barua pepe inahitajika kujisajili','Inatuma…','Imeshindwa kutuma','Msimbo umetumwa kwa {email} (angalia spam)','Sekunde {n}','Tuma tena','Hitilafu ya mtandao, msimbo haujatumwa','Bonyeza “Tuma msimbo” kisha andika tarakimu 6','Andika herufi 4 za picha','Kitu kimeenda kombo','Umejisajili, lakini kuingia kumeshindikana','Hitilafu ya mtandao','Hii itafuta akaunti na alama milele. Una uhakika?','Andika nenosiri kuthibitisha:','Akaunti imefutwa. Asante kwa kucheza!','Ufutaji umeshindikana','Hitilafu ya mtandao, haijafutwa','Mzunguko wa kiotomatiki hautumiki, zungusha simu','Alama {n}','Mtandaoni {n}','Ping {n}ms','Nyoka Mkondoni - Vita vya Wachezaji Wengi & Kituo cha Upakuaji','Nyoka Mtandaoni','Wachezaji wengi · Vita vya vyumbani · Ubao wa wanaoongoza · Wateja wa jukwaa tofauti','🖥️ Cheza katika kivinjari','📱 Cheza kwenye simu ya mkononi','📦 Wateja wa eneo-kazi','📱 Wateja wa simu','🧩 Mkwaruzo / TurboWarp','Pakua','Snake Online.app · Kisakinishi cha DMG · Dirisha la asili la WKWebView','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','mchezo wa nyoka · Kifurushi cha DEB · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (haijatiwa saini)','IPA · Kujisajili kunahitajika · Sakinisha ukitumia Sideloadly / AltStore','🎮 Chambua faili 3 za mradi','.sb3 · Fungua katika TurboWarp, bofya bendera ya kijani · Muundo wa wavuti wa skrini nzima husasishwa kila wakati','💡 Vidokezo','Toleo la wavuti halihitaji upakuaji - jisajili / ingia / vyumba / gumzo / ubao wa wanaoongoza','Mteja wa skrini nzima = TurboWarp iliyojengwa ndani + kiendelezi cha wachezaji wengi; ingiza jina la mtumiaji na nenosiri unapoulizwa','Mteja wa wavuti = tovuti kamili iliyojengwa ndani; inafungua moja kwa moja kwenye skrini ya kuingia','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','IPA ya iOS haijatiwa saini - isaini mwenyewe na Sideloadly / AltStore / Xcode','🐍 Nyoka Mkondoni · Wachezaji wengi wa wakati halisi · Inaauni hali ya juu ya 50ms'
    ],
    'ta': [
      '🐍 பல வீரர் பாம்பு','பதிவு → லாபி → அறையை உருவாக்கு அல்லது சேர்','உள்நுழை','பதிவு செய்','பயனர் பெயர்','கடவுச்சொல் (4-32 எழுத்துகள்)','மின்னஞ்சல் (பதிவுக்கு அவசியம்)','6 இலக்கக் குறியீடு','குறியீடு அனுப்பு','பதிவு செய்ய படத்தில் உள்ள 4 எழுத்துகளை எழுது','படத்தில் உள்ள 4 எழுத்துகள்','புதிய படம்','சரிபார்ப்புப் படம்','⌨️ கணினி: அம்புக்குறிகள் / WASD, மறுபிறப்புக்கு Space','🍎 உணவை சாப்பிட்டு வளரு. சுவர், நீ அல்லது மற்ற பாம்பு = முடிவு','விருந்தினர்','சிறந்தது {n}','வெளியேறு','கணக்கை நீக்கு','🏠 அறைகள்','புதுப்பி','➕ அறை உருவாக்கு','அறைப் பெயர்','கடவுச்சொல் (விருப்பம்)','உருவாக்கி சேர்','🤖 தனியாக (Doubao உடன்)','💬 லாபி அரட்டை','ஏதாவது சொல்...','👥 நண்பர்கள்','🌐 எல்லா வீரர்கள்','வீரர்களைத் தேடு...','🏆 தரவரிசை','மதிப்பெண் 0','ஆன்லைன் 0','பிங் -','நுழை: ','மெதுவாக','சாதாரணம்','வேகம்','மிக வேகம்','அறைக்குள் செல்','நீ இறந்தாய் 💀','இந்தச் சுற்றின் மதிப்பெண்:','மீண்டும் பிற','👥 வீரர்கள்','அறையை விட்டு வெளியேறு','💬 அறை அரட்டை','அரட்டை (அனுப்ப Enter)','⚙️ அமைப்புகள்','தனிப்பட்ட அரட்டை','மூடு','செய்தி (அனுப்ப Enter)','அனுப்பு','அறைக் கடவுச்சொல்:','முதலில் அறைப் பெயரை எழுது','🔒 பூட்டப்பட்டது','உரிமையாளர் {name} · {n}/{max}','அறைகள் இல்லை. ஒன்றை உருவாக்கு!','🙋 {name} உன் நண்பராக விரும்புகிறார்','🤝 நீயும் {name} இப்போது நண்பர்கள்','💬 {name}: {text}','ஏற்றுக்கொள்','நிராகரி','அரட்டை','கோரப்பட்டது','நண்பரைச் சேர்','நண்பர்கள் இல்லை. கீழே ஒருவரைச் சேர்','அந்தப் பெயரில் வீரர் இல்லை','வேறு வீரர்கள் இன்னும் இல்லை','கோரிக்கை அனுப்பப்பட்டது','கோரிக்கை தோல்வி','ஏற்றுகிறது…','ஏற்றுதல் தோல்வி','இன்னும் செய்திகள் இல்லை. வணக்கம் சொல்!','நான்',' (நீ)','இணைப்பு துண்டிக்கப்பட்டது, மீண்டும் இணைக்கிறது…','அறை நிரம்பியது','முதலில் மின்னஞ்சலை எழுது','மின்னஞ்சல் abc@example.com போல இருக்க வேண்டும்','பதிவுக்கு மின்னஞ்சல் அவசியம்','அனுப்புகிறது…','அனுப்ப முடியவில்லை','{email} க்கு குறியீடு அனுப்பப்பட்டது (ஸ்பேம் பார்)','{n} வி','மீண்டும் அனுப்பு','வலைப்பிழை, குறியீடு அனுப்பப்படவில்லை','“குறியீடு அனுப்பு” அழுத்தி 6 இலக்கங்களை எழுது','படத்திலிருந்து 4 எழுத்துகளை எழுது','ஏதோ தவறு நடந்தது','பதிவு ஆனது, உள்நுழைவு தோல்வி','வலைப்பிழை','இது கணக்கையும் மதிப்பெண்களையும் நிரந்தரமாக நீக்கும். உறுதியா?','உறுதிப்படுத்த கடவுச்சொல்லை எழுது:','கணக்கு நீக்கப்பட்டது. விளையாடியதற்கு நன்றி!','நீக்கம் தோல்வி','வலைப்பிழை, நீக்கப்படவில்லை','தானியங்கி சுழற்சி ஆதரவு இல்லை, போனை சுழற்று','மதிப்பெண் {n}','ஆன்லைன் {n}','பிங் {n}ms','பாம்பு ஆன்லைன் - மல்டிபிளேயர் போர்கள் & பதிவிறக்க மையம்','பாம்பு ஆன்லைன்','மல்டிபிளேயர் · அறை போர்கள் · லீடர்போர்டுகள் · கிராஸ்-பிளாட்ஃபார்ம் கிளையண்ட்கள்','🖥️ உலாவியில் விளையாடுங்கள்','📱 மொபைலில் விளையாடுங்கள்','📦 டெஸ்க்டாப் வாடிக்கையாளர்கள்','📱 மொபைல் வாடிக்கையாளர்கள்','🧩 கீறல் / டர்போவார்ப்','பதிவிறக்கவும்','Snake Online.app · DMG நிறுவி · நேட்டிவ் WKWebView சாளரம்','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','பாம்பு-விளையாட்டு · DEB தொகுப்பு · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (கையொப்பமிடாதது)','IPA · சுய கையொப்பம் தேவை · Sideloadly / AltStore உடன் நிறுவவும்','🎮 ஸ்கிராட்ச் 3 திட்டக் கோப்பு','.sb3 · TurboWarp இல் திறந்து, பச்சைக் கொடியைக் கிளிக் செய்யவும் · முழுத்திரை இணைய உருவாக்கம் எப்போதும் புதுப்பித்த நிலையில் இருக்கும்','💡 குறிப்புகள்','இணையப் பதிப்பிற்குப் பதிவிறக்கம் தேவையில்லை — பதிவு செய்ய / உள்நுழைய / அறைகள் / அரட்டை / லீடர்போர்டு','முழுத்திரை கிளையன்ட் = உள்ளமைக்கப்பட்ட TurboWarp + மல்டிபிளேயர் நீட்டிப்பு; கேட்கும் போது பயனர்பெயர் மற்றும் கடவுச்சொல்லை உள்ளிடவும்','வலை கிளையன்ட் = கட்டமைக்கப்பட்ட முழு தளம்; உள்நுழைவு திரையில் நேராக திறக்கிறது','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','iOS IPA கையொப்பமிடப்படவில்லை - Sideloadly / AltStore / Xcode உடன் நீங்களே கையெழுத்திடுங்கள்','🐍 பாம்பு ஆன்லைன் · நிகழ்நேர மல்டிபிளேயர் · 50எம்எஸ் அல்ட்ரா பயன்முறையை ஆதரிக்கிறது'
    ],
    'te': [
      '🐍 బహుళ ఆటగాళ్ల పాము','నమోదు → లాబీ → గది సృష్టించు లేదా చేరు','లాగిన్','నమోదు','వాడుకరి పేరు','పాస్‌వర్డ్ (4-32 అక్షరాలు)','ఇమెయిల్ (నమోదుకు తప్పనిసరి)','6 అంకెల కోడ్','కోడ్ పంపు','నమోదు కోసం చిత్రంలోని 4 అక్షరాలు రాయి','చిత్రంలోని 4 అక్షరాలు','కొత్త చిత్రం','ధృవీకరణ చిత్రం','⌨️ కంప్యూటర్: బాణాలు / WASD, పునర్జన్మకు Space','🍎 ఆహారం తిని పెరుగు. గోడ, నువ్వు లేదా ఇతర పాము = ముగింపు','అతిథి','ఉత్తమం {n}','లాగ్ అవుట్','ఖాతా తొలగించు','🏠 గదులు','రిఫ్రెష్','➕ గది సృష్టించు','గది పేరు','పాస్‌వర్డ్ (ఐచ్ఛికం)','సృష్టించి చేరు','🤖 ఒంటరిగా (Doubao తో)','💬 లాబీ చాట్','ఏదైనా చెప్పు...','👥 స్నేహితులు','🌐 అందరు ఆటగాళ్లు','ఆటగాళ్లను వెతుకు...','🏆 ర్యాంకింగ్','స్కోరు 0','ఆన్‌లైన్ 0','పింగ్ -','ప్రవేశం: ','నెమ్మది','సాధారణం','వేగం','అతి వేగం','గదిలోకి వెళ్లు','నువ్వు చనిపోయావు 💀','ఈ రౌండ్ స్కోరు:','తిరిగి జన్మించు','👥 ఆటగాళ్లు','గది విడిచిపెట్టు','💬 గది చాట్','చాట్ (పంపడానికి Enter)','⚙️ సెట్టింగ్‌లు','వ్యక్తిగత చాట్','మూసివేయి','సందేశం (పంపడానికి Enter)','పంపు','గది పాస్‌వర్డ్:','మొదట గది పేరు రాయి','🔒 లాక్ చేయబడింది','యజమాని {name} · {n}/{max}','ఇంకా గదులు లేవు. ఒకటి సృష్టించు!','🙋 {name} నీ స్నేహితుడు కావాలనుకుంటున్నాడు','🤝 నువ్వు, {name} ఇప్పుడు స్నేహితులు','💬 {name}: {text}','అంగీకరించు','తిరస్కరించు','చాట్','అభ్యర్థించబడింది','స్నేహితుని జోడించు','ఇంకా స్నేహితులు లేరు. క్రింద ఒకరిని జోడించు','ఆ పేరుతో ఆటగాడు లేడు','ఇంకా ఇతర ఆటగాళ్లు లేరు','అభ్యర్థన పంపబడింది','అభ్యర్థన విఫలమైంది','లోడ్ అవుతోంది…','లోడ్ విఫలమైంది','ఇంకా సందేశాలు లేవు. హాయ్ చెప్పు!','నేను',' (నువ్వు)','కనెక్షన్ తెగింది, మళ్లీ కనెక్ట్ అవుతోంది…','గది నిండింది','మొదట ఇమెయిల్ రాయి','ఇమెయిల్ abc@example.com లాగా ఉండాలి','నమోదుకు ఇమెయిల్ తప్పనిసరి','పంపుతోంది…','పంపలేకపోయింది','{email} కు కోడ్ పంపబడింది (స్పామ్ చూడు)','{n} సె','మళ్లీ పంపు','నెట్‌వర్క్ లోపం, కోడ్ పంపబడలేదు','“కోడ్ పంపు” నొక్కి 6 అంకెలు రాయి','చిత్రం నుండి 4 అక్షరాలు రాయి','ఏదో తప్పు జరిగింది','నమోదు అయింది, లాగిన్ విఫలమైంది','నెట్‌వర్క్ లోపం','ఇది ఖాతాను, స్కోర్లను శాశ్వతంగా తొలగిస్తుంది. ఖచ్చితమా?','నిర్ధారించడానికి పాస్‌వర్డ్ రాయి:','ఖాతా తొలగించబడింది. ఆడినందుకు ధన్యవాదాలు!','తొలగింపు విఫలమైంది','నెట్‌వర్క్ లోపం, తొలగించబడలేదు','ఆటో రొటేట్ మద్దతు లేదు, ఫోన్ తిప్పు','స్కోరు {n}','ఆన్‌లైన్ {n}','పింగ్ {n}ms','స్నేక్ ఆన్‌లైన్ – మల్టీప్లేయర్ పోరాటాలు & డౌన్‌లోడ్ కేంద్రం','స్నేక్ ఆన్‌లైన్','మల్టీప్లేయర్ · గది యుద్ధాలు · లీడర్‌బోర్డ్‌లు · క్రాస్-ప్లాట్‌ఫారమ్ క్లయింట్లు','🖥️ బ్రౌజర్‌లో ప్లే చేయండి','📱 మొబైల్‌లో ప్లే చేయండి','📦 డెస్క్‌టాప్ క్లయింట్లు','📱 మొబైల్ క్లయింట్లు','🧩 స్క్రాచ్ / టర్బోవార్ప్','డౌన్‌లోడ్ చేయండి','Snake Online.app · DMG ఇన్‌స్టాలర్ · స్థానిక WKWebView విండో','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','స్నేక్-గేమ్ · DEB ప్యాకేజీ · డెబియన్ / ఉబుంటు / డీపిన్','com.snake.game · APK · Android 5.0+','🍎 iOS (సంతకం చేయనిది)','IPA · స్వీయ సంతకం అవసరం · Sideloadly / AltStoreతో ఇన్‌స్టాల్ చేయండి','🎮 స్క్రాచ్ 3 ప్రాజెక్ట్ ఫైల్','.sb3 · TurboWarpలో తెరవండి, ఆకుపచ్చ జెండాను క్లిక్ చేయండి · పూర్తి స్క్రీన్ వెబ్ బిల్డ్ ఎల్లప్పుడూ తాజాగా ఉంటుంది','💡 చిట్కాలు','వెబ్ సంస్కరణకు డౌన్‌లోడ్ అవసరం లేదు — సైన్ అప్ / లాగిన్ / గదులు / చాట్ / లీడర్‌బోర్డ్','పూర్తి స్క్రీన్ క్లయింట్ = అంతర్నిర్మిత TurboWarp + మల్టీప్లేయర్ పొడిగింపు; ప్రాంప్ట్ చేసినప్పుడు వినియోగదారు పేరు మరియు పాస్‌వర్డ్‌ను నమోదు చేయండి','వెబ్ క్లయింట్ = అంతర్నిర్మిత పూర్తి సైట్; నేరుగా లాగిన్ స్క్రీన్‌కు తెరవబడుతుంది','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','iOS IPA సంతకం చేయబడలేదు - Sideloadly / AltStore / Xcodeతో మీరే సైన్ ఇన్ చేయండి','🐍 స్నేక్ ఆన్‌లైన్ · రియల్ టైమ్ మల్టీప్లేయర్ · 50ms అల్ట్రా మోడ్‌కు మద్దతు ఇస్తుంది'
    ],
    'th': [
      '🐍 งูผู้เล่นหลายคน','สมัคร → ล็อบบี้ → สร้างหรือเข้าห้อง','เข้าสู่ระบบ','สมัคร','ชื่อผู้ใช้','รหัสผ่าน (4-32 ตัว)','อีเมล (จำเป็นตอนสมัคร)','รหัส 6 หลัก','ส่งรหัส','พิมพ์ 4 ตัวอักษรในรูปเพื่อสมัคร','4 ตัวอักษรในรูป','เปลี่ยนรูป','รูปยืนยัน','⌨️ คอมพิวเตอร์: ลูกศร / WASD, Space เพื่อเกิดใหม่','🍎 กินอาหารเพื่อโต ชนกำแพง ตัวเอง หรืองูอื่น = จบ','ผู้มาเยือน','สถิติ {n}','ออกจากระบบ','ลบบัญชี','🏠 ห้อง','รีเฟรช','➕ สร้างห้อง','ชื่อห้อง','รหัสผ่าน (ไม่บังคับ)','สร้างและเข้า','🤖 เล่นคนเดียว (กับ Doubao)','💬 แช็ตล็อบบี้','พูดอะไรหน่อย...','👥 เพื่อน','🌐 ผู้เล่นทั้งหมด','ค้นหาผู้เล่น...','🏆 อันดับ','คะแนน 0','ออนไลน์ 0','ปิง -','เข้า: ','ช้า','ปกติ','เร็ว','เร็วสุด','เข้าห้อง','คุณตายแล้ว 💀','คะแนนรอบนี้:','เกิดใหม่','👥 ผู้เล่น','ออกจากห้อง','💬 แช็ตห้อง','แช็ต (Enter เพื่อส่ง)','⚙️ ตั้งค่า','แช็ตส่วนตัว','ปิด','ข้อความ (Enter เพื่อส่ง)','ส่ง','รหัสห้อง:','ใส่ชื่อห้องก่อน','🔒 ล็อก','เจ้าของ {name} · {n}/{max}','ยังไม่มีห้อง สร้างสักห้อง!','🙋 {name} อยากเป็นเพื่อนคุณ','🤝 คุณกับ {name} เป็นเพื่อนกันแล้ว','💬 {name}: {text}','ยอมรับ','ปฏิเสธ','แช็ต','ส่งคำขอแล้ว','เพิ่มเพื่อน','ยังไม่มีเพื่อน เพิ่มด้านล่าง','ไม่พบผู้เล่นชื่อนี้','ยังไม่มีผู้เล่นอื่น','ส่งคำขอแล้ว','ส่งคำขอไม่สำเร็จ','กำลังโหลด…','โหลดไม่สำเร็จ','ยังไม่มีข้อความ ทักทายหน่อย!','ฉัน',' (คุณ)','การเชื่อมต่อขาด กำลังเชื่อมใหม่…','ห้องเต็ม','ใส่อีเมลก่อน','อีเมลต้องเป็นแบบ abc@example.com','ต้องใช้อีเมลตอนสมัคร','กำลังส่ง…','ส่งไม่สำเร็จ','ส่งรหัสไปที่ {email} แล้ว (ดูในสแปมด้วย)','{n} วิ','ส่งอีกครั้ง','เน็ตขัดข้อง ส่งรหัสไม่ได้','กด “ส่งรหัส” แล้วใส่เลข 6 หลัก','พิมพ์ 4 ตัวอักษรจากรูป','มีอะไรผิดพลาด','สมัครแล้ว แต่เข้าสู่ระบบไม่ได้','เน็ตขัดข้อง','จะลบบัญชีและคะแนนถาวร แน่ใจไหม?','ใส่รหัสผ่านเพื่อยืนยัน:','ลบบัญชีแล้ว ขอบคุณที่เล่น!','ลบไม่สำเร็จ','เน็ตขัดข้อง ลบไม่สำเร็จ','ไม่รองรับการหมุนอัตโนมัติ หมุนมือถือเอง','คะแนน {n}','ออนไลน์ {n}','ปิง {n}ms','Snake Online – ศูนย์การต่อสู้และดาวน์โหลดสำหรับผู้เล่นหลายคน','งูออนไลน์','ผู้เล่นหลายคน · การต่อสู้ในห้อง · ลีดเดอร์บอร์ด · ไคลเอนต์ข้ามแพลตฟอร์ม','🖥️ เล่นในเบราว์เซอร์','📱 เล่นบนมือถือ','📦 ไคลเอนต์เดสก์ท็อป','📱 ลูกค้ามือถือ','🧩 รอยขีดข่วน / TurboWarp','ดาวน์โหลด','Snake Online.app · ตัวติดตั้ง DMG · หน้าต่าง Native WKWebView','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','เกมงู · แพ็คเกจ DEB · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (ไม่ได้ลงนาม)','IPA · ต้องลงชื่อด้วยตนเอง · ติดตั้งด้วย Sideloadly / AltStore','🎮 ไฟล์โปรเจ็กต์ Scratch 3','.sb3 · เปิดใน TurboWarp คลิกธงสีเขียว · โครงสร้างเว็บแบบเต็มหน้าจออัปเดตอยู่เสมอ','💡 เคล็ดลับ','ไม่จำเป็นต้องดาวน์โหลดเวอร์ชันเว็บ — ลงทะเบียน / เข้าสู่ระบบ / ห้อง / แชท / ลีดเดอร์บอร์ด','ไคลเอนต์แบบเต็มหน้าจอ = TurboWarp + ส่วนขยายผู้เล่นหลายคนในตัว; ป้อนชื่อผู้ใช้และรหัสผ่านเมื่อได้รับแจ้ง','เว็บไคลเอ็นต์ = ไซต์เต็มในตัว; เปิดตรงไปที่หน้าจอเข้าสู่ระบบ','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','iOS IPA ไม่ได้ลงนาม — ลงนามด้วยตัวเองด้วย Sideloadly / AltStore / Xcode','🐍 Snake Online · ผู้เล่นหลายคนแบบเรียลไทม์ · รองรับโหมดอัลตร้า 50ms'
    ],
    'ur': [
      '🐍 سانپ ملٹی پلیئر','سائن اپ → لابی → کمرہ بنائیں یا شامل ہوں','لاگ ان','سائن اپ','صارف نام','پاس ورڈ (4-32 حروف)','ای میل (سائن اپ کے لیے ضروری)','6 ہندسوں کا کوڈ','کوڈ بھیجیں','سائن اپ کے لیے تصویر کے 4 حروف لکھیں','تصویر کے 4 حروف','نئی تصویر','تصدیقی تصویر','⌨️ کمپیوٹر: ایرو کیز / WASD، دوبارہ جنم کے لیے Space','🍎 کھانا کھا کر بڑھیں۔ دیوار، خود یا دوسرا سانپ = ختم','مہمان','بہترین {n}','لاگ آؤٹ','اکاؤنٹ حذف کریں','🏠 کمرے','تازہ کریں','➕ کمرہ بنائیں','کمرے کا نام','پاس ورڈ (اختیاری)','بنائیں اور شامل ہوں','🤖 اکیلا (Doubao کے خلاف)','💬 لابی چیٹ','کچھ کہیں...','👥 دوست','🌐 تمام کھلاڑی','کھلاڑی تلاش کریں...','🏆 درجہ بندی','اسکور 0','آن لائن 0','پنگ -','داخل: ','آہستہ','عام','تیز','بہت تیز','کمرے میں داخل ہوں','آپ مر گئے 💀','اس راؤنڈ کا اسکور:','دوبارہ جنم','👥 کھلاڑی','کمرہ چھوڑیں','💬 کمرے کی چیٹ','چیٹ (بھیجنے کے لیے Enter)','⚙️ ترتیبات','نجی چیٹ','بند کریں','پیغام (بھیجنے کے لیے Enter)','بھیجیں','کمرے کا پاس ورڈ:','پہلے کمرے کا نام لکھیں','🔒 مقفل','میزبان {name} · {n}/{max}','ابھی کوئی کمرہ نہیں۔ ایک بنائیں!','🙋 {name} آپ کا دوست بننا چاہتا ہے','🤝 آپ اور {name} اب دوست ہیں','💬 {name}: {text}','قبول کریں','مسترد کریں','چیٹ','درخواست بھیجی','دوست شامل کریں','ابھی کوئی دوست نہیں۔ نیچے سے شامل کریں','اس نام کا کوئی کھلاڑی نہیں','ابھی دوسرے کھلاڑی نہیں','درخواست بھیج دی گئی','درخواست ناکام','لوڈ ہو رہا ہے…','لوڈ ناکام','ابھی کوئی پیغام نہیں۔ سلام کہیں!','میں',' (آپ)','کنکشن ٹوٹ گیا، دوبارہ جوڑ رہے ہیں…','کمرہ بھر گیا','پہلے ای میل لکھیں','ای میل abc@example.com کی طرح ہونی چاہیے','سائن اپ کے لیے ای میل ضروری ہے','بھیج رہے ہیں…','بھیج نہیں سکے','کوڈ {email} پر بھیج دیا (اسپام دیکھیں)','{n} سیکنڈ','دوبارہ بھیجیں','نیٹ ورک خرابی، کوڈ نہیں گیا','“کوڈ بھیجیں” دبائیں پھر 6 ہندسے لکھیں','تصویر سے 4 حروف لکھیں','کچھ غلط ہو گیا','سائن اپ ہوا، لاگ ان ناکام','نیٹ ورک خرابی','یہ اکاؤنٹ اور اسکور ہمیشہ کے لیے حذف کر دے گا۔ پکا؟','تصدیق کے لیے پاس ورڈ لکھیں:','اکاؤنٹ حذف ہو گیا۔ کھیلنے کا شکریہ!','حذف ناکام','نیٹ ورک خرابی، حذف نہیں ہوا','خودکار گھومنا سپورٹ نہیں، فون گھمائیں','اسکور {n}','آن لائن {n}','پنگ {n}ms','سانپ آن لائن - ملٹی پلیئر لڑائیاں اور ڈاؤن لوڈ سینٹر','سانپ آن لائن','ملٹی پلیئر · روم کی لڑائیاں · لیڈر بورڈز · کراس پلیٹ فارم کلائنٹس','🖥️ براؤزر میں چلائیں۔','📱 موبائل پر کھیلیں','📦 ڈیسک ٹاپ کلائنٹس','📱 موبائل کلائنٹس','🧩 سکریچ / ٹربو وارپ','ڈاؤن لوڈ کریں۔','Snake Online.app · DMG انسٹالر · مقامی WKWebView ونڈو','Setup.exe · 32/64-bit · WebView2 on non-XP · Browser on XP','سانپ گیم · DEB پیکیج · Debian / Ubuntu / Deepin','com.snake.game · APK · Android 5.0+','🍎 iOS (غیر دستخط شدہ)','IPA · خود دستخط کی ضرورت ہے · Sideloadly / AltStore کے ساتھ انسٹال کریں۔','🎮 سکریچ 3 پروجیکٹ فائل','.sb3 · ٹربو وارپ میں کھولیں، سبز پرچم پر کلک کریں · فل سکرین ویب بلڈ ہمیشہ اپ ٹو ڈیٹ ہوتی ہے','💡 تجاویز','ویب ورژن کو ڈاؤن لوڈ کی ضرورت نہیں ہے — سائن اپ/ لاگ ان/ رومز/ چیٹ/ لیڈر بورڈ','فل سکرین کلائنٹ = بلٹ ان ٹربو وارپ + ملٹی پلیئر ایکسٹینشن؛ جب اشارہ کیا جائے تو صارف نام اور پاس ورڈ درج کریں۔','ویب کلائنٹ = مکمل سائٹ بلٹ ان؛ براہ راست لاگ ان اسکرین پر کھلتا ہے۔','Windows XP uses browser · Windows 7+ uses WebView2 · 32-bit & 64-bit · Intel/AMD & ARM','iOS IPA غیر دستخط شدہ ہے - Sideloadly / AltStore / Xcode کے ساتھ خود اس پر دستخط کریں۔','🐍 سانپ آن لائن · ریئل ٹائم ملٹی پلیئر · 50ms الٹرا موڈ کو سپورٹ کرتا ہے'
    ],
  };

  // 数组 → 对象
  var TRANSLATIONS = {};
  for (var code in RAW){
    if (!Object.prototype.hasOwnProperty.call(RAW, code)) continue;
    var arr = RAW[code], obj = {};
    for (var i = 0; i < KEYS.length; i++) obj[KEYS[i]] = arr[i];
    TRANSLATIONS[code] = obj;
    if (arr.length > KEYS.length && typeof console !== 'undefined') {
      console.warn('[i18n] 语言 ' + code + ' 的条目数不是 ' + KEYS.length + '（实际 ' + arr.length + '）');
    }
  }

  var CURRENT = 'en';

  // —— 后加文案（游客模式、系统消息等）——
  // 单独用补丁表，不往 RAW 定长数组里塞，避免数组错位；没写到的语言自动回退英文
  var PATCH = {
    'en': {
      guestBtn:'Play as guest', guestNote:'No email needed — just join a room, progress is not saved', admin:'Admin',
      deadWall:'Hit the wall', deadSelf:'Bit yourself', deadOther:'Crashed into another snake', sysLabel:'System',
      sysJoined:'{name} joined the room', sysLeft:'{name} left the room', sysSpeed:'{name} set the speed to {ms}ms/step',
      speedInvalid:'Invalid speed', speedOwner:'Only the host can change the speed — create your own room',
      speedTooFast:'Too many changes, wait a few seconds',
      guestNoCreate:'Guests cannot create rooms — please join one', guestNoCreate2:'Guests cannot create rooms — join someone else’s',
      guestNoLobbyChat:'Guests cannot chat in the lobby — join a room to chat', badRoomName:'Room name contains a forbidden word',
      roomLimit:'Too many rooms, try again later', noSuchRoom:'Room not found', soloOther:'That is someone else’s solo room',
      badPass:'Wrong password', roomFullMax:'Room is full (max {n} players)', mutedFor:'You are muted, wait {t}'
    },
    'zh-CN': {
      guestBtn:'游客试玩', guestNote:'没邮箱也能玩：加入房间即可，不保存记录', admin:'管理后台',
      deadWall:'撞墙了', deadSelf:'咬到自己了', deadOther:'撞上了对手的身体', sysLabel:'系统',
      sysJoined:'{name} 加入了房间', sysLeft:'{name} 离开了房间', sysSpeed:'{name} 把速度调成了 {ms}ms/步',
      speedInvalid:'速度值无效', speedOwner:'只有房主能调速度，你可以自己开一个房间',
      speedTooFast:'调得太频繁了，等几秒再试',
      guestNoCreate:'游客不能开房间，挑一个房间加入吧', guestNoCreate2:'游客不能开房间，进别人的房间就能玩',
      guestNoLobbyChat:'游客不能在大厅发言，进房间后就能聊', badRoomName:'房间名含有不允许的字词',
      roomLimit:'房间数已达上限', noSuchRoom:'房间不存在', soloOther:'这是别人的单人房',
      badPass:'密码不对', roomFullMax:'房间已满（最多 {n} 人）', mutedFor:'你正在禁言中，还需等待 {t}'
    },
    'zh-TW': {
      guestBtn:'遊客試玩', guestNote:'沒郵箱也能玩：加入房間即可，不保存記錄', admin:'管理後台',
      deadWall:'撞牆了', deadSelf:'咬到自己了', deadOther:'撞上了對手的身體', sysLabel:'系統',
      sysJoined:'{name} 加入了房間', sysLeft:'{name} 離開了房間', sysSpeed:'{name} 把速度調成了 {ms}ms/步',
      speedInvalid:'速度值無效', speedOwner:'只有房主能調速度，你可以自己開一個房間',
      speedTooFast:'調得太頻繁了，等幾秒再試',
      guestNoCreate:'遊客不能開房間，挑一個房間加入吧', guestNoCreate2:'遊客不能開房間，進別人的房間就能玩',
      guestNoLobbyChat:'遊客不能在大廳發言，進房間後就能聊', badRoomName:'房間名含有不允許的字詞',
      roomLimit:'房間數已達上限', noSuchRoom:'房間不存在', soloOther:'這是別人的單人房',
      badPass:'密碼不對', roomFullMax:'房間已滿（最多 {n} 人）', mutedFor:'你正在禁言中，還需等待 {t}'
    },
    'ja': {
      guestBtn:'ゲストでプレイ', guestNote:'メール不要 — ルームに参加するだけ。記録は保存されません', admin:'管理画面',
      deadWall:'壁にぶつかった', deadSelf:'自分を噛んだ', deadOther:'相手の体に衝突した', sysLabel:'システム',
      sysJoined:'{name} がルームに入室しました', sysLeft:'{name} がルームを退出しました', sysSpeed:'{name} が速度を {ms}ms/歩 に変更しました',
      speedInvalid:'速度の値が無効です', speedOwner:'速度を変えられるのはホストだけです。自分でルームを作れます',
      speedTooFast:'変更が多すぎます。数秒待ってから試してください',
      guestNoCreate:'ゲストはルームを作れません。ルームに参加してください', guestNoCreate2:'ゲストはルームを作れません。他の人のルームに入ってください',
      guestNoLobbyChat:'ゲストはロビーで発言できません。ルームに入ると話せます', badRoomName:'ルーム名に使用できない言葉が含まれています',
      roomLimit:'ルーム数が上限に達しました', noSuchRoom:'ルームが見つかりません', soloOther:'他の人のソロ用ルームです',
      badPass:'パスワードが違います', roomFullMax:'ルームが満員です（最大 {n} 人）', mutedFor:'ミュート中です。あと {t} 待ってください'
    },
    'ko': {
      guestBtn:'게스트로 플레이', guestNote:'이메일 없이 플레이 — 방에 참가하면 됩니다. 기록은 저장되지 않습니다', admin:'관리자',
      deadWall:'벽에 부딪혔습니다', deadSelf:'자기 몸을 물었습니다', deadOther:'상대 몸통에 부딪혔습니다', sysLabel:'시스템',
      sysJoined:'{name} 님이 방에 입장했습니다', sysLeft:'{name} 님이 방을 떠났습니다', sysSpeed:'{name} 님이 속도를 {ms}ms/칸으로 변경했습니다',
      speedInvalid:'속도 값이 올바르지 않습니다', speedOwner:'방장만 속도를 바꿀 수 있습니다. 직접 방을 만들 수 있어요',
      speedTooFast:'너무 자주 변경했습니다. 몇 초 후 다시 시도하세요',
      guestNoCreate:'게스트는 방을 만들 수 없습니다. 방에 참가하세요', guestNoCreate2:'게스트는 방을 만들 수 없습니다. 다른 사람 방에 들어가세요',
      guestNoLobbyChat:'게스트는 로비에서 채팅할 수 없습니다. 방에 들어가면 가능합니다', badRoomName:'방 이름에 허용되지 않는 단어가 있습니다',
      roomLimit:'방 개수가 한도에 도달했습니다', noSuchRoom:'방을 찾을 수 없습니다', soloOther:'다른 사람의 솔로 방입니다',
      badPass:'비밀번호가 틀렸습니다', roomFullMax:'방이 가득 찼습니다 (최대 {n}명)', mutedFor:'채팅 금지 중입니다. {t} 후에 다시 시도하세요'
    },
    'es': {
      guestBtn:'Jugar como invitado', guestNote:'Sin correo — solo únete a una sala, el progreso no se guarda', admin:'Administración',
      deadWall:'Chocaste con la pared', deadSelf:'Te mordiste', deadOther:'Chocaste con otra serpiente', sysLabel:'Sistema',
      sysJoined:'{name} se unió a la sala', sysLeft:'{name} salió de la sala', sysSpeed:'{name} cambió la velocidad a {ms} ms/paso',
      speedInvalid:'Velocidad no válida', speedOwner:'Solo el anfitrión puede cambiar la velocidad; puedes crear tu propia sala',
      speedTooFast:'Demasiados cambios, espera unos segundos',
      guestNoCreate:'Los invitados no pueden crear salas — únete a una', guestNoCreate2:'Los invitados no pueden crear salas — entra en la de otro',
      guestNoLobbyChat:'Los invitados no pueden hablar en el vestíbulo — entra en una sala para chatear', badRoomName:'El nombre de la sala contiene una palabra prohibida',
      roomLimit:'Hay demasiadas salas, inténtalo más tarde', noSuchRoom:'Sala no encontrada', soloOther:'Es la sala individual de otra persona',
      badPass:'Contraseña incorrecta', roomFullMax:'La sala está llena (máx. {n} jugadores)', mutedFor:'Estás silenciado, espera {t}'
    },
    'fr': {
      guestBtn:'Jouer en invité', guestNote:'Sans e-mail — rejoins simplement une salle, la progression n’est pas sauvegardée', admin:'Administration',
      deadWall:'Tu as heurté le mur', deadSelf:'Tu t’es mordu', deadOther:'Tu as percuté un autre serpent', sysLabel:'Système',
      sysJoined:'{name} a rejoint la salle', sysLeft:'{name} a quitté la salle', sysSpeed:'{name} a réglé la vitesse à {ms} ms/pas',
      speedInvalid:'Vitesse invalide', speedOwner:'Seul l’hôte peut changer la vitesse — tu peux créer ta propre salle',
      speedTooFast:'Trop de changements, attends quelques secondes',
      guestNoCreate:'Les invités ne peuvent pas créer de salle — rejoins-en une', guestNoCreate2:'Les invités ne peuvent pas créer de salle — entre dans celle d’un autre',
      guestNoLobbyChat:'Les invités ne peuvent pas parler dans le hall — entre dans une salle pour discuter', badRoomName:'Le nom de la salle contient un mot interdit',
      roomLimit:'Trop de salles, réessaie plus tard', noSuchRoom:'Salle introuvable', soloOther:'C’est la salle solo de quelqu’un d’autre',
      badPass:'Mot de passe incorrect', roomFullMax:'La salle est pleine (max {n} joueurs)', mutedFor:'Tu es réduit au silence, attends {t}'
    },
    'de': {
      guestBtn:'Als Gast spielen', guestNote:'Keine E-Mail nötig — einfach einem Raum beitreten, Fortschritt wird nicht gespeichert', admin:'Verwaltung',
      deadWall:'Gegen die Wand gestoßen', deadSelf:'Selbst gebissen', deadOther:'In eine andere Schlange gefahren', sysLabel:'System',
      sysJoined:'{name} ist dem Raum beigetreten', sysLeft:'{name} hat den Raum verlassen', sysSpeed:'{name} hat die Geschwindigkeit auf {ms} ms/Schritt gesetzt',
      speedInvalid:'Ungültige Geschwindigkeit', speedOwner:'Nur der Host kann die Geschwindigkeit ändern — du kannst einen eigenen Raum erstellen',
      speedTooFast:'Zu viele Änderungen, warte ein paar Sekunden',
      guestNoCreate:'Gäste können keine Räume erstellen — tritt einem bei', guestNoCreate2:'Gäste können keine Räume erstellen — tritt dem eines anderen bei',
      guestNoLobbyChat:'Gäste können nicht in der Lobby schreiben — tritt einem Raum bei', badRoomName:'Der Raumnamen enthält ein verbotenes Wort',
      roomLimit:'Zu viele Räume, versuche es später erneut', noSuchRoom:'Raum nicht gefunden', soloOther:'Das ist der Solo-Raum einer anderen Person',
      badPass:'Falsches Passwort', roomFullMax:'Raum ist voll (max. {n} Spieler)', mutedFor:'Du bist stummgeschaltet, warte {t}'
    },
    'ru': {
      guestBtn:'Играть гостем', guestNote:'Без почты — просто зайдите в комнату, прогресс не сохраняется', admin:'Админка',
      deadWall:'Ударился о стену', deadSelf:'Укусил себя', deadOther:'Врезался в другую змею', sysLabel:'Система',
      sysJoined:'{name} вошёл в комнату', sysLeft:'{name} вышел из комнаты', sysSpeed:'{name} изменил скорость на {ms} мс/шаг',
      speedInvalid:'Недопустимая скорость', speedOwner:'Скорость меняет только хозяин комнаты — можешь создать свою',
      speedTooFast:'Слишком частые изменения, подожди несколько секунд',
      guestNoCreate:'Гости не могут создавать комнаты — зайдите в существующую', guestNoCreate2:'Гости не могут создавать комнаты — зайдите к другому игроку',
      guestNoLobbyChat:'Гости не могут писать в лобби — зайдите в комнату', badRoomName:'В названии комнаты есть запрещённое слово',
      roomLimit:'Слишком много комнат, попробуйте позже', noSuchRoom:'Комната не найдена', soloOther:'Это чужая комната для одиночной игры',
      badPass:'Неверный пароль', roomFullMax:'Комната заполнена (макс. {n} игроков)', mutedFor:'Вы заглушены, подождите {t}'
    },
    'pt-BR': {
      guestBtn:'Jogar como convidado', guestNote:'Sem e-mail — basta entrar em uma sala, o progresso não é salvo', admin:'Administração',
      deadWall:'Bateu na parede', deadSelf:'Mordeu a si mesmo', deadOther:'Bateu em outra cobra', sysLabel:'Sistema',
      sysJoined:'{name} entrou na sala', sysLeft:'{name} saiu da sala', sysSpeed:'{name} mudou a velocidade para {ms} ms/passo',
      speedInvalid:'Velocidade inválida', speedOwner:'Só o anfitrião pode mudar a velocidade — você pode criar sua própria sala',
      speedTooFast:'Mudanças demais, espere alguns segundos',
      guestNoCreate:'Convidados não podem criar salas — entre em uma', guestNoCreate2:'Convidados não podem criar salas — entre na de outra pessoa',
      guestNoLobbyChat:'Convidados não podem falar no lobby — entre em uma sala para conversar', badRoomName:'O nome da sala contém uma palavra proibida',
      roomLimit:'Salas demais, tente mais tarde', noSuchRoom:'Sala não encontrada', soloOther:'É a sala solo de outra pessoa',
      badPass:'Senha incorreta', roomFullMax:'Sala cheia (máx. {n} jogadores)', mutedFor:'Você está silenciado, aguarde {t}'
    },
    'pt-PT': {
      guestBtn:'Jogar como convidado', guestNote:'Sem e-mail — basta entrar numa sala, o progresso não é guardado', admin:'Administração',
      deadWall:'Bateu na parede', deadSelf:'Mordeu-se a si próprio', deadOther:'Bateu noutra cobra', sysLabel:'Sistema',
      sysJoined:'{name} entrou na sala', sysLeft:'{name} saiu da sala', sysSpeed:'{name} alterou a velocidade para {ms} ms/passo',
      speedInvalid:'Velocidade inválida', speedOwner:'Só o anfitrião pode alterar a velocidade — podes criar a tua sala',
      speedTooFast:'Demasiadas alterações, espera alguns segundos',
      guestNoCreate:'Convidados não podem criar salas — entra numa', guestNoCreate2:'Convidados não podem criar salas — entra na de outra pessoa',
      guestNoLobbyChat:'Convidados não podem falar no lobby — entra numa sala para conversar', badRoomName:'O nome da sala contém uma palavra proibida',
      roomLimit:'Salas a mais, tenta mais tarde', noSuchRoom:'Sala não encontrada', soloOther:'É a sala individual de outra pessoa',
      badPass:'Senha incorreta', roomFullMax:'Sala cheia (máx. {n} jogadores)', mutedFor:'Estás silenciado, aguarda {t}'
    },
    'it': {
      guestBtn:'Gioca come ospite', guestNote:'Senza email — entra in una stanza, i progressi non vengono salvati', admin:'Amministrazione',
      deadWall:'Hai sbattuto contro il muro', deadSelf:'Ti sei morso', deadOther:'Hai colpito un altro serpente', sysLabel:'Sistema',
      sysJoined:'{name} è entrato nella stanza', sysLeft:'{name} è uscito dalla stanza', sysSpeed:'{name} ha impostato la velocità a {ms} ms/passo',
      speedInvalid:'Velocità non valida', speedOwner:'Solo l’host può cambiare la velocità — puoi creare la tua stanza',
      speedTooFast:'Troppe modifiche, attendi qualche secondo',
      guestNoCreate:'Gli ospiti non possono creare stanze — unisciti a una', guestNoCreate2:'Gli ospiti non possono creare stanze — entra in quella di un altro',
      guestNoLobbyChat:'Gli ospiti non possono scrivere nella lobby — entra in una stanza', badRoomName:'Il nome della stanza contiene una parola vietata',
      roomLimit:'Troppe stanze, riprova più tardi', noSuchRoom:'Stanza non trovata', soloOther:'È la stanza solitaria di un altro',
      badPass:'Password errata', roomFullMax:'Stanza piena (max {n} giocatori)', mutedFor:'Sei silenziato, attendi {t}'
    },
    'ar': {
      guestBtn:'اللعب كضيف', guestNote:'بدون بريد إلكتروني — انضم إلى غرفة فقط، لن يتم حفظ التقدم', admin:'الإدارة',
      deadWall:'اصطدمت بالحائط', deadSelf:'عضضت نفسك', deadOther:'اصطدمت بثعبان آخر', sysLabel:'النظام',
      sysJoined:'انضم {name} إلى الغرفة', sysLeft:'غادر {name} الغرفة', sysSpeed:'غيّر {name} السرعة إلى {ms} مللي ثانية/خطوة',
      speedInvalid:'سرعة غير صالحة', speedOwner:'المضيف فقط يمكنه تغيير السرعة — يمكنك إنشاء غرفة خاصة بك',
      speedTooFast:'تغييرات كثيرة جدًا، انتظر بضع ثوانٍ',
      guestNoCreate:'لا يمكن للضيوف إنشاء غرف — انضم إلى غرفة موجودة', guestNoCreate2:'لا يمكن للضيوف إنشاء غرف — انضم إلى غرفة شخص آخر',
      guestNoLobbyChat:'لا يمكن للضيوف التحدث في الردهة — انضم إلى غرفة للدردشة', badRoomName:'اسم الغرفة يحتوي على كلمة محظورة',
      roomLimit:'عدد الغرف وصل إلى الحد الأقصى', noSuchRoom:'الغرفة غير موجودة', soloOther:'هذه غرفة فردية لشخص آخر',
      badPass:'كلمة المرور غير صحيحة', roomFullMax:'الغرفة ممتلئة (بحد أقصى {n} لاعبين)', mutedFor:'أنت مكتوم، انتظر {t}'
    },
    'vi': {
      guestBtn:'Chơi với tư cách khách', guestNote:'Không cần email — chỉ cần vào phòng, tiến trình không được lưu', admin:'Quản trị',
      deadWall:'Đâm vào tường', deadSelf:'Tự cắn mình', deadOther:'Đâm vào rắn khác', sysLabel:'Hệ thống',
      sysJoined:'{name} đã vào phòng', sysLeft:'{name} đã rời phòng', sysSpeed:'{name} đã đổi tốc độ thành {ms}ms/bước',
      speedInvalid:'Tốc độ không hợp lệ', speedOwner:'Chỉ chủ phòng mới đổi được tốc độ — bạn có thể tự tạo phòng',
      speedTooFast:'Đổi quá nhiều, đợi vài giây rồi thử lại',
      guestNoCreate:'Khách không thể tạo phòng — hãy vào một phòng', guestNoCreate2:'Khách không thể tạo phòng — hãy vào phòng của người khác',
      guestNoLobbyChat:'Khách không thể chat ở sảnh — vào phòng để trò chuyện', badRoomName:'Tên phòng chứa từ không được phép',
      roomLimit:'Đã đạt giới hạn số phòng', noSuchRoom:'Không tìm thấy phòng', soloOther:'Đây là phòng chơi đơn của người khác',
      badPass:'Sai mật khẩu', roomFullMax:'Phòng đã đầy (tối đa {n} người)', mutedFor:'Bạn đang bị cấm chat, chờ {t}'
    },
    'id': {
      guestBtn:'Main sebagai tamu', guestNote:'Tanpa email — cukup bergabung ke room, progres tidak disimpan', admin:'Admin',
      deadWall:'Menabrak dinding', deadSelf:'Menggigit diri sendiri', deadOther:'Menabrak ular lain', sysLabel:'Sistem',
      sysJoined:'{name} bergabung ke room', sysLeft:'{name} keluar dari room', sysSpeed:'{name} mengubah kecepatan menjadi {ms}ms/langkah',
      speedInvalid:'Kecepatan tidak valid', speedOwner:'Hanya host yang bisa mengubah kecepatan — kamu bisa membuat room sendiri',
      speedTooFast:'Terlalu sering diubah, tunggu beberapa detik',
      guestNoCreate:'Tamu tidak bisa membuat room — gabung ke salah satu', guestNoCreate2:'Tamu tidak bisa membuat room — gabung ke room orang lain',
      guestNoLobbyChat:'Tamu tidak bisa chat di lobi — gabung ke room untuk chat', badRoomName:'Nama room mengandung kata terlarang',
      roomLimit:'Room sudah mencapai batas', noSuchRoom:'Room tidak ditemukan', soloOther:'Ini room solo orang lain',
      badPass:'Kata sandi salah', roomFullMax:'Room penuh (maks {n} pemain)', mutedFor:'Kamu dibisukan, tunggu {t}'
    },
    'tr': {
      guestBtn:'Misafir olarak oyna', guestNote:'E-posta gerekmez — bir odaya katıl, kayıt tutulmaz', admin:'Yönetim',
      deadWall:'Duvara çarptın', deadSelf:'Kendini ısırdın', deadOther:'Başka bir yılana çarptın', sysLabel:'Sistem',
      sysJoined:'{name} odaya katıldı', sysLeft:'{name} odadan ayrıldı', sysSpeed:'{name} hızı {ms} ms/adım olarak değiştirdi',
      speedInvalid:'Geçersiz hız', speedOwner:'Hızı sadece oda sahibi değiştirebilir — kendi odanı oluşturabilirsin',
      speedTooFast:'Çok fazla değişiklik, birkaç saniye bekle',
      guestNoCreate:'Misafirler oda oluşturamaz — bir odaya katıl', guestNoCreate2:'Misafirler oda oluşturamaz — başkasının odasına katıl',
      guestNoLobbyChat:'Misafirler lobide sohbet edemez — sohbet için bir odaya katıl', badRoomName:'Oda adı yasak bir kelime içeriyor',
      roomLimit:'Oda sayısı sınıra ulaştı', noSuchRoom:'Oda bulunamadı', soloOther:'Bu başkasının tek kişilik odası',
      badPass:'Şifre yanlış', roomFullMax:'Oda dolu (en fazla {n} oyuncu)', mutedFor:'Susturuldunuz, {t} bekleyin'
    }
  };
  for (var pk in PATCH){
    if (!Object.prototype.hasOwnProperty.call(PATCH, pk)) continue;
    if (!TRANSLATIONS[pk]) TRANSLATIONS[pk] = {};
    for (var pkey in PATCH[pk]) TRANSLATIONS[pk][pkey] = PATCH[pk][pkey];
  }

  // —— 第三批：下载页「自动识别设备」推荐区 ——
  var PATCH3 = {
    'en': { dlSmart:'Detected your device', dlSmartTip:'One click and the right installer starts downloading', dlSmartUnknown:'Couldn’t detect your system — pick a version below', dlFit:'✓ Matches your device' },
    'zh-CN': { dlSmart:'检测到你的设备', dlSmartTip:'点一下，直接下载对应安装包', dlSmartUnknown:'没认出你的系统，从下面挑一个吧', dlFit:'✓ 适合你的设备' },
    'zh-TW': { dlSmart:'偵測到你的裝置', dlSmartTip:'點一下，直接下載對應安裝檔', dlSmartUnknown:'沒認出你的系統，從下面挑一個吧', dlFit:'✓ 適合你的裝置' },
    'ja': { dlSmart:'お使いのデバイスを検出しました', dlSmartTip:'ワンクリックで対応するインストーラーをダウンロード', dlSmartUnknown:'システムを判別できませんでした。下から選んでください', dlFit:'✓ お使いのデバイス対応' },
    'ko': { dlSmart:'기기를 감지했습니다', dlSmartTip:'한 번 클릭하면 맞는 설치 파일이 다운로드됩니다', dlSmartUnknown:'시스템을 인식하지 못했습니다. 아래에서 선택하세요', dlFit:'✓ 내 기기에 맞음' },
    'es': { dlSmart:'Hemos detectado tu dispositivo', dlSmartTip:'Un clic y se descarga el instalador correcto', dlSmartUnknown:'No pudimos detectar tu sistema: elige una versión abajo', dlFit:'✓ Compatible con tu dispositivo' },
    'fr': { dlSmart:'Appareil détecté', dlSmartTip:'Un clic et le bon installateur se télécharge', dlSmartUnknown:'Impossible de détecter ton système — choisis une version ci-dessous', dlFit:'✓ Compatible avec ton appareil' },
    'de': { dlSmart:'Dein Gerät wurde erkannt', dlSmartTip:'Ein Klick und der passende Installer wird heruntergeladen', dlSmartUnknown:'Dein System wurde nicht erkannt – wähle unten eine Version', dlFit:'✓ Passt zu deinem Gerät' },
    'ru': { dlSmart:'Ваше устройство определено', dlSmartTip:'Один клик — и загрузится подходящий установщик', dlSmartUnknown:'Не удалось определить систему — выберите версию ниже', dlFit:'✓ Подходит вашему устройству' },
    'pt-BR': { dlSmart:'Detectamos seu dispositivo', dlSmartTip:'Um clique e o instalador certo começa a baixar', dlSmartUnknown:'Não conseguimos detectar seu sistema — escolha uma versão abaixo', dlFit:'✓ Compatível com seu dispositivo' },
    'pt-PT': { dlSmart:'Detectámos o seu dispositivo', dlSmartTip:'Um clique e o instalador certo começa a transferir', dlSmartUnknown:'Não foi possível detectar o seu sistema — escolha uma versão abaixo', dlFit:'✓ Compatível com o seu dispositivo' },
    'it': { dlSmart:'Dispositivo rilevato', dlSmartTip:'Un clic e scarichi il programma di installazione giusto', dlSmartUnknown:'Non abbiamo riconosciuto il tuo sistema: scegli una versione qui sotto', dlFit:'✓ Adatto al tuo dispositivo' },
    'ar': { dlSmart:'تم اكتشاف جهازك', dlSmartTip:'نقرة واحدة لتنزيل المثبّت المناسب', dlSmartUnknown:'لم نتعرّف على نظامك — اختر إصدارًا من الأسفل', dlFit:'✓ مناسب لجهازك' },
    'vi': { dlSmart:'Đã nhận diện thiết bị của bạn', dlSmartTip:'Một cú nhấp là tải đúng bộ cài', dlSmartUnknown:'Không nhận diện được hệ thống — hãy chọn phiên bản bên dưới', dlFit:'✓ Phù hợp với thiết bị của bạn' },
    'id': { dlSmart:'Perangkat Anda terdeteksi', dlSmartTip:'Satu klik, penginstal yang tepat langsung diunduh', dlSmartUnknown:'Sistem Anda tidak dikenali — pilih versi di bawah', dlFit:'✓ Cocok untuk perangkat Anda' },
    'tr': { dlSmart:'Cihazınız algılandı', dlSmartTip:'Tek tıkla doğru yükleyici indirilir', dlSmartUnknown:'Sisteminiz tanınamadı — aşağıdan bir sürüm seçin', dlFit:'✓ Cihazınıza uygun' }
  };
  for (var rk in PATCH3){
    if (!Object.prototype.hasOwnProperty.call(PATCH3, rk)) continue;
    if (!TRANSLATIONS[rk]) TRANSLATIONS[rk] = {};
    for (var rkey in PATCH3[rk]) TRANSLATIONS[rk][rkey] = PATCH3[rk][rkey];
  }

  // —— 第二批：游客提示条、游客标签、官方徽章、单人房标题 ——
  var PATCH2 = {
    'en': { guestTip:'🎮 Guest mode: no lobby chat · join others’ rooms only · scores not ranked · nothing saved · offline solo available', guestTag:'Guest', offBadge:'✓ Official', soloRoomName:'{name}’s solo room' },
    'zh-CN': { guestTip:'🎮 游客模式：不能在大厅发言 · 只能加入别人的房间 · 成绩不上排行榜 · 不留记录 · 可玩离线单人', guestTag:'游客', offBadge:'✓ 官方', soloRoomName:'{name} 的单人房' },
    'zh-TW': { guestTip:'🎮 遊客模式：不能在大廳發言 · 只能加入別人的房間 · 成績不上排行榜 · 不留紀錄 · 可玩離線單人', guestTag:'遊客', offBadge:'✓ 官方', soloRoomName:'{name} 的單人房' },
    'ja': { guestTip:'🎮 ゲストモード：ロビーでは発言不可 · 他の人のルームに参加のみ · ランキング対象外 · 記録は保存されません · オフラインソロ可', guestTag:'ゲスト', offBadge:'✓ 公式', soloRoomName:'{name} のソロルーム' },
    'ko': { guestTip:'🎮 게스트 모드: 로비 채팅 불가 · 다른 사람 방에만 참가 · 순위 미반영 · 기록 저장 안 됨 · 오프라인 솔로 가능', guestTag:'게스트', offBadge:'✓ 공식', soloRoomName:'{name}의 솔로 방' },
    'es': { guestTip:'🎮 Modo invitado: sin chat en el vestíbulo · solo unirse a salas ajenas · sin ranking · no se guarda nada', guestTag:'Invitado', offBadge:'✓ Oficial', soloRoomName:'Sala individual de {name}' },
    'fr': { guestTip:'🎮 Mode invité : pas de chat dans le hall · rejoins les salles des autres · pas de classement · rien n’est sauvegardé', guestTag:'Invité', offBadge:'✓ Officiel', soloRoomName:'Salle solo de {name}' },
    'de': { guestTip:'🎮 Gastmodus: kein Lobby-Chat · nur fremden Räumen beitreten · kein Ranking · nichts wird gespeichert', guestTag:'Gast', offBadge:'✓ Offiziell', soloRoomName:'Solo-Raum von {name}' },
    'ru': { guestTip:'🎮 Режим гостя: нельзя писать в лобби · только вход в чужие комнаты · без рейтинга · ничего не сохраняется', guestTag:'Гость', offBadge:'✓ Официальный', soloRoomName:'Одиночная комната {name}' },
    'pt-BR': { guestTip:'🎮 Modo convidado: sem chat no lobby · só entrar em salas de outros · sem ranking · nada é salvo', guestTag:'Convidado', offBadge:'✓ Oficial', soloRoomName:'Sala solo de {name}' },
    'pt-PT': { guestTip:'🎮 Modo convidado: sem chat no lobby · só entrar em salas de outros · sem classificação · nada é guardado', guestTag:'Convidado', offBadge:'✓ Oficial', soloRoomName:'Sala individual de {name}' },
    'it': { guestTip:'🎮 Modalità ospite: niente chat nella lobby · solo stanze altrui · nessuna classifica · niente viene salvato', guestTag:'Ospite', offBadge:'✓ Ufficiale', soloRoomName:'Stanza solitaria di {name}' },
    'ar': { guestTip:'🎮 وضع الضيف: لا دردشة في الردهة · الانضمام إلى غرف الآخرين فقط · بدون ترتيب · لا يتم حفظ أي شيء', guestTag:'ضيف', offBadge:'✓ رسمي', soloRoomName:'غرفة {name} الفردية' },
    'vi': { guestTip:'🎮 Chế độ khách: không chat ở sảnh · chỉ vào phòng người khác · không xếp hạng · không lưu gì', guestTag:'Khách', offBadge:'✓ Chính thức', soloRoomName:'Phòng chơi đơn của {name}' },
    'id': { guestTip:'🎮 Mode tamu: tidak bisa chat di lobi · hanya bergabung ke room orang lain · tidak masuk peringkat · tidak ada yang disimpan', guestTag:'Tamu', offBadge:'✓ Resmi', soloRoomName:'Room solo {name}' },
    'tr': { guestTip:'🎮 Misafir modu: lobide sohbet yok · sadece başkalarının odalarına katıl · sıralamaya girmez · hiçbir şey kaydedilmez', guestTag:'Misafir', offBadge:'✓ Resmî', soloRoomName:'{name} kişisel odası' }
  };
  for (var qk in PATCH2){
    if (!Object.prototype.hasOwnProperty.call(PATCH2, qk)) continue;
    if (!TRANSLATIONS[qk]) TRANSLATIONS[qk] = {};
    for (var qkey in PATCH2[qk]) TRANSLATIONS[qk][qkey] = PATCH2[qk][qkey];
  }

  // —— 第三批：设置面板（默认速度 / 主题 / 改名）——
  var PATCH3 = {
    'en': { settings:'⚙️ Settings', defaultSpeed:'Default speed', theme:'Theme', themeDark:'Dark', themeLight:'Light', accountName:'Account name', namePh:'New username', nameTip:'Rankings and friends will follow the new name', saveName:'Rename', nameEmpty:'Type a new name first', nameSame:'That is already your name', saving:'Saving…', nameOk:'Name changed, reloading…', netErr:'Network error, try again' },
    'zh-CN': { settings:'⚙️ 设置', defaultSpeed:'默认速度', theme:'界面主题', themeDark:'深色', themeLight:'浅色', accountName:'账号名字', namePh:'新用户名', nameTip:'改名后排行榜、好友关系都会跟着变', saveName:'改名', nameEmpty:'先输入新名字', nameSame:'这就是现在的名字', saving:'保存中…', nameOk:'改名成功，正在刷新…', netErr:'网络出错，再试一次' },
    'zh-TW': { settings:'⚙️ 設定', defaultSpeed:'預設速度', theme:'介面主題', themeDark:'深色', themeLight:'淺色', accountName:'帳號名稱', namePh:'新使用者名稱', nameTip:'改名後排行榜、好友關係都會跟著變', saveName:'改名', nameEmpty:'先輸入新名字', nameSame:'這就是現在的名字', saving:'儲存中…', nameOk:'改名成功，正在重新整理…', netErr:'網路出錯，再試一次' },
    'ja': { settings:'⚙️ 設定', defaultSpeed:'デフォルト速度', theme:'テーマ', themeDark:'ダーク', themeLight:'ライト', accountName:'アカウント名', namePh:'新しいユーザー名', nameTip:'ランキングとフレンドも新しい名前に変わります', saveName:'名前を変更', nameEmpty:'新しい名前を入力してください', nameSame:'それは今の名前です', saving:'保存中…', nameOk:'変更しました。再読み込み中…', netErr:'通信エラー。もう一度お試しください' },
    'ko': { settings:'⚙️ 설정', defaultSpeed:'기본 속도', theme:'테마', themeDark:'어두운', themeLight:'밝은', accountName:'계정 이름', namePh:'새 사용자 이름', nameTip:'이름을 바꾸면 순위와 친구 목록도 함께 바뀝니다', saveName:'이름 변경', nameEmpty:'새 이름을 먼저 입력하세요', nameSame:'지금과 같은 이름입니다', saving:'저장 중…', nameOk:'변경 완료, 새로고침 중…', netErr:'네트워크 오류, 다시 시도하세요' },
    'es': { settings:'⚙️ Ajustes', defaultSpeed:'Velocidad predeterminada', theme:'Tema', themeDark:'Oscuro', themeLight:'Claro', accountName:'Nombre de la cuenta', namePh:'Nuevo usuario', nameTip:'Las clasificaciones y amigos seguirán el nuevo nombre', saveName:'Cambiar', nameEmpty:'Escribe un nombre nuevo', nameSame:'Ese ya es tu nombre', saving:'Guardando…', nameOk:'Nombre cambiado, recargando…', netErr:'Error de red, inténtalo otra vez' },
    'fr': { settings:'⚙️ Réglages', defaultSpeed:'Vitesse par défaut', theme:'Thème', themeDark:'Sombre', themeLight:'Clair', accountName:'Nom du compte', namePh:'Nouveau pseudo', nameTip:'Le classement et les amis suivront le nouveau nom', saveName:'Renommer', nameEmpty:'Saisis d’abord un nouveau nom', nameSame:'C’est déjà ton nom', saving:'Enregistrement…', nameOk:'Nom changé, rechargement…', netErr:'Erreur réseau, réessaie' },
    'de': { settings:'⚙️ Einstellungen', defaultSpeed:'Standardgeschwindigkeit', theme:'Design', themeDark:'Dunkel', themeLight:'Hell', accountName:'Kontoname', namePh:'Neuer Benutzername', nameTip:'Rangliste und Freunde übernehmen den neuen Namen', saveName:'Umbenennen', nameEmpty:'Gib zuerst einen neuen Namen ein', nameSame:'Das ist bereits dein Name', saving:'Speichern…', nameOk:'Name geändert, wird neu geladen…', netErr:'Netzwerkfehler, bitte erneut versuchen' },
    'ru': { settings:'⚙️ Настройки', defaultSpeed:'Скорость по умолчанию', theme:'Тема', themeDark:'Тёмная', themeLight:'Светлая', accountName:'Имя аккаунта', namePh:'Новое имя', nameTip:'Рейтинг и друзья перейдут на новое имя', saveName:'Переименовать', nameEmpty:'Сначала введите новое имя', nameSame:'Это ваше текущее имя', saving:'Сохранение…', nameOk:'Имя изменено, перезагрузка…', netErr:'Ошибка сети, попробуйте снова' },
    'pt-BR': { settings:'⚙️ Configurações', defaultSpeed:'Velocidade padrão', theme:'Tema', themeDark:'Escuro', themeLight:'Claro', accountName:'Nome da conta', namePh:'Novo nome de usuário', nameTip:'Ranking e amigos passam a usar o novo nome', saveName:'Renomear', nameEmpty:'Digite um novo nome primeiro', nameSame:'Esse já é o seu nome', saving:'Salvando…', nameOk:'Nome alterado, recarregando…', netErr:'Erro de rede, tente de novo' },
    'pt-PT': { settings:'⚙️ Definições', defaultSpeed:'Velocidade predefinida', theme:'Tema', themeDark:'Escuro', themeLight:'Claro', accountName:'Nome da conta', namePh:'Novo nome de utilizador', nameTip:'A classificação e os amigos passam a usar o novo nome', saveName:'Mudar o nome', nameEmpty:'Escreve primeiro um novo nome', nameSame:'Esse já é o teu nome', saving:'A guardar…', nameOk:'Nome alterado, a recarregar…', netErr:'Erro de rede, tenta outra vez' },
    'it': { settings:'⚙️ Impostazioni', defaultSpeed:'Velocità predefinita', theme:'Tema', themeDark:'Scuro', themeLight:'Chiaro', accountName:'Nome account', namePh:'Nuovo nome utente', nameTip:'Classifica e amici seguiranno il nuovo nome', saveName:'Rinomina', nameEmpty:'Inserisci prima un nuovo nome', nameSame:'È già il tuo nome', saving:'Salvataggio…', nameOk:'Nome cambiato, ricarico…', netErr:'Errore di rete, riprova' },
    'ar': { settings:'⚙️ الإعدادات', defaultSpeed:'السرعة الافتراضية', theme:'المظهر', themeDark:'داكن', themeLight:'فاتح', accountName:'اسم الحساب', namePh:'اسم مستخدم جديد', nameTip:'سيتبع الترتيب والأصدقاء الاسم الجديد', saveName:'تغيير الاسم', nameEmpty:'اكتب اسمًا جديدًا أولًا', nameSame:'هذا اسمك الحالي', saving:'جارٍ الحفظ…', nameOk:'تم تغيير الاسم، جارٍ التحديث…', netErr:'خطأ في الشبكة، حاول مرة أخرى' },
    'vi': { settings:'⚙️ Cài đặt', defaultSpeed:'Tốc độ mặc định', theme:'Giao diện', themeDark:'Tối', themeLight:'Sáng', accountName:'Tên tài khoản', namePh:'Tên người dùng mới', nameTip:'Bảng xếp hạng và bạn bè sẽ dùng tên mới', saveName:'Đổi tên', nameEmpty:'Hãy nhập tên mới trước', nameSame:'Đó đã là tên của bạn', saving:'Đang lưu…', nameOk:'Đã đổi tên, đang tải lại…', netErr:'Lỗi mạng, thử lại nhé' },
    'id': { settings:'⚙️ Pengaturan', defaultSpeed:'Kecepatan bawaan', theme:'Tema', themeDark:'Gelap', themeLight:'Terang', accountName:'Nama akun', namePh:'Nama pengguna baru', nameTip:'Peringkat dan teman akan mengikuti nama baru', saveName:'Ganti nama', nameEmpty:'Isi nama baru dulu', nameSame:'Itu sudah namamu', saving:'Menyimpan…', nameOk:'Nama diubah, memuat ulang…', netErr:'Kesalahan jaringan, coba lagi' },
    'tr': { settings:'⚙️ Ayarlar', defaultSpeed:'Varsayılan hız', theme:'Tema', themeDark:'Koyu', themeLight:'Açık', accountName:'Hesap adı', namePh:'Yeni kullanıcı adı', nameTip:'Sıralama ve arkadaşlar yeni adı izler', saveName:'Adı değiştir', nameEmpty:'Önce yeni bir ad yaz', nameSame:'Bu zaten mevcut adın', saving:'Kaydediliyor…', nameOk:'Ad değişti, yenileniyor…', netErr:'Ağ hatası, tekrar dene' }
  };
  for (var sk in PATCH3){
    if (!Object.prototype.hasOwnProperty.call(PATCH3, sk)) continue;
    if (!TRANSLATIONS[sk]) TRANSLATIONS[sk] = {};
    for (var skey in PATCH3[sk]) TRANSLATIONS[sk][skey] = PATCH3[sk][skey];
  }

  // —— 第四批：注册时的服务条款勾选 ——
  var PATCH4 = {
    'en': { agreePrefix:'I have read and agree to the ', termsLink:'Terms of Service', privacyLink:'Privacy Policy', andWord:' and ', agreeSuffix:'', errAgree:'Please agree to the Terms of Service and Privacy Policy' },
    'zh-CN': { agreePrefix:'我已阅读并同意', termsLink:'《服务条款》', privacyLink:'《隐私政策》', andWord:'和', agreeSuffix:'', errAgree:'请先勾选同意服务条款和隐私政策' },
    'zh-TW': { agreePrefix:'我已閱讀並同意', termsLink:'《服務條款》', privacyLink:'《隱私政策》', andWord:'和', agreeSuffix:'', errAgree:'請先勾選同意服務條款與隱私政策' },
    'ja': { agreePrefix:' ', termsLink:'利用規約', privacyLink:'プライバシーポリシー', andWord:'と', agreeSuffix:'に同意します', errAgree:'利用規約とプライバシーポリシーに同意してください' },
    'ko': { agreePrefix:' ', termsLink:'서비스 약관', privacyLink:'개인정보 처리방침', andWord:' 및 ', agreeSuffix:'에 동의합니다', errAgree:'서비스 약관과 개인정보 처리방침에 동의해 주세요' },
    'es': { agreePrefix:'He leído y acepto los ', termsLink:'Términos del servicio', privacyLink:'Política de privacidad', andWord:' y la ', agreeSuffix:'', errAgree:'Debes aceptar los Términos del servicio y la Política de privacidad' },
    'fr': { agreePrefix:'J’ai lu et j’accepte les ', termsLink:'Conditions d’utilisation', privacyLink:'Politique de confidentialité', andWord:' et la ', agreeSuffix:'', errAgree:'Veuillez accepter les Conditions d’utilisation et la Politique de confidentialité' },
    'de': { agreePrefix:'Ich habe die ', termsLink:'Nutzungsbedingungen', privacyLink:'Datenschutzerklärung', andWord:' und die ', agreeSuffix:' gelesen und stimme zu', errAgree:'Bitte stimme den Nutzungsbedingungen und der Datenschutzerklärung zu' },
    'ru': { agreePrefix:'Я прочитал и согласен с ', termsLink:'Условиями использования', privacyLink:'Политикой конфиденциальности', andWord:' и ', agreeSuffix:'', errAgree:'Сначала примите Условия использования и Политику конфиденциальности' },
    'pt-BR': { agreePrefix:'Li e aceito os ', termsLink:'Termos de Serviço', privacyLink:'Política de Privacidade', andWord:' e a ', agreeSuffix:'', errAgree:'Aceite os Termos de Serviço e a Política de Privacidade' },
    'pt-PT': { agreePrefix:'Li e aceito os ', termsLink:'Termos de Serviço', privacyLink:'Política de Privacidade', andWord:' e a ', agreeSuffix:'', errAgree:'Aceita os Termos de Serviço e a Política de Privacidade' },
    'it': { agreePrefix:'Ho letto e accetto i ', termsLink:'Termini di servizio', privacyLink:'Informativa sulla privacy', andWord:' e la ', agreeSuffix:'', errAgree:'Accetta i Termini di servizio e l’Informativa sulla privacy' },
    'ar': { agreePrefix:'أوافق على ', termsLink:'شروط الخدمة', privacyLink:'سياسة الخصوصية', andWord:' و', agreeSuffix:'', errAgree:'يجب الموافقة على شروط الخدمة وسياسة الخصوصية' },
    'vi': { agreePrefix:'Tôi đã đọc và đồng ý với ', termsLink:'Điều khoản dịch vụ', privacyLink:'Chính sách quyền riêng tư', andWord:' và ', agreeSuffix:'', errAgree:'Hãy đồng ý với Điều khoản dịch vụ và Chính sách quyền riêng tư' },
    'id': { agreePrefix:'Saya telah membaca dan menyetujui ', termsLink:'Ketentuan Layanan', privacyLink:'Kebijakan Privasi', andWord:' dan ', agreeSuffix:'', errAgree:'Setujui Ketentuan Layanan dan Kebijakan Privasi' },
    'tr': { agreePrefix:'Okudum ve kabul ediyorum: ', termsLink:'Hizmet Şartları', privacyLink:'Gizlilik Politikası', andWord:' ve ', agreeSuffix:'', errAgree:'Hizmet Şartları ve Gizlilik Politikası’nı kabul edin' }
  };
  for (var tk in PATCH4){
    if (!Object.prototype.hasOwnProperty.call(PATCH4, tk)) continue;
    if (!TRANSLATIONS[tk]) TRANSLATIONS[tk] = {};
    for (var tkey in PATCH4[tk]) TRANSLATIONS[tk][tkey] = PATCH4[tk][tkey];
  }

  // —— 第五批：设置里的「邮箱验证码重置密码」——
  var PATCH5 = {
    'en': { resetTitle:'Reset password', resetHint:'A 6-digit code will be sent to the email you registered with', resetSend:'Send code', resetConfirm:'Reset', newPassPh:'New password (4-32)', resetSent:'Code sent', resetOk:'Password updated', resetFail:'Something went wrong, please try again', errPassLen:'Password must be 4-32 characters' },
    'zh-CN': { resetTitle:'重置密码', resetHint:'验证码会发到你注册时填的邮箱', resetSend:'发送验证码', resetConfirm:'确认重置', newPassPh:'新密码（4-32 位）', resetSent:'验证码已发送', resetOk:'密码已重置', resetFail:'操作失败，请稍后再试', errPassLen:'新密码要 4-32 位' },
    'zh-TW': { resetTitle:'重設密碼', resetHint:'驗證碼會寄到你註冊時填的信箱', resetSend:'發送驗證碼', resetConfirm:'確認重設', newPassPh:'新密碼（4-32 位）', resetSent:'驗證碼已寄出', resetOk:'密碼已重設', resetFail:'操作失敗，請稍後再試', errPassLen:'新密碼要 4-32 位' },
    'ja': { resetTitle:'パスワードを再設定', resetHint:'登録したメールアドレスに6桁のコードを送ります', resetSend:'コードを送信', resetConfirm:'再設定', newPassPh:'新しいパスワード（4〜32文字）', resetSent:'コードを送信しました', resetOk:'パスワードを変更しました', resetFail:'失敗しました。もう一度お試しください', errPassLen:'パスワードは4〜32文字にしてください' },
    'ko': { resetTitle:'비밀번호 재설정', resetHint:'가입한 이메일로 6자리 코드를 보냅니다', resetSend:'코드 보내기', resetConfirm:'재설정', newPassPh:'새 비밀번호 (4~32자)', resetSent:'코드를 보냈습니다', resetOk:'비밀번호가 변경되었습니다', resetFail:'실패했습니다. 다시 시도해 주세요', errPassLen:'비밀번호는 4~32자여야 합니다' },
    'es': { resetTitle:'Restablecer contraseña', resetHint:'Enviaremos un código de 6 dígitos al correo con el que te registraste', resetSend:'Enviar código', resetConfirm:'Restablecer', newPassPh:'Nueva contraseña (4-32)', resetSent:'Código enviado', resetOk:'Contraseña actualizada', resetFail:'Algo salió mal, inténtalo de nuevo', errPassLen:'La contraseña debe tener 4-32 caracteres' },
    'fr': { resetTitle:'Réinitialiser le mot de passe', resetHint:'Un code à 6 chiffres sera envoyé à l’e-mail utilisé lors de l’inscription', resetSend:'Envoyer le code', resetConfirm:'Réinitialiser', newPassPh:'Nouveau mot de passe (4-32)', resetSent:'Code envoyé', resetOk:'Mot de passe mis à jour', resetFail:'Une erreur est survenue, réessayez', errPassLen:'Le mot de passe doit contenir 4 à 32 caractères' },
    'de': { resetTitle:'Passwort zurücksetzen', resetHint:'Ein 6-stelliger Code wird an deine registrierte E-Mail gesendet', resetSend:'Code senden', resetConfirm:'Zurücksetzen', newPassPh:'Neues Passwort (4-32)', resetSent:'Code gesendet', resetOk:'Passwort geändert', resetFail:'Etwas ist schiefgelaufen, bitte erneut versuchen', errPassLen:'Das Passwort muss 4-32 Zeichen haben' },
    'ru': { resetTitle:'Сбросить пароль', resetHint:'Код из 6 цифр придёт на почту, указанную при регистрации', resetSend:'Отправить код', resetConfirm:'Сбросить', newPassPh:'Новый пароль (4–32)', resetSent:'Код отправлен', resetOk:'Пароль изменён', resetFail:'Что-то пошло не так, попробуйте ещё раз', errPassLen:'Пароль должен быть от 4 до 32 символов' },
    'pt-BR': { resetTitle:'Redefinir senha', resetHint:'Um código de 6 dígitos será enviado para o e-mail cadastrado', resetSend:'Enviar código', resetConfirm:'Redefinir', newPassPh:'Nova senha (4-32)', resetSent:'Código enviado', resetOk:'Senha atualizada', resetFail:'Algo deu errado, tente novamente', errPassLen:'A senha deve ter de 4 a 32 caracteres' },
    'pt-PT': { resetTitle:'Repor palavra-passe', resetHint:'Um código de 6 dígitos será enviado para o e-mail de registo', resetSend:'Enviar código', resetConfirm:'Repor', newPassPh:'Nova palavra-passe (4-32)', resetSent:'Código enviado', resetOk:'Palavra-passe atualizada', resetFail:'Algo correu mal, tente novamente', errPassLen:'A palavra-passe deve ter 4 a 32 caracteres' },
    'it': { resetTitle:'Reimposta password', resetHint:'Un codice di 6 cifre verrà inviato all’email di registrazione', resetSend:'Invia codice', resetConfirm:'Reimposta', newPassPh:'Nuova password (4-32)', resetSent:'Codice inviato', resetOk:'Password aggiornata', resetFail:'Qualcosa è andato storto, riprova', errPassLen:'La password deve avere 4-32 caratteri' },
    'ar': { resetTitle:'إعادة تعيين كلمة المرور', resetHint:'سيُرسل رمز من 6 أرقام إلى البريد الذي سجلت به', resetSend:'إرسال الرمز', resetConfirm:'تأكيد', newPassPh:'كلمة مرور جديدة (4-32)', resetSent:'تم إرسال الرمز', resetOk:'تم تحديث كلمة المرور', resetFail:'حدث خطأ، حاول مرة أخرى', errPassLen:'يجب أن تكون كلمة المرور من 4 إلى 32 حرفًا' },
    'vi': { resetTitle:'Đặt lại mật khẩu', resetHint:'Mã 6 số sẽ được gửi tới email bạn đã đăng ký', resetSend:'Gửi mã', resetConfirm:'Đặt lại', newPassPh:'Mật khẩu mới (4-32)', resetSent:'Đã gửi mã', resetOk:'Đã cập nhật mật khẩu', resetFail:'Có lỗi xảy ra, vui lòng thử lại', errPassLen:'Mật khẩu phải từ 4 đến 32 ký tự' },
    'id': { resetTitle:'Atur ulang sandi', resetHint:'Kode 6 digit akan dikirim ke email saat mendaftar', resetSend:'Kirim kode', resetConfirm:'Atur ulang', newPassPh:'Sandi baru (4-32)', resetSent:'Kode terkirim', resetOk:'Sandi diperbarui', resetFail:'Terjadi kesalahan, coba lagi', errPassLen:'Sandi harus 4-32 karakter' },
    'tr': { resetTitle:'Şifreyi sıfırla', resetHint:'6 haneli kod kayıt olurken verdiğin e-postaya gönderilecek', resetSend:'Kod gönder', resetConfirm:'Sıfırla', newPassPh:'Yeni şifre (4-32)', resetSent:'Kod gönderildi', resetOk:'Şifre güncellendi', resetFail:'Bir hata oluştu, tekrar deneyin', errPassLen:'Şifre 4-32 karakter olmalı' }
  };
  for (var rk in PATCH5){
    if (!Object.prototype.hasOwnProperty.call(PATCH5, rk)) continue;
    if (!TRANSLATIONS[rk]) TRANSLATIONS[rk] = {};
    for (var rkey in PATCH5[rk]) TRANSLATIONS[rk][rkey] = PATCH5[rk][rkey];
  }


  function supported(code){
    if (!code) return false;
    for (var i = 0; i < LANG_LIST.length; i++) if (LANG_LIST[i].code === code) return true;
    return false;
  }

  function detect(){
    // 地址里带语言前缀就直接用它：/zh-CN/play/home
    try {
      var seg = String((location.pathname.match(/^\/([^\/]+)(?:\/|$)/) || [])[1] || '');
      if (seg){
        var low = seg.toLowerCase();
        if (low === 'en-gb' || low === 'en-uk') return 'en-GB';
        if (low.indexOf('en-') === 0 && low !== 'en-gb') return 'en';
        for (var k = 0; k < LANG_LIST.length; k++){
          if (LANG_LIST[k].code.toLowerCase() === low) return LANG_LIST[k].code;
        }
        // en-US / en-UK / en-GB 这类地区写法，先回退到主语言
        var prim = low.split('-')[0];
        for (var k2 = 0; k2 < LANG_LIST.length; k2++){
          if (LANG_LIST[k2].code.toLowerCase() === prim) return LANG_LIST[k2].code;
        }
      }
    } catch (e) {}
    try {
      var saved = localStorage.getItem('snakeLang');
      if (saved && supported(saved)) return saved;
    } catch (e) {}
    var nav = '';
    try {
      nav = (navigator.languages && navigator.languages[0]) || navigator.language || navigator.userLanguage || '';
    } catch (e) {}
    nav = String(nav || '').toLowerCase();
    if (!nav) return 'en';
    // 完全匹配
    for (var i = 0; i < LANG_LIST.length; i++){
      if (LANG_LIST[i].code.toLowerCase() === nav) return LANG_LIST[i].code;
    }
    if (nav === 'zh-tw' || nav === 'zh-hk' || nav === 'zh-mo' || nav === 'zh-hant') return 'zh-TW';
    var p = nav.split('-')[0];
    if (p === 'zh') return 'zh-CN';       // 中文浏览器默认简体
    if (p === 'pt') return 'pt-PT';
    if (p === 'no') return 'nb';
    var pref = { nb:'nb', nn:'nn' };
    if (pref[p]) return pref[p];
    for (var j = 0; j < LANG_LIST.length; j++){
      if (LANG_LIST[j].code.toLowerCase().split('-')[0] === p) return LANG_LIST[j].code;
    }
    return 'en';
  }

  function syncSelect(){
    // 一个页面可能有多个语言下拉（登录页一个、设置里一个），全部同步
    var list = document.querySelectorAll('select.lang-sel');
    for (var i = 0; i < list.length; i++){
      if (list[i].value === CURRENT) continue;
      var has = false;
      for (var j = 0; j < list[i].options.length; j++){
        if (list[i].options[j].value === CURRENT){ has = true; break; }
      }
      // 页面把选项写死时可能缺某些语言（比如 English (UK)），补一个
      if (!has){
        var o = document.createElement('option');
        o.value = CURRENT;
        o.textContent = nameOf(CURRENT);
        list[i].appendChild(o);
      }
      list[i].value = CURRENT;
    }
  }

  function nameOf(code){
    for (var i = 0; i < LANG_LIST.length; i++) if (LANG_LIST[i].code === code) return LANG_LIST[i].name;
    return code;
  }

  function setLang(code){
    if (!supported(code)){
      // pt-BR 之外的葡萄牙语变体归到 pt-PT
      code = 'en';
    }
    CURRENT = code;
    var el = document.documentElement;
    el.lang = code;
    el.dir = RTL[code.split('-')[0]] ? 'rtl' : 'ltr';
    try { localStorage.setItem('snakeLang', code); } catch (e) {}
    autoLoad();
    syncSelect();
    return CURRENT;
  }

  function getLang(){ return CURRENT; }

  // —— 大模型兜底翻译：词典里没有的 key，界面显示英文的同时后台批量翻一次 ——
  var AUTO_OK = false;      // 当前语言不是英文时才启用
  var AUTO_CACHE = {};      // key -> 本语言译文
  var AUTO_TODO = {};       // key -> 英文原文，等着送翻译
  var AUTO_TIMER = null;
  var AUTO_MAX = 400;       // 本地缓存上限，超了丢一半，避免 localStorage 撑爆

  function autoLoad(){
    AUTO_CACHE = {}; AUTO_TODO = {}; AUTO_OK = false;
    if (!CURRENT || CURRENT === 'en' || CURRENT === 'en-GB') return;
    if (typeof fetch !== 'function') return;
    try { if (localStorage.getItem('snakeAutoTr') === '0') return; } catch (e) {}
    AUTO_OK = true;
    try {
      var raw = localStorage.getItem('snakeTr:' + CURRENT);
      var o = raw ? JSON.parse(raw) : null;
      if (o && typeof o === 'object') AUTO_CACHE = o;
    } catch (e) { AUTO_CACHE = {}; }
  }

  function autoSave(){
    try {
      var keys = Object.keys(AUTO_CACHE);
      if (keys.length > AUTO_MAX){
        for (var i = 0; i < keys.length - AUTO_MAX; i++) delete AUTO_CACHE[keys[i]];
      }
      localStorage.setItem('snakeTr:' + CURRENT, JSON.stringify(AUTO_CACHE));
    } catch (e) {}
  }

  function autoQueue(key, src){
    if (!AUTO_OK || !src) return;
    if (AUTO_CACHE[key] != null) return;
    if (!/[A-Za-z\u4e00-\u9fff]/.test(src)) return;   // 纯符号/数字不用翻
    if (AUTO_TODO[key]) return;
    AUTO_TODO[key] = String(src).slice(0, 600);
    clearTimeout(AUTO_TIMER);
    AUTO_TIMER = setTimeout(autoFlush, 400);
  }

  function autoFlush(){
    if (!AUTO_OK) return;
    var keys = Object.keys(AUTO_TODO);
    if (!keys.length) return;
    var batch = keys.slice(0, 60);
    var items = batch.map(function(k){ return { k: k, text: AUTO_TODO[k] }; });
    for (var i = 0; i < batch.length; i++) delete AUTO_TODO[batch[i]];
    var to = CURRENT;
    try {
      fetch('/api/translate/batch', {
        method: 'POST', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: to, items: items })
      }).then(function(r){ return r.json(); }).then(function(j){
        if (!j || !j.ok || !j.items || CURRENT !== to) return;
        var got = 0;
        for (var k in j.items){
          if (j.items[k]){ AUTO_CACHE[k] = j.items[k]; got++; }
        }
        if (!got) return;
        autoSave();
        applyI18n(document);
        try { window.dispatchEvent(new CustomEvent('snakeautotr', { detail:{ lang: CURRENT } })); } catch (e) {}
      }).catch(function(){});
    } catch (e) {}
    if (Object.keys(AUTO_TODO).length){
      clearTimeout(AUTO_TIMER);
      AUTO_TIMER = setTimeout(autoFlush, 900);
    }
  }

  function t(key, vars){
    var dict = TRANSLATIONS[CURRENT] || {};
    var s = dict[key];
    var missing = (s == null || s === '');
    var enSrc = (TRANSLATIONS.en || {})[key];
    // 小语种词典里大量条目是直接照抄英文的，这种也算没翻，交给大模型
    if (!missing && AUTO_OK && enSrc && typeof s === 'string' && s === enSrc) missing = true;
    if (missing && AUTO_OK && AUTO_CACHE[key] != null) s = AUTO_CACHE[key];
    if (s == null || s === '' || (missing && s === enSrc && AUTO_CACHE[key] == null)) s = enSrc;
    if (s == null) s = key;
    if (missing && AUTO_OK) autoQueue(key, enSrc || '');
    if (vars && typeof s === 'string'){
      s = s.replace(/\{(\w+)\}/g, function(m, k){
        return vars[k] != null ? String(vars[k]) : m;
      });
    }
    return s;
  }

  // 补丁 1.6：下载中心的「浏览器扩展」一节（其余语种回落英文）
  var EXT_PATCH = {
    dlSecExt: { 'zh-CN':'🧩 浏览器扩展 / 浮窗', 'zh-TW':'🧩 瀏覽器擴充功能 / 浮窗', 'en':'🧩 Browser extensions' },
    dlExtName: { 'zh-CN':'🐍 浮窗扩展', 'zh-TW':'🐍 浮窗擴充功能', 'en':'🐍 Floating-window extension' },
    dlExtMeta: {
      'zh-CN':'任意网页右下角浮个小窗玩 · Chrome / Edge / Opera / Firefox / Safari 通用 · 自动识别浏览器',
      'zh-TW':'任意網頁右下角浮個小窗玩 · Chrome / Edge / Opera / Firefox / Safari 通用 · 自動識別瀏覽器',
      'en':'Play in a corner window on any page · Chrome / Edge / Opera / Firefox / Safari · detects your browser'
    },
    dlExtGo: { 'zh-CN':'按我的浏览器下载', 'zh-TW':'依我的瀏覽器下載', 'en':'Download for my browser' },
    dlExtAll: { 'zh-CN':'看全部五个版本', 'zh-TW':'看全部五個版本', 'en':'See all five builds' }
  };
  (function () {
    for (var k in EXT_PATCH) {
      if (!Object.prototype.hasOwnProperty.call(EXT_PATCH, k)) continue;
      for (var lk in TRANSLATIONS) {
        if (!Object.prototype.hasOwnProperty.call(TRANSLATIONS, lk)) continue;
        TRANSLATIONS[lk][k] = EXT_PATCH[k][lk] || EXT_PATCH[k].en;
      }
    }
  })();

  // 补丁 1.9：论坛（其他语种一律回落英文）
  var FORUM_PATCH = {
    forumTitle:      { 'zh-CN':'论坛', 'zh-TW':'論壇', 'en':'Forum' },
    forumBack:       { 'zh-CN':'← 回大厅', 'zh-TW':'← 回大廳', 'en':'← Lobby' },
    forumSearchPh:   { 'zh-CN':'搜标题或内容…', 'zh-TW':'搜標題或內容…', 'en':'Search titles and posts…' },
    forumSortLast:   { 'zh-CN':'最新回复', 'zh-TW':'最新回覆', 'en':'Latest reply' },
    forumSortHot:    { 'zh-CN':'最热', 'zh-TW':'最熱', 'en':'Hottest' },
    forumSortNew:    { 'zh-CN':'最新发布', 'zh-TW':'最新發布', 'en':'Newest' },
    forumNewBtn:     { 'zh-CN':'✍️ 发帖', 'zh-TW':'✍️ 發文', 'en':'✍️ New post' },
    forumEmpty:      { 'zh-CN':'这里还没有帖子，来发第一个吧', 'zh-TW':'這裡還沒有文章，來發第一篇吧', 'en':'No posts yet — write the first one' },
    forumPinned:     { 'zh-CN':'置顶', 'zh-TW':'置頂', 'en':'Pinned' },
    forumLocked:     { 'zh-CN':'已锁定', 'zh-TW':'已鎖定', 'en':'Locked' },
    forumLikeBtn:    { 'zh-CN':'赞', 'zh-TW':'讚', 'en':'Like' },
    forumDelBtn:     { 'zh-CN':'删除', 'zh-TW':'刪除', 'en':'Delete' },
    forumDelAsk:     { 'zh-CN':'确定删除？删了就找不回来了', 'zh-TW':'確定刪除？刪了就找不回來了', 'en':'Delete it? This cannot be undone.' },
    forumDeleted:    { 'zh-CN':'删掉了', 'zh-TW':'刪掉了', 'en':'Deleted' },
    forumPosted:     { 'zh-CN':'发出去了', 'zh-TW':'發出去了', 'en':'Posted' },
    forumReplyPh:    { 'zh-CN':'写回复…', 'zh-TW':'寫回覆…', 'en':'Write a reply…' },
    forumReplyBtn:   { 'zh-CN':'回复', 'zh-TW':'回覆', 'en':'Reply' },
    forumLoginTip:   { 'zh-CN':'登录后才能发言，游客只能看', 'zh-TW':'登入後才能發言，遊客只能看', 'en':'Log in to post — guests can only read' },
    forumGuestTip:   { 'zh-CN':'游客只能看，注册一个账号就能发帖', 'zh-TW':'遊客只能看，註冊一個帳號就能發文', 'en':'Guests can only read. Register an account to post.' },
    forumMuted:      { 'zh-CN':'你正在禁言中，暂时不能发言', 'zh-TW':'你正在禁言中，暫時不能發言', 'en':'You are muted right now' },
    forumNewTitle:   { 'zh-CN':'标题（最多 80 字）', 'zh-TW':'標題（最多 80 字）', 'en':'Title (up to 80 characters)' },
    forumNewBody:    { 'zh-CN':'想说什么就写吧，最多 5000 字', 'zh-TW':'想說什麼就寫吧，最多 5000 字', 'en':'Say what you want — up to 5000 characters' },
    forumCancel:     { 'zh-CN':'取消', 'zh-TW':'取消', 'en':'Cancel' },
    forumPublish:    { 'zh-CN':'发布', 'zh-TW':'發布', 'en':'Publish' },
    forumTitleShort: { 'zh-CN':'标题不能是空的', 'zh-TW':'標題不能是空的', 'en':'Title cannot be empty' },
    forumBodyEmpty:  { 'zh-CN':'写点内容再发', 'zh-TW':'寫點內容再發', 'en':'Write something first' },
    forumRepliesUnit:{ 'zh-CN':' 回复', 'zh-TW':' 回覆', 'en':' replies' },
    forumLikesUnit:  { 'zh-CN':' 赞', 'zh-TW':' 讚', 'en':' likes' },
    forumViews:      { 'zh-CN':'{n} 看过', 'zh-TW':'{n} 看過', 'en':'{n} views' },
    forumFloor:      { 'zh-CN':'{n} 楼', 'zh-TW':'{n} 樓', 'en':'#{n}' },
    forumOP:         { 'zh-CN':'楼主', 'zh-TW':'樓主', 'en':'OP' },
    forumNoReply:    { 'zh-CN':'还没人回，来抢第一个', 'zh-TW':'還沒人回，來搶第一個', 'en':'No replies yet — be the first' },
    forumTotal:      { 'zh-CN':'共 {n} 帖', 'zh-TW':'共 {n} 篇', 'en':'{n} posts' },
    forumPrev:       { 'zh-CN':'上一页', 'zh-TW':'上一頁', 'en':'Prev' },
    forumNext:       { 'zh-CN':'下一页', 'zh-TW':'下一頁', 'en':'Next' },
    forumAll:        { 'zh-CN':'全部', 'zh-TW':'全部', 'en':'All' },
    forumJustNow:    { 'zh-CN':'刚刚', 'zh-TW':'剛剛', 'en':'just now' },
    forumMinAgo:     { 'zh-CN':'{n} 分钟前', 'zh-TW':'{n} 分鐘前', 'en':'{n} min ago' },
    forumHourAgo:    { 'zh-CN':'{n} 小时前', 'zh-TW':'{n} 小時前', 'en':'{n} h ago' },
    forumDayAgo:     { 'zh-CN':'{n} 天前', 'zh-TW':'{n} 天前', 'en':'{n} d ago' },
    forumNetFail:    { 'zh-CN':'网络没连上，再试一次', 'zh-TW':'網路沒連上，再試一次', 'en':'Network error, try again' },
    forumBoardChat:  { 'zh-CN':'综合讨论', 'zh-TW':'綜合討論', 'en':'General' },
    forumBoardHelp:  { 'zh-CN':'玩法求助', 'zh-TW':'玩法求助', 'en':'Help' },
    forumBoardScore: { 'zh-CN':'晒分数', 'zh-TW':'曬分數', 'en':'Scores' },
    forumBoardBug:   { 'zh-CN':'Bug 反馈', 'zh-TW':'Bug 回報', 'en':'Bug reports' },
    forumBoardTeam:  { 'zh-CN':'组队开黑', 'zh-TW':'組隊開黑', 'en':'Team up' },
    forumHint:       { 'zh-CN':'可以直接粘贴或拖入图片 / 视频（图 ≤4 MB，视频 ≤12 MB）', 'zh-TW':'可以直接貼上或拖入圖片 / 影片（圖 ≤4 MB，影片 ≤12 MB）', 'en':'Paste or drop images / videos here (image ≤4 MB, video ≤12 MB)' },
    forumUploading:  { 'zh-CN':'上传中…', 'zh-TW':'上傳中…', 'en':'Uploading…' },
    forumUpType:     { 'zh-CN':'只支持 png / jpg / gif / webp 图片和 mp4 / webm 视频', 'zh-TW':'只支援 png / jpg / gif / webp 圖片和 mp4 / webm 影片', 'en':'Only png / jpg / gif / webp images and mp4 / webm videos' },
    forumUpBig:      { 'zh-CN':'文件太大了（图 ≤4 MB，视频 ≤12 MB）', 'zh-TW':'檔案太大了（圖 ≤4 MB，影片 ≤12 MB）', 'en':'File too large (image ≤4 MB, video ≤12 MB)' },
    forumUpFail:     { 'zh-CN':'上传失败，再试一次', 'zh-TW':'上傳失敗，再試一次', 'en':'Upload failed, try again' },
    forumUpDone:     { 'zh-CN':'传好了', 'zh-TW':'傳好了', 'en':'Uploaded' },
    forumServerBusy: { 'zh-CN':'服务器在重启，稍等一下再刷新', 'zh-TW':'伺服器在重啟，稍等一下再重新整理', 'en':'Server is restarting — refresh in a moment' },
    forumRetry:      { 'zh-CN':'重试', 'zh-TW':'重試', 'en':'Retry' }
  };
  (function () {
    for (var fk in FORUM_PATCH) {
      if (!Object.prototype.hasOwnProperty.call(FORUM_PATCH, fk)) continue;
      for (var fl in TRANSLATIONS) {
        if (!Object.prototype.hasOwnProperty.call(TRANSLATIONS, fl)) continue;
        TRANSLATIONS[fl][fk] = FORUM_PATCH[fk][fl] || FORUM_PATCH[fk].en;
      }
    }
  })();

  // 补丁 1.7：人机验证的几句话（以前只写死了中文，英文界面里会漏出中文）
  var HC_PATCH = {
    hcLoadFail: {
      'zh-CN': '人机验证没加载出来，点这里重试',
      'zh-TW': '人機驗證沒載入出來，點這裡重試',
      'en': 'The human check did not load, tap here to retry'
    },
    hcLoading: {
      'zh-CN': '人机验证还在加载，等它出来点一下再登录',
      'zh-TW': '人機驗證還在載入，等它出來點一下再登入',
      'en': 'The human check is still loading — tap it once it appears, then log in'
    },
    hcInFrame: {
      'zh-CN': '浮窗里人机验证加载不出来：点「游客试玩」直接玩，或点右上角 ⧉ 在新标签页登录',
      'zh-TW': '浮窗裡人機驗證載入不出來：點「遊客試玩」直接玩，或點右上角 ⧉ 在新分頁登入',
      'en': 'The human check cannot load inside the floating window: use “Play as guest”, or click ⧉ at the top right to log in in a new tab'
    }
  };
  // 补丁 1.8：单人模式改成本地跑，开局那句提示也要能翻译
  var SOLO_PATCH = {
    soloBoxTitle: {
      'zh-CN': '🤖 单人模式（离线，不联网）',
      'zh-TW': '🤖 單人模式（離線，不連網）',
      'en': '🤖 Solo mode (offline, no server)',
      'ja': '🤖 ソロモード（オフライン・サーバー不要）',
      'ko': '🤖 솔로 모드 (오프라인, 서버 불필요)'
    },
    soloBoxTip: {
      'zh-CN': '不连服务器、0 延迟，游客也能玩；分数只算本局，不上排行榜。',
      'zh-TW': '不連伺服器、0 延遲，遊客也能玩；分數只算本局，不上排行榜。',
      'en': 'Runs fully offline at 0 ms — guests welcome. Score counts for this round only, not on the leaderboard.',
      'ja': 'サーバー不要・0msで動作、ゲストも遊べます。スコアはこの回のみでランキングには載りません。',
      'ko': '서버 없이 0ms로 동작하며 게스트도 플레이할 수 있습니다. 점수는 이번 판만 반영되고 순위표에는 오르지 않습니다.'
    },
    soloDeadHint: {
      'zh-CN': '你撞死了，按空格再来',
      'zh-TW': '你撞死了，按空格再來',
      'en': 'You crashed — press Space to respawn',
      'ja': 'ぶつかりました — スペースで復活',
      'ko': '부딪혔습니다 — 스페이스로 부활'
    },
    soloBestLine: {
      'zh-CN': '🏅 本地最高分（{d}）：{n}',
      'zh-TW': '🏅 本地最高分（{d}）：{n}',
      'en': '🏅 Local best ({d}): {n}',
      'ja': '🏅 ローカル最高記録（{d}）：{n}',
      'ko': '🏅 로컬 최고 기록 ({d}): {n}'
    },
    soloNewBest: {
      'zh-CN': '🎉 本地新纪录 {n} 分（不进排行榜）',
      'zh-TW': '🎉 本地新紀錄 {n} 分（不進排行榜）',
      'en': '🎉 New local record: {n} (not on the leaderboard)',
      'ja': '🎉 ローカル新記録 {n}（ランキング対象外）',
      'ko': '🎉 로컬 신기록 {n} (순위표 미반영)'
    },
    soloBagStart: {
      'zh-CN': '本地道具已发：复活卡×1 · 加速卡×2 · 穿墙卡×2（每种每条命限用一次）',
      'zh-TW': '本地道具已發：復活卡×1 · 加速卡×2 · 穿牆卡×2（每種每條命限用一次）',
      'en': 'Local items ready: revive ×1 · speed ×2 · wall-pass ×2 (once per life each)',
      'ja': 'ローカルアイテム配布：復活×1 · 加速×2 · 壁抜け×2（各種1回/ライフ）',
      'ko': '로컬 아이템 지급: 부활×1 · 가속×2 · 벽통과×2 (종류별 라이프당 1회)'
    },
    soloItemRevive: {
      'zh-CN': '💖 用了一张复活卡，原地复活（分数保留）',
      'zh-TW': '💖 用了一張復活卡，原地復活（分數保留）',
      'en': '💖 Revive used — back in place, score kept',
      'ja': '💖 復活カード使用 — その場で復活（スコア維持）',
      'ko': '💖 부활 카드 사용 — 제자리 부활 (점수 유지)'
    },
    soloItemSpeed: {
      'zh-CN': '⚡ 用了一张加速卡，这一拍多爬一格',
      'zh-TW': '⚡ 用了一張加速卡，這一拍多爬一格',
      'en': '⚡ Speed used — one extra cell this tick',
      'ja': '⚡ 加速カード使用 — この一手だけ1マス多く進む',
      'ko': '⚡ 가속 카드 사용 — 이번 틱에 한 칸 더 이동'
    },
    soloItemThrough: {
      'zh-CN': '🌀 用了一张穿墙卡，这一拍能穿身体',
      'zh-TW': '🌀 用了一張穿牆卡，這一拍能穿身體',
      'en': '🌀 Wall-pass used — next tick ignores bodies',
      'ja': '🌀 壁抜けカード使用 — 次の一手は体をすり抜ける',
      'ko': '🌀 벽통과 카드 사용 — 다음 틱에 몸을 통과'
    },
    soloItemNo: {
      'zh-CN': '这张卡用完了',
      'zh-TW': '這張卡用完了',
      'en': 'No cards of that kind left',
      'ja': 'そのカードはもうありません',
      'ko': '해당 카드가 없습니다'
    },
    soloItemUsed: {
      'zh-CN': '这一条命里这张卡已经用过了',
      'zh-TW': '這一條命裡這張卡已經用過了',
      'en': 'Already used that card this life',
      'ja': 'このライフではもう使いました',
      'ko': '이번 목숨에는 이미 사용했습니다'
    },
    soloItemAlive: {
      'zh-CN': '还活着，死了才能用复活卡',
      'zh-TW': '還活著，死了才能用復活卡',
      'en': 'Still alive — revive only works after dying',
      'ja': 'まだ生きています。復活は死んでから',
      'ko': '아직 살아 있습니다. 부활은 죽은 뒤에만'
    },
    soloOfflineStart: {
      'zh-CN': '本地单人局，没连服务器 · 派派难度 {d}',
      'zh-TW': '本地單人局，沒連伺服器 · 派派難度 {d}',
      'en': 'Local solo — no server involved · Pai Pai difficulty: {d}',
      'ja': 'ローカル一人用 — サーバー未接続 · パイパイ難易度 {d}',
      'ko': '로컬 싱글 플레이 — 서버 연결 없음 · 파이파이 난이도 {d}'
    }
  };
  (function () {
    for (var k in SOLO_PATCH) {
      if (!Object.prototype.hasOwnProperty.call(SOLO_PATCH, k)) continue;
      for (var lk in TRANSLATIONS) {
        if (!Object.prototype.hasOwnProperty.call(TRANSLATIONS, lk)) continue;
        TRANSLATIONS[lk][k] = SOLO_PATCH[k][lk] || SOLO_PATCH[k].en;
      }
    }
  })();

  // 补丁 2.0：闯关模式（迷宫 / 苹果 / 传送门）
  var CAMPAIGN_PATCH = {
    campaignBtn: { 'zh-CN':'🏁 闯关模式 · 迷宫传送门', 'zh-TW':'🏁 闖關模式 · 迷宮傳送門', 'en':'🏁 Campaign · Maze Portals' },
    campaignRoomName: { 'zh-CN':'🏁 闯关模式', 'zh-TW':'🏁 闖關模式', 'en':'🏁 Campaign' },
    campaignModeTag: { 'zh-CN':'🏁 闯关模式', 'zh-TW':'🏁 闖關模式', 'en':'🏁 Campaign' },
    campaignWinTitle: { 'zh-CN':'全部通关！', 'zh-TW':'全部通關！', 'en':'All cleared!' },
    campaignScore: { 'zh-CN':'总得分', 'zh-TW':'總得分', 'en':'Total score' },
    campaignRestart: { 'zh-CN':'再闯一次', 'zh-TW':'再闖一次', 'en':'Play again' },
    campaignLobby: { 'zh-CN':'返回大厅', 'zh-TW':'返回大廳', 'en':'Back to lobby' },
    campaignStart: { 'zh-CN':'🏁 闯关模式开始：第 {n} 关 · {name}', 'zh-TW':'🏁 闖關模式開始：第 {n} 關 · {name}', 'en':'🏁 Campaign started: Level {n} · {name}' },
    campaignLevel: { 'zh-CN':'🌀 进入第 {n} 关 · {name}', 'zh-TW':'🌀 進入第 {n} 關 · {name}', 'en':'🌀 Level {n} · {name}' },
    campaignWin: { 'zh-CN':'🏆 全部通关！总分 {n}', 'zh-TW':'🏆 全部通關！總分 {n}', 'en':'🏆 All cleared! Total score: {n}' },
    campaignBlocked: { 'zh-CN':'🧱 前面走不通，换个方向试试', 'zh-TW':'🧱 前面走不通，換個方向試試', 'en':'🧱 Blocked! Try another direction' },
    campaignDeadEnd: { 'zh-CN':'🚧 死路！换条路走吧', 'zh-TW':'🚧 死路！換條路走吧', 'en':'🚧 Dead end! Turn back' },
    campaignLevelHud: { 'zh-CN':'第 {n} / {total} 关', 'zh-TW':'第 {n} / {total} 關', 'en':'Level {n} / {total}' },
    campaignClearedShort: { 'zh-CN':'🏆 通关', 'zh-TW':'🏆 通關', 'en':'🏆 Cleared' },
    campaignClearHud: { 'zh-CN':'🏆 全部通关', 'zh-TW':'🏆 全部通關', 'en':'🏆 All cleared' },
    campaignCompleteSub: { 'zh-CN':'你走完了全部 {total} 关迷宫 · 共走 {moves} 步', 'zh-TW':'你走完了全部 {total} 關迷宮 · 共走 {moves} 步', 'en':'You cleared all {total} maze levels · {moves} steps' }
  };
  (function () {
    for (var ck in CAMPAIGN_PATCH) {
      if (!Object.prototype.hasOwnProperty.call(CAMPAIGN_PATCH, ck)) continue;
      for (var clk in TRANSLATIONS) {
        if (!Object.prototype.hasOwnProperty.call(TRANSLATIONS, clk)) continue;
        TRANSLATIONS[clk][ck] = CAMPAIGN_PATCH[ck][clk] || CAMPAIGN_PATCH[ck].en;
      }
    }
  })();

  (function () {
    for (var k in HC_PATCH) {
      if (!Object.prototype.hasOwnProperty.call(HC_PATCH, k)) continue;
      for (var lk in TRANSLATIONS) {
        if (!Object.prototype.hasOwnProperty.call(TRANSLATIONS, lk)) continue;
        TRANSLATIONS[lk][k] = HC_PATCH[k][lk] || HC_PATCH[k].en;
      }
    }
  })();

  // 补丁 2.1：永久公共大房间
  var PUBLIC_ROOM_PATCH = {
    publicRoomTitle: { 'zh-CN':'永久公共大房间', 'zh-TW':'永久公共大房間', 'en':'Permanent Public Mega Room' },
    publicRoomDesc: { 'zh-CN':'百人同图 · 地图更大 · 所有人包括游客都能进', 'zh-TW':'百人同圖 · 地圖更大 · 所有人包括訪客都能進', 'en':'Up to 100 players · bigger map · everyone including guests can join' },
    publicRoomEnter: { 'zh-CN':'进入大房间', 'zh-TW':'進入大房間', 'en':'Enter mega room' },
    publicRoomBadge: { 'zh-CN':'100 人同图', 'zh-TW':'100 人同圖', 'en':'100-player map' },
    publicRoomName: { 'zh-CN':'🌍 公共大房间', 'zh-TW':'🌍 公共大房間', 'en':'🌍 Public Mega Room' },
    publicRoomMeta: { 'zh-CN':'永久开放 · 当前 {n}/{max} 人', 'zh-TW':'永久開放 · 目前 {n}/{max} 人', 'en':'Always open · {n}/{max} players' },
    micTooMany: { 'zh-CN':'人数超过 12 人时暂不支持语音开麦', 'zh-TW':'人數超過 12 人時暫不支援語音開麥', 'en':'Voice chat is unavailable in rooms with more than 12 players' }
  };
  (function () {
    for (var pk in PUBLIC_ROOM_PATCH) {
      if (!Object.prototype.hasOwnProperty.call(PUBLIC_ROOM_PATCH, pk)) continue;
      for (var plk in TRANSLATIONS) {
        if (!Object.prototype.hasOwnProperty.call(TRANSLATIONS, plk)) continue;
        TRANSLATIONS[plk][pk] = PUBLIC_ROOM_PATCH[pk][plk] || PUBLIC_ROOM_PATCH[pk].en;
      }
    }
  })();

  function applyI18n(root){
    root = root || document;
    var list, i, el;
    list = root.querySelectorAll('[data-i18n]');
    for (i = 0; i < list.length; i++){
      el = list[i];
      var k1 = el.getAttribute('data-i18n');
      var v1 = t(k1);
      if (v1 !== k1) el.textContent = v1;
      else if (!el.textContent.trim()) el.textContent = v1;
    }
    list = root.querySelectorAll('[data-i18n-ph]');
    for (i = 0; i < list.length; i++){
      el = list[i];
      var k2 = el.getAttribute('data-i18n-ph');
      var v2 = t(k2);
      if (v2 !== k2 || !el.getAttribute('placeholder')) el.setAttribute('placeholder', v2);
    }
    list = root.querySelectorAll('[data-i18n-title]');
    for (i = 0; i < list.length; i++){
      el = list[i];
      el.setAttribute('title', t(el.getAttribute('data-i18n-title')));
    }
    document.documentElement.lang = CURRENT;
    document.documentElement.dir = RTL[CURRENT.split('-')[0]] ? 'rtl' : 'ltr';
    syncSelect();
    localizeLinks();
  }

  // 站内跳转带上语言前缀：/forum → /zh-CN/forum。
  // 不带的话新页面只能靠 localStorage / 浏览器语言猜，切了语言一点过去又变回去。
  var LINK_LANG_RE = /^\/(forum|play|mobile)(?=\/|$|\?|#)/;
  var LINK_HAS_LANG_RE = /^\/[A-Za-z]{2}(-[A-Za-z]{2,4})?(?=\/|$|\?|#)/;
  function localizeLinks(){
    var as = document.querySelectorAll('a[href^="/"]');
    for (var i = 0; i < as.length; i++){
      var a = as[i];
      var orig = a.getAttribute('data-orig-href') || a.getAttribute('href') || '';
      if (!orig || orig.indexOf('//') === 0) continue;
      if (!LINK_LANG_RE.test(orig) && !LINK_HAS_LANG_RE.test(orig)) continue;
      a.setAttribute('data-orig-href', orig);
      var bare = orig.replace(LINK_HAS_LANG_RE, '');
      if (!LINK_LANG_RE.test(bare)) continue;
      a.setAttribute('href', '/' + CURRENT + bare);
    }
  }

  // —— 英式英语：从英文派生，把美式拼写和用词换成英式 ——
  var UK_WORDS = {
    color:'colour', colors:'colours', colored:'coloured', coloring:'colouring',
    center:'centre', centers:'centres', centered:'centred',
    organize:'organise', organized:'organised', organizing:'organising', organization:'organisation',
    realize:'realise', realized:'realised', recognize:'recognise', recognized:'recognised',
    favorite:'favourite', favorites:'favourites', favor:'favour', favorable:'favourable',
    behavior:'behaviour', behaviors:'behaviours',
    defense:'defence', offense:'offence',
    analyze:'analyse', analyzed:'analysed', apologize:'apologise',
    customize:'customise', customized:'customised', optimize:'optimise',
    traveling:'travelling', traveled:'travelled', traveler:'traveller',
    canceled:'cancelled', canceling:'cancelling', modeling:'modelling',
    labeled:'labelled', signaling:'signalling',
    meter:'metre', meters:'metres', liter:'litre', liters:'litres', fiber:'fibre',
    gray:'grey', soccer:'football', elevator:'lift', apartment:'flat',
    garbage:'rubbish', vacation:'holiday', math:'maths', mom:'mum',
    pajamas:'pyjamas', mustache:'moustache', tire:'tyre'
  };
  var UK_RE = new RegExp('\\b(' + Object.keys(UK_WORDS).join('|') + ')\\b', 'gi');
  function ukCase(src, dst){
    if (src.length > 1 && src === src.toUpperCase()) return dst.toUpperCase();
    if (src.charAt(0) === src.charAt(0).toUpperCase()) return dst.charAt(0).toUpperCase() + dst.slice(1);
    return dst;
  }
  function britishize(src){
    return String(src).replace(UK_RE, function(m){
      var to = UK_WORDS[m.toLowerCase()];
      return to ? ukCase(m, to) : m;
    });
  }
  (function buildUK(){
    var base = TRANSLATIONS.en || {}, out = {};
    for (var k in base){ if (Object.prototype.hasOwnProperty.call(base, k)) out[k] = typeof base[k] === 'string' ? britishize(base[k]) : base[k]; }
    TRANSLATIONS['en-GB'] = out;
  })();

  // 美式：把英文原文里混进来的英式拼写统一成美式
  var US_WORDS = {
    colour:'color', colours:'colors', coloured:'colored', colouring:'coloring',
    centre:'center', centres:'centers', centred:'centered',
    organise:'organize', organised:'organized', organising:'organizing', organisation:'organization',
    realise:'realize', realised:'realized', recognise:'recognize', recognised:'recognized',
    favourite:'favorite', favourites:'favorites', favour:'favor', favourable:'favorable',
    behaviour:'behavior', behaviours:'behaviors',
    defence:'defense', offence:'offense', licence:'license',
    analyse:'analyze', apologise:'apologize', customise:'customize', optimise:'optimize',
    travelling:'traveling', travelled:'traveled', traveller:'traveler',
    cancelled:'canceled', cancelling:'canceling', modelling:'modeling',
    labelled:'labeled', signalling:'signaling',
    metre:'meter', metres:'meters', litre:'liter', litres:'liters', fibre:'fiber',
    grey:'gray', rubbish:'garbage', holiday:'vacation', maths:'math', mum:'mom',
    pyjamas:'pajamas', moustache:'mustache', tyre:'tire', programme:'program', lift:'elevator', flat:'apartment'
  };
  var US_RE = new RegExp('\\b(' + Object.keys(US_WORDS).join('|') + ')\\b', 'gi');
  function americize(src){
    return String(src).replace(US_RE, function(m){
      var to = US_WORDS[m.toLowerCase()];
      return to ? ukCase(m, to) : m;
    });
  }
  (function fixUS(){
    var base = TRANSLATIONS.en || {};
    for (var k in base){ if (Object.prototype.hasOwnProperty.call(base, k) && typeof base[k] === 'string') base[k] = americize(base[k]); }
  })();

  // 日期按地区习惯走：英式 15/12/2026，美式 12/15/2026
  global.uiLocale = function(){
    if (CURRENT === 'en-GB') return 'en-GB';
    if (CURRENT === 'en') return 'en-US';
    return CURRENT;
  };

  // 初始化：自动识别语言
  setLang(detect());
  if (document.readyState === 'loading'){
    document.addEventListener('DOMContentLoaded', function(){ applyI18n(document); });
  } else {
    applyI18n(document);
  }

  // 语言下拉框：切换后立即生效，并通知页面刷新动态文案
  function onSelChange(){
    setLang(this.value);
    if (window.Router && typeof window.Router.setLang === 'function'){
      try { window.Router.setLang(CURRENT); } catch (e) {}
    } else {
      try { syncUrlLang(CURRENT); } catch (e) {}
    }
    applyI18n(document);
    try {
      window.dispatchEvent(new CustomEvent('snakelangchange', { detail:{ lang: CURRENT } }));
    } catch (e) {}
  }

  // 没有路由模块时（论坛等单页）也把语言写回地址：/zh-CN/forum/t/xx
  function syncUrlLang(code){
    var p = location.pathname;
    var m = p.match(/\/(play|mobile|forum|newyear)(?=\/|$)/);
    if (!m) return;
    var before = p.slice(0, m.index).replace(/^\/+|\/+$/g, '');
    var after = p.slice(m.index);
    var parts = before ? before.split('/') : [];
    if (parts.length && /^[A-Za-z]{2}(-[A-Za-z]{2,4})?$/.test(parts[0])) parts[0] = code;
    else parts.unshift(code);
    try { history.replaceState(history.state, '', '/' + parts.join('/') + after + location.search + location.hash); } catch (e) {}
  }
  var selList = document.querySelectorAll('select.lang-sel');
  for (var si = 0; si < selList.length; si++) selList[si].addEventListener('change', onSelChange);

  // 页面只要放一个 <select id="langSel">，语言列表由这里填，省得每页各写一遍
  function fillLangSel(){
    var list = document.querySelectorAll('select.lang-sel');
    for (var si = 0; si < list.length; si++){
      var s = list[si];
      // 页面自己写死选项的（>1 个）只同步当前值；只有一个的说明是 syncSelect 抢先补的当前语言，要重建
      if (s.options.length > 1){
        for (var oi = 0; oi < s.options.length; oi++){
          var ot = s.options[oi].textContent || '';
          if (!/^\s*🌐/.test(ot)) s.options[oi].textContent = '🌐 ' + ot;
        }
        s.value = CURRENT; continue;
      }
      if (s.options.length === 1) s.innerHTML = '';
      for (var li = 0; li < LANG_LIST.length; li++){
        var o = document.createElement('option');
        o.value = LANG_LIST[li].code;
        o.textContent = '🌐 ' + LANG_LIST[li].name;
        s.appendChild(o);
      }
      s.value = CURRENT;
      s.addEventListener('change', onSelChange);
    }
  }
  fillLangSel();
  if (document.readyState === 'loading'){
    document.addEventListener('DOMContentLoaded', function(){ fillLangSel(); syncSelect(); });
  }

  // 补丁：后来新增的 key。只覆盖字典，不改动上面按位置对应的定长数组。
  var EXTRA = {
    'en':'View extension','zh-CN':'查看扩展','zh-TW':'查看擴充功能','ja':'拡張機能を見る',
    'ko':'확장 보기','ru':'Просмотр расширения','uk':'Переглянути розширення','de':'Erweiterung ansehen',
    'fr':'Voir l’extension','es':'Ver extensión','pt-PT':'Ver extensão','it':'Vedi estensione',
    'nl':'Extensie bekijken','pl':'Zobacz rozszerzenie','cs':'Zobrazit rozšíření','sv':'Visa tillägget',
    'fi':'Näytä laajennus','nb':'Se utvidelsen','da':'Se udvidelsen','tr':'Uzantıyı görüntüle',
    'ar':'عرض الإضافة','fa':'مشاهده افزونه','he':'הצג הרחבה','ur':'ایکسٹینشن دیکھیں',
    'hi':'एक्सटेंशन देखें','th':'ดูส่วนขยาย','vi':'Xem tiện ích mở rộng','id':'Lihat ekstensi',
    'ms':'Lihat sambungan','el':'Προβολή επέκτασης','hu':'Bővítmény megtekintése','ro':'Vezi extensia',
    'bg':'Преглед на разширението','hr':'Prikaži proširenje','sr':'Прикажи проширење','sk':'Zobraziť rozšírenie',
    'sl':'Prikaži razširitev','lt':'Rodyti plėtinį','lv':'Skatīt paplašinājumu','et':'Vaata laiendust',
    'ca':'Veure extensió','gl':'Ver extensión','af':'Sien uitbreiding','sw':'Tazama kiendelezi',
    'bn':'এক্সটেনশন দেখুন','ta':'நீட்டிப்பைக் காட்டு','te':'పొడిగింపును చూడండి'
  };
  for (var ek in EXTRA){
    if (TRANSLATIONS[ek]) TRANSLATIONS[ek].dlExt = EXTRA[ek];
  }

  // 补丁 1.5：设置面板里的「界面语言」，没写的语种回落英文
  var EXTRA_LANG = {
    'en':'Language','zh-CN':'界面语言','zh-TW':'介面語言','ja':'表示言語','ko':'표시 언어',
    'ru':'Язык интерфейса','uk':'Мова інтерфейсу','de':'Sprache','fr':'Langue','es':'Idioma',
    'pt-PT':'Idioma','pt-BR':'Idioma','it':'Lingua','nl':'Taal','pl':'Język','cs':'Jazyk','fi':'Kieli','sv':'Språk','da':'Sprog','tr':'Dil','ar':'اللغة','fa':'زبان',
    'id':'Bahasa','vi':'Ngôn ngữ','th':'ภาษา','el':'Γλώσσα','hu':'Nyelv','ro':'Limbă'
  };
  for (var lk in EXTRA_LANG){
    if (TRANSLATIONS[lk]) TRANSLATIONS[lk].langLabel = EXTRA_LANG[lk];
  }

  // 补丁 2：反馈区文案（原来写死在 feedback-line 里，切语言时不变）
  var EXTRA_FEEDBACK = {
    'en':'Bug report','zh-CN':'Bug 反馈','zh-TW':'Bug 回報','ja':'バグ報告','ko':'버그 신고',
    'ru':'Сообщить об ошибке','uk':'Повідомити про помилку','de':'Fehler melden','fr':'Signaler un bug',
    'es':'Informar de un error','pt-PT':'Reportar erro','pt-BR':'Reportar erro','it':'Segnala un bug',
    'nl':'Bug melden','pl':'Zgłoś błąd','cs':'Nahlásit chybu','sv':'Rapportera bugg',
    'fi':'Ilmoita virheestä','nb':'Rapporter feil','da':'Rapporter fejl','tr':'Hata bildir',
    'ar':'الإبلاغ عن خطأ','fa':'گزارش خطا','he':'דיווח על באג','ur':'بگ رپورٹ کریں',
    'hi':'बग रिपोर्ट करें','th':'แจ้งข้อบกพร่อง','vi':'Báo lỗi','id':'Laporkan bug',
    'ms':'Laporkan bug','el':'Αναφορά σφάλματος','hu':'Hibajelentés','ro':'Raportează un bug',
    'bg':'Докладвай грешка','hr':'Prijavi grešku','sr':'Пријави грешку','sk':'Nahlásiť chybu',
    'sl':'Prijavi napako','lt':'Pranešti apie klaidą','lv':'Ziņot par kļūdu','et':'Teata veast',
    'ca':'Informar d’error','gl':'Informar dun erro','af':'Rapporteer fout','sw':'Ripoti hitilafu',
    'bn':'বাগ রিপোর্ট করুন','ta':'குறையைப் புகாரளி','te':'బగ్‌ను నివేదించండి','eo':'Sciigi pri eraro',
    'si':'දෝෂ වාර්තා කරන්න'
  };
  for (var fk in EXTRA_FEEDBACK){
    if (TRANSLATIONS[fk]) TRANSLATIONS[fk].feedback = EXTRA_FEEDBACK[fk];
  }
  // 没在表里的语言统一回落到英文，避免显示原始 key
  for (var li = 0; li < LANG_LIST.length; li++){
    var lc = LANG_LIST[li].code;
    if (TRANSLATIONS[lc] && !TRANSLATIONS[lc].feedback) TRANSLATIONS[lc].feedback = EXTRA_FEEDBACK.en;
  }

  // —— 第六批：手机版没有键盘，复活按钮不带「空格」提示 ——
  var PATCH6 = {
    'zh-CN': { respawn_mobile: '马上重生' },
    'zh-TW': { respawn_mobile: '馬上重生' }
  };
  for (var nk in PATCH6){
    if (!Object.prototype.hasOwnProperty.call(PATCH6, nk)) continue;
    if (!TRANSLATIONS[nk]) TRANSLATIONS[nk] = {};
    for (var nkey in PATCH6[nk]) TRANSLATIONS[nk][nkey] = PATCH6[nk][nkey];
  }
  // —— 第七批：注册后提示激活邮件已发送 ——
  var PATCH7 = {
    'en': { activationSent: 'Activation email sent, please check your inbox' },
    'zh-CN': { activationSent: '激活邮件已发送到你的邮箱，请查收' },
    'zh-TW': { activationSent: '啟用信已寄到你的信箱，請查收' },
    'ja': { activationSent: '認証メールを送信しました。受信トレイをご確認ください' },
    'ko': { activationSent: '활성화 이메일을 보냈습니다. 받은편지함을 확인해 주세요' }
  };
  for (var ak in PATCH7){
    if (!Object.prototype.hasOwnProperty.call(PATCH7, ak)) continue;
    if (!TRANSLATIONS[ak]) TRANSLATIONS[ak] = {};
    for (var akey in PATCH7[ak]) TRANSLATIONS[ak][akey] = PATCH7[ak][akey];
  }
  for (var ai = 0; ai < LANG_LIST.length; ai++){
    var ac = LANG_LIST[ai].code;
    if (TRANSLATIONS[ac] && !TRANSLATIONS[ac].activationSent) TRANSLATIONS[ac].activationSent = PATCH7.en.activationSent;
  }
  // 其余语言原本就没有键盘提示，直接沿用 respawn 的文案
  for (var mi = 0; mi < LANG_LIST.length; mi++){
    var mc = LANG_LIST[mi].code;
    if (TRANSLATIONS[mc] && !TRANSLATIONS[mc].respawn_mobile){
      TRANSLATIONS[mc].respawn_mobile = TRANSLATIONS[mc].respawn || 'Respawn';
    }
  }

  // —— 第七批：Cookie 提示条 ——
  var PATCH7 = {
    'zh-CN': { cookie_notice: '我们用 Cookie 记住你的登录状态和语言偏好，不用于广告。', cookie_more: '了解更多', cookie_accept: '知道了' },
    'zh-TW': { cookie_notice: '我們用 Cookie 記住你的登入狀態和語言偏好，不用於廣告。', cookie_more: '了解更多', cookie_accept: '知道了' },
    'en': { cookie_notice: 'We use cookies to keep you signed in and remember your language. No ads, ever.', cookie_more: 'Learn more', cookie_accept: 'Got it' }
  };
  for (var ck in PATCH7){
    if (!Object.prototype.hasOwnProperty.call(PATCH7, ck)) continue;
    if (!TRANSLATIONS[ck]) TRANSLATIONS[ck] = {};
    for (var ckey in PATCH7[ck]) TRANSLATIONS[ck][ckey] = PATCH7[ck][ckey];
  }
  // 其余语言先回落到英文
  for (var ci = 0; ci < LANG_LIST.length; ci++){
    var cc = LANG_LIST[ci].code;
    if (!TRANSLATIONS[cc]) continue;
    ['cookie_notice', 'cookie_more', 'cookie_accept'].forEach(function(k){
      if (!TRANSLATIONS[cc][k]) TRANSLATIONS[cc][k] = TRANSLATIONS.en[k];
    });
  }

  // PATCH8：人机验证提示
  var PATCH8 = {
    'zh-CN': { errHcaptcha: '请先完成人机验证' },
    'zh-TW': { errHcaptcha: '請先完成人機驗證' },
    'en': { errHcaptcha: 'Please finish the human verification first' }
  };
  for (var dk in PATCH8){
    if (!Object.prototype.hasOwnProperty.call(PATCH8, dk)) continue;
    if (!TRANSLATIONS[dk]) TRANSLATIONS[dk] = {};
    for (var dkey in PATCH8[dk]) TRANSLATIONS[dk][dkey] = PATCH8[dk][dkey];
  }
  for (var di = 0; di < LANG_LIST.length; di++){
    var dc = LANG_LIST[di].code;
    if (!TRANSLATIONS[dc]) continue;
    if (!TRANSLATIONS[dc].errHcaptcha) TRANSLATIONS[dc].errHcaptcha = TRANSLATIONS.en.errHcaptcha;
  }

  // PATCH9：僧伽罗语文案补齐（登录页、游客、设置、找回密码等）
  var PATCH9 = {
    'si': {
      guestBtn: "ආගන්තුකයෙකු ලෙස ක්‍රීඩා කරන්න",
      guestNote: "ඊමේලයක් අවශ්‍ය නොවේ — කාමරයකට සම්බන්ධ වන්න, ප්‍රගතිය සුරැකෙන්නේ නැත",
      admin: "පරිපාලක",
      deadWall: "බිත්තියේ ගැටුණා",
      deadSelf: "ඔබේම සර්පයාට දෂ්ට වුණා",
      deadOther: "වෙනත් සර්පයෙකුට ගැටුණි",
      sysLabel: "පද්ධතිය",
      sysJoined: "{name} කාමරයට සම්බන්ධ විය",
      sysLeft: "{name} කාමරයෙන් පිටව ගියේය",
      sysSpeed: "{name} වේගය {ms}ms/පියවර ලෙස සකස් කළේය",
      speedInvalid: "වලංගු නොවන වේගය",
      speedOwner: "වේගය වෙනස් කළ හැක්කේ සත්කාරකයාට පමණි — ඔබේම කාමරයක් සාදන්න",
      speedTooFast: "වෙනස්කම් බොහෝ වැඩිය, තත්පර කිහිපයක් රැඳී සිටින්න",
      guestNoCreate: "අමුත්තන්ට කාමර සෑදිය නොහැක — කරුණාකර එකකට සම්බන්ධ වන්න",
      guestNoCreate2: "අමුත්තන්ට කාමර සෑදිය නොහැක — වෙනත් අයෙකුගේ කාමරයකට සම්බන්ධ වන්න",
      guestNoLobbyChat: "අමුත්තන්ට ලොබියේ චැට් කළ නොහැක — චැට් කිරීමට කාමරයකට සම්බන්ධ වන්න",
      badRoomName: "කාමරයේ නාමයේ තහනම් වචනයක් අඩංගු වේ",
      roomLimit: "කාමර ගණන අධිකයි, පසුව නැවත උත්සාහ කරන්න",
      noSuchRoom: "කාමරය හමු නොවුණි",
      soloOther: "එය වෙනත් අයෙකුගේ තනි කාමරයකි",
      badPass: "වැරදි මුරපදය",
      roomFullMax: "කාමරය පිරී ඇත (උපරිම ක්‍රීඩකයින් {n}ක්)",
      mutedFor: "ඔබව නිශ්ශබ්ද කර ඇත, {t}ක් රැඳී සිටින්න",
      dlSmart: "ඔබේ උපාංගය හඳුනා ගන්නා ලදී",
      dlSmartTip: "එක් ක්ලික් කිරීමකින් නිවැරදි ස්ථාපකය බාගත කිරීම ආරම්භ වේ",
      dlSmartUnknown: "ඔබේ පද්ධතිය හඳුනා ගැනීමට නොහැකි විය — පහතින් අනුවාදයක් තෝරන්න",
      dlFit: "✓ ඔබේ උපාංගයට ගැළපේ",
      guestTip: "🎮 ආගන්තුක මාදිලිය: ලොබි චැට් නැත · අන් අයගේ කාමරවලට පමණක් සම්බන්ධ වන්න · ලකුණු ශ්‍රේණිගත නොකෙරේ · කිසිවක් සුරැකෙන්නේ නැත",
      guestTag: "අමුත්තා",
      offBadge: "නිල",
      soloRoomName: "{name}ගේ තනි කාමරය",
      defaultSpeed: "පෙරනිමි වේගය",
      theme: "තේමාව",
      themeDark: "අඳුරු",
      themeLight: "ලා",
      accountName: "ගිණුම් නාමය",
      namePh: "නව පරිශීලක නාමය",
      nameTip: "ශ්‍රේණිගත කිරීම් සහ මිතුරන් නව නාමය අනුගමනය කරනු ඇත",
      saveName: "නම වෙනස් කරන්න",
      nameEmpty: "පළමුව නව නමක් ටයිප් කරන්න",
      nameSame: "එය දැනටමත් ඔබේ නමයි",
      saving: "සුරැකෙමින්...",
      nameOk: "නම වෙනස් කරන ලදී, නැවත පූරණය වෙමින්...",
      netErr: "ජාල දෝෂයකි, නැවත උත්සාහ කරන්න",
      agreePrefix: "මම පහත සඳහන් දෑ කියවා එකඟ වෙමි ",
      termsLink: "සේවා කොන්දේසි",
      privacyLink: "පුද්ගලිකත්ව ප්‍රතිපත්තිය",
      andWord: " සහ ",
      agreeSuffix: "",
      errAgree: "කරුණාකර සේවා කොන්දේසි සහ රහස්‍යතා ප්‍රතිපත්තියට එකඟ වන්න",
      resetTitle: "මුරපදය නැවත සකසන්න",
      resetHint: "ඔබ ලියාපදිංචි වූ ඊමේල් ලිපිනයට ඉලක්කම් 6ක කේතයක් එවනු ලැබේ",
      resetSend: "කේතය එවන්න",
      resetConfirm: "යළි සකසන්න",
      newPassPh: "නව මුරපදය (4-32)",
      resetSent: "කේතය එවන ලදී",
      resetOk: "මුරපදය යාවත්කාලීන කරන ලදී",
      resetFail: "යම් දෙයක් වැරදී ඇත! පසුව උත්සාහ කරන්න.",
      errPassLen: "මුරපදය අක්ෂර 4-32කින් යුක්ත විය යුතුය",
      dlExt: "විස්තාරණය බලන්න",
    }
  };
  for (var pk in PATCH9){ if (!Object.prototype.hasOwnProperty.call(PATCH9, pk)) continue;
    if (!TRANSLATIONS[pk]) TRANSLATIONS[pk] = {};
    for (var pkey in PATCH9[pk]) TRANSLATIONS[pk][pkey] = PATCH9[pk][pkey]; }

  // PATCH10：第三方快捷登录
  var PATCH10 = {
    'zh-CN': { quickLogin:'快捷登录', oauthFail:'快捷登录失败，请重试或改用账号密码', bannedMsg:'这个账号因违规被封，不能登录' },
    'zh-TW': { quickLogin:'快速登入', oauthFail:'快速登入失敗，請重試或改用帳號密碼', bannedMsg:'這個帳號因違規被封，不能登入' },
    'en': { quickLogin:'Quick sign-in', oauthFail:'Quick sign-in failed. Please try again or use your password.', bannedMsg:'This account was banned for rule violations.' }
  };
  for (var qk in PATCH10){ if (!Object.prototype.hasOwnProperty.call(PATCH10, qk)) continue;
    if (!TRANSLATIONS[qk]) TRANSLATIONS[qk] = {};
    for (var qkey in PATCH10[qk]) TRANSLATIONS[qk][qkey] = PATCH10[qk][qkey]; }

  // PATCH11：手机号验证码登录
  var PATCH11 = {
    'zh-CN': { smsLogin:'手机号验证码登录', smsLoginBtn:'登录', phonePh:'手机号', sendCode:'发送验证码', smsFill:'请填手机号和验证码', smsFail:'验证码不对或已过期', phoneBad:'手机号格式不对', smsWait:'发送太频繁，请稍后再试' },
    'zh-TW': { smsLogin:'手機號驗證碼登入', smsLoginBtn:'登入', phonePh:'手機號碼', sendCode:'發送驗證碼', smsFill:'請填手機號和驗證碼', smsFail:'驗證碼不對或已過期', phoneBad:'手機號碼格式不對', smsWait:'發送太頻繁，請稍後再試' },
    'en': { smsLogin:'Sign in with phone', smsLoginBtn:'Sign in', phonePh:'Phone number', sendCode:'Send code', smsFill:'Enter your phone and code', smsFail:'Wrong or expired code', phoneBad:'Invalid phone number', smsWait:'Too many requests, try again later' }
  };
  for (var sk in PATCH11){ if (!Object.prototype.hasOwnProperty.call(PATCH11, sk)) continue;
    if (!TRANSLATIONS[sk]) TRANSLATIONS[sk] = {};
    for (var skey in PATCH11[sk]) TRANSLATIONS[sk][skey] = PATCH11[sk][skey]; }

  // PATCH12：登录/注册失败的提示
  var PATCH12 = {
    'zh-CN': {
      errUserPass:'用户名或密码不对', errUserFormat:'用户名 1-16 字，只能用字母、数字或中文', errPassLen:'密码要 4-32 位',
      errEmailFormat:'邮箱格式不对', errBannedWord:'用户名含有不允许的字词', errUserExists:'用户名已存在',
      errGuestName:'这个名字正被游客使用', errEmailUsed:'这个邮箱已经注册过账号了', errCodeWrong:'验证码不对或已过期',
      errBadCaptcha:'验证码不对', bannedMsg:'你已被封禁，暂时不能注册或登录'
    },
    'zh-TW': {
      errUserPass:'使用者名稱或密碼不對', errUserFormat:'使用者名稱 1-16 字，只能用字母、數字或中文', errPassLen:'密碼要 4-32 位',
      errEmailFormat:'電子郵件格式不對', errBannedWord:'使用者名稱含有不允許的字詞', errUserExists:'使用者名稱已存在',
      errGuestName:'這個名字正被遊客使用', errEmailUsed:'這個電子郵件已經註冊過帳號了', errCodeWrong:'驗證碼不對或已過期',
      errBadCaptcha:'驗證碼不對', bannedMsg:'你已被封禁，暫時不能註冊或登入'
    },
    'en': {
      errUserPass:'Wrong username or password', errUserFormat:'1-16 chars, letters/numbers/Chinese only', errPassLen:'Password must be 4-32 characters',
      errEmailFormat:'Invalid email address', errBannedWord:'Username contains a blocked word', errUserExists:'Username already taken',
      errGuestName:'That name is in use by a guest', errEmailUsed:'This email is already registered', errCodeWrong:'Code is wrong or expired',
      errBadCaptcha:'Wrong code', bannedMsg:'Your account has been blocked'
    }
  };
  for (var pk in PATCH12){ if (!Object.prototype.hasOwnProperty.call(PATCH12, pk)) continue;
    if (!TRANSLATIONS[pk]) TRANSLATIONS[pk] = {};
    for (var pkey in PATCH12[pk]) TRANSLATIONS[pk][pkey] = PATCH12[pk][pkey]; }

  // PATCH13：官方账号邮箱验证码登录
  var PATCH13 = {
    'zh-CN': {
      officialCodeTitle:'邮箱验证码', ok:'确定', cancel:'取消',
      needOfficialCode:'验证码已发到官方邮箱，10 分钟内有效', needOfficialKey:'官方账号需要管理员密钥',
      officialGuard:'官方账号只能在授权设备上登录', officialNoMail:'邮箱服务暂时不可用，官方账号这会儿登不了',
      officialMailFail:'验证码没发出去，稍后再试一次', officialTicketExpired:'验证码已过期，请重新登录',
      officialCodeLocked:'验证码错太多次了，重新登录再来', officialCodeWrong:'验证码不对'
    },
    'zh-TW': {
      officialCodeTitle:'電子郵件驗證碼', ok:'確定', cancel:'取消',
      needOfficialCode:'驗證碼已寄到官方信箱，10 分鐘內有效', needOfficialKey:'官方帳號需要管理員金鑰',
      officialGuard:'官方帳號只能在授權裝置上登入', officialNoMail:'郵件服務暫時無法使用，官方帳號目前無法登入',
      officialMailFail:'驗證碼沒寄出，請稍後再試', officialTicketExpired:'驗證碼已過期，請重新登入',
      officialCodeLocked:'驗證碼錯誤次數過多，請重新登入', officialCodeWrong:'驗證碼不對'
    },
    'en': {
      officialCodeTitle:'Email code', ok:'Confirm', cancel:'Cancel',
      needOfficialCode:'A 6-digit code was sent to the official mailbox', needOfficialKey:'Admin key required for the official account',
      officialGuard:'The official account can only sign in on authorized devices', officialNoMail:'Mail service is unavailable, the official account cannot sign in right now',
      officialMailFail:'The code was not sent, please try again later', officialTicketExpired:'The code expired, please sign in again',
      officialCodeLocked:'Too many wrong attempts, please sign in again', officialCodeWrong:'Wrong code'
    }
  };
  for (var qk in PATCH13){ if (!Object.prototype.hasOwnProperty.call(PATCH13, qk)) continue;
    if (!TRANSLATIONS[qk]) TRANSLATIONS[qk] = {};
    for (var qkey in PATCH13[qk]) TRANSLATIONS[qk][qkey] = PATCH13[qk][qkey]; }

  // PATCH13B：TOTP 两步验证
  var PATCH13B = {
    'zh-CN': {
      totpTitle:'两步验证（TOTP）',
      totpHint:'用 Google Authenticator、1Password 等验证器 App 扫码绑定，登录时需要输入 6 位动态验证码。',
      totpSetup:'🔐 开启两步验证', totpEnable:'确认开启', totpDisable:'关闭两步验证',
      totpOn:'已开启', totpOff:'未开启', totpSecretLabel:'密钥：', totpDisablePh:'当前 6 位验证码', totpQrFail:'二维码生成失败，请手动输入下方密钥',
      needTotp:'请输入验证器 App 中的 6 位验证码',
      totpWrong:'验证码不对', totpNeedCode:'请输入 6 位验证码',
      totpExpired:'验证已过期，请重新登录', totpTooMany:'验证码错太多次了，请重新登录',
      totpAlreadyOn:'两步验证已经开启', totpNoSetup:'请先生成两步验证密钥', totpNotOn:'两步验证还没开启',
      totpSetupFail:'生成密钥失败', totpEnabledOk:'两步验证已开启', totpDisabledOk:'两步验证已关闭',
      guestNoTotp:'游客不能开启两步验证，先注册账号'
    },
    'zh-TW': {
      totpTitle:'兩步驗證（TOTP）',
      totpHint:'用 Google Authenticator、1Password 等驗證器 App 掃碼綁定，登入時需要輸入 6 位動態驗證碼。',
      totpSetup:'🔐 開啟兩步驗證', totpEnable:'確認開啟', totpDisable:'關閉兩步驗證',
      totpOn:'已開啟', totpOff:'未開啟', totpSecretLabel:'密鑰：', totpDisablePh:'當前 6 位驗證碼', totpQrFail:'二維碼生成失敗，請手動輸入下方密鑰',
      needTotp:'請輸入驗證器 App 中的 6 位驗證碼',
      totpWrong:'驗證碼不對', totpNeedCode:'請輸入 6 位驗證碼',
      totpExpired:'驗證已過期，請重新登入', totpTooMany:'驗證碼錯誤次數過多，請重新登入',
      totpAlreadyOn:'兩步驗證已經開啟', totpNoSetup:'請先生成兩步驗證密鑰', totpNotOn:'兩步驗證還沒開啟',
      totpSetupFail:'生成密鑰失敗', totpEnabledOk:'兩步驗證已開啟', totpDisabledOk:'兩步驗證已關閉',
      guestNoTotp:'遊客不能開啟兩步驗證，先註冊帳號'
    },
    'en': {
      totpTitle:'Two-factor authentication (TOTP)',
      totpHint:'Scan with Google Authenticator, 1Password or another authenticator app. You will need a 6-digit code when signing in.',
      totpSetup:'🔐 Enable two-factor authentication', totpEnable:'Confirm', totpDisable:'Disable two-factor authentication',
      totpOn:'Enabled', totpOff:'Off', totpSecretLabel:'Secret:', totpDisablePh:'Current 6-digit code', totpQrFail:'Failed to generate QR code, please enter the secret below manually',
      needTotp:'Enter the 6-digit code from your authenticator app',
      totpWrong:'Wrong code', totpNeedCode:'Enter the 6-digit code',
      totpExpired:'Verification expired, please sign in again', totpTooMany:'Too many wrong attempts, please sign in again',
      totpAlreadyOn:'Two-factor authentication is already enabled', totpNoSetup:'Generate a two-factor secret first', totpNotOn:'Two-factor authentication is not enabled',
      totpSetupFail:'Could not generate a secret', totpEnabledOk:'Two-factor authentication enabled', totpDisabledOk:'Two-factor authentication disabled',
      guestNoTotp:'Guests cannot enable two-factor authentication; register an account first'
    }
  };
  for (var qbk in PATCH13B){ if (!Object.prototype.hasOwnProperty.call(PATCH13B, qbk)) continue;
    if (!TRANSLATIONS[qbk]) TRANSLATIONS[qbk] = {};
    for (var qbkey in PATCH13B[qbk]) TRANSLATIONS[qbk][qbkey] = PATCH13B[qbk][qbkey]; }

  // PATCH14：群组相关提示
  var PATCH14 = {
    'zh-CN': {
      groupMax:'每人最多创建 5 个群，请先删除几个群', groupGuest:'游客不能建群，先注册一个账号吧',
      groupNameBad:'群名不能为空或含有不允许的字词', groupNotFound:'群不存在，可能已经解散了',
      groupNotMember:'你还不是这个群的成员', groupNotOwner:'只有群主能做这个操作',
      groupNoReq:'没有这条申请', groupOwnerLeave:'群主不能退出，请直接解散群'
    },
    'zh-TW': {
      groupMax:'每人最多建立 5 個群組，請先刪除幾個群組', groupGuest:'遊客不能建立群組，先註冊一個帳號吧',
      groupNameBad:'群組名稱不能為空或含有不允許的字詞', groupNotFound:'群組不存在，可能已經解散了',
      groupNotMember:'你還不是這個群組的成員', groupNotOwner:'只有群主能做這個操作',
      groupNoReq:'沒有這條申請', groupOwnerLeave:'群主不能退出，請直接解散群組'
    },
    'en': {
      groupMax:'You can own at most 5 groups, please delete some first', groupGuest:'Guests cannot create groups, please register first',
      groupNameBad:'Group name is empty or contains a blocked word', groupNotFound:'Group not found, it may have been deleted',
      groupNotMember:'You are not a member of this group', groupNotOwner:'Only the owner can do that',
      groupNoReq:'No such request', groupOwnerLeave:'The owner cannot leave, delete the group instead'
    }
  };
  for (var rk in PATCH14){ if (!Object.prototype.hasOwnProperty.call(PATCH14, rk)) continue;
    if (!TRANSLATIONS[rk]) TRANSLATIONS[rk] = {};
    for (var rkey in PATCH14[rk]) TRANSLATIONS[rk][rkey] = PATCH14[rk][rkey]; }

  // 官方账号的固定话术：服务器只发 key，这里按语言翻（没翻过的语言回落英文）
  var OFFICIAL_STR = {
    'en': 'Hi, this is the official account of Snake Online. Found a bug? Mail admin@snake-online.pc.ci — thanks for playing!',
    'zh-CN': '你好，我是本游戏的官方，发现什么 Bug 请联系邮箱：admin@snake-online.pc.ci，谢谢您对联机贪吃蛇的支持！',
    'zh-TW': '你好，我是本遊戲的官方，發現什麼 Bug 請聯繫信箱：admin@snake-online.pc.ci，謝謝您對聯機貪吃蛇的支持！'
  };
  // 头像相关文案
  var AV_STR = {
    'en': {
      avatar:'Avatar', avatarPick:'Choose image', avatarReset:'Use default',
      avatarTip:'Square images look best. It gets cropped into a circle, max 64KB.',
      avatarSaved:'Avatar updated', avatarFail:'That image is too big — pick a smaller one',
      avatarGuest:'Guests cannot set an avatar. Sign up to get one.'
    },
    'zh-CN': {
      avatar:'头像', avatarPick:'选择图片', avatarReset:'恢复默认',
      avatarTip:'方形图片效果最好，会自动裁成圆形，最大 64KB。',
      avatarSaved:'头像已更新', avatarFail:'图片太大了，换一张小一点的',
      avatarGuest:'游客不能设置头像，注册个账号就可以了'
    },
    'zh-TW': {
      avatar:'頭像', avatarPick:'選擇圖片', avatarReset:'使用預設',
      avatarTip:'方形圖片效果最好，會自動裁成圓形，最大 64KB。',
      avatarSaved:'頭像已更新', avatarFail:'圖片太大了，換一張小一點的',
      avatarGuest:'遊客不能設定頭像，註冊帳號就可以了'
    }
  };
  // 头像框文案
  var FR_STR = {
    'en': {
      frameTitle:'Avatar frame', frameFree:'Free', frameOwned:'Owned', frameUse:'Use',
      frameBuy:'{n} coins', frameCoins:'Coins', frameLocked:'Buy this frame first',
      frameEquipped:'Frame equipped', frameBuyOk:'Frame unlocked', noEnoughCoins:'Not enough coins',
      avatarBlocked:'This avatar did not pass the check — try another one', avatarPending:'Avatar submitted — it shows up for others after review', frameGuest:'Guests cannot change frames. Sign up first.'
    },
    'zh-CN': {
      frameTitle:'头像框', frameFree:'免费', frameOwned:'已拥有', frameUse:'使用',
      frameBuy:'{n} 金币', frameCoins:'金币', frameLocked:'先买下这个框',
      frameEquipped:'头像框已换好', frameBuyOk:'头像框已解锁', noEnoughCoins:'金币不够',
      avatarBlocked:'这张图没通过审核，换一张吧', avatarPending:'头像已提交，审核通过后别人才能看到', frameGuest:'游客不能换头像框，注册个账号就可以了'
    },
    'zh-TW': {
      frameTitle:'頭像框', frameFree:'免費', frameOwned:'已擁有', frameUse:'使用',
      frameBuy:'{n} 金幣', frameCoins:'金幣', frameLocked:'先買下這個框',
      frameEquipped:'頭像框已換好', frameBuyOk:'頭像框已解鎖', noEnoughCoins:'金幣不夠',
      avatarBlocked:'這張圖沒通過審核，換一張吧', avatarPending:'頭像已提交，審核通過後別人才看得到', frameGuest:'遊客不能換頭像框，註冊帳號就可以了'
    }
  };
  for (var frL in FR_STR) {
    if (!Object.prototype.hasOwnProperty.call(FR_STR, frL)) continue;
    if (!TRANSLATIONS[frL]) TRANSLATIONS[frL] = {};
    for (var frK in FR_STR[frL]) if (Object.prototype.hasOwnProperty.call(FR_STR[frL], frK)) TRANSLATIONS[frL][frK] = FR_STR[frL][frK];
  }
  for (var avL in AV_STR){    if (!Object.prototype.hasOwnProperty.call(AV_STR, avL)) continue;
    if (!TRANSLATIONS[avL]) TRANSLATIONS[avL] = {};
    for (var avK in AV_STR[avL]) if (Object.prototype.hasOwnProperty.call(AV_STR[avL], avK)) TRANSLATIONS[avL][avK] = AV_STR[avL][avK];
  }
  var REVIVE_STR = { 'en': '{name} is back in the game', 'zh-CN': '{name} 复活了', 'zh-TW': '{name} 復活了' };
  for (var rvK in REVIVE_STR){
    if (!Object.prototype.hasOwnProperty.call(REVIVE_STR, rvK)) continue;
    if (!TRANSLATIONS[rvK]) TRANSLATIONS[rvK] = {};
    TRANSLATIONS[rvK].botRevived = REVIVE_STR[rvK];
  }
  for (var ostrK in OFFICIAL_STR){
    if (!Object.prototype.hasOwnProperty.call(OFFICIAL_STR, ostrK)) continue;
    if (!TRANSLATIONS[ostrK]) TRANSLATIONS[ostrK] = {};
    TRANSLATIONS[ostrK].officialHello = OFFICIAL_STR[ostrK];
  }

  // 官方 / 公共账号在非中文界面显示英文名（只改显示，账号本身不变）
  var NAME_EN = { 'SnakeOnline官方': 'SnakeOnline Official', '公共账号': 'Public Account', '派派': 'Paipai' };
  function dispName(u){
    if (!u) return u;
    if (String(CURRENT).indexOf('zh') === 0) return u;
    return NAME_EN[u] || u;
  }
  global.dispName = dispName;
  // 翻译模板里的 {name} 参数可能是账号名，先过一遍显示名
  function t2(key, vars){
    if (vars && vars.name) { vars = Object.assign({}, vars, { name: dispName(vars.name) }); }
    return t(key, vars);
  }

  // —— 激活账号流程（注册后必须点击邮件链接才能登录） ——
  var ACT_STR = {
    'en': {
      needActivate: 'Your account is not activated yet. Please click the link in the activation email first.',
      needActivateReg: 'Registration successful! An activation email has been sent. Click the link in the email to activate, then log in.',
      resendActivate: 'Resend activation email',
      resendNeedInfo: 'Enter your username and password first, then resend the activation email.',
      resendSent: 'Activation email resent. Please check your inbox.',
      resendFail: 'Failed to resend. Please try again later.',
      alreadyActivated: 'This account is already activated. Please log in.',
      activateNoAccount: 'Username not found.',
      activateNoEmail: 'This account has no email address linked.',
      activateSendFail: 'Could not send the activation email. Please try again later.',
      activateResent: 'Activation email resent. Please check your inbox.',
      activateBad: 'This activation link is invalid or has already been used.',
      activateExpired: 'This activation link has expired. Go back to the login page and resend the activation email.',
      actTitleLoading: 'Activating your account…',
      actDescLoading: 'Please wait while we verify your activation link.',
      actOkTitle: 'Account activated',
      actOkDesc: 'Welcome, {name}! Your account is activated. You can start playing now.',
      actOkDescNoName: 'Welcome! Your account is activated. You can start playing now.',
      actFailTitle: 'Activation failed',
      actMissing: 'The activation link is missing a token. Please reopen the button in your email.',
      actNetwork: 'Network error. Please try again later.',
      actEnter: 'Enter the game'
    },
    'zh-CN': {
      needActivate: '账号还没有激活，请先点击激活邮件里的链接。',
      needActivateReg: '注册成功！激活邮件已发送，请点击邮件里的链接激活后再登录。',
      resendActivate: '重新发送激活邮件',
      resendNeedInfo: '请先填写用户名和密码，再重发激活邮件。',
      resendSent: '激活邮件已重新发送，请查收。',
      resendFail: '重发失败，请稍后再试。',
      alreadyActivated: '账号已经激活，请直接登录。',
      activateNoAccount: '用户名不存在。',
      activateNoEmail: '这个账号没有绑定邮箱。',
      activateSendFail: '激活邮件发送失败，请稍后再试。',
      activateResent: '激活邮件已重新发送，请查收。',
      activateBad: '激活链接无效或已经使用过。',
      activateExpired: '激活链接已过期，请回到登录页重新发送激活邮件。',
      actTitleLoading: '正在激活账号…',
      actDescLoading: '请稍候，正在验证激活链接。',
      actOkTitle: '账号激活成功',
      actOkDesc: '欢迎你，{name}！账号已激活，可以开始游戏了。',
      actOkDescNoName: '账号已成功激活，可以开始游戏了。',
      actFailTitle: '激活失败',
      actMissing: '激活链接里缺少参数，请从邮件里的按钮重新打开。',
      actNetwork: '网络开小差了，请稍后再试一次。',
      actEnter: '进入游戏'
    },
    'zh-TW': {
      needActivate: '帳號還沒有啟用，請先點擊啟用信裡的連結。',
      needActivateReg: '註冊成功！啟用信已寄出，請點擊信裡的連結啟用後再登入。',
      resendActivate: '重新寄送啟用信',
      resendNeedInfo: '請先填寫使用者名稱和密碼，再重寄啟用信。',
      resendSent: '啟用信已重新寄出，請查收。',
      resendFail: '重寄失敗，請稍後再試。',
      alreadyActivated: '帳號已經啟用，請直接登入。',
      activateNoAccount: '使用者名稱不存在。',
      activateNoEmail: '這個帳號沒有綁定信箱。',
      activateSendFail: '啟用信寄送失敗，請稍後再試。',
      activateResent: '啟用信已重新寄出，請查收。',
      activateBad: '啟用連結無效或已經使用過。',
      activateExpired: '啟用連結已過期，請回到登入頁重新寄送啟用信。',
      actTitleLoading: '正在啟用帳號…',
      actDescLoading: '請稍候，正在驗證啟用連結。',
      actOkTitle: '帳號啟用成功',
      actOkDesc: '歡迎你，{name}！帳號已啟用，可以開始遊戲了。',
      actOkDescNoName: '帳號已成功啟用，可以開始遊戲了。',
      actFailTitle: '啟用失敗',
      actMissing: '啟用連結裡缺少參數，請從信裡的按鈕重新開啟。',
      actNetwork: '網路開小差了，請稍後再試一次。',
      actEnter: '進入遊戲'
    },
    'ja': {
      needActivate: 'アカウントはまだ有効化されていません。先に認証メールのリンクをクリックしてください。',
      needActivateReg: '登録が完了しました。認証メールを送信しました。メール内のリンクをクリックして有効化してからログインしてください。',
      resendActivate: '認証メールを再送する',
      resendNeedInfo: 'ユーザー名とパスワードを入力してから認証メールを再送してください。',
      resendSent: '認証メールを再送しました。受信トレイをご確認ください。',
      resendFail: '再送に失敗しました。しばらくしてからもう一度お試しください。',
      alreadyActivated: 'このアカウントは有効化済みです。そのままログインしてください。',
      activateNoAccount: 'ユーザー名が見つかりません。',
      activateNoEmail: 'このアカウントにはメールアドレスが登録されていません。',
      activateSendFail: '認証メールを送信できませんでした。しばらくしてからもう一度お試しください。',
      activateResent: '認証メールを再送しました。受信トレイをご確認ください。',
      activateBad: 'この認証リンクは無効か、すでに使用されています。',
      activateExpired: '認証リンクの有効期限が切れています。ログインページに戻って認証メールを再送してください。',
      actTitleLoading: 'アカウントを有効化しています…',
      actDescLoading: '認証リンクを確認しています。しばらくお待ちください。',
      actOkTitle: 'アカウントの有効化が完了しました',
      actOkDesc: 'ようこそ、{name}さん！アカウントが有効化されました。ゲームを始められます。',
      actOkDescNoName: 'アカウントが有効化されました。ゲームを始められます。',
      actFailTitle: '有効化に失敗しました',
      actMissing: '認証リンクにトークンがありません。メール内のボタンからもう一度開いてください。',
      actNetwork: 'ネットワークエラーが発生しました。しばらくしてからもう一度お試しください。',
      actEnter: 'ゲームを始める'
    },
    'ko': {
      needActivate: '계정이 아직 활성화되지 않았습니다. 먼저 활성화 이메일의 링크를 클릭해 주세요.',
      needActivateReg: '가입이 완료되었습니다. 활성화 이메일을 보냈습니다. 이메일의 링크를 클릭해 활성화한 뒤 로그인해 주세요.',
      resendActivate: '활성화 이메일 다시 보내기',
      resendNeedInfo: '사용자 이름과 비밀번호를 입력한 뒤 활성화 이메일을 다시 보내 주세요.',
      resendSent: '활성화 이메일을 다시 보냈습니다. 받은편지함을 확인해 주세요.',
      resendFail: '다시 보내지 못했습니다. 잠시 후 다시 시도해 주세요.',
      alreadyActivated: '이미 활성화된 계정입니다. 바로 로그인해 주세요.',
      activateNoAccount: '사용자 이름을 찾을 수 없습니다.',
      activateNoEmail: '이 계정에는 등록된 이메일이 없습니다.',
      activateSendFail: '활성화 이메일을 보내지 못했습니다. 잠시 후 다시 시도해 주세요.',
      activateResent: '활성화 이메일을 다시 보냈습니다. 받은편지함을 확인해 주세요.',
      activateBad: '활성화 링크가 유효하지 않거나 이미 사용되었습니다.',
      activateExpired: '활성화 링크가 만료되었습니다. 로그인 페이지로 돌아가 활성화 이메일을 다시 보내 주세요.',
      actTitleLoading: '계정을 활성화하는 중…',
      actDescLoading: '잠시만 기다려 주세요. 활성화 링크를 확인하고 있습니다.',
      actOkTitle: '계정 활성화 완료',
      actOkDesc: '{name}님, 환영합니다! 계정이 활성화되었습니다. 이제 게임을 시작할 수 있습니다.',
      actOkDescNoName: '계정이 활성화되었습니다. 이제 게임을 시작할 수 있습니다.',
      actFailTitle: '활성화 실패',
      actMissing: '활성화 링크에 토큰이 없습니다. 이메일의 버튼을 다시 열어 주세요.',
      actNetwork: '네트워크 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.',
      actEnter: '게임 시작'
    },
    'es': {
      needActivate: 'Tu cuenta aún no está activada. Primero haz clic en el enlace del correo de activación.',
      needActivateReg: '¡Registro completado! Te enviamos un correo de activación. Haz clic en el enlace del correo, activa tu cuenta e inicia sesión.',
      resendActivate: 'Reenviar correo de activación',
      resendNeedInfo: 'Primero escribe tu usuario y contraseña y luego reenvía el correo de activación.',
      resendSent: 'Correo de activación reenviado. Revisa tu bandeja de entrada.',
      resendFail: 'No se pudo reenviar. Inténtalo de nuevo más tarde.',
      alreadyActivated: 'Esta cuenta ya está activada. Inicia sesión.',
      activateNoAccount: 'Usuario no encontrado.',
      activateNoEmail: 'Esta cuenta no tiene un correo vinculado.',
      activateSendFail: 'No se pudo enviar el correo de activación. Inténtalo de nuevo más tarde.',
      activateResent: 'Correo de activación reenviado. Revisa tu bandeja de entrada.',
      activateBad: 'Este enlace de activación no es válido o ya se usó.',
      activateExpired: 'Este enlace de activación ha caducado. Vuelve a la página de inicio de sesión y reenvía el correo.',
      actTitleLoading: 'Activando tu cuenta…',
      actDescLoading: 'Espera un momento mientras verificamos el enlace.',
      actOkTitle: 'Cuenta activada',
      actOkDesc: '¡Bienvenido, {name}! Tu cuenta está activada. Ya puedes jugar.',
      actOkDescNoName: '¡Bienvenido! Tu cuenta está activada. Ya puedes jugar.',
      actFailTitle: 'Error de activación',
      actMissing: 'Falta el token en el enlace de activación. Vuelve a abrir el botón del correo.',
      actNetwork: 'Error de red. Inténtalo de nuevo más tarde.',
      actEnter: 'Entrar al juego'
    },
    'fr': {
      needActivate: "Votre compte n'est pas encore activé. Cliquez d'abord sur le lien dans l'e-mail d'activation.",
      needActivateReg: "Inscription réussie ! Un e-mail d'activation a été envoyé. Cliquez sur le lien pour activer votre compte, puis connectez-vous.",
      resendActivate: "Renvoyer l'e-mail d'activation",
      resendNeedInfo: "Saisissez d'abord votre nom d'utilisateur et votre mot de passe, puis renvoyez l'e-mail.",
      resendSent: "E-mail d'activation renvoyé. Consultez votre boîte de réception.",
      resendFail: "Échec de l'envoi. Réessayez plus tard.",
      alreadyActivated: "Ce compte est déjà activé. Connectez-vous.",
      activateNoAccount: "Nom d'utilisateur introuvable.",
      activateNoEmail: "Ce compte n'a pas d'adresse e-mail associée.",
      activateSendFail: "Impossible d'envoyer l'e-mail d'activation. Réessayez plus tard.",
      activateResent: "E-mail d'activation renvoyé. Consultez votre boîte de réception.",
      activateBad: "Ce lien d'activation est invalide ou a déjà été utilisé.",
      activateExpired: "Ce lien d'activation a expiré. Revenez à la page de connexion et renvoyez l'e-mail.",
      actTitleLoading: "Activation du compte…",
      actDescLoading: "Veuillez patienter pendant la vérification du lien.",
      actOkTitle: "Compte activé",
      actOkDesc: "Bienvenue, {name} ! Votre compte est activé. Vous pouvez jouer.",
      actOkDescNoName: "Bienvenue ! Votre compte est activé. Vous pouvez jouer.",
      actFailTitle: "Échec de l'activation",
      actMissing: "Le lien d'activation ne contient pas de jeton. Rouvrez le bouton dans l'e-mail.",
      actNetwork: "Erreur réseau. Réessayez plus tard.",
      actEnter: "Entrer dans le jeu"
    },
    'de': {
      needActivate: 'Dein Konto ist noch nicht aktiviert. Klicke zuerst auf den Link in der Aktivierungs-E-Mail.',
      needActivateReg: 'Registrierung erfolgreich! Eine Aktivierungs-E-Mail wurde gesendet. Klicke auf den Link, aktiviere dein Konto und melde dich dann an.',
      resendActivate: 'Aktivierungs-E-Mail erneut senden',
      resendNeedInfo: 'Gib zuerst Benutzername und Passwort ein und sende dann die E-Mail erneut.',
      resendSent: 'Aktivierungs-E-Mail erneut gesendet. Bitte prüfe dein Postfach.',
      resendFail: 'Erneutes Senden fehlgeschlagen. Versuche es später noch einmal.',
      alreadyActivated: 'Dieses Konto ist bereits aktiviert. Bitte melde dich an.',
      activateNoAccount: 'Benutzername nicht gefunden.',
      activateNoEmail: 'Für dieses Konto ist keine E-Mail-Adresse hinterlegt.',
      activateSendFail: 'Aktivierungs-E-Mail konnte nicht gesendet werden. Versuche es später noch einmal.',
      activateResent: 'Aktivierungs-E-Mail erneut gesendet. Bitte prüfe dein Postfach.',
      activateBad: 'Dieser Aktivierungslink ist ungültig oder wurde bereits verwendet.',
      activateExpired: 'Dieser Aktivierungslink ist abgelaufen. Gehe zurück zur Anmeldeseite und sende die E-Mail erneut.',
      actTitleLoading: 'Konto wird aktiviert…',
      actDescLoading: 'Bitte warte, während wir den Link prüfen.',
      actOkTitle: 'Konto aktiviert',
      actOkDesc: 'Willkommen, {name}! Dein Konto ist aktiviert. Du kannst jetzt spielen.',
      actOkDescNoName: 'Willkommen! Dein Konto ist aktiviert. Du kannst jetzt spielen.',
      actFailTitle: 'Aktivierung fehlgeschlagen',
      actMissing: 'Dem Aktivierungslink fehlt ein Token. Öffne den Button in der E-Mail erneut.',
      actNetwork: 'Netzwerkfehler. Versuche es später noch einmal.',
      actEnter: 'Spiel starten'
    },
    'ru': {
      needActivate: 'Аккаунт ещё не активирован. Сначала перейдите по ссылке в письме для активации.',
      needActivateReg: 'Регистрация завершена! Письмо для активации отправлено. Перейдите по ссылке в письме, активируйте аккаунт и войдите.',
      resendActivate: 'Отправить письмо для активации ещё раз',
      resendNeedInfo: 'Сначала введите имя пользователя и пароль, затем отправьте письмо ещё раз.',
      resendSent: 'Письмо для активации отправлено повторно. Проверьте входящие.',
      resendFail: 'Не удалось отправить. Попробуйте позже.',
      alreadyActivated: 'Аккаунт уже активирован. Просто войдите.',
      activateNoAccount: 'Имя пользователя не найдено.',
      activateNoEmail: 'К этому аккаунту не привязана почта.',
      activateSendFail: 'Не удалось отправить письмо для активации. Попробуйте позже.',
      activateResent: 'Письмо для активации отправлено повторно. Проверьте входящие.',
      activateBad: 'Ссылка для активации недействительна или уже использована.',
      activateExpired: 'Срок действия ссылки истёк. Вернитесь на страницу входа и отправьте письмо ещё раз.',
      actTitleLoading: 'Активация аккаунта…',
      actDescLoading: 'Подождите, проверяем ссылку для активации.',
      actOkTitle: 'Аккаунт активирован',
      actOkDesc: 'Добро пожаловать, {name}! Аккаунт активирован, можно играть.',
      actOkDescNoName: 'Аккаунт активирован, можно играть.',
      actFailTitle: 'Ошибка активации',
      actMissing: 'В ссылке для активации нет токена. Откройте кнопку из письма ещё раз.',
      actNetwork: 'Ошибка сети. Попробуйте позже.',
      actEnter: 'Войти в игру'
    },
    'pt-BR': {
      needActivate: 'Sua conta ainda não foi ativada. Clique primeiro no link do e-mail de ativação.',
      needActivateReg: 'Cadastro concluído! Enviamos um e-mail de ativação. Clique no link do e-mail, ative a conta e faça login.',
      resendActivate: 'Reenviar e-mail de ativação',
      resendNeedInfo: 'Digite seu usuário e senha primeiro e depois reenvie o e-mail de ativação.',
      resendSent: 'E-mail de ativação reenviado. Confira sua caixa de entrada.',
      resendFail: 'Falha ao reenviar. Tente novamente mais tarde.',
      alreadyActivated: 'Esta conta já está ativada. Faça login.',
      activateNoAccount: 'Usuário não encontrado.',
      activateNoEmail: 'Esta conta não tem um e-mail vinculado.',
      activateSendFail: 'Não foi possível enviar o e-mail de ativação. Tente novamente mais tarde.',
      activateResent: 'E-mail de ativação reenviado. Confira sua caixa de entrada.',
      activateBad: 'Este link de ativação é inválido ou já foi usado.',
      activateExpired: 'Este link de ativação expirou. Volte à página de login e reenvie o e-mail.',
      actTitleLoading: 'Ativando sua conta…',
      actDescLoading: 'Aguarde enquanto verificamos o link de ativação.',
      actOkTitle: 'Conta ativada',
      actOkDesc: 'Bem-vindo, {name}! Sua conta está ativada. Você já pode jogar.',
      actOkDescNoName: 'Bem-vindo! Sua conta está ativada. Você já pode jogar.',
      actFailTitle: 'Falha na ativação',
      actMissing: 'O link de ativação não contém um token. Abra o botão do e-mail novamente.',
      actNetwork: 'Erro de rede. Tente novamente mais tarde.',
      actEnter: 'Entrar no jogo'
    }
  };
  for (var actL in ACT_STR) {
    if (!Object.prototype.hasOwnProperty.call(ACT_STR, actL)) continue;
    if (!TRANSLATIONS[actL]) TRANSLATIONS[actL] = {};
    for (var actK in ACT_STR[actL]) if (Object.prototype.hasOwnProperty.call(ACT_STR[actL], actK)) TRANSLATIONS[actL][actK] = ACT_STR[actL][actK];
  }
  for (var actI = 0; actI < LANG_LIST.length; actI++) {
    var actC = LANG_LIST[actI].code;
    if (!TRANSLATIONS[actC]) continue;
    for (var actKey in ACT_STR.en) if (Object.prototype.hasOwnProperty.call(ACT_STR.en, actKey) && !TRANSLATIONS[actC][actKey]) TRANSLATIONS[actC][actKey] = ACT_STR.en[actKey];
  }

  // —— 客服入口 ——
  var SUPPORT_STR = {
    'en': 'Customer support',
    'zh-CN': '联系客服',
    'zh-TW': '聯絡客服',
    'ja': 'カスタマーサポート',
    'ko': '고객센터',
    'es': 'Atención al cliente',
    'fr': 'Service client',
    'de': 'Kundenservice',
    'ru': 'Поддержка',
    'pt-PT': 'Apoio ao cliente',
    'pt-BR': 'Suporte ao cliente',
    'it': 'Assistenza clienti',
    'ar': 'الدعم الفني',
    'vi': 'Hỗ trợ khách hàng',
    'id': 'Layanan pelanggan',
    'tr': 'Müşteri hizmetleri',
    'nl': 'Klantenservice',
    'pl': 'Kontakt z pomocą techniczną'
  };
  var SUPPORT_TIP = {
    'en': 'For account, payment, ban or other issues, email us at:',
    'zh-CN': '遇到账号、充值、封禁或其他问题，都可以发邮件联系我们：',
    'zh-TW': '遇到帳號、儲值、封禁或其他問題，都可以寄信聯絡我們：',
    'ja': 'アカウント、課金、禁止処分などの問題はメールでお問い合わせください：',
    'ko': '계정, 결제, 제재 등 문제가 있으면 이메일로 문의해 주세요:',
    'es': 'Para problemas de cuenta, pagos, bloqueos u otros, escríbenos por correo:',
    'fr': 'Pour tout problème de compte, paiement, bannissement ou autre, écrivez-nous :',
    'de': 'Bei Problemen mit Konto, Zahlung, Sperre oder anderem schreib uns eine E-Mail:',
    'ru': 'По вопросам аккаунта, оплаты, блокировки и другим пишите нам на почту:',
    'pt-BR': 'Para problemas de conta, pagamento, banimento ou outros, envie um e-mail para:',
    'it': 'Per problemi di account, pagamenti, ban o altro, scrivici un’e-mail:',
    'ar': 'لأي مشكلة في الحساب أو الدفع أو الحظر أو غيرها، راسلنا عبر البريد:',
    'vi': 'Gặp vấn đề về tài khoản, nạp tiền, cấm tài khoản hoặc vấn đề khác, hãy gửi email cho chúng tôi:',
    'id': 'Untuk masalah akun, pembayaran, larangan, atau lainnya, kirim email ke:',
    'tr': 'Hesap, ödeme, yasaklama veya diğer sorunlar için bize e-posta gönderin:'
  };
  for (var supL in SUPPORT_STR) {
    if (!Object.prototype.hasOwnProperty.call(SUPPORT_STR, supL)) continue;
    if (!TRANSLATIONS[supL]) TRANSLATIONS[supL] = {};
    TRANSLATIONS[supL].customerService = SUPPORT_STR[supL];
    if (SUPPORT_TIP[supL]) TRANSLATIONS[supL].supportTip = SUPPORT_TIP[supL];
  }
  for (var supI = 0; supI < LANG_LIST.length; supI++) {
    var supC = LANG_LIST[supI].code;
    if (!TRANSLATIONS[supC]) continue;
    if (!TRANSLATIONS[supC].customerService) TRANSLATIONS[supC].customerService = SUPPORT_STR.en;
    if (!TRANSLATIONS[supC].supportTip) TRANSLATIONS[supC].supportTip = SUPPORT_TIP.en;
  }

  // errUserPass 全语言补齐（登录 / 激活重发统一错误文案）
  var ERR_USER_PASS_I18N = {
  "en-GB": "Wrong username or password",
  "uk": "Неправильне ім'я користувача або пароль",
  "cs": "Nesprávné uživatelské jméno nebo heslo",
  "hu": "Hibás felhasználónév vagy jelszó",
  "es": "Nombre de usuario o contraseña incorrectos",
  "fa": "نام کاربری یا رمز عبور اشتباه است",
  "fr": "Nom d'utilisateur ou mot de passe incorrect",
  "de": "Benutzername oder Passwort ist falsch",
  "pl": "Nieprawidłowa nazwa użytkownika lub hasło",
  "id": "Nama pengguna atau kata sandi salah",
  "fi": "Väärä käyttäjätunnus tai salasana",
  "ml": "ഉപയോക്തൃനാമം അല്ലെങ്കിൽ പാസ്‌വേഡ് തെറ്റാണ്",
  "ja": "ユーザー名またはパスワードが正しくありません",
  "nl": "Gebruikersnaam of wachtwoord is onjuist",
  "it": "Nome utente o password non corretti",
  "ru": "Неверное имя пользователя или пароль",
  "pt-PT": "Nome de utilizador ou palavra-passe incorretos",
  "pt-BR": "Nome de usuário ou senha incorretos",
  "eo": "Malĝusta uzantnomo aŭ pasvorto",
  "ko": "사용자 이름 또는 비밀번호가 올바르지 않습니다",
  "ar": "اسم المستخدم أو كلمة المرور غير صحيحة",
  "vi": "Tên người dùng hoặc mật khẩu không đúng",
  "da": "Forkert brugernavn eller adgangskode",
  "el": "Λανθασμένο όνομα χρήστη ή κωδικός πρόσβασης",
  "tr": "Kullanıcı adı veya şifre yanlış",
  "no": "Feil brukernavn eller passord",
  "ro": "Nume de utilizator sau parolă incorecte",
  "ka": "მომხმარებლის სახელი ან პაროლი არასწორია",
  "af": "Verkeerde gebruikersnaam of wagwoord",
  "sq": "Emri i përdoruesit ose fjalëkalimi është i gabuar",
  "am": "የተጠቃሚ ስም ወይም የይለፍ ቃል የተሳሳተ ነው",
  "az": "İstifadəçi adı və ya parol yanlışdır",
  "be": "Няправільнае імя карыстальніка або пароль",
  "bn": "ব্যবহারকারীর নাম বা পাসওয়ার্ড ভুল",
  "bs": "Pogrešno korisničko ime ili lozinka",
  "bg": "Грешно потребителско име или парола",
  "ca": "Nom d'usuari o contrasenya incorrectes",
  "cy": "Enw defnyddiwr neu gyfrinair anghywir",
  "et": "Vale kasutajanimi või parool",
  "eu": "Erabiltzaile-izena edo pasahitza okerra",
  "ga": "Ainm úsáideora nó focal faire mícheart",
  "gl": "Nome de usuario ou contrasinal incorrectos",
  "hr": "Pogrešno korisničko ime ili lozinka",
  "is": "Rangt notandanafn eða lykilorð",
  "he": "שם המשתמש או הסיסמה שגויים",
  "hi": "उपयोगकर्ता नाम या पासवर्ड गलत है",
  "hy": "Սխալ օգտանուն կամ գաղտնաբառ",
  "km": "ឈ្មោះអ្នកប្រើប្រាស់ ឬពាក្យសម្ងាត់មិនត្រឹមត្រូវ",
  "kk": "Пайдаланушы аты немесе құпиясөз қате",
  "ky": "Колдонуучунун аты же сырсөз туура эмес",
  "lo": "ຊື່ຜູ້ໃຊ້ ຫຼື ລະຫັດຜ່ານບໍ່ຖືກຕ້ອງ",
  "lt": "Neteisingas vartotojo vardas arba slaptažodis",
  "lv": "Nepareizs lietotājvārds vai parole",
  "mk": "Погрешно корисничко име или лозинка",
  "mt": "Isem tal-utent jew password ħażin",
  "mn": "Хэрэглэгчийн нэр эсвэл нууц үг буруу байна",
  "my": "အသုံးပြုသူအမည် သို့မဟုတ် စကားဝှက် မှားနေသည်",
  "ne": "प्रयोगकर्ता नाम वा पासवर्ड गलत छ",
  "nb": "Feil brukernavn eller passord",
  "nn": "Feil brukarnamn eller passord",
  "uz": "Foydalanuvchi nomi yoki parol noto‘g‘ri",
  "pa": "ਵਰਤੋਂਕਾਰ ਨਾਮ ਜਾਂ ਪਾਸਵਰਡ ਗਲਤ ਹੈ",
  "sr": "Погрешно корисничко име или лозинка",
  "si": "පරිශීලක නාමය හෝ මුරපදය වැරදිය",
  "sk": "Nesprávne používateľské meno alebo heslo",
  "sl": "Napačno uporabniško ime ali geslo",
  "sv": "Fel användarnamn eller lösenord",
  "sw": "Jina la mtumiaji au nenosiri si sahihi",
  "ta": "பயனர் பெயர் அல்லது கடவுச்சொல் தவறானது",
  "te": "వినియోగదారు పేరు లేదా పాస్‌వర్డ్ తప్పు",
  "th": "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง",
  "ur": "صارف نام یا پاس ورڈ غلط ہے"
};
  for (var eup in ERR_USER_PASS_I18N){
    if (!Object.prototype.hasOwnProperty.call(ERR_USER_PASS_I18N, eup)) continue;
    if (!TRANSLATIONS[eup]) TRANSLATIONS[eup] = {};
    TRANSLATIONS[eup].errUserPass = ERR_USER_PASS_I18N[eup];
  }

  global.LANG_LIST = LANG_LIST;
  global.TRANSLATIONS = TRANSLATIONS;
  global.setLang = setLang;
  global.getLang = getLang;
  global.t = (typeof t2 === 'function') ? t2 : t;
  global.applyI18n = applyI18n;
  global.britishize = britishize;
  global.americize = americize;

  // 所有补丁脚本（lang-late.js 等）加载完再刷一遍，确保后加文案也是当前语言
  global.addEventListener('load', function(){
    try { applyI18n(document); } catch (e) {}
  });

  // 站内链接自动带上语言前缀：/play/home → /zh-CN/play/home
  // 用点击拦截而不是改 href，动态渲染出来的链接也能覆盖
  function hasLangPrefix(h){
    var seg = String(h).split('/')[1] || '';
    if (!seg) return false;
    var low = seg.toLowerCase(), prim = low.split('-')[0];
    for (var i = 0; i < LANG_LIST.length; i++){
      var c = LANG_LIST[i].code.toLowerCase();
      if (c === low || c === prim) return true;
    }
    return false;
  }
  document.addEventListener('click', function(e){
    if (window.SNAKE_STATIC) return;
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!a) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (a.target && a.target !== '_self') return;
    var h = a.getAttribute('href') || '';
    if (h.charAt(0) !== '/' || h.charAt(1) === '/') return;   // 站外相对协议地址不动
    if (h.indexOf('/u/') === 0 || h.indexOf('/api/') === 0) return;
    if (hasLangPrefix(h)) return;
    e.preventDefault();
    location.href = '/' + CURRENT + h;
  });
})(window);
