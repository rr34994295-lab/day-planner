// 快速新增：把「明天 9:30 跑步 45分鐘」這類一句話拆成日期、時間、時長、重複與標題。
import { addDays, weekday, toKey, fromKey, startOfWeek } from './date.js';

const CN = { 零: 0, 〇: 0, 一: 1, 二: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
const NUM = '(\\d{1,2}|[一二兩三四五六七八九十]{1,3})';
const WDC = { 日: 0, 天: 0, 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6 };
const PERIOD = '(上午|早上|早|中午|下午|晚上|傍晚|凌晨|半夜)?';

export function cnNum(s) {
  if (s == null) return NaN;
  if (/^\d+$/.test(s)) return Number(s);
  if (s === '十') return 10;
  const m = s.match(/^([一二兩三四五六七八九])?十([一二三四五六七八九])?$/);
  if (m) return (m[1] ? CN[m[1]] : 1) * 10 + (m[2] ? CN[m[2]] : 0);
  if (s.length === 1 && s in CN) return CN[s];
  return NaN;
}

function applyPeriod(h, period) {
  if (!period) return h;
  if (['下午', '晚上', '傍晚'].includes(period)) return h < 12 ? h + 12 : h;
  if (period === '中午') return h < 11 ? h + 12 : h;
  if (['凌晨', '半夜'].includes(period)) return h === 12 ? 0 : h;
  if (['上午', '早上', '早'].includes(period)) return h === 12 ? 0 : h;
  return h;
}

// 單一時間點的正規式（不含 g，用在組合）
// 「9點30」「9點半」「九點十五分」；但「9點30分鐘」只吃掉 9點，把 30分鐘 留給時長
const NUMX = `${NUM}(?![\\d一二兩三四五六七八九十])`;
const TIME_SRC =
  `${PERIOD}\\s*(?:(\\d{1,2})[:：](\\d{2})|${NUM}\\s*[點点](?:(半|${NUMX}(?:\\s*分(?!鐘))?(?!\\s*分鐘)))?|(\\d{1,2})(?::(\\d{2}))?\\s*(am|pm|AM|PM))`;

function readTime(m, offset) {
  // offset：這組時間在整個 match 陣列裡的起始 index
  const g = (i) => m[offset + i];
  const period = g(0);
  let h;
  let min = 0;
  if (g(1) != null) {
    h = Number(g(1));
    min = Number(g(2));
  } else if (g(3) != null) {
    h = cnNum(g(3));
    if (g(4) === '半') min = 30;
    else if (g(5) != null) min = cnNum(g(5));
  } else if (g(6) != null) {
    h = Number(g(6));
    min = g(7) ? Number(g(7)) : 0;
    const ap = g(8).toLowerCase();
    if (ap === 'pm' && h < 12) h += 12;
    if (ap === 'am' && h === 12) h = 0;
  }
  if (Number.isNaN(h) || Number.isNaN(min) || h > 24 || min > 59) return null;
  h = applyPeriod(h, period);
  return { min: (h % 24) * 60 + min, period, raw: h };
}
const TIME_GROUPS = 9; // TIME_SRC 裡的捕獲群組數量

const ICONS = [
  [/起床|早起/, '⏰'],
  [/睡覺|睡|午休|小睡/, '😴'],
  [/跑步|慢跑/, '🏃'],
  [/健身|重訓|運動|訓練/, '🏋️'],
  [/瑜伽|冥想|伸展/, '🧘'],
  [/散步|走路/, '🚶'],
  [/騎車|單車|腳踏車/, '🚴'],
  [/游泳/, '🏊'],
  [/醫|看診|牙|吃藥|藥/, '💊'],
  [/早餐|午餐|晚餐|吃飯|宵夜|吃/, '🍽️'],
  [/咖啡/, '☕'],
  [/會議|開會|meeting/i, '💼'],
  [/工作|上班|加班/, '💻'],
  [/電話|打給/, '📞'],
  [/email|寄信|回信|郵件/i, '📧'],
  [/讀書|念書|唸書|學習|上課|複習|考試|作業/, '📚'],
  [/寫|日記|筆記/, '✍️'],
  [/買|購物|超市|採買/, '🛒'],
  [/打掃|整理|清潔/, '🧹'],
  [/洗衣|曬衣/, '🧺'],
  [/洗澡|沖澡/, '🚿'],
  [/煮|做飯|料理/, '🍳'],
  [/通勤|搭車|公車|捷運|開車/, '🚌'],
  [/電影|影集|追劇/, '🎬'],
  [/遊戲|打電動|game/i, '🎮'],
  [/音樂|練琴|吉他|鋼琴/, '🎵'],
  [/朋友|聚餐|約會|聚會/, '🥂'],
  [/生日|派對/, '🎂'],
  [/旅行|出發|機場|飛/, '✈️'],
  [/繳費|帳單|付款|記帳/, '💳'],
  [/喝水/, '💧'],
];

export function guessIcon(title) {
  for (const [re, icon] of ICONS) if (re.test(title)) return icon;
  return null;
}

/**
 * @param {string} text 輸入的一句話
 * @param {string} base 今天的 key
 * @returns {{title:string,date:string|null,start:number|null,duration:number|null,repeat:object|null,icon:string|null}}
 */
export function parseQuick(text, base) {
  let s = ' ' + text + ' ';
  const out = { title: '', date: null, start: null, duration: null, repeat: null, icon: null };
  let tonight = false;
  const take = (re, fn) => {
    const m = s.match(re);
    if (!m) return false;
    if (fn(m) === false) return false;
    s = s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length);
    return true;
  };

  // 1. 重複
  take(/每(?:一)?(?:天|日)/, () => {
    out.repeat = { freq: 'daily', interval: 1 };
  }) ||
    take(/每\s*([2-9]|[二兩三四五六七八九])\s*天/, (m) => {
      out.repeat = { freq: 'daily', interval: cnNum(m[1]) };
    }) ||
    take(/(?:每個?)?(?:平日|工作日)/, () => {
      out.repeat = { freq: 'weekdays' };
    }) ||
    take(/每個?(?:週|周|星期|禮拜)([一二三四五六日天、,，\s]+)/, (m) => {
      const days = [...new Set([...m[1]].filter((c) => c in WDC).map((c) => WDC[c]))];
      if (!days.length) return false;
      out.repeat = { freq: 'weekly', days };
    }) ||
    take(/每個?(?:週|周|星期|禮拜)/, () => {
      out.repeat = { freq: 'weekly', days: [] };
    }) ||
    take(new RegExp(`每個?月\\s*${NUM}\\s*(?:日|號|号)`), (m) => {
      const day = cnNum(m[1]);
      if (!(day >= 1 && day <= 31)) return false;
      out.repeat = { freq: 'monthly' };
      // 下一個這一天
      const b = fromKey(base);
      let d = new Date(b.getFullYear(), b.getMonth(), day);
      if (d.getDate() !== day || toKey(d) < base) d = new Date(b.getFullYear(), b.getMonth() + 1, day);
      out.date = toKey(d);
    }) ||
    take(/每個?月/, () => {
      out.repeat = { freq: 'monthly' };
    });

  // 2. 日期
  take(/大後天/, () => {
    out.date = addDays(base, 3);
  }) ||
    take(/後天/, () => {
      out.date = addDays(base, 2);
    }) ||
    take(/明天|明日/, () => {
      out.date = addDays(base, 1);
    }) ||
    take(/今天|今日|今晚/, (m) => {
      out.date = base;
      tonight = m[0] === '今晚';
    }) ||
    take(new RegExp(`${NUM}\\s*天後`), (m) => {
      const n = cnNum(m[1]);
      if (Number.isNaN(n)) return false;
      out.date = addDays(base, n);
    }) ||
    take(/(下+)個?(?:週|周|星期|禮拜)([一二三四五六日天])/, (m) => {
      const weeks = m[1].length;
      const wd = WDC[m[2]];
      out.date = addDays(startOfWeek(base, 1), 7 * weeks + ((wd + 6) % 7));
    }) ||
    take(/(?:這|本)?(?:週|周|星期|禮拜)([一二三四五六日天])/, (m) => {
      const wd = WDC[m[1]];
      out.date = addDays(base, (wd - weekday(base) + 7) % 7);
      if (out.repeat && out.repeat.freq === 'weekly' && !out.repeat.days.length) out.repeat.days = [wd];
    }) ||
    take(/(\d{1,2})\s*(?:\/|月)\s*(\d{1,2})\s*(?:日|號|号)?/, (m) => {
      const mo = Number(m[1]);
      const d = Number(m[2]);
      if (mo < 1 || mo > 12 || d < 1 || d > 31) return false;
      const b = fromKey(base);
      let dt = new Date(b.getFullYear(), mo - 1, d);
      if (dt.getMonth() !== mo - 1) return false;
      if (toKey(dt) < base) dt = new Date(b.getFullYear() + 1, mo - 1, d);
      out.date = toKey(dt);
    });

  // 3. 時間範圍「9:00-10:30」「下午2點到4點」
  const RANGE = new RegExp(`${TIME_SRC}\\s*(?:-|~|～|－|到|至)\\s*${TIME_SRC}`);
  const gotRange = take(RANGE, (m) => {
    const a = readTime(m, 1);
    const b = readTime(m, 1 + TIME_GROUPS);
    if (!a || !b) return false;
    let end = b.min;
    // 第二個時間沒寫上午/下午時，沿用第一個的
    if (!m[1 + TIME_GROUPS] && a.period && b.raw < 12) end = applyPeriod(b.raw, a.period) * 60 + (b.min % 60);
    if (end <= a.min) end += 12 * 60;
    if (end <= a.min) end += 12 * 60;
    out.start = a.min;
    out.duration = end - a.min;
  });

  // 4. 單一時間
  if (!gotRange) {
    take(new RegExp(TIME_SRC), (m) => {
      const t = readTime(m, 1);
      if (!t) return false;
      out.start = t.min;
    });
  }

  if (tonight && out.start != null && out.start < 12 * 60) out.start += 12 * 60;

  // 5. 時長
  if (out.duration == null) {
    take(new RegExp(`${NUM}\\s*個半\\s*(?:小時|鐘頭)`), (m) => {
      out.duration = cnNum(m[1]) * 60 + 30;
    }) ||
      take(/半\s*(?:個)?\s*(?:小時|鐘頭)/, () => {
        out.duration = 30;
      }) ||
      take(
        new RegExp(`(\\d+(?:\\.\\d+)?|[一二兩三四五六七八九十]{1,3})\\s*個?\\s*(?:小時|鐘頭|hrs?|h)(?:\\s*${NUM}\\s*分(?:鐘)?)?`, 'i'),
        (m) => {
          const h = /\d/.test(m[1]) ? Number(m[1]) : cnNum(m[1]);
          const extra = m[2] ? cnNum(m[2]) : 0;
          if (Number.isNaN(h)) return false;
          out.duration = Math.round(h * 60 + extra);
        },
      ) ||
      take(/(\d{1,3}|[一二兩三四五六七八九十]{1,3})\s*(?:分鐘|分|mins?|m)(?![a-z])/i, (m) => {
        const n = cnNum(m[1]);
        if (Number.isNaN(n) || n <= 0) return false;
        out.duration = n;
      });
  }

  out.title = s.replace(/\s+/g, ' ').replace(/^[\s,，、]+|[\s,，、]+$/g, '').trim();
  out.icon = guessIcon(out.title);
  if (out.repeat && !out.date) out.date = base;
  if (out.repeat && out.repeat.freq === 'weekly' && !out.repeat.days.length) out.repeat.days = [weekday(out.date)];
  if (out.repeat && out.repeat.freq === 'weekly' && out.repeat.days.length && !out.repeat.days.includes(weekday(out.date))) {
    // 起始日挪到第一個符合的日子
    let d = out.date;
    for (let i = 0; i < 7 && !out.repeat.days.includes(weekday(d)); i++) d = addDays(d, 1);
    out.date = d;
  }
  return out;
}
