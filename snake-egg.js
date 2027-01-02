'use strict';
/*
 * 小蛇彩蛋：输入正串进入“违反贪吃蛇法则”状态，之后说什么都回 100 遍报警；
 * 输入倒序串恢复正常。
 *
 * 文案按界面语言本地化，报警电话按该语言对应地区填写（例如 en → 911、en-GB → 999、zh-CN → 110）。
 */

const ON_TEXT = 'QwErTy1234567890!@#$%^&*()[]{}/.,"\'SnakeOnline!NQZ6n6q6q6z';
const OFF_TEXT = ON_TEXT.split('').reverse().join('');

// n: 当地报警/紧急电话；w: 报警文案（{n} 会被替换成号码）；ok: 恢复正常的提示
const T = {
  'en':       { n: '911', w: 'Serious violation of Snake Law. Calling {n} now.', ok: 'Back to normal.' },
  'en-GB':    { n: '999', w: 'Serious violation of Snake Law. Calling {n} now.', ok: 'Back to normal.' },
  'uk':       { n: '102', w: 'Серйозне порушення Закону змій. Викликаю поліцію за номером {n}.', ok: 'Звичайний режим відновлено.' },
  'cs':       { n: '158', w: 'Vážné porušení Zákona hadů. Volám policii na {n}.', ok: 'Normální režim obnoven.' },
  'zh-CN':    { n: '110', w: '严重违反贪吃蛇法则，即将{n}报警。', ok: '已恢复正常。' },
  'zh-TW':    { n: '110', w: '嚴重違反貪吃蛇法則，即將{n}報警。', ok: '已恢復正常。' },
  'hu':       { n: '107', w: 'A Kígyó Törvény súlyos megsértése. Hívom a rendőrséget: {n}.', ok: 'A normál állapot visszaállt.' },
  'es':       { n: '112', w: 'Grave infracción de la Ley de la Serpiente. Llamando al {n}.', ok: 'Todo vuelve a la normalidad.' },
  'fa':       { n: '110', w: 'نقض جدی قانون مار. در حال تماس با {n}.', ok: 'به حالت عادی برگشت.' },
  'fr':       { n: '17', w: 'Infraction grave à la Loi du Serpent. Appel à la police au {n}.', ok: 'Retour à la normale.' },
  'de':       { n: '110', w: 'Schwerer Verstoß gegen das Schlangengesetz. Rufe die Polizei unter {n}.', ok: 'Alles wieder normal.' },
  'pl':       { n: '997', w: 'Poważne naruszenie Prawa Węża. Dzwonię na policję pod {n}.', ok: 'Wszystko wróciło do normy.' },
  'id':       { n: '110', w: 'Pelanggaran berat Hukum Ular. Segera menghubungi polisi di {n}.', ok: 'Kembali normal.' },
  'fi':       { n: '112', w: 'Vakava Käärmelain rikkomus. Soitan poliisille numeroon {n}.', ok: 'Normaali tila palautettu.' },
  'ml':       { n: '112', w: 'പാമ്പ് നിയമത്തിന്റെ ഗുരുതരമായ ലംഘനം. ഇപ്പോൾ {n}-ൽ വിളിക്കുന്നു.', ok: 'സാധാരണ നിലയിലേക്ക് മടങ്ങി.' },
  'ja':       { n: '110', w: '蛇法に重大な違反。まもなく{n}番通報します。', ok: '正常に戻りました。' },
  'nl':       { n: '112', w: 'Ernstige schending van de Slangenwet. Ik bel de politie op {n}.', ok: 'Alles is weer normaal.' },
  'it':       { n: '112', w: 'Grave violazione della Legge del Serpente. Chiamo la polizia al {n}.', ok: 'Tornato alla normalità.' },
  'ru':       { n: '102', w: 'Серьёзное нарушение Закона змей. Вызываю полицию по номеру {n}.', ok: 'Всё снова в норме.' },
  'pt-PT':    { n: '112', w: 'Violação grave da Lei da Serpente. A ligar para a polícia: {n}.', ok: 'Tudo voltou ao normal.' },
  'pt-BR':    { n: '190', w: 'Violação grave da Lei da Serpente. Chamando a polícia no {n}.', ok: 'Tudo voltou ao normal.' },
  'eo':       { n: '112', w: 'Grava malobservo de la Serpenta Leĝo. Vokas la policon je {n}.', ok: 'Ĉio denove normalas.' },
  'ko':       { n: '112', w: '뱀 법칙을 심각하게 위반했습니다. 곧 {n}에 신고합니다.', ok: '정상으로 돌아왔습니다.' },
  'ar':       { n: '999', w: 'انتهاك خطير لقانون الثعابين. سيتم الاتصال بالشرطة على {n}.', ok: 'عاد الوضع إلى طبيعته.' },
  'vi':       { n: '113', w: 'Vi phạm nghiêm trọng Luật Rắn. Chuẩn bị gọi cảnh sát {n}.', ok: 'Đã trở lại bình thường.' },
  'da':       { n: '112', w: 'Alvorlig overtrædelse af Slangeloven. Ringer politiet på {n}.', ok: 'Alt er normalt igen.' },
  'el':       { n: '100', w: 'Σοβαρή παραβίαση του Νόμου των Φιδιών. Καλώ την αστυνομία στο {n}.', ok: 'Όλα επέστρεψαν στο κανονικό.' },
  'tr':       { n: '112', w: 'Yılan Kanunu\'nun ciddi ihlali. Polisi arıyorum: {n}.', ok: 'Her şey normale döndü.' },
  'no':       { n: '112', w: 'Alvorlig brudd på Slangeloven. Ringer politiet på {n}.', ok: 'Alt er normalt igjen.' },
  'ro':       { n: '112', w: 'Încălcare gravă a Legii Șarpelui. Sun la poliție la {n}.', ok: 'Totul a revenit la normal.' },
  'ka':       { n: '112', w: 'გველის კანონის სერიოზული დარღვევა. ვურეკავ პოლიციას {n}-ზე.', ok: 'ყველაფერი ნორმალურად დაბრუნდა.' },
  'af':       { n: '10111', w: 'Ernstige oortreding van die Slangwet. Bel tans die polisie op {n}.', ok: 'Alles is weer normaal.' },
  'sq':       { n: '129', w: 'Shkelje e rëndë e Ligjit të Gjarprit. Po telefonoj policinë në {n}.', ok: 'Gjithçka u kthye në normalitet.' },
  'am':       { n: '991', w: 'የእባብ ሕግ ከባድ ጥሰት። አሁን ፖሊስን በ {n} እደውላለሁ።', ok: 'ወደ መደበኛ ሁኔታ ተመልሷል።' },
  'az':       { n: '102', w: 'İlan Qanununun ciddi pozuntusu. Polisə {n} nömrəsinə zəng edirəm.', ok: 'Hər şey normala qayıtdı.' },
  'be':       { n: '102', w: 'Сур\'ёзнае парушэнне Закона змей. Выклікаю паліцыю па {n}.', ok: 'Усё зноў у норме.' },
  'bn':       { n: '999', w: 'সাপের আইনের গুরুতর লঙ্ঘন। এখন পুলিশকে {n}-এ কল করছি।', ok: 'সবকিছু আবার স্বাভাবিক।' },
  'bs':       { n: '122', w: 'Teško kršenje Zakona zmija. Pozivam policiju na {n}.', ok: 'Sve je ponovo normalno.' },
  'bg':       { n: '112', w: 'Сериозно нарушение на Закона на змиите. Звъня на полицията на {n}.', ok: 'Всичко отново е нормално.' },
  'ca':       { n: '112', w: 'Infracció greu de la Llei de la Serp. Trucant a la policia al {n}.', ok: 'Tot ha tornat a la normalitat.' },
  'cy':       { n: '999', w: 'Toriad difrifol o Gyfraith y Neidr. Yn galw\'r heddlu ar {n}.', ok: 'Popeth yn ôl i normal.' },
  'et':       { n: '112', w: 'Raske Madude seaduse rikkumine. Helistan politseile numbril {n}.', ok: 'Kõik on jälle normaalne.' },
  'eu':       { n: '112', w: 'Sugearen Legearen urraketa larria. Poliziari deitzen {n} zenbakira.', ok: 'Dena normaltasunera itzuli da.' },
  'ga':       { n: '999', w: 'Sárú tromchúiseach ar Dhlí na Nathair. Ag glaodh ar na póilíní ag {n}.', ok: 'Gach rud ar ais go normálta.' },
  'gl':       { n: '112', w: 'Infracción grave da Lei da Serpe. Chamando á policía no {n}.', ok: 'Todo volveu á normalidade.' },
  'hr':       { n: '192', w: 'Teško kršenje Zakona zmija. Zovem policiju na {n}.', ok: 'Sve je opet normalno.' },
  'is':       { n: '112', w: 'Alvarlegt brot á Ormalögunum. Hringi í lögregluna í {n}.', ok: 'Allt er komið í eðlilegt horf.' },
  'he':       { n: '100', w: 'הפרה חמורה של חוק הנחשים. מתקשר למשטרה ב-{n}.', ok: 'הכול חזר למצב רגיל.' },
  'hi':       { n: '112', w: 'साँप कानून का गंभीर उल्लंघन। अभी पुलिस को {n} पर कॉल कर रहा हूँ।', ok: 'सब कुछ सामान्य हो गया है।' },
  'hy':       { n: '102', w: 'Օձերի օրենքի լուրջ խախտում։ Ոստիկանություն եմ զանգահարում {n} համարով։', ok: 'Ամեն ինչ վերադարձել է բնականոն հունի։' },
  'km':       { n: '117', w: 'ការបំពានធ្ងន់ធ្ងរលើច្បាប់ពស់។ ខ្ញុំកំពុងទូរស័ព្ទទៅប៉ូលិសលេខ {n}។', ok: 'អ្វីៗបានត្រឡប់ទៅធម្មតាវិញ។' },
  'kk':       { n: '102', w: 'Жылан заңының ауыр бұзылуы. Полицияға {n} нөміріне қоңырау шалып жатырмын.', ok: 'Бәрі қалыпты жағдайға оралды.' },
  'ky':       { n: '102', w: 'Жылан мыйзамынын олуттуу бузулушу. Полицияга {n} номерине чалып жатам.', ok: 'Баары калыбына келди.' },
  'lo':       { n: '1191', w: 'ການລະເມີດກົດໝາຍງູຢ່າງຮ້າຍແຮງ. ກຳລັງໂທຫາຕຳຫຼວດເລກ {n}.', ok: 'ທຸກຢ່າງກັບສູ່ປົກກະຕິແລ້ວ.' },
  'lt':       { n: '112', w: 'Rimtas Gyvačių įstatymo pažeidimas. Skambinu policijai numeriu {n}.', ok: 'Viskas vėl normaliai.' },
  'lv':       { n: '112', w: 'Nopietns Čūsku likuma pārkāpums. Zvanu policijai uz {n}.', ok: 'Viss atkal ir normāli.' },
  'mk':       { n: '192', w: 'Тешко кршење на Законот за змии. Ѕвонам на полицијата на {n}.', ok: 'Сè е повторно нормално.' },
  'mt':       { n: '112', w: 'Ksur serju tal-Liġi tas-Sriep. Qed inċempel il-pulizija fuq {n}.', ok: 'Kollox reġa\' lura għan-normal.' },
  'mn':       { n: '102', w: 'Могойн хуулийг ноцтой зөрчсөн байна. Цагдаад {n} руу залгаж байна.', ok: 'Бүх зүйл хэвийн боллоо.' },
  'my':       { n: '199', w: 'မြွေဥပဒေကို ပြင်းထန်စွာ ချိုးဖောက်ထားသည်။ ရဲကို {n} သို့ ဖုန်းခေါ်နေသည်။', ok: 'အားလုံး ပုံမှန်ပြန်ဖြစ်သွားပြီ။' },
  'ne':       { n: '100', w: 'सर्प कानूनको गम्भीर उल्लङ्घन। अहिले प्रहरीलाई {n} मा फोन गर्दैछु।', ok: 'सबै कुरा सामान्य अवस्थामा फर्कियो।' },
  'nb':       { n: '112', w: 'Alvorlig brudd på Slangeloven. Ringer politiet på {n}.', ok: 'Alt er normalt igjen.' },
  'nn':       { n: '112', w: 'Alvorleg brot på Slangelova. Ringjer politiet på {n}.', ok: 'Alt er normalt att.' },
  'uz':       { n: '102', w: 'Ilon qonunining jiddiy buzilishi. Politsiyaga {n} raqamiga qo\'ng\'iroq qilyapman.', ok: 'Hammasi normal holatga qaytdi.' },
  'pa':       { n: '112', w: 'ਸੱਪ ਕਾਨੂੰਨ ਦੀ ਗੰਭੀਰ ਉਲੰਘਣਾ। ਹੁਣੇ ਪੁਲਿਸ ਨੂੰ {n} \'ਤੇ ਕਾਲ ਕਰ ਰਿਹਾ ਹਾਂ।', ok: 'ਸਭ ਕੁਝ ਦੁਬਾਰਾ ਆਮ ਹੋ ਗਿਆ।' },
  'sr':       { n: '192', w: 'Тешко кршење Закона о змијама. Зовем полицију на {n}.', ok: 'Све је поново нормално.' },
  'si':       { n: '119', w: 'නාග නීතිය බරපතල ලෙස උල්ලංඝනය කිරීමකි. දැන් පොලිසිය {n} අමතමි.', ok: 'සියල්ල නැවත සාමාන්‍ය තත්ත්වයට පත්විය.' },
  'sk':       { n: '158', w: 'Vážne porušenie Zákona hadov. Volám políciu na {n}.', ok: 'Všetko je opäť v normále.' },
  'sl':       { n: '113', w: 'Huda kršitev Kačjega zakona. Kličem policijo na {n}.', ok: 'Vse je spet normalno.' },
  'sv':       { n: '112', w: 'Allvarligt brott mot Ormlagen. Ringer polisen på {n}.', ok: 'Allt är normalt igen.' },
  'sw':       { n: '999', w: 'Ukiukaji mkubwa wa Sheria ya Nyoka. Ninapiga polisi {n}.', ok: 'Kila kitu kimerudi kuwa kawaida.' },
  'ta':       { n: '112', w: 'பாம்பு சட்டத்தின் தீவிர மீறல். காவல்துறையை {n}-ல் அழைக்கிறேன்.', ok: 'அனைத்தும் மீண்டும் இயல்பானது.' },
  'te':       { n: '112', w: 'పాముల చట్టం తీవ్ర ఉల్లంఘన. పోలీసులను {n}కి కాల్ చేస్తున్నాను.', ok: 'అంతా మళ్లీ సాధారణ స్థితికి వచ్చింది.' },
  'th':       { n: '191', w: 'ฝ่าฝืนกฎหมายงูอย่างร้ายแรง กำลังแจ้งตำรวจที่ {n}', ok: 'กลับสู่ปกติแล้ว' },
  'ur':       { n: '15', w: 'سانپ قانون کی سنگین خلاف ورزی۔ پولیس کو {n} پر کال کر رہا ہوں۔', ok: 'سب کچھ دوبارہ معمول پر آ گیا ہے۔' }
};

const BY_LOWER = {};
for (const k of Object.keys(T)) BY_LOWER[k.toLowerCase()] = k;

function pick(lang) {
  let l = String(lang || '').trim().replace(/_/g, '-');
  if (!l) return T['zh-CN'];
  const exact = BY_LOWER[l.toLowerCase()];
  if (exact) return T[exact];
  const base = l.split('-')[0].toLowerCase();
  if (base === 'zh') return /tw|hk|mo/i.test(l) ? T['zh-TW'] : T['zh-CN'];
  if (base === 'pt') return /br/i.test(l) ? T['pt-BR'] : T['pt-PT'];
  if (base === 'en') return /gb|uk/i.test(l) ? T['en-GB'] : T['en'];
  if (base === 'nb' || base === 'nn' || base === 'no') return T[base] || T.no;
  if (BY_LOWER[base]) return T[BY_LOWER[base]];
  return T.en;
}

function isOn(text) { return String(text || '').trim() === ON_TEXT; }
function isOff(text) { return String(text || '').trim() === OFF_TEXT; }

function warn(lang) {
  const e = pick(lang);
  const line = e.w.split('{n}').join(e.n);
  const out = [];
  for (let i = 0; i < 100; i++) out.push(line);
  return out.join('\n');
}

function restored(lang) {
  return pick(lang).ok;
}

module.exports = { ON_TEXT, OFF_TEXT, isOn, isOff, warn, restored, __T: T };
