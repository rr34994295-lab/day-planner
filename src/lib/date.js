// 日期工具：所有日期在程式內都用本地時間的 'YYYY-MM-DD' 字串（key），時間用「當天第幾分鐘」表示。

export const pad = (n) => String(n).padStart(2, '0');
export const WD = ['日', '一', '二', '三', '四', '五', '六'];

export function toKey(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function fromKey(k) {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export const todayKey = (now = new Date()) => toKey(now);

export function addDays(k, n) {
  const d = fromKey(k);
  d.setDate(d.getDate() + n);
  return toKey(d);
}

export const weekday = (k) => fromKey(k).getDay();

/** b 減 a 相差幾天（用 round 避開日光節約時間） */
export function diffDays(a, b) {
  return Math.round((fromKey(b) - fromKey(a)) / 86400000);
}

export function startOfWeek(k, weekStart = 1) {
  const off = (weekday(k) - weekStart + 7) % 7;
  return addDays(k, -off);
}

export const weekKeys = (k, weekStart = 1) => {
  const s = startOfWeek(k, weekStart);
  return Array.from({ length: 7 }, (_, i) => addDays(s, i));
};

export const nowMinutes = (d = new Date()) => d.getHours() * 60 + d.getMinutes();

export function fmtTime(min) {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
}

export function parseHHMM(str) {
  if (!str) return null;
  const [h, m] = str.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}

export function fmtDur(min) {
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  if (!h) return `${m} 分`;
  if (!m) return `${h} 小時`;
  return `${h} 小時 ${m} 分`;
}

export function fmtDateShort(k) {
  const d = fromKey(k);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

export function fmtDateLong(k) {
  const d = fromKey(k);
  return `${d.getMonth() + 1}月${d.getDate()}日 週${WD[d.getDay()]}`;
}

export function relativeDayLabel(k, today) {
  const n = diffDays(today, k);
  if (n === 0) return '今天';
  if (n === 1) return '明天';
  if (n === -1) return '昨天';
  if (n === 2) return '後天';
  return fmtDateLong(k);
}
