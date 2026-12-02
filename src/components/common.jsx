import { useEffect } from 'react';
import { colorHex } from '../lib/store.js';
import { isSubDone } from '../lib/recur.js';

export function Sheet({ title, onClose, left, right, children, className = '' }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);
  return (
    <div className="sheet-wrap" role="dialog" aria-modal="true" aria-label={title}>
      <div className="sheet-backdrop" onClick={onClose} />
      <div className={`sheet ${className}`}>
        <div className="sheet-grip" />
        <header className="sheet-head">
          <div className="sheet-side">{left}</div>
          <h2>{title}</h2>
          <div className="sheet-side right">{right}</div>
        </header>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  );
}

export function Check({ done, color, onClick, label = '完成' }) {
  return (
    <button
      type="button"
      className={`check ${done ? 'on' : ''}`}
      style={{ '--c': color }}
      aria-pressed={done}
      aria-label={done ? `取消${label}` : label}
      onClick={(e) => {
        e.stopPropagation();
        if (!done) navigator.vibrate?.(8);
        onClick();
      }}
    >
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <path d="M5 10.5l3.2 3.2L15 7" />
      </svg>
    </button>
  );
}

export function IconBubble({ icon, color, size = 36 }) {
  return (
    <span className="bubble" style={{ '--c': colorHex(color), width: size, height: size, fontSize: size * 0.5 }}>
      {icon}
    </span>
  );
}

export function subProgress(task, key) {
  if (!task.subtasks.length) return null;
  const done = task.subtasks.filter((s) => isSubDone(task, key, s.id)).length;
  return `${done}/${task.subtasks.length}`;
}

export function TaskRow({ task, occKey, done, meta, onOpen, onToggle, children }) {
  const sp = subProgress(task, occKey);
  return (
    <div className={`row ${done ? 'done' : ''}`} onClick={onOpen} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && onOpen()}>
      <Check done={done} color={colorHex(task.color)} onClick={onToggle} />
      <IconBubble icon={task.icon} color={task.color} size={34} />
      <div className="row-text">
        <div className="row-title">{task.title}</div>
        {(meta || sp || task.notes || task.repeat) && (
          <div className="row-meta">
            {meta && <span>{meta}</span>}
            {task.repeat && <span title="重複">↻</span>}
            {sp && <span>☑ {sp}</span>}
            {task.notes && <span title="有備註">✎</span>}
          </div>
        )}
      </div>
      {children && (
        <div className="row-trail" onClick={(e) => e.stopPropagation()}>
          {children}
        </div>
      )}
    </div>
  );
}

export function Segmented({ value, options, onChange }) {
  return (
    <div className="seg" role="tablist">
      {options.map(([v, label]) => (
        <button key={v} type="button" role="tab" aria-selected={value === v} className={value === v ? 'on' : ''} onClick={() => onChange(v)}>
          {label}
        </button>
      ))}
    </div>
  );
}

const P = {
  day: 'M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5zM4 9h16M8 2.5v3M16 2.5v3M8 13h4M8 16.5h7',
  week: 'M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5zM9.3 4v16M14.7 4v16M4 9h16',
  inbox: 'M4 13.5l2.2-7.1A2 2 0 0 1 8.1 5h7.8a2 2 0 0 1 1.9 1.4l2.2 7.1V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM4 13.5h4.5l1.2 2.2h4.6l1.2-2.2H20',
  stats: 'M5 20V11M10 20V5M15 20v-7M20 20V8',
  settings:
    'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 13.5l1.6 1.2-1.8 3.1-1.9-.6a7.6 7.6 0 0 1-2.1 1.2L14.8 20h-3.6l-.4-1.6a7.6 7.6 0 0 1-2.1-1.2l-1.9.6-1.8-3.1 1.6-1.2a7.5 7.5 0 0 1 0-2.4L5 9.9l1.8-3.1 1.9.6a7.6 7.6 0 0 1 2.1-1.2l.4-1.6h3.6l.4 1.6a7.6 7.6 0 0 1 2.1 1.2l1.9-.6L21 9.9l-1.6 1.2a7.5 7.5 0 0 1 0 2.4z',
  plus: 'M12 5v14M5 12h14',
  left: 'M14.5 6l-6 6 6 6',
  right: 'M9.5 6l6 6-6 6',
  close: 'M6 6l12 12M18 6L6 18',
  focus: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  trash: 'M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13',
  copy: 'M9 9h10v10H9zM5 15V5h10',
  bell: 'M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0',
};

export function Icon({ name, size = 22 }) {
  return (
    <svg className="ico" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d={P[name]} />
    </svg>
  );
}

export function Toast({ toast, onClose }) {
  if (!toast) return null;
  return (
    <div className="toast" role="status">
      <span>{toast.msg}</span>
      {toast.action && (
        <button
          type="button"
          onClick={() => {
            toast.action.fn();
            onClose();
          }}
        >
          {toast.action.label}
        </button>
      )}
    </div>
  );
}
