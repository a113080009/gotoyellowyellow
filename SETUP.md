# 黃黃投稿：一次性設定

> 圖庫管理與圖片裁切：原本設定完成後，請再依 `UPGRADE.md` 執行一次升級 SQL。

## 在線人數

首頁、圖鑑、投稿頁的導覽列會顯示「在線：N 人」。沿用現有 Supabase 公開設定及 Realtime Presence，不需新增資料表或執行 SQL，後台不納入計數。
同一個網站網址下、同一瀏覽器的分頁透過匿名 ID 合併算一人；手機、不同瀏覽器、無痕視窗或不同網站來源（例如 localhost 與 GitHub Pages）可能各算一人。
分頁留在背景仍可能算在線，離開及換頁後的數字可能稍有延遲。禁用 localStorage 時，退回每頁一個 ID。
只保留瀏覽器的隨機 ID，不保存進出歷史或個人資料。在線數是近似值，每個分頁仍各占一條 Realtime 連線。

Realtime client 使用固定版本的 Supabase JavaScript library，由 jsDelivr 非同步載入，不需 npm 或 build；不與管理員登入共用 session。
若 CDN、網路或 Realtime 不可用，顯示「在線人數暫不可用」，不影響抽卡、投稿或圖庫。若專案已關閉公開 Realtime 頻道，需由專案管理員確認相關設定。

測試：用一般視窗開兩個網站分頁，確認仍算 1 人；再用另一個瀏覽器開啟相同網址，應增加至 2 人。關閉該瀏覽器後等同步，數字應降回。
此功能會使用 Supabase 的 Realtime 連線與訊息額度。

平常使用只有兩個網址：朋友開 `contribute.html` 投稿；管理員開 `admin.html` 看圖、選等級、通過或拒絕。
朋友不用帳號，也不用再寄信。通過後重新開啟首頁，就能抽到新圖片。

原本圖片仍放在 `assets/images/`；新投稿圖片保存在 Supabase，不需要再逐張上傳 GitHub。
網站仍然是 HTML、CSS、JavaScript，可照原本方式部署到 GitHub Pages，不需要 npm 或 build。

## 1. 建立 Supabase 專案，貼上資料庫設定

1. 到 <https://supabase.com/dashboard> 建立專案。由網站擁有者持有專案較方便交接。
2. 開啟 **SQL Editor**，新增查詢。
3. 貼上本專案 `supabase/setup.sql` 的全部內容，按 **Run**。

這段只在新專案執行一次，會建立圖庫、待審清單、管理員清單和圖片空間。
不要將圖片 bucket 改成 public，待審圖片會透過目前的 private 設定隔開。
若執行失敗，整個 transaction 會回復；先處理錯誤，不要改成忽略錯誤繼續執行。

## 2. 開啟接收投稿的功能

1. 在 Supabase 開啟 **Edge Functions**，使用網頁 editor 新增 function，名稱填 **`submit-image`**。
2. 將 `supabase/functions/submit-image/index.ts` 的全部內容貼入 editor，部署。
3. 在這個 function 的設定中，關閉 **Verify JWT / Enforce JWT Verification**。因為朋友不登入，這個接收投稿的入口需要允許匿名呼叫。

不用額外填 secret。程式會使用 Supabase 內建的 `SUPABASE_URL` 和 `SUPABASE_SERVICE_ROLE_KEY`；後者只在雲端 function 使用，不能貼進網站設定或 GitHub。

官方網頁 editor 教學：<https://supabase.com/docs/guides/functions/quickstart-dashboard>

若原本就有 Supabase CLI，也可以在專案根目錄執行 `supabase functions deploy submit-image --project-ref YOUR_PROJECT_REF --no-verify-jwt`；不需要為此另外安裝 CLI。

## 3. 連接網站

到 Supabase 專案的 **Connect / API Keys** 找到 Project URL 和 **publishable key**（舊專案可用 `anon` key），填入 `supabase-config.js`：

```js
window.YELLOW_CLOUD_CONFIG = {
  url: "https://你的專案代碼.supabase.co",
  publishableKey: "你的 publishable key",
};
```

這兩項是公開設定，可以跟網站一起上傳 GitHub。**不能用 secret key 或 service_role key 代替。**
保持原本 GitHub Pages 的發布方式即可；不需要新增 GitHub Actions 或 GitHub 寫入憑證。

設定空白時，原本抽卡與圖鑑仍可用，投稿按鈕則顯示尚未開放。

## 4. 建立管理員帳號

1. 在 Supabase 的 **Authentication → Users → Add user / Create new user** 建立一個 Email 和密碼帳號，勾選自動確認 Email。
2. 複製新帳號的 **User UID**。
3. 在 SQL Editor 執行以下內容，把範例換成真正的 UID：

```sql
insert into public.gallery_admins (user_id)
values ('這裡換成管理員的 User UID');
```

4. 開啟網站的 `admin.html`，用剛才的 Email 和密碼登入。

朋友不需要建立帳號。管理員登入後，每張投稿都有圖片、分類、簡介和等級；按「通過並發布」就完成，不用處理技術設定。
需要第二位管理員時，重複這一步即可。

## 第一次試用

1. 用 `contribute.html` 選一張測試圖片並送出，應顯示投稿成功。
2. 在未審核前，首頁和圖鑑不應增加這張圖片。
3. 管理員開啟 `admin.html`，設定等級並通過。
4. 重新整理首頁，卡池就會包含新圖片。圖鑑仍需抽到後才會解鎖。
5. 再送一張並拒絕，確認不會加入卡池。

本機預覽可執行 `python -m http.server 8000`，再開啟 <http://localhost:8000>。正式投稿仍需先完成 Supabase 設定。
程式驗證可執行 `node --test tests/cloud.test.cjs tests/submission.test.cjs`，不需安裝套件。

## 幾個簡單的使用規則

- 圖片接受 JPG、PNG、WebP，原檔最多 10 MB；瀏覽器會轉成最長邊 1600 px 的 JPEG，移除原檔 EXIF，透明背景會變白，動畫只保留靜態畫面。
- 新投稿先進待審區，只有管理員能讀取。通過後，任何玩家都可以讀取該圖片與卡片資料。
- 稀有度沿用原本 R、SR、SSR、UR 的標籤與效果，不另外改變抽卡機率。
- 管理頁每次顯示最早 50 張待審圖片；處理完後按重新整理即可看到後續投稿。
- 同一網路每小時最多嘗試投稿 20 次，全站一天最多 100 次，避免誤操作大量占用空間。超出時稍後再試即可。匿名入口不是身分驗證，適用目前朋友間分享的規模。
- 拒絕的圖片不公開，但第一版不自動刪檔。必要時由你在 Supabase Storage 手動處理個別圖片；失敗的網路請求也可能留下未登記的圖片。
- 圖片使用限時網址：管理員預覽過期可按重新整理；玩家頁面會定期更新圖片網址。
- Supabase 服務或額度不可用時，新投稿和新圖庫會受影響；原本的本地圖片仍可抽。服務方案與額度以 Supabase Dashboard 為準。
- 本版沒有新增下架、修改已發布圖片或簡介、通知信或玩家帳號系統；稀有度管理及審核前裁切請依 `UPGRADE.md` 完成升級。若誤發布，由協助維護的人在 Supabase 刪除對應 `gallery_cards` 資料；已簽發的圖片網址最長仍可用一小時。

## 交給朋友的說明

「到投稿頁選照片、填暱稱和一句簡介，再按送出就好了。管理員到審核頁登入，看完照片、選好等級，按通過就會自動加入圖庫，不需要再上傳 GitHub。」
