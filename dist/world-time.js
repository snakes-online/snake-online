/* 联机贪吃蛇 · 语言时区小工具
 * 不同界面语言使用不同时区：跨年倒计时和节日主题都按「当前语言对应时区」的日历时间计算。
 * 暴露 window.SnakeTime：lang / tzForLang / partsInTz / civilDate / newYearInfo / formatNow / zoneLabel
 */
(function (global) {
  'use strict';

  var LANG_TZ = {
    'en': 'America/New_York',
    'en-GB': 'Europe/London',
    'uk': 'Europe/Kyiv',
    'cs': 'Europe/Prague',
    'zh-CN': 'Asia/Shanghai',
    'zh-TW': 'Asia/Taipei',
    'hu': 'Europe/Budapest',
    'es': 'Europe/Madrid',
    'fa': 'Asia/Tehran',
    'fr': 'Europe/Paris',
    'de': 'Europe/Berlin',
    'pl': 'Europe/Warsaw',
    'id': 'Asia/Jakarta',
    'fi': 'Europe/Helsinki',
    'ml': 'Asia/Kolkata',
    'ja': 'Asia/Tokyo',
    'nl': 'Europe/Amsterdam',
    'it': 'Europe/Rome',
    'ru': 'Europe/Moscow',
    'pt-PT': 'Europe/Lisbon',
    'pt-BR': 'America/Sao_Paulo',
    'eo': 'Europe/Berlin',
    'ko': 'Asia/Seoul',
    'ar': 'Asia/Riyadh',
    'vi': 'Asia/Ho_Chi_Minh',
    'da': 'Europe/Copenhagen',
    'el': 'Europe/Athens',
    'tr': 'Europe/Istanbul',
    'no': 'Europe/Oslo',
    'ro': 'Europe/Bucharest',
    'ka': 'Asia/Tbilisi',
    'af': 'Africa/Johannesburg',
    'sq': 'Europe/Tirane',
    'am': 'Africa/Addis_Ababa',
    'az': 'Asia/Baku',
    'be': 'Europe/Minsk',
    'bn': 'Asia/Dhaka',
    'bs': 'Europe/Sarajevo',
    'bg': 'Europe/Sofia',
    'ca': 'Europe/Andorra',
    'cy': 'Europe/London',
    'et': 'Europe/Tallinn',
    'eu': 'Europe/Madrid',
    'ga': 'Europe/Dublin',
    'gl': 'Europe/Madrid',
    'hr': 'Europe/Zagreb',
    'is': 'Atlantic/Reykjavik',
    'he': 'Asia/Jerusalem',
    'hi': 'Asia/Kolkata',
    'hy': 'Asia/Yerevan',
    'km': 'Asia/Phnom_Penh',
    'kk': 'Asia/Almaty',
    'ky': 'Asia/Bishkek',
    'lo': 'Asia/Vientiane',
    'lt': 'Europe/Vilnius',
    'lv': 'Europe/Riga',
    'mk': 'Europe/Skopje',
    'mt': 'Europe/Malta',
    'mn': 'Asia/Ulaanbaatar',
    'my': 'Asia/Yangon',
    'ne': 'Asia/Kathmandu',
    'nb': 'Europe/Oslo',
    'nn': 'Europe/Oslo',
    'uz': 'Asia/Tashkent',
    'pa': 'Asia/Kolkata',
    'sr': 'Europe/Belgrade',
    'si': 'Asia/Colombo',
    'sk': 'Europe/Bratislava',
    'sl': 'Europe/Ljubljana',
    'sv': 'Europe/Stockholm',
    'sw': 'Africa/Nairobi',
    'ta': 'Asia/Kolkata',
    'te': 'Asia/Kolkata',
    'th': 'Asia/Bangkok',
    'ur': 'Asia/Karachi'
  };

  // 语言主代码兜底（例如 en-US、zh、pt 等浏览器变体）
  var PRIMARY_TZ = {
    en: 'America/New_York', zh: 'Asia/Shanghai', pt: 'Europe/Lisbon', no: 'Europe/Oslo',
    nb: 'Europe/Oslo', nn: 'Europe/Oslo'
  };

  function currentLang() {
    var l = '';
    try { if (typeof global.getLang === 'function') l = global.getLang(); } catch (e) {}
    if (!l) {
      try { l = document.documentElement.lang; } catch (e2) {}
    }
    if (!l) {
      try { l = navigator.language || navigator.userLanguage || 'en'; } catch (e3) { l = 'en'; }
    }
    return String(l || 'en');
  }

  function localTz() {
    try {
      var tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (tz) return tz;
    } catch (e) {}
    return 'UTC';
  }

  function tzForLang(lang) {
    var raw = String(lang || currentLang());
    var low = raw.toLowerCase();
    for (var code in LANG_TZ) {
      if (Object.prototype.hasOwnProperty.call(LANG_TZ, code) && code.toLowerCase() === low) return LANG_TZ[code];
    }
    var prim = low.split('-')[0];
    for (var code2 in LANG_TZ) {
      if (Object.prototype.hasOwnProperty.call(LANG_TZ, code2) && code2.toLowerCase() === prim) return LANG_TZ[code2];
    }
    if (PRIMARY_TZ[prim]) return PRIMARY_TZ[prim];
    return localTz();
  }

  var fmtCache = {};
  function getPartsFormatter(tz) {
    if (!fmtCache[tz]) {
      fmtCache[tz] = new Intl.DateTimeFormat('en-US', {
        timeZone: tz, hourCycle: 'h23',
        year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', second: '2-digit'
      });
    }
    return fmtCache[tz];
  }

  function partsInTz(date, tz) {
    var d = date ? new Date(date) : new Date();
    var out = { year: 0, month: 0, day: 0, hour: 0, minute: 0, second: 0 };
    try {
      var arr = getPartsFormatter(tz || localTz()).formatToParts(d);
      for (var i = 0; i < arr.length; i++) {
        var t = arr[i].type, v = arr[i].value;
        if (t === 'year') out.year = parseInt(v, 10);
        else if (t === 'month') out.month = parseInt(v, 10);
        else if (t === 'day') out.day = parseInt(v, 10);
        else if (t === 'hour') out.hour = parseInt(v, 10);
        else if (t === 'minute') out.minute = parseInt(v, 10);
        else if (t === 'second') out.second = parseInt(v, 10);
      }
    } catch (e) {
      out.year = d.getFullYear(); out.month = d.getMonth() + 1; out.day = d.getDate();
      out.hour = d.getHours(); out.minute = d.getMinutes(); out.second = d.getSeconds();
    }
    return out;
  }

  function civilDate(date, tzOrLang) {
    var tz = (tzOrLang && String(tzOrLang).indexOf('/') >= 0) ? tzOrLang : tzForLang(tzOrLang || currentLang());
    var p = partsInTz(date, tz);
    // 用本地 Date 构造一个只代表“当地日历日期”的对象，方便做日期差、星期计算
    return new Date(p.year, p.month - 1, p.day);
  }

  function tzOffsetMs(ts, tz) {
    var d = new Date(ts);
    var p = partsInTz(d, tz);
    var asUTC = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    var actual = Math.floor(ts / 1000) * 1000;
    return asUTC - actual;
  }

  // 某时区的当地日期时间 → UTC 时间戳
  function zonedTimeToTs(year, month, day, hour, minute, second, tz) {
    var guess = Date.UTC(year, month - 1, day, hour || 0, minute || 0, second || 0);
    var off1 = tzOffsetMs(guess, tz);
    var t1 = guess - off1;
    var off2 = tzOffsetMs(t1, tz);
    if (off2 !== off1) t1 = guess - off2;
    return t1;
  }

  function newYearTs(year, tz) {
    return zonedTimeToTs(year, 1, 1, 0, 0, 0, tz);
  }

  function newYearInfo(now, lang, tzOverride) {
    now = now ? new Date(now) : new Date();
    var usedLang = lang || currentLang();
    var tz = (tzOverride && String(tzOverride).indexOf('/') >= 0) ? String(tzOverride) : tzForLang(usedLang);
    var p = partsInTz(now, tz);
    var y = p.year;
    var thisTarget = newYearTs(y, tz);
    var targetYear, targetTs, arrived = false;
    if (now.getTime() < thisTarget) {
      targetYear = y; targetTs = thisTarget;
    } else if (p.month === 1 && p.day === 1) {
      targetYear = y; targetTs = thisTarget; arrived = true;
    } else {
      targetYear = y + 1; targetTs = newYearTs(y + 1, tz);
    }
    // 每年 12 月 25 日（当前语言时区）开始显示入口，新年到来 30 分钟后隐藏
    var visible = (p.month === 12 && p.day >= 25) ||
      (p.month === 1 && p.day === 1 && p.hour === 0 && p.minute < 30);
    return {
      lang: usedLang, tz: tz, now: now, parts: p,
      targetYear: targetYear, targetTs: targetTs,
      arrived: arrived, visible: visible
    };
  }

  function formatLocale(lang) {
    var l = String(lang || currentLang()).replace('_', '-');
    // Intl 对部分冷门代码可能不认，统一兜底
    try {
      new Intl.DateTimeFormat(l);
      return l;
    } catch (e) {
      return undefined;
    }
  }

  function formatNow(ts, lang, tz) {
    var d = new Date(ts || Date.now());
    try {
      return new Intl.DateTimeFormat(formatLocale(lang), {
        timeZone: tz || tzForLang(lang),
        year: 'numeric', month: 'short', day: 'numeric', weekday: 'short',
        hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
      }).format(d);
    } catch (e) {
      return d.toLocaleString();
    }
  }

  function zoneOffsetLabel(tz, ts) {
    try {
      var parts = new Intl.DateTimeFormat('en-US', {
        timeZone: tz, timeZoneName: 'shortOffset'
      }).formatToParts(new Date(ts || Date.now()));
      for (var i = 0; i < parts.length; i++) {
        if (parts[i].type === 'timeZoneName') return parts[i].value.replace('GMT', 'UTC');
      }
    } catch (e) {}
    try {
      var parts2 = new Intl.DateTimeFormat('en-US', {
        timeZone: tz, timeZoneName: 'short'
      }).formatToParts(new Date(ts || Date.now()));
      for (var j = 0; j < parts2.length; j++) {
        if (parts2[j].type === 'timeZoneName') return parts2[j].value;
      }
    } catch (e2) {}
    return '';
  }

  function zoneLabel(tz, ts) {
    var city = String(tz || '').split('/').pop().replace(/_/g, ' ');
    var off = zoneOffsetLabel(tz, ts);
    return city + (off ? ' (' + off + ')' : '');
  }

  global.SnakeTime = {
    LANG_TZ: LANG_TZ,
    lang: currentLang,
    tzForLang: tzForLang,
    partsInTz: partsInTz,
    civilDate: civilDate,
    zonedTimeToTs: zonedTimeToTs,
    newYearTs: newYearTs,
    newYearInfo: newYearInfo,
    formatNow: formatNow,
    zoneLabel: zoneLabel
  };
})(window);
