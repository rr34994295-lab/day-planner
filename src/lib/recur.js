// 重複規則與「某天有哪些任務」的計算。
import { diffDays, weekday, fromKey, WD } from './date.js';

/**
 * repeat 結構：
 *  { freq: 'daily', interval: 1 }
 *  { freq: 'weekdays' }                 週一到週五
 *  { freq: 'weekly', days: [1,3,5] }    每週指定星期
 *  { freq: 'monthly' }                  每月與起始日同一天（該月沒有這天就略過）
 *  可選 until: 'YYYY-MM-DD'（含）
 * task.skips: 被略過的日期 key 陣列
 */
export function occursOn(t, k) {
  if (!t.date) return false;
  const r = t.repeat;
  if (!r) return t.date === k;
  if (k < t.date) return false;
  if (r.until && k > r.until) return false;
  if (t.skips && t.skips.includes(k)) return false;
  switch (r.freq) {
    case 'daily':
      return diffDays(t.date, k) % (r.interval || 1) === 0;
    case 'weekdays': {
      const w = weekday(k);
      return w >= 1 && w <= 5;
    }
    case 'weekly': {
      const days = r.days && r.days.length ? r.days : [weekday(t.date)];
      return days.includes(weekday(k));
    }
    case 'monthly':
      return fromKey(k).getDate() === fromKey(t.date).getDate();
    default:
      return false;
  }
}

export const isDone = (t, k) => (t.repeat ? !!(t.completions && t.completions[k]) : !!t.done);

export function isSubDone(t, k, subId) {
  if (t.repeat) return !!(t.subDone && t.subDone[k] && t.subDone[k].includes(subId));
  const s = t.subtasks.find((x) => x.id === subId);
  return !!(s && s.done);
}

/** 某天的所有任務實例，依開始時間排序（未排時間的在前） */
export function occurrencesOn(tasks, k) {
  return tasks
    .filter((t) => occursOn(t, k))
    .map((t) => ({ task: t, key: k, done: isDone(t, k) }))
    .sort((a, b) => (a.task.start ?? -1) - (b.task.start ?? -1) || a.task.title.localeCompare(b.task.title));
}

export function describeRepeat(r) {
  if (!r) return '不重複';
  let s;
  switch (r.freq) {
    case 'daily':
      s = (r.interval || 1) === 1 ? '每天' : `每 ${r.interval} 天`;
      break;
    case 'weekdays':
      s = '平日（一到五）';
      break;
    case 'weekly':
      s = r.days && r.days.length ? '每週' + [...r.days].sort(sortMonFirst).map((d) => WD[d]).join('、') : '每週';
      break;
    case 'monthly':
      s = '每月';
      break;
    default:
      s = '重複';
  }
  return r.until ? `${s}，到 ${r.until}` : s;
}

export const sortMonFirst = (a, b) => ((a + 6) % 7) - ((b + 6) % 7);
