// 匯出 .ics 行事曆檔：可以匯入 Google / Apple 行事曆，讓系統負責準時提醒。
import { addDays } from './date.js';

const esc = (s) =>
  String(s || '')
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/([,;])/g, '\\$1');
const ymd = (k) => k.replace(/-/g, '');
const hm = (min) => `${String(Math.floor(min / 60)).padStart(2, '0')}${String(min % 60).padStart(2, '0')}00`;
const BYDAY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

function stamp(min, key) {
  // 超過午夜的結束時間往後推一天
  const days = Math.floor(min / 1440);
  return `${ymd(addDays(key, days))}T${hm(min % 1440)}`;
}

// RFC 5545：每行最多 75 bytes，超過要折行
function fold(line) {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const out = [];
  let cur = '';
  let len = 0;
  for (const ch of line) {
    const b = enc.encode(ch).length;
    if (len + b > (out.length ? 74 : 75)) {
      out.push(cur);
      cur = '';
      len = 0;
    }
    cur += ch;
    len += b;
  }
  out.push(cur);
  return out.join('\r\n ');
}

function rrule(r) {
  let s;
  if (r.freq === 'daily') s = `FREQ=DAILY;INTERVAL=${r.interval || 1}`;
  else if (r.freq === 'weekdays') s = 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR';
  else if (r.freq === 'weekly') s = `FREQ=WEEKLY;BYDAY=${r.days.map((d) => BYDAY[d]).join(',')}`;
  else if (r.freq === 'monthly') s = 'FREQ=MONTHLY';
  else return null;
  if (r.until) s += `;UNTIL=${ymd(r.until)}T235959`;
  return s;
}

/** @param {{all?: boolean}} opts all=true 時連已完成／過去的任務也輸出（單一任務加到行事曆用） */
export function buildICS(tasks, today, opts = {}) {
  const now = new Date();
  const dtstamp = `${now.getUTCFullYear()}${String(now.getUTCMonth() + 1).padStart(2, '0')}${String(now.getUTCDate()).padStart(2, '0')}T${String(now.getUTCHours()).padStart(2, '0')}${String(now.getUTCMinutes()).padStart(2, '0')}00Z`;
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//day-planner//personal//ZH', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  for (const t of tasks) {
    if (!t.date) continue;
    if (!opts.all && !t.repeat && (t.done || t.date < today)) continue;
    if (!opts.all && t.repeat && t.repeat.until && t.repeat.until < today) continue;
    L.push('BEGIN:VEVENT', `UID:${t.id}@day-planner`, `DTSTAMP:${dtstamp}`, `SUMMARY:${esc(`${t.icon} ${t.title}`)}`);
    if (t.start == null) {
      L.push(`DTSTART;VALUE=DATE:${ymd(t.date)}`, `DTEND;VALUE=DATE:${ymd(addDays(t.date, 1))}`);
    } else {
      L.push(`DTSTART:${stamp(t.start, t.date)}`, `DTEND:${stamp(t.start + t.duration, t.date)}`);
    }
    if (t.repeat) {
      const rr = rrule(t.repeat);
      if (rr) L.push(`RRULE:${rr}`);
      for (const k of t.skips || []) {
        L.push(t.start == null ? `EXDATE;VALUE=DATE:${ymd(k)}` : `EXDATE:${stamp(t.start, k)}`);
      }
    }
    const desc = [t.notes, ...t.subtasks.map((s) => `☐ ${s.title}`)].filter(Boolean).join('\n');
    if (desc) L.push(`DESCRIPTION:${esc(desc)}`);
    if (t.remind != null && t.start != null) {
      L.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(t.title)}`, `TRIGGER:-PT${t.remind}M`, 'END:VALARM');
    }
    L.push('END:VEVENT');
  }
  L.push('END:VCALENDAR');
  return L.map(fold).join('\r\n') + '\r\n';
}

export function download(filename, text, type) {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
