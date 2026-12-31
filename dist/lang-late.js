/* 后加模块的文案补丁：皮肤商店、群组面板
 * i18n.js 里那套 74 语字典是主站 UI，本文件只补后来新增的部分。
 * 没补的语种会自动回落英文（i18n.js 的 t() 就这么设计的）。
 */
(function(){
  'use strict';
  var L = {
    'en': {
      mySkin:'Current skin', mySkinChange:'Change',
      skinSecTitle:'Skin preview', skinSecSub:'Check in daily to earn coins; skins equip automatically', skinSecCta:'Open the shop',
      shop_title:'Skin shop', shop_guestNoCoins:'Guests cannot earn coins', shop_streak:'Daily streak: {n} days',
      shop_guestNoCheckin:'Guests cannot check in', shop_checked:'Checked in today', shop_checkin:'Check in for coins',
      shop_tipGuest:'Guests can only try the classic colour. Sign up and your check-ins and skins stay on your account.',
      shop_tip:'Each check-in gives +10 coins; 3 days in a row +15, 7 days +20. Skins equip automatically and take effect when you enter a room again.',
      shop_free:'Free', shop_using:'In use', shop_equip:'Equip', shop_needSignup:'Sign up to buy', shop_buy:'Buy',
      shop_noCoins:'Not enough coins', shop_checkinOk:'Checked in, +{n} coins ({s} days in a row)',
      shop_buyOk:'Purchased and equipped', shop_equipOk:'Equipped, takes effect next round',
      shop_checkinFail:'Check-in failed', shop_buyFail:'Purchase failed', shop_equipFail:'Switch failed',
      shop_loginFirst:'Log in first to visit the shop',
      shop_footA:'Like the game?', shop_footB:'Sponsor on Afdian', shop_footC:'the price of a milk tea keeps the server running for ages',
      shop_footTip:'Skins only cost in-game coins, never real money',
      skin_classic:'Classic', skin_classicD:'System-assigned colour, free',
      skin_neon:'Neon purple', skin_neonD:'Glowing purple',
      skin_ice:'Ice blue', skin_iceD:'Cool aqua blue',
      skin_lime:'Lime green', skin_limeD:'A notch brighter than grass',
      skin_gold:'Gold', skin_goldD:'Comes with a golden halo',
      skin_rose:'Rose', skin_roseD:'Soft pink with a halo',
      skin_rainbow:'Rainbow', skin_rainbowD:'A different colour for every segment',
      skin_shadow:'Ink', skin_shadowD:'White ghosts on black',
      grp_group:'Groups', grp_create:'Create', grp_createPh:'Group name (1-16 chars)',
      grp_search:'Search', grp_searchPh:'Group name or ID', grp_myGroups:'My groups',
      grp_noGroups:'You have not joined any group yet', grp_owner:'Owner', grp_people:'members',
      grp_enter:'Open', grp_back:'Back', grp_send:'Send', grp_sendPh:'Say something…',
      grp_manage:'Members', grp_requests:'Join requests', grp_agree:'Accept', grp_reject:'Reject',
      grp_kick:'Remove', grp_addFriend:'Add friend', grp_leave:'Leave', grp_dissolve:'Delete group',
      grp_me:'Me', grp_joined:'Joined', grp_applied:'Requested', grp_apply:'Request to join',
      grp_created:'Group created', grp_reqSent:'Request sent, waiting for the owner',
      grp_kicked:'You were removed from the group', grp_dissolved:'The group was deleted',
      grp_reqArrived:'{name} wants to join "{group}"', grp_emptyChat:'No messages yet, say hi!',
      grp_notFound:'No group found', grp_confirmDissolve:'Delete "{name}"? All messages will be lost',
      grp_confirmLeave:'Leave "{name}"?', grp_maxTip:'You can own at most 5 groups, please delete some first',
      grp_youAreOwner:'You are the owner',
      grp_recall:'Recall', grp_recalled:'recalled a message', grp_recallFail:'Recall failed',
      loginNeeded:'Not logged in', chip_groups:'Groups'
    },
    'zh-CN': {
      mySkin:'当前皮肤', mySkinChange:'更换',
      skinSecTitle:'皮肤预览', skinSecSub:'每天签到攒金币，买完自动换上', skinSecCta:'去商店换皮肤',
      shop_title:'皮肤商店', shop_guestNoCoins:'游客不能攒金币', shop_streak:'连续签到 {n} 天',
      shop_guestNoCheckin:'游客不能签到', shop_checked:'今天已签到', shop_checkin:'签到领金币',
      shop_tipGuest:'游客只能试穿经典原色，注册账号后签到和买皮肤都会记在账号上。',
      shop_tip:'每天签到 +10 金币，连签 3 天 +15、7 天 +20；买完自动换上，换皮肤后重新进房间生效。',
      shop_free:'免费', shop_using:'正在使用', shop_equip:'换上', shop_needSignup:'注册后可买', shop_buy:'购买',
      shop_noCoins:'金币不够', shop_checkinOk:'签到成功，+{n} 金币（连续 {s} 天）',
      shop_buyOk:'买到了，已经自动穿上', shop_equipOk:'已换上，下一局生效',
      shop_checkinFail:'签到失败', shop_buyFail:'购买失败', shop_equipFail:'切换失败',
      shop_loginFirst:'先登录再来逛商店',
      shop_footA:'喜欢这个游戏？', shop_footB:'爱发电赞助', shop_footC:'一杯奶茶的钱也够服务器跑很久',
      shop_footTip:'皮肤只花游戏金币，不花真钱',
      skin_classic:'经典原色', skin_classicD:'系统分配的颜色，免费',
      skin_neon:'霓虹紫', skin_neonD:'紫得发光',
      skin_ice:'冰蓝', skin_iceD:'冷静的水蓝',
      skin_lime:'柠檬绿', skin_limeD:'比草地更亮一等',
      skin_gold:'黄金', skin_goldD:'自带金边光晕',
      skin_rose:'玫瑰', skin_roseD:'带光晕的粉',
      skin_rainbow:'彩虹', skin_rainbowD:'每一节换一个颜色',
      skin_shadow:'墨影', skin_shadowD:'黑底上的白色残影',
      grp_group:'群组', grp_create:'创建群', grp_createPh:'输入群名（1-16 字）',
      grp_search:'搜索', grp_searchPh:'群名或群号', grp_myGroups:'我的群',
      grp_noGroups:'还没有加入任何群', grp_owner:'群主', grp_people:'人',
      grp_enter:'进入', grp_back:'返回', grp_send:'发送', grp_sendPh:'说点什么…',
      grp_manage:'成员管理', grp_requests:'入群申请', grp_agree:'同意', grp_reject:'拒绝',
      grp_kick:'踢出', grp_addFriend:'加好友', grp_leave:'退出群', grp_dissolve:'解散群',
      grp_me:'我', grp_joined:'已加入', grp_applied:'已申请', grp_apply:'申请加入',
      grp_created:'群创建好了', grp_reqSent:'申请已发送，等群主同意',
      grp_kicked:'你被移出群聊', grp_dissolved:'群已解散',
      grp_reqArrived:'{name} 申请加入「{group}」', grp_emptyChat:'还没有人说话，打个招呼吧',
      grp_notFound:'没搜到群', grp_confirmDissolve:'确定解散「{name}」？解散后记录都会消失',
      grp_confirmLeave:'确定退出「{name}」？', grp_maxTip:'每人最多创建 5 个群，请先删除几个群',
      grp_youAreOwner:'你是群主',
      grp_recall:'撤回', grp_recalled:'撤回了一条消息', grp_recallFail:'撤回失败',
      loginNeeded:'未登录', chip_groups:'群组',
      micDenied:'麦克风被拒绝了，先在地址栏允许一下',
      micIframeDenied:'小窗里用不了麦克风，点右上角 ⧉ 在新标签页打开',
    },
    'zh-TW': {
      mySkin:'目前造型', mySkinChange:'更換',
      skinSecTitle:'造型預覽', skinSecSub:'每天簽到存金幣，買完自動換上', skinSecCta:'去商店換造型',
      shop_title:'造型商店', shop_guestNoCoins:'訪客不能存金幣', shop_streak:'連續簽到 {n} 天',
      shop_guestNoCheckin:'訪客不能簽到', shop_checked:'今天已簽到', shop_checkin:'簽到領金幣',
      shop_tipGuest:'訪客只能試穿經典原色，註冊帳號後簽到和買造型都會記在帳號上。',
      shop_tip:'每天簽到 +10 金幣，連簽 3 天 +15、7 天 +20；買完自動換上，換造型後重新進房間生效。',
      shop_free:'免費', shop_using:'正在使用', shop_equip:'換上', shop_needSignup:'註冊後可買', shop_buy:'購買',
      shop_noCoins:'金幣不夠', shop_checkinOk:'簽到成功，+{n} 金幣（連續 {s} 天）',
      shop_buyOk:'買到了，已經自動穿上', shop_equipOk:'已換上，下一局生效',
      shop_checkinFail:'簽到失敗', shop_buyFail:'購買失敗', shop_equipFail:'切換失敗',
      shop_loginFirst:'先登入再來逛商店',
      shop_footA:'喜歡這個遊戲？', shop_footB:'愛發電贊助', shop_footC:'一杯奶茶的錢也夠伺服器跑很久',
      shop_footTip:'造型只花遊戲金幣，不花真錢',
      skin_classic:'經典原色', skin_classicD:'系統分配的顏色，免費',
      skin_neon:'霓虹紫', skin_neonD:'紫得發光',
      skin_ice:'冰藍', skin_iceD:'冷靜的水藍',
      skin_lime:'檸檬綠', skin_limeD:'比草地更亮一等',
      skin_gold:'黃金', skin_goldD:'自帶金邊光暈',
      skin_rose:'玫瑰', skin_roseD:'帶光暈的粉',
      skin_rainbow:'彩虹', skin_rainbowD:'每一節換一個顏色',
      skin_shadow:'墨影', skin_shadowD:'黑底上的白色殘影',
      grp_group:'群組', grp_create:'建立群組', grp_createPh:'輸入群組名稱（1-16 字）',
      grp_search:'搜尋', grp_searchPh:'群組名稱或群組號', grp_myGroups:'我的群組',
      grp_noGroups:'還沒有加入任何群組', grp_owner:'群主', grp_people:'人',
      grp_enter:'進入', grp_back:'返回', grp_send:'傳送', grp_sendPh:'說點什麼…',
      grp_manage:'成員管理', grp_requests:'入群申請', grp_agree:'同意', grp_reject:'拒絕',
      grp_kick:'踢出', grp_addFriend:'加好友', grp_leave:'退出群組', grp_dissolve:'解散群組',
      grp_me:'我', grp_joined:'已加入', grp_applied:'已申請', grp_apply:'申請加入',
      grp_created:'群組建立好了', grp_reqSent:'申請已送出，等群主同意',
      grp_kicked:'你被移出群組', grp_dissolved:'群組已解散',
      grp_reqArrived:'{name} 申請加入「{group}」', grp_emptyChat:'還沒有人說話，打個招呼吧',
      grp_notFound:'沒搜到群組', grp_confirmDissolve:'確定解散「{name}」？解散後記錄都會消失',
      grp_confirmLeave:'確定退出「{name}」？', grp_maxTip:'每人最多建立 5 個群組，請先刪除幾個群組',
      grp_youAreOwner:'你是群主',
      grp_recall:'收回', grp_recalled:'收回了一則訊息', grp_recallFail:'收回失敗',
      loginNeeded:'未登入', chip_groups:'群組',
      micDenied:'麥克風被拒絕了，先在網址列允許一下',
      micIframeDenied:'小窗裡用不了麥克風，點右上角 ⧉ 在新分頁打開',
    },
    'cs': {
      mySkin:'Aktuální skin', mySkinChange:'Změnit',
      skinSecTitle:'Náhled skinů', skinSecSub:'Denním přihlášením získáš mince, skin se nasadí sám', skinSecCta:'Otevřít obchod',
      shop_title:'Obchod se skiny', shop_guestNoCoins:'Hosté nemohou získávat mince', shop_streak:'Série přihlášení: {n} dní',
      shop_guestNoCheckin:'Hosté se nemohou přihlásit', shop_checked:'Dnes už přihlášeno', shop_checkin:'Přihlásit se o mince',
      shop_tipGuest:'Hosté si mohou vyzkoušet jen klasickou barvu. Po registraci se přihlášení i skiny ukládají k účtu.',
      shop_tip:'Každé denní přihlášení +10 mincí, 3 dny v řadě +15, 7 dní +20. Skin se nasadí automaticky a projeví se po dalším vstupu do místnosti.',
      shop_free:'Zdarma', shop_using:'Používá se', shop_equip:'Nasadit', shop_needSignup:'Koupit po registraci',
      shop_buy:'Koupit', shop_noCoins:'Málo mincí', shop_checkinOk:'Přihlášeno, +{n} mincí (série {s} dní)',
      shop_buyOk:'Zakoupeno a nasazeno', shop_equipOk:'Nasazeno, projeví se v příštím kole',
      shop_checkinFail:'Přihlášení se nezdařilo', shop_buyFail:'Nákup se nezdařil', shop_equipFail:'Přepnutí se nezdařilo',
      shop_loginFirst:'Nejprve se přihlas, ať můžeš nakupovat',
      shop_footA:'Líbí se ti hra?', shop_footB:'Sponzoruj na Afdianu', shop_footC:'cena jedné kávy udrží server běžet dlouho',
      shop_footTip:'Skin stojí jen herní mince, nikdy skutečné peníze',
      skin_classic:'Klasická', skin_classicD:'Systémová barva, zdarma',
      skin_neon:'Neonová fialová', skin_neonD:'Září fialově',
      skin_ice:'Ledová modrá', skin_iceD:'Chladná vodní modrá',
      skin_lime:'Limetková zelená', skin_limeD:'O něco jasnější než tráva',
      skin_gold:'Zlatá', skin_goldD:'Má zlatou záři',
      skin_rose:'Růžová', skin_roseD:'Jemná růžová se září',
      skin_rainbow:'Duha', skin_rainbowD:'Každý dílek jiná barva',
      skin_shadow:'Inkoust', skin_shadowD:'Bílé stíny na černé',
      grp_group:'Skupiny', grp_create:'Vytvořit skupinu', grp_createPh:'Název skupiny (1–16 znaků)',
      grp_search:'Hledat', grp_searchPh:'Název nebo ID skupiny', grp_myGroups:'Moje skupiny',
      grp_noGroups:'Zatím nejsi v žádné skupině', grp_owner:'Vlastník', grp_people:'členů',
      grp_enter:'Otevřít', grp_back:'Zpět', grp_send:'Odeslat', grp_sendPh:'Napiš něco…',
      grp_manage:'Členové', grp_requests:'Žádosti o vstup', grp_agree:'Přijmout', grp_reject:'Odmítnout',
      grp_kick:'Odebrat', grp_addFriend:'Přidat přítele', grp_leave:'Opustit', grp_dissolve:'Zrušit skupinu',
      grp_me:'Já', grp_joined:'Připojen', grp_applied:'Požádáno', grp_apply:'Požádat o vstup',
      grp_created:'Skupina vytvořena', grp_reqSent:'Žádost odeslána, čeká na vlastníka',
      grp_kicked:'Byli jsi odebrán ze skupiny', grp_dissolved:'Skupina byla zrušena',
      grp_reqArrived:'{name} chce vstoupit do „{group}“', grp_emptyChat:'Zatím nikdo nemluví, pozdrav!',
      grp_notFound:'Skupina nenalezena', grp_confirmDissolve:'Zrušit „{name}“? Zprávy zmizí',
      grp_confirmLeave:'Opustit „{name}“?', grp_maxTip:'Můžeš vlastnit nejvýše 5 skupin, nejprve některé zruš',
      grp_youAreOwner:'Jsi vlastník',
      grp_recall:'Odvolat', grp_recalled:'odvolal zprávu', grp_recallFail:'Odvolání se nezdařilo',
      loginNeeded:'Nejsi přihlášen', chip_groups:'Skupiny',
      micDenied:'Mikrofon je blokován, povolte ho v adresním řádku',
    },
    'ja': {
      mySkin:'現在のスキン', mySkinChange:'変更',
      skinSecTitle:'スキン見本', skinSecSub:'毎日のチェックインでコインを貯めて、購入後は自動で装着', skinSecCta:'ショップを開く',
      shop_title:'スキンショップ', shop_guestNoCoins:'ゲストはコインを貯められません', shop_streak:'連続ログイン {n} 日',
      shop_guestNoCheckin:'ゲストはチェックインできません', shop_checked:'今日はチェックイン済み',
      shop_checkin:'チェックインでコイン',
      shop_tipGuest:'ゲストはクラシックカラーしか試せません。登録するとチェックインとスキンがアカウントに残ります。',
      shop_tip:'毎日チェックインで +10 コイン、3 日連続で +15、7 日で +20。購入後は自動で装着され、次にルームへ入ると反映されます。',
      shop_free:'無料', shop_using:'使用中', shop_equip:'装着', shop_needSignup:'登録後に購入可', shop_buy:'購入',
      shop_noCoins:'コイン不足', shop_checkinOk:'チェックイン成功、+{n} コイン（{s} 日連続）',
      shop_buyOk:'購入して自動装着しました', shop_equipOk:'装着しました。次の対戦から有効',
      shop_checkinFail:'チェックイン失敗', shop_buyFail:'購入失敗', shop_equipFail:'切り替え失敗',
      shop_loginFirst:'先にログインしてください',
      shop_footA:'このゲームが好き？', shop_footB:'Afdian で支援', shop_footC:'ミルクティー1杯でサーバーが長く動きます',
      shop_footTip:'スキンはゲーム内コインのみ、現金は不要',
      skin_classic:'クラシック', skin_classicD:'システム割り当ての色、無料',
      skin_neon:'ネオン紫', skin_neonD:'紫に光る',
      skin_ice:'アイスブルー', skin_iceD:'落ちた水色',
      skin_lime:'ライムグリーン', skin_limeD:'芝生より一段明るい',
      skin_gold:'ゴールド', skin_goldD:'金の光をまとう',
      skin_rose:'ローズ', skin_roseD:'光を帯びたピンク',
      skin_rainbow:'レインボー', skin_rainbowD:'区間ごとに色が変わる',
      skin_shadow:'インク', skin_shadowD:'黒地に白い残像',
      grp_group:'グループ', grp_create:'グループ作成', grp_createPh:'グループ名（1〜16文字）',
      grp_search:'検索', grp_searchPh:'グループ名かID', grp_myGroups:'参加中のグループ',
      grp_noGroups:'まだグループに参加していません', grp_owner:'オーナー', grp_people:'人',
      grp_enter:'入る', grp_back:'戻る', grp_send:'送信', grp_sendPh:'何か言ってみよう…',
      grp_manage:'メンバー', grp_requests:'参加申請', grp_agree:'承認', grp_reject:'拒否',
      grp_kick:'退出させる', grp_addFriend:'友達追加', grp_leave:'退出', grp_dissolve:'グループ解散',
      grp_me:'私', grp_joined:'参加済み', grp_applied:'申請済み', grp_apply:'参加申請する',
      grp_created:'グループを作成しました', grp_reqSent:'申請を送信しました。オーナーの承認待ちです',
      grp_kicked:'グループから外されました', grp_dissolved:'グループは解散しました',
      grp_reqArrived:'{name} が「{group}」への参加を申請', grp_emptyChat:'まだ誰も発言していません。挨拶しましょう',
      grp_notFound:'グループが見つかりません', grp_confirmDissolve:'「{name}」を解散しますか？記録は消えます',
      grp_confirmLeave:'「{name}」を退出しますか？', grp_maxTip:'1人5個まで作成できます。先にいくつか解散してください',
      grp_youAreOwner:'あなたがオーナーです',
      grp_recall:'撤回', grp_recalled:'メッセージを撤回しました', grp_recallFail:'撤回に失敗',
      loginNeeded:'未ログイン', chip_groups:'グループ',
      micDenied:'マイクが拒否されました。アドレスバーで許可してください',
    },
    'ko': {
      mySkin:'현재 스킨', mySkinChange:'변경',
      skinSecTitle:'스킨 미리보기', skinSecSub:'매일 출석으로 코인을 모으면 구매 후 자동으로 착용됩니다', skinSecCta:'상점 열기',
      shop_title:'스킨 상점', shop_guestNoCoins:'게스트는 코인을 모을 수 없어요', shop_streak:'연속 출석 {n}일',
      shop_guestNoCheckin:'게스트는 출석할 수 없어요', shop_checked:'오늘 출석 완료', shop_checkin:'출석하고 코인 받기',
      shop_tipGuest:'게스트는 클래식 색만 써 볼 수 있어요. 가입하면 출석과 스킨이 계정에 저장됩니다.',
      shop_tip:'매일 출석 +10 코인, 3일 연속 +15, 7일 +20. 구매하면 자동으로 착용되고 방에 다시 들어가면 적용됩니다.',
      shop_free:'무료', shop_using:'사용 중', shop_equip:'착용', shop_needSignup:'가입 후 구매 가능', shop_buy:'구매',
      shop_noCoins:'코인 부족', shop_checkinOk:'출석 완료, +{n} 코인 ({s}일 연속)',
      shop_buyOk:'구매하고 자동 착용했어요', shop_equipOk:'착용 완료, 다음 판부터 적용',
      shop_checkinFail:'출석 실패', shop_buyFail:'구매 실패', shop_equipFail:'전환 실패',
      shop_loginFirst:'먼저 로그인하고 오세요',
      shop_footA:'이 게임이 좋으신가요?', shop_footB:'Afdian 후원', shop_footC:'밀크티 한 잔 값이면 서버가 오래 돌아갑니다',
      shop_footTip:'스킨은 게임 코인으로만, 현금은 안 씁니다',
      skin_classic:'클래식', skin_classicD:'시스템 지정 색, 무료',
      skin_neon:'네온 퍼플', skin_neonD:'보랏빛으로 빛남',
      skin_ice:'아이스 블루', skin_iceD:'차분한 물빛',
      skin_lime:'라임 그린', skin_limeD:'잔디보다 한 단계 밝음',
      skin_gold:'골드', skin_goldD:'금빛 광채가 있음',
      skin_rose:'로즈', skin_roseD:'광채가 있는 분홍',
      skin_rainbow:'무지개', skin_rainbowD:'구간마다 색이 바뀜',
      skin_shadow:'잉크', skin_shadowD:'검정 위의 흰 잔상',
      grp_group:'그룹', grp_create:'그룹 만들기', grp_createPh:'그룹 이름 (1~16자)',
      grp_search:'검색', grp_searchPh:'그룹 이름 또는 ID', grp_myGroups:'내 그룹',
      grp_noGroups:'아직 참여한 그룹이 없습니다', grp_owner:'방장', grp_people:'명',
      grp_enter:'들어가기', grp_back:'뒤로', grp_send:'보내기', grp_sendPh:'뭐라고 말해 보세요…',
      grp_manage:'멤버', grp_requests:'참여 신청', grp_agree:'수락', grp_reject:'거절',
      grp_kick:'내보내기', grp_addFriend:'친구 추가', grp_leave:'나가기', grp_dissolve:'그룹 삭제',
      grp_me:'나', grp_joined:'참여함', grp_applied:'신청함', grp_apply:'참여 신청',
      grp_created:'그룹을 만들었습니다', grp_reqSent:'신청을 보냈습니다. 방장 승인을 기다리세요',
      grp_kicked:'그룹에서 내보내졌습니다', grp_dissolved:'그룹이 삭제되었습니다',
      grp_reqArrived:'{name} 님이 「{group}」 참여를 신청했습니다', grp_emptyChat:'아직 아무도 말이 없어요. 인사해 보세요',
      grp_notFound:'그룹을 찾을 수 없습니다', grp_confirmDissolve:'「{name}」을(를) 삭제할까요? 기록이 사라집니다',
      grp_confirmLeave:'「{name}」에서 나갈까요?', grp_maxTip:'1인당 최대 5개까지 만들 수 있습니다. 먼저 몇 개를 삭제하세요',
      grp_youAreOwner:'당신이 방장입니다',
      grp_recall:'회수', grp_recalled:'메시지를 회수했습니다', grp_recallFail:'회수 실패',
      loginNeeded:'로그인되지 않음', chip_groups:'그룹',
      micDenied:'마이크가 차단되었습니다. 주소창에서 허용해 주세요',
    },
    'ru': {
      mySkin:'Текущий скин', mySkinChange:'Сменить',
      skinSecTitle:'Скины', skinSecSub:'Ежедневные отметки дают монеты, скин надевается сам', skinSecCta:'Открыть магазин',
      shop_title:'Магазин скинов', shop_guestNoCoins:'Гости не могут копить монеты', shop_streak:'Серия входов: {n} дн.',
      shop_guestNoCheckin:'Гости не могут отмечаться', shop_checked:'Сегодня уже отмечено', shop_checkin:'Отметиться за монеты',
      shop_tipGuest:'Гости могут примерять только классический цвет. После регистрации отметки и скины сохраняются в аккаунте.',
      shop_tip:'Каждая отметка +10 монет; 3 дня подряд +15, 7 дней +20. Скин надевается автоматически и действует после повторного входа в комнату.',
      shop_free:'Бесплатно', shop_using:'Используется', shop_equip:'Надеть', shop_needSignup:'Купить после регистрации',
      shop_buy:'Купить', shop_noCoins:'Мало монет', shop_checkinOk:'Отмечено, +{n} монет (серия {s} дн.)',
      shop_buyOk:'Куплено и автоматически надето', shop_equipOk:'Надето, действует со следующего раунда',
      shop_checkinFail:'Не удалось отметить', shop_buyFail:'Не удалось купить', shop_equipFail:'Не удалось переключить',
      shop_loginFirst:'Сначала войдите, чтобы зайти в магазин',
      shop_footA:'Нравится игра?', shop_footB:'Поддержать на Afdian', shop_footC:'цена одного чая — и сервер работает долго',
      shop_footTip:'Скины стоят только игровые монеты, никогда реальные деньги',
      skin_classic:'Классика', skin_classicD:'Системный цвет, бесплатно',
      skin_neon:'Неоновый фиолетовый', skin_neonD:'Светится фиолетовым',
      skin_ice:'Ледяной синий', skin_iceD:'Спокойный водяной синий',
      skin_lime:'Лимонный', skin_limeD:'Чуть ярче травы',
      skin_gold:'Золото', skin_goldD:'С золотым сиянием',
      skin_rose:'Роза', skin_roseD:'Мягкий розовый со свечением',
      skin_rainbow:'Радуга', skin_rainbowD:'Каждый сегмент другого цвета',
      skin_shadow:'Чернила', skin_shadowD:'Белые следы на чёрном',
      grp_group:'Группы', grp_create:'Создать группу', grp_createPh:'Название группы (1–16 симв.)',
      grp_search:'Поиск', grp_searchPh:'Название или ID группы', grp_myGroups:'Мои группы',
      grp_noGroups:'Вы ещё не вступили ни в одну группу', grp_owner:'Владелец', grp_people:'чел.',
      grp_enter:'Войти', grp_back:'Назад', grp_send:'Отправить', grp_sendPh:'Напишите что-нибудь…',
      grp_manage:'Участники', grp_requests:'Заявки', grp_agree:'Принять', grp_reject:'Отклонить',
      grp_kick:'Исключить', grp_addFriend:'В друзья', grp_leave:'Выйти', grp_dissolve:'Удалить группу',
      grp_me:'Я', grp_joined:'Вступил', grp_applied:'Заявка отправлена', grp_apply:'Подать заявку',
      grp_created:'Группа создана', grp_reqSent:'Заявка отправлена, ждём владельца',
      grp_kicked:'Вас исключили из группы', grp_dissolved:'Группа удалена',
      grp_reqArrived:'{name} хочет вступить в «{group}»', grp_emptyChat:'Пока никто не писал, скажите «привет»',
      grp_notFound:'Группа не найдена', grp_confirmDissolve:'Удалить «{name}»? Все сообщения исчезнут',
      grp_confirmLeave:'Выйти из «{name}»?', grp_maxTip:'Можно владеть не более 5 группами, сначала удалите лишние',
      grp_youAreOwner:'Вы владелец',
      grp_recall:'Отозвать', grp_recalled:'отозвал сообщение', grp_recallFail:'Не удалось отозвать',
      loginNeeded:'Вы не вошли', chip_groups:'Группы',
      micDenied:'Доступ к микрофону запрещён, разрешите его в адресной строке',
    },
    'de': {
      mySkin:'Aktueller Skin', mySkinChange:'Ändern',
      skinSecTitle:'Skin-Vorschau', skinSecSub:'Täglich einchecken bringt Münzen, Skins werden automatisch angelegt', skinSecCta:'Shop öffnen',
      shop_title:'Skin-Shop', shop_guestNoCoins:'Gäste können keine Münzen sammeln', shop_streak:'Serie: {n} Tage',
      shop_guestNoCheckin:'Gäste können nicht einchecken', shop_checked:'Heute schon eingecheckt',
      shop_checkin:'Einchecken für Münzen',
      shop_tipGuest:'Gäste können nur die klassische Farbe testen. Nach der Registrierung bleiben Check-ins und Skins im Konto.',
      shop_tip:'Jeder tägliche Check-in +10 Münzen, 3 Tage in Folge +15, 7 Tage +20. Skins werden automatisch angelegt und wirken beim nächsten Raumbeitritt.',
      shop_free:'Gratis', shop_using:'Aktiv', shop_equip:'Anlegen', shop_needSignup:'Kaufen nach Registrierung',
      shop_buy:'Kaufen', shop_noCoins:'Zu wenig Münzen', shop_checkinOk:'Eingecheckt, +{n} Münzen ({s} Tage in Folge)',
      shop_buyOk:'Gekauft und automatisch angelegt', shop_equipOk:'Angelegt, wirkt ab der nächsten Runde',
      shop_checkinFail:'Check-in fehlgeschlagen', shop_buyFail:'Kauf fehlgeschlagen', shop_equipFail:'Wechsel fehlgeschlagen',
      shop_loginFirst:'Erst einloggen, dann in den Shop',
      shop_footA:'Gefällt dir das Spiel?', shop_footB:'Auf Afdian unterstützen', shop_footC:'Der Preis eines Milchtees hält den Server lange am Laufen',
      shop_footTip:'Skins kosten nur Spielmünzen, nie echtes Geld',
      skin_classic:'Klassisch', skin_classicD:'Systemfarbe, gratis',
      skin_neon:'Neonviolett', skin_neonD:'Leuchtet violett',
      skin_ice:'Eisblau', skin_iceD:'Kühles Wasserblau',
      skin_lime:'Limonengrün', skin_limeD:'Eine Stufe heller als Gras',
      skin_gold:'Gold', skin_goldD:'Mit goldenem Schein',
      skin_rose:'Rosé', skin_roseD:'Zartes Rosa mit Schein',
      skin_rainbow:'Regenbogen', skin_rainbowD:'Jedes Segment eine andere Farbe',
      skin_shadow:'Tinte', skin_shadowD:'Weiße Spuren auf Schwarz',
      grp_group:'Gruppen', grp_create:'Gruppe erstellen', grp_createPh:'Gruppenname (1–16 Zeichen)',
      grp_search:'Suche', grp_searchPh:'Gruppenname oder ID', grp_myGroups:'Meine Gruppen',
      grp_noGroups:'Du bist noch in keiner Gruppe', grp_owner:'Besitzer', grp_people:'Mitgl.',
      grp_enter:'Öffnen', grp_back:'Zurück', grp_send:'Senden', grp_sendPh:'Sag etwas…',
      grp_manage:'Mitglieder', grp_requests:'Beitrittsanfragen', grp_agree:'Annehmen', grp_reject:'Ablehnen',
      grp_kick:'Entfernen', grp_addFriend:'Freund hinzufügen', grp_leave:'Verlassen', grp_dissolve:'Gruppe löschen',
      grp_me:'Ich', grp_joined:'Beigetreten', grp_applied:'Angefragt', grp_apply:'Beitritt anfragen',
      grp_created:'Gruppe erstellt', grp_reqSent:'Anfrage gesendet, warte auf den Besitzer',
      grp_kicked:'Du wurdest aus der Gruppe entfernt', grp_dissolved:'Gruppe gelöscht',
      grp_reqArrived:'{name} möchte „{group}“ beitreten', grp_emptyChat:'Noch keine Nachrichten, sag Hallo!',
      grp_notFound:'Gruppe nicht gefunden', grp_confirmDissolve:'„{name}“ löschen? Alle Nachrichten gehen verloren',
      grp_confirmLeave:'„{name}“ verlassen?', grp_maxTip:'Du kannst höchstens 5 Gruppen besitzen, lösche zuerst welche',
      grp_youAreOwner:'Du bist der Besitzer',
      grp_recall:'Zurückziehen', grp_recalled:'hat eine Nachricht zurückgezogen', grp_recallFail:'Zurückziehen fehlgeschlagen',
      loginNeeded:'Nicht eingeloggt', chip_groups:'Gruppen',
      micDenied:'Mikrofon blockiert, bitte in der Adressleiste erlauben',
    }
  };

  // 单人模式的难度选择（简单 / 普通 / 困难 / 噩梦）。补几大语种，其余语种自动回落英文。
  var Q = {
    'en': {
      solo: '🤖 Solo mode',
      soloDiffEasy: 'Easy',
      soloDiffNormal: 'Normal',
      soloDiffHard: 'Hard',
      soloDiffNightmare: 'Nightmare',
      soloDiffTip: 'Choose the solo-mode difficulty'
    },
    'zh-CN': {
      solo: '🤖 单人模式',
      soloDiffEasy: '简单',
      soloDiffNormal: '普通',
      soloDiffHard: '困难',
      soloDiffNightmare: '噩梦',
      soloDiffTip: '选择单人模式的难度'
    },
    'zh-TW': {
      solo: '🤖 單人模式',
      soloDiffEasy: '簡單',
      soloDiffNormal: '普通',
      soloDiffHard: '困難',
      soloDiffNightmare: '噩夢',
      soloDiffTip: '選擇單人模式的難度'
    },
    'ja': {
      solo: '🤖 ソロモード',
      soloDiffEasy: 'かんたん',
      soloDiffNormal: 'ふつう',
      soloDiffHard: 'むずかしい',
      soloDiffNightmare: 'ナイトメア',
      soloDiffTip: 'ソロモードの難易度を選ぶ'
    },
    'ko': {
      solo: '🤖 솔로 모드',
      soloDiffEasy: '쉬움',
      soloDiffNormal: '보통',
      soloDiffHard: '어려움',
      soloDiffNightmare: '악몽',
      soloDiffTip: '솔로 모드 난이도를 선택'
    },
    'ru': {
      solo: '🤖 Одиночная игра',
      soloDiffEasy: 'Легко',
      soloDiffNormal: 'Обычно',
      soloDiffHard: 'Сложно',
      soloDiffNightmare: 'Кошмар',
      soloDiffTip: 'Выберите сложность'
    },
    'de': {
      solo: '🤖 Solo-Modus',
      soloDiffEasy: 'Leicht',
      soloDiffNormal: 'Normal',
      soloDiffHard: 'Schwer',
      soloDiffNightmare: 'Albtraum',
      soloDiffTip: 'Schwierigkeit für den Solo-Modus wählen'
    }
  };

  var NY = {
    'en': {
      nyHeroTitle: "Happy New Year",
      nyFireBtn: "Set off fireworks",
      nyWishBtn: "Write a New Year wish",
      nyWishTitle: "New Year Wish Wall",
      nyWishSub: "Write a wish and let the New Year fireworks carry it to {year}",
      nyWishPh: "Write a New Year wish…",
      nyWishAdd: "Light it up",
      nyWishCount: "{n} wishes",
      nyWishEmpty: "Write a wish first",
      nyWishDup: "That wish is already on the wall",
      nyWishOk: "Wish lit — {year} will hear it",
      nyFireToast: "Fireworks lit — Happy New Year",
      nyFortuneToast: "You drew: {title}",
      nyCopied: "Copied",
      nyFortuneTitle: "Lucky New Year Slip",
      nyFortuneSub: "Tap the card to draw your lucky slip for {year}",
      nyFortuneLabel: "{year} · Lucky Slip",
      nyFortuneBtn: "Draw a New Year slip",
      nyFooter: "{year} NEW YEAR · A fresh start, all the best",
      nyDefWish1: "Peace and joy",
      nyDefWish2: "Everything goes your way",
      nyDefWish3: "May all your wishes come true",
      nyFortune0T: "A Fresh Start",
      nyFortune0D: "Let the old year rest and let flowers bloom. May your heart hold mountains and seas, calm and carefree.",
      nyFortune1T: "All the Best",
      nyFortune1D: "May all you ask for be granted and every road be smooth. May everything answer you in the new year.",
      nyFortune2T: "Peace and Joy",
      nyFortune2D: "Three meals, four seasons, gentle and fun. May you and those you love meet again and again.",
      nyFortune3T: "Wishes Fulfilled",
      nyFortune3D: "Effort brings results and waiting gets an answer. May what you want be on its way."
    },
    'zh-CN': {
      nyHeroTitle: "新年快乐",
      nyFireBtn: "放一束烟花",
      nyWishBtn: "写下新年愿望",
      nyWishTitle: "新年愿望墙",
      nyWishSub: "写下愿望，让新年的烟花替你说给 {year} 听",
      nyWishPh: "写一句新年愿望…",
      nyWishAdd: "点亮",
      nyWishCount: "共 {n} 个愿望",
      nyWishEmpty: "先写下一句愿望吧",
      nyWishDup: "这个愿望已经在墙上了",
      nyWishOk: "愿望已点亮，{year} 会听见",
      nyFireToast: "烟花已点亮，新年快乐",
      nyFortuneToast: "抽到：{title}",
      nyCopied: "已复制",
      nyFortuneTitle: "新年上上签",
      nyFortuneSub: "轻点卡片，抽一支属于你的 {year} 好运签",
      nyFortuneLabel: "{year} · 好运签",
      nyFortuneBtn: "抽一支新年签",
      nyFooter: "{year} NEW YEAR · 新岁启封，万事胜意",
      nyDefWish1: "平安喜乐",
      nyDefWish2: "万事胜意",
      nyDefWish3: "心想事成",
      nyFortune0T: "新岁启封",
      nyFortune0D: "旧事归于尽，来年迎花开。愿你心有山海，静而无忧。",
      nyFortune1T: "万事胜意",
      nyFortune1D: "所求皆如愿，所行化坦途。愿你新一年，事事有回音。",
      nyFortune2T: "平安喜乐",
      nyFortune2D: "三餐四季，温柔有趣。愿你和在意的人，岁岁常相见。",
      nyFortune3T: "如愿以偿",
      nyFortune3D: "努力有结果，等待有回应。愿你想要的，都在路上。"
    },
    'zh-TW': {
      nyHeroTitle: "新年快樂",
      nyFireBtn: "放一束煙火",
      nyWishBtn: "寫下新年願望",
      nyWishTitle: "新年願望牆",
      nyWishSub: "寫下願望，讓新年的煙火替你說給 {year} 聽",
      nyWishPh: "寫一句新年願望…",
      nyWishAdd: "點亮",
      nyWishCount: "共 {n} 個願望",
      nyWishEmpty: "先寫下一句願望吧",
      nyWishDup: "這個願望已經在牆上了",
      nyWishOk: "願望已點亮，{year} 會聽見",
      nyFireToast: "煙火已點亮，新年快樂",
      nyFortuneToast: "抽到：{title}",
      nyCopied: "已複製",
      nyFortuneTitle: "新年上上籤",
      nyFortuneSub: "輕點卡片，抽一支屬於你的 {year} 好運籤",
      nyFortuneLabel: "{year} · 好運籤",
      nyFortuneBtn: "抽一支新年籤",
      nyFooter: "{year} NEW YEAR · 新歲啟封，萬事勝意",
      nyDefWish1: "平安喜樂",
      nyDefWish2: "萬事勝意",
      nyDefWish3: "心想事成",
      nyFortune0T: "新歲啟封",
      nyFortune0D: "舊事歸於盡，來年迎花開。願你心有山海，靜而無憂。",
      nyFortune1T: "萬事勝意",
      nyFortune1D: "所求皆如願，所行化坦途。願你新一年，事事有回音。",
      nyFortune2T: "平安喜樂",
      nyFortune2D: "三餐四季，溫柔有趣。願你和在意的人，歲歲常相見。",
      nyFortune3T: "如願以償",
      nyFortune3D: "努力有結果，等待有回應。願你想要的，都在路上。"
    },
    'ja': {
      nyHeroTitle: "あけましておめでとう",
      nyFireBtn: "花火を上げる",
      nyWishBtn: "新年の願いを書く",
      nyWishTitle: "新年の願いごと",
      nyWishSub: "願いを書いて、新年の花火に{year}年へ届けてもらおう",
      nyWishPh: "新年の願いをひとこと…",
      nyWishAdd: "ともす",
      nyWishCount: "願いごと {n} 件",
      nyWishEmpty: "まず願いを書いてみよう",
      nyWishDup: "その願いはもう壁にあるよ",
      nyWishOk: "願いをともしたよ、{year}年に届くように",
      nyFireToast: "花火を上げたよ、あけましておめでとう",
      nyFortuneToast: "引いたおみくじ：{title}",
      nyCopied: "コピーしました",
      nyFortuneTitle: "新年おみくじ",
      nyFortuneSub: "カードをタップして、{year}年の運だめしを引こう",
      nyFortuneLabel: "{year} · おみくじ",
      nyFortuneBtn: "おみくじを引く",
      nyFooter: "{year} NEW YEAR · 新しい一年に、すべての幸せを",
      nyDefWish1: "平安と喜び",
      nyDefWish2: "万事うまくいく",
      nyDefWish3: "願いがかなう",
      nyFortune0T: "新たな始まり",
      nyFortune0D: "去年のことは手放し、今年は花が咲く。心に山と海を抱き、静かに穏やかに。",
      nyFortune1T: "万事順調",
      nyFortune1D: "願いはすべてかない、進む道は平らかで。新しい年、一つひとつに答えがありますように。",
      nyFortune2T: "平安と喜び",
      nyFortune2D: "三度の飯と四季、やさしくて楽しい日々。大切な人と、何度でも会えますように。",
      nyFortune3T: "願いがかなう",
      nyFortune3D: "努力は実り、待つことに返事が来る。ほしいものが、すべて道の上にありますように。"
    },
    'ko': {
      nyHeroTitle: "새해 복 많이 받으세요",
      nyFireBtn: "불꽃놀이 하기",
      nyWishBtn: "새해 소원 쓰기",
      nyWishTitle: "새해 소원 벽",
      nyWishSub: "소원을 적고, 새해 불꽃이 {year}년에게 전해 주게 하세요",
      nyWishPh: "새해 소원을 한 줄 적어 보세요…",
      nyWishAdd: "밝히기",
      nyWishCount: "소원 {n}개",
      nyWishEmpty: "먼저 소원을 적어 주세요",
      nyWishDup: "그 소원은 이미 벽에 있어요",
      nyWishOk: "소원을 밝혔어요. {year}년이 들을 거예요",
      nyFireToast: "불꽃을 밝혔어요. 새해 복 많이 받으세요",
      nyFortuneToast: "뽑은 운세: {title}",
      nyCopied: "복사했어요",
      nyFortuneTitle: "새해 행운 뽑기",
      nyFortuneSub: "카드를 눌러 {year}년의 행운을 뽑아 보세요",
      nyFortuneLabel: "{year} · 행운 뽑기",
      nyFortuneBtn: "새해 운세 뽑기",
      nyFooter: "{year} NEW YEAR · 새해가 열리고, 모든 일이 뜻대로",
      nyDefWish1: "평안과 기쁨",
      nyDefWish2: "모든 일이 잘되길",
      nyDefWish3: "소원 성취",
      nyFortune0T: "새해의 시작",
      nyFortune0D: "지난 일은 흘려보내고 새해에는 꽃이 피길. 마음에 산과 바다를 품고 평온하길.",
      nyFortune1T: "모든 일이 뜻대로",
      nyFortune1D: "바라는 모든 것이 이루어지고 가는 길이 평탄하길. 새해에는 모든 일에 답이 있길.",
      nyFortune2T: "평안과 기쁨",
      nyFortune2D: "세 끼의 밥과 사계절, 다정하고 즐겁길. 소중한 사람과 자주 만나길.",
      nyFortune3T: "소원 성취",
      nyFortune3D: "노력은 결실을 맺고 기다림에는 답이 오길. 원하는 모든 것이 길 위에 있길."
    },
    'fr': {
      nyHeroTitle: "Bonne année",
      nyFireBtn: "Lancer un feu d’artifice",
      nyWishBtn: "Écrire un vœu",
      nyWishTitle: "Mur des vœux du Nouvel An",
      nyWishSub: "Écrivez un vœu : les feux d’artifice du Nouvel An le porteront jusqu’à {year}",
      nyWishPh: "Écrivez un vœu pour la nouvelle année…",
      nyWishAdd: "Illuminer",
      nyWishCount: "{n} vœux",
      nyWishEmpty: "Écrivez d’abord un vœu",
      nyWishDup: "Ce vœu est déjà sur le mur",
      nyWishOk: "Vœu illuminé — {year} l’entendra",
      nyFireToast: "Feux d’artifice allumés — bonne année",
      nyFortuneToast: "Vous avez tiré : {title}",
      nyCopied: "Copié",
      nyFortuneTitle: "Tirage du Nouvel An",
      nyFortuneSub: "Touchez la carte pour tirer votre porte-bonheur {year}",
      nyFortuneLabel: "{year} · Porte-bonheur",
      nyFortuneBtn: "Tirer un porte-bonheur",
      nyFooter: "{year} NEW YEAR · Nouveau départ, tous les vœux exaucés",
      nyDefWish1: "Paix et joie",
      nyDefWish2: "Tout se passe comme vous le souhaitez",
      nyDefWish3: "Que tous vos vœux se réalisent",
      nyFortune0T: "Nouveau départ",
      nyFortune0D: "Laissez l’année passée derrière vous et accueillez les fleurs. Que votre cœur garde montagnes et océans, calme et serein.",
      nyFortune1T: "Que tout vous réussisse",
      nyFortune1D: "Que chaque demande soit exaucée et chaque route aplanie. Que tout vous réponde dans la nouvelle année.",
      nyFortune2T: "Paix et joie",
      nyFortune2D: "Trois repas, quatre saisons, douceur et plaisir. Que vous revoyiez souvent ceux qui comptent.",
      nyFortune3T: "Vœux exaucés",
      nyFortune3D: "Les efforts portent leurs fruits et l’attente trouve sa réponse. Que ce que vous désirez soit en chemin."
    },
    'de': {
      nyHeroTitle: "Frohes neues Jahr",
      nyFireBtn: "Feuerwerk starten",
      nyWishBtn: "Neujahrswunsch schreiben",
      nyWishTitle: "Neujahrs-Wunschwand",
      nyWishSub: "Schreib einen Wunsch – das Neujahrsfeuerwerk trägt ihn zu {year}",
      nyWishPh: "Schreib einen Neujahrswunsch…",
      nyWishAdd: "Anzünden",
      nyWishCount: "{n} Wünsche",
      nyWishEmpty: "Schreib zuerst einen Wunsch",
      nyWishDup: "Dieser Wunsch steht schon an der Wand",
      nyWishOk: "Wunsch entzündet – {year} wird ihn hören",
      nyFireToast: "Feuerwerk entzündet – frohes neues Jahr",
      nyFortuneToast: "Gezogen: {title}",
      nyCopied: "Kopiert",
      nyFortuneTitle: "Neujahrs-Glückslos",
      nyFortuneSub: "Tippe auf die Karte und zieh dein Glückslos für {year}",
      nyFortuneLabel: "{year} · Glückslos",
      nyFortuneBtn: "Neujahrslos ziehen",
      nyFooter: "{year} NEW YEAR · Ein neuer Anfang, alles Gute",
      nyDefWish1: "Frieden und Freude",
      nyDefWish2: "Möge alles nach Wunsch gehen",
      nyDefWish3: "Mögen alle Wünsche in Erfüllung gehen",
      nyFortune0T: "Neuer Anfang",
      nyFortune0D: "Lass das alte Jahr ruhen und Blumen erblühen. Möge dein Herz Berge und Meere tragen, ruhig und sorgenfrei.",
      nyFortune1T: "Alles nach Wunsch",
      nyFortune1D: "Möge jede Bitte erhört und jeder Weg eben sein. Möge dir das neue Jahr auf alles eine Antwort geben.",
      nyFortune2T: "Frieden und Freude",
      nyFortune2D: "Drei Mahlzeiten, vier Jahreszeiten, sanft und fröhlich. Mögest du die Menschen, die dir wichtig sind, oft wiedersehen.",
      nyFortune3T: "Wunscherfüllung",
      nyFortune3D: "Anstrengung bringt Früchte und Warten findet Antwort. Möge alles, was du willst, schon unterwegs sein."
    },
    'es': {
      nyHeroTitle: "Feliz Año Nuevo",
      nyFireBtn: "Lanzar fuegos artificiales",
      nyWishBtn: "Escribir un deseo",
      nyWishTitle: "Muro de deseos de Año Nuevo",
      nyWishSub: "Escribe un deseo y deja que los fuegos artificiales lo lleven hasta {year}",
      nyWishPh: "Escribe un deseo de Año Nuevo…",
      nyWishAdd: "Encender",
      nyWishCount: "{n} deseos",
      nyWishEmpty: "Escribe primero un deseo",
      nyWishDup: "Ese deseo ya está en el muro",
      nyWishOk: "Deseo encendido: {year} lo escuchará",
      nyFireToast: "Fuegos encendidos: ¡feliz Año Nuevo!",
      nyFortuneToast: "Te tocó: {title}",
      nyCopied: "Copiado",
      nyFortuneTitle: "Papelito de la suerte",
      nyFortuneSub: "Toca la tarjeta y saca tu papelito de la suerte para {year}",
      nyFortuneLabel: "{year} · Buena suerte",
      nyFortuneBtn: "Sacar un papelito",
      nyFooter: "{year} NEW YEAR · Un nuevo comienzo, todo lo mejor",
      nyDefWish1: "Paz y alegría",
      nyDefWish2: "Que todo salga a tu manera",
      nyDefWish3: "Que se cumplan tus deseos",
      nyFortune0T: "Nuevo comienzo",
      nyFortune0D: "Deja descansar lo viejo y recibe las flores. Que tu corazón guarde montañas y mares, en calma y sin preocupaciones.",
      nyFortune1T: "Que todo salga bien",
      nyFortune1D: "Que todo lo que pidas se cumpla y cada camino sea llano. Que el nuevo año te responda a todo.",
      nyFortune2T: "Paz y alegría",
      nyFortune2D: "Tres comidas, cuatro estaciones, ternura y diversión. Que veas a menudo a quienes quieres.",
      nyFortune3T: "Deseos cumplidos",
      nyFortune3D: "El esfuerzo da frutos y la espera tiene respuesta. Que lo que deseas ya esté en camino."
    },
    'pt-PT': {
      nyHeroTitle: "Feliz Ano Novo",
      nyFireBtn: "Lançar fogo de artifício",
      nyWishBtn: "Escrever um desejo",
      nyWishTitle: "Mural de desejos de Ano Novo",
      nyWishSub: "Escreve um desejo e deixa que o fogo de artifício o leve até {year}",
      nyWishPh: "Escreve um desejo de Ano Novo…",
      nyWishAdd: "Acender",
      nyWishCount: "{n} desejos",
      nyWishEmpty: "Escreve primeiro um desejo",
      nyWishDup: "Esse desejo já está no mural",
      nyWishOk: "Desejo aceso — {year} vai ouvi-lo",
      nyFireToast: "Fogo de artifício aceso — feliz Ano Novo",
      nyFortuneToast: "Saiu-te: {title}",
      nyCopied: "Copiado",
      nyFortuneTitle: "Papel de sorte de Ano Novo",
      nyFortuneSub: "Toca no cartão e tira o teu papel de sorte para {year}",
      nyFortuneLabel: "{year} · Papel de sorte",
      nyFortuneBtn: "Tirar um papel de sorte",
      nyFooter: "{year} NEW YEAR · Um novo começo, tudo de bom",
      nyDefWish1: "Paz e alegria",
      nyDefWish2: "Que tudo corra bem",
      nyDefWish3: "Que os teus desejos se realizem",
      nyFortune0T: "Novo começo",
      nyFortune0D: "Deixa descansar o ano velho e recebe as flores. Que o teu coração guarde montanhas e mares, calmo e sem preocupações.",
      nyFortune1T: "Que tudo corra bem",
      nyFortune1D: "Que tudo o que pedires seja atendido e cada caminho seja suave. Que o novo ano te responda a tudo.",
      nyFortune2T: "Paz e alegria",
      nyFortune2D: "Três refeições, quatro estações, ternura e diversão. Que voltes a ver muitas vezes quem te importa.",
      nyFortune3T: "Desejos realizados",
      nyFortune3D: "O esforço dá frutos e a espera tem resposta. Que o que desejas já esteja a caminho."
    },
    'pt-BR': {
      nyHeroTitle: "Feliz Ano Novo",
      nyFireBtn: "Soltar fogos de artifício",
      nyWishBtn: "Escrever um desejo",
      nyWishTitle: "Mural de desejos de Ano Novo",
      nyWishSub: "Escreva um desejo e deixe que os fogos de artifício o levem até {year}",
      nyWishPh: "Escreva um desejo de Ano Novo…",
      nyWishAdd: "Acender",
      nyWishCount: "{n} desejos",
      nyWishEmpty: "Escreva primeiro um desejo",
      nyWishDup: "Esse desejo já está no mural",
      nyWishOk: "Desejo aceso — {year} vai ouvir",
      nyFireToast: "Fogos acesos — feliz Ano Novo",
      nyFortuneToast: "Saiu: {title}",
      nyCopied: "Copiado",
      nyFortuneTitle: "Bilhete da sorte de Ano Novo",
      nyFortuneSub: "Toque no cartão e tire seu bilhete da sorte para {year}",
      nyFortuneLabel: "{year} · Bilhete da sorte",
      nyFortuneBtn: "Tirar um bilhete da sorte",
      nyFooter: "{year} NEW YEAR · Um novo começo, tudo de bom",
      nyDefWish1: "Paz e alegria",
      nyDefWish2: "Que tudo dê certo",
      nyDefWish3: "Que seus desejos se realizem",
      nyFortune0T: "Novo começo",
      nyFortune0D: "Deixe o ano velho descansar e receba as flores. Que seu coração guarde montanhas e mares, calmo e sem preocupações.",
      nyFortune1T: "Que tudo dê certo",
      nyFortune1D: "Que tudo o que pedir seja atendido e cada caminho seja tranquilo. Que o novo ano responda a tudo para você.",
      nyFortune2T: "Paz e alegria",
      nyFortune2D: "Três refeições, quatro estações, carinho e diversão. Que você veja muitas vezes quem ama.",
      nyFortune3T: "Desejos realizados",
      nyFortune3D: "O esforço dá frutos e a espera tem resposta. Que o que você quer já esteja a caminho."
    },
    'ru': {
      nyHeroTitle: "С Новым годом",
      nyFireBtn: "Запустить фейерверк",
      nyWishBtn: "Написать желание",
      nyWishTitle: "Стена новогодних желаний",
      nyWishSub: "Напишите желание — новогодний фейерверк донесёт его до {year} года",
      nyWishPh: "Напишите новогоднее желание…",
      nyWishAdd: "Зажечь",
      nyWishCount: "Желаний: {n}",
      nyWishEmpty: "Сначала напишите желание",
      nyWishDup: "Это желание уже на стене",
      nyWishOk: "Желание зажжено — {year} его услышит",
      nyFireToast: "Фейерверк зажжён — с Новым годом",
      nyFortuneToast: "Выпало: {title}",
      nyCopied: "Скопировано",
      nyFortuneTitle: "Новогодний счастливый билет",
      nyFortuneSub: "Нажмите на карточку и вытяните свой счастливый билет на {year} год",
      nyFortuneLabel: "{year} · Счастливый билет",
      nyFortuneBtn: "Вытянуть билет",
      nyFooter: "{year} NEW YEAR · Новый старт, всего самого доброго",
      nyDefWish1: "Мир и радость",
      nyDefWish2: "Пусть всё идёт как надо",
      nyDefWish3: "Пусть желания сбудутся",
      nyFortune0T: "Новый старт",
      nyFortune0D: "Отпустите старое и встречайте цветение. Пусть в сердце будут горы и море, покой и тишина.",
      nyFortune1T: "Всё как надо",
      nyFortune1D: "Пусть все просьбы исполнятся и каждый путь будет ровным. Пусть новый год ответит на всё.",
      nyFortune2T: "Мир и радость",
      nyFortune2D: "Три трапезы, четыре сезона, тепло и радость. Пусть близкие встречаются снова и снова.",
      nyFortune3T: "Мечты сбываются",
      nyFortune3D: "Усилия приносят плоды, а ожидание получает ответ. Пусть желаемое уже будет в пути."
    },
    'ar': {
      nyHeroTitle: "سنة جديدة سعيدة",
      nyFireBtn: "أطلق الألعاب النارية",
      nyWishBtn: "اكتب أمنية العام الجديد",
      nyWishTitle: "جدار أمنيات العام الجديد",
      nyWishSub: "اكتب أمنية ودع ألعاب العام الجديد النارية توصلها إلى {year}",
      nyWishPh: "اكتب أمنية للعام الجديد…",
      nyWishAdd: "أضِئ",
      nyWishCount: "{n} أمنيات",
      nyWishEmpty: "اكتب أمنية أولًا",
      nyWishDup: "هذه الأمنية موجودة على الجدار",
      nyWishOk: "أُضيئت أمنيتك — {year} سيسمعها",
      nyFireToast: "أُضيئت الألعاب النارية — سنة سعيدة",
      nyFortuneToast: "حصلت على: {title}",
      nyCopied: "تم النسخ",
      nyFortuneTitle: "بطاقة الحظ للعام الجديد",
      nyFortuneSub: "اضغط البطاقة واسحب بطاقة حظك لعام {year}",
      nyFortuneLabel: "{year} · بطاقة الحظ",
      nyFortuneBtn: "اسحب بطاقة العام الجديد",
      nyFooter: "{year} NEW YEAR · بداية جديدة وكل الخير",
      nyDefWish1: "سلام وفرح",
      nyDefWish2: "كل شيء كما تتمنى",
      nyDefWish3: "تتحقق الأمنيات",
      nyFortune0T: "بداية جديدة",
      nyFortune0D: "دع العام القديم يرحل واستقبل الأزهار. ليبقَ في قلبك جبل وبحر، هدوء بلا قلق.",
      nyFortune1T: "كل شيء كما تتمنى",
      nyFortune1D: "تتحقق كل الطلبات ويسهل كل طريق. وليُجبك العام الجديد في كل شيء.",
      nyFortune2T: "سلام وفرح",
      nyFortune2D: "ثلاث وجبات وأربعة فصول، لطف ومتعة. ولتلتقِ بمن تحب مرارًا وتكرارًا.",
      nyFortune3T: "تتحقق الأمنيات",
      nyFortune3D: "للجهد ثمرة وللانتظار جواب. وليكن ما تريده في الطريق إليك."
    },
    'it': {
      nyHeroTitle: "Buon anno",
      nyFireBtn: "Lancia i fuochi d’artificio",
      nyWishBtn: "Scrivi un desiderio",
      nyWishTitle: "Muro dei desideri di Capodanno",
      nyWishSub: "Scrivi un desiderio e lascia che i fuochi d’artificio lo portino fino al {year}",
      nyWishPh: "Scrivi un desiderio per il nuovo anno…",
      nyWishAdd: "Accendi",
      nyWishCount: "{n} desideri",
      nyWishEmpty: "Scrivi prima un desiderio",
      nyWishDup: "Quel desiderio è già sul muro",
      nyWishOk: "Desiderio acceso: il {year} lo ascolterà",
      nyFireToast: "Fuochi accesi: buon anno",
      nyFortuneToast: "Hai pescato: {title}",
      nyCopied: "Copiato",
      nyFortuneTitle: "Biglietto fortunato di Capodanno",
      nyFortuneSub: "Tocca la carta e pesca il tuo biglietto fortunato per il {year}",
      nyFortuneLabel: "{year} · Biglietto fortunato",
      nyFortuneBtn: "Pesca un biglietto",
      nyFooter: "{year} NEW YEAR · Un nuovo inizio, tutto il meglio",
      nyDefWish1: "Pace e gioia",
      nyDefWish2: "Che tutto vada come vuoi",
      nyDefWish3: "Che i desideri si avverino",
      nyFortune0T: "Nuovo inizio",
      nyFortune0D: "Lascia riposare l’anno passato e accogli i fiori. Il tuo cuore custodisca montagne e mari, calmo e sereno.",
      nyFortune1T: "Che tutto vada bene",
      nyFortune1D: "Ogni richiesta sia esaudita e ogni strada sia in discesa. Il nuovo anno risponda a tutto.",
      nyFortune2T: "Pace e gioia",
      nyFortune2D: "Tre pasti, quattro stagioni, dolcezza e allegria. Rivedi spesso le persone che ami.",
      nyFortune3T: "Desideri esauditi",
      nyFortune3D: "L’impegno dà frutti e l’attesa trova risposta. Ciò che desideri sia già in cammino."
    },
    'nl': {
      nyHeroTitle: "Gelukkig nieuwjaar",
      nyFireBtn: "Vuurwerk afsteken",
      nyWishBtn: "Een nieuwjaarswens schrijven",
      nyWishTitle: "Nieuwjaarswensenmuur",
      nyWishSub: "Schrijf een wens en laat het nieuwjaarsvuurwerk hem naar {year} brengen",
      nyWishPh: "Schrijf een nieuwjaarswens…",
      nyWishAdd: "Aansteken",
      nyWishCount: "{n} wensen",
      nyWishEmpty: "Schrijf eerst een wens",
      nyWishDup: "Die wens staat al op de muur",
      nyWishOk: "Wens aangestoken — {year} hoort hem",
      nyFireToast: "Vuurwerk aangestoken — gelukkig nieuwjaar",
      nyFortuneToast: "Je trok: {title}",
      nyCopied: "Gekopieerd",
      nyFortuneTitle: "Nieuwjaarsgelukslot",
      nyFortuneSub: "Tik op de kaart en trek je gelukslot voor {year}",
      nyFortuneLabel: "{year} · Gelukslot",
      nyFortuneBtn: "Trek een nieuwjaarslot",
      nyFooter: "{year} NEW YEAR · Een nieuw begin, alle goeds",
      nyDefWish1: "Vrede en vreugde",
      nyDefWish2: "Moge alles naar wens gaan",
      nyDefWish3: "Mogen al je wensen uitkomen",
      nyFortune0T: "Nieuw begin",
      nyFortune0D: "Laat het oude jaar rusten en verwelkom de bloemen. Moge je hart bergen en zeeën dragen, rustig en zorgeloos.",
      nyFortune1T: "Alles naar wens",
      nyFortune1D: "Moge elke vraag worden verhoord en elke weg vlak zijn. Moge het nieuwe jaar overal antwoord op geven.",
      nyFortune2T: "Vrede en vreugde",
      nyFortune2D: "Drie maaltijden, vier seizoenen, zacht en vrolijk. Moge je de mensen om wie je geeft vaak zien.",
      nyFortune3T: "Wensen komen uit",
      nyFortune3D: "Inspanning draagt vrucht en wachten krijgt antwoord. Moge wat je wilt al onderweg zijn."
    }
  };

  var T = window.TRANSLATIONS || (window.TRANSLATIONS = {});
  for (var nyCode in NY) {
    if (!Object.prototype.hasOwnProperty.call(NY, nyCode)) continue;
    var nyDest = T[nyCode] || (T[nyCode] = {});
    for (var nyKey in NY[nyCode]) nyDest[nyKey] = NY[nyCode][nyKey];
  }
  for (var code in L){
    var dict = T[code] || (T[code] = {});
    for (var k in L[code]) dict[k] = L[code][k];
  }
  for (var qc in Q){
    var qd = T[qc] || (T[qc] = {});
    for (var qk in Q[qc]) qd[qk] = Q[qc][qk];
  }
  // 静态元素可能已经在 i18n.js 里翻译过，这里再刷一遍让新键生效
  if (typeof window.applyI18n === 'function') window.applyI18n(document);
})();

/* 补丁 2：通行密钥 / 道具背包 / 聊天增强 / 麦克风
 * 这几块是后来加的，之前只有写死的中文，英文界面会漏出来。这里补齐 8 种语言，
 * 其余语种照 i18n.js 的规则回落到英文。
 */
(function(){
  'use strict';
  var L = {
    'en': {
      passkeyNone:'This account has no passkey yet. Sign in with your password, then add one in Settings',
      passkeyExpired:'The passkey request expired, try again',
      passkeyGuest:'Guests cannot use passkeys',
      passkeyLoginFail:'Sign-in failed, try again',
      passkeyRegFail:'Could not add the passkey, try again',
      officialGuard:'Admin key required for the official account',
      pkLogin:'🔐 Sign in with a passkey', pkTitle:'Passkey (no password)',
      pkTip:'Bind once, then tap “Sign in with a passkey” on this device and confirm with Touch ID.',
      pkLoading:'Loading…', pkAdd:'🔐 Add a passkey to this account',
      pkNeedLogin:'Sign in to manage', pkNone:'No passkey bound yet', pkDelete:'Remove',
      pkDeleted:'Removed', pkDefault:'Passkey', pkReadFail:'Could not load',
      pkNotSecure:'Passkeys need https or localhost', pkNoUser:'Enter your username first',
      pkLoginFirst:'Sign in first', pkStarting:'Starting…', pkStartFail:'Could not start',
      pkNotAllowed:'No confirmation: you cancelled, or this device has no Touch ID / keychain',
      pkAlready:'This device is already bound to this account, just sign in with it',
      pkNotSupported:'This browser has no passkey support, try Safari or Chrome',
      pkAdded:'✅ Added, you can sign in without a password now', pkFail:'Failed: ',
      pkLoginFail:'Sign-in failed', pkDomainFail:'Domain check failed: ',
      roomWord:'Room',
      roomWord:'房间',
      roomWord:'房間',
      roomWord:'ルーム',
      roomWord:'방',
      roomWord:'Комната',
      roomWord:'Raum',
      roomWord:'Místnost',
      bagTitle:'🎒 Item bag', bagLoginTip:'Sign in to see it',
      bagCodePh:'Code (e.g. 8LJ6-AK6W-MJLV)', bagRedeem:'Redeem',
      bagEmpty:'Your bag is empty, redeem a code to get items',
      bagUseTip:'Tap an item in game, once per type per life',
      bagNeedLogin:'Sign in first', bagNeedRoom:'Join a room and start playing first',
      bagSent:'Sent: {name}', bagNeedCode:'Enter a code first',
      bagOk:'✅ Redeemed, bag +1', bagFail:'❌ Redeem failed', bagNet:'❌ Network error',
      bagReadFail:'Could not load the bag',
      item_revive:'Revive', item_speed:'Speed', item_through:'Pass-through',
      richLabel:'Rich chat', richHint:'Bold, code blocks and math in chat; off means plain text',
      micOn:'🎤 Mic on', micOff:'🔴 Mic off', micTitle:'Voice chat with the room',
      silenceOn:'🔊 Teammates audible', silenceOff:'🔇 Teammates muted',
      silenceTitle:'Mute every teammate at once',
      micDenied:'Microphone blocked, allow it in the address bar',
      micIframeDenied:'The mic can’t be used inside the pop-up panel — click ⧉ to open it in a new tab',
      micNoDevice:'No microphone found', micFail:'Could not open the microphone'
    },
    'zh-CN': {
      passkeyNone:'这个账号还没设通行密钥，先用密码登录，登录后在设置里添加',
      passkeyExpired:'通行密钥请求过期了，再试一次',
      passkeyGuest:'游客不能用通行密钥',
      passkeyLoginFail:'登录失败，再试一次',
      passkeyRegFail:'通行密钥没添加成功，再试一次',
      officialGuard:'官方账号需要管理员密钥',
      pkLogin:'🔐 用通行密钥登录', pkTitle:'通行密钥（免密码登录）',
      pkTip:'绑一次，以后在这台设备上点「用通行密钥登录」，按一下 Touch ID 就进去了。',
      pkLoading:'加载中…', pkAdd:'🔐 给这个账号加通行密钥',
      pkNeedLogin:'登录后才能管理', pkNone:'还没绑通行密钥', pkDelete:'删除',
      pkDeleted:'已删除', pkDefault:'通行密钥', pkReadFail:'读取失败',
      pkNotSecure:'这个地址用不了通行密钥：要 https 或 localhost', pkNoUser:'先填用户名',
      pkLoginFirst:'先登录再添加', pkStarting:'正在启动…', pkStartFail:'启动失败',
      pkNotAllowed:'没等到确认：要么点了取消，要么这台机器没有可用的 Touch ID / 钥匙串',
      pkAlready:'这台设备已经绑过这个账号了，直接去登录页用通行密钥登录',
      pkNotSupported:'当前浏览器不支持通行密钥，换 Safari 或 Chrome 试试',
      pkAdded:'✅ 已添加，以后可以免密码登录', pkFail:'失败：',
      pkLoginFail:'登录失败', pkDomainFail:'域名校验没过：',
      bagTitle:'🎒 道具背包', bagLoginTip:'登录后显示',
      bagCodePh:'卡密（如 8LJ6-AK6W-MJLV）', bagRedeem:'兑换',
      bagEmpty:'背包空的，用卡密换点道具', bagUseTip:'开打后点一下就用，每种每命限 1 次',
      bagNeedLogin:'先登录', bagNeedRoom:'进房间开打后才能用',
      bagSent:'已发送：{name}', bagNeedCode:'先输入卡密',
      bagOk:'✅ 兑换成功，背包 +1', bagFail:'❌ 兑换失败', bagNet:'❌ 网络错误',
      bagReadFail:'背包读取失败',
      item_revive:'复活卡', item_speed:'加速卡', item_through:'穿墙卡',
      richLabel:'聊天增强', richHint:'开启后聊天支持加粗、代码块和数学公式；不开就是纯文本',
      micOn:'🎤 开麦', micOff:'🔴 关麦', micTitle:'和房间里的人语音聊天',
      silenceOn:'🔊 队友有声', silenceOff:'🔇 队友已静音',
      silenceTitle:'一键把队友的声音全关掉',
      micNoDevice:'没找到麦克风', micFail:'打不开麦克风'
    },
    'zh-TW': {
      passkeyNone:'這個帳號還沒設通行金鑰，先用密碼登入，登入後在設定裡新增',
      passkeyExpired:'通行金鑰請求過期了，再試一次',
      passkeyGuest:'訪客不能用通行金鑰',
      passkeyLoginFail:'登入失敗，再試一次',
      passkeyRegFail:'通行金鑰沒新增成功，再試一次',
      officialGuard:'官方帳號需要管理員金鑰',
      pkLogin:'🔐 用通行金鑰登入', pkTitle:'通行金鑰（免密碼登入）',
      pkTip:'綁一次，以後在這台裝置上點「用通行金鑰登入」，按一下 Touch ID 就進去了。',
      pkLoading:'載入中…', pkAdd:'🔐 給這個帳號新增通行金鑰',
      pkNeedLogin:'登入後才能管理', pkNone:'還沒綁定通行金鑰', pkDelete:'刪除',
      pkDeleted:'已刪除', pkDefault:'通行金鑰', pkReadFail:'讀取失敗',
      pkNotSecure:'這個位址用不了通行金鑰：要 https 或 localhost', pkNoUser:'先填使用者名稱',
      pkLoginFirst:'先登入再新增', pkStarting:'正在啟動…', pkStartFail:'啟動失敗',
      pkNotAllowed:'沒等到確認：要嘛點了取消，要嘛這台機器沒有可用的 Touch ID / 鑰匙圈',
      pkAlready:'這台裝置已經綁過這個帳號了，直接去登入頁用通行金鑰登入',
      pkNotSupported:'目前瀏覽器不支援通行金鑰，換 Safari 或 Chrome 試試',
      pkAdded:'✅ 已新增，以後可以免密碼登入', pkFail:'失敗：',
      pkLoginFail:'登入失敗', pkDomainFail:'網域校驗沒過：',
      bagTitle:'🎒 道具背包', bagLoginTip:'登入後顯示',
      bagCodePh:'卡密（如 8LJ6-AK6W-MJLV）', bagRedeem:'兌換',
      bagEmpty:'背包空的，用卡密換點道具', bagUseTip:'開打後點一下就用，每種每命限 1 次',
      bagNeedLogin:'先登入', bagNeedRoom:'進房間開打後才能用',
      bagSent:'已送出：{name}', bagNeedCode:'先輸入卡密',
      bagOk:'✅ 兌換成功，背包 +1', bagFail:'❌ 兌換失敗', bagNet:'❌ 網路錯誤',
      bagReadFail:'背包讀取失敗',
      item_revive:'復活卡', item_speed:'加速卡', item_through:'穿牆卡',
      richLabel:'聊天增強', richHint:'開啟後聊天支援粗體、程式碼區塊和數學公式；不開就是純文字',
      micOn:'🎤 開麥', micOff:'🔴 關麥', micTitle:'和房間裡的人語音聊天',
      silenceOn:'🔊 隊友有聲', silenceOff:'🔇 隊友已靜音',
      silenceTitle:'一鍵把隊友的聲音全關掉',
      micNoDevice:'沒找到麥克風', micFail:'打不開麥克風'
    },
    'ja': {
      pkLogin:'🔐 パスキーでログイン', pkTitle:'パスキー（パスワードなし）',
      pkTip:'一度登録すれば、この端末で「パスキーでログイン」を押して Touch ID を確認するだけです。',
      pkLoading:'読み込み中…', pkAdd:'🔐 このアカウントにパスキーを追加',
      pkNeedLogin:'ログインすると管理できます', pkNone:'パスキーは未登録です', pkDelete:'削除',
      pkDeleted:'削除しました', pkDefault:'パスキー', pkReadFail:'読み込みに失敗しました',
      pkNotSecure:'パスキーは https か localhost でのみ使えます', pkNoUser:'先にユーザー名を入力してください',
      pkLoginFirst:'先にログインしてください', pkStarting:'起動中…', pkStartFail:'起動できませんでした',
      pkNotAllowed:'確認が取れませんでした（キャンセル、または Touch ID / キーチェーンが使えない）',
      pkAlready:'この端末はすでにこのアカウントに登録済みです。ログイン画面からパスキーでログインしてください',
      pkNotSupported:'このブラウザはパスキーに対応していません。Safari か Chrome をお試しください',
      pkAdded:'✅ 追加しました。今後はパスワードなしでログインできます', pkFail:'失敗：',
      pkLoginFail:'ログインに失敗しました', pkDomainFail:'ドメイン検証に失敗：',
      bagTitle:'🎒 アイテムバッグ', bagLoginTip:'ログインすると表示されます',
      bagCodePh:'コード（例 8LJ6-AK6W-MJLV）', bagRedeem:'引き換え',
      bagEmpty:'バッグは空です。コードでアイテムを入手しましょう',
      bagUseTip:'ゲーム中にタップで使用。種類ごとに1ライフ1回',
      bagNeedLogin:'先にログインしてください', bagNeedRoom:'ルームに入って開始すると使えます',
      bagSent:'送信しました：{name}', bagNeedCode:'先にコードを入力してください',
      bagOk:'✅ 引き換え完了、バッグ +1', bagFail:'❌ 引き換えに失敗', bagNet:'❌ ネットワークエラー',
      bagReadFail:'バッグを読み込めませんでした',
      item_revive:'復活カード', item_speed:'スピードカード', item_through:'すり抜けカード',
      richLabel:'リッチチャット', richHint:'オンにすると太字・コードブロック・数式が使えます。オフならプレーンテキスト',
      micOn:'🎤 マイクON', micOff:'🔴 マイクOFF', micTitle:'ルームの人とボイスチャット',
      silenceOn:'🔊 メンバーの音声あり', silenceOff:'🔇 メンバーをミュート中',
      silenceTitle:'メンバー全員の音声をまとめて切る',
      micNoDevice:'マイクが見つかりません', micFail:'マイクを開けませんでした'
    },
    'ko': {
      pkLogin:'🔐 패스키로 로그인', pkTitle:'패스키(비밀번호 없이 로그인)',
      pkTip:'한 번 등록하면 이 기기에서 「패스키로 로그인」을 누르고 Touch ID만 확인하면 됩니다.',
      pkLoading:'불러오는 중…', pkAdd:'🔐 이 계정에 패스키 추가',
      pkNeedLogin:'로그인 후 관리할 수 있습니다', pkNone:'등록된 패스키가 없습니다', pkDelete:'삭제',
      pkDeleted:'삭제했습니다', pkDefault:'패스키', pkReadFail:'불러오지 못했습니다',
      pkNotSecure:'패스키는 https 또는 localhost에서만 쓸 수 있습니다', pkNoUser:'먼저 사용자 이름을 입력하세요',
      pkLoginFirst:'먼저 로그인하세요', pkStarting:'시작하는 중…', pkStartFail:'시작하지 못했습니다',
      pkNotAllowed:'확인을 받지 못했습니다(취소했거나 이 기기에 Touch ID/키체인이 없습니다)',
      pkAlready:'이 기기는 이미 이 계정에 등록되어 있습니다. 로그인 화면에서 패스키로 로그인하세요',
      pkNotSupported:'이 브라우저는 패스키를 지원하지 않습니다. Safari나 Chrome을 써 보세요',
      pkAdded:'✅ 추가했습니다. 이제 비밀번호 없이 로그인할 수 있습니다', pkFail:'실패: ',
      pkLoginFail:'로그인 실패', pkDomainFail:'도메인 검증 실패: ',
      bagTitle:'🎒 아이템 가방', bagLoginTip:'로그인하면 표시됩니다',
      bagCodePh:'코드(예: 8LJ6-AK6W-MJLV)', bagRedeem:'교환',
      bagEmpty:'가방이 비었습니다. 코드로 아이템을 받아 보세요',
      bagUseTip:'게임 중에 눌러 사용, 종류별로 한 판에 1회',
      bagNeedLogin:'먼저 로그인하세요', bagNeedRoom:'방에 들어가 시작한 뒤 사용할 수 있습니다',
      bagSent:'보냈습니다: {name}', bagNeedCode:'먼저 코드를 입력하세요',
      bagOk:'✅ 교환 완료, 가방 +1', bagFail:'❌ 교환 실패', bagNet:'❌ 네트워크 오류',
      bagReadFail:'가방을 불러오지 못했습니다',
      item_revive:'부활 카드', item_speed:'가속 카드', item_through:'통과 카드',
      richLabel:'리치 채팅', richHint:'켜면 굵게, 코드 블록, 수식을 쓸 수 있습니다. 끄면 일반 텍스트',
      micOn:'🎤 마이크 켜기', micOff:'🔴 마이크 끄기', micTitle:'방 사람들과 음성 채팅',
      silenceOn:'🔊 팀원 소리 켜짐', silenceOff:'🔇 팀원 음소거됨',
      silenceTitle:'팀원 소리를 한 번에 끄기',
      micNoDevice:'마이크를 찾지 못했습니다', micFail:'마이크를 열지 못했습니다'
    },
    'ru': {
      pkLogin:'🔐 Вход по ключу доступа', pkTitle:'Ключ доступа (без пароля)',
      pkTip:'Привяжите один раз — потом на этом устройстве нажмите «Вход по ключу доступа» и подтвердите через Touch ID.',
      pkLoading:'Загрузка…', pkAdd:'🔐 Добавить ключ доступа к аккаунту',
      pkNeedLogin:'Войдите, чтобы управлять', pkNone:'Ключ доступа ещё не привязан', pkDelete:'Удалить',
      pkDeleted:'Удалено', pkDefault:'Ключ доступа', pkReadFail:'Не удалось прочитать',
      pkNotSecure:'Ключи доступа работают только по https или на localhost', pkNoUser:'Сначала введите имя',
      pkLoginFirst:'Сначала войдите', pkStarting:'Запуск…', pkStartFail:'Не удалось запустить',
      pkNotAllowed:'Подтверждение не получено: вы отменили или на устройстве нет Touch ID / связки ключей',
      pkAlready:'Это устройство уже привязано к аккаунту — просто войдите с ним',
      pkNotSupported:'Браузер не поддерживает ключи доступа, попробуйте Safari или Chrome',
      pkAdded:'✅ Добавлено, теперь можно входить без пароля', pkFail:'Ошибка: ',
      pkLoginFail:'Не удалось войти', pkDomainFail:'Проверка домена не пройдена: ',
      bagTitle:'🎒 Рюкзак предметов', bagLoginTip:'Видно после входа',
      bagCodePh:'Код (напр. 8LJ6-AK6W-MJLV)', bagRedeem:'Активировать',
      bagEmpty:'Рюкзак пуст — активируйте код, чтобы получить предметы',
      bagUseTip:'Нажмите в игре; каждый тип — раз за жизнь',
      bagNeedLogin:'Сначала войдите', bagNeedRoom:'Сначала зайдите в комнату и начните игру',
      bagSent:'Отправлено: {name}', bagNeedCode:'Сначала введите код',
      bagOk:'✅ Активировано, рюкзак +1', bagFail:'❌ Не удалось активировать', bagNet:'❌ Ошибка сети',
      bagReadFail:'Не удалось загрузить рюкзак',
      item_revive:'Карта возрождения', item_speed:'Карта ускорения', item_through:'Карта сквозь стены',
      richLabel:'Форматированный чат', richHint:'Включает жирный текст, блоки кода и формулы; выключено — простой текст',
      micOn:'🎤 Микрофон вкл.', micOff:'🔴 Микрофон выкл.', micTitle:'Голосовой чат с комнатой',
      silenceOn:'🔊 Слышно игроков', silenceOff:'🔇 Игроки заглушены',
      silenceTitle:'Заглушить всех игроков сразу',
      micNoDevice:'Микрофон не найден', micFail:'Не удалось открыть микрофон'
    },
    'de': {
      pkLogin:'🔐 Mit Passkey anmelden', pkTitle:'Passkey (ohne Passwort)',
      pkTip:'Einmal binden – danach hier auf „Mit Passkey anmelden“ tippen und mit Touch ID bestätigen.',
      pkLoading:'Lädt…', pkAdd:'🔐 Passkey für dieses Konto hinzufügen',
      pkNeedLogin:'Zum Verwalten anmelden', pkNone:'Noch kein Passkey gebunden', pkDelete:'Entfernen',
      pkDeleted:'Entfernt', pkDefault:'Passkey', pkReadFail:'Konnte nicht geladen werden',
      pkNotSecure:'Passkeys brauchen https oder localhost', pkNoUser:'Bitte zuerst den Benutzernamen eingeben',
      pkLoginFirst:'Bitte zuerst anmelden', pkStarting:'Startet…', pkStartFail:'Konnte nicht starten',
      pkNotAllowed:'Keine Bestätigung: abgebrochen oder kein Touch ID / Schlüsselbund verfügbar',
      pkAlready:'Dieses Gerät ist bereits mit dem Konto verbunden – einfach damit anmelden',
      pkNotSupported:'Dieser Browser unterstützt keine Passkeys, bitte Safari oder Chrome',
      pkAdded:'✅ Hinzugefügt, Anmeldung ohne Passwort ist jetzt möglich', pkFail:'Fehlgeschlagen: ',
      pkLoginFail:'Anmeldung fehlgeschlagen', pkDomainFail:'Domain-Prüfung fehlgeschlagen: ',
      bagTitle:'🎒 Item-Tasche', bagLoginTip:'Nach der Anmeldung sichtbar',
      bagCodePh:'Code (z. B. 8LJ6-AK6W-MJLV)', bagRedeem:'Einlösen',
      bagEmpty:'Die Tasche ist leer – löse einen Code ein, um Items zu bekommen',
      bagUseTip:'Im Spiel antippen, je Typ einmal pro Leben',
      bagNeedLogin:'Bitte zuerst anmelden', bagNeedRoom:'Erst Raum betreten und starten',
      bagSent:'Gesendet: {name}', bagNeedCode:'Bitte zuerst einen Code eingeben',
      bagOk:'✅ Eingelöst, Tasche +1', bagFail:'❌ Einlösen fehlgeschlagen', bagNet:'❌ Netzwerkfehler',
      bagReadFail:'Tasche konnte nicht geladen werden',
      item_revive:'Wiederbelebung', item_speed:'Tempo', item_through:'Durchgang',
      richLabel:'Formatierter Chat', richHint:'Fett, Codeblöcke und Formeln im Chat; aus = reiner Text',
      micOn:'🎤 Mikro an', micOff:'🔴 Mikro aus', micTitle:'Sprachchat mit dem Raum',
      silenceOn:'🔊 Mitspieler hörbar', silenceOff:'🔇 Mitspieler stumm',
      silenceTitle:'Alle Mitspieler auf einmal stummschalten',
      micNoDevice:'Kein Mikrofon gefunden', micFail:'Mikrofon konnte nicht geöffnet werden'
    },
    'cs': {
      pkLogin:'🔐 Přihlásit se přístupovým klíčem', pkTitle:'Přístupový klíč (bez hesla)',
      pkTip:'Jednou propojte, pak na tomto zařízení klikněte na „Přihlásit se přístupovým klíčem“ a potvrďte Touch ID.',
      pkLoading:'Načítání…', pkAdd:'🔐 Přidat přístupový klíč k účtu',
      pkNeedLogin:'Pro správu se přihlaste', pkNone:'Zatím žádný klíč', pkDelete:'Odebrat',
      pkDeleted:'Odebráno', pkDefault:'Přístupový klíč', pkReadFail:'Nepodařilo se načíst',
      pkNotSecure:'Klíče fungují jen na https nebo localhost', pkNoUser:'Nejprve zadejte uživatelské jméno',
      pkLoginFirst:'Nejprve se přihlaste', pkStarting:'Spouštím…', pkStartFail:'Nepodařilo se spustit',
      pkNotAllowed:'Bez potvrzení: zrušeno, nebo zařízení nemá Touch ID / klíčenku',
      pkAlready:'Toto zařízení už je k účtu připojeno, přihlaste se jím',
      pkNotSupported:'Tento prohlížeč klíče nepodporuje, zkuste Safari nebo Chrome',
      pkAdded:'✅ Přidáno, nyní se lze přihlásit bez hesla', pkFail:'Chyba: ',
      pkLoginFail:'Přihlášení se nezdařilo', pkDomainFail:'Kontrola domény selhala: ',
      bagTitle:'🎒 Batoh předmětů', bagLoginTip:'Zobrazí se po přihlášení',
      bagCodePh:'Kód (např. 8LJ6-AK6W-MJLV)', bagRedeem:'Uplatnit',
      bagEmpty:'Batoh je prázdný – uplatněte kód a získejte předměty',
      bagUseTip:'Klikněte ve hře, každý typ jednou za život',
      bagNeedLogin:'Nejprve se přihlaste', bagNeedRoom:'Nejprve vstupte do místnosti a začněte hrát',
      bagSent:'Odesláno: {name}', bagNeedCode:'Nejprve zadejte kód',
      bagOk:'✅ Uplatněno, batoh +1', bagFail:'❌ Uplatnění selhalo', bagNet:'❌ Chyba sítě',
      bagReadFail:'Batoh se nepodařilo načíst',
      item_revive:'Karta oživení', item_speed:'Karta zrychlení', item_through:'Karta průchodu',
      richLabel:'Formátovaný chat', richHint:'Tučné písmo, bloky kódu a vzorce; vypnuto = prostý text',
      micOn:'🎤 Mikrofon zap.', micOff:'🔴 Mikrofon vyp.', micTitle:'Hlasový chat s místností',
      silenceOn:'🔊 Spoluhráči slyšet', silenceOff:'🔇 Spoluhráči ztlumeni',
      silenceTitle:'Ztlumit všechny spoluhráče najednou',
      micNoDevice:'Mikrofon nenalezen', micFail:'Mikrofon se nepodařilo otevřít'
    }
  };
  var T = window.TRANSLATIONS || (window.TRANSLATIONS = {});
  for (var code in L){
    if (!Object.prototype.hasOwnProperty.call(L, code)) continue;
    var d = T[code] || (T[code] = {});
    for (var k in L[code]) d[k] = L[code][k];
  }
})();

/* 补丁 4：道具 / 签币 / 撤回 / 限流这些后端错误键的译文
 * 原来只带中文 msg，英文界面会漏中文；这里补齐三种语言。
 */
(function(){
  'use strict';
  var L = {
    'en': {
      codeInvalid:'That code does not exist, check for typos',
      codeUsed:'That code has already been used',
      killDrop:'{killer} took out {victim} with {item}',
      guestNoCoin:'Guests cannot earn coins, sign up first',
      checkedToday:'Already checked in today, come back tomorrow',
      guestNoSkin:'Guests cannot buy skins, sign up first',
      officialAllSkins:'The official account has every skin unlocked',
      alreadyOwned:'You already own this skin',
      noEnoughCoins:'Not enough coins',
      notOwned:'You have not bought this skin yet',
      guestNoItem:'Guests cannot redeem codes, sign up first',
      recallMissing:'Message not found',
      recallDone:'That message was already recalled',
      recallSelfOnly:'You can only recall your own messages',
      recallTooLate:'Too late to recall, the 5 minute window has passed',
      noSuchItem:'No such item',
      notInRoom:'Join a room before using items',
      roomTooBig:'Items are disabled in rooms this large',
      itemUsedThisLife:'You already used that item this life',
      noItem:'You have run out of that item',
      stillAlive:'You are still alive, save the revive for later',
      itemUsed:'{name} used a {item}',
      tooFast:'Too many requests, slow down a bit'
    },
    'zh-CN': {
      codeInvalid:'这个卡密不存在，检查一下有没有打错',
      codeUsed:'这个卡密已经被用过了',
      killDrop:'{killer} 用{item}干掉了 {victim}',
      guestNoCoin:'游客不能领金币，注册个账号再来',
      checkedToday:'今天已经签到过了，明天再来',
      guestNoSkin:'游客不能买皮肤，注册个账号再来',
      officialAllSkins:'官方账号皮肤全部解锁，直接换就行',
      alreadyOwned:'这个皮肤你已经有了',
      noEnoughCoins:'金币不够',
      notOwned:'还没买这个皮肤',
      guestNoItem:'游客不能用卡密，注册个账号再来',
      recallMissing:'找不到这条消息',
      recallDone:'这条消息已经撤回过了',
      recallSelfOnly:'只能撤回自己发的消息',
      recallTooLate:'超过 5 分钟，撤不回来了',
      noSuchItem:'没有这个道具',
      notInRoom:'要先进房间才能用道具',
      roomTooBig:'房间人数太多时不能用道具',
      itemUsedThisLife:'这一条命里这个道具已经用过一次了',
      noItem:'这个道具用完了，去商店再买一张',
      stillAlive:'还活着，死了才能用复活卡',
      itemUsed:'{name} 用了一张{item}',
      tooFast:'请求太频繁，请稍后再试'
    },
    'zh-TW': {
      codeInvalid:'這個卡密不存在，檢查一下有沒有打錯',
      codeUsed:'這個卡密已經被用過了',
      killDrop:'{killer} 用{item}幹掉了 {victim}',
      guestNoCoin:'訪客不能領金幣，註冊個帳號再來',
      checkedToday:'今天已經簽到過了，明天再來',
      guestNoSkin:'訪客不能買造型，註冊個帳號再來',
      officialAllSkins:'官方帳號造型全部解鎖，直接換就行',
      alreadyOwned:'這個造型你已經有了',
      noEnoughCoins:'金幣不夠',
      notOwned:'還沒買這個造型',
      guestNoItem:'訪客不能用卡密，註冊個帳號再來',
      recallMissing:'找不到這則訊息',
      recallDone:'這則訊息已經收回過了',
      recallSelfOnly:'只能收回自己發的訊息',
      recallTooLate:'超過 5 分鐘，收不回來了',
      noSuchItem:'沒有這個道具',
      notInRoom:'要先進房間才能用道具',
      roomTooBig:'房間人數太多時不能用道具',
      itemUsedThisLife:'這一條命裡這個道具已經用過一次了',
      noItem:'這個道具用完了，去商店再買一張',
      stillAlive:'還活著，死了才能用復活卡',
      itemUsed:'{name} 用了一張{item}',
      tooFast:'請求太頻繁，請稍後再試'
    }
  };
  var T = window.TRANSLATIONS || (window.TRANSLATIONS = {});
  for (var code in L){
    if (!Object.prototype.hasOwnProperty.call(L, code)) continue;
    var d = T[code] || (T[code] = {});
    for (var k in L[code]) d[k] = L[code][k];
  }
})();

/* 补丁 5：注册/登录/好友这些通用错误键的译文 */
(function(){
  'use strict';
  var L = {
    'en': {
      badRequest:'Bad request', notLoggedIn:'You are not signed in', pleaseLogin:'Please sign in first',
      emailBad:'That email does not look right, use something like abc@example.com',
      emailTaken:'That email is already registered', userExists:'That username is taken',
      userBad:'Username must be 1-16 characters, letters, numbers or Chinese only',
      userBlocked:'That username contains a blocked word', nameGuestTaken:'That name is in use by a guest, pick another',
      officialNoDelete:'The official account cannot be deleted', unauthorized:'Not authorized',
      badPassword:'Wrong password', skinMissing:'No such skin', alreadyFriends:'You two are already friends',
      notFriends:'You two are not friends yet', emptyMsg:'Cannot send an empty message', paramMissing:'Missing parameters'
    },
    'zh-CN': {
      badRequest:'请求格式错误', notLoggedIn:'未登录', pleaseLogin:'请先登录',
      emailBad:'邮箱格式不对，要像 abc@example.com 这样', emailTaken:'这个邮箱已经注册过账号了', userExists:'用户名已存在',
      userBad:'用户名 1-16 字，只允许字母/数字/中文', userBlocked:'用户名含有不允许的字词，换一个吧',
      nameGuestTaken:'这个名字正被游客使用，换一个吧', officialNoDelete:'官方账号不允许注销',
      unauthorized:'未授权', badPassword:'密码不对', skinMissing:'没有这个皮肤',
      alreadyFriends:'你们已经是好友了', notFriends:'你们还不是好友', emptyMsg:'不能发空消息', paramMissing:'参数不完整'
    },
    'zh-TW': {
      badRequest:'請求格式錯誤', notLoggedIn:'未登入', pleaseLogin:'請先登入',
      emailBad:'電子郵件格式不對，要像 abc@example.com 這樣', emailTaken:'這個信箱已經註冊過帳號了', userExists:'使用者名稱已存在',
      userBad:'使用者名稱 1-16 字，只允許字母/數字/中文', userBlocked:'使用者名稱含有不允許的字詞，換一個吧',
      nameGuestTaken:'這個名字正被訪客使用，換一個吧', officialNoDelete:'官方帳號不允許註銷',
      unauthorized:'未授權', badPassword:'密碼不對', skinMissing:'沒有這個造型',
      alreadyFriends:'你們已經是好友了', notFriends:'你們還不是好友', emptyMsg:'不能傳空訊息', paramMissing:'參數不完整'
    }
  };
  var T = window.TRANSLATIONS || (window.TRANSLATIONS = {});
  for (var code in L){
    if (!Object.prototype.hasOwnProperty.call(L, code)) continue;
    var d = T[code] || (T[code] = {});
    for (var k in L[code]) d[k] = L[code][k];
  }
})();

/* 补丁 6：注销 / 好友 / 找回密码 / 改名 / 掉线 这些错误键的译文 */
(function(){
  'use strict';
  var L = {
    'en': {
      emailBanned:'An account with this email was banned, so it cannot register again',
      badPasswordDelete:'Wrong password, account not deleted',
      guestNoFriend:'Guests cannot use friends, sign up first',
      cannotSelf:'You cannot add yourself',
      noSuchPlayer:'No such player',
      playerGone:'That account no longer exists',
      officialNoUnfriend:'The official account cannot be removed',
      guestNoEmail:'Guests have no email bound, cannot reset password',
      noEmailBound:'This account has no email bound, cannot reset password',
      mailDown:'Email service is temporarily unavailable, try again later',
      guestNoReset:'Guests cannot reset the password',
      codeExpired:'The code expired, send a new one',
      codeTooMany:'Too many wrong tries, send a new code',
      pwdLen:'New password must be 4-32 characters',
      guestNoRename:'Guests cannot rename, sign up first',
      officialNoRename:'The official account cannot be renamed',
      sameName:'That is the same as your current name',
      accountGone:'Account does not exist',
      authExpired:'Your session expired, please sign in again',
      needRoomFirst:'Create or join a room first'
    },
    'zh-CN': {
      emailBanned:'这个邮箱以前有账号因违规被封，不能再注册了',
      badPasswordDelete:'密码不对，注销失败',
      guestNoFriend:'游客不能用好友功能，注册账号后就可以啦',
      cannotSelf:'不能加自己',
      noSuchPlayer:'没有这个玩家',
      playerGone:'对方账号已经不在了',
      officialNoUnfriend:'官方好友不能删除',
      guestNoEmail:'游客没有绑定邮箱，不能重置密码',
      noEmailBound:'这个账号没有绑定邮箱，无法重置密码',
      mailDown:'邮箱服务暂时不可用，请稍后再试',
      guestNoReset:'游客不能重置密码',
      codeExpired:'验证码已过期，请重新发送',
      codeTooMany:'错误次数太多，请重新发送验证码',
      pwdLen:'新密码要 4-32 位',
      guestNoRename:'游客不能改名，注册账号后才可以',
      officialNoRename:'官方账号不能改名',
      sameName:'和现在的名字一样',
      accountGone:'账号不存在',
      authExpired:'登录已过期，请重新登录',
      needRoomFirst:'请先创建或加入房间'
    },
    'zh-TW': {
      emailBanned:'這個信箱以前有帳號因違規被封，不能再註冊了',
      badPasswordDelete:'密碼不對，註銷失敗',
      guestNoFriend:'訪客不能用好友功能，註冊帳號後就可以啦',
      cannotSelf:'不能加自己',
      noSuchPlayer:'沒有這個玩家',
      playerGone:'對方帳號已經不在了',
      officialNoUnfriend:'官方好友不能刪除',
      guestNoEmail:'訪客沒有綁定信箱，不能重設密碼',
      noEmailBound:'這個帳號沒有綁定信箱，無法重設密碼',
      mailDown:'信箱服務暫時不可用，請稍後再試',
      guestNoReset:'訪客不能重設密碼',
      codeExpired:'驗證碼已過期，請重新傳送',
      codeTooMany:'錯誤次數太多，請重新傳送驗證碼',
      pwdLen:'新密碼要 4-32 位',
      guestNoRename:'訪客不能改名，註冊帳號後才可以',
      officialNoRename:'官方帳號不能改名',
      sameName:'和現在的名字一樣',
      accountGone:'帳號不存在',
      authExpired:'登入已過期，請重新登入',
      needRoomFirst:'請先建立或加入房間'
    }
  };
  var T = window.TRANSLATIONS || (window.TRANSLATIONS = {});
  for (var code in L){
    if (!Object.prototype.hasOwnProperty.call(L, code)) continue;
    var d = T[code] || (T[code] = {});
    for (var k in L[code]) d[k] = L[code][k];
  }
})();

/* 补丁 7：本文件的词典比 i18n.js 晚加载，首屏那一次 applyI18n 拿不到新键，
 * 会出现「界面是英文、通行密钥按钮还是中文」。加载完成后补刷一遍。 */
(function(){
  'use strict';
  function refresh(){
    try {
      if (window.applyI18n) window.applyI18n(document);
      window.dispatchEvent(new CustomEvent('snakelangchange', { detail:{ lang: document.documentElement.lang } }));
    } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', refresh);
  else setTimeout(refresh, 0);
})();

/* 补丁 8：验证码弹窗 / 麦克风静音这几处新键 */
(function(){
  'use strict';
  var L = {
    'en': { hcError:'The human check failed, please refresh and try again',
            sentTo:'Sent to ', muteOn:'Mute this person', muteOff:'Unmute this person' },
    'zh-CN': { hcError:'人机验证出错了，请刷新页面重试',
            sentTo:'发到：', muteOn:'静音这个人的声音', muteOff:'取消静音' },
    'zh-TW': { hcError:'人機驗證出錯了，請重新整理頁面再試',
            sentTo:'發到：', muteOn:'靜音這個人的聲音', muteOff:'取消靜音' }
  };
  var T = window.TRANSLATIONS || (window.TRANSLATIONS = {});
  for (var code in L){
    if (!Object.prototype.hasOwnProperty.call(L, code)) continue;
    var d = T[code] || (T[code] = {});
    for (var k in L[code]) d[k] = L[code][k];
  }
})();

/* 补丁 9：带数字的提示（限流、验证码剩余次数、禁言剩余时间） */
(function(){
  'use strict';
  var L = {
    'en': { mutedLeft:'You are muted, wait {t}', codeWrongLeft:'Wrong code, {n} tries left',
            tooFast:'Too many requests, try again in {n} seconds' },
    'zh-CN': { mutedLeft:'你正在禁言中，还需等待 {t}', codeWrongLeft:'验证码不对，还可以试 {n} 次',
            tooFast:'发太频繁了，{n} 秒后再试' },
    'zh-TW': { mutedLeft:'你正在禁言中，還需等待 {t}', codeWrongLeft:'驗證碼不對，還可以試 {n} 次',
            tooFast:'發太頻繁了，{n} 秒後再試' }
  };
  var T = window.TRANSLATIONS || (window.TRANSLATIONS = {});
  for (var code in L){
    if (!Object.prototype.hasOwnProperty.call(L, code)) continue;
    var d = T[code] || (T[code] = {});
    for (var k in L[code]) d[k] = L[code][k];
  }
})();

/* 补丁 10：https 页面连 http 后端时的提示 */
(function(){
  'use strict';
  var L = {
    'en': { mixedContent:'This page is https but the backend is http, the browser blocks it. Use an https backend address.' },
    'zh-CN': { mixedContent:'这个页面是 https，后端是 http，浏览器会拦掉请求。请把后端换成 https 地址。' },
    'zh-TW': { mixedContent:'這個頁面是 https，後端是 http，瀏覽器會攔掉請求。請把後端換成 https 位址。' }
  };
  var T = window.TRANSLATIONS || (window.TRANSLATIONS = {});
  for (var code in L){
    if (!Object.prototype.hasOwnProperty.call(L, code)) continue;
    var d = T[code] || (T[code] = {});
    for (var k in L[code]) d[k] = L[code][k];
  }
})();

/* 补丁 11：人机验证票据过期 / 注册后需要手动登录的提示 */
(function(){
  'use strict';
  var L = {
    'en': { hcNeed:'Please finish the human verification above first',
            regNeedLogin:'Account created. Please log in with it once.' },
    'zh-CN': { hcNeed:'请先完成上方的人机验证',
            regNeedLogin:'注册成功了，请用这个账号登录一次' },
    'zh-TW': { hcNeed:'請先完成上方的人機驗證',
            regNeedLogin:'註冊成功了，請用這個帳號登入一次' }
  };
  var T = window.TRANSLATIONS || (window.TRANSLATIONS = {});
  for (var code in L){
    if (!Object.prototype.hasOwnProperty.call(L, code)) continue;
    var d = T[code] || (T[code] = {});
    for (var k in L[code]) d[k] = L[code][k];
  }
})();

/* 补丁 12：背景音乐开关 */
(function(){
  'use strict';
  var L = {
    'en': { bgmOn:'🎵 Music: on', bgmOff:'🔇 Music: off' },
    'zh-CN': { bgmOn:'🎵 音乐：开', bgmOff:'🔇 音乐：关' },
    'zh-TW': { bgmOn:'🎵 音樂：開', bgmOff:'🔇 音樂：關' }
  };
  var T = window.TRANSLATIONS || (window.TRANSLATIONS = {});
  for (var code in L){
    if (!Object.prototype.hasOwnProperty.call(L, code)) continue;
    var d = T[code] || (T[code] = {});
    for (var k in L[code]) d[k] = L[code][k];
  }
})();

/* 补丁 13：玩家等级 */
(function(){
  'use strict';
  var L = {
    'en': { lvTitle:'Level', lvSub:'EXP {a} / {b}', selfTag:'You' },
    'zh-CN': { lvTitle:'等级', lvSub:'经验 {a} / {b}', selfTag:'自己' },
    'zh-TW': { lvTitle:'等級', lvSub:'經驗 {a} / {b}', selfTag:'自己' }
  };
  var T = window.TRANSLATIONS || (window.TRANSLATIONS = {});
  for (var code in L){
    if (!Object.prototype.hasOwnProperty.call(L, code)) continue;
    var d = T[code] || (T[code] = {});
    for (var k in L[code]) d[k] = L[code][k];
  }
})();

/* 补丁 14：新手教程 */
(function(){
  'use strict';
  var L = {
    'en': {
      tutTitle:'🐍 Beginner\'s Guide', tutSkip:'Skip', tutPrev:'Back', tutNext:'Next', tutStart:'Start playing', tutBtn:'Guide',
      tutS1T:'Start a game', tutS1X:'Pick a room here to join, or create one below to play with friends.\nUse arrow keys / WASD on computer, swipe on phone. Eat fruit to grow and score; hitting a wall, yourself or others ends the round.',
      tutS2T:'Check in daily', tutS2X:'Click the shop button to check in: every day gives coins and 5 EXP.\nYour round score also adds EXP and levels you up.',
      tutS3T:'Items backpack', tutS3X:'Spend coins on items here and redeem codes.\nItems you own are shown in your backpack.',
      tutS4T:'Friends & chat', tutS4X:'Add friends and open private chat here; foreign messages are auto-translated for display.\nClick the little 🐍 at bottom-left anytime to reopen this guide.'
    },
    'zh-CN': {
      tutTitle:'🐍 新手教程', tutSkip:'跳过', tutPrev:'上一步', tutNext:'下一步', tutStart:'开始游戏', tutBtn:'教程',
      tutS1T:'开始游戏', tutS1X:'在这里选一个房间加入，或在下面创建房间和好友一起玩。\n电脑用方向键 / WASD 移动，手机滑动屏幕；吃果子变长得分，撞墙、撞自己或别人都会淘汰。',
      tutS2T:'每日签到', tutS2X:'点右下角商店按钮可以签到，每天领金币和 5 点经验。\n每局得分也会累计成经验，用来升级。',
      tutS3T:'道具背包', tutS3X:'在这里用金币买道具、兑换卡密。\n拥有的道具会显示在背包里。',
      tutS4T:'好友与聊天', tutS4X:'在这里加好友、点「聊天」私聊，外语消息会自动翻译显示。\n以后想再看教程，点大厅左下角的小蛇 🐍 就行。'
    },
    'zh-TW': {
      tutTitle:'🐍 新手教學', tutSkip:'跳過', tutPrev:'上一步', tutNext:'下一步', tutStart:'開始遊戲', tutBtn:'教學',
      tutS1T:'開始遊戲', tutS1X:'在這裡選一個房間加入，或在下面建立房間和好友一起玩。\n電腦用方向鍵 / WASD 移動，手機滑動螢幕；吃果子變長得分，撞牆、撞自己或別人都會淘汰。',
      tutS2T:'每日簽到', tutS2X:'點右下角商店按鈕可以簽到，每天領金幣和 5 點經驗。\n每局得分也會累計成經驗，用來升級。',
      tutS3T:'道具背包', tutS3X:'在這裡用金幣買道具、兌換卡密。\n擁有的道具會顯示在背包裡。',
      tutS4T:'好友與聊天', tutS4X:'在這裡加好友、點「聊天」私聊，外語訊息會自動翻譯顯示。\n以後想再看教學，點大廳左下角的小蛇 🐍 就行。'
    }
  };
  var T = window.TRANSLATIONS || (window.TRANSLATIONS = {});
  for (var code in L){
    if (!Object.prototype.hasOwnProperty.call(L, code)) continue;
    var d = T[code] || (T[code] = {});
    for (var k in L[code]) d[k] = L[code][k];
  }
})();


/* 补丁 15：验证码登录 */
(function(){
  'use strict';
  var L = {
    en: {
      codeLogin:'Code login',
      genPass:'🎲 Random password',
      genPassDone:'🎲 Digits {d} → SHA-256 (filled in)',
      loginEmailPh:'Email you registered with',
      regEmailPh:'Email (required to sign up, used for account tracing)',
      emailNotRegistered:'This email has not been registered yet'
    },
    'zh-CN': {
      codeLogin:'验证码登录',
      genPass:'🎲 随机推荐密码',
      genPassDone:'🎲 数字 {d} → SHA-256（已填入）',
      loginEmailPh:'注册时绑定的邮箱',
      regEmailPh:'邮箱（注册必填，用于账号追溯）',
      emailNotRegistered:'这个邮箱还没有注册账号'
    },
    'zh-TW': {
      codeLogin:'驗證碼登入',
      genPass:'🎲 隨機推薦密碼',
      genPassDone:'🎲 數字 {d} → SHA-256（已填入）',
      loginEmailPh:'註冊時綁定的郵箱',
      regEmailPh:'郵箱（註冊必填，用於帳號追溯）',
      emailNotRegistered:'這個郵箱還沒有註冊帳號'
    }
  };
  var T = window.TRANSLATIONS || (window.TRANSLATIONS = {});
  for (var code in L){
    if (!Object.prototype.hasOwnProperty.call(L, code)) continue;
    var d = T[code] || (T[code] = {});
    for (var k in L[code]) d[k] = L[code][k];
  }
})();

/* 英式英语：i18n.js 的补丁表在它之后还会被本文件补上，
 * 所以在最后按「英文 + 英式替换」重建一次 en-GB，避免漏 key 回落到中文 */
(function(){
  'use strict';
  var T = window.TRANSLATIONS;
  if (!T || !T.en) return;
  var haveUS = typeof window.americize === 'function';
  var haveUK = typeof window.britishize === 'function';
  var uk = {};
  for (var k in T.en){
    if (!Object.prototype.hasOwnProperty.call(T.en, k)) continue;
    var v = T.en[k];
    if (typeof v === 'string' && haveUS) v = window.americize(v);   // 英文原稿统一成美式
    T.en[k] = v;
    uk[k] = (typeof v === 'string' && haveUK) ? window.britishize(v) : v;
  }
  T['en-GB'] = uk;
  // 字典补齐后重刷一遍页面文案，避免先执行过 applyI18n 的元素留着中文
  function repaint(){ try { if (typeof window.applyI18n === 'function') window.applyI18n(document); } catch (e) {} }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', repaint);
  else repaint();
})();


/* 补丁：自己不能私聊 */
(function(){
  'use strict';
  var L = {
    'en': { selfDmTip: "You can't message yourself." },
    'zh-CN': { selfDmTip: '不能和自己私聊' },
    'zh-TW': { selfDmTip: '不能和自己私聊' }
  };
  var T = window.TRANSLATIONS || (window.TRANSLATIONS = {});
  for (var code in L){
    if (!Object.prototype.hasOwnProperty.call(L, code)) continue;
    var d = T[code] || (T[code] = {});
    for (var k in L[code]) d[k] = L[code][k];
  }
})();


/* 补丁：新版下载页 */
(function(){
  'use strict';
  var L = {
  "en": {
    "dpTitle": "Snake Online - Multiplayer Snake · Download",
    "dpBrandShort": "Snake Online",
    "dpNavFeatures": "Highlights",
    "dpNavPromo": "Trailer",
    "dpNavFaq": "FAQ",
    "dpNavDownload": "Download",
    "dpNavDownloadPill": "Download",
    "dpHeroPill": "Windows · macOS · Linux · Android · iOS · Web",
    "dpHeroT1": "Jump in and play,",
    "dpHeroT2": "it should always be this fun.",
    "dpHeroSub": "Real-time multiplayer snake. Room battles, solo challenges, leaderboards and friend chat — pick up right where you left off on desktop, mobile or the web.",
    "dpPlatMacName": "macOS",
    "dpPlatMacMeta": "dmg · universal",
    "dpPlatWinName": "Windows",
    "dpPlatWinMeta": "exe · installer",
    "dpPlatLinuxName": "Linux",
    "dpPlatLinuxMeta": "deb · installer",
    "dpPlatAndroidName": "Android",
    "dpPlatAndroidMeta": "apk · installer",
    "dpPlatWebName": "Web version",
    "dpPlatWebMeta": "play instantly",
    "dpHintRec": "Recommended for your device. Every other platform is available too.",
    "dpHintMore": "Need another way in?",
    "dpLinkIos": "iOS unsigned IPA",
    "dpLinkMobile": "Mobile touch version",
    "dpLinkScratch": "Scratch version",
    "dpLinkExt": "Browser extension",
    "dpPromoTitle": "Trailer · Snake Online",
    "dpPlayAria": "Play the Snake Online trailer",
    "dpFeatLabel": "Highlights",
    "dpFeatTitle1": "Everything you need,",
    "dpFeatTitle2": "nothing you don't.",
    "dpFeatSub": "No distractions — just straightforward matches and clear controls, with every detail built to keep you playing longer.",
    "dpF1Title": "Real-time multiplayer",
    "dpF1Desc": "Up to 12 players in one room. Dodge, grab food, turn the tables — all moves are synced in the room.",
    "dpF2Title": "Rooms and friends",
    "dpF2Desc": "Create or join a room, chat in the room or DM friends, and jump into a game whenever you want.",
    "dpF3Title": "Leaderboards and growth",
    "dpF3Desc": "Live leaderboards, levels and daily check-in coins make every match count.",
    "dpF4Title": "Solo challenges and skins",
    "dpF4Desc": "Play solo or take on challenge levels offline, with a skin shop and item backpack too.",
    "dpF5Title": "Play anywhere",
    "dpF5Desc": "Windows, macOS, Linux, Android, iOS, Web, Scratch and browser extension — one account carries over.",
    "dpF6Title": "Languages and details",
    "dpF6Desc": "75 interface languages and thoughtful details throughout.",
    "dpNowLabel": "Right now",
    "dpNowTitle": "Everyone's here.",
    "dpSvcOnline": "Service is running normally",
    "dpSvcMaint": "Maintenance underway; matches in progress are unaffected",
    "dpSvcOff": "Status is temporarily unavailable",
    "dpNum1Label": "interface languages",
    "dpNum2Label": "players per room",
    "dpNum3Label": "ways to download or play",
    "dpNum4Label": "game modes",
    "dpUpdateTitle": "Latest update · 2026/12/27",
    "dpUpdate1": "Maintenance is now fully enforced: new pages, regular APIs and new connections pause, while matches already in rooms keep running.",
    "dpUpdate2": "Year in review ties now show all tied causes, skins and modes instead of picking one at random.",
    "dpUpdate3": "New download page with a faster trailer; downloads cover Windows, macOS, Linux, Android, iOS, Web, Scratch and the browser extension.",
    "dpFaqLabel": "FAQ",
    "dpFaqTitle": "Give this a look before installing.",
    "dpFaqQ1": "Windows says \"Windows protected your PC\" — what now?",
    "dpFaqA1": "Click \"More info\" → \"Run anyway\". The installer comes from the official site; if you're still unsure, you can jump into the web version first.",
    "dpFaqQ2": "macOS says \"unidentified developer\" or won't open the app?",
    "dpFaqA2": "Go to System Settings → Privacy & Security and click \"Open Anyway\", or right-click the app and choose Open. The DMG includes a repair script you can run if prompted.",
    "dpFaqQ3": "Android says installation failed or conflicts with an existing app?",
    "dpFaqA3": "Uninstall the old version first, then install again. If you see an unknown-sources warning, allow your browser or file manager to install apps in system settings.",
    "dpFaqQ4": "How do I install the iOS IPA?",
    "dpFaqA4": "The IPA is unsigned and needs to be signed with your own tool or certificate first. For most users we recommend opening the web version in a mobile browser.",
    "dpFaqQ5": "How do I install the Linux version?",
    "dpFaqA5": "On Ubuntu / Debian run sudo dpkg -i SnakeOnline.deb. Other distributions can use the web version or the Scratch version.",
    "dpFaqQ6": "Do the web and desktop versions share an account?",
    "dpFaqA6": "Yes. The same account works across Windows, macOS, Linux, Android, Web and more; leaderboards, skins and other data follow the account.",
    "dpFaqQ7": "How do I use the Scratch version or the browser extension?",
    "dpFaqA7": "Import the downloaded .sb3 into Scratch or TurboWarp. For the browser extension, see the install notes on the extension page — it opens the game from a new tab.",
    "dpFaqQ8": "Can I still play during server maintenance?",
    "dpFaqA8": "During maintenance new pages, regular APIs and new connections pause and show the maintenance page; matches already in progress in rooms keep running. Everything recovers automatically when maintenance ends.",
    "dpCtaTitle": "Start playing now.",
    "dpCtaSub": "Free to play. Your account picks up seamlessly across desktop, mobile and the web.",
    "dpFootStatus": "Server status",
    "dpFootCopy": "© 2026 Snake Online"
  },
  "zh-CN": {
    "dpTitle": "联机贪吃蛇 - 多人在线对战 · 下载中心",
    "dpBrandShort": "联机贪吃蛇",
    "dpNavFeatures": "亮点",
    "dpNavPromo": "宣传片",
    "dpNavFaq": "常见问题",
    "dpNavDownload": "下载",
    "dpNavDownloadPill": "下载",
    "dpHeroPill": "Windows · macOS · Linux · Android · iOS · 网页版",
    "dpHeroT1": "随时开局，",
    "dpHeroT2": "本来就该这么好玩。",
    "dpHeroSub": "多人实时贪吃蛇。房间对战、单人闯关、排行榜和好友私聊都在这里，电脑、手机和网页随时接着玩。",
    "dpPlatMacName": "macOS 版",
    "dpPlatMacMeta": "dmg · 通用架构",
    "dpPlatWinName": "Windows 版",
    "dpPlatWinMeta": "exe · 安装包",
    "dpPlatLinuxName": "Linux 版",
    "dpPlatLinuxMeta": "deb · 安装包",
    "dpPlatAndroidName": "Android 版",
    "dpPlatAndroidMeta": "apk · 安装包",
    "dpPlatWebName": "网页版",
    "dpPlatWebMeta": "打开即玩",
    "dpHintRec": "已按你的设备推荐，其他平台也能随时下载。",
    "dpHintMore": "还需要其他入口？",
    "dpLinkIos": "iOS 未签名版",
    "dpLinkMobile": "手机触屏版",
    "dpLinkScratch": "Scratch 版",
    "dpLinkExt": "浏览器扩展",
    "dpPromoTitle": "宣传片 · 联机贪吃蛇",
    "dpPlayAria": "播放联机贪吃蛇宣传片",
    "dpFeatLabel": "亮点",
    "dpFeatTitle1": "该有的都有，",
    "dpFeatTitle2": "不该有的一样没有。",
    "dpFeatSub": "没有花哨的打扰，只有简单直接的对战、清晰的操作，每一个细节都为了让你玩得更久。",
    "dpF1Title": "多人实时对战",
    "dpF1Desc": "最多 12 人同场竞技，走位、抢食、反杀，所有操作在房间内同步。",
    "dpF2Title": "房间与好友",
    "dpF2Desc": "创建或加入房间，房间聊天、好友私聊，约上搭子随时开一局。",
    "dpF3Title": "排行榜与成长",
    "dpF3Desc": "实时排行榜、等级和每日签到金币，每一局都算数。",
    "dpF4Title": "单人闯关与皮肤",
    "dpF4Desc": "离线也能玩单人模式和闯关挑战，还有皮肤商店与道具背包。",
    "dpF5Title": "全平台互通",
    "dpF5Desc": "Windows、macOS、Linux、Android、iOS、网页版、Scratch 和浏览器扩展，一个账号接着玩。",
    "dpF6Title": "多语言与细节",
    "dpF6Desc": "支持 75 种界面语言，自动跟随系统亮暗色，简洁又耐看。",
    "dpNowLabel": "此刻",
    "dpNowTitle": "大家都在这里。",
    "dpSvcOnline": "服务运行正常",
    "dpSvcMaint": "维护中，房间内对局不受影响",
    "dpSvcOff": "状态暂时无法获取",
    "dpNum1Label": "种界面语言",
    "dpNum2Label": "房间人数上限",
    "dpNum3Label": "种下载与游玩方式",
    "dpNum4Label": "大游戏模式",
    "dpUpdateTitle": "最近更新 · 2026/12/27",
    "dpUpdate1": "维护模式升级：维护期间暂停新页面、普通接口和新连接，已在房间内的对局继续运行不受影响。",
    "dpUpdate2": "年度报告修复：死因、皮肤和模式并列时显示全部并列项，不再随便突出其中一项。",
    "dpUpdate3": "下载页全新改版，新增加载更快的产品宣传片；下载入口覆盖 Windows、macOS、Linux、Android、iOS、网页版、Scratch 与浏览器扩展。",
    "dpFaqLabel": "常见问题",
    "dpFaqTitle": "装之前，先看一眼。",
    "dpFaqQ1": "Windows 提示「Windows 已保护你的电脑」怎么办？",
    "dpFaqA1": "点击「更多信息」→「仍要运行」。安装包来自官网，如果仍有疑虑，也可以先用网页版直接开玩。",
    "dpFaqQ2": "macOS 提示「无法验证开发者」或打不开怎么办？",
    "dpFaqA2": "到「系统设置 → 隐私与安全性」点击「仍要打开」，或右键应用选择「打开」。DMG 内附修复脚本，可以按提示执行。",
    "dpFaqQ3": "Android 提示「安装失败」或与已安装版本冲突？",
    "dpFaqA3": "先卸载旧版本再安装。如果提示未知来源，请在系统设置里允许当前浏览器或文件管理器安装应用。",
    "dpFaqQ4": "iOS 的 IPA 怎么安装？",
    "dpFaqA4": "提供的是未签名 IPA，需要自备签名工具或证书签名后安装。普通用户更推荐直接用手机浏览器打开网页版。",
    "dpFaqQ5": "Linux 版怎么安装？",
    "dpFaqA5": "Ubuntu / Debian 可执行 sudo dpkg -i SnakeOnline.deb 安装；其他发行版可以直接使用网页版或 Scratch 版。",
    "dpFaqQ6": "网页版和客户端账号通用吗？",
    "dpFaqA6": "通用。同一个账号可以在 Windows、macOS、Linux、Android、网页版等入口登录，排行榜和皮肤等数据跟着账号走。",
    "dpFaqQ7": "Scratch 版和浏览器扩展怎么用？",
    "dpFaqA7": "Scratch 版下载 .sb3 后导入 Scratch 或 TurboWarp 编辑器；浏览器扩展在扩展页查看安装说明，新标签页就能开局。",
    "dpFaqQ8": "服务器维护时还能玩吗？",
    "dpFaqA8": "维护期间新页面、普通接口和新连接会暂停并进入维护页，已经在房间里的对局继续运行不受影响；维护结束后自动恢复。",
    "dpCtaTitle": "现在就开始玩吧。",
    "dpCtaSub": "免费畅玩，账号在电脑、手机和网页之间随时接着用。",
    "dpFootStatus": "服务器状态",
    "dpFootCopy": "© 2026 联机贪吃蛇 · Snake Online"
  },
  "zh-TW": {
    "dpTitle": "聯機貪吃蛇 - 多人在線對戰 · 下載中心",
    "dpBrandShort": "聯機貪吃蛇",
    "dpNavFeatures": "亮點",
    "dpNavPromo": "宣傳片",
    "dpNavFaq": "常見問題",
    "dpNavDownload": "下載",
    "dpNavDownloadPill": "下載",
    "dpHeroPill": "Windows · macOS · Linux · Android · iOS · 網頁版",
    "dpHeroT1": "隨時開局，",
    "dpHeroT2": "本來就該這麼好玩。",
    "dpHeroSub": "多人即時貪吃蛇。房間對戰、單人闖關、排行榜和好友私聊都在這裡，電腦、手機和網頁隨時接著玩。",
    "dpPlatMacName": "macOS 版",
    "dpPlatMacMeta": "dmg · 通用架構",
    "dpPlatWinName": "Windows 版",
    "dpPlatWinMeta": "exe · 安裝包",
    "dpPlatLinuxName": "Linux 版",
    "dpPlatLinuxMeta": "deb · 安裝包",
    "dpPlatAndroidName": "Android 版",
    "dpPlatAndroidMeta": "apk · 安裝包",
    "dpPlatWebName": "網頁版",
    "dpPlatWebMeta": "打開即玩",
    "dpHintRec": "已按你的裝置推薦，其他平台也能隨時下載。",
    "dpHintMore": "還需要其他入口？",
    "dpLinkIos": "iOS 未簽名版",
    "dpLinkMobile": "手機觸控版",
    "dpLinkScratch": "Scratch 版",
    "dpLinkExt": "瀏覽器擴充功能",
    "dpPromoTitle": "宣傳片 · 聯機貪吃蛇",
    "dpPlayAria": "播放聯機貪吃蛇宣傳片",
    "dpFeatLabel": "亮點",
    "dpFeatTitle1": "該有的都有，",
    "dpFeatTitle2": "不該有的一樣沒有。",
    "dpFeatSub": "沒有花俏的打擾，只有簡單直接的對戰、清晰的操作，每一個細節都為了讓你玩得更久。",
    "dpF1Title": "多人即時對戰",
    "dpF1Desc": "最多 12 人同場競技，走位、搶食、反殺，所有操作在房間內同步。",
    "dpF2Title": "房間與好友",
    "dpF2Desc": "建立或加入房間，房間聊天、好友私聊，約上夥伴隨時開一局。",
    "dpF3Title": "排行榜與成長",
    "dpF3Desc": "即時排行榜、等級和每日簽到金幣，每一局都算數。",
    "dpF4Title": "單人闖關與皮膚",
    "dpF4Desc": "離線也能玩單人模式和闖關挑戰，還有皮膚商店與道具背包。",
    "dpF5Title": "全平台互通",
    "dpF5Desc": "Windows、macOS、Linux、Android、iOS、網頁版、Scratch 和瀏覽器擴充功能，一個帳號接著玩。",
    "dpF6Title": "多語言與細節",
    "dpF6Desc": "支援 75 種介面語言，自動跟隨系統亮暗色，簡潔又耐看。",
    "dpNowLabel": "此刻",
    "dpNowTitle": "大家都在這裡。",
    "dpSvcOnline": "服務運作正常",
    "dpSvcMaint": "維護中，房間內對局不受影響",
    "dpSvcOff": "狀態暫時無法取得",
    "dpNum1Label": "種介面語言",
    "dpNum2Label": "房間人數上限",
    "dpNum3Label": "種下載與遊玩方式",
    "dpNum4Label": "大遊戲模式",
    "dpUpdateTitle": "最近更新 · 2026/12/27",
    "dpUpdate1": "維護模式升級：維護期間暫停新頁面、一般介面與新連線，已在房間內的對局繼續運作不受影響。",
    "dpUpdate2": "年度報告修復：死因、皮膚和模式並列時顯示全部並列項目，不再隨便突出其中一項。",
    "dpUpdate3": "下載頁全新改版，新增載入更快的產品宣傳片；下載入口涵蓋 Windows、macOS、Linux、Android、iOS、網頁版、Scratch 與瀏覽器擴充功能。",
    "dpFaqLabel": "常見問題",
    "dpFaqTitle": "裝之前，先看一眼。",
    "dpFaqQ1": "Windows 提示「Windows 已保護你的電腦」怎麼辦？",
    "dpFaqA1": "點擊「更多資訊」→「仍要執行」。安裝包來自官網，如果仍有疑慮，也可以先用網頁版直接開玩。",
    "dpFaqQ2": "macOS 提示「無法驗證開發者」或打不開怎麼辦？",
    "dpFaqA2": "到「系統設定 → 隱私權與安全性」點擊「仍要打開」，或右鍵應用程式選擇「打開」。DMG 內附修復腳本，可以按提示執行。",
    "dpFaqQ3": "Android 提示「安裝失敗」或與已安裝版本衝突？",
    "dpFaqA3": "先解除安裝舊版本再安裝。如果提示不明來源，請在系統設定裡允許目前瀏覽器或檔案管理器安裝應用程式。",
    "dpFaqQ4": "iOS 的 IPA 怎麼安裝？",
    "dpFaqA4": "提供的是未簽名 IPA，需要自備簽名工具或憑證簽名後安裝。一般使用者更推薦直接用手機瀏覽器打開網頁版。",
    "dpFaqQ5": "Linux 版怎麼安裝？",
    "dpFaqA5": "Ubuntu / Debian 可執行 sudo dpkg -i SnakeOnline.deb 安裝；其他發行版可以直接使用網頁版或 Scratch 版。",
    "dpFaqQ6": "網頁版和用戶端帳號通用嗎？",
    "dpFaqA6": "通用。同一個帳號可以在 Windows、macOS、Linux、Android、網頁版等入口登入，排行榜和皮膚等資料跟著帳號走。",
    "dpFaqQ7": "Scratch 版和瀏覽器擴充功能怎麼用？",
    "dpFaqA7": "Scratch 版下載 .sb3 後匯入 Scratch 或 TurboWarp 編輯器；瀏覽器擴充功能在擴充功能頁查看安裝說明，新分頁就能開局。",
    "dpFaqQ8": "伺服器維護時還能玩嗎？",
    "dpFaqA8": "維護期間新頁面、一般介面與新連線會暫停並進入維護頁，已經在房間裡的對局繼續運作不受影響；維護結束後自動恢復。",
    "dpCtaTitle": "現在就開始玩吧。",
    "dpCtaSub": "免費暢玩，帳號在電腦、手機和網頁之間隨時接著用。",
    "dpFootStatus": "伺服器狀態",
    "dpFootCopy": "© 2026 聯機貪吃蛇 · Snake Online"
  }
};
  var T = window.TRANSLATIONS || (window.TRANSLATIONS = {});
  for (var code in L){
    if (!Object.prototype.hasOwnProperty.call(L, code)) continue;
    var d = T[code] || (T[code] = {});
    for (var k in L[code]) d[k] = L[code][k];
  }
  if (window.applyI18n && document.readyState !== 'loading'){
    try { window.applyI18n(document); } catch (e) {}
  }
})();

/* 补丁 15：单人模式暂停 */
(function(){
  'use strict';
  var L = {
    'en': { pauseBtn:'⏸ Pause', pausedTitle:'Paused', pausedSub:'Single-player is paused. The snake will not move.', resume:'Resume', backLobby:'Back to lobby' },
    'zh-CN': { pauseBtn:'⏸ 暂停', pausedTitle:'已暂停', pausedSub:'单人模式已暂停，蛇不会继续移动。', resume:'继续游戏', backLobby:'返回大厅' },
    'zh-TW': { pauseBtn:'⏸ 暫停', pausedTitle:'已暫停', pausedSub:'單人模式已暫停，蛇不會繼續移動。', resume:'繼續遊戲', backLobby:'返回大廳' },
    'ja': { pauseBtn:'⏸ 一時停止', pausedTitle:'一時停止中', pausedSub:'ソロモードは一時停止中です。ヘビは動きません。', resume:'再開', backLobby:'ロビーに戻る' },
    'ko': { pauseBtn:'⏸ 일시정지', pausedTitle:'일시정지됨', pausedSub:'싱글 플레이가 일시정지되었습니다. 뱀이 움직이지 않습니다.', resume:'계속하기', backLobby:'로비로 돌아가기' },
    'ru': { pauseBtn:'⏸ Пауза', pausedTitle:'Пауза', pausedSub:'Одиночная игра на паузе. Змейка не двигается.', resume:'Продолжить', backLobby:'В лобби' },
    'de': { pauseBtn:'⏸ Pause', pausedTitle:'Pausiert', pausedSub:'Einzelspieler ist pausiert. Die Schlange bewegt sich nicht.', resume:'Weiter', backLobby:'Zur Lobby' }
  };
  var T = window.TRANSLATIONS || (window.TRANSLATIONS = {});
  for (var code in L){
    if (!Object.prototype.hasOwnProperty.call(L, code)) continue;
    var d = T[code] || (T[code] = {});
    for (var k in L[code]) d[k] = L[code][k];
  }
  if (window.applyI18n && document.readyState !== 'loading'){ try { window.applyI18n(document); } catch (e) {} }
})();

/* 补丁 16：AI 自定义界面主题 */
(function(){
  'use strict';
  var L = {
    'en': {
      themeCustom:'AI custom', themeReset:'Reset default',
      customUiTitle:'🎨 AI custom UI', customUiTip:'Describe the look you want and GLM will generate a preview. Only colours, corners, fonts and background change — layout stays the same.',
      customUiPh:'e.g. deep-sea blue, cyan neon, larger rounded corners, pixel style',
      customUiGenerate:'Generate preview', customUiRegenerate:'Regenerate', customUiCancel:'Cancel',
      customUiSetDefault:'Set as default', customUiSave:'Save', customUiPreviewLabel:'Preview',
      customUiNeedPrompt:'Describe the style you want first', customUiNeedTheme:'Generate a custom theme before switching to it',
      customUiGenerating:'GLM is reading your description…', customUiRegenerating:'GLM is trying a different style…',
      customUiPreviewHint:'Preview only — not saved yet. Regenerate, cancel, save, or set as default.',
      customUiSaved:'Saved and applied. It will stay after reload.',
      customUiSavedDefault:'Saved and set as default. Reset default will return to it.',
      customUiCanceled:'Preview cancelled, restored the previous theme',
      customUiBadJson:'The model returned an invalid theme. Try generating again.',
      customUiTooFast:'Too fast — wait a minute and try again', customUiDailyCap:'Daily custom UI limit reached. Come back tomorrow.',
      customUiResetDone:'Restored the default theme'
    },
    'zh-CN': {
      themeCustom:'AI 自定义', themeReset:'恢复默认',
      customUiTitle:'🎨 AI 自定义界面', customUiTip:'描述你想要的风格，GLM 会生成预览；只改配色、圆角、字体和背景，不动布局。',
      customUiPh:'例如：深海蓝背景、青色霓虹、圆角大一点、像素风',
      customUiGenerate:'生成预览', customUiRegenerate:'重新生成', customUiCancel:'取消',
      customUiSetDefault:'设为默认', customUiSave:'保存', customUiPreviewLabel:'预览',
      customUiNeedPrompt:'先写一句你想要的界面风格', customUiNeedTheme:'先生成一个自定义主题再切换',
      customUiGenerating:'GLM 正在解析你的描述…', customUiRegenerating:'GLM 正在换一个风格…',
      customUiPreviewHint:'预览中，还没有保存；可以重新生成、取消、保存或设为默认',
      customUiSaved:'已保存并启用，刷新后仍然生效',
      customUiSavedDefault:'已保存并设为默认主题，点「恢复默认」会回到它',
      customUiCanceled:'已取消预览，恢复原来的界面',
      customUiBadJson:'模型返回的主题格式不对，请重新生成一次',
      customUiTooFast:'生成得太快了，等一分钟再试', customUiDailyCap:'今天生成自定义界面的次数用完了，明天再来',
      customUiResetDone:'已恢复默认主题'
    },
    'zh-TW': {
      themeCustom:'AI 自訂', themeReset:'恢復預設',
      customUiTitle:'🎨 AI 自訂介面', customUiTip:'描述你想要的風格，GLM 會產生預覽；只改配色、圓角、字體和背景，不動版面。',
      customUiPh:'例如：深海藍背景、青色霓虹、圓角大一點、像素風',
      customUiGenerate:'產生預覽', customUiRegenerate:'重新產生', customUiCancel:'取消',
      customUiSetDefault:'設為預設', customUiSave:'儲存', customUiPreviewLabel:'預覽',
      customUiNeedPrompt:'先寫一句你想要的介面風格', customUiNeedTheme:'先產生一個自訂主題再切換',
      customUiGenerating:'GLM 正在解析你的描述…', customUiRegenerating:'GLM 正在換一個風格…',
      customUiPreviewHint:'預覽中，尚未儲存；可以重新產生、取消、儲存或設為預設',
      customUiSaved:'已儲存並啟用，重新整理後仍然有效',
      customUiSavedDefault:'已儲存並設為預設主題，點「恢復預設」會回到它',
      customUiCanceled:'已取消預覽，恢復原本的介面',
      customUiBadJson:'模型回傳的主題格式不正確，請重新產生一次',
      customUiTooFast:'產生得太快了，等一分鐘再試', customUiDailyCap:'今天產生自訂介面的次數用完了，明天再來',
      customUiResetDone:'已恢復預設主題'
    },
    'ja': {
      themeCustom:'AI カスタム', themeReset:'デフォルトに戻す',
      customUiTitle:'🎨 AI カスタム UI', customUiTip:'好みの雰囲気を書くと GLM がプレビューを生成します。配色・角丸・フォント・背景だけが変わり、レイアウトは変わりません。',
      customUiPh:'例：深海の青、シアンのネオン、角丸大きめ、ピクセル風',
      customUiGenerate:'プレビュー生成', customUiRegenerate:'再生成', customUiCancel:'キャンセル', customUiSetDefault:'デフォルトに設定', customUiSave:'保存', customUiPreviewLabel:'プレビュー',
      customUiNeedPrompt:'まず欲しい UI の雰囲気を書いてください', customUiNeedTheme:'先にカスタムテーマを生成してください',
      customUiGenerating:'GLM が説明を解析中…', customUiRegenerating:'GLM が別のスタイルを試しています…',
      customUiPreviewHint:'プレビュー中（未保存）。再生成・キャンセル・保存・デフォルト設定ができます。',
      customUiSaved:'保存して適用しました。再読み込み後も有効です。', customUiSavedDefault:'保存してデフォルトに設定しました。',
      customUiCanceled:'プレビューをキャンセルし、元のテーマに戻しました',
      customUiBadJson:'テーマの形式が正しくありません。もう一度生成してください',
      customUiTooFast:'生成が速すぎます。1 分待って再試行してください', customUiDailyCap:'本日の生成回数を使い切りました',
      customUiResetDone:'デフォルトテーマに戻しました'
    },
    'ko': {
      themeCustom:'AI 사용자 지정', themeReset:'기본값 복원',
      customUiTitle:'🎨 AI 사용자 지정 UI', customUiTip:'원하는 스타일을 설명하면 GLM이 미리보기를 생성합니다. 색상, 모서리, 글꼴, 배경만 바뀌고 레이아웃은 그대로입니다.',
      customUiPh:'예: 심해 파랑 배경, 청록 네온, 더 큰 둥근 모서리, 픽셀 스타일',
      customUiGenerate:'미리보기 생성', customUiRegenerate:'다시 생성', customUiCancel:'취소', customUiSetDefault:'기본값으로 설정', customUiSave:'저장', customUiPreviewLabel:'미리보기',
      customUiNeedPrompt:'먼저 원하는 UI 스타일을 적어 주세요', customUiNeedTheme:'먼저 사용자 지정 테마를 생성하세요',
      customUiGenerating:'GLM이 설명을 분석 중…', customUiRegenerating:'GLM이 다른 스타일을 시도 중…',
      customUiPreviewHint:'미리보기 중이며 아직 저장되지 않았습니다.',
      customUiSaved:'저장하고 적용했습니다. 새로고침 후에도 유지됩니다.', customUiSavedDefault:'저장하고 기본 테마로 설정했습니다.',
      customUiCanceled:'미리보기를 취소하고 이전 테마로 복원했습니다',
      customUiBadJson:'테마 형식이 올바르지 않습니다. 다시 생성해 주세요',
      customUiTooFast:'너무 빨리 생성했습니다. 1분 후 다시 시도하세요', customUiDailyCap:'오늘의 생성 횟수를 모두 사용했습니다',
      customUiResetDone:'기본 테마로 복원했습니다'
    }
  };
  var T = window.TRANSLATIONS || (window.TRANSLATIONS = {});
  for (var code in L){
    if (!Object.prototype.hasOwnProperty.call(L, code)) continue;
    var d = T[code] || (T[code] = {});
    for (var k in L[code]) d[k] = L[code][k];
  }
  if (window.applyI18n && document.readyState !== 'loading'){ try { window.applyI18n(document); } catch (e) {} }
})();

/* 补丁 17：AI 自定义主题导出 CSS */
(function(){
  'use strict';
  var L = {
    'en': { customUiExport:'Export CSS', customUiExported:'CSS exported — check your downloads folder' },
    'zh-CN': { customUiExport:'导出 CSS', customUiExported:'CSS 已导出，可在下载文件夹里找到' },
    'zh-TW': { customUiExport:'匯出 CSS', customUiExported:'CSS 已匯出，可在下載資料夾裡找到' },
    'ja': { customUiExport:'CSS を書き出す', customUiExported:'CSS を書き出しました。ダウンロードフォルダーを確認してください' },
    'ko': { customUiExport:'CSS 내보내기', customUiExported:'CSS를 내보냈습니다. 다운로드 폴더를 확인하세요' }
  };
  var T = window.TRANSLATIONS || (window.TRANSLATIONS = {});
  for (var code in L){
    if (!Object.prototype.hasOwnProperty.call(L, code)) continue;
    var d = T[code] || (T[code] = {});
    for (var k in L[code]) d[k] = L[code][k];
  }
  if (window.applyI18n && document.readyState !== 'loading'){ try { window.applyI18n(document); } catch (e) {} }
})();

/* 补丁 18：AI 自定义主题导入 CSS */
(function(){
  'use strict';
  var L = {
    'en': { customUiImport:'Import CSS', customUiImported:'CSS imported as preview — save to apply', customUiImportBad:'No usable theme variables found in this CSS', customUiImportTooBig:'CSS file is too large' },
    'zh-CN': { customUiImport:'导入 CSS', customUiImported:'CSS 已导入预览，保存后生效', customUiImportBad:'这个 CSS 里没有找到可用的主题变量', customUiImportTooBig:'CSS 文件太大了' },
    'zh-TW': { customUiImport:'匯入 CSS', customUiImported:'CSS 已匯入預覽，儲存後生效', customUiImportBad:'這個 CSS 裡沒有找到可用的主題變數', customUiImportTooBig:'CSS 檔案太大了' },
    'ja': { customUiImport:'CSS を読み込む', customUiImported:'CSS をプレビューに読み込みました。保存すると適用されます', customUiImportBad:'この CSS に使えるテーマ変数が見つかりません', customUiImportTooBig:'CSS ファイルが大きすぎます' },
    'ko': { customUiImport:'CSS 가져오기', customUiImported:'CSS를 미리보기로 가져왔습니다. 저장하면 적용됩니다', customUiImportBad:'이 CSS에서 사용할 수 있는 테마 변수를 찾지 못했습니다', customUiImportTooBig:'CSS 파일이 너무 큽니다' }
  };
  var T = window.TRANSLATIONS || (window.TRANSLATIONS = {});
  for (var code in L){
    if (!Object.prototype.hasOwnProperty.call(L, code)) continue;
    var d = T[code] || (T[code] = {});
    for (var k in L[code]) d[k] = L[code][k];
  }
  if (window.applyI18n && document.readyState !== 'loading'){ try { window.applyI18n(document); } catch (e) {} }
})();

/* 补丁 19：CLI 网页授权登录 */
(function(){
  'use strict';
  var L = {
    'en': { cliApproved:'CLI login approved — you can return to the terminal or close this page', cliApproveFail:'CLI login authorization failed — please restart from the terminal' },
    'zh-CN': { cliApproved:'已授权 CLI 登录，可以回到终端或关闭此页面', cliApproveFail:'CLI 登录授权失败，请回到终端重新开始' },
    'zh-TW': { cliApproved:'已授權 CLI 登入，可以回到終端或關閉此頁面', cliApproveFail:'CLI 登入授權失敗，請回到終端重新開始' },
    'ja': { cliApproved:'CLI のログインを承認しました。ターミナルに戻るか、このページを閉じられます', cliApproveFail:'CLI のログイン承認に失敗しました。ターミナルからやり直してください' },
    'ko': { cliApproved:'CLI 로그인이 승인되었습니다. 터미널로 돌아가거나 이 페이지를 닫아도 됩니다', cliApproveFail:'CLI 로그인 승인에 실패했습니다. 터미널에서 다시 시작하세요' }
  };
  var T = window.TRANSLATIONS || (window.TRANSLATIONS = {});
  for (var code in L){
    if (!Object.prototype.hasOwnProperty.call(L, code)) continue;
    var d = T[code] || (T[code] = {});
    for (var k in L[code]) d[k] = L[code][k];
  }
  if (window.applyI18n && document.readyState !== 'loading'){ try { window.applyI18n(document); } catch (e) {} }
})();

/* 补丁 20：贪吃蛇年度报告入口 */
(function(){
  'use strict';
  var L = {
    'en': { annualEntry:'Year in review', annualBannerTitle:'My Snake Year in Review', annualBannerSub:'See your apples, best score and title of the year', annualBannerGo:'Open report' },
    'zh-CN': { annualEntry:'年度报告', annualBannerTitle:'我的贪吃蛇年度报告', annualBannerSub:'看看今年吃了多少果子、最高分和年度称号', annualBannerGo:'查看报告' },
    'zh-TW': { annualEntry:'年度報告', annualBannerTitle:'我的貪吃蛇年度報告', annualBannerSub:'看看今年吃了多少果子、最高分和年度稱號', annualBannerGo:'查看報告' },
    'ja': { annualEntry:'年間レポート', annualBannerTitle:'マイ貪吃蛇年間レポート', annualBannerSub:'今年のリンゴ、ハイスコア、年間称号をチェック', annualBannerGo:'レポートを見る' },
    'ko': { annualEntry:'연간 리포트', annualBannerTitle:'나의 스네이크 연간 리포트', annualBannerSub:'올해 먹은 사과, 최고 점수, 연간 칭호를 확인하세요', annualBannerGo:'리포트 보기' }
  };
  var T = window.TRANSLATIONS || (window.TRANSLATIONS = {});
  for (var code in L){
    if (!Object.prototype.hasOwnProperty.call(L, code)) continue;
    var d = T[code] || (T[code] = {});
    for (var k in L[code]) d[k] = L[code][k];
  }
  if (window.applyI18n && document.readyState !== 'loading'){ try { window.applyI18n(document); } catch (e) {} }
})();

/* 补丁 21：天气特效 */
(function(){
  'use strict';
  var L = {
    'en': {
      weatherFxTitle:'🌦 Weather effects',
      weatherFxTip:'Show rain, snow, heat waves, fog and other effects based on your local weather; needs location permission',
      weatherFxOff:'Off', weatherFxOn:'On',
      weatherFxLocating:'Locating…', weatherFxLoading:'Fetching weather…',
      weatherFxLocErr:'Could not get your location. Check location permission',
      weatherFxNetErr:'Weather fetch failed. Try again later',
      weatherFxNow:'Now: {weather} {temp}°C · {effect}',
      weatherClear:'Clear', weatherPartly:'Partly cloudy', weatherOvercast:'Overcast', weatherFog:'Fog',
      weatherDrizzle:'Drizzle', weatherRain:'Rain', weatherSnow:'Snow', weatherShowers:'Showers', weatherThunder:'Thunderstorm',
      weatherEffectClear:'Sun motes', weatherEffectNight:'Night stars', weatherEffectCloud:'Cloud shadows',
      weatherEffectRain:'Sliding raindrops', weatherEffectThunder:'Thunderstorm', weatherEffectSnow:'Snowfall',
      weatherEffectFog:'Rolling fog', weatherEffectHeat:'Melting heat', weatherEffectWind:'Wind and leaves', weatherEffectFrost:'Frost'
    },
    'zh-CN': {
      weatherFxTitle:'🌦 天气特效',
      weatherFxTip:'开启后根据所在位置的实时天气显示雨滴、飘雪、热浪、雾等特效；需要位置权限',
      weatherFxOff:'关闭', weatherFxOn:'已开启',
      weatherFxLocating:'正在定位…', weatherFxLoading:'正在获取天气…',
      weatherFxLocErr:'无法获取位置，请检查定位权限',
      weatherFxNetErr:'天气获取失败，请稍后再试',
      weatherFxNow:'当前：{weather} {temp}°C · {effect}',
      weatherClear:'晴', weatherPartly:'多云', weatherOvercast:'阴', weatherFog:'雾',
      weatherDrizzle:'小雨', weatherRain:'雨', weatherSnow:'雪', weatherShowers:'阵雨', weatherThunder:'雷雨',
      weatherEffectClear:'阳光微粒', weatherEffectNight:'夜星', weatherEffectCloud:'云影',
      weatherEffectRain:'雨滴滑走', weatherEffectThunder:'雷雨', weatherEffectSnow:'飘雪',
      weatherEffectFog:'雾气流动', weatherEffectHeat:'热化', weatherEffectWind:'风吹落叶', weatherEffectFrost:'结霜'
    },
    'zh-TW': {
      weatherFxTitle:'🌦 天氣特效',
      weatherFxTip:'開啟後依所在位置的即時天氣顯示雨滴、飄雪、熱浪、霧等特效；需要位置權限',
      weatherFxOff:'關閉', weatherFxOn:'已開啟',
      weatherFxLocating:'正在定位…', weatherFxLoading:'正在取得天氣…',
      weatherFxLocErr:'無法取得位置，請檢查定位權限',
      weatherFxNetErr:'天氣取得失敗，請稍後再試',
      weatherFxNow:'目前：{weather} {temp}°C · {effect}',
      weatherClear:'晴', weatherPartly:'多雲', weatherOvercast:'陰', weatherFog:'霧',
      weatherDrizzle:'小雨', weatherRain:'雨', weatherSnow:'雪', weatherShowers:'陣雨', weatherThunder:'雷雨',
      weatherEffectClear:'陽光微粒', weatherEffectNight:'夜星', weatherEffectCloud:'雲影',
      weatherEffectRain:'雨滴滑落', weatherEffectThunder:'雷雨', weatherEffectSnow:'飄雪',
      weatherEffectFog:'霧氣流動', weatherEffectHeat:'熱化', weatherEffectWind:'風吹落葉', weatherEffectFrost:'結霜'
    },
    'ja': {
      weatherFxTitle:'🌦 天気エフェクト',
      weatherFxTip:'現在地のリアルタイム天気に合わせて雨・雪・熱波・霧などの演出を表示します（位置情報の許可が必要）',
      weatherFxOff:'オフ', weatherFxOn:'オン',
      weatherFxLocating:'位置情報を取得中…', weatherFxLoading:'天気を取得中…',
      weatherFxLocErr:'位置情報を取得できません。権限を確認してください',
      weatherFxNetErr:'天気の取得に失敗しました。あとで再試行してください',
      weatherFxNow:'現在：{weather} {temp}°C · {effect}',
      weatherClear:'晴れ', weatherPartly:'晴れ時々曇り', weatherOvercast:'曇り', weatherFog:'霧',
      weatherDrizzle:'霧雨', weatherRain:'雨', weatherSnow:'雪', weatherShowers:'にわか雨', weatherThunder:'雷雨',
      weatherEffectClear:'陽だまり', weatherEffectNight:'夜空の星', weatherEffectCloud:'雲影',
      weatherEffectRain:'雨粒', weatherEffectThunder:'雷雨', weatherEffectSnow:'降雪',
      weatherEffectFog:'流れる霧', weatherEffectHeat:'熱波', weatherEffectWind:'風と落ち葉', weatherEffectFrost:'霜'
    },
    'ko': {
      weatherFxTitle:'🌦 날씨 효과',
      weatherFxTip:'현재 위치의 실시간 날씨에 따라 비·눈·열파·안개 등의 효과를 표시합니다(위치 권한 필요)',
      weatherFxOff:'끄기', weatherFxOn:'켜짐',
      weatherFxLocating:'위치 확인 중…', weatherFxLoading:'날씨 불러오는 중…',
      weatherFxLocErr:'위치를 가져올 수 없습니다. 위치 권한을 확인하세요',
      weatherFxNetErr:'날씨를 불러오지 못했습니다. 잠시 후 다시 시도하세요',
      weatherFxNow:'현재: {weather} {temp}°C · {effect}',
      weatherClear:'맑음', weatherPartly:'구름 조금', weatherOvercast:'흐림', weatherFog:'안개',
      weatherDrizzle:'이슬비', weatherRain:'비', weatherSnow:'눈', weatherShowers:'소나기', weatherThunder:'뇌우',
      weatherEffectClear:'햇살 입자', weatherEffectNight:'밤하늘 별', weatherEffectCloud:'구름 그림자',
      weatherEffectRain:'빗방울', weatherEffectThunder:'뇌우', weatherEffectSnow:'눈',
      weatherEffectFog:'흐르는 안개', weatherEffectHeat:'열파', weatherEffectWind:'바람과 낙엽', weatherEffectFrost:'서리'
    }
  };
  var T = window.TRANSLATIONS || (window.TRANSLATIONS = {});
  for (var code in L){
    if (!Object.prototype.hasOwnProperty.call(L, code)) continue;
    var d = T[code] || (T[code] = {});
    for (var k in L[code]) d[k] = L[code][k];
  }
  if (window.applyI18n && document.readyState !== 'loading'){ try { window.applyI18n(document); } catch (e) {} }
})();

/* 补丁 24：跨年倒计时页面 + 站内入口（多语言；其余语种由自动翻译补充） */
(function () {
  var L = {
    'en': {
      newyearEntry: '🎆 New Year',
      newyearEntryTitle: 'New Year Countdown',
      newyearEntrySub: '{days} days until {year}',
      newyearEntryGo: 'Open',
      newyearPageTitle: 'Countdown to {year} - Snake Online',
      newyearHeading: 'Hello, {year}',
      newyearSubtitle: 'Say goodbye to {prev} and hello to {year}',
      newyearDaysPrefix: 'Time left:',
      newyearDaysUnit: 'days',
      newyearUnitHour: 'Hours', newyearUnitMinute: 'Minutes', newyearUnitSecond: 'Seconds',
      newyearMilliUnit: 'ms',
      newyearZoneNote: 'Counting down in your language timezone: {zone}',
      newyearNowLabel: 'Local time: {time}',
      newyearArrivedTitle: '🎉 Happy {year}!',
      newyearArrivedSub: 'A new year is here — keep eating the whole board!',
      newyearBackHome: 'Home',
      newyearPlayNow: 'Play now'
    },
    'zh-CN': {
      newyearEntry: '🎆 跨年倒计时',
      newyearEntryTitle: '跨年倒计时',
      newyearEntrySub: '距离 {year} 还有 {days} 天',
      newyearEntryGo: '去看看',
      newyearPageTitle: '迎接 {year} 跨年倒计时 - 联机贪吃蛇',
      newyearHeading: '迎接 {year}',
      newyearSubtitle: '和 {prev} 说再见，向 {year} 出发',
      newyearDaysPrefix: '还剩',
      newyearDaysUnit: '天',
      newyearUnitHour: '时', newyearUnitMinute: '分', newyearUnitSecond: '秒',
      newyearMilliUnit: '毫秒',
      newyearZoneNote: '按当前语言时区倒计时：{zone}',
      newyearNowLabel: '当地时间：{time}',
      newyearArrivedTitle: '🎉 {year} 新年快乐！',
      newyearArrivedSub: '新的一年已经开始啦，继续吃满屏！',
      newyearBackHome: '返回首页',
      newyearPlayNow: '进入游戏'
    },
    'zh-TW': {
      newyearEntry: '🎆 跨年倒數計時',
      newyearEntryTitle: '跨年倒數',
      newyearEntrySub: '距離 {year} 還有 {days} 天',
      newyearEntryGo: '去看看',
      newyearPageTitle: '迎接 {year} 跨年倒數 - 聯機貪吃蛇',
      newyearHeading: '迎接 {year}',
      newyearSubtitle: '和 {prev} 說再見，向 {year} 出發',
      newyearDaysPrefix: '還剩',
      newyearDaysUnit: '天',
      newyearUnitHour: '時', newyearUnitMinute: '分', newyearUnitSecond: '秒',
      newyearMilliUnit: '毫秒',
      newyearZoneNote: '依目前語言時區倒數：{zone}',
      newyearNowLabel: '當地時間：{time}',
      newyearArrivedTitle: '🎉 {year} 新年快樂！',
      newyearArrivedSub: '新的一年已經開始啦，繼續吃滿螢幕！',
      newyearBackHome: '返回首頁',
      newyearPlayNow: '進入遊戲'
    },
    'ja': {
      newyearEntry: '🎆 年越し',
      newyearEntryTitle: '年越しカウントダウン',
      newyearEntrySub: '{year} まであと {days} 日',
      newyearEntryGo: '見てみる',
      newyearPageTitle: '{year} 年越しカウントダウン - Snake Online',
      newyearHeading: '{year} へようこそ',
      newyearSubtitle: '{prev} にさよなら、{year} へ出発',
      newyearDaysPrefix: '残り',
      newyearDaysUnit: '日',
      newyearUnitHour: '時間', newyearUnitMinute: '分', newyearUnitSecond: '秒',
      newyearMilliUnit: 'ミリ秒',
      newyearZoneNote: '現在の言語のタイムゾーンでカウントダウン中：{zone}',
      newyearNowLabel: '現地時間：{time}',
      newyearArrivedTitle: '🎉 {year} あけましておめでとう！',
      newyearArrivedSub: '新しい年が始まりました。いっぱい食べよう！',
      newyearBackHome: 'ホームへ',
      newyearPlayNow: '今すぐプレイ'
    },
    'ko': {
      newyearEntry: '🎆 새해 카운트다운',
      newyearEntryTitle: '새해 카운트다운',
      newyearEntrySub: '{year}년까지 {days}일 남음',
      newyearEntryGo: '보러 가기',
      newyearPageTitle: '{year} 새해 카운트다운 - Snake Online',
      newyearHeading: '{year}년을 맞이하며',
      newyearSubtitle: '{prev}년과 작별하고 {year}년으로 출발',
      newyearDaysPrefix: '남은 시간',
      newyearDaysUnit: '일',
      newyearUnitHour: '시간', newyearUnitMinute: '분', newyearUnitSecond: '초',
      newyearMilliUnit: '밀리초',
      newyearZoneNote: '현재 언어 시간대 기준 카운트다운: {zone}',
      newyearNowLabel: '현지 시간: {time}',
      newyearArrivedTitle: '🎉 {year}년 새해 복 많이 받으세요!',
      newyearArrivedSub: '새해가 시작되었어요. 화면 가득 먹어 보세요!',
      newyearBackHome: '홈으로',
      newyearPlayNow: '지금 플레이'
    },
    'fr': {
      newyearEntry: '🎆 Nouvel An',
      newyearEntryTitle: 'Compte à rebours du Nouvel An',
      newyearEntrySub: 'Plus que {days} jours avant {year}',
      newyearEntryGo: 'Ouvrir',
      newyearPageTitle: 'Compte à rebours pour {year} - Snake Online',
      newyearHeading: 'Bonjour {year}',
      newyearSubtitle: 'Adieu {prev}, bienvenue {year}',
      newyearDaysPrefix: 'Temps restant :',
      newyearDaysUnit: 'jours',
      newyearUnitHour: 'Heures', newyearUnitMinute: 'Minutes', newyearUnitSecond: 'Secondes',
      newyearMilliUnit: 'ms',
      newyearZoneNote: 'Compte à rebours selon le fuseau de votre langue : {zone}',
      newyearNowLabel: 'Heure locale : {time}',
      newyearArrivedTitle: '🎉 Bonne année {year} !',
      newyearArrivedSub: 'Une nouvelle année commence — mange tout le plateau !',
      newyearBackHome: 'Accueil',
      newyearPlayNow: 'Jouer'
    },
    'de': {
      newyearEntry: '🎆 Silvester',
      newyearEntryTitle: 'Silvester-Countdown',
      newyearEntrySub: 'Noch {days} Tage bis {year}',
      newyearEntryGo: 'Öffnen',
      newyearPageTitle: 'Countdown für {year} - Snake Online',
      newyearHeading: 'Hallo {year}',
      newyearSubtitle: 'Tschüss {prev}, hallo {year}',
      newyearDaysPrefix: 'Noch',
      newyearDaysUnit: 'Tage',
      newyearUnitHour: 'Stunden', newyearUnitMinute: 'Minuten', newyearUnitSecond: 'Sekunden',
      newyearMilliUnit: 'Millisekunden',
      newyearZoneNote: 'Countdown in der Zeitzone deiner Sprache: {zone}',
      newyearNowLabel: 'Ortszeit: {time}',
      newyearArrivedTitle: '🎉 Frohes neues Jahr {year}!',
      newyearArrivedSub: 'Ein neues Jahr beginnt – iss das ganze Spielfeld leer!',
      newyearBackHome: 'Startseite',
      newyearPlayNow: 'Jetzt spielen'
    },
    'es': {
      newyearEntry: '🎆 Año Nuevo',
      newyearEntryTitle: 'Cuenta atrás de Año Nuevo',
      newyearEntrySub: 'Faltan {days} días para {year}',
      newyearEntryGo: 'Ver',
      newyearPageTitle: 'Cuenta atrás para {year} - Snake Online',
      newyearHeading: 'Hola, {year}',
      newyearSubtitle: 'Adiós {prev}, hola {year}',
      newyearDaysPrefix: 'Faltan',
      newyearDaysUnit: 'días',
      newyearUnitHour: 'Horas', newyearUnitMinute: 'Minutos', newyearUnitSecond: 'Segundos',
      newyearMilliUnit: 'ms',
      newyearZoneNote: 'Cuenta atrás en la zona horaria de tu idioma: {zone}',
      newyearNowLabel: 'Hora local: {time}',
      newyearArrivedTitle: '🎉 ¡Feliz {year}!',
      newyearArrivedSub: 'Empieza un año nuevo: ¡cómete todo el tablero!',
      newyearBackHome: 'Inicio',
      newyearPlayNow: 'Jugar ahora'
    },
    'pt-BR': {
      newyearEntry: '🎆 Ano Novo',
      newyearEntryTitle: 'Contagem regressiva de Ano Novo',
      newyearEntrySub: 'Faltam {days} dias para {year}',
      newyearEntryGo: 'Abrir',
      newyearPageTitle: 'Contagem regressiva para {year} - Snake Online',
      newyearHeading: 'Olá, {year}',
      newyearSubtitle: 'Adeus {prev}, olá {year}',
      newyearDaysPrefix: 'Faltam',
      newyearDaysUnit: 'dias',
      newyearUnitHour: 'Horas', newyearUnitMinute: 'Minutos', newyearUnitSecond: 'Segundos',
      newyearMilliUnit: 'ms',
      newyearZoneNote: 'Contagem no fuso horário do seu idioma: {zone}',
      newyearNowLabel: 'Hora local: {time}',
      newyearArrivedTitle: '🎉 Feliz {year}!',
      newyearArrivedSub: 'Um novo ano começou — coma o tabuleiro inteiro!',
      newyearBackHome: 'Início',
      newyearPlayNow: 'Jogar agora'
    },
    'pt-PT': {
      newyearEntry: '🎆 Ano Novo',
      newyearEntryTitle: 'Contagem decrescente de Ano Novo',
      newyearEntrySub: 'Faltam {days} dias para {year}',
      newyearEntryGo: 'Abrir',
      newyearPageTitle: 'Contagem decrescente para {year} - Snake Online',
      newyearHeading: 'Olá, {year}',
      newyearSubtitle: 'Adeus {prev}, olá {year}',
      newyearDaysPrefix: 'Faltam',
      newyearDaysUnit: 'dias',
      newyearUnitHour: 'Horas', newyearUnitMinute: 'Minutos', newyearUnitSecond: 'Segundos',
      newyearMilliUnit: 'ms',
      newyearZoneNote: 'Contagem no fuso horário do teu idioma: {zone}',
      newyearNowLabel: 'Hora local: {time}',
      newyearArrivedTitle: '🎉 Feliz {year}!',
      newyearArrivedSub: 'Um novo ano começou — come todo o tabuleiro!',
      newyearBackHome: 'Início',
      newyearPlayNow: 'Jogar agora'
    },
    'ru': {
      newyearEntry: '🎆 Новый год',
      newyearEntryTitle: 'Обратный отсчёт до Нового года',
      newyearEntrySub: 'До {year} осталось {days} дн.',
      newyearEntryGo: 'Открыть',
      newyearPageTitle: 'Обратный отсчёт до {year} - Snake Online',
      newyearHeading: 'Здравствуй, {year}!',
      newyearSubtitle: 'Прощай, {prev}, здравствуй, {year}',
      newyearDaysPrefix: 'Осталось',
      newyearDaysUnit: 'дн.',
      newyearUnitHour: 'Часы', newyearUnitMinute: 'Минуты', newyearUnitSecond: 'Секунды',
      newyearMilliUnit: 'мс',
      newyearZoneNote: 'Отсчёт по часовому поясу вашего языка: {zone}',
      newyearNowLabel: 'Местное время: {time}',
      newyearArrivedTitle: '🎉 С Новым {year} годом!',
      newyearArrivedSub: 'Новый год начался — съешь всё поле!',
      newyearBackHome: 'На главную',
      newyearPlayNow: 'Играть'
    },
    'ar': {
      newyearEntry: '🎆 رأس السنة',
      newyearEntryTitle: 'العد التنازلي للسنة الجديدة',
      newyearEntrySub: 'باقي {days} يومًا حتى {year}',
      newyearEntryGo: 'افتح',
      newyearPageTitle: 'العد التنازلي لعام {year} - Snake Online',
      newyearHeading: 'أهلًا بعام {year}',
      newyearSubtitle: 'وداعًا {prev}، أهلًا {year}',
      newyearDaysPrefix: 'المتبقي',
      newyearDaysUnit: 'يوم',
      newyearUnitHour: 'ساعات', newyearUnitMinute: 'دقائق', newyearUnitSecond: 'ثوانٍ',
      newyearMilliUnit: 'ملي ثانية',
      newyearZoneNote: 'العد التنازلي حسب المنطقة الزمنية للغتك: {zone}',
      newyearNowLabel: 'الوقت المحلي: {time}',
      newyearArrivedTitle: '🎉 سنة جديدة سعيدة {year}!',
      newyearArrivedSub: 'بدأت سنة جديدة — كُل اللوحة كلها!',
      newyearBackHome: 'الرئيسية',
      newyearPlayNow: 'العب الآن'
    },
    'it': {
      newyearEntry: '🎆 Capodanno',
      newyearEntryTitle: 'Countdown di Capodanno',
      newyearEntrySub: 'Mancano {days} giorni al {year}',
      newyearEntryGo: 'Apri',
      newyearPageTitle: 'Countdown per il {year} - Snake Online',
      newyearHeading: 'Ciao, {year}',
      newyearSubtitle: 'Addio {prev}, benvenuto {year}',
      newyearDaysPrefix: 'Mancano',
      newyearDaysUnit: 'giorni',
      newyearUnitHour: 'Ore', newyearUnitMinute: 'Minuti', newyearUnitSecond: 'Secondi',
      newyearMilliUnit: 'ms',
      newyearZoneNote: 'Countdown nel fuso orario della tua lingua: {zone}',
      newyearNowLabel: 'Ora locale: {time}',
      newyearArrivedTitle: '🎉 Felice {year}!',
      newyearArrivedSub: 'Un nuovo anno è iniziato — mangia tutto il campo!',
      newyearBackHome: 'Home',
      newyearPlayNow: 'Gioca ora'
    },
    'nl': {
      newyearEntry: '🎆 Nieuwjaar',
      newyearEntryTitle: 'Nieuwjaars-aftelling',
      newyearEntrySub: 'Nog {days} dagen tot {year}',
      newyearEntryGo: 'Openen',
      newyearPageTitle: 'Aftellen naar {year} - Snake Online',
      newyearHeading: 'Hallo {year}',
      newyearSubtitle: 'Vaarwel {prev}, hallo {year}',
      newyearDaysPrefix: 'Nog',
      newyearDaysUnit: 'dagen',
      newyearUnitHour: 'Uren', newyearUnitMinute: 'Minuten', newyearUnitSecond: 'Seconden',
      newyearMilliUnit: 'ms',
      newyearZoneNote: 'Aftellen in de tijdzone van je taal: {zone}',
      newyearNowLabel: 'Lokale tijd: {time}',
      newyearArrivedTitle: '🎉 Gelukkig {year}!',
      newyearArrivedSub: 'Een nieuw jaar is begonnen — eet het hele bord leeg!',
      newyearBackHome: 'Start',
      newyearPlayNow: 'Speel nu'
    }
  };
  var T = window.TRANSLATIONS || (window.TRANSLATIONS = {});
  for (var code in L) {
    if (!Object.prototype.hasOwnProperty.call(L, code)) continue;
    var d = T[code] || (T[code] = {});
    for (var k in L[code]) d[k] = L[code][k];
  }
  if (window.applyI18n && document.readyState !== 'loading') { try { window.applyI18n(document); } catch (e) {} }
})();
