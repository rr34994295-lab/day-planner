// 提醒：App 開著（或剛切到背景不久）時，每 20 秒檢查一次要不要跳通知。
// 網頁 App 沒辦法在完全關閉時排程通知；要絕對可靠的提醒請用「匯出到行事曆」。
import { occurrencesOn } from './recur.js';
import { addDays, fmtTime, nowMinutes, todayKey } from './date.js';

const FIRED_KEY = 'dayplanner.fired';

export const notifySupported = () => typeof window !== 'undefined' && 'Notification' in window;
export const notifyPermission = () => (notifySupported() ? Notification.permission : 'unsupported');

export async function requestNotify() {
  if (!notifySupported()) return 'unsupported';
  return Notification.requestPermission();
}

export async function showNotification(title, body, tag) {
  if (notifyPermission() !== 'granted') return false;
  const opts = { body, tag, icon: './icons/icon-192.png', badge: './icons/icon-192.png' };
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        await reg.showNotification(title, opts);
        return true;
      }
    }
    new Notification(title, opts); // Android Chrome 不支援這個寫法，但桌機可以
    return true;
  } catch {
    return false;
  }
}

function loadFired() {
  try {
    return JSON.parse(localStorage.getItem(FIRED_KEY) || '{}');
  } catch {
    return {};
  }
}

/** 找出現在該提醒、還沒提醒過的任務 */
export function dueReminders(tasks, now = new Date()) {
  const fired = loadFired();
  const t = todayKey(now);
  const nowMin = nowMinutes(now);
  const due = [];
  // 今天，加上「明天凌晨的任務但提醒時間落在今天」的情況
  for (const [key, offset] of [[t, 0], [addDays(t, 1), 1440]]) {
    for (const o of occurrencesOn(tasks, key)) {
      const { task } = o;
      if (task.remind == null || task.start == null || o.done) continue;
      const at = task.start + offset - task.remind;
      const id = `${task.id}@${key}@${task.start}`;
      // 過了 10 分鐘以上就不補發，避免一打開 App 跳一堆舊通知
      if (nowMin >= at && nowMin - at <= 10 && !fired[id]) due.push({ id, task, key });
    }
  }
  return due;
}

export function markFired(ids) {
  const fired = loadFired();
  const cutoff = Date.now() - 3 * 86400000;
  for (const [k, v] of Object.entries(fired)) if (v < cutoff) delete fired[k];
  for (const id of ids) fired[id] = Date.now();
  try {
    localStorage.setItem(FIRED_KEY, JSON.stringify(fired));
  } catch {
    /* ignore */
  }
}

export function reminderText(task) {
  const when = task.remind === 0 ? '現在開始' : `${task.remind} 分鐘後開始`;
  return { title: `${task.icon} ${task.title}`, body: `${when}（${fmtTime(task.start)}）` };
}
