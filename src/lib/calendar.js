// 把 .ics 交給手機行事曆。
// iPhone 主畫面 App 不接受 blob 下載，所以改成：先把檔案放進快取，
// 再在同一頁打開 ./cal/xxx.ics，由 service worker 以 text/calendar 回應，讓 iOS 跳出「加入行事曆」畫面。
import { download } from './ics.js';

export const ICS_CACHE = 'planner-ics'; // 名稱不能以 dayplanner- 開頭，否則 sw 更新時會被清掉

export const isIOS = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export const isStandaloneApp = () =>
  window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;

/**
 * @returns {Promise<'calendar'|'download'>}
 */
export async function openInCalendar(ics, slug) {
  const swReady = 'serviceWorker' in navigator && navigator.serviceWorker.controller && 'caches' in window;
  if (isIOS() && swReady) {
    const url = new URL(`cal/${slug}-${Date.now().toString(36)}.ics`, document.baseURI).href;
    const cache = await caches.open(ICS_CACHE);
    await cache.put(
      url,
      new Response(ics, {
        headers: {
          'Content-Type': 'text/calendar; charset=utf-8',
          'Content-Disposition': `inline; filename="${slug}.ics"`,
          // 萬一 iOS 把它當成文字頁面顯示，2 秒後自動回到 App
          Refresh: '2; url=../',
          'Cache-Control': 'no-store',
        },
      }),
    );
    location.assign(url);
    return 'calendar';
  }
  download(`${slug}.ics`, ics, 'text/calendar');
  return 'download';
}

/** App 啟動時清掉上次產生的暫存行事曆檔 */
export function clearCalendarCache() {
  if ('caches' in window) caches.delete(ICS_CACHE).catch(() => {});
}
