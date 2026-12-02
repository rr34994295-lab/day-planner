import { useMemo, useState } from 'react';
import { WD, fmtDur, fmtTime, nowMinutes, parseHHMM, weekday } from '../lib/date.js';
import { describeRepeat, isSubDone, occurrencesOn } from '../lib/recur.js';
import { COLORS, colorHex, uid } from '../lib/store.js';
import { Check, Icon, Segmented, Sheet } from './common.jsx';

const EMOJIS = [
  '✅', '📌', '⏰', '☀️', '🌙', '😴', '🚿', '🪥', '☕', '🍳', '🍽️', '🥗',
  '💧', '💊', '🏃', '🏋️', '🧘', '🚶', '🚴', '🏊', '⚽', '💼', '💻', '📧',
  '📞', '📝', '✍️', '📚', '🎓', '🧠', '💡', '🎯', '🛒', '🧹', '🧺', '🌱',
  '🐶', '🚌', '🚗', '✈️', '🏠', '💳', '🎮', '🎬', '🎵', '🎨', '🥂', '❤️',
];
const DURS = [15, 30, 45, 60, 90, 120, 180];
const REMINDS = [
  ['', '不提醒'],
  ['0', '開始時'],
  ['5', '5 分鐘前'],
  ['10', '10 分鐘前'],
  ['15', '15 分鐘前'],
  ['30', '30 分鐘前'],
  ['60', '1 小時前'],
];

function firstGrapheme(s) {
  if (!s) return '';
  if (typeof Intl !== 'undefined' && Intl.Segmenter) {
    for (const { segment } of new Intl.Segmenter().segment(s)) return segment;
  }
  return Array.from(s)[0];
}

export default function TaskSheet({ initial, isNew, occKey, live, settings, today, now, tasks, onSave, onCalendar, onClose, onDelete, onFocus, onDuplicate, onToggleSub }) {
  const [d, setD] = useState(() => ({ ...initial, subtasks: initial.subtasks.map((s) => ({ ...s })) }));
  const [picker, setPicker] = useState(false);
  const [newSub, setNewSub] = useState('');
  const [confirmDel, setConfirmDel] = useState(false);
  const set = (patch) => setD((x) => ({ ...x, ...patch }));

  const mode = d.date == null ? 'inbox' : d.start == null ? 'day' : 'timed';
  const defaultStart = (date) => (date === today ? Math.min(1425, Math.ceil((nowMinutes(now) + 5) / 15) * 15) : 9 * 60);
  const setMode = (m) => {
    if (m === 'inbox') set({ date: null, start: null, repeat: null, remind: null });
    if (m === 'day') set({ date: d.date ?? occKey ?? today, start: null, remind: null });
    if (m === 'timed') {
      const date = d.date ?? occKey ?? today;
      set({ date, start: d.start ?? defaultStart(date), remind: d.remind ?? settings.defaultRemind });
    }
  };

  const conflicts = useMemo(() => {
    if (mode !== 'timed') return [];
    const s = d.start;
    const e = d.start + d.duration;
    return occurrencesOn(tasks, d.date).filter((o) => o.task.id !== d.id && o.task.start != null && o.task.start < e && s < o.task.start + o.task.duration);
  }, [tasks, d.date, d.start, d.duration, d.id, mode]);

  const repeatKind = d.repeat ? d.repeat.freq : '';
  const setRepeat = (freq) => {
    if (!freq) return set({ repeat: null });
    const base = { until: d.repeat?.until || null };
    if (freq === 'daily') set({ repeat: { ...base, freq, interval: d.repeat?.interval || 1 } });
    else if (freq === 'weekly') set({ repeat: { ...base, freq, days: d.repeat?.days?.length ? d.repeat.days : [weekday(d.date)] } });
    else set({ repeat: { ...base, freq } });
  };
  const weekOrder = settings.weekStart === 1 ? [1, 2, 3, 4, 5, 6, 0] : [0, 1, 2, 3, 4, 5, 6];

  const subChecked = (s) => (d.repeat ? (live && occKey ? isSubDone(live, occKey, s.id) : false) : s.done);
  const toggleSub = (s) => {
    if (d.repeat) onToggleSub(s.id);
    else set({ subtasks: d.subtasks.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x)) });
  };
  const addSub = () => {
    const v = newSub.trim();
    if (!v) return;
    set({ subtasks: [...d.subtasks, { id: uid(), title: v, done: false }] });
    setNewSub('');
  };

  const canSave = d.title.trim().length > 0;
  const save = () => {
    if (!canSave) return;
    onSave(buildPatch());
  };
  // 加到行事曆：有排時間卻沒設提醒的，自動設成「開始時」提醒
  const toCalendar = () => {
    if (!canSave) return;
    const p = buildPatch();
    if (p.start != null && p.remind == null) p.remind = 0;
    onCalendar(p);
  };
  const buildPatch = () => {
    const subs = d.subtasks.filter((s) => s.title.trim());
    return {
      title: d.title.trim(),
      icon: d.icon,
      color: d.color,
      date: d.date,
      start: d.start,
      duration: d.duration,
      notes: d.notes,
      subtasks: subs,
      repeat: d.repeat,
      remind: d.start == null ? null : d.remind,
    };
  };

  return (
    <Sheet
      title={isNew ? '新任務' : '編輯任務'}
      onClose={onClose}
      left={
        <button type="button" className="link" onClick={onClose}>
          取消
        </button>
      }
      right={
        <button type="button" className="link strong" disabled={!canSave} onClick={save}>
          {isNew ? '新增' : '儲存'}
        </button>
      }
    >
      <form
        className="editor"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <div className="ed-title" style={{ '--c': colorHex(d.color) }}>
          <button type="button" className="ed-icon" aria-label="選擇圖示" onClick={() => setPicker(!picker)}>
            {d.icon}
          </button>
          <input
            autoFocus={isNew && !d.title}
            value={d.title}
            onChange={(e) => set({ title: e.target.value })}
            placeholder="要做什麼？"
            aria-label="任務名稱"
            enterKeyHint="done"
          />
        </div>

        {picker && (
          <div className="emoji-grid">
            {EMOJIS.map((em) => (
              <button
                type="button"
                key={em}
                className={em === d.icon ? 'on' : ''}
                onClick={() => {
                  set({ icon: em });
                  setPicker(false);
                }}
              >
                {em}
              </button>
            ))}
            <input
              className="emoji-input"
              placeholder="或打任何 emoji"
              aria-label="自訂 emoji"
              onChange={(e) => {
                const g = firstGrapheme(e.target.value.trim());
                if (g) {
                  set({ icon: g });
                  setPicker(false);
                }
              }}
            />
          </div>
        )}

        <div className="colors" role="radiogroup" aria-label="顏色">
          {COLORS.map((c) => (
            <button
              type="button"
              key={c.id}
              role="radio"
              aria-checked={d.color === c.id}
              aria-label={settings.colorNames[c.id] || c.name}
              className={d.color === c.id ? 'on' : ''}
              style={{ '--c': c.hex }}
              onClick={() => set({ color: c.id })}
            />
          ))}
        </div>
        {settings.colorNames[d.color] && <div className="color-label">分類：{settings.colorNames[d.color]}</div>}

        <div className="field">
          <label>安排</label>
          <Segmented
            value={mode}
            onChange={setMode}
            options={[
              ['inbox', '收件匣'],
              ['day', '某天'],
              ['timed', '指定時間'],
            ]}
          />
        </div>

        {mode !== 'inbox' && (
          <div className="field row2">
            <label htmlFor="ed-date">日期</label>
            <input id="ed-date" type="date" value={d.date} onChange={(e) => e.target.value && set({ date: e.target.value })} />
          </div>
        )}

        {mode === 'timed' && (
          <>
            <div className="field row2">
              <label htmlFor="ed-start">開始</label>
              <div className="time-line">
                <input
                  id="ed-start"
                  type="time"
                  step="300"
                  value={fmtTime(d.start)}
                  onChange={(e) => {
                    const m = parseHHMM(e.target.value);
                    if (m != null) set({ start: m });
                  }}
                />
                <span className="muted">
                  到 {fmtTime(d.start + d.duration)}
                  {d.start + d.duration > 1440 ? '（隔天）' : ''}
                </span>
              </div>
            </div>
            <div className="field">
              <label>時長・{fmtDur(d.duration)}</label>
              <div className="chips">
                {DURS.map((m) => (
                  <button type="button" key={m} className={`chip ${d.duration === m ? 'on' : ''}`} onClick={() => set({ duration: m })}>
                    {m < 60 ? `${m}分` : `${m / 60}時`}
                  </button>
                ))}
                <input
                  className="chip-input"
                  type="number"
                  inputMode="numeric"
                  min="5"
                  max="1440"
                  step="5"
                  aria-label="自訂分鐘數"
                  value={d.duration}
                  onChange={(e) => {
                    const v = Math.round(Number(e.target.value));
                    if (v > 0 && v <= 1440) set({ duration: v });
                  }}
                />
                <span className="muted">分</span>
              </div>
            </div>
            {conflicts.length > 0 && (
              <div className="warn">⚠ 和{conflicts.map((o) => `「${o.task.title}」`).join('')}時間重疊</div>
            )}
          </>
        )}

        {mode !== 'inbox' && (
          <div className="field">
            <label htmlFor="ed-repeat">重複</label>
            <select id="ed-repeat" value={repeatKind} onChange={(e) => setRepeat(e.target.value)}>
              <option value="">不重複</option>
              <option value="daily">每天 / 每幾天</option>
              <option value="weekdays">平日（一到五）</option>
              <option value="weekly">每週指定星期</option>
              <option value="monthly">每月同一天</option>
            </select>
            {d.repeat?.freq === 'daily' && (
              <div className="sub-field">
                每
                <input
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max="30"
                  value={d.repeat.interval || 1}
                  onChange={(e) => set({ repeat: { ...d.repeat, interval: Math.max(1, Math.min(30, Number(e.target.value) || 1)) } })}
                  aria-label="間隔天數"
                />
                天一次
              </div>
            )}
            {d.repeat?.freq === 'weekly' && (
              <div className="days">
                {weekOrder.map((w) => {
                  const on = d.repeat.days.includes(w);
                  return (
                    <button
                      type="button"
                      key={w}
                      className={on ? 'on' : ''}
                      aria-pressed={on}
                      onClick={() => {
                        const days = on ? d.repeat.days.filter((x) => x !== w) : [...d.repeat.days, w];
                        if (days.length) set({ repeat: { ...d.repeat, days } });
                      }}
                    >
                      {WD[w]}
                    </button>
                  );
                })}
              </div>
            )}
            {d.repeat && (
              <div className="sub-field">
                結束日
                <input type="date" value={d.repeat.until || ''} min={d.date} onChange={(e) => set({ repeat: { ...d.repeat, until: e.target.value || null } })} />
                {d.repeat.until && (
                  <button type="button" className="link" onClick={() => set({ repeat: { ...d.repeat, until: null } })}>
                    不設
                  </button>
                )}
              </div>
            )}
            {d.repeat && <div className="muted small">{describeRepeat(d.repeat)}</div>}
          </div>
        )}

        {mode === 'timed' && (
          <div className="field row2">
            <label htmlFor="ed-remind">提醒</label>
            <select id="ed-remind" value={d.remind == null ? '' : String(d.remind)} onChange={(e) => set({ remind: e.target.value === '' ? null : Number(e.target.value) })}>
              {REMINDS.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </div>
        )}
        {mode !== 'inbox' && (
          <div className="cal-box">
            <button type="button" className="btn ghost cal-btn" disabled={!canSave} onClick={toCalendar}>
              📅 {isNew ? '新增並加到手機行事曆' : '加到手機行事曆'}
            </button>
            <div className="muted small">
              {mode === 'timed'
                ? `行事曆會在${d.remind == null || d.remind === 0 ? '開始時' : `開始前 ${d.remind} 分鐘`}準時提醒，App 關著也會響。`
                : '會加成整天的行事曆活動。'}
              {d.repeat ? '重複任務只要加一次。' : ''}改了時間要再加一次。
            </div>
          </div>
        )}

        <div className="field">
          <label>子任務</label>
          <div className="subs">
            {d.subtasks.map((s) => (
              <div key={s.id} className="sub">
                {(!d.repeat || (live && occKey)) && <Check done={subChecked(s)} color={colorHex(d.color)} onClick={() => toggleSub(s)} />}
                <input
                  value={s.title}
                  aria-label="子任務"
                  onChange={(e) => set({ subtasks: d.subtasks.map((x) => (x.id === s.id ? { ...x, title: e.target.value } : x)) })}
                />
                <button type="button" className="x" aria-label="刪除子任務" onClick={() => set({ subtasks: d.subtasks.filter((x) => x.id !== s.id) })}>
                  <Icon name="close" size={16} />
                </button>
              </div>
            ))}
            <div className="sub add">
              <span className="plus">＋</span>
              <input
                value={newSub}
                placeholder="新增子任務"
                aria-label="新增子任務"
                enterKeyHint="enter"
                onChange={(e) => setNewSub(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addSub();
                  }
                }}
                onBlur={addSub}
              />
            </div>
          </div>
        </div>

        <div className="field">
          <label htmlFor="ed-notes">備註</label>
          <textarea id="ed-notes" rows={3} value={d.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="想法、連結、地址…" />
        </div>

        {!isNew && (
          <div className="ed-actions">
            {d.date && (
              <button type="button" className="btn ghost" onClick={onFocus}>
                <Icon name="focus" size={18} /> 專注
              </button>
            )}
            <button type="button" className="btn ghost" onClick={onDuplicate}>
              <Icon name="copy" size={18} /> 複製
            </button>
            <button type="button" className="btn ghost danger" onClick={() => (initial.repeat && occKey ? setConfirmDel(!confirmDel) : confirmDel ? onDelete('all') : setConfirmDel(true))}>
              <Icon name="trash" size={18} /> {confirmDel && !(initial.repeat && occKey) ? '再按一次刪除' : '刪除'}
            </button>
          </div>
        )}
        {confirmDel && initial.repeat && occKey && (
          <div className="del-choices">
            <button type="button" className="btn ghost danger" onClick={() => onDelete('one')}>
              只刪這一天
            </button>
            <button type="button" className="btn ghost danger" onClick={() => onDelete('after')}>
              這天和之後
            </button>
            <button type="button" className="btn ghost danger" onClick={() => onDelete('all')}>
              整個系列
            </button>
          </div>
        )}
        <button type="submit" hidden />
      </form>
    </Sheet>
  );
}
