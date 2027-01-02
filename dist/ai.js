/* AI 陪玩「小蛇」——教练提示 / 单人副驾 / 战绩记录 / 聊天复盘
 *
 * 三件事分得很清：
 *   1) 教练提示：纯本地规则，看下一格是不是墙/身体，不联网、0 延迟
 *   2) 副驾：只在离线单人局里生效，关键那一步替你打方向（可在面板里开关）
 *   3) 聊天 / 复盘：走服务器 /api/ai/*，key 只在服务端，历史跟着账号存
 *
 * 依赖页面全局：authUser / currentPanel / players / wsPlayerId / foods / Solo / localSolo
 */
(function () {
  'use strict';

  const DIRS = { up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } };
  const OPP = { up: 'down', down: 'up', left: 'right', right: 'left' };
  const glow = { up: '↑', down: '↓', left: '←', right: '→' };

  const DICT = {
    zh: {
      title: '🤖 小蛇 · AI 助教', ph: '问点什么，比如「我怎么老是自己咬自己」', send: '发送',
      stats: '我的战绩', review: '复盘上一局', tips: '教我走位', clear: '清空对话',
      cp: '副驾（仅单人局）', cpTip: '开启后，要撞墙/咬自己的那一步替你打方向', tipAsk: '这款贪吃蛇怎么走位最不容易死？给我三条能马上用的规则，简短点。',
      guest: '游客也能用，历史记在这个游客账号上；注册后换设备也还在',
      noKey: '服务器还没配 AI key，先看战绩和提示', thinking: '小蛇正在想…',
      wall: '⚠️ 前面 {n} 格是墙，往 {d} 拐', body: '⚠️ 前面 {n} 格是身体，往 {d} 拐', other: '⚠️ 前面 {n} 格是对手，往 {d} 拐',
      food: '🍎 {d} 方向 {n} 格有果子', dielog: '已记录本局：{n} 分 · {why}',
      empty: '还没有聊天记录，点上面的按钮开始',
      actSolo: '好，单人局开好了（{d}），我来盯着。', actAssistOn: '🛞 副驾开好了，要撞的那一步我替你拐。',
      actAssistOff: '🛞 副驾关了，方向你自己来。', actRespawn: '好，重开一局。',
      actLeave: '好，退出房间回大厅了。', actCant: '这个现在做不了：{m}', actNeedSolo: '先开一局单人局，副驾才有用。', err: 'AI 没回应：{m}', needLogin: '登录后可用 AI 聊天（游客也可以先注册）',
      stNone: '暂无战绩', stGames: '共 {g} 局（单人 {s} / 联机 {o}），平均 {a} 分',
      stBest: '最高分：简单 {e} · 普通 {n} · 困难 {h} · 噩梦 {m} · 联机 {on}', stDeath: '最常见死因：{d}',
      rowSolo: '单人·{d}', rowOnline: '联机', rowPts: '{n} 分',
      dEasy: '简单', dNormal: '普通', dHard: '困难', dNightmare: '噩梦',
      deadWall: '撞墙了', deadSelf: '咬到自己了', deadOther: '撞到对手了',
      name: '小蛇', like: '赞', liked: '已赞', noSoloEntry: '页面没提供单人入口', noSoloEngine: '这一页没有本地单人引擎',
      notInGame: '现在不在对局里', notInRoom: '现在没在房间里', unknownAct: '不认识这个动作：{m}', noCampaignAssist: '闯关模式不能用副驾，经典单人局里才有效。', langSwitched: '界面语言已切换为 {name}。', actMusicOn: '🎵 音乐已开。', actMusicOff: '🔇 音乐已关。', noMusic: '这一页没有背景音乐。'
    },
    'zh-TW': {
      title: '🤖 小蛇 · AI 助教', ph: '問點什麼，例如「我怎麼老是自己咬自己」', send: '傳送',
      stats: '我的戰績', review: '複盤上一局', tips: '教我走位', clear: '清空對話',
      cp: '副駕（僅單人局）', cpTip: '開啟後，要撞牆/咬自己的那一步替你打方向', tipAsk: '這款貪吃蛇怎麼走位最不容易死？給我三條能馬上用的規則，簡短點。',
      guest: '遊客也能用，歷史記在這個遊客帳號上；註冊後換裝置也還在',
      noKey: '伺服器還沒配 AI key，先看戰績和提示', thinking: '小蛇正在想…',
      wall: '⚠️ 前面 {n} 格是牆，往 {d} 拐', body: '⚠️ 前面 {n} 格是身體，往 {d} 拐', other: '⚠️ 前面 {n} 格是對手，往 {d} 拐',
      food: '🍎 {d} 方向 {n} 格有果子', dielog: '已記錄本局：{n} 分 · {why}',
      empty: '還沒有聊天記錄，點上面的按鈕開始',
      actSolo: '好，單人局開好了（{d}），我來盯著。', actAssistOn: '🛞 副駕開好了，要撞的那一步我替你拐。',
      actAssistOff: '🛞 副駕關了，方向你自己來。', actRespawn: '好，重開一局。',
      actLeave: '好，退出房間回大廳了。', actCant: '這個現在做不了：{m}', actNeedSolo: '先開一局單人局，副駕才有用。', err: 'AI 沒回應：{m}', needLogin: '登入後可用 AI 聊天（遊客也可以先註冊）',
      stNone: '暫無戰績', stGames: '共 {g} 局（單人 {s} / 聯機 {o}），平均 {a} 分',
      stBest: '最高分：簡單 {e} · 普通 {n} · 困難 {h} · 噩夢 {m} · 聯機 {on}', stDeath: '最常見死因：{d}',
      rowSolo: '單人·{d}', rowOnline: '聯機', rowPts: '{n} 分',
      dEasy: '簡單', dNormal: '普通', dHard: '困難', dNightmare: '噩夢',
      deadWall: '撞牆了', deadSelf: '咬到自己了', deadOther: '撞到對手了',
      name: '小蛇', like: '讚', liked: '已讚', noSoloEntry: '頁面沒提供單人入口', noSoloEngine: '這一頁沒有本地單人引擎',
      notInGame: '現在不在對局裡', notInRoom: '現在沒在房間裡', unknownAct: '不認識這個動作：{m}', noCampaignAssist: '闖關模式不能用副駕，經典單人局裡才有效。', langSwitched: '介面語言已切換為 {name}。', actMusicOn: '🎵 音樂已開。', actMusicOff: '🔇 音樂已關。', noMusic: '這一頁沒有背景音樂。'
    },
    en: {
      title: '🤖 Little Snake · AI Coach', ph: 'Ask anything, e.g. "why do I keep biting myself?"', send: 'Send',
      stats: 'My stats', review: 'Review last game', tips: 'Teach me spacing', clear: 'Clear',
      cp: 'Co-pilot (solo only)', cpTip: 'When on, it takes the wheel for a fatal step', tipAsk: 'What are the three best movement rules to avoid dying in this snake game? Keep it short.',
      guest: 'Works as a guest — history stays on this guest account; register to carry it across devices',
      noKey: 'No AI key on the server yet; stats and hints still work', thinking: 'Thinking…',
      wall: '⚠️ Wall in {n} cells — turn {d}', body: '⚠️ Your body in {n} — turn {d}', other: '⚠️ Opponent in {n} — turn {d}',
      food: '🍎 food {n} cells to the {d}', dielog: 'Game recorded: {n} pts · {why}',
      empty: 'No messages yet — tap a button above',
      actSolo: 'Solo mode is open ({d}) — I will keep an eye on it.', actAssistOn: '🛞 Co-pilot on: I will steer on the step that would kill you.',
      actAssistOff: '🛞 Co-pilot off — steering is yours.', actRespawn: 'Restarting a run.',
      actLeave: 'Left the room, back to the lobby.', actCant: 'Cannot do that right now: {m}', actNeedSolo: 'Open a solo run first — co-pilot only works there.', err: 'AI did not answer: {m}', needLogin: 'Sign in to chat with the AI',
      stNone: 'No games yet', stGames: 'Games: {g} (solo {s} / online {o}), average {a} pts',
      stBest: 'Best: easy {e} · normal {n} · hard {h} · nightmare {m} · online {on}', stDeath: 'Most common death: {d}',
      rowSolo: 'Solo · {d}', rowOnline: 'Online', rowPts: '{n} pts',
      dEasy: 'Easy', dNormal: 'Normal', dHard: 'Hard', dNightmare: 'Nightmare',
      deadWall: 'hit the wall', deadSelf: 'bit itself', deadOther: 'crashed into a snake',
      name: 'Little Snake', like: 'Like', liked: 'Liked', noSoloEntry: 'this page has no solo entry', noSoloEngine: 'no local solo engine on this page',
      notInGame: 'not in a game right now', notInRoom: 'not in a room right now', unknownAct: 'unknown action: {m}', noCampaignAssist: 'Co-pilot is not available in Campaign — it only works in classic Solo.', langSwitched: 'Interface language switched to {name}.', actMusicOn: '🎵 Music on.', actMusicOff: '🔇 Music off.', noMusic: 'There is no background music on this page.'
    },
    ja: {
      title: '🤖 小蛇 · AI コーチ', ph: '例：「なぜ自分の体にぶつかるの？」', send: '送信',
      stats: '戦績', review: '前の一戦を振り返る', tips: '立ち回りを教えて', clear: 'クリア',
      cp: '副操縦（ソロのみ）', cpTip: 'ONにすると死ぬ一手だけ代わりに曲がります', tipAsk: 'このスネークゲームで死ににくい立ち回りを3つ、短く教えて。',
      guest: 'ゲストでも使えます。履歴はこのゲストに保存（登録すれば端末をまたげます）',
      noKey: 'サーバーに AI キー未設定。戦績とヒントは使えます', thinking: '考え中…',
      wall: '⚠️ {n}マス先が壁。{d} へ', body: '⚠️ {n}マス先が自分の体。{d} へ', other: '⚠️ {n}マス先が相手。{d} へ',
      food: '🍎 {d} 方向 {n} マスに餌', dielog: '記録しました：{n} 点 · {why}',
      empty: 'まだ会話がありません', err: 'AI 応答なし：{m}', needLogin: 'チャットにはログインが必要です',
      stNone: '記録なし', stGames: '全 {g} 戦（ソロ {s} / オンライン {o}）、平均 {a} 点',
      stBest: '最高点：易 {e} · 並 {n} · 難 {h} · 悪夢 {m} · オンライン {on}', stDeath: '最多の死因：{d}',
      rowSolo: 'ソロ・{d}', rowOnline: 'オンライン', rowPts: '{n} 点',
      dEasy: '易しい', dNormal: '普通', dHard: '難しい', dNightmare: '悪夢',
      deadWall: '壁に衝突', deadSelf: '自分を噛んだ', deadOther: '相手に衝突',
      name: '小蛇', like: 'いいね', liked: 'いいね済み', noSoloEntry: 'このページにソロ入口がありません', noSoloEngine: 'このページにローカルソロがありません',
      notInGame: 'いま対戦中ではありません', notInRoom: 'いま部屋にいません', unknownAct: '不明な動作：{m}', noCampaignAssist: 'キャンペーンでは副操縦は使えません（クラシックソロのみ）。', langSwitched: '表示言語を {name} に切り替えました。', actMusicOn: '🎵 音楽をオンにしました。', actMusicOff: '🔇 音楽をオフにしました。', noMusic: 'このページに BGM はありません。'
    },
    ko: {
      title: '🤖 小蛇 · AI 코치', ph: '예: "왜 자꾸 제 몸에 부딪히죠?"', send: '보내기',
      stats: '내 전적', review: '지난 판 복기', tips: '이동법 알려줘', clear: '지우기',
      cp: '부조종 (솔로 전용)', cpTip: '켜면 죽을 한 수만 대신 꺾어 줍니다', tipAsk: '이 뱀 게임에서 죽지 않는 이동법 3가지만 짧게 알려줘.',
      guest: '게스트도 사용 가능. 기록은 이 게스트 계정에 남습니다',
      noKey: '서버에 AI 키가 없습니다. 전적과 힌트는 동작합니다', thinking: '생각 중…',
      wall: '⚠️ {n}칸 앞이 벽. {d}로', body: '⚠️ {n}칸 앞이 내 몸. {d}로', other: '⚠️ {n}칸 앞이 상대. {d}로',
      food: '🍎 {d} 방향 {n}칸에 먹이', dielog: '기록됨: {n}점 · {why}',
      empty: '대화가 없습니다', err: 'AI 응답 없음: {m}', needLogin: '채팅은 로그인이 필요합니다',
      stNone: '기록 없음', stGames: '총 {g}판 (솔로 {s} / 온라인 {o}), 평균 {a}점',
      stBest: '최고점: 쉬움 {e} · 보통 {n} · 어려움 {h} · 악몽 {m} · 온라인 {on}', stDeath: '최다 사망: {d}',
      rowSolo: '솔로 · {d}', rowOnline: '온라인', rowPts: '{n}점',
      dEasy: '쉬움', dNormal: '보통', dHard: '어려움', dNightmare: '악몽',
      deadWall: '벽에 충돌', deadSelf: '자신을 물었음', deadOther: '상대와 충돌',
      name: '小蛇', like: '좋아요', liked: '좋아요 완료', noSoloEntry: '이 페이지에는 솔로 입구가 없습니다', noSoloEngine: '이 페이지에는 로컬 솔로 엔진이 없습니다',
      notInGame: '지금 대전 중이 아닙니다', notInRoom: '지금 방에 없습니다', unknownAct: '알 수 없는 동작: {m}', noCampaignAssist: '캠페인에서는 부조종을 사용할 수 없습니다. 클래식 솔로에서만 동작합니다.', langSwitched: '인터페이스 언어를 {name}(으)로 전환했습니다.', actMusicOn: '🎵 음악을 켰습니다.', actMusicOff: '🔇 음악을 껐습니다.', noMusic: '이 페이지에는 배경 음악이 없습니다.'
    }
  };
  function rawLang() {
    try { return String((window.getLang && window.getLang()) || 'zh-CN'); } catch (e) { return 'zh-CN'; }
  }
  function uiLang() {
    let l = 'zh';
    try { l = String((window.getLang && window.getLang()) || 'zh-CN'); } catch (e) {}
    if (l.indexOf('zh-TW') === 0 || l.indexOf('zh-HK') === 0) return 'zh-TW';
    if (l.indexOf('zh') === 0) return 'zh';
    if (l.indexOf('ja') === 0) return 'ja';
    if (l.indexOf('ko') === 0) return 'ko';
    return 'en';
  }
  function L() {
    let l = 'zh';
    try { l = (window.getLang && window.getLang()) || 'zh-CN'; } catch (e) {}
    l = String(l);
    if (l.indexOf('zh-TW') === 0 || l.indexOf('zh-HK') === 0) return DICT['zh-TW'];
    if (l.indexOf('zh') === 0) return DICT.zh;
    if (l.indexOf('ja') === 0) return DICT.ja;
    if (l.indexOf('ko') === 0) return DICT.ko;
    return DICT.en;
  }
  const S = (k, vars) => {
    let s = String(L()[k] || k);
    if (vars) for (const key in vars) s = s.split('{' + key + '}').join(vars[key]);
    return s;
  };
  // 动作类文案：ja/ko 没写就回落英文，别把 key 直接甩给玩家
  const SA = (k, vars) => {
    let s = L()[k] || DICT.en[k] || k;
    if (vars) for (const key in vars) s = String(s).split('{' + key + '}').join(vars[key]);
    return s;
  };

  // —— 让 AI 能真正切换界面语言（不是只换回复语言） ——
  const LANG_ALIAS = {
    'zh-CN': ['简体中文', '简体', '中文', '汉语', '普通话', 'simplified chinese', 'chinese', 'zh-cn', 'zh'],
    'zh-TW': ['繁体中文', '繁體中文', '繁體', '繁体', '繁體中文', 'traditional chinese', 'zh-tw', 'zh-hk'],
    'en': ['英文', '英语', 'english', 'en-us', 'en'],
    'en-GB': ['英式英语', '英国英语', 'british english', 'english (uk)', 'en-gb'],
    'ja': ['日文', '日语', '日本語', 'japanese', 'ja'],
    'ko': ['韩文', '韩语', '한국어', 'korean', 'ko'],
    'fr': ['法文', '法语', 'français', 'francais', 'french', 'fr'],
    'de': ['德文', '德语', 'deutsch', 'german', 'de'],
    'es': ['西班牙文', '西班牙语', 'español', 'espanol', 'spanish', 'es'],
    'ru': ['俄文', '俄语', 'русский', 'russian', 'ru'],
    'pt-BR': ['巴西葡萄牙语', 'português (brasil)', 'portuguese (brazil)', 'pt-br'],
    'pt-PT': ['葡萄牙语', 'português', 'portuguese', 'pt-pt', 'pt'],
    'it': ['意大利语', 'italiano', 'italian', 'it'],
    'nl': ['荷兰语', 'nederlands', 'dutch', 'nl'],
    'pl': ['波兰语', 'polski', 'polish', 'pl'],
    'tr': ['土耳其语', 'türkçe', 'turkce', 'turkish', 'tr'],
    'vi': ['越南语', 'tiếng việt', 'vietnamese', 'vi'],
    'ar': ['阿拉伯语', 'العربي', 'arabic', 'ar'],
    'uk': ['乌克兰语', 'українська', 'ukrainian', 'uk'],
    'cs': ['捷克语', 'čeština', 'czech', 'cs'],
    'hu': ['匈牙利语', 'magyar', 'hungarian', 'hu'],
    'id': ['印尼语', 'Indonesian', 'id'],
    'fa': ['波斯语', 'فارسی', 'persian', 'fa'],
    'th': ['泰语', 'ไทย', 'thai', 'th']
  };
  function allLangs() {
    try { return Array.isArray(window.LANG_LIST) ? window.LANG_LIST : []; } catch (e) { return []; }
  }
  function normLangCode(code) {
    const want = String(code || '').trim().toLowerCase();
    if (!want) return null;
    const arr = allLangs();
    for (const x of arr) if (String(x.code).toLowerCase() === want) return x.code;
    return null;
  }
  function langName(code) {
    const arr = allLangs();
    const hit = arr.find((x) => String(x.code).toLowerCase() === String(code).toLowerCase());
    return hit ? hit.name : code;
  }
  function langAliases() {
    const m = new Map();
    const add = (code, alias) => {
      const real = normLangCode(code);
      const a = String(alias || '').trim().toLowerCase();
      if (real && a && !m.has(a)) m.set(a, real);
    };
    for (const x of allLangs()) { add(x.code, x.code); add(x.code, x.name); }
    for (const code in LANG_ALIAS) for (const a of LANG_ALIAS[code]) add(code, a);
    return [...m.entries()].map(([alias, code]) => ({ alias, code })).sort((a, b) => b.alias.length - a.alias.length);
  }
  function langSwitchCode(text) {
    const raw = String(text || '').trim();
    if (!raw) return null;
    if (/(怎么说|怎么读|什么意思|翻译|how (do|to|can) (you|i) say|what does .* mean|translate)/i.test(raw)) return null;
    const t = raw.toLowerCase();
    const hasLangWord = /语言|界面|language|\bui\b/i.test(raw);
    const hasSwitch = /(切换|改成|改为|换成|换为|变成|设置为|设置成|设为|设成|更改)/.test(raw)
      || /(switch|change|set|convert)/i.test(raw)
      || (/(用|使用|讲|显示)/.test(raw) && hasLangWord)
      || (/(use|speak|talk|reply|respond|display|show)/i.test(raw) && (hasLangWord || /\bin\b/i.test(raw)));
    const matches = [];
    for (const { alias, code } of langAliases()) {
      if (/^[a-z0-9 ()-]+$/i.test(alias)) {
        const re = new RegExp('(?:^|[^a-z0-9])' + alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?=$|[^a-z0-9])', 'gi');
        let m;
        while ((m = re.exec(t))) {
          matches.push({ pos: m.index + m[0].length - alias.length, len: alias.length, code, alias });
          if (m.index === re.lastIndex) re.lastIndex++;
        }
      } else {
        let from = 0, idx;
        while ((idx = t.indexOf(alias, from)) >= 0) {
          matches.push({ pos: idx, len: alias.length, code, alias });
          from = idx + alias.length;
        }
      }
    }
    if (!matches.length) return null;
    matches.sort((a, b) => (b.pos - a.pos) || (b.len - a.len));
    const top = matches[0];
    const rest = t.slice(0, top.pos) + t.slice(top.pos + top.len);
    const leftover = rest.replace(/[\s,，。.!！?？、]/g, '')
      .replace(/请|帮我|麻烦|please|界面|模式|ui|language|语言|切换|更改|改成|改为|换成|换为|设置为|设置成|设为|设成|变成|用|使用/g, '');
    if (!hasSwitch && leftover.length) return null;
    return top.code;
  }
  function switchUiLang(code) {
    const hit = normLangCode(code);
    if (!hit) return null;
    const name = langName(hit);
    try { if (typeof window.setLang === 'function') window.setLang(hit); } catch (e) {}
    try { if (window.Router && typeof window.Router.setLang === 'function') window.Router.setLang(hit); } catch (e) {}
    try { if (typeof window.applyI18n === 'function') window.applyI18n(document); } catch (e) {}
    try { window.dispatchEvent(new CustomEvent('snakelangchange', { detail: { lang: hit } })); } catch (e) {}
    return { code: hit, name: name };
  }

  // —— 单人最高分跨设备：登录后拿服务端的，取两边大的 ——
  async function syncBest() {
    if (!token()) return;
    try {
      const r = await api('/api/ai/best');
      if (!r || !r.ok || !r.best) return;
      let a = {};
      try { a = JSON.parse(localStorage.getItem('snakeSoloBest') || '{}') || {}; } catch (e) { a = {}; }
      let changed = false;
      const push = [];
      for (const k in r.best) {
        const v = Number(r.best[k]) || 0;
        if (v > (Number(a[k]) || 0)) { a[k] = v; changed = true; }
        else if ((Number(a[k]) || 0) > v) push.push(k);
      }
      if (changed) {
        try { localStorage.setItem('snakeSoloBest', JSON.stringify(a)); } catch (e) {}
        try { if (window.updateSoloBest) window.updateSoloBest(); } catch (e) {}
      }
      for (const k of push) api('/api/ai/best', { method: 'POST', body: JSON.stringify({ diff: k, score: a[k] }) });
    } catch (e) {}
  }

  // —— 小蛇能真的动手：开单人局、开/关副驾、复活、退出 ——
  function soloDiff() {
    const sel = document.getElementById('soloBot');
    return (sel && sel.value) || 'normal';
  }
  function pickDiff(text) {
    const t = String(text || '');
    if (/nightmare|噩梦|地狱/i.test(t)) return 'nightmare';
    if (/hard|困难/i.test(t)) return 'hard';
    if (/easy|简单/i.test(t)) return 'easy';
    return soloDiff();
  }
  function doAct(name, arg) {
    const fail = (m) => ({ ok: false, msg: SA('actCant', { m: m }) });
    try {
      if (name === 'lang') {
        const sw = switchUiLang(arg);
        if (!sw) return fail(S('unknownAct', { m: arg || 'lang' }));
        return { ok: true, msg: S('langSwitched', { name: sw.name }) };
      }
      if (name === 'music_on' || name === 'music_off') {
        if (!window.SnakeBgm || typeof window.SnakeBgm.set !== 'function') return fail(S('noMusic'));
        const on = window.SnakeBgm.set(name === 'music_on');
        return { ok: true, msg: S(on ? 'actMusicOn' : 'actMusicOff') };
      }
      if (name === 'solo') {
        const d = pickDiff(arg);
        if (!window.startSolo) return fail(S('noSoloEntry'));
        try { if (typeof currentPanel !== 'undefined' && currentPanel === 'game' && !localSolo) { const b = document.getElementById('leaveBtn'); if (b) b.click(); } } catch (e) {}
        try { const sel = document.getElementById('soloBot'); if (sel) sel.value = d; } catch (e) {}
        setTimeout(() => { try { window.startSolo(d); } catch (e) {} }, 80);
        return { ok: true, msg: SA('actSolo', { d: diffName(d) }) };
      }
      if (name === 'assist_on') {
        if (!window.Solo) return fail(S('noSoloEngine'));
        if (campaignOn()) return fail(S('noCampaignAssist'));
        if (!soloOn()) {
          if (!window.startSolo) return fail(S('noSoloEntry'));
          window.startSolo();
          setTimeout(() => { try { Solo.setAssist(true); } catch (e) {} }, 420);
        } else {
          Solo.setAssist(true);
        }
        syncCp();
        return { ok: true, msg: SA('actAssistOn') };
      }
      if (name === 'assist_off') {
        if (campaignOn()) return fail(S('noCampaignAssist'));
        if (window.Solo && soloOn()) { Solo.setAssist(false); syncCp(); }
        return { ok: true, msg: SA('actAssistOff') };
      }
      if (name === 'respawn') {
        const btn = document.getElementById('respawnBtn');
        if (localSolo && window.Solo) { Solo.respawn(); const d = document.getElementById('dead'); if (d) d.classList.add('hidden'); }
        else if (btn) btn.click();
        else return fail(S('notInGame'));
        return { ok: true, msg: SA('actRespawn') };
      }
      if (name === 'leave') {
        if (localSolo && typeof leaveLocalSolo === 'function') leaveLocalSolo();
        else { const b = document.getElementById('leaveBtn'); if (b) b.click(); else return fail(S('notInRoom')); }
        return { ok: true, msg: SA('actLeave') };
      }
      return fail(S('unknownAct', { m: name }));
    } catch (e) {
      return fail((e && e.message) || 'error');
    }
  }
  // 明显是"让你做事"的中文/英文说法，本地直接执行，不烧模型额度
  function localAct(text) {
    const t = String(text || '').trim();
    if (!t) return null;
    const asking = /怎么|为什么|为啥|能不能|可不可以|吗|？|\?/i.test(t) && !/帮我|替我|给我|你去|直接/i.test(t);
    if (asking) return null;
    if (/(退出|离开|回大厅|leave|quit)/i.test(t)) return { name: 'leave' };
    if (/(复活|重生|再来一局|重开|respawn|restart)/i.test(t)) return { name: 'respawn' };
    if (/(音乐|背景音乐|bgm|music)/i.test(t)) {
      if (/(关|关闭|关掉|别放|静音|停|off|mute|stop)/i.test(t)) return { name: 'music_off' };
      if (/(开|打开|播放|放|开启|on|play)/i.test(t)) return { name: 'music_on' };
    }
    if (/(副驾|assist|co-?pilot)/i.test(t)) {
      if (/(关|关闭|别管|停|off)/i.test(t)) return { name: 'assist_off' };
      if (/(开|打开|启用|on|帮我拐|救)/i.test(t)) return { name: 'assist_on' };
    }
    if (/(单人|solo)/i.test(t) && /(打开|开|进入|开始|来|玩|start|open|play)/i.test(t)) return { name: 'solo', arg: t };
    if (/^(开始|开一局|来一局|玩一局)/.test(t)) return { name: 'solo', arg: t };
    return null;
  }
  // 模型回复里的 [[act:xxx]]：先剥掉标记显示正文，再本地执行
  function splitMarks(reply) {
    const marks = [];
    const re = /\[\[act:([a-z_]+)(?::([^\]\s]{0,12}))?\]\]/g;
    let m;
    while ((m = re.exec(String(reply || '')))) marks.push({ name: m[1], arg: m[2] || '' });
    const text = String(reply || '').replace(re, '').replace(/\n{3,}/g, '\n\n').trim();
    return { text, marks };
  }
  function attachLike(msgEl) {
    if (!msgEl) return;
    const id = 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    const bar = document.createElement('div');
    bar.className = 'ai-actions';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ai-like';
    btn.textContent = '👍 ' + S('like');
    btn.title = S('like');
    btn.addEventListener('click', async () => {
      if (btn.classList.contains('on') || btn.disabled) return;
      btn.disabled = true;
      try {
        const r = await api('/api/ai/like', { method: 'POST', body: JSON.stringify({ id }) });
        if (r && r.ok) {
          btn.classList.add('on');
          btn.dataset.likes = r.likes ? String(r.likes) : '';
          btn.textContent = '👍 ' + S('liked') + (r.likes ? ' ' + r.likes : '');
          btn.title = S('liked');
        } else {
          btn.disabled = false;
        }
      } catch (e) {
        btn.disabled = false;
      }
    });
    bar.appendChild(btn);
    msgEl.appendChild(bar);
  }
  function runMarks(reply) {
    const r = splitMarks(reply);
    if (r.text) attachLike(log('', r.text));
    for (const mk of r.marks) log('ai-sys', doAct(mk.name, mk.arg).msg);
    return r.text;
  }

  // —— 页面状态小工具（都是页面里的全局，读不到就当没有） ——
  function me() {
    try { return (typeof players !== 'undefined' && players.get(wsPlayerId)) || null; } catch (e) { return null; }
  }
  function inGame() { try { return currentPanel === 'game'; } catch (e) { return false; } }
  function boardSize() {
    let c = 42, r = 30;
    try { if (typeof COLS === 'number') c = COLS; if (typeof ROWS === 'number') r = ROWS; } catch (e) {}
    if (window.Solo && Solo.COLS) { c = Solo.COLS; r = Solo.ROWS; }
    return { c, r };
  }
  function token() { try { return localStorage.getItem('snakeToken') || ''; } catch (e) { return ''; } }
  function api(path, opt) {
    const o = Object.assign({ headers: {} }, opt || {});
    o.headers = Object.assign({ 'content-type': 'application/json' }, o.headers);
    const tk = token();
    if (tk) o.headers.authorization = 'Bearer ' + tk;
    o.credentials = 'include';
    return fetch(path, o).then((r) => r.json().catch(() => ({ ok: false, msg: 'bad json' })));
  }

  // —— 危险判定：沿着某个方向往前看几步，撞到墙/自己/对手就报类型和距离 ——
  function scan(dir, steps) {
    const m = me();
    if (!m || !m.body || !m.body.length) return { type: '', dist: 99 };
    const d = DIRS[dir], { c, r } = boardSize();
    const h = m.body[0];
    for (let i = 1; i <= (steps || 1); i++) {
      const x = h[0] + d.x * i, y = h[1] + d.y * i;
      if (x < 0 || y < 0 || x >= c || y >= r) return { type: 'wall', dist: i };
      const isTail = (p) => p.id === m.id && p.body.length > 1 ? p.body.slice(0, p.body.length - 1) : p.body;
      for (const p of players.values()) {
        if (!p.alive) continue;
        for (const s of isTail(p)) {
          if (s[0] === x && s[1] === y) return { type: p.id === m.id ? 'body' : 'other', dist: i };
        }
      }
    }
    return { type: '', dist: 99 };
  }
  function collide(dir) { return scan(dir, 1).type; }
  function safeDirs() {
    return ['up', 'down', 'left', 'right'].filter((d) => {
      const m = me();
      if (!m) return false;
      if (d === OPP[m.dir] && m.body.length > 1) return false;
      return !collide(d);
    });
  }
  function bestTurn(avoid) {
    const m = me(); if (!m) return null;
    const opts = safeDirs().filter((d) => d !== m.dir);
    if (!opts.length) return null;
    const { c, r } = boardSize();
    const fd = (typeof foods !== 'undefined' && foods) || [];   // 别跟页面里的 foods 重名（TDZ）
    const d2 = DIRS;
    let best = null, bestScore = 1e9;
    for (const d of opts) {
      const h = m.body[0];
      const nx = h[0] + d2[d].x, ny = h[1] + d2[d].y;
      let near = 1e9;
      for (const f of fd) near = Math.min(near, Math.abs(f[0] - nx) + Math.abs(f[1] - ny));
      const edge = Math.min(nx, ny, c - 1 - nx, r - 1 - ny);
      const score = near + (edge < 3 ? 4 : 0);
      if (score < bestScore) { bestScore = score; best = d; }
    }
    return best;
  }

  // —— UI ——
  const css = `
#aiFab{position:fixed;right:18px;bottom:96px;width:54px;height:54px;border-radius:50%;display:flex;align-items:center;justify-content:center;
  font-size:26px;cursor:pointer;z-index:120;background:linear-gradient(160deg,#5b8cff,#8b5cf6);box-shadow:0 10px 26px rgba(91,140,255,.45);
  border:1px solid rgba(255,255,255,.18);user-select:none}
#aiFab:hover{transform:translateY(-2px)}
#aiPanel{position:fixed;right:18px;bottom:160px;width:352px;max-height:min(70vh,560px);z-index:121;display:flex;flex-direction:column;
  background:rgba(16,20,32,.97);border:1px solid #2b3350;border-radius:16px;box-shadow:0 18px 50px rgba(0,0,0,.55);overflow:hidden}
#aiPanel.hidden{display:none}
#aiLog .ai-actions{display:flex;justify-content:flex-end;margin-top:6px}
#aiLog .ai-like{border:1px solid rgba(124,140,180,.35);background:rgba(12,17,34,.55);color:#aab6d8;border-radius:99px;padding:2px 8px;font-size:11px;cursor:pointer;line-height:1.5}
#aiLog .ai-like:hover{border-color:#7dd3fc;color:#e0f2fe}
#aiLog .ai-like.on{border-color:#f472b6;color:#f9a8d4;cursor:default}
.ai-head{display:flex;align-items:center;justify-content:space-between;padding:11px 14px;border-bottom:1px solid #232a42;font-size:14px;color:#e7ecff}
.ai-head span{cursor:pointer;color:#8b96b8}
#aiLog{padding:10px 12px;overflow-y:auto;flex:1;font-size:13px;line-height:1.65;color:#cdd6f0}
#aiLog .ai-msg{margin-bottom:8px;padding:8px 10px;border-radius:10px;background:#1b2236;white-space:pre-wrap;word-break:break-word}
#aiLog .ai-me{background:#2a3557;color:#eaf0ff}
#aiLog .ai-sys{background:transparent;color:#7d88a8;font-size:12px;padding:2px 4px}
#aiChips{display:flex;flex-wrap:wrap;gap:6px;padding:0 12px 8px}
#aiChips button{font-size:12px;padding:5px 9px;border-radius:999px;border:1px solid #33406a;background:#1a2236;color:#9fb3e8;cursor:pointer}
.ai-foot{display:flex;gap:8px;padding:10px 12px;border-top:1px solid #232a42}
#aiInput{flex:1;background:#141a2a;border:1px solid #2b3350;border-radius:10px;color:#e7ecff;padding:8px 10px;font-size:13px;outline:none}
#aiSendBtn{background:#5b8cff;border:0;color:#fff;border-radius:10px;padding:0 14px;font-size:13px;cursor:pointer}
.ai-cp{display:flex;flex-wrap:wrap;align-items:center;gap:7px;padding:0 12px 10px;font-size:12px;color:#8b96b8}
#aiCpLabel{white-space:nowrap}
#aiCpTip{flex-basis:100%;font-size:11px;padding-left:22px;line-height:1.4;opacity:.65}
#aiHint{position:fixed;left:50%;top:64px;transform:translateX(-50%);z-index:110;background:rgba(24,30,48,.94);border:1px solid #3a4670;
  color:#ffd479;font-size:13px;padding:7px 13px;border-radius:999px;display:none;box-shadow:0 8px 22px rgba(0,0,0,.4);max-width:86vw}
#aiHint.show{display:block}
@media (max-width:520px){
  #aiPanel{right:6px;left:6px;width:auto;bottom:78px;max-height:68vh;background:#101420}
  #aiLog{min-height:88px}
  #aiChips button{padding:5px 9px;font-size:12px}
  #aiFab{bottom:132px;right:12px;width:46px;height:46px;font-size:22px}
  #aiHint{top:52px;font-size:12px}
}`;
  const style = document.createElement('style');
  style.textContent = css;
  document.head.appendChild(style);

  const fab = document.createElement('div');
  fab.id = 'aiFab'; fab.textContent = '🤖'; fab.title = S('name'); fab.setAttribute('aria-label', S('name'));
  const panel = document.createElement('div');
  panel.id = 'aiPanel'; panel.className = 'hidden';
  panel.innerHTML =
    '<div class="ai-head"><b id="aiTitle"></b><span id="aiClose">✕</span></div>' +
    '<div id="aiLog"></div>' +
    '<div id="aiChips">' +
      '<button data-ai="stats">📊 <i id="aiChipStats"></i></button>' +
      '<button data-ai="review">🔍 <i id="aiChipReview"></i></button>' +
      '<button data-ai="tips">🧭 <i id="aiChipTips"></i></button>' +
      '<button data-ai="clear">🧹 <i id="aiChipClear"></i></button>' +
    '</div>' +
    '<div class="ai-foot"><input id="aiInput" maxlength="300"><button id="aiSendBtn"></button></div>' +
    '<label class="ai-cp"><input type="checkbox" id="aiCp"><span id="aiCpLabel"></span><span id="aiCpTip" style="opacity:.6"></span></label>';
  const hint = document.createElement('div');
  hint.id = 'aiHint';
  document.body.appendChild(fab);
  document.body.appendChild(panel);
  document.body.appendChild(hint);

  const $ = (id) => document.getElementById(id);
  function applyLabels() {
    fab.title = S('name'); fab.setAttribute('aria-label', S('name'));
    $('aiTitle').textContent = S('title');
    $('aiInput').placeholder = S('ph');
    $('aiSendBtn').textContent = S('send');
    $('aiChipStats').textContent = S('stats');
    $('aiChipReview').textContent = S('review');
    $('aiChipTips').textContent = S('tips');
    $('aiChipClear').textContent = S('clear');
    $('aiCpLabel').textContent = S('cp');
    $('aiCpTip').textContent = S('cpTip');
    document.querySelectorAll('#aiLog [data-ai-key]').forEach((el) => {
      let args = null;
      try { args = el.dataset.aiArgs ? JSON.parse(el.dataset.aiArgs) : null; } catch (e) {}
      el.textContent = SA(el.dataset.aiKey, args);
    });
    document.querySelectorAll('#aiLog .ai-like').forEach((el) => {
      const on = el.classList.contains('on');
      el.textContent = '👍 ' + S(on ? 'liked' : 'like') + (el.dataset.likes ? ' ' + el.dataset.likes : '');
    });
  }
  applyLabels();
  window.addEventListener('snakelangchange', applyLabels);

  function log(cls, text, key, args) {
    const d = document.createElement('div');
    d.className = 'ai-msg ' + (cls || '');
    d.textContent = text;
    if (key) d.dataset.aiKey = key;
    if (args) { try { d.dataset.aiArgs = JSON.stringify(args); } catch (e) {} }
    $('aiLog').appendChild(d);
    $('aiLog').scrollTop = $('aiLog').scrollHeight;
    return d;
  }
  let eggOn = false;
  async function syncEgg() {
    try { const r = await api('/api/ai/state'); if (r && r.ok) eggOn = !!r.egg; } catch (e) {}
  }
  function openPanel() {
    panel.classList.remove('hidden');
    if (!$('aiLog').children.length) log('ai-sys', S('empty'), 'empty');
    syncCp();
    syncBest();          // 面板一开就对一次最高分
    syncEgg();           // 彩蛋状态跟着账号走
  }
  function aiHashWanted() {
    return String(location.hash || '').toLowerCase() === '#ai-snake';
  }
  function clearAiHash() {
    if (!aiHashWanted()) return;
    try { history.replaceState(history.state, '', location.pathname + location.search); } catch (e) {}
  }
  function openFromAiHash() {
    if (!aiHashWanted() || !panel.classList.contains('hidden')) return;
    try { if (typeof currentPanel !== 'undefined' && currentPanel === 'auth') return; } catch (e) {}
    openPanel();
    try { $('aiInput').focus(); } catch (e) {}
  }
  fab.addEventListener('click', () => {
    if (panel.classList.contains('hidden')) openPanel();
    else { panel.classList.add('hidden'); clearAiHash(); }
  });
  $('aiClose').addEventListener('click', () => { panel.classList.add('hidden'); clearAiHash(); });
  window.addEventListener('hashchange', () => { if (aiHashWanted()) openFromAiHash(); });
  if (aiHashWanted()) { setTimeout(openFromAiHash, 0); setInterval(openFromAiHash, 400); }

  // —— 副驾开关：只在离线单人局有意义 ——
  function soloOn() {
    try { return !!localSolo && window.Solo && Solo.isRunning(); } catch (e) { return false; }
  }
  function campaignOn() {
    try { return !!(window.Solo && Solo.isRunning() && Solo.mode && Solo.mode() === 'campaign'); } catch (e) { return false; }
  }
  function syncCp() {
    const campaign = campaignOn();
    const label = document.querySelector('label.ai-cp');
    if (label) label.style.display = campaign ? 'none' : '';
    const on = soloOn() && !campaign;
    const cp = $('aiCp');
    cp.disabled = !on;
    if (label) label.style.opacity = on ? '1' : '.45';
    if (window.Solo && typeof Solo.assist === 'function') cp.checked = !campaign && !!Solo.assist();
  }
  $('aiCp').addEventListener('change', (e) => {
    if (!window.Solo || typeof Solo.setAssist !== 'function') { e.target.checked = false; return; }
    Solo.setAssist(e.target.checked && soloOn());
    const k = e.target.checked ? 'actAssistOn' : 'actAssistOff';
    log('ai-sys', SA(k), k);
  });

  // —— 聊天 ——
  let busy = false;
  async function ask(text, quiet) {
    if (!text || busy) return;
    busy = true;
    if (!quiet) log('ai-me', text);
    if (!eggOn) {
      const wantLang = langSwitchCode(text);
      if (wantLang) {
        const sw = switchUiLang(wantLang);
        if (sw) {
          const msg = S('langSwitched', { name: sw.name });
          log('ai-sys', msg, 'langSwitched', { name: sw.name });
          busy = false;
          return;
        }
      }
      const act = localAct(text);          // 明显的动作请求：本地直接做，不等模型
      if (act) {
        const r = doAct(act.name, act.arg);
        log('ai-sys', r.msg);
        busy = false;
        return;
      }
    }
    const wait = log('ai-sys', S('thinking'));
    try {
      const r = await api('/api/ai/chat', { method: 'POST', body: JSON.stringify({ text: text, lang: uiLang(), locale: rawLang() }) });
      wait.remove();
      if (r && r.ok) {
        if (typeof r.egg === 'boolean') eggOn = r.egg;
        runMarks(r.reply);
      }
      else if (r && r.key === 'aiNoKey') log('ai-sys', S('noKey'));
      else if (r && r.key === 'notLoggedIn') log('ai-sys', S('needLogin'));
      else log('ai-sys', S('err', { m: (r && (r.msg || r.key)) || 'network' }));
    } catch (e) {
      wait.remove();
      log('ai-sys', S('err', { m: (e && e.message) || 'network' }));
    }
    busy = false;
  }
  function send() {
    const v = $('aiInput').value.trim();
    if (!v) return;
    $('aiInput').value = '';
    ask(v);
  }
  $('aiSendBtn').addEventListener('click', send);
  $('aiInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') send(); });

  // 死因既有本地写进存档的中文，也有服务器回传的键，统一翻一遍
  function deathText(d) {
    if (!d) return '';
    const k = ({ '撞墙了': 'deadWall', '咬到自己了': 'deadSelf', '撞到对手了': 'deadOther' })[d] || d;
    return /^dead(Wall|Self|Other)$/.test(k) ? S(k) : d;
  }
  function diffName(d) {
    const m = { easy: 'dEasy', normal: 'dNormal', hard: 'dHard', nightmare: 'dNightmare' };
    return S(m[d] || 'dNormal');
  }
  function statLine(st) {
    if (!st) return S('stNone');
    const b = st.best || {};
    return S('stGames', { g: st.games || 0, s: st.solo || 0, o: st.online || 0, a: st.avg || 0 }) + '\n'
      + S('stBest', { e: b.easy || 0, n: b.normal || 0, h: b.hard || 0, m: b.nightmare || 0, on: b.online || 0 })
      + (st.topDeath ? '\n' + S('stDeath', { d: deathText(st.topDeath) }) : '');
  }
  async function showStats() {
    const r = await api('/api/ai/state');
    if (!r || !r.ok) { log('ai-sys', S('needLogin')); return; }
    log('ai-sys', statLine(r.stats));
    const last = (r.games || []).slice(0, 3);
    for (const g of last) {
      const d = new Date(g.ts || Date.now());
      const mode = g.mode === 'solo' ? S('rowSolo', { d: diffName(g.diff) }) : S('rowOnline');
      log('ai-sys', '· ' + (d.getMonth() + 1) + '/' + d.getDate() + ' ' + mode + ' ' + S('rowPts', { n: g.score || 0 }) + ' · ' + deathText(g.death));
    }
  }
  async function doReview() {
    const g = lastGame;
    // 这局在死亡时已经 /api/ai/record 过了，复盘只取文案，别再存一遍
    const body = g ? { mode: g.mode, diff: g.diff, score: g.score, ticks: g.ticks, death: g.death, recorded: true, lang: uiLang() }
      : { mode: 'solo', diff: 'normal', score: 0, ticks: 0, death: '刚上手', recorded: true, lang: uiLang() };
    const wait = log('ai-sys', S('thinking'));
    try {
      const r = await api('/api/ai/review', { method: 'POST', body: JSON.stringify(body) });
      wait.remove();
      if (r && r.ok) runMarks(r.reply);
      else if (r && r.key === 'aiNoKey') log('ai-sys', S('noKey'));
      else log('ai-sys', S('err', { m: (r && (r.msg || r.key)) || 'network' }));
    } catch (e) {
      wait.remove();
      log('ai-sys', S('err', { m: (e && e.message) || 'network' }));
    }
  }
  document.querySelectorAll('#aiChips button').forEach((b) => {
    b.addEventListener('click', () => {
      const k = b.dataset.ai;
      if (k === 'stats') showStats();
      else if (k === 'review') doReview();
      else if (k === 'tips') ask(S('tipAsk'));
      else if (k === 'clear') { $('aiLog').innerHTML = ''; }
    });
  });

  // —— 教练提示（本地规则，不联网） ——
  let lastHint = '', hintAt = 0;
  function tickCoach() {
    if (!inGame()) { hint.classList.remove('show'); return; }
    const m = me();
    if (!m || !m.alive) { hint.classList.remove('show'); syncCp(); return; }
    const look = scan(m.dir, 4);
    let text = '';
    if (look.type && look.dist <= 3) {
      const t = bestTurn();
      if (t) text = S(look.type === 'wall' ? 'wall' : look.type === 'body' ? 'body' : 'other', { d: glow[t], n: look.dist });
    } else {
      const fd = (typeof foods !== 'undefined' && foods) || [];   // 别跟页面里的 foods 重名（TDZ）
      const h = m.body[0];
      let near = null, nd = 1e9, ndir = '';
      for (const d in DIRS) {
        if (d === OPP[m.dir]) continue;
        for (const f of fd) {
          const dist = Math.abs(f[0] - h[0]) + Math.abs(f[1] - h[1]);
          if (dist < nd && dist <= 6) {
            const dirOk = (DIRS[d].x === 0 ? f[0] === h[0] : Math.sign(f[0] - h[0]) === DIRS[d].x)
              && (DIRS[d].y === 0 ? f[1] === h[1] : Math.sign(f[1] - h[1]) === DIRS[d].y);
            if (dirOk && !collide(d)) { nd = dist; near = f; ndir = d; }
          }
        }
      }
      if (near && Math.random() < 0.35) text = S('food', { d: glow[ndir], n: nd });
    }
    if (text) {
      hint.textContent = text;
      hint.classList.add('show');
      hintAt = Date.now();
      lastHint = text;
    } else if (lastHint && Date.now() - hintAt > 2500) {
      hint.classList.remove('show');
      lastHint = '';
    }
  }

  // —— 记一局：自己从活到死的那一刻上报 ——
  let lastGame = null, deadFlag = false, gamesSeen = 0;
  async function tickRecord() {
    const m = me();
    if (!m) { deadFlag = false; return; }
    if (m.alive) { deadFlag = false; return; }
    if (deadFlag) return;
    deadFlag = true;
    let tick = 0;
    try { tick = (window.__lastState && window.__lastState.tick) || 0; } catch (e) {}
    const mode = soloOn() ? 'solo' : 'online';
    const diff = (function () { try { const s = document.getElementById('soloBot'); return (s && s.value) || 'normal'; } catch (e) { return 'normal'; } })();
    const why = (function () { try { return t(m.deathReason) || m.deathReason || ''; } catch (e) { return m.deathReason || ''; } })();
    const DEATH_CN = { deadWall: '撞墙了', deadSelf: '咬到自己了', deadOther: '撞到对手了' };
    lastGame = { mode, diff, score: m.score || 0, ticks: tick, death: DEATH_CN[m.deathReason] || m.deathReason || '' };
    gamesSeen++;
    const r = await api('/api/ai/record', { method: 'POST', body: JSON.stringify(lastGame) });
    if (r && r.ok) log('ai-sys', S('dielog', { n: lastGame.score, why: why || '-' }));
    if (mode === 'solo') {   // 本地最高分顺手推到账号上，换设备能接上
      try {
        const b = window.Solo ? Solo.best(lastGame.diff) : 0;
        if (b > 0) api('/api/ai/best', { method: 'POST', body: JSON.stringify({ diff: lastGame.diff, score: b }) });
      } catch (e) {}
    }
  }

  setTimeout(() => { try { if (typeof authUser !== 'undefined' && authUser) syncBest(); } catch (e) {} }, 1800);
  setInterval(tickCoach, 180);
  setInterval(tickRecord, 400);
  setInterval(syncCp, 500);

  window.SnakeAI = { open: openPanel, ask, coach: tickCoach, review: doReview, act: doAct,
    debug: () => { const m = me(); return { panel: (typeof currentPanel!=='undefined'?currentPanel:''), me: m ? { alive: m.alive, dir: m.dir, head: m.body[0], score: m.score } : null, look: m ? scan(m.dir, 4) : null, safe: safeDirs() }; } };
})();
