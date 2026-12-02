import { useEffect, useRef, useState } from 'react';
import { fmtTime, fromKey, todayKey } from '../lib/date.js';
import { isSubDone } from '../lib/recur.js';
import { colorHex } from '../lib/store.js';
import { showNotification } from '../lib/notify.js';
import { Check, Icon } from './common.jsx';

const mmss = (ms) => {
  const s = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
};

/** 全螢幕專注計時：任務正在進行就倒數到結束時間，否則從任務時長開始倒數 */
export default function FocusMode({ task, occKey, done, onClose, onComplete, onToggleSub }) {
  const [timer, setTimer] = useState(() => {
    const now = Date.now();
    if (task.start != null && occKey === todayKey()) {
      const d = fromKey(occKey);
      const s = d.getTime() + task.start * 60000;
      const e = s + task.duration * 60000;
      if (now >= s && now < e) return { total: e - s, endAt: e, left: null };
    }
    const total = task.duration * 60000;
    return { total, endAt: now + total, left: null };
  });
  const [tick, setTick] = useState(Date.now());
  const rang = useRef(false);
  const paused = timer.left != null;
  const left = paused ? timer.left : timer.endAt - tick;

  useEffect(() => {
    const iv = setInterval(() => setTick(Date.now()), 500);
    return () => clearInterval(iv);
  }, []);

  // 保持螢幕亮著
  useEffect(() => {
    let lock = null;
    const req = async () => {
      try {
        lock = await navigator.wakeLock?.request('screen');
      } catch {
        /* 不支援就算了 */
      }
    };
    req();
    const onVis = () => document.visibilityState === 'visible' && req();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      lock?.release?.();
    };
  }, []);

  useEffect(() => {
    if (!paused && left <= 0 && !rang.current) {
      rang.current = true;
      navigator.vibrate?.([200, 100, 200]);
      showNotification(`${task.icon} 時間到`, task.title, `focus-${task.id}`);
    }
  }, [left, paused, task]);

  const toggle = () =>
    setTimer((t) => (t.left != null ? { ...t, endAt: Date.now() + t.left, left: null } : { ...t, left: t.endAt - Date.now() }));
  const add5 = () => {
    rang.current = false;
    setTimer((t) =>
      t.left != null
        ? { ...t, total: t.total + 300000, left: Math.max(0, t.left) + 300000 }
        : { ...t, total: t.total + 300000, endAt: Math.max(t.endAt, Date.now()) + 300000 },
    );
  };

  const pct = Math.max(0, Math.min(1, 1 - left / timer.total));
  const R = 112;
  const C = 2 * Math.PI * R;
  const c = colorHex(task.color);

  return (
    <div className="focus" style={{ '--c': c }} role="dialog" aria-modal="true" aria-label="專注模式">
      <button type="button" className="icon-btn focus-close" aria-label="離開專注模式" onClick={onClose}>
        <Icon name="close" />
      </button>
      <div className="focus-title">
        <span className="focus-icon">{task.icon}</span>
        <h2>{task.title}</h2>
        {task.start != null && (
          <span className="muted">
            {fmtTime(task.start)}–{fmtTime(task.start + task.duration)}
          </span>
        )}
      </div>
      <div className="ring">
        <svg viewBox="0 0 260 260" aria-hidden="true">
          <circle cx="130" cy="130" r={R} className="ring-bg" />
          <circle cx="130" cy="130" r={R} className="ring-fg" strokeDasharray={C} strokeDashoffset={C * (1 - pct)} />
        </svg>
        <div className="ring-text">
          <strong>{left <= 0 ? '時間到' : mmss(left)}</strong>
          <span>{paused ? '已暫停' : left <= 0 ? '做完了嗎？' : '剩餘時間'}</span>
        </div>
      </div>
      <div className="focus-ctrl">
        <button type="button" className="btn ghost" onClick={add5}>
          +5 分
        </button>
        <button type="button" className="btn big" onClick={toggle} disabled={left <= 0 && !paused}>
          {paused ? '繼續' : '暫停'}
        </button>
        <button type="button" className="btn ghost" onClick={onComplete}>
          {done ? '已完成 ✓' : '完成'}
        </button>
      </div>
      {task.subtasks.length > 0 && (
        <div className="focus-subs">
          {task.subtasks.map((s) => (
            <label key={s.id} className="sub">
              <Check done={isSubDone(task, occKey, s.id)} color={c} onClick={() => onToggleSub(s.id)} />
              <span className={isSubDone(task, occKey, s.id) ? 'struck' : ''}>{s.title}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
