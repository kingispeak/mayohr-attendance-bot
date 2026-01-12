require('dotenv').config();
// const puppeteer = require('puppeteer');
const puppeteer = require('puppeteer-extra');
const StealthPlugin = require('puppeteer-extra-plugin-stealth');
const axios = require('axios');
const cron = require('node-cron'); // 引入定時任務套件

// 啟用插件 (這會自動隱藏 navigator.webdriver 等特徵)
puppeteer.use(StealthPlugin());

// ================= 設定區域 =================
const TG_TOKEN = process.env.TG_TOKEN;
const TG_CHAT_ID = process.env.TG_CHAT_ID;
const LINE_TOKEN = process.env.LINE_CHANNEL_ACCESS_TOKEN;
const LINE_USER_ID = process.env.LINE_USER_ID;

const USERNAME = process.env.MAYO_USERNAME;
const PASSWORD = process.env.MAYO_PASSWORD;

const LOGIN_URL = 'https://auth.mayohr.com/HRM/Account/Login';
const RECORDS_URL = 'https://apolloxe.mayohr.com/ta/personal/checkin/checkinrecords/workrecords';

const MAX_RETRIES = 5;         // 若未打卡，最多再檢查 5 次
const RETRY_DELAY_MIN = 1.5;    // 每次間隔 1.5 分鐘

// 檢查必要變數
if (!USERNAME || !PASSWORD) {
    console.error('❌ 錯誤：請確認 .env 內的帳號密碼已設定');
    process.exit(1);
}

// 產生一個隨機延遲時間 (min ~ max 毫秒)
const randomSleep = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

// ================= 輔助函式 =================

// 取得今天日期字串 (YYYY/MM/DD)
function getTodayDateString() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}/${month}/${day}`;
}

// 發送 Telegram
async function sendTelegramMessage(message) {
    if (!TG_TOKEN || !TG_CHAT_ID) return;
    try {
        await axios.post(`https://api.telegram.org/bot${TG_TOKEN}/sendMessage`, {
            chat_id: TG_CHAT_ID,
            text: message
        });
        console.log('✅ Telegram 通知已發送');
    } catch (error) {
        console.error('❌ Telegram 發送失敗:', error.message);
    }
}

// 發送 Line
async function sendLineMessage(message) {
    if (!LINE_TOKEN || !LINE_USER_ID) return;
    try {
        await axios.post('https://api.line.me/v2/bot/message/broadcast', {
            to: LINE_USER_ID,
            messages: [{ type: 'text', text: message }]
        }, {
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${LINE_TOKEN}`
            }
        });
        console.log('✅ Line 通知已發送');
    } catch (error) {
        console.error('❌ Line 發送失敗:', error.response ? error.response.data : error.message);
    }
}

// 整合發送 (同時發送 TG 和 Line)
async function notifyAll(message) {
    await sendTelegramMessage(message);
    await sendLineMessage(message);
}

// ================= 核心邏輯 =================

async function runCheckTask(currentRetry = 0) {
    console.log(`⏰ ${new Date().toLocaleString()} 開始執行排程任務... (重試次數: ${currentRetry}/${MAX_RETRIES})`);
    
    // 注意：在伺服器上執行時，通常建議用 headless: true
    const browser = await puppeteer.launch({ 
        headless: 'new',
        args: [
            '--no-sandbox', 
            '--disable-setuid-sandbox',
            '--window-size=1920,1080', // 🔹 修改點 3: 設定正常螢幕解析度
            '--disable-blink-features=AutomationControlled' // 額外關閉自動化特徵
        ]    
    });

    const page = await browser.newPage();
    let isClockedIn = false;

    try {
        // 設定偽裝的 User Agent (看起來像一般 Chrome)
        await page.setUserAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36');
        // 設定視窗大小 (Viewport)
        await page.setViewport({ width: 1920, height: 1080 });

        // 1. 登入
        console.log('🌐 前往登入頁面...');
        await page.goto(LOGIN_URL, { waitUntil: 'networkidle2' });
        // 隨機等待 1~2 秒，模擬人類看螢幕
        await new Promise(r => setTimeout(r, randomSleep(1000, 2000)));
        await page.waitForSelector('input[name="userName"]');
        await page.type('input[name="userName"]', USERNAME, { delay: randomSleep(50, 150) });
        await new Promise(r => setTimeout(r, randomSleep(500, 1000))); // 換欄位前停頓
        await page.type('input[name="password"]', PASSWORD, { delay: randomSleep(50, 150) });
        await new Promise(r => setTimeout(r, randomSleep(800, 1500))); // 點按鈕前停頓
        await page.click('.submit-btn');
        await page.waitForNavigation({ waitUntil: 'networkidle2' });

        // 隨機發呆一下再轉址，比較自然
        await new Promise(r => setTimeout(r, randomSleep(2000, 4000)));

        // 2. 查紀錄
        await page.goto(RECORDS_URL, { waitUntil: 'networkidle2' });
        
        // 等待表格載入，若沒載入也不要直接報錯，可能只是沒資料
        await page.waitForSelector('table tbody tr', { timeout: 10000 }).catch(() => {});

        const todayStr = getTodayDateString();
        
        const status = await page.evaluate((targetDate) => {
            const rows = document.querySelectorAll('table tbody tr');
            for (let row of rows) {
                const cells = row.querySelectorAll('td');
                if (cells.length >= 2) {
                    if (cells[0].innerText.trim() === targetDate) {
                        const checkInText = cells[1].innerText.trim();
                        return { 
                            found: true, 
                            clockedIn: checkInText && checkInText.length > 0, 
                            details: checkInText 
                        };
                    }
                }
            }
            return { found: false, clockedIn: false };
        }, todayStr);

        isClockedIn = status.clockedIn;

        // 3. 判斷
        if (isClockedIn) {
            console.log(`✅ [${todayStr}] 已打卡 (${status.details})，無需通知。`);
            await notifyAll(`✅ 提醒：MayoHR 顯示您今日 (${todayStr}) 完成上班打卡！`);
            if (currentRetry > 0) {
                await notifyAll(`✅ 終於！檢測到您已完成打卡。\n解除警報。`);
            }
        } else {
            console.log(`⚠️ [${todayStr}] 尚未打卡！`);

            if (currentRetry < MAX_RETRIES) {
                const nextTryTime = new Date(Date.now() + RETRY_DELAY_MIN * 60000).toLocaleTimeString();
                
                let msg = `⚠️ 警告：系統顯示您尚未打卡！(第 ${currentRetry + 1} 次提醒)\n`;
                msg += `將在 ${RETRY_DELAY_MIN} 分鐘後 (${nextTryTime}) 再次檢查。`;

                await notifyAll(msg);
                
                console.log(`⏳ 將在 ${RETRY_DELAY_MIN} 分鐘後進行第 ${currentRetry + 1} 次重試...`);
                // 設定計時器，時間到後「遞迴」呼叫自己，並將次數 +1
                setTimeout(() => {
                    runCheckTask(currentRetry + 1);
                }, RETRY_DELAY_MIN * 60 * 1000);
            } else {
                console.log('❌ 重試次數已達上限，停止檢查。');
                await notifyAll(`❌ 嚴重警告：已連續通知 ${MAX_RETRIES} 次但您仍未打卡。\n系統將停止提醒，請自求多福！`);
            }
        }

    } catch (error) {
        console.error('❌ 執行錯誤:', error);
        await notifyAll(`❌ 打卡檢查程式發生錯誤：${error.message}`);
    } finally {
        await browser.close();
        console.log('💤 任務結束，等待下次排程...');
    }
}

// ================= 排程設定 =================

console.log('🚀 打卡機器人已啟動，正在背景等待排程 (每天 08:30)...');

// Cron 語法：秒(選填) 分 時 日 月 星期
// '30 8 * * *' 代表：每天 8 點 30 分 執行
cron.schedule('30 8 * * *', () => {
    runCheckTask(0);
}, {
    timezone: "Asia/Taipei" // 設定時區非常重要
});

// 如果你想現在立刻測試一次，可以把下面這行取消註解：
// runCheckTask(0);