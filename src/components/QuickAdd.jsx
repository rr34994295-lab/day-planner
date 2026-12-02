import { useMemo, useState } from 'react';
import { fmtDur, fmtTime, relativeDayLabel } from '../lib/date.js';
import { describeRepeat } from '../lib/recur.js';
import { parseQuick } from '../lib/parse.js';
import { Sheet } from './common.jsx';

const EXAMPLES = ['明天 9:30 跑步 45分鐘', '下午2點到4點 寫報告', '每週一三五 晚上7點 健身 1小時', '週五 繳電話費', '買牛奶'];

/** 把解析結果變成要新增的任務欄位 */
export function draftFromText(text, today, defaultDate, settings) {
  const p = parseQuick(text, today);
  const date = p.date ?? (p.start != null ? defaultDate : null);
  return {
    title: p.title,
    icon: p.icon || (date ? '✅' : '📌'),
    date,
    start: date ? p.start : null,
    duration: p.duration ?? settings.defaultDuration,
    repeat: date ? p.repeat : null,
    remind: date && p.start != null ? settings.defaultRemind : null,
  };
}

export default function QuickAdd({ today, defaultDate, settings, onAdd, onDetail, onClose }) {
  const [text, setText] = useState('');
  const draft = useMemo(() => draftFromText(text, today, defaultDate, settings), [text, today, defaultDate, settings]);
  const ok = draft.title.trim().length > 0;

  const submit = (e) => {
    e?.preventDefault();
    if (ok) onAdd(draft);
  };

  return (
    <Sheet
      title="快速新增"
      onClose={onClose}
      className="quick"
      left={
        <button type="button" className="link" onClick={onClose}>
          取消
        </button>
      }
      right={
        <button type="button" className="link strong" disabled={!ok} onClick={submit}>
          新增
        </button>
      }
    >
      <form onSubmit={submit} className="quick-form">
        <input
          autoFocus
          className="quick-input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="打一句話，例如：明天 下午3點 開會 1小時"
          aria-label="用一句話描述任務"
          enterKeyHint="done"
        />
        {text.trim() && (
          <div className="parsed" aria-live="polite">
            <span className="tag strong">
              {draft.icon} {draft.title || '（還沒有名稱）'}
            </span>
            <span className="tag">📅 {draft.date ? relativeDayLabel(draft.date, today) : '收件匣'}</span>
            {draft.start != null && (
              <span className="tag">
                ⏰ {fmtTime(draft.start)}–{fmtTime(draft.start + draft.duration)}
              </span>
            )}
            {draft.start != null && <span className="tag">⏱ {fmtDur(draft.duration)}</span>}
            {draft.repeat && <span className="tag">↻ {describeRepeat(draft.repeat)}</span>}
          </div>
        )}
        <div className="quick-actions">
          <button type="button" className="btn ghost" disabled={!ok} onClick={() => onDetail(draft)}>
            更多設定…
          </button>
          <button type="submit" className="btn" disabled={!ok}>
            新增
          </button>
        </div>
        {!text && (
          <div className="examples">
            <div className="muted small">試試看（點一下帶入）：</div>
            {EXAMPLES.map((ex) => (
              <button type="button" key={ex} className="example" onClick={() => setText(ex)}>
                {ex}
              </button>
            ))}
            <div className="muted small">看得懂：今天/明天/後天/週五/下週一/12/25、9:30/下午3點/9點半、到/-（時間範圍）、45分鐘/1小時/半小時、每天/平日/每週一三五/每月15號。沒寫日期和時間的會進收件匣。</div>
          </div>
        )}
      </form>
    </Sheet>
  );
}
