import { useMemo, useState } from 'react';
import { WD, addDays, fmtDateShort, fmtDur, weekKeys, weekday } from '../lib/date.js';
import { occurrencesOn } from '../lib/recur.js';
import { COLORS } from '../lib/store.js';
import { Icon } from './common.jsx';

function streakOf(tasks, today) {
  const earliest = tasks.reduce((m, t) => (t.date && t.date < m ? t.date : m), today);
  let n = 0;
  for (let k = today, i = 0; k >= earliest && i < 400; k = addDays(k, -1), i++) {
    const os = occurrencesOn(tasks, k);
    if (!os.length) continue;
    const all = os.every((o) => o.done);
    if (all) n++;
    else if (k === today) continue; // 今天還沒結束，不算斷
    else break;
  }
  return n;
}

export default function StatsView({ state, today }) {
  const { tasks, settings } = state;
  const [anchor, setAnchor] = useState(today);
  const days = weekKeys(anchor, settings.weekStart);
  const data = useMemo(
    () =>
      days.map((k) => {
        const os = occurrencesOn(tasks, k);
        return {
          k,
          total: os.length,
          done: os.filter((o) => o.done).length,
          minutes: os.filter((o) => o.task.start != null).reduce((s, o) => s + o.task.duration, 0),
          doneMin: os.filter((o) => o.task.start != null && o.done).reduce((s, o) => s + o.task.duration, 0),
          os,
        };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tasks, days.join()],
  );
  const streak = useMemo(() => streakOf(tasks, today), [tasks, today]);

  const total = data.reduce((s, d) => s + d.total, 0);
  const done = data.reduce((s, d) => s + d.done, 0);
  const minutes = data.reduce((s, d) => s + d.minutes, 0);
  const doneMin = data.reduce((s, d) => s + d.doneMin, 0);
  const maxTotal = Math.max(1, ...data.map((d) => d.total));

  const byColor = COLORS.map((c) => ({
    ...c,
    label: settings.colorNames[c.id] || c.name,
    min: data.reduce((s, d) => s + d.os.filter((o) => o.task.color === c.id && o.task.start != null).reduce((a, o) => a + o.task.duration, 0), 0),
  }))
    .filter((c) => c.min > 0)
    .sort((a, b) => b.min - a.min);
  const maxColor = Math.max(1, ...byColor.map((c) => c.min));
  const inboxOpen = tasks.filter((t) => t.date == null && !t.done).length;

  return (
    <div className="view">
      <header className="topbar">
        <div className="titles">
          <h1>統計</h1>
          <span className="sub">
            {fmtDateShort(days[0])} – {fmtDateShort(days[6])}
          </span>
        </div>
        <div className="topbar-actions">
          <button type="button" className="icon-btn" aria-label="上一週" onClick={() => setAnchor(addDays(anchor, -7))}>
            <Icon name="left" size={20} />
          </button>
          <button type="button" className="icon-btn" aria-label="下一週" onClick={() => setAnchor(addDays(anchor, 7))}>
            <Icon name="right" size={20} />
          </button>
        </div>
      </header>
      <div className="scroll">
        <div className="stat-grid">
          <div className="card stat">
            <span>完成率</span>
            <strong>{total ? Math.round((done / total) * 100) : 0}%</strong>
            <em>
              {done}/{total} 件
            </em>
          </div>
          <div className="card stat">
            <span>已安排時間</span>
            <strong>{(minutes / 60).toFixed(1)}h</strong>
            <em>完成 {fmtDur(doneMin)}</em>
          </div>
          <div className="card stat">
            <span>連續全部完成</span>
            <strong>{streak}</strong>
            <em>天</em>
          </div>
          <div className="card stat">
            <span>收件匣待排</span>
            <strong>{inboxOpen}</strong>
            <em>件</em>
          </div>
        </div>

        <section className="card">
          <h3>每天完成狀況</h3>
          <div className="bars" role="img" aria-label="每天完成件數長條圖">
            {data.map((d) => (
              <div key={d.k} className={`bar-col ${d.k === today ? 'today' : ''}`}>
                <div className="bar-num">{d.total ? `${d.done}/${d.total}` : ''}</div>
                <div className="bar-area">
                  <div className="bar-track" style={{ height: `${(d.total / maxTotal) * 100}%` }}>
                    <i style={{ height: d.total ? `${(d.done / d.total) * 100}%` : 0 }} />
                  </div>
                </div>
                <div className="bar-label">{WD[weekday(d.k)]}</div>
              </div>
            ))}
          </div>
        </section>

        <section className="card">
          <h3>時間花在哪裡（依顏色分類）</h3>
          {byColor.length === 0 && <p className="muted small">這週還沒有排時間的任務。</p>}
          {byColor.map((c) => (
            <div key={c.id} className="hbar">
              <span className="hbar-label">
                <i style={{ background: c.hex }} />
                {c.label}
              </span>
              <span className="hbar-track">
                <i style={{ width: `${(c.min / maxColor) * 100}%`, background: c.hex }} />
              </span>
              <span className="hbar-val">{fmtDur(c.min)}</span>
            </div>
          ))}
          <p className="muted small">可以到「設定 → 顏色分類」幫每個顏色取名字，例如 紅＝工作、綠＝運動。</p>
        </section>
      </div>
    </div>
  );
}
