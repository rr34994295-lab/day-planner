import { useCallback, useEffect, useRef, useState } from 'react';
import { fmtTime, relativeDayLabel, todayKey } from './lib/date.js';
import { isDone } from './lib/recur.js';
import { newTask, uid, useStore } from './lib/store.js';
import { dueReminders, markFired, reminderText, showNotification } from './lib/notify.js';
import { buildICS } from './lib/ics.js';
import { clearCalendarCache, openInCalendar } from './lib/calendar.js';
import { useInstallPrompt, useNow } from './hooks.js';
import { Icon, Toast } from './components/common.jsx';
import DayView from './components/DayView.jsx';
import WeekView from './components/WeekView.jsx';
import InboxView from './components/InboxView.jsx';
import StatsView from './components/StatsView.jsx';
import SettingsView from './components/SettingsView.jsx';
import TaskSheet from './components/TaskSheet.jsx';
import QuickAdd from './components/QuickAdd.jsx';
import FocusMode from './components/FocusMode.jsx';

const TABS = [
  ['day', '每日', 'day'],
  ['week', '週', 'week'],
  ['inbox', '收件匣', 'inbox'],
  ['stats', '統計', 'stats'],
  ['settings', '設定', 'settings'],
];

export default function App() {
  const [state, dispatch] = useStore();
  const now = useNow();
  const today = todayKey(now);
  const [tab, setTab] = useState('day');
  const [selected, setSelected] = useState(today);
  const [weekAnchor, setWeekAnchor] = useState(today);
  const [editor, setEditor] = useState(null); // { task, key, isNew }
  const [quick, setQuick] = useState(false);
  const [focus, setFocus] = useState(null); // { id, key }
  const [toast, setToast] = useState(null);
  const [installEvt, clearInstall] = useInstallPrompt();
  const { settings } = state;

  // 過了午夜：如果正在看「今天」，自動換到新的今天
  const prevToday = useRef(today);
  useEffect(() => {
    if (prevToday.current !== today) {
      setSelected((s) => (s === prevToday.current ? today : s));
      prevToday.current = today;
    }
  }, [today]);

  // 清掉上次「加到行事曆」留下的暫存檔
  useEffect(() => clearCalendarCache(), []);

  // 主題
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'system') delete root.dataset.theme;
    else root.dataset.theme = settings.theme;
  }, [settings.theme]);

  const toastTimer = useRef(null);
  const showToast = useCallback((msg, action) => {
    clearTimeout(toastTimer.current);
    setToast({ msg, action, id: uid() });
    toastTimer.current = setTimeout(() => setToast(null), action ? 5000 : 3000);
  }, []);

  // 提醒通知
  const tasksRef = useRef(state.tasks);
  tasksRef.current = state.tasks;
  useEffect(() => {
    if (!settings.notify) return;
    const check = () => {
      const due = dueReminders(tasksRef.current);
      if (!due.length) return;
      markFired(due.map((d) => d.id));
      for (const d of due) {
        const { title, body } = reminderText(d.task);
        showNotification(title, body, d.id);
        showToast(`🔔 ${d.task.title}：${body}`);
      }
    };
    check();
    const iv = setInterval(check, 20000);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearInterval(iv);
      document.removeEventListener('visibilitychange', check);
    };
  }, [settings.notify, showToast]);

  const whereLabel = (t) => (t.date ? `${relativeDayLabel(t.date, today)}${t.start != null ? ' ' + fmtTime(t.start) : ''}` : '收件匣');

  const api = {
    toast: showToast,
    openNew: (preset = {}) =>
      setEditor({
        isNew: true,
        key: preset.date ?? null,
        task: newTask({
          duration: settings.defaultDuration,
          remind: preset.start != null ? settings.defaultRemind : null,
          ...preset,
        }),
      }),
    openEdit: (task, key) => setEditor({ isNew: false, task, key }),
    add: (p) => dispatch({ type: 'add', task: p }),
    schedule: (t, date) => {
      dispatch({ type: 'update', id: t.id, patch: { date } });
      showToast(`「${t.title}」排到${relativeDayLabel(date, today)}`, {
        label: '查看',
        fn: () => {
          setSelected(date);
          setTab('day');
        },
      });
    },
    focus: (task, key) => {
      setEditor(null);
      setFocus({ id: task.id, key });
    },
  };

  const added = (t) => {
    showToast(`已新增到${whereLabel(t)}`, t.date && (tab !== 'day' || t.date !== selected) ? { label: '查看', fn: () => (setSelected(t.date), setTab('day')) } : undefined);
  };

  const liveEditorTask = editor && !editor.isNew ? state.tasks.find((t) => t.id === editor.task.id) : null;
  const focusTask = focus ? state.tasks.find((t) => t.id === focus.id) : null;
  const inboxCount = state.tasks.filter((t) => t.date == null && !t.done).length;

  return (
    <div className="app">
      <main className="main">
        {tab === 'day' && <DayView state={state} today={today} now={now} selected={selected} setSelected={setSelected} dispatch={dispatch} api={api} />}
        {tab === 'week' && (
          <WeekView
            state={state}
            today={today}
            now={now}
            anchor={weekAnchor}
            setAnchor={setWeekAnchor}
            api={api}
            onPickDay={(k) => {
              setSelected(k);
              setTab('day');
            }}
          />
        )}
        {tab === 'inbox' && <InboxView state={state} today={today} dispatch={dispatch} api={api} />}
        {tab === 'stats' && <StatsView state={state} today={today} />}
        {tab === 'settings' && <SettingsView state={state} today={today} dispatch={dispatch} api={api} installEvt={installEvt} clearInstall={clearInstall} />}
      </main>

      {['day', 'week', 'inbox'].includes(tab) && (
        <button type="button" className="fab" aria-label="快速新增" onClick={() => setQuick(true)}>
          <Icon name="plus" size={28} />
        </button>
      )}

      <nav className="tabbar" aria-label="主選單">
        {TABS.map(([id, label, icon]) => (
          <button
            type="button"
            key={id}
            className={tab === id ? 'on' : ''}
            aria-current={tab === id ? 'page' : undefined}
            onClick={() => {
              if (id === 'week' && tab !== 'week') setWeekAnchor(selected);
              if (id === 'day' && tab === 'day') setSelected(today);
              setTab(id);
            }}
          >
            <span className="tab-ico">
              <Icon name={icon} />
              {id === 'inbox' && inboxCount > 0 && <span className="badge">{inboxCount > 99 ? '99+' : inboxCount}</span>}
            </span>
            <span>{label}</span>
          </button>
        ))}
      </nav>

      {quick && (
        <QuickAdd
          today={today}
          defaultDate={tab === 'day' ? selected : today}
          settings={settings}
          onClose={() => setQuick(false)}
          onAdd={(d) => {
            dispatch({ type: 'add', task: d });
            setQuick(false);
            added(d);
          }}
          onDetail={(d) => {
            setQuick(false);
            api.openNew(d);
          }}
        />
      )}

      {editor && (
        <TaskSheet
          key={editor.task.id}
          initial={editor.task}
          isNew={editor.isNew}
          occKey={editor.key}
          live={liveEditorTask}
          settings={settings}
          today={today}
          now={now}
          tasks={state.tasks}
          onClose={() => setEditor(null)}
          onSave={(patch) => {
            if (editor.isNew) {
              dispatch({ type: 'add', task: { ...editor.task, ...patch } });
              added(patch);
            } else {
              dispatch({ type: 'update', id: editor.task.id, patch });
            }
            setEditor(null);
          }}
          onCalendar={async (patch) => {
            const base = editor.isNew ? editor.task : liveEditorTask || editor.task;
            const task = { ...base, ...patch };
            dispatch(editor.isNew ? { type: 'add', task } : { type: 'update', id: task.id, patch });
            setEditor(null);
            const how = await openInCalendar(buildICS([task], today, { all: true }), `task-${task.id}`);
            if (how === 'download') showToast('已下載 .ics，打開它就能加到行事曆');
          }}
          onToggleSub={(subId) => dispatch({ type: 'toggleSub', id: editor.task.id, subId, key: editor.key })}
          onFocus={() => api.focus(editor.task, editor.key ?? editor.task.date)}
          onDuplicate={() => {
            const src = liveEditorTask || editor.task;
            const copy = newTask({ ...src, id: uid(), title: `${src.title}（副本）`, done: false, completions: {}, subDone: {}, skips: [], subtasks: src.subtasks.map((s) => ({ ...s, id: uid(), done: false })) });
            dispatch({ type: 'add', task: copy });
            setEditor({ isNew: false, task: copy, key: editor.key });
            showToast('已複製，可以直接修改副本');
          }}
          onDelete={(scope) => {
            const old = liveEditorTask || editor.task;
            const removedWhole = scope === 'all' || (scope === 'after' && editor.key <= old.date);
            if (removedWhole) dispatch({ type: 'remove', id: old.id });
            else if (scope === 'one') dispatch({ type: 'skip', id: old.id, key: editor.key });
            else dispatch({ type: 'endSeries', id: old.id, key: editor.key });
            setEditor(null);
            showToast(`已刪除「${old.title}」`, {
              label: '復原',
              fn: () => (removedWhole ? dispatch({ type: 'add', task: old }) : dispatch({ type: 'update', id: old.id, patch: old })),
            });
          }}
        />
      )}

      {focusTask && (
        <FocusMode
          task={focusTask}
          occKey={focus.key}
          done={isDone(focusTask, focus.key)}
          onClose={() => setFocus(null)}
          onToggleSub={(subId) => dispatch({ type: 'toggleSub', id: focusTask.id, subId, key: focus.key })}
          onComplete={() => {
            if (!isDone(focusTask, focus.key)) {
              dispatch({ type: 'toggle', id: focusTask.id, key: focus.key });
              showToast(`完成「${focusTask.title}」🎉`);
            }
            setFocus(null);
          }}
        />
      )}

      <Toast key={toast?.id} toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
