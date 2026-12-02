import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseQuick } from '../src/lib/parse.js';
import { occursOn } from '../src/lib/recur.js';

const BASE = '2026-12-02'; // 週三

const cases = [
  ['明天 9:30 跑步 45分鐘', { title: '跑步', date: '2026-12-03', start: 570, duration: 45, icon: '🏃' }],
  ['下午3點 開會 1小時', { title: '開會', date: null, start: 900, duration: 60, icon: '💼' }],
  ['9點半 讀書 半小時', { title: '讀書', start: 570, duration: 30 }],
  ['9點30分鐘 冥想', { title: '冥想', start: 540, duration: 30 }],
  ['九點十五分 吃藥', { title: '吃藥', start: 555, icon: '💊' }],
  ['下午2點到4點 寫報告', { title: '寫報告', start: 840, duration: 120 }],
  ['10:00-11:30 會議', { title: '會議', start: 600, duration: 90 }],
  ['11點到1點 午休', { title: '午休', start: 660, duration: 120 }],
  ['今晚 8點 看電影', { title: '看電影', date: BASE, start: 1200 }],
  ['買牛奶', { title: '買牛奶', date: null, start: null, duration: null, repeat: null }],
  ['週五 交報告', { title: '交報告', date: '2026-12-04', start: null }],
  ['下週一 10am 面試', { title: '面試', date: '2026-12-07', start: 600 }],
  ['12/25 聖誕節', { title: '聖誕節', date: '2026-12-25' }],
  ['1/5 回診', { title: '回診', date: '2027-01-05' }],
  ['3天後 繳費', { title: '繳費', date: '2026-12-05', icon: '💳' }],
  ['每天 7:00 起床 15分', { title: '起床', date: BASE, start: 420, duration: 15, repeat: { freq: 'daily', interval: 1 }, icon: '⏰' }],
  ['平日 早上8點 通勤 1個半小時', { title: '通勤', start: 480, duration: 90, repeat: { freq: 'weekdays' } }],
  ['每週一三五 晚上7點 健身 1.5h', { title: '健身', date: '2026-12-02', start: 1140, duration: 90, repeat: { freq: 'weekly', days: [1, 3, 5] } }],
  ['每週二 倒垃圾', { title: '倒垃圾', date: '2026-12-08', repeat: { freq: 'weekly', days: [2] } }],
  ['每月15號 繳房租', { title: '繳房租', date: '2026-12-15', repeat: { freq: 'monthly' } }],
];

for (const [input, expected] of cases) {
  test(input, () => {
    const r = parseQuick(input, BASE);
    for (const [k, v] of Object.entries(expected)) assert.deepEqual(r[k], v, `${k} of "${input}" → ${JSON.stringify(r)}`);
  });
}

test('recurrence rules', () => {
  const daily2 = { date: '2026-12-01', repeat: { freq: 'daily', interval: 2 }, skips: ['2026-12-05'] };
  assert.equal(occursOn(daily2, '2026-12-03'), true);
  assert.equal(occursOn(daily2, '2026-12-04'), false);
  assert.equal(occursOn(daily2, '2026-12-05'), false); // skipped
  assert.equal(occursOn(daily2, '2026-11-29'), false); // before start
  const wk = { date: '2026-12-02', repeat: { freq: 'weekdays', until: '2026-12-10' } };
  assert.equal(occursOn(wk, '2026-12-05'), false); // Sat
  assert.equal(occursOn(wk, '2026-12-07'), true);
  assert.equal(occursOn(wk, '2026-12-11'), false); // after until
  const m = { date: '2026-01-31', repeat: { freq: 'monthly' } };
  assert.equal(occursOn(m, '2026-02-28'), false);
  assert.equal(occursOn(m, '2026-03-31'), true);
  assert.equal(occursOn({ date: '2026-12-02', repeat: null }, '2026-12-02'), true);
  assert.equal(occursOn({ date: null, repeat: null }, '2026-12-02'), false);
});
