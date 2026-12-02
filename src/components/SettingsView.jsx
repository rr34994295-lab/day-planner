import { useRef, useState } from 'react';
import { COLORS, defaultSettings } from '../lib/store.js';
import { buildICS, download } from '../lib/ics.js';
import { isIOS, openInCalendar } from '../lib/calendar.js';
import { notifyPermission, requestNotify, showNotification } from '../lib/notify.js';
import { isStandalone } from '../hooks.js';
import { Segmented } from './common.jsx';

export default function SettingsView({ state, today, dispatch, api, installEvt, clearInstall }) {
  const s = state.settings;
  const set = (patch) => dispatch({ type: 'settings', patch });
  const fileRef = useRef(null);
  const [perm, setPerm] = useState(notifyPermission());
  const ios = isIOS();

  const enableNotify = async () => {
    const p = await requestNotify();
    setPerm(p);
    if (p === 'granted') {
      set({ notify: true });
      api.toast('通知已開啟');
    } else if (p === 'denied') api.toast('通知被拒絕了，要到瀏覽器的網站設定裡打開');
  };

  const exportJSON = () => {
    download(`時間軸備份-${today}.json`, JSON.stringify(state, null, 2), 'application/json');
  };
  const importJSON = async (file) => {
    try {
      const data = JSON.parse(await file.text());
      if (!Array.isArray(data.tasks)) throw new Error('格式不對');
      if (!confirm(`要用備份檔裡的 ${data.tasks.length} 個任務取代目前所有資料嗎？`)) return;
      dispatch({ type: 'replace', state: data });
      api.toast('已還原備份');
    } catch (e) {
      api.toast(`匯入失敗：${e.message}`);
    }
  };

  return (
    <div className="view">
      <header className="topbar">
        <div className="titles">
          <h1>設定</h1>
          <span className="sub">資料只存在這支手機的瀏覽器裡</span>
        </div>
      </header>
      <div className="scroll settings">
        {!isStandalone() && (
          <section className="card">
            <h3>安裝到主畫面</h3>
            {installEvt ? (
              <button
                type="button"
                className="btn"
                onClick={async () => {
                  installEvt.prompt();
                  await installEvt.userChoice;
                  clearInstall();
                }}
              >
                安裝 App
              </button>
            ) : ios ? (
              <p className="small">用 Safari 開這個網址 → 點下方「分享」按鈕 → 「加入主畫面」。</p>
            ) : (
              <p className="small">Android Chrome：右上角 ⋮ → 「安裝應用程式」或「加到主畫面」。</p>
            )}
            <p className="muted small">安裝後會像一般 App 一樣全螢幕開啟，也能離線使用。</p>
          </section>
        )}

        <section className="card">
          <h3>準時提醒（用手機行事曆）</h3>
          <p className="small">
            {ios ? 'iPhone 的網頁 App 切到背景就會暫停，沒辦法自己準時跳通知。' : '網頁 App 關掉時沒辦法自己準時跳通知。'}
            把任務加到手機行事曆，由行事曆負責提醒，App 關著、手機鎖屏也會響。
          </p>
          <p className="small">
            單一任務：打開任務 → 按「📅 加到手機行事曆」。
            <br />
            一次全部：按下面的按鈕（重複任務只要加一次）。
          </p>
          <div className="btn-col">
            <button
              type="button"
              className="btn"
              onClick={async () => {
                const how = await openInCalendar(buildICS(state.tasks, today), 'all-tasks');
                if (how === 'download') api.toast('已下載 .ics，打開它就能加到行事曆');
              }}
            >
              📅 全部任務加到手機行事曆
            </button>
          </div>
          <p className="muted small">同一個任務加兩次，行事曆裡可能會出現兩筆，刪掉一筆就好。</p>
        </section>

        <section className="card">
          <h3>外觀</h3>
          <Segmented
            value={s.theme}
            onChange={(theme) => set({ theme })}
            options={[
              ['system', '跟隨系統'],
              ['light', '淺色'],
              ['dark', '深色'],
            ]}
          />
          <div className="set-row">
            <span>一週從哪天開始</span>
            <Segmented
              value={s.weekStart}
              onChange={(weekStart) => set({ weekStart })}
              options={[
                [1, '週一'],
                [0, '週日'],
              ]}
            />
          </div>
          <div className="set-row">
            <span>時間軸顯示</span>
            <span className="inline">
              <select value={s.dayStart} onChange={(e) => set({ dayStart: Number(e.target.value) })} aria-label="時間軸開始">
                {Array.from({ length: 13 }, (_, h) => (
                  <option key={h} value={h}>
                    {h}:00
                  </option>
                ))}
              </select>
              到
              <select value={s.dayEnd} onChange={(e) => set({ dayEnd: Number(e.target.value) })} aria-label="時間軸結束">
                {Array.from({ length: 13 }, (_, i) => i + 12).map((h) => (
                  <option key={h} value={h}>
                    {h}:00
                  </option>
                ))}
              </select>
            </span>
          </div>
          <div className="set-row">
            <span>時間軸縮放</span>
            <input type="range" min="40" max="120" step="8" value={s.hourHeight} onChange={(e) => set({ hourHeight: Number(e.target.value) })} aria-label="每小時高度" />
          </div>
        </section>

        <section className="card">
          <h3>新任務預設值</h3>
          <div className="set-row">
            <span>預設時長</span>
            <select value={s.defaultDuration} onChange={(e) => set({ defaultDuration: Number(e.target.value) })}>
              {[15, 30, 45, 60, 90].map((m) => (
                <option key={m} value={m}>
                  {m} 分鐘
                </option>
              ))}
            </select>
          </div>
          <div className="set-row">
            <span>預設提醒</span>
            <select value={s.defaultRemind == null ? '' : s.defaultRemind} onChange={(e) => set({ defaultRemind: e.target.value === '' ? null : Number(e.target.value) })}>
              <option value="">不提醒</option>
              <option value="0">開始時</option>
              <option value="5">5 分鐘前</option>
              <option value="10">10 分鐘前</option>
              <option value="15">15 分鐘前</option>
            </select>
          </div>
        </section>

        <section className="card">
          <h3>App 開著時的通知</h3>
          {perm === 'unsupported' ? (
            <p className="small">{ios ? '要先「加入主畫面」，再從主畫面打開 App，這裡才會出現開啟按鈕。' : '這個瀏覽器不支援通知。'}</p>
          ) : s.notify && perm === 'granted' ? (
            <>
              <p className="small">已開啟。App 開著或剛切到背景時，會在任務開始前跳通知。</p>
              <div className="btn-row">
                <button type="button" className="btn ghost" onClick={() => showNotification('🔔 測試通知', '看到這個就代表通知正常', 'test')}>
                  送一則測試
                </button>
                <button type="button" className="btn ghost" onClick={() => set({ notify: false })}>
                  關閉
                </button>
              </div>
            </>
          ) : (
            <button type="button" className="btn" onClick={enableNotify}>
              開啟通知
            </button>
          )}
          <p className="muted small">只有 App 正開在螢幕上時才會跳，準時提醒請用上面的行事曆。</p>
        </section>

        <section className="card">
          <h3>顏色分類</h3>
          <p className="muted small">幫顏色取名字，統計頁就會用這個名字分類。</p>
          <div className="color-names">
            {COLORS.map((c) => (
              <label key={c.id} className="color-name">
                <i style={{ background: c.hex }} />
                <input value={s.colorNames[c.id] || ''} placeholder={c.name} onChange={(e) => set({ colorNames: { ...s.colorNames, [c.id]: e.target.value } })} />
              </label>
            ))}
          </div>
        </section>

        <section className="card">
          <h3>資料</h3>
          <div className="btn-col">
            <button type="button" className="btn ghost" onClick={exportJSON}>
              下載備份（.json）
            </button>
            <button type="button" className="btn ghost" onClick={() => fileRef.current.click()}>
              從備份還原…
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={(e) => {
                const f = e.target.files[0];
                e.target.value = '';
                if (f) importJSON(f);
              }}
            />
            <button
              type="button"
              className="btn ghost danger"
              onClick={() => {
                if (confirm('確定要刪除所有任務和設定嗎？這個動作無法復原（建議先下載備份）。')) {
                  dispatch({ type: 'replace', state: { settings: defaultSettings, tasks: [] } });
                  api.toast('已清空');
                }
              }}
            >
              清空所有資料
            </button>
          </div>
          <p className="muted small">資料只存在這支手機，換手機或清除瀏覽器資料前請先下載備份。</p>
        </section>

        <p className="muted small center">我的時間軸 · v1.0 · {state.tasks.length} 個任務</p>
      </div>
    </div>
  );
}
