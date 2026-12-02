import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildICS } from '../src/lib/ics.js';
import { layoutDay, gapsOf } from '../src/lib/layout.js';

test('ics export', () => {
  const tasks = [
    { id: 'a', title: '開會, 週報', icon: '💼', date: '2026-12-03', start: 23 * 60 + 30, duration: 60, notes: '第一行\n第二行', subtasks: [{ id: 's', title: '簡報' }], repeat: { freq: 'weekly', days: [1, 4] }, skips: ['2026-12-07'], remind: 10 },
    { id: 'b', title: '全天', icon: '📌', date: '2026-12-05', start: null, duration: 30, notes: '', subtasks: [], repeat: null, remind: null },
    { id: 'c', title: '過去', icon: '📌', date: '2026-11-01', start: 60, duration: 30, notes: '', subtasks: [], repeat: null, remind: null },
  ];
  const ics = buildICS(tasks, '2026-12-02');
  assert.ok(ics.includes('SUMMARY:💼 開會\\, 週報'));
  assert.match(ics, /DTSTART:20261203T233000/);
  assert.match(ics, /DTEND:20261204T003000/); // 跨午夜
  assert.match(ics, /RRULE:FREQ=WEEKLY;BYDAY=MO,TH/);
  assert.match(ics, /EXDATE:20261207T233000/);
  assert.match(ics, /TRIGGER:-PT10M/);
  assert.ok(ics.includes('DESCRIPTION:第一行\\n第二行\\n☐ 簡報'));
  assert.match(ics, /DTSTART;VALUE=DATE:20261205/);
  assert.doesNotMatch(ics, /過去/);
  for (const line of ics.split('\r\n')) assert.ok(new TextEncoder().encode(line).length <= 75, line);
});

test('overlap layout and gaps', () => {
  const o = (id, start, duration) => ({ task: { id, start, duration } });
  const items = [o('a', 540, 60), o('b', 570, 60), o('c', 720, 30)];
  const L = layoutDay(items);
  assert.deepEqual(L.get('a'), { col: 0, cols: 2 });
  assert.deepEqual(L.get('b'), { col: 1, cols: 2 });
  assert.deepEqual(L.get('c'), { col: 0, cols: 1 });
  assert.deepEqual(gapsOf(items, 540, 750, 30), [[630, 720]]);
});
