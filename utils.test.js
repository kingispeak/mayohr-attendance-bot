// utils.test.js
const { getTodayDateString, randomSleep, notifyAll } = require('./utils');
const axios = require('axios');
const MockAdapter = require('axios-mock-adapter');

// 建立 Axios 的模擬器
const mock = new MockAdapter(axios);

describe('🔧 工具函式測試 (Utils Tests)', () => {
    
    // 1. 測試日期格式
    beforeAll(() => {
        jest.useFakeTimers();
    });

    // 在所有測試結束後，恢復成系統真正的時間
    afterAll(() => {
        jest.useRealTimers();
    });

    test('getTodayDateString 應該回傳當下的日期格式 (YYYY/MM/DD)', () => {
        // 1. 設定虛擬時間：鎖定在 2026-01-12
        const mockDate = new Date('2026-01-12T10:00:00'); // 設定一個固定時間
        jest.setSystemTime(mockDate);

        // 2. 執行你的函式
        const result = getTodayDateString();

        // 3. 驗證結果
        // 因為時間被鎖定在 1月12日，所以結果必須是 2026/01/12
        expect(result).toBe('2026/01/12');
    });

    test('測試個位數月份與日期是否會自動補零', () => {
        // 設定虛擬時間：鎖定在 2026-03-05 (測試補0功能)
        const mockDate = new Date('2026-03-05T10:00:00');
        jest.setSystemTime(mockDate);

        const result = getTodayDateString();

        // 期望看到 03 和 05
        expect(result).toBe('2026/03/05');
    });

    // 2. 測試隨機延遲
    test('randomSleep 應該回傳範圍內的數字', () => {
        const min = 100;
        const max = 200;
        const result = randomSleep(min, max);
        
        expect(result).toBeGreaterThanOrEqual(min);
        expect(result).toBeLessThanOrEqual(max);
    });
});

describe('📢 通知功能測試 (Notification Tests)', () => {

    // 每次測試前重置模擬器
    afterEach(() => {
        mock.reset();
    });

    test('notifyAll 應該嘗試發送 Telegram 和 Line 請求', async () => {
        // 準備假資料
        const fakeConfig = {
            tgToken: 'FAKE_TG_TOKEN',
            tgChatId: '12345',
            lineToken: 'FAKE_LINE_TOKEN',
            lineUserId: 'U12345'
        };

        // 告訴模擬器：如果有任何 POST 請求，都回傳 200 Success
        mock.onPost().reply(200);

        // 執行函式
        await notifyAll('測試訊息', fakeConfig);

        // 驗證：axios 是否被呼叫了 2 次 (一次 TG, 一次 Line)
        expect(mock.history.post.length).toBe(2);
        
        // 驗證：第一次請求網址是否包含 Telegram API
        expect(mock.history.post[0].url).toContain('api.telegram.org');
        
        // 驗證：第二次請求網址是否包含 Line API
        expect(mock.history.post[1].url).toContain('api.line.me');
    });

    test('如果沒有 Token，不應該發送請求', async () => {
        const emptyConfig = {}; // 空設定

        await notifyAll('測試訊息', emptyConfig);

        // 驗證：因為沒 token，請求次數應為 0
        expect(mock.history.post.length).toBe(0);
    });
});