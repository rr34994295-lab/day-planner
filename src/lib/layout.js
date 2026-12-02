// 把同一天重疊的任務排成並排欄位。
export function layoutDay(items, minDur = 20) {
  const list = items
    .filter((o) => o.task.start != null)
    .map((o) => ({ o, s: o.task.start, e: o.task.start + Math.max(o.task.duration, minDur) }))
    .sort((a, b) => a.s - b.s || b.e - a.e);
  const result = new Map();
  let cluster = [];
  let clusterEnd = -1;
  const flush = () => {
    const cols = [];
    for (const it of cluster) {
      let c = cols.findIndex((end) => end <= it.s);
      if (c === -1) {
        c = cols.length;
        cols.push(it.e);
      } else cols[c] = it.e;
      it.col = c;
    }
    for (const it of cluster) result.set(it.o.task.id, { col: it.col, cols: cols.length });
    cluster = [];
  };
  for (const it of list) {
    if (cluster.length && it.s >= clusterEnd) flush();
    cluster.push(it);
    clusterEnd = Math.max(clusterEnd, it.e);
  }
  if (cluster.length) flush();
  return result;
}

/** 兩個任務之間 >= minGap 分鐘的空檔 */
export function gapsOf(items, from, to, minGap = 30) {
  const blocks = items
    .filter((o) => o.task.start != null)
    .map((o) => [o.task.start, o.task.start + o.task.duration])
    .sort((a, b) => a[0] - b[0]);
  const gaps = [];
  let cur = from;
  for (const [s, e] of blocks) {
    if (s - cur >= minGap) gaps.push([cur, s]);
    cur = Math.max(cur, e);
  }
  if (to - cur >= minGap) gaps.push([cur, to]);
  return gaps;
}
