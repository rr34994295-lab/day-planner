import { useLayoutEffect, useMemo, useRef } from 'react';
import { WD, addDays, fmtDateShort, fmtTime, fromKey, nowMinutes, pad, startOfWeek, weekKeys, weekday } from '../lib/date.js';
import { occurrencesOn } from '../lib/recur.js';
import { colorHex } from '../lib/store.js';
import { layoutDay } from '../lib/layout.js';
import { Icon } from './common.jsx';

export default function WeekView({ state, today, now, anchor, setAnchor, onPickDay, api }) {
  const { tasks, settings } = state;
  const days = weekKeys(anchor, settings.weekStart);
  const H = 48;
  const dayList = days.join();
  const perDay = useMemo(() => dayList.split(',').map((k) => occurrencesOn(tasks, k)), [tasks, dayList]);
  const timed = perDay.map((os) => os.filter((o) => o.task.start != null));
  const allStarts = timed.flat().map((o) => o.task.start);
  const allEnds = timed.flat().map((o) => o.task.start + o.task.duration);
  const from = Math.min(settings.dayStart * 60, ...allStarts.map((m) => Math.floor(m / 60) * 60));
  const to = Math.min(1440, Math.max(settings.dayEnd * 60, ...allEnds.map((m) => Math.ceil(m / 60) * 60)));
  const y = (m) => ((m - from) / 60) * H;
  const hours = [];
  for (let h = from / 60; h < to / 60; h++) hours.push(h);
  const thisWeek = startOfWeek(today, settings.weekStart) === days[0];
  const nowM = nowMinutes(now);

  const scRef = useRef(null);
  const scrolled = useRef(false);
  useLayoutEffect(() => {
    if (scrolled.current || !scRef.current) return;
    scrolled.current = true;
    const first = allStarts.length ? Math.min(...allStarts) : settings.dayStart * 60 + 120;
    scRef.current.scrollTop = Math.max(0, y(thisWeek ? Math.min(nowM - 60, first) : first) - 10);
  });

  const total = perDay.reduce((s, os) => s + os.length, 0);
  const done = perDay.reduce((s, os) => s + os.filter((o) => o.done).length, 0);

  return (
    <div className="view">
      <header className="topbar">
        <div className="titles">
          <h1>{thisWeek ? '本週' : `${fmtDateShort(days[0])} – ${fmtDateShort(days[6])}`}</h1>
          <span className="sub">
            {fromKey(days[0]).getFullYear()} 年・完成 {done}/{total}
          </span>
        </div>
        <div className="topbar-actions">
          {!thisWeek && (
            <button type="button" className="pill" onClick={() => setAnchor(today)}>
              本週
            </button>
          )}
          <button type="button" className="icon-btn" aria-label="上一週" onClick={() => setAnchor(addDays(anchor, -7))}>
            <Icon name="left" size={20} />
          </button>
          <button type="button" className="icon-btn" aria-label="下一週" onClick={() => setAnchor(addDays(anchor, 7))}>
            <Icon name="right" size={20} />
          </button>
        </div>
      </header>

      <div className="week-head">
        <div className="wk-gutter" />
        {days.map((k, i) => {
          const any = perDay[i].filter((o) => o.task.start == null);
          return (
            <button type="button" key={k} className={`wk-day ${k === today ? 'today' : ''}`} onClick={() => onPickDay(k)}>
              <span className="wd">{WD[weekday(k)]}</span>
              <span className="num">{fromKey(k).getDate()}</span>
              <span className="wk-any">{any.length ? `+${any.length}` : ''}</span>
            </button>
          );
        })}
      </div>

      <div className="scroll" ref={scRef}>
        <div className="week-grid" style={{ height: y(to) + 12, '--hh': `${H}px`, '--off': `${y(Math.ceil(from / 60) * 60)}px` }}>
          <div className="wk-gutter">
            {hours.map((h) => (
              <span key={h} style={{ top: y(h * 60) }}>
                {pad(h)}
              </span>
            ))}
          </div>
          {days.map((k, i) => {
            const L = layoutDay(timed[i], 30);
            return (
              <div
                key={k}
                className={`wk-col ${k === today ? 'today' : ''}`}
                onClick={(e) => {
                  if (e.target !== e.currentTarget) return;
                  const r = e.currentTarget.getBoundingClientRect();
                  const m = Math.floor((from + ((e.clientY - r.top) / H) * 60) / 30) * 30;
                  api.openNew({ date: k, start: Math.max(0, Math.min(1410, m)) });
                }}
              >
                {k === today && nowM >= from && nowM <= to && <div className="wk-now" style={{ top: y(nowM) }} />}
                {timed[i].map((o) => {
                  const t = o.task;
                  const p = L.get(t.id) || { col: 0, cols: 1 };
                  return (
                    <button
                      type="button"
                      key={t.id}
                      className={`wk-block ${o.done ? 'done' : ''}`}
                      title={`${fmtTime(t.start)} ${t.title}`}
                      style={{
                        '--c': colorHex(t.color),
                        top: y(t.start) + 1,
                        height: Math.max(18, (Math.min(t.duration, 1440 - t.start) / 60) * H - 2),
                        left: `${(p.col / p.cols) * 100}%`,
                        width: `${100 / p.cols}%`,
                      }}
                      onClick={() => api.openEdit(t, o.key)}
                    >
                      <span>{t.icon}</span>
                      <span className="wk-title">{t.title}</span>
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
