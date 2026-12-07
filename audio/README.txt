背景音樂放在這個資料夾（js/bgm.js）。六首隨機輪流播，一首播完停五秒左右再隨機換下一首（不會連著同一首）。

  mondstadt.m4a   蒙德〈風所愛之城〉
  liyue.m4a       璃月
  inazuma.m4a     稻妻
  sumeru.m4a      須彌
  fontaine.m4a    楓丹
  nodkrai.m4a     挪德卡萊（Nod-Krai）

出處（官方的 YouTube 影片）寫在 README.md 的「素材來源與署名」，參考頁（references.html）第 4 頁也有連結。
格式 m4a（AAC，128 kbps）。src/ 是原本下載的檔案（兩首是含影片的 mp4；至冬、寧靜的黃昏不用了），網頁用不到、不用繳交。
從影片取出聲音：ffmpeg -i 原檔.mp4 -vn -c:a aac -b:a 128k -movflags +faststart 新檔.m4a
注意：Windows 的檔名不分大小寫，輸出檔名不能和原檔只差大小寫（例如 Snezhnaya.m4a → snezhnaya.m4a），
      不然 ffmpeg 會把正在讀的原檔蓋掉。先把原檔移到 src/ 再轉。
讀不到的那首會直接跳過（主控台會有一個錯誤）。
要換曲、加曲：改 D2_index.html、references.html、author.html 裡的 <audio class="bgm">（三個檔案要一樣）。
