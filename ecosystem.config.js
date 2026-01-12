module.exports = {
  apps: [{
    name: "mayohr-bot",        // 應用程式名稱 (在 pm2 list 會看到這個名字)
    script: "./index.js",      // 執行的檔案
    watch: false,              // 是否監控檔案變更自動重啟 (建議 false，避免一直誤觸)
    autorestart: true,         // 如果程式崩潰，自動重啟
    max_memory_restart: "500M",// 如果記憶體吃到 500MB 自動重啟 (避免 Chrome 吃光資源)
    // Log 設定 (選填，不設也會有預設值)
    out_file: "./logs/out.log",
    error_file: "./logs/error.log",
    time: true,                // Log 前面加上時間戳記
  }]
}