// 狀態與 localStorage 儲存。全部資料只存在這支手機的瀏覽器裡。
import { useEffect, useReducer } from 'react';
import { addDays, todayKey } from './date.js';

const KEY = 'dayplanner.v1';

export const COLORS = [
  { id: 'coral', hex: '#ef6f5b', name: '紅' },
  { id: 'amber', hex: '#eea23a', name: '橘' },
  { id: 'lime', hex: '#6fb446', name: '綠' },
  { id: 'teal', hex: '#22a894', name: '青' },
  { id: 'sky', hex: '#3990e0', name: '藍' },
  { id: 'indigo', hex: '#6164ec', name: '靛' },
  { id: 'violet', hex: '#9d63e0', name: '紫' },
  { id: 'pink', hex: '#e2639a', name: '粉' },
  { id: 'slate', hex: '#8590a3', name: '灰' },
];
export const colorHex = (id) => (COLORS.find((c) => c.id === id) || COLORS[5]).hex;

export const defaultSettings = {
  theme: 'system', // system | light | dark
  dayStart: 6,
  dayEnd: 24,
  weekStart: 1, // 1 = 週一, 0 = 週日
  hourHeight: 64,
  defaultDuration: 30,
  defaultRemind: 0, // 提前幾分鐘提醒，0 = 開始時，null = 不提醒
  notify: false,
  colorNames: {},
  v: 2, // 設定格式版本
};

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export function newTask(p = {}) {
  const now = Date.now();
  return {
    id: uid(),
    title: '',
    icon: '✅',
    color: 'indigo',
    date: null, // null = 收件匣
    start: null, // 分鐘；null = 當天不指定時間
    duration: 30,
    notes: '',
    subtasks: [],
    done: false,
    repeat: null,
    completions: {},
    subDone: {},
    skips: [],
    remind: null,
    createdAt: now,
    updatedAt: now,
    ...p,
  };
}

function seed() {
  const t = todayKey();
  return {
    version: 1,
    settings: { ...defaultSettings },
    tasks: [
      newTask({ title: '起床', icon: '⏰', color: 'amber', date: t, start: 7 * 60, duration: 15, repeat: { freq: 'daily', interval: 1 } }),
      newTask({ title: '專心工作', icon: '💻', color: 'sky', date: t, start: 9 * 60, duration: 120, subtasks: [{ id: uid(), title: '先做最難的那件事', done: false }] }),
      newTask({ title: '午餐', icon: '🍽️', color: 'lime', date: t, start: 12 * 60, duration: 60, repeat: { freq: 'daily', interval: 1 } }),
      newTask({ title: '散步', icon: '🚶', color: 'teal', date: addDays(t, 1), start: 18 * 60 + 30, duration: 30 }),
      newTask({
        title: '用法小提示（看完可刪）',
        icon: '👋',
        color: 'violet',
        notes:
          '・右下角 ＋ 可以打一句話新增，例如「明天 下午3點 開會 1小時」、「每週一三五 晚上7點 健身」\n・沒寫時間的會進收件匣\n・在時間軸上「按住任務再拖」可以改時間\n・點時間軸空白處可在那個時間新增\n・點任務左邊的圓圈打勾完成',
      }),
    ],
  };
}

function migrate(d) {
  const settings = { ...defaultSettings, ...(d.settings || {}) };
  // v1 → v2：新任務預設改成「開始時提醒」
  if (!(d.settings && d.settings.v >= 2)) {
    if (settings.defaultRemind == null) settings.defaultRemind = 0;
    settings.v = 2;
  }
  return {
    version: 1,
    settings,
    tasks: (d.tasks || []).map((t) => newTask(t)),
  };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return migrate(JSON.parse(raw));
  } catch {
    /* 讀不到就用預設 */
  }
  return seed();
}

function saveState(s) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* 儲存空間滿或被封鎖 */
  }
}

const touch = (t, patch) => ({ ...t, ...patch, updatedAt: Date.now() });

function reducer(state, a) {
  const map = (fn) => ({ ...state, tasks: state.tasks.map((t) => (t.id === a.id ? fn(t) : t)) });
  switch (a.type) {
    case 'add':
      return { ...state, tasks: [...state.tasks, newTask(a.task)] };
    case 'update':
      return map((t) => touch(t, a.patch));
    case 'remove':
      return { ...state, tasks: state.tasks.filter((t) => t.id !== a.id) };
    case 'toggle':
      return map((t) => {
        if (t.repeat) {
          const c = { ...t.completions };
          if (c[a.key]) delete c[a.key];
          else c[a.key] = Date.now();
          return touch(t, { completions: c });
        }
        return touch(t, { done: !t.done, doneAt: t.done ? null : Date.now() });
      });
    case 'toggleSub':
      return map((t) => {
        if (t.repeat) {
          const cur = (t.subDone && t.subDone[a.key]) || [];
          const next = cur.includes(a.subId) ? cur.filter((x) => x !== a.subId) : [...cur, a.subId];
          return touch(t, { subDone: { ...t.subDone, [a.key]: next } });
        }
        return touch(t, { subtasks: t.subtasks.map((s) => (s.id === a.subId ? { ...s, done: !s.done } : s)) });
      });
    case 'skip':
      return map((t) => touch(t, { skips: [...(t.skips || []), a.key] }));
    case 'endSeries':
      return map((t) => touch(t, { repeat: { ...t.repeat, until: addDays(a.key, -1) } }));
    case 'moveMany':
      return {
        ...state,
        tasks: state.tasks.map((t) => (a.ids.includes(t.id) ? touch(t, { date: a.date }) : t)),
      };
    case 'clearDoneInbox':
      return { ...state, tasks: state.tasks.filter((t) => !(t.date == null && t.done)) };
    case 'settings':
      return { ...state, settings: { ...state.settings, ...a.patch } };
    case 'replace':
      return migrate(a.state);
    default:
      return state;
  }
}

export function useStore() {
  const [state, dispatch] = useReducer(reducer, null, loadState);
  useEffect(() => saveState(state), [state]);
  return [state, dispatch];
}
