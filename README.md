# MayoHR 自動打卡檢查機器人 (MayoHR Attendance Bot)

[![Node.js CI](https://github.com/kingispeak/mayohr-attendance-bot/actions/workflows/ci.yml/badge.svg)](https://github.com/kingispeak/mayohr-attendance-bot/actions/workflows/ci.yml)

這是一個基於 Node.js 開發的自動化工具，專為使用 **MayoHR (Apollo)** 人資系統的公司員工設計。

本程式模擬真人瀏覽行為，並具備隱身模式以防止被系統偵測為自動化機器人，每日定時自動登入 MayoHR 系統，檢查當日的打卡紀錄。如果發現尚未打卡，將會重新檢查打卡狀態，自動透過 **Telegram** 或 **Line** 持續發送通知提醒，避免忘記打卡造成的困擾。

## 功能介紹

* **隱身模式**：整合 `puppeteer-extra` 與 `plugin-stealth`，自動隱藏 WebDriver 特徵，降低被 WAF 或防火牆封鎖的風險。
* **操作模擬**：模擬真人打字速度（隨機延遲）、操作間隔停頓，避免因操作過快而被識別為機器人。
* **定時任務**：內建排程系統 (Cron)，預設於每日 **08:30** 自動執行檢查。
* **自動登入**：模擬瀏覽器行為，自動處理 MayoHR 登入流程。
* **打卡檢查**：解析打卡紀錄表格，判斷當日是否已有上班打卡紀錄。
* **重試提醒**：若偵測到未打卡，系統將進入重試模式（預設每 **10 分鐘**檢查一次，最多 **5 次**），直到您打卡成功。
* **推播通知**：支援 **Telegram** 與 **Line Bot** 推播通知。
* **背景執行**：整合 **PM2** 流程管理工具，穩定在背景運作，具備自動重啟功能。

## 執行環境

在開始之前，請確保您的電腦或伺服器已安裝以下軟體：

* **Node.js**: 建議版本 v16.0.0 以上
* **npm**: 通常隨 Node.js 一同安裝
* **Google Chrome** (選用): Puppeteer 會自動下載 Chromium，但若在伺服器環境可能需要額外依賴庫。

## 安裝與設定

### 1. 下載專案與安裝套件

```bash
# 進入專案資料夾
cd mayohr-attendance-bot

# 安裝所有必要套件 (包含本地端 PM2)
npm install
```

### 2. 環境變數設定 (.env)

本專案使用環境變數來管理敏感資訊。請複製範例檔並填入您的資訊：

```bash
# 複製範例檔案
cp .env.example .env
```

接著編輯 .env 檔案，填入以下資訊：

```env
# ================= 訊息通知設定 =================
# Telegram Bot (若不使用可留空)
TG_TOKEN=你的_Telegram_Bot_Token
TG_CHAT_ID=你的_Telegram_Chat_ID

# Line Bot (若不使用可留空)
LINE_CHANNEL_ACCESS_TOKEN=你的_Line_Channel_Access_Token
LINE_USER_ID=你的_Line_User_ID

# ================= MayoHR 帳號設定 =================
MAYO_USERNAME=你的公司帳號/員工編號
MAYO_PASSWORD=你的登入密碼
```

## 使用指令說明

本專案已將 PM2 整合至 npm scripts 中，您不需要在全域安裝 PM2 即可使用。

### 啟動機器人
啟動後，程式會在背景執行，並等待每日 08:30 自動運作。

```Bash
npm run start
```

### 查看運作狀態
查看目前機器人是否在線上 (Online)。

```Bash
npm run status
```

### 查看執行紀錄 (Logs)
查看程式的即時輸出日誌 (包含打卡檢查結果、錯誤訊息)。 按 Ctrl + C 可離開查看模式（程式仍會繼續執行）。

```Bash
npm run logs
```

### 重啟機器人
當你修改了程式碼或 .env 設定後，請執行此指令套用變更。

```Bash
npm run restart
```

### 停止機器人
停止背景任務。

```Bash
npm run stop
```

### 移除機器人
停止並從 PM2 清單中移除。

```Bash
npm run delete
```

## 專案結構

```
mayohr-attendance-bot/
├── node_modules/       # 依賴套件
├── logs/               # PM2 產生的日誌檔 (out.log, error.log)
├── .env                # 設定檔
├── .env.example        # 環境變數範本
├── .gitignore          # Git 忽略清單
├── ecosystem.config.js # PM2 設定檔
├── index.js            # 主程式邏輯 (Puppeteer + Cron)
├── package.json        # 專案資訊與 Scripts 設定
└── README.md           # 說明文件
```

## 技術堆疊

* **Puppeteer**: 網頁自動化與爬蟲
* **Puppeteer Extra**: 強化版爬蟲框架
* **Stealth Plugin**: 隱藏機器人特徵
* **Node-cron**: 定時任務排程
* **PM2**: Node.js 進程管理 (Process Manager)
* **Axios**: 發送 HTTP 請求 (Line/Telegram API)
* **Dotenv**: 環境變數管理

## 🧪 自動化測試

本專案使用 **Jest** 進行單元測試，確保日期處理邏輯與通知發送功能正常運作。

### 執行測試
在本地端執行以下指令，即可檢查程式邏輯是否正確：
```bash
npm test
```

## 免責聲明
本工具僅供個人輔助使用，請確保您的使用行為符合貴公司的資訊安全政策與工作規範。開發者不對因使用本工具而產生的任何打卡異常或帳號問題負責