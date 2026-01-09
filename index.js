// 1. 引入 dotenv 設定 (這行一定要在最上面)
require('dotenv').config();

const puppeteer = require('puppeteer');
const axios = require('axios');

// ================= 設定區域 (改從環境變數讀取) =================

// Telegram 設定
const TG_TOKEN = process.env.TG_TOKEN;
const TG_CHAT_ID = process.env.TG_CHAT_ID;

// MayoHR 帳號設定
const USERNAME = process.env.MAYO_USERNAME;
const PASSWORD = process.env.MAYO_PASSWORD;

const LOGIN_URL = 'https://auth.mayohr.com/HRM/Account/Login';
const RECORDS_URL = 'https://apolloxe.mayohr.com/ta/personal/checkin/checkinrecords/workrecords';

// 檢查變數是否讀取成功 (避免忘記設 .env)
if (!TG_TOKEN || !USERNAME || !PASSWORD) {
    console.error('❌ 錯誤：找不到環境變數。請確認 .env 檔案已建立並填寫。');
    process.exit(1);
}

// ================= 輔助函式 =================

async function sendTelegramMessage(message) {
    const url = `https://api.telegram.org/bot${TG_TOKEN}/sendMessage`;
    try {
        await axios.post(url, {
            chat_id: TG_CHAT_ID,
            text: message
        });
        console.log('✅ Telegram 通知已發送！');
    } catch (error) {
        console.error('❌ 發送 Telegram 失敗:', error.message);
    }
}

function getTodayDateString() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}/${month}/${day}`;
}

// ================= 主程式 =================

(async () => {
    const browser = await puppeteer.launch({ 
        headless: false, 
        defaultViewport: null,
        args: ['--start-maximized'] 
    });

    const page = await browser.newPage();

    try {
        // --- 1. 登入步驟 ---
        console.log('🌐 前往登入頁面...');
        await page.goto(LOGIN_URL, { waitUntil: 'networkidle2' });

        console.log('🔑 輸入帳密...');
        await page.waitForSelector('input[name="userName"]');
        await page.type('input[name="userName"]', USERNAME);
        await page.type('input[name="password"]', PASSWORD);
        
        console.log('👆 點擊登入...');
        await page.click('.submit-btn');
        
        await page.waitForNavigation({ waitUntil: 'networkidle2' });
        console.log('✅ 登入成功');

        // --- 2. 導向打卡紀錄頁面 ---
        console.log('🌐 正在前往打卡紀錄頁面...');
        await page.goto(RECORDS_URL, { waitUntil: 'networkidle2' });

        await page.waitForSelector('table tbody tr', { timeout: 10000 }).catch(() => {
            console.log('⚠️ 找不到表格，可能是載入慢或今天還沒資料');
        });

        // --- 3. 解析表格資料 ---
        const todayStr = getTodayDateString();
        console.log(`📅 正在尋找今天的紀錄: ${todayStr}`);

        const status = await page.evaluate((targetDate) => {
            const rows = document.querySelectorAll('table tbody tr');
            
            for (let row of rows) {
                const cells = row.querySelectorAll('td');
                if (cells.length >= 2) {
                    const dateText = cells[0].innerText.trim();
                    const checkInText = cells[1].innerText.trim();

                    if (dateText === targetDate) {
                        if (checkInText && checkInText.length > 0) {
                            return { found: true, clockedIn: true, details: checkInText };
                        } else {
                            return { found: true, clockedIn: false };
                        }
                    }
                }
            }
            return { found: false, clockedIn: false };

        }, todayStr);

        // --- 4. 判斷與通知 ---
        console.log('🔍 檢查結果:', status);

        if (status.clockedIn) {
            console.log(`✅ 您已打卡！(${status.details})`);
        } else {
            console.log('⚠️ 尚未打卡！');
            let msg = `⚠️ 提醒：系統中找不到您今日 (${todayStr}) 的上班打卡紀錄！\n請盡快檢查：${RECORDS_URL}`;
            await sendTelegramMessage(msg);
        }

    } catch (error) {
        console.error('❌ 發生錯誤:', error);
        await sendTelegramMessage(`❌ 打卡檢查機器人發生錯誤：${error.message}`);
    } finally {
        console.log('👋 程式結束，關閉瀏覽器');
        await browser.close();
    }
})();