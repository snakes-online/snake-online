/* 贪吃蛇年度报告：读取 /api/annual，渲染竖屏故事卡片，并生成可保存的海报 */
(function () {
  'use strict';

  var L = {
    en: {
      annualEntry: 'Year in review',
      annualKickerGames: 'Appearances',
      annualKickerBest: 'Highlight',
      annualKickerScore: 'Apple tally',
      annualKickerSkin: 'Skin style',
      annualKickerDeath: 'Cause of exit',
      annualKickerMode: 'Favourite mode',
      annualStatOwned: 'Skins owned',
      annualPageTitle: 'Snake Online — Year in Review',
      annualBack: 'Back to lobby',
      annualLoading: 'Flipping through your year of snake…',
      annualNeedLoginTitle: 'Log in to see your year in review',
      annualNeedLoginDesc: 'Your annual report lives on your account. Sign in and take a look.',
      annualGuestTitle: 'Guests do not have a year in review yet',
      annualGuestDesc: 'Sign up for an account to keep yearly stats and unlock your report.',
      annualGoLogin: 'Log in',
      annualGoRegister: 'Sign up / Log in',
      annualBackHome: 'Back to home',
      annualErrorTitle: 'Your report slipped away',
      annualErrorDesc: 'The network took a nap. Give it another try.',
      annualRetry: 'Try again',
      annualCoverTitle: 'Snake Year in Review',
      annualCoverSub: 'Every turn and every apple counted this year.',
      annualCoverStart: 'Open my year in review',
      annualCoverGlobalActive: 'Players with {year} records: {n}. Points eaten together: {score}.',
      annualCoverGlobalQuiet: '{n} players are in the nest. Be the first to write a {year} story.',
      annualPrev: 'Previous',
      annualNext: 'Next',
      annualFinish: 'See my title',
      annualSwipeHint: 'Swipe, scroll or use arrow keys to continue',
      annualFinalTitle: 'Your title of the year',
      annualFinalGames: 'Rounds',
      annualFinalBest: 'Best score',
      annualFinalScore: 'Total score',
      annualSavePoster: 'Save poster',
      annualPosterAlt: 'Snake Online year-in-review poster',
      annualCopyShare: 'Copy share text',
      annualReplay: 'Replay',
      annualBackLobby: 'Back to lobby',
      annualPosterSaved: 'Poster saved',
      annualShareCopied: 'Copied to clipboard',
      annualShareFail: 'Copy failed — try saving the poster instead',
      annualUnitGames: 'rounds',
      annualUnitScore: 'pts',
      annualStatDays: 'Active days',
      annualStatDuration: 'Time played',
      annualStatFirst: 'First appearance',
      annualStatLevel: 'Level',
      annualStatCoins: 'Coins',
      annualStatStreak: 'Check-in streak',
      annualStatGlobalScore: 'Server yearly score',
      annualStatPlayers: 'Players',
      annualStatAvg: 'Avg / round',
      annualStatRank: 'Server rank',
      annualStatXp: 'Total XP',
      annualGamesTitle: 'Every round counts',
      annualGamesDesc: 'You showed up on {days} days and swam for {dur} in total.',
      annualGamesLegacyDesc: 'New 2026 round records are not in yet — here is your history so far.',
      annualLegacyNote: 'Your yearly log starts from now on. Go play a round to fill it!',
      annualBestTitle: 'What a bite!',
      annualBestDesc: 'Your best score this year is {best} points.',
      annualBestZeroDesc: 'No high score yet. One more round and it is yours.',
      annualRankValue: '#{rank} / {total}',
      annualTopPct: 'Ahead of {pct}% of players',
      annualUnranked: 'Not on the board yet — the next round is your chance.',
      annualScoreTitle: 'Every apple went in',
      annualScoreDescExact: '{total} points this year, averaging {avg} per round.',
      annualScoreDescLegacy: '{total} points in total so far (including earlier records).',
      annualSkinTitle: 'New skin, new mood',
      annualSkinDescTop: 'Your favourite skin this year: “{skin}”, worn for {n} rounds.',
      annualSkinTieValue: 'Style switcher',
      annualSkinTieDesc: 'Your most-worn skins are tied: {skins}, {n} rounds each.',
      annualSkinDescCurrent: 'Your current skin is “{skin}”. Try a new one for the next round.',
      annualDeathTitle: 'How your snake usually goes',
      annualDeathDesc: 'Most often: {reason}, {n} times.',
      annualDeathTieValue: 'All tied',
      annualDeathTieDesc: '{reasons} are tied for the top — {n} times each.',
      annualDeathTieQuip: 'A very fair spread of endings — no single cause ran away with it.',
      annualDeathLegacyDesc: 'No official death log yet. May your snake live long and prosper.',
      annualNoDeathValue: 'Still going strong',
      annualNoDeathNote: 'No death recorded this year — keep it up!',
      annualListSep: ', ',
      annualDeathQuip_wall: 'Strong boundaries — just turn a little earlier next time.',
      annualDeathQuip_self: 'Your toughest rival turned out to be yourself.',
      annualDeathQuip_other: 'Busy nest — keep an eye on the road.',
      annualDeathQuip_headOn: 'Head-on in a narrow lane — maybe yield next time.',
      annualDeathQuip_quit: 'Swift like the wind — stay a little longer next time.',
      annualModeTitle: 'Your favourite hangout',
      annualModeDesc: 'Mostly seen in “{mode}”, {n} rounds.',
      annualModeTieValue: 'A bit of everything',
      annualModeTieDesc: 'Tied for the top: {modes}, {n} rounds each.',
      annualModeLegacyDesc: 'No mode log yet. Pick your favourite room in the lobby.',
      annualGlobalGames: 'The server played {n} recorded rounds this year.',
      annualModeQuiet: 'No rounds logged yet — the season opens with your first round.',
      annualFinaleDesc: 'In {year}, you wrote your snake story with {score} points, {games} rounds and a high score of {best}.',
      annualFinaleDescLegacy: 'In {year}, your total score is {score} points and your high score is {best}. The next chapter is yours to write.',
      annualShareText: '{name}\'s {year} Snake Online year in review: {title}! Best score {best}, total {score} points, {games} rounds. Join me at snake-online.pc.ci',
      annualDurSec: '{n} sec',
      annualDurMin: '{m} min',
      annualDurHour: '{h} h {m} min',
      annualDurHourOnly: '{h} h',
      annualSkin_classic: 'Classic',
      annualSkin_neon: 'Neon purple',
      annualSkin_ice: 'Ice blue',
      annualSkin_lime: 'Lime green',
      annualSkin_gold: 'Gold',
      annualSkin_rose: 'Rose',
      annualSkin_rainbow: 'Rainbow',
      annualSkin_shadow: 'Ink',
      annualDeath_wall: 'Hit the wall',
      annualDeath_self: 'Bit yourself',
      annualDeath_other: 'Hit another snake',
      annualDeath_headOn: 'Head-on crash',
      annualDeath_quit: 'Left midway',
      annualMode_public: 'Public mega room',
      annualMode_solo: 'Solo vs AI',
      annualMode_room: 'Private room',
      annualTitle_legend: 'Snake Legend',
      annualTitle_master: 'Nest Overlord',
      annualTitle_expert: 'Corner Master',
      annualTitle_regular: 'Apple Grove Regular',
      annualTitle_rookie: 'Rising Snake',
      annualTitle_sleeper: 'Sleeping Snake'
    },
    'zh-CN': {
      annualEntry: '年度报告',
      annualKickerGames: '出没记录',
      annualKickerBest: '高光时刻',
      annualKickerScore: '干饭战绩',
      annualKickerSkin: '蛇皮风格',
      annualKickerDeath: '年度死法',
      annualKickerMode: '常驻模式',
      annualStatOwned: '拥有皮肤',
      annualPageTitle: '贪吃蛇年度报告',
      annualBack: '返回大厅',
      annualLoading: '正在翻阅你的蛇年档案…',
      annualNeedLoginTitle: '先登录，才能查看你的年度报告',
      annualNeedLoginDesc: '年度报告只记录在账号里，登录后就能查看。',
      annualGuestTitle: '游客还没有年度报告',
      annualGuestDesc: '注册账号后，你的年度数据会被保存，明年再来看看。',
      annualGoLogin: '去登录',
      annualGoRegister: '去注册 / 登录',
      annualBackHome: '返回首页',
      annualErrorTitle: '年度报告走丢了',
      annualErrorDesc: '网络开小差了，稍后再试一次吧。',
      annualRetry: '重新加载',
      annualCoverTitle: '贪吃蛇年度报告',
      annualCoverSub: '这一年的每一次转弯、每一颗果子，都算数。',
      annualCoverStart: '开启我的年度报告',
      annualCoverGlobalActive: '全服已有 {n} 位玩家在 {year} 留下记录，一共吃掉 {score} 分。',
      annualCoverGlobalQuiet: '全服 {n} 位玩家已就位，等你来写下第一笔 {year} 记录。',
      annualPrev: '上一页',
      annualNext: '下一页',
      annualFinish: '查看年度称号',
      annualSwipeHint: '滑动、滚动或按方向键继续',
      annualFinalTitle: '你的年度称号',
      annualFinalGames: '对局',
      annualFinalBest: '最高分',
      annualFinalScore: '累计得分',
      annualSavePoster: '保存年度海报',
      annualPosterAlt: '贪吃蛇年度报告海报',
      annualCopyShare: '复制分享文案',
      annualReplay: '再看一次',
      annualBackLobby: '返回大厅',
      annualPosterSaved: '海报已保存',
      annualShareCopied: '已复制到剪贴板',
      annualShareFail: '复制失败，可以保存海报后手动分享',
      annualUnitGames: '局',
      annualUnitScore: '分',
      annualStatDays: '活跃天数',
      annualStatDuration: '累计游玩',
      annualStatFirst: '首次出没',
      annualStatLevel: '当前等级',
      annualStatCoins: '金币',
      annualStatStreak: '连续签到',
      annualStatGlobalScore: '全服年度得分',
      annualStatPlayers: '全服玩家',
      annualStatAvg: '平均每局',
      annualStatRank: '全服排名',
      annualStatXp: '累计经验',
      annualGamesTitle: '每一次开局，都算数',
      annualGamesDesc: '今年你活跃了 {days} 天，累计游了 {dur}。',
      annualGamesLegacyDesc: '2026 年新的对局记录还没开始积累，先看看你的历史战绩吧。',
      annualLegacyNote: '年度记录从今天开始累积，快去开一局刷新它！',
      annualBestTitle: '这一口，吃得漂亮',
      annualBestDesc: '今年你的最高分是 {best} 分。',
      annualBestZeroDesc: '还没有最高分记录，下一局就是你的。',
      annualRankValue: '第 {rank} 名 / 共 {total} 人',
      annualTopPct: '超过了 {pct}% 的玩家',
      annualUnranked: '还没有上榜，下一局就是机会。',
      annualScoreTitle: '每一颗果子，都进了肚子',
      annualScoreDescExact: '今年累计得分 {total}，平均每局 {avg} 分。',
      annualScoreDescLegacy: '目前累计 {total} 分（包含历史累计），今年还没有新的得分记录。',
      annualSkinTitle: '换一身蛇皮，换一种心情',
      annualSkinDescTop: '今年你最常穿「{skin}」，穿了 {n} 局。',
      annualSkinTieValue: '风格百变',
      annualSkinTieDesc: '今年常穿的皮肤并列最多：{skins}，各 {n} 局。',
      annualSkinDescCurrent: '你现在的皮肤是「{skin}」，换上新皮肤再战几局吧。',
      annualDeathTitle: '你的蛇生，通常这样收场',
      annualDeathDesc: '最常以「{reason}」收场，共 {n} 次。',
      annualDeathTieValue: '不分上下',
      annualDeathTieDesc: '{reasons}并列最多，各 {n} 次。',
      annualDeathTieQuip: '死法雨露均沾，谁也没占上风。',
      annualDeathLegacyDesc: '今年还没有正式的死因记录，愿你的蛇生一路平安。',
      annualNoDeathValue: '平安无事',
      annualNoDeathNote: '今年没有留下死因记录，继续保持！',
      annualListSep: '、',
      annualDeathQuip_wall: '边界感很强，下次记得早点转弯。',
      annualDeathQuip_self: '最大的对手，原来是自己。',
      annualDeathQuip_other: '蛇多的地方，记得看路。',
      annualDeathQuip_headOn: '狭路相逢，下次让一让。',
      annualDeathQuip_quit: '来去如风，下次多游一会儿。',
      annualModeTitle: '你最常出没的地方',
      annualModeDesc: '最常在「{mode}」出没，共 {n} 局。',
      annualModeTieValue: '各有所爱',
      annualModeTieDesc: '并列最多：{modes}，各 {n} 局。',
      annualModeLegacyDesc: '还没有模式记录，去大厅挑一个喜欢的模式吧。',
      annualGlobalGames: '全服今年共记录了 {n} 局对战。',
      annualModeQuiet: '全服还没有记录到对局，你的第一局将为今年开场。',
      annualFinaleDesc: '{year} 年，你用 {score} 分、{games} 局和 {best} 分的最高纪录，写下了自己的蛇生。',
      annualFinaleDescLegacy: '{year} 年，你的累计得分是 {score} 分，最高分 {best} 分。新的蛇生故事，等你来写。',
      annualShareText: '{name} 的 {year} 贪吃蛇年度报告：{title}！最高分 {best}，累计 {score} 分，{games} 局。来 snake-online.pc.ci 一起玩～',
      annualDurSec: '{n} 秒',
      annualDurMin: '{m} 分钟',
      annualDurHour: '{h} 小时 {m} 分钟',
      annualDurHourOnly: '{h} 小时',
      annualSkin_classic: '经典原色',
      annualSkin_neon: '霓虹紫',
      annualSkin_ice: '冰蓝',
      annualSkin_lime: '柠檬绿',
      annualSkin_gold: '黄金',
      annualSkin_rose: '玫瑰',
      annualSkin_rainbow: '彩虹',
      annualSkin_shadow: '墨影',
      annualDeath_wall: '撞墙',
      annualDeath_self: '咬到自己',
      annualDeath_other: '撞到别人',
      annualDeath_headOn: '迎头相撞',
      annualDeath_quit: '中途退场',
      annualMode_public: '百人公共大房间',
      annualMode_solo: '单人模式（对战派派）',
      annualMode_room: '好友房间',
      annualTitle_legend: '蛇界传说',
      annualTitle_master: '蛇窟霸主',
      annualTitle_expert: '弯道高手',
      annualTitle_regular: '果林常客',
      annualTitle_rookie: '新晋小蛇',
      annualTitle_sleeper: '沉睡的小蛇'
    },
    'zh-TW': {
      annualEntry: '年度報告',
      annualKickerGames: '出沒記錄',
      annualKickerBest: '高光時刻',
      annualKickerScore: '乾飯戰績',
      annualKickerSkin: '蛇皮風格',
      annualKickerDeath: '年度死法',
      annualKickerMode: '常駐模式',
      annualStatOwned: '擁有皮膚',
      annualPageTitle: '貪吃蛇年度報告',
      annualBack: '返回大廳',
      annualLoading: '正在翻閱你的蛇年檔案…',
      annualNeedLoginTitle: '先登入，才能查看你的年度報告',
      annualNeedLoginDesc: '年度報告只記錄在帳號裡，登入後就能查看。',
      annualGuestTitle: '遊客還沒有年度報告',
      annualGuestDesc: '註冊帳號後，你的年度資料會被保存，明年再來看看。',
      annualGoLogin: '去登入',
      annualGoRegister: '去註冊 / 登入',
      annualBackHome: '返回首頁',
      annualErrorTitle: '年度報告走丟了',
      annualErrorDesc: '網路開小差了，稍後再試一次吧。',
      annualRetry: '重新載入',
      annualCoverTitle: '貪吃蛇年度報告',
      annualCoverSub: '這一年的每一次轉彎、每一顆果子，都算數。',
      annualCoverStart: '開啟我的年度報告',
      annualCoverGlobalActive: '全服已有 {n} 位玩家在 {year} 留下記錄，一共吃掉 {score} 分。',
      annualCoverGlobalQuiet: '全服 {n} 位玩家已就位，等你來寫下第一筆 {year} 記錄。',
      annualPrev: '上一頁',
      annualNext: '下一頁',
      annualFinish: '查看年度稱號',
      annualSwipeHint: '滑動、滾動或按方向鍵繼續',
      annualFinalTitle: '你的年度稱號',
      annualFinalGames: '對局',
      annualFinalBest: '最高分',
      annualFinalScore: '累計得分',
      annualSavePoster: '儲存年度海報',
      annualPosterAlt: '貪吃蛇年度報告海報',
      annualCopyShare: '複製分享文案',
      annualReplay: '再看一次',
      annualBackLobby: '返回大廳',
      annualPosterSaved: '海報已儲存',
      annualShareCopied: '已複製到剪貼簿',
      annualShareFail: '複製失敗，可以儲存海報後手動分享',
      annualUnitGames: '局',
      annualUnitScore: '分',
      annualStatDays: '活躍天數',
      annualStatDuration: '累計遊玩',
      annualStatFirst: '首次出沒',
      annualStatLevel: '目前等級',
      annualStatCoins: '金幣',
      annualStatStreak: '連續簽到',
      annualStatGlobalScore: '全服年度得分',
      annualStatPlayers: '全服玩家',
      annualStatAvg: '平均每局',
      annualStatRank: '全服排名',
      annualStatXp: '累計經驗',
      annualGamesTitle: '每一次開局，都算數',
      annualGamesDesc: '今年你活躍了 {days} 天，累計遊了 {dur}。',
      annualGamesLegacyDesc: '2026 年新的對局記錄還沒開始累積，先看看你的歷史戰績吧。',
      annualLegacyNote: '年度記錄從今天開始累積，快去開一局刷新它！',
      annualBestTitle: '這一局，吃得漂亮',
      annualBestDesc: '今年你的最高分是 {best} 分。',
      annualBestZeroDesc: '還沒有最高分記錄，下一局就是你的。',
      annualRankValue: '第 {rank} 名 / 共 {total} 人',
      annualTopPct: '超過了 {pct}% 的玩家',
      annualUnranked: '還沒有上榜，下一局就是機會。',
      annualScoreTitle: '每一顆果子，都進了肚子',
      annualScoreDescExact: '今年累計得分 {total}，平均每局 {avg} 分。',
      annualScoreDescLegacy: '目前累計 {total} 分（包含歷史累計），今年還沒有新的得分記錄。',
      annualSkinTitle: '換一身蛇皮，換一種心情',
      annualSkinDescTop: '今年你最常穿「{skin}」，穿了 {n} 局。',
      annualSkinTieValue: '風格百變',
      annualSkinTieDesc: '今年常穿的皮膚並列最多：{skins}，各 {n} 局。',
      annualSkinDescCurrent: '你現在的皮膚是「{skin}」，換上新皮膚再戰幾局吧。',
      annualDeathTitle: '你的蛇生，通常這樣收場',
      annualDeathDesc: '最常以「{reason}」收場，共 {n} 次。',
      annualDeathTieValue: '不分上下',
      annualDeathTieDesc: '{reasons}並列最多，各 {n} 次。',
      annualDeathTieQuip: '死法雨露均霑，誰也沒佔上風。',
      annualDeathLegacyDesc: '今年還沒有正式的死因記錄，願你的蛇生一路平安。',
      annualNoDeathValue: '平安無事',
      annualNoDeathNote: '今年沒有留下死因記錄，繼續保持！',
      annualListSep: '、',
      annualDeathQuip_wall: '邊界感很強，下次記得早點轉彎。',
      annualDeathQuip_self: '最大的對手，原來是自己。',
      annualDeathQuip_other: '蛇多的地方，記得看路。',
      annualDeathQuip_headOn: '狹路相逢，下次讓一讓。',
      annualDeathQuip_quit: '來去如風，下次多遊一會兒。',
      annualModeTitle: '你最常出沒的地方',
      annualModeDesc: '最常在「{mode}」出沒，共 {n} 局。',
      annualModeTieValue: '各有所愛',
      annualModeTieDesc: '並列最多：{modes}，各 {n} 局。',
      annualModeLegacyDesc: '還沒有模式記錄，去大廳挑一個喜歡的模式吧。',
      annualGlobalGames: '全服今年共記錄了 {n} 局對戰。',
      annualModeQuiet: '全服還沒有記錄到對局，你的第一局將為今年開場。',
      annualFinaleDesc: '{year} 年，你用 {score} 分、{games} 局和 {best} 分的最高紀錄，寫下了自己的蛇生。',
      annualFinaleDescLegacy: '{year} 年，你的累計得分是 {score} 分，最高分 {best} 分。新的蛇生故事，等你來寫。',
      annualShareText: '{name} 的 {year} 貪吃蛇年度報告：{title}！最高分 {best}，累計 {score} 分，{games} 局。來 snake-online.pc.ci 一起玩～',
      annualDurSec: '{n} 秒',
      annualDurMin: '{m} 分鐘',
      annualDurHour: '{h} 小時 {m} 分鐘',
      annualDurHourOnly: '{h} 小時',
      annualSkin_classic: '經典原色',
      annualSkin_neon: '霓虹紫',
      annualSkin_ice: '冰藍',
      annualSkin_lime: '檸檬綠',
      annualSkin_gold: '黃金',
      annualSkin_rose: '玫瑰',
      annualSkin_rainbow: '彩虹',
      annualSkin_shadow: '墨影',
      annualDeath_wall: '撞牆',
      annualDeath_self: '咬到自己',
      annualDeath_other: '撞到別人',
      annualDeath_headOn: '迎頭相撞',
      annualDeath_quit: '中途退場',
      annualMode_public: '百人公共大房間',
      annualMode_solo: '單人模式（對戰派派）',
      annualMode_room: '好友房間',
      annualTitle_legend: '蛇界傳說',
      annualTitle_master: '蛇窟霸主',
      annualTitle_expert: '彎道高手',
      annualTitle_regular: '果林常客',
      annualTitle_rookie: '新晉小蛇',
      annualTitle_sleeper: '沉睡的小蛇'
    }
  };

  var T = window.TRANSLATIONS || (window.TRANSLATIONS = {});
  Object.keys(L).forEach(function (code) {
    var d = T[code] || (T[code] = {});
    Object.keys(L[code]).forEach(function (k) { d[k] = L[code][k]; });
  });

  function t(key, vars) {
    if (window.t) return window.t(key, vars);
    var lang = currentLang();
    var dict = L[lang] || L.en;
    var s = dict[key] || (L.en && L.en[key]) || key;
    if (vars) s = s.replace(/\{(\w+)\}/g, function (m, k) { return vars[k] != null ? String(vars[k]) : m; });
    return s;
  }
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function currentLang() {
    var seg = '';
    try { seg = String((location.pathname.match(/^\/([^\/]+)(?:\/|$)/) || [])[1] || '').toLowerCase(); } catch (e) {}
    var prefix = { 'zh':'zh-CN', 'zh-cn':'zh-CN', 'zh-hans':'zh-CN', 'zh-tw':'zh-TW', 'zh-hk':'zh-TW', 'zh-mo':'zh-TW', 'zh-hant':'zh-TW' };
    if (prefix[seg]) return prefix[seg];
    if (/^[a-z]{2}(?:-[a-z]{2,4})?$/i.test(seg) && seg !== 'api') return 'en';
    var l = '';
    try { l = (window.getLang && window.getLang()) || localStorage.getItem('snakeLang') || ''; } catch (e) {}
    if (l) return l.toLowerCase().indexOf('zh') === 0 ? l : 'en';
    return document.documentElement.lang || 'en';
  }
  function fmtNum(n) {
    n = Number(n) || 0;
    try { return n.toLocaleString(currentLang()); } catch (e) { return String(n); }
  }
  function cssVar(name) {
    try { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); } catch (e) { return ''; }
  }
  function fmtDur(sec) {
    sec = Math.max(0, Math.round(Number(sec) || 0));
    if (sec < 60) return t('annualDurSec', { n: sec });
    var m = Math.floor(sec / 60);
    if (m < 60) return t('annualDurMin', { m: m });
    var h = Math.floor(m / 60), mm = m % 60;
    return mm ? t('annualDurHour', { h: h, m: mm }) : t('annualDurHourOnly', { h: h });
  }
  function fmtDate(ts) {
    if (!ts) return '—';
    var d = new Date(Number(ts));
    if (isNaN(d.getTime())) return '—';
    try { return d.toLocaleDateString(currentLang(), { month: 'short', day: 'numeric' }); }
    catch (e) { return (d.getMonth() + 1) + '/' + d.getDate(); }
  }

  var SKIN_KEYS = {
    classic: 'classic', neon: 'neon', ice: 'ice', lime: 'lime',
    gold: 'gold', rose: 'rose', rainbow: 'rainbow', shadow: 'shadow'
  };
  var SKIN_COLORS = {
    classic: '', neon: '#a855f7', ice: '#38bdf8', lime: '#a3e635',
    gold: '#facc15', rose: '#fb7185', rainbow: '', shadow: '#f8fafc'
  };
  var DEATH_EMOJI = { deadWall: '🧱', deadSelf: '🌀', deadOther: '💥', headOn: '💥', quit: '🚪' };
  var DEATH_KEYS = {
    deadWall: 'annualDeath_wall', deadSelf: 'annualDeath_self', deadOther: 'annualDeath_other',
    headOn: 'annualDeath_headOn', quit: 'annualDeath_quit'
  };
  var DEATH_QUIPS = {
    deadWall: 'annualDeathQuip_wall', deadSelf: 'annualDeathQuip_self', deadOther: 'annualDeathQuip_other',
    headOn: 'annualDeathQuip_headOn', quit: 'annualDeathQuip_quit'
  };
  var MODE_EMOJI = { public: '🌍', solo: '🤖', room: '🏠' };
  var MODE_KEYS = { public: 'annualMode_public', solo: 'annualMode_solo', room: 'annualMode_room' };

  function skinName(id) {
    var k = SKIN_KEYS[id] ? 'annualSkin_' + SKIN_KEYS[id] : 'annualSkin_classic';
    return t(k);
  }
  function skinColorCss(id) {
    if (id === 'rainbow') return 'linear-gradient(135deg,#f472b6,#fbbf24,#34d399,#60a5fa,#a78bfa)';
    if (id === 'classic') return cssVar('--accent') || '#5b8cff';
    return SKIN_COLORS[id] || cssVar('--accent') || '#5b8cff';
  }
  function deathLabel(key) { return DEATH_KEYS[key] ? t(DEATH_KEYS[key]) : String(key || t('annualDeath_quit')); }
  function deathEmoji(key) { return DEATH_EMOJI[key] || '💀'; }
  function modeLabel(key) { return MODE_KEYS[key] ? t(MODE_KEYS[key]) : String(key || t('annualMode_room')); }
  function modeEmoji(key) { return MODE_EMOJI[key] || '🎮'; }
  function topTied(list) {
    if (!list || !list.length) return [];
    var max = list[0].n;
    return list.filter(function (x) { return x.n === max; });
  }
  function joinLabels(items, labelFn) {
    return items.map(function (x) { return labelFn(x.key); }).join(t('annualListSep'));
  }

  var state = { data: null, slide: 0, posterUrl: '', titleKey: 'annualTitle_rookie', toastTimer: 0, wheelLock: 0, touchY: 0 };

  function applyStatic() {
    var lang = currentLang();
    document.documentElement.lang = lang;
    document.documentElement.dir = /^(ar|fa|he|ur)(-|$)/i.test(lang) ? 'rtl' : 'ltr';
    if (window.applyI18n) { try { window.applyI18n(document); } catch (e) {} return; }
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      var k = el.getAttribute('data-i18n');
      var v = t(k);
      if (v !== k) el.textContent = v;
    });
    var img = $('posterImg');
    if (img) img.alt = t('annualPosterAlt');
  }

  function apiBase() {
    return /^https?:$/.test(location.protocol) ? '' : 'https://snake-online.pc.ci';
  }
  function getToken() {
    try { return localStorage.getItem('snakeToken') || ''; } catch (e) { return ''; }
  }
  function fetchAnnual() {
    var headers = {};
    var tok = getToken();
    if (tok) headers.Authorization = 'Bearer ' + tok;
    return fetch(apiBase() + '/api/annual', { credentials: 'include', headers: headers, cache: 'no-store' })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) { return { status: r.status, body: j }; });
      });
  }

  function showPanel(id) {
    ['annualLoading', 'annualLogin', 'annualError', 'annualCover', 'annualStory', 'annualFinale'].forEach(function (x) {
      var el = $(x);
      if (el) el.classList.toggle('hidden', x !== id);
    });
  }

  function setAvatar(el, data) {
    if (!el) return;
    el.textContent = '';
    if (data && data.av) {
      var img = document.createElement('img');
      img.alt = '';
      img.referrerPolicy = 'no-referrer';
      img.src = data.av;
      img.onerror = function () { img.remove(); el.textContent = String((data.user || '?').slice(0, 1)); };
      el.appendChild(img);
    } else {
      el.textContent = String((data && data.user) || '?').slice(0, 1).toUpperCase();
    }
  }

  function load() {
    showPanel('annualLoading');
    fetchAnnual().then(function (res) {
      var d = res.body || {};
      if (res.status === 401 || d.key === 'notLoggedIn') return showLogin(false);
      if (res.status === 403 && (d.key === 'guestNoAnnual' || d.guest)) return showLogin(true);
      if (res.status !== 200 || !d.ok) throw new Error(d.msg || ('HTTP ' + res.status));
      state.data = d;
      onData(d);
    }).catch(function (e) {
      var desc = t('annualErrorDesc');
      if (e && e.message) desc += ' (' + e.message + ')';
      var el = $('annualErrorDesc');
      if (el) el.textContent = desc;
      showPanel('annualError');
    });
  }

  function showLogin(isGuest) {
    $('annualLoginTitle').textContent = t(isGuest ? 'annualGuestTitle' : 'annualNeedLoginTitle');
    $('annualLoginDesc').textContent = t(isGuest ? 'annualGuestDesc' : 'annualNeedLoginDesc');
    var go = document.querySelector('#annualLogin .annual-btn.primary');
    if (go) go.textContent = t(isGuest ? 'annualGoRegister' : 'annualGoLogin');
    showPanel('annualLogin');
  }

  function onData(d) {
    var year = String(d.year || new Date().getFullYear());
    ['topYear', 'coverYear', 'coverYearTag'].forEach(function (id) { if ($(id)) $(id).textContent = year; });
    setAvatar($('coverAvatar'), d);
    $('coverUserName').textContent = d.user || '';
    $('coverUserLv').textContent = 'Lv.' + (d.lv || 1);
    var active = Number(d.global && d.global.activePlayers) || 0;
    $('coverGlobal').textContent = active > 0
      ? t('annualCoverGlobalActive', { n: fmtNum(active), year: year, score: fmtNum(d.global.score || 0) })
      : t('annualCoverGlobalQuiet', { n: fmtNum((d.global && d.global.players) || d.totalPlayers || 0), year: year });
    state.slides = buildSlides(d);
    var track = $('slidesTrack');
    track.innerHTML = state.slides.join('');
    var dots = $('storyProgress');
    dots.innerHTML = state.slides.map(function (_, i) {
      return '<button type="button" class="progress-dot" data-i="' + i + '" aria-label="' + esc(t('annualPageTitle') + ' ' + (i + 1)) + '"></button>';
    }).join('');
    showPanel('annualCover');
  }

  function statCards(items) {
    return '<div class="stat-grid">' + items.map(function (x) {
      return '<div class="stat-card"><b>' + esc(x.v) + '</b><span>' + esc(x.l) + '</span></div>';
    }).join('') + '</div>';
  }

  function bars(list, labelFn) {
    var max = Math.max(1, Number(list[0] && list[0].n) || 1);
    return '<div class="bars">' + list.map(function (item) {
      var pct = Math.max(4, Math.min(100, Math.round((Number(item.n) || 0) / max * 100)));
      return '<div class="bar-row"><span class="bar-label">' + esc(labelFn(item.key)) + '</span>' +
        '<div class="bar-track"><i style="--w:' + pct + '%"></i></div>' +
        '<span class="bar-num">' + esc(fmtNum(item.n)) + '</span></div>';
    }).join('') + '</div>';
  }

  function skinSvg(id) {
    var isRainbow = id === 'rainbow';
    var color = SKIN_COLORS[id] || cssVar('--accent') || '#5b8cff';
    var stroke = isRainbow ? 'url(#skinRainbowGrad)' : color;
    var defs = isRainbow
      ? '<defs><linearGradient id="skinRainbowGrad" x1="0" y1="0" x2="1" y2="0">' +
        '<stop offset="0" stop-color="#f472b6"/><stop offset=".28" stop-color="#fbbf24"/>' +
        '<stop offset=".55" stop-color="#34d399"/><stop offset=".78" stop-color="#60a5fa"/>' +
        '<stop offset="1" stop-color="#a78bfa"/></linearGradient></defs>'
      : '';
    return '<svg class="skin-snake" viewBox="0 0 330 180" aria-hidden="true">' + defs +
      '<path class="skin-body" d="M30 138 C 74 62, 132 164, 184 104 C 222 60, 270 74, 290 100" stroke="' + stroke + '"/>' +
      '<circle cx="297" cy="104" r="17" fill="' + stroke + '"/>' +
      '<circle class="skin-eye" cx="304" cy="98" r="4.2"/>' +
      '<path d="M312 106 q 9 0 12 4" fill="none" stroke="var(--danger)" stroke-width="3" stroke-linecap="round"/>' +
      '</svg>';
  }

  function slideHtml(index, total, kicker, valueHtml, title, desc, extra, isTextValue) {
    var year = state.data && state.data.year ? state.data.year : '';
    return '<article class="annual-slide" data-index="' + index + '">' +
      '<div class="slide-inner">' +
      '<div class="slide-top"><span><span class="slide-no">' + String(index + 1).padStart(2, '0') + '</span> / ' + String(total).padStart(2, '0') + '</span>' +
      '<span>' + esc(kicker) + '</span><span class="slide-year">' + esc(year) + '</span></div>' +
      '<div class="slide-value' + (isTextValue ? ' text' : '') + '">' + valueHtml + '</div>' +
      '<h2 class="slide-title">' + esc(title) + '</h2>' +
      '<p class="slide-desc">' + esc(desc) + '</p>' +
      '<div class="slide-extra">' + extra + '</div>' +
      '</div></article>';
  }

  function buildSlides(d) {
    var s = d.stats || {};
    var exact = !!s.exact;
    var slides = [];
    var total = 6;

    // 1. 对局次数
    var gamesValue = esc(fmtNum(s.games || 0)) + '<span class="unit">' + esc(t('annualUnitGames')) + '</span>';
    var gamesDesc = exact
      ? t('annualGamesDesc', { days: s.activeDays || 0, dur: fmtDur(s.totalSeconds || 0) })
      : t('annualGamesLegacyDesc');
    var gamesExtra = exact
      ? statCards([
          { v: String(s.activeDays || 0), l: t('annualStatDays') },
          { v: fmtDur(s.totalSeconds || 0), l: t('annualStatDuration') },
          { v: fmtDate(s.firstPlayAt), l: t('annualStatFirst') }
        ])
      : statCards([
          { v: 'Lv.' + (d.lv || 1), l: t('annualStatLevel') },
          { v: fmtNum(d.coins || 0), l: t('annualStatCoins') },
          { v: String(d.streak || 0), l: t('annualStatStreak') }
        ]) + '<div class="slide-note" style="margin-top:10px">' + esc(t('annualLegacyNote')) + '</div>';
    slides.push(slideHtml(0, total, t('annualKickerGames'), gamesValue, t('annualGamesTitle'), gamesDesc, gamesExtra, false));

    // 2. 最高分
    var best = Number(s.bestScore) || 0;
    var rank = Number(d.rank) || 0;
    var players = Math.max(1, Number(d.totalPlayers) || 1);
    var pct = rank > 0 ? Math.max(0, Math.min(100, Math.round((players - rank) / players * 100))) : 0;
    var bestValue = esc(fmtNum(best)) + '<span class="unit">' + esc(t('annualUnitScore')) + '</span>';
    var bestDesc = best > 0 ? t('annualBestDesc', { best: fmtNum(best) }) : t('annualBestZeroDesc');
    var bestExtra = rank > 0
      ? '<div class="rank-box">' +
        '<div class="rank-row"><span>' + esc(t('annualStatRank')) + '</span><strong>' + esc(t('annualRankValue', { rank: rank, total: d.totalPlayers || players })) + '</strong></div>' +
        '<div class="rank-bar"><i style="--w:' + pct + '%"></i></div>' +
        '<div class="rank-row" style="margin:7px 0 0"><span>' + esc(t('annualTopPct', { pct: pct })) + '</span><span></span></div></div>' +
        statCards([
          { v: 'Lv.' + (d.lv || 1), l: t('annualStatLevel') },
          { v: fmtNum(d.xp || 0), l: t('annualStatXp') },
          { v: fmtNum(players), l: t('annualStatPlayers') }
        ])
      : '<div class="slide-note">' + esc(t('annualUnranked')) + '</div>' +
        statCards([
          { v: 'Lv.' + (d.lv || 1), l: t('annualStatLevel') },
          { v: fmtNum(d.xp || 0), l: t('annualStatXp') },
          { v: fmtNum(players), l: t('annualStatPlayers') }
        ]);
    slides.push(slideHtml(1, total, t('annualKickerBest'), bestValue, t('annualBestTitle'), bestDesc, bestExtra, false));

    // 3. 累计得分
    var score = Number(s.totalScore) || 0;
    var avg = (s.games || 0) > 0 ? Math.round(score / s.games) : 0;
    var scoreValue = esc(fmtNum(score)) + '<span class="unit">' + esc(t('annualUnitScore')) + '</span>';
    var scoreDesc = exact
      ? t('annualScoreDescExact', { total: fmtNum(score), avg: fmtNum(avg) })
      : t('annualScoreDescLegacy', { total: fmtNum(score) });
    var scoreExtra = exact
      ? statCards([
          { v: fmtNum(avg), l: t('annualStatAvg') },
          { v: fmtNum(d.global && d.global.score || 0), l: t('annualStatGlobalScore') },
          { v: fmtNum(d.global && d.global.activePlayers || 0), l: t('annualStatPlayers') }
        ])
      : statCards([
          { v: fmtNum(d.xp || 0), l: t('annualStatXp') },
          { v: fmtNum(d.coins || 0), l: t('annualStatCoins') },
          { v: String(d.streak || 0), l: t('annualStatStreak') }
        ]);
    slides.push(slideHtml(2, total, t('annualKickerScore'), scoreValue, t('annualScoreTitle'), scoreDesc, scoreExtra, false));

    // 4. 皮肤
    var topSkin = (s.topSkins && s.topSkins[0]) || null;
    var topSkins = topTied(s.topSkins);
    var skinId = topSkin ? topSkin.key : (d.skin || 'classic');
    var sName = skinName(skinId);
    var skinTie = topSkins.length > 1;
    var skinDesc = topSkin
      ? (skinTie
          ? t('annualSkinTieDesc', { skins: joinLabels(topSkins, skinName), n: topSkin.n })
          : t('annualSkinDescTop', { skin: sName, n: topSkin.n }))
      : t('annualSkinDescCurrent', { skin: sName });
    var owned = Array.isArray(d.owned) && d.owned.length ? d.owned : [skinId];
    var dots = owned.map(function (id) {
      return '<span class="skin-dot" title="' + esc(skinName(id)) + '" style="background:' + skinColorCss(id) + '"></span>';
    }).join('');
    var skinExtra = '<div class="skin-stage">' + skinSvg(skinId) + '</div>' +
      statCards([
        { v: String(owned.length), l: t('annualStatOwned') },
        { v: fmtNum(d.coins || 0), l: t('annualStatCoins') },
        { v: String(d.streak || 0), l: t('annualStatStreak') }
      ]) +
      '<div class="skin-dots">' + dots + '</div>';
    slides.push(slideHtml(3, total, t('annualKickerSkin'), esc(skinTie ? t('annualSkinTieValue') : sName), t('annualSkinTitle'), skinDesc, skinExtra, true));

    // 5. 最常死法
    var topDeath = (s.topDeaths && s.topDeaths[0]) || null;
    var topDeaths = topTied(s.topDeaths);
    var deathValue, deathDesc, deathExtra;
    if (topDeath) {
      var dLabel = deathLabel(topDeath.key);
      if (topDeaths.length > 1) {
        deathValue = '<span class="emoji">🤝</span>' + esc(t('annualDeathTieValue'));
        deathDesc = t('annualDeathTieDesc', { reasons: joinLabels(topDeaths, deathLabel), n: topDeath.n }) +
          ' ' + t('annualDeathTieQuip');
      } else {
        deathValue = '<span class="emoji">' + deathEmoji(topDeath.key) + '</span>' + esc(dLabel);
        deathDesc = t('annualDeathDesc', { reason: dLabel, n: topDeath.n });
        var quipKey = DEATH_QUIPS[topDeath.key];
        if (quipKey) deathDesc += ' ' + t(quipKey);
      }
      deathExtra = bars(s.topDeaths.slice(0, 5), deathLabel);
    } else {
      deathValue = '<span class="emoji">🛡️</span>' + esc(t('annualNoDeathValue'));
      deathDesc = t('annualDeathLegacyDesc');
      deathExtra = '<div class="slide-note">' + esc(t('annualNoDeathNote')) + '</div>';
    }
    slides.push(slideHtml(4, total, t('annualKickerDeath'), deathValue, t('annualDeathTitle'), deathDesc, deathExtra, true));

    // 6. 最常模式
    var topMode = (s.topModes && s.topModes[0]) || null;
    var topModes = topTied(s.topModes);
    var modeValue, modeDesc, modeExtra;
    if (topMode) {
      var mLabel = modeLabel(topMode.key);
      if (topModes.length > 1) {
        modeValue = '<span class="emoji">🤝</span>' + esc(t('annualModeTieValue'));
        modeDesc = t('annualModeTieDesc', { modes: joinLabels(topModes, modeLabel), n: topMode.n });
      } else {
        modeValue = '<span class="emoji">' + modeEmoji(topMode.key) + '</span>' + esc(mLabel);
        modeDesc = t('annualModeDesc', { mode: mLabel, n: topMode.n });
      }
      modeExtra = bars(s.topModes.slice(0, 5), modeLabel);
      if (d.global && d.global.games > 0) {
        modeExtra += '<div class="slide-note" style="margin-top:12px">' + esc(t('annualGlobalGames', { n: fmtNum(d.global.games) })) + '</div>';
      } else {
        modeExtra += '<div class="slide-note" style="margin-top:12px">' + esc(t('annualModeQuiet')) + '</div>';
      }
    } else {
      modeValue = '<span class="emoji">🎮</span>' + esc(t('annualModeLegacyDesc'));
      modeDesc = t('annualModeLegacyDesc');
      modeExtra = '<div class="slide-note">' + esc(d.global && d.global.games > 0 ? t('annualGlobalGames', { n: fmtNum(d.global.games) }) : t('annualModeQuiet')) + '</div>';
    }
    slides.push(slideHtml(5, total, t('annualKickerMode'), modeValue, t('annualModeTitle'), modeDesc, modeExtra, true));

    return slides;
  }

  function slideEls() { return $('slidesTrack').querySelectorAll('.annual-slide'); }
  function slideCount() { return slideEls().length; }

  function setSlide(index) {
    var els = slideEls();
    var total = els.length;
    if (!total) return;
    if (index < 0) { showCover(); return; }
    if (index >= total) { showFinale(); return; }
    state.slide = index;
    els.forEach(function (el, i) {
      el.classList.toggle('active', i === index);
      if (i === index) el.scrollTop = 0;
    });
    $('storyProgress').querySelectorAll('.progress-dot').forEach(function (dot, i) {
      dot.classList.toggle('active', i === index);
    });
    $('storyCounter').textContent = (index + 1) + ' / ' + total;
    var nextLabel = $('nextBtn').querySelector('span');
    if (nextLabel) nextLabel.textContent = index === total - 1 ? t('annualFinish') : t('annualNext');
  }

  function nextSlide() {
    if ($('annualStory').classList.contains('hidden')) return;
    setSlide(state.slide + 1);
  }
  function prevSlide() {
    if ($('annualStory').classList.contains('hidden')) return;
    setSlide(state.slide - 1);
  }
  function showCover() {
    showPanel('annualCover');
    var els = slideEls();
    els.forEach(function (el, i) { if (i === 0) el.classList.add('active'); });
  }
  function startStory() {
    if (!state.data) return;
    showPanel('annualStory');
    setSlide(0);
  }

  function titleKeyOf(d) {
    var s = d.stats || {};
    var score = Number(s.totalScore) || 0;
    var lv = Number(d.lv) || 1;
    if (score >= 1000 || lv >= 20) return 'annualTitle_legend';
    if (score >= 300 || lv >= 12) return 'annualTitle_master';
    if (score >= 100 || lv >= 8) return 'annualTitle_expert';
    if (score >= 30 || lv >= 5) return 'annualTitle_regular';
    if (score > 0 || (s.games || 0) > 0) return 'annualTitle_rookie';
    return 'annualTitle_sleeper';
  }

  function showFinale() {
    var d = state.data;
    if (!d) return;
    var s = d.stats || {};
    var titleKey = titleKeyOf(d);
    state.titleKey = titleKey;
    var titleText = t(titleKey);
    state.titleText = titleText;
    $('finaleTitle').textContent = titleText;
    $('finaleDesc').textContent = s.exact
      ? t('annualFinaleDesc', { year: d.year, score: fmtNum(s.totalScore || 0), games: fmtNum(s.games || 0), best: fmtNum(s.bestScore || 0) })
      : t('annualFinaleDescLegacy', { year: d.year, score: fmtNum(s.totalScore || 0), best: fmtNum(s.bestScore || 0) });
    $('finaleGames').textContent = s.games > 0 ? fmtNum(s.games) : '0';
    $('finaleBest').textContent = fmtNum(s.bestScore || 0);
    $('finaleScore').textContent = fmtNum(s.totalScore || 0);
    setAvatar($('finaleAvatar'), d);
    try {
      state.posterUrl = renderPoster(d, titleText);
      var img = $('posterImg');
      img.src = state.posterUrl;
      img.alt = t('annualPosterAlt');
    } catch (e) { state.posterUrl = ''; }
    showPanel('annualFinale');
    launchConfetti();
  }

  function roundRect(ctx, x, y, w, h, r) {
    if (ctx.roundRect) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); return; }
    var rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function renderPoster(d, titleText) {
    var W = 1080, H = 1440;
    var c = document.createElement('canvas');
    c.width = W; c.height = H;
    var ctx = c.getContext('2d');
    var bg = cssVar('--bg') || '#080b16';
    var text = cssVar('--text') || '#e9eeff';
    var muted = cssVar('--muted') || '#8b95bd';
    var accent = cssVar('--accent') || '#5b8cff';
    var accent2 = cssVar('--accent-2') || '#22d3ee';
    var gold = cssVar('--gold') || '#fbbf24';
    var danger = cssVar('--danger') || '#ff6b6b';
    var panel = cssVar('--panel-solid') || '#161c33';
    var font = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans SC",sans-serif';

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    function glow(cx, cy, radius, color, alpha) {
      var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
      g.addColorStop(0, color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }
    glow(170, 110, 620, accent, 0.38);
    glow(920, 250, 600, accent2, 0.26);
    glow(540, 1430, 760, gold, 0.16);

    // 边框
    ctx.save();
    ctx.globalAlpha = 0.38;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    roundRect(ctx, 36, 36, W - 72, H - 72, 48);
    ctx.stroke();
    ctx.restore();

    function centerText(value, y, fontSpec, fill, alpha, x) {
      ctx.save();
      ctx.font = fontSpec;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = fill;
      ctx.globalAlpha = alpha == null ? 1 : alpha;
      ctx.fillText(String(value), x == null ? W / 2 : x, y);
      ctx.restore();
    }

    // 顶部标识
    centerText('SNAKE ONLINE · ' + d.year + ' YEAR IN REVIEW', 108, '700 24px ' + font, muted, 0.85);

    // 大年份
    var yearGrad = ctx.createLinearGradient(160, 0, W - 160, 0);
    yearGrad.addColorStop(0, accent);
    yearGrad.addColorStop(0.52, accent2);
    yearGrad.addColorStop(1, gold);
    centerText(String(d.year), 300, '900 250px ' + font, yearGrad, 1);
    centerText(t('annualCoverTitle'), 455, '800 66px ' + font, text, 1);
    centerText(d.user || '', 525, '600 34px ' + font, muted, 0.95);

    // 蛇 + 苹果插画
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = yearGrad;
    ctx.lineWidth = 36;
    ctx.beginPath();
    ctx.moveTo(155, 700);
    ctx.bezierCurveTo(290, 540, 430, 810, 610, 680);
    ctx.bezierCurveTo(735, 590, 850, 600, 925, 675);
    ctx.stroke();
    ctx.fillStyle = yearGrad;
    ctx.beginPath();
    ctx.arc(945, 696, 43, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(960, 680, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = danger;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(986, 704);
    ctx.quadraticCurveTo(1005, 704, 1018, 718);
    ctx.stroke();
    // 苹果
    ctx.fillStyle = danger;
    ctx.beginPath();
    ctx.arc(180, 762, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#34d399';
    ctx.beginPath();
    ctx.ellipse(205, 718, 16, 7, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 年度称号卡片
    ctx.save();
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = panel;
    roundRect(ctx, 90, 830, W - 180, 245, 34);
    ctx.fill();
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    roundRect(ctx, 90, 830, W - 180, 245, 34);
    ctx.stroke();
    ctx.restore();
    centerText(t('annualFinalTitle'), 880, '600 26px ' + font, muted, 0.9);
    centerText(titleText, 955, '900 86px ' + font, yearGrad, 1);
    centerText(t('annualPageTitle') + ' · ' + d.year, 1032, '500 24px ' + font, muted, 0.75);

    // 三项数据
    var s = d.stats || {};
    var statItems = [
      { v: s.games > 0 ? fmtNum(s.games) : '0', l: t('annualFinalGames') },
      { v: fmtNum(s.bestScore || 0), l: t('annualFinalBest') },
      { v: fmtNum(s.totalScore || 0), l: t('annualFinalScore') }
    ];
    var xs = [W / 2 - 290, W / 2, W / 2 + 290];
    statItems.forEach(function (item, i) {
      centerText(item.v, 1165, '800 54px ' + font, text, 1, xs[i]);
      centerText(item.l, 1218, '500 24px ' + font, muted, 0.85, xs[i]);
      if (i < 2) {
        ctx.save();
        ctx.globalAlpha = 0.22;
        ctx.strokeStyle = text;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(xs[i] + 140, 1140);
        ctx.lineTo(xs[i] + 140, 1240);
        ctx.stroke();
        ctx.restore();
      }
    });

    centerText('snake-online.pc.ci', 1325, '700 30px ' + font, accent, 1);
    centerText('2026 · ' + t('annualCoverSub'), 1375, '400 21px ' + font, muted, 0.7);
    return c.toDataURL('image/png');
  }

  function launchConfetti() {
    var canvas = $('annualFx');
    if (!canvas) return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var ctx = canvas.getContext('2d');
    if (!ctx) return;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var W = window.innerWidth, H = window.innerHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var colors = [cssVar('--accent'), cssVar('--accent-2'), cssVar('--gold'), cssVar('--purple'), cssVar('--accent2')]
      .filter(Boolean);
    if (!colors.length) colors = ['#5b8cff', '#22d3ee', '#fbbf24'];
    var parts = [];
    for (var i = 0; i < 110; i++) {
      parts.push({
        x: W / 2 + (Math.random() - 0.5) * 140,
        y: H * 0.34 + (Math.random() - 0.5) * 90,
        vx: (Math.random() - 0.5) * 12,
        vy: -Math.random() * 12 - 3,
        g: 0.34 + Math.random() * 0.2,
        s: 5 + Math.random() * 7,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 0.28,
        life: 0,
        max: 90 + Math.random() * 55,
        color: colors[i % colors.length]
      });
    }
    var start = performance.now();
    function frame(now) {
      ctx.clearRect(0, 0, W, H);
      var alive = false;
      for (var j = 0; j < parts.length; j++) {
        var p = parts[j];
        if (p.life >= p.max) continue;
        alive = true;
        p.life++;
        p.vy += p.g;
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.992;
        p.rot += p.vr;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - p.life / p.max);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
        ctx.restore();
      }
      if (alive && now - start < 3800) requestAnimationFrame(frame);
      else ctx.clearRect(0, 0, W, H);
    }
    requestAnimationFrame(frame);
  }

  function toast(msg) {
    var el = $('annualToast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2200);
  }

  function shareText() {
    var d = state.data;
    if (!d) return '';
    var s = d.stats || {};
    return t('annualShareText', {
      name: d.user || '', year: d.year,
      title: state.titleText || t(state.titleKey || 'annualTitle_rookie'),
      best: fmtNum(s.bestScore || 0), score: fmtNum(s.totalScore || 0), games: fmtNum(s.games || 0)
    });
  }

  function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    ta.remove();
    return ok;
  }

  function copyShare() {
    var text = shareText();
    if (!text) return;
    function done(ok) { toast(t(ok ? 'annualShareCopied' : 'annualShareFail')); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(fallbackCopy(text)); });
    } else {
      done(fallbackCopy(text));
    }
  }

  function savePoster() {
    if (!state.posterUrl) return;
    var a = document.createElement('a');
    a.href = state.posterUrl;
    a.download = 'snake-annual-' + ((state.data && state.data.year) || '') + '.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
    toast(t('annualPosterSaved'));
  }

  function bindEvents() {
    $('annualRetryBtn').addEventListener('click', load);
    $('startBtn').addEventListener('click', startStory);
    $('prevBtn').addEventListener('click', prevSlide);
    $('nextBtn').addEventListener('click', nextSlide);
    $('replayBtn').addEventListener('click', showCover);
    $('savePosterBtn').addEventListener('click', savePoster);
    $('copyShareBtn').addEventListener('click', copyShare);
    $('storyProgress').addEventListener('click', function (e) {
      var dot = e.target.closest && e.target.closest('.progress-dot');
      if (!dot) return;
      setSlide(Number(dot.getAttribute('data-i') || 0));
    });

    window.addEventListener('wheel', function (e) {
      if ($('annualStory').classList.contains('hidden')) return;
      var now = Date.now();
      if (now - state.wheelLock < 720) return;
      if (Math.abs(e.deltaY) < 16) return;
      var active = document.querySelector('.annual-slide.active');
      if (active && active.scrollHeight > active.clientHeight + 4) {
        var atTop = active.scrollTop <= 0;
        var atBottom = active.scrollTop + active.clientHeight >= active.scrollHeight - 2;
        if ((e.deltaY > 0 && !atBottom) || (e.deltaY < 0 && !atTop)) return;
      }
      e.preventDefault();
      state.wheelLock = now;
      if (e.deltaY > 0) nextSlide(); else prevSlide();
    }, { passive: false });

    var stage = $('storyStage');
    stage.addEventListener('touchstart', function (e) {
      if (e.touches && e.touches.length === 1) state.touchY = e.touches[0].clientY;
    }, { passive: true });
    stage.addEventListener('touchend', function (e) {
      if (!state.touchY) return;
      var y = e.changedTouches && e.changedTouches[0] ? e.changedTouches[0].clientY : state.touchY;
      var dy = y - state.touchY;
      state.touchY = 0;
      if (Math.abs(dy) < 46) return;
      var active = document.querySelector('.annual-slide.active');
      if (active && active.scrollHeight > active.clientHeight + 4) {
        var atTop = active.scrollTop <= 0;
        var atBottom = active.scrollTop + active.clientHeight >= active.scrollHeight - 2;
        if ((dy < 0 && !atBottom) || (dy > 0 && !atTop)) return;
      }
      if (dy < 0) nextSlide(); else prevSlide();
    }, { passive: true });

    window.addEventListener('keydown', function (e) {
      if ($('annualStory').classList.contains('hidden')) return;
      var tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') {
        e.preventDefault(); nextSlide();
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault(); prevSlide();
      }
    });
  }

  function init() {
    applyStatic();
    bindEvents();
    load();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();