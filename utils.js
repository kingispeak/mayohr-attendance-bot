const axios = require('axios');

// 取得今天日期字串 (YYYY/MM/DD)
function getTodayDateString() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}/${month}/${day}`;
}

// 產生一個隨機延遲時間 (min ~ max 毫秒)
const randomSleep = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

async function notifyAll(message, config) {
    // 解構賦值：從 config 取出變數
    const { tgToken, tgChatId, lineToken, lineUserId } = config;

    // 1. 發送 Telegram
    if (tgToken && tgChatId) {
        try {
            await axios.post(`https://api.telegram.org/bot${tgToken}/sendMessage`, {
                chat_id: tgChatId,
                text: message
            });
            console.log('✅ Telegram 通知已發送');
        } catch (error) {
            console.error('❌ Telegram 發送失敗:', error.message);
        }
    }

    // 2. 發送 Line
    if (lineToken && lineUserId) {
        try {
            // 注意：指定 User ID 必須使用 'push' 而非 'broadcast'
            await axios.post('https://api.line.me/v2/bot/message/broadcast', {
                to: lineUserId,
                messages: [{ type: 'text', text: message }]
            }, {
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${lineToken}`
                }
            });
            console.log('✅ Line 通知已發送');
        } catch (error) {
            // 印出詳細錯誤，方便除錯
            console.error('❌ Line 發送失敗:', error.response ? error.response.data : error.message);
        }
    }
}

module.exports = { getTodayDateString, randomSleep, notifyAll };