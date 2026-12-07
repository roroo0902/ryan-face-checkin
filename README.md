# 瑞恩中醫診所｜減重期間臉部變化自評

繁體中文四題候診問卷。第一題詢問最近一個月的體重變化，第二題可複選實際觀察到的臉部變化，第三、四題記錄體重管理方式與生活習慣。患者可以返回改答、出示醫師摘要，或透過瀏覽器列印。

答案只存在目前分頁的記憶體中。程式不傳送作答內容、不設分析追蹤，重新整理或重新填寫會清空答案。「查看門診時間」會另開公開的院所時段查詢頁。

## 本機查看

在專案目錄執行 `python3 -m http.server 8080 --directory docs`，以瀏覽器開啟 http://localhost:8080 。

## 測試

執行 `node --test test/model.test.mjs`。測試涵蓋各臉部選項的背景組合、多選、互斥選項、改答與資料清空。

## GitHub Pages

靜態網站的入口為 `docs/index.html`。在 GitHub 專案的 Settings → Pages 選擇 Deploy from a branch，來源選 main 與 /docs。無須安裝依賴或設定密鑰。
