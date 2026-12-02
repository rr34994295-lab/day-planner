import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { WD, addDays, diffDays, fmtDateLong, fmtDur, fmtTime, fromKey, nowMinutes, pad, relativeDayLabel, weekKeys, weekday } from '../lib/date.js';
import { occurrencesOn } from '../lib/recur.js';
import { colorHex } from '../lib/store.js';
import { gapsOf, layoutDay } from '../lib/layout.js';
import { Check, Icon, IconBubble, TaskRow, subProgress } from './common.jsx';

export default function DayView({ state, today, now, selected, setSelected, dispatch, api }) {
  const { tasks, settings } = state;
  const occs = useMemo(() => occurrencesOn(tasks, selected), [tasks, selected]);
  const isToday = selected === today;
  const anytime = occs.filter((o) => o.task.start == null);
  const timed = occs.filter((o) => o.task.start != null);
  const overdue = useMemo(
    () => tasks.filter((t) => !t.repeat && t.date && t.date < today && !t.done).sort((a, b) => (a.date < b.date ? -1 : 1)),
    [tasks, today],
  );
  const scrollRef = useRef(null);

  const toggle = (o) => dispatch({ type: 'toggle', id: o.task.id, key: o.key });

  return (
    <div className="view">
      <header className="topbar">
        <div className="titles">
          <h1>{relativeDayLabel(selected, today)}</h1>
          <span className="sub">{selected === today || Math.abs(diffDays(today, selected)) <= 2 ? fmtDateLong(selected) : `${fromKey(selected).getFullYear()} 年`}</span>
        </div>
        {!isToday && (
          <button type="button" className="pill" onClick={() => setSelected(today)}>
            回到今天
          </button>
        )}
      </header>
      <DateStrip selected={selected} today={today} weekStart={settings.weekStart} tasks={tasks} onSelect={setSelected} />

      <div className="scroll" ref={scrollRef}>
        {isToday && <NowCard occs={timed} now={now} all={occs} api={api} onToggle={toggle} />}
        {isToday && overdue.length > 0 && <Replan overdue={overdue} today={today} dispatch={dispatch} api={api} />}

        {anytime.length > 0 && (
          <section className="card anytime">
            <h3>{isToday ? '今天' : '這天'}・不限時間</h3>
            {anytime.map((o) => (
              <TaskRow key={o.task.id} task={o.task} occKey={o.key} done={o.done} onOpen={() => api.openEdit(o.task, o.key)} onToggle={() => toggle(o)} />
            ))}
          </section>
        )}

        <Timeline
          occs={timed}
          dateKey={selected}
          settings={settings}
          nowMin={isToday ? nowMinutes(now) : null}
          scrollRef={scrollRef}
          onOpen={(o) => api.openEdit(o.task, o.key)}
          onNew={(start) => api.openNew({ date: selected, start })}
          onToggle={toggle}
          onMove={(o, start) => {
            dispatch({ type: 'update', id: o.task.id, patch: { start } });
            api.toast(o.task.repeat ? `已把整個重複系列改到 ${fmtTime(start)}` : `已改到 ${fmtTime(start)}`);
          }}
        />
        {occs.length === 0 && (
          <p className="empty-hint">
            這天還沒有安排。點時間軸空白處，或按右下角 ＋ 打一句話新增。
          </p>
        )}
      </div>
    </div>
  );
}

function DateStrip({ selected, today, weekStart, tasks, onSelect }) {
  const days = weekKeys(selected, weekStart);
  const touch = useRef(null);
  return (
    <div
      className="strip"
      onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touch.current == null) return;
        const dx = e.changedTouches[0].clientX - touch.current;
        touch.current = null;
        if (Math.abs(dx) > 50) onSelect(addDays(selected, dx < 0 ? 7 : -7));
      }}
    >
      <button type="button" className="strip-nav" aria-label="上一週" onClick={() => onSelect(addDays(selected, -7))}>
        <Icon name="left" size={18} />
      </button>
      {days.map((k) => {
        const os = occurrencesOn(tasks, k);
        return (
          <button
            type="button"
            key={k}
            className={`strip-day ${k === selected ? 'sel' : ''} ${k === today ? 'today' : ''} ${k < today ? 'past' : ''}`}
            onClick={() => onSelect(k)}
            aria-label={fmtDateLong(k)}
            aria-current={k === selected ? 'date' : undefined}
          >
            <span className="wd">{WD[weekday(k)]}</span>
            <span className="num">{fromKey(k).getDate()}</span>
            <span className="dots">
              {os.slice(0, 4).map((o) => (
                <i key={o.task.id} style={{ background: colorHex(o.task.color), opacity: o.done ? 0.35 : 1 }} />
              ))}
            </span>
          </button>
        );
      })}
      <button type="button" className="strip-nav" aria-label="下一週" onClick={() => onSelect(addDays(selected, 7))}>
        <Icon name="right" size={18} />
      </button>
    </div>
  );
}

function NowCard({ occs, all, now, api, onToggle }) {
  const m = nowMinutes(now);
  const current = occs.find((o) => !o.done && o.task.start <= m && m < o.task.start + o.task.duration);
  const next = occs.find((o) => !o.done && o.task.start > m);
  const doneCount = all.filter((o) => o.done).length;
  const planned = occs.reduce((s, o) => s + o.task.duration, 0);
  const summary = all.length ? `完成 ${doneCount}/${all.length}・已安排 ${fmtDur(planned)}` : null;

  if (current) {
    const t = current.task;
    const pct = Math.min(100, ((m - t.start) / t.duration) * 100);
    const left = t.start + t.duration - m;
    return (
      <section className="card now" style={{ '--c': colorHex(t.color) }}>
        <div className="now-label">現在</div>
        <div className="now-main" onClick={() => api.openEdit(t, current.key)}>
          <IconBubble icon={t.icon} color={t.color} size={44} />
          <div className="now-text">
            <strong>{t.title}</strong>
            <span>
              {fmtTime(t.start)}–{fmtTime(t.start + t.duration)}・還剩 {fmtDur(left)}
            </span>
          </div>
        </div>
        <div className="bar">
          <i style={{ width: `${pct}%` }} />
        </div>
        <div className="now-actions">
          <button type="button" className="btn ghost" onClick={() => api.focus(t, current.key)}>
            <Icon name="focus" size={18} /> 專注模式
          </button>
          <button type="button" className="btn" onClick={() => onToggle(current)}>
            完成
          </button>
        </div>
        {summary && <div className="now-sum">{summary}</div>}
      </section>
    );
  }
  if (next) {
    const t = next.task;
    return (
      <section className="card now" style={{ '--c': colorHex(t.color) }}>
        <div className="now-label">接下來・{fmtDur(t.start - m)}後</div>
        <div className="now-main" onClick={() => api.openEdit(t, next.key)}>
          <IconBubble icon={t.icon} color={t.color} size={44} />
          <div className="now-text">
            <strong>{t.title}</strong>
            <span>
              {fmtTime(t.start)}–{fmtTime(t.start + t.duration)}・{fmtDur(t.duration)}
            </span>
          </div>
        </div>
        {summary && <div className="now-sum">{summary}</div>}
      </section>
    );
  }
  if (!all.length) return null;
  return (
    <section className="card now calm">
      <div className="now-label">{doneCount === all.length ? '今天的事都完成了 🎉' : '今天接下來沒有排時間的事'}</div>
      {summary && <div className="now-sum">{summary}</div>}
    </section>
  );
}

function Replan({ overdue, today, dispatch, api }) {
  const [open, setOpen] = useState(false);
  const ids = overdue.map((t) => t.id);
  return (
    <section className="card replan">
      <div className="replan-head">
        <div>
          <strong>有 {overdue.length} 件之前沒完成的事</strong>
          <span>要搬到今天，還是放回收件匣？</span>
        </div>
        <button type="button" className="pill" onClick={() => setOpen(!open)}>
          {open ? '收起' : '查看'}
        </button>
      </div>
      {open &&
        overdue.map((t) => (
          <TaskRow key={t.id} task={t} occKey={t.date} done={false} meta={relativeDayLabel(t.date, today)} onOpen={() => api.openEdit(t, t.date)} onToggle={() => dispatch({ type: 'toggle', id: t.id })}>
            <button type="button" className="mini" onClick={() => dispatch({ type: 'moveMany', ids: [t.id], date: today })}>
              今天
            </button>
          </TaskRow>
        ))}
      <div className="replan-actions">
        <button
          type="button"
          className="btn"
          onClick={() => {
            dispatch({ type: 'moveMany', ids, date: today });
            api.toast(`已把 ${ids.length} 件事搬到今天`);
          }}
        >
          全部搬到今天
        </button>
        <button
          type="button"
          className="btn ghost"
          onClick={() => {
            overdue.forEach((t) => dispatch({ type: 'update', id: t.id, patch: { date: null, start: null } }));
            api.toast('已放回收件匣');
          }}
        >
          放回收件匣
        </button>
      </div>
    </section>
  );
}

const snap = (m, step = 5) => Math.round(m / step) * step;

function Timeline({ occs, dateKey, settings, nowMin, scrollRef, onOpen, onNew, onToggle, onMove }) {
  const H = settings.hourHeight;
  const ends = occs.map((o) => o.task.start + o.task.duration);
  const from = Math.min(settings.dayStart * 60, ...occs.map((o) => Math.floor(o.task.start / 60) * 60));
  const to = Math.min(1440, Math.max(settings.dayEnd * 60, ...ends.map((e) => Math.ceil(e / 60) * 60)));
  const y = (m) => ((m - from) / 60) * H;
  const hours = [];
  for (let h = from / 60; h <= to / 60; h++) hours.push(h);

  const layout = useMemo(() => layoutDay(occs), [occs]);
  const gaps = useMemo(() => {
    if (occs.length < 2) return [];
    return gapsOf(occs, Math.min(...occs.map((o) => o.task.start)), Math.max(...ends), 30);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [occs]);

  const tlRef = useRef(null);
  const drag = useRef(null);
  const suppressClick = useRef(false);
  const [dragView, setDragView] = useState(null);
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;

  // 第一次打開（或換日子）時，捲到現在時間或第一個任務附近
  const scrolledFor = useRef(null);
  useLayoutEffect(() => {
    // 父層的 ref 這時還沒接上，直接往上找捲動容器
    const tl = tlRef.current;
    const sc = tl && tl.closest('.scroll');
    if (!sc || scrolledFor.current === dateKey) return;
    scrolledFor.current = dateKey;
    const target = nowMin != null ? nowMin - 90 : occs.length ? occs[0].task.start - 30 : settings.dayStart * 60 + 120;
    const tlTop = tl.getBoundingClientRect().top - sc.getBoundingClientRect().top + sc.scrollTop;
    sc.scrollTop = Math.max(0, tlTop + y(Math.max(from, target)) - 8);
  });

  // 拖曳中要擋掉手機原生的捲動
  useEffect(() => {
    const el = tlRef.current;
    if (!el) return;
    const block = (e) => {
      if (drag.current && drag.current.active) e.preventDefault();
    };
    el.addEventListener('touchmove', block, { passive: false });
    return () => el.removeEventListener('touchmove', block);
  }, []);

  useEffect(() => {
    const posFor = (d, clientY) => {
      const top = tlRef.current.getBoundingClientRect().top;
      const dy = clientY - top - d.startOffset;
      const dur = d.o.task.duration;
      return Math.max(0, Math.min(1440 - Math.min(dur, 1440), snap(d.o.task.start + (dy / H) * 60, 5)));
    };
    const loop = () => {
      const d = drag.current;
      if (!d || !d.active) return;
      const sc = scrollRef.current;
      const r = sc.getBoundingClientRect();
      const edge = 56;
      let v = 0;
      if (d.lastY < r.top + edge) v = -Math.ceil((r.top + edge - d.lastY) / 6);
      else if (d.lastY > r.bottom - edge) v = Math.ceil((d.lastY - (r.bottom - edge)) / 6);
      if (v) {
        sc.scrollTop += v;
        setDragView({ id: d.o.task.id, start: posFor(d, d.lastY) });
      }
      d.raf = requestAnimationFrame(loop);
    };
    const move = (e) => {
      const d = drag.current;
      if (!d || e.pointerId !== d.pointerId) return;
      d.lastY = e.clientY;
      if (!d.active) {
        if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8) {
          clearTimeout(d.timer);
          drag.current = null;
        }
        return;
      }
      setDragView({ id: d.o.task.id, start: posFor(d, e.clientY) });
    };
    const up = (e) => {
      const d = drag.current;
      if (!d || e.pointerId !== d.pointerId) return;
      clearTimeout(d.timer);
      cancelAnimationFrame(d.raf);
      drag.current = null;
      if (d.active) {
        suppressClick.current = true;
        setTimeout(() => (suppressClick.current = false), 400);
        const start = posFor(d, e.clientY);
        setDragView(null);
        if (e.type === 'pointerup' && start !== d.o.task.start) onMoveRef.current(d.o, start);
      }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    drag.loop = loop;
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, [H, scrollRef]);

  const onDown = (e, o) => {
    if (e.button !== 0 || e.target.closest('.check')) return;
    const top = tlRef.current.getBoundingClientRect().top;
    const d = {
      o,
      pointerId: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      lastY: e.clientY,
      startOffset: e.clientY - top,
      active: false,
    };
    d.timer = setTimeout(() => {
      d.active = true;
      navigator.vibrate?.(15);
      setDragView({ id: o.task.id, start: o.task.start });
      d.raf = requestAnimationFrame(drag.loop);
    }, 380);
    drag.current = d;
  };

  const onBgClick = (e) => {
    if (e.target !== tlRef.current && !e.target.classList.contains('hour') && !e.target.classList.contains('gap')) return;
    const r = tlRef.current.getBoundingClientRect();
    const m = Math.floor((from + ((e.clientY - r.top) / H) * 60) / 15) * 15;
    onNew(Math.max(0, Math.min(1425, m)));
  };

  return (
    <div className="timeline" ref={tlRef} style={{ height: y(to) + 24 }} onClick={onBgClick}>
      {hours.map((h) => (
        <div key={h} className="hour" style={{ top: y(h * 60) }}>
          <span>{pad(h % 24)}:00</span>
        </div>
      ))}
      {gaps.map(([a, b]) =>
        y(b) - y(a) >= 26 ? (
          <div key={a} className="gap" style={{ top: y(a), height: y(b) - y(a) }}>
            <span>空檔 {fmtDur(b - a)}</span>
          </div>
        ) : null,
      )}
      {nowMin != null && nowMin >= from && nowMin <= to && (
        <div className="nowline" style={{ top: y(nowMin) }}>
          <span>{fmtTime(nowMin)}</span>
        </div>
      )}
      {occs.map((o) => {
        const t = o.task;
        const L = layout.get(t.id) || { col: 0, cols: 1 };
        const dragging = dragView && dragView.id === t.id;
        const start = dragging ? dragView.start : t.start;
        const h = Math.max(30, (Math.min(t.duration, 1440 - start) / 60) * H - 3);
        const compact = h < 52;
        const sp = subProgress(t, o.key);
        return (
          <div
            key={t.id}
            className={`block ${o.done ? 'done' : ''} ${compact ? 'compact' : ''} ${dragging ? 'dragging' : ''}`}
            style={{
              '--c': colorHex(t.color),
              top: y(start) + 1,
              height: h,
              left: `calc(var(--gutter) + (100% - var(--gutter) - 8px) * ${L.col / L.cols})`,
              width: `calc((100% - var(--gutter) - 8px) / ${L.cols} - 4px)`,
            }}
            role="button"
            tabIndex={0}
            aria-label={`${t.title}，${fmtTime(start)} 到 ${fmtTime(start + t.duration)}${o.done ? '，已完成' : ''}`}
            onKeyDown={(e) => e.key === 'Enter' && e.target === e.currentTarget && onOpen(o)}
            onPointerDown={(e) => onDown(e, o)}
            onContextMenu={(e) => e.preventDefault()}
            onClick={(e) => {
              e.stopPropagation();
              if (suppressClick.current) return;
              onOpen(o);
            }}
          >
            <Check done={o.done} color={colorHex(t.color)} onClick={() => onToggle(o)} />
            <span className="b-icon">{t.icon}</span>
            <div className="b-text">
              <div className="b-title">{t.title}</div>
              <div className="b-meta">
                {dragging ? (
                  <b>
                    {fmtTime(start)}–{fmtTime(start + t.duration)}
                  </b>
                ) : (
                  <>
                    {fmtTime(start)}–{fmtTime(start + t.duration)}
                    {!compact && <> ・{fmtDur(t.duration)}</>}
                    {t.repeat && ' ↻'}
                    {sp && ` ☑${sp}`}
                    {t.remind != null && ' 🔔'}
                  </>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
