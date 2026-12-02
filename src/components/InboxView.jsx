import { useState } from 'react';
import { addDays, fmtTime, relativeDayLabel } from '../lib/date.js';
import { parseQuick } from '../lib/parse.js';
import { TaskRow } from './common.jsx';

export default function InboxView({ state, today, dispatch, api }) {
  const [text, setText] = useState('');
  const [showDone, setShowDone] = useState(false);
  const inbox = state.tasks.filter((t) => t.date == null);
  const open = inbox.filter((t) => !t.done).sort((a, b) => a.createdAt - b.createdAt);
  const done = inbox.filter((t) => t.done).sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0));

  const add = (e) => {
    e.preventDefault();
    const v = text.trim();
    if (!v) return;
    const p = parseQuick(v, today);
    const date = p.date ?? (p.start != null ? today : null);
    api.add({
      title: p.title || v,
      icon: p.icon || '📌',
      date,
      start: p.start,
      duration: p.duration ?? state.settings.defaultDuration,
      repeat: p.repeat,
      remind: p.start != null ? state.settings.defaultRemind : null,
    });
    if (date) api.toast(`已排到${relativeDayLabel(date, today)}${p.start != null ? ' ' + fmtTime(p.start) : ''}`);
    setText('');
  };

  return (
    <div className="view">
      <header className="topbar">
        <div className="titles">
          <h1>收件匣</h1>
          <span className="sub">{open.length ? `${open.length} 件還沒排時間` : '還沒想好時間的事先放這裡'}</span>
        </div>
      </header>
      <div className="scroll">
        <form className="inbox-add" onSubmit={add}>
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="新增待辦，例如：買牛奶" enterKeyHint="done" aria-label="新增待辦" />
          <button type="submit" className="btn" disabled={!text.trim()}>
            新增
          </button>
        </form>

        {open.length === 0 && <p className="empty-hint">收件匣是空的 ✨</p>}
        <div className="list">
          {open.map((t) => (
            <TaskRow key={t.id} task={t} occKey={null} done={false} onOpen={() => api.openEdit(t, null)} onToggle={() => dispatch({ type: 'toggle', id: t.id })}>
              <button type="button" className="mini" onClick={() => api.schedule(t, today)}>
                今天
              </button>
              <button type="button" className="mini" onClick={() => api.schedule(t, addDays(today, 1))}>
                明天
              </button>
            </TaskRow>
          ))}
        </div>

        {done.length > 0 && (
          <div className="done-section">
            <div className="done-head">
              <button type="button" className="link" onClick={() => setShowDone(!showDone)}>
                {showDone ? '▾' : '▸'} 已完成（{done.length}）
              </button>
              <button type="button" className="link danger" onClick={() => dispatch({ type: 'clearDoneInbox' })}>
                清除
              </button>
            </div>
            {showDone && (
              <div className="list">
                {done.map((t) => (
                  <TaskRow key={t.id} task={t} occKey={null} done onOpen={() => api.openEdit(t, null)} onToggle={() => dispatch({ type: 'toggle', id: t.id })} />
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
