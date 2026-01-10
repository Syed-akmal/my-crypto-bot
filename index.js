const express = require('express');
require('dotenv').config();
const axios = require('axios');
const TelegramBot = require('node-telegram-bot-api');
const { RSI, EMA } = require('technicalindicators');

// Initialize Web Server for Render
const app = express();
const PORT = process.env.PORT || 3000;

app.get('/', (req, res) => {
    res.send('Bot is running...');
});

app.listen(PORT, () => {
    log(`Server running on port ${PORT}`);
});

// Configuration
const TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const CHAT_ID = process.env.TELEGRAM_CHAT_ID;
const TIMEFRAME = '5m';
const SCAN_INTERVAL = 60 * 1000; // 1 Minute
const PAIRS = [
    'B-BTC_USDT',
    'B-ETH_USDT',
    'B-SOL_USDT',
    'B-DOGE_USDT',
    'B-XRP_USDT',
    'B-BNB_USDT',
    'B-LTC_USDT',
    'B-TRX_USDT',
    'B-POL_USDT',
    'B-ADA_USDT'
];

// Initialize Telegram Bot
const bot = new TelegramBot(TOKEN, { polling: false });

// Helper function for delay
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

// Helper for logging with timestamp
function log(message) {
    const now = new Date();
    const timeString = now.toLocaleTimeString(); // e.g., "10:30:05 AM"
    console.log(`[${timeString}] ${message}`);
}

async function fetchCandles(pair) {
    try {
        const url = `https://public.coindcx.com/market_data/candles?pair=${pair}&interval=${TIMEFRAME}&limit=1000`;
        const response = await axios.get(url);

        // CoinDCX returns array of objects: { open, high, low, close, volume, time }
        let data = response.data;

        // Ensure data is array
        if (!Array.isArray(data) || data.length === 0) {
            log(`Invalid data for ${pair}`);
            return null;
        }

        // Sort by time ascending (Oldest -> Newest)
        data.sort((a, b) => a.time - b.time);

        return data;
    } catch (error) {
        log(`Error fetching data for ${pair}: ${error.message}`);
        return null;
    }
}

function calculateIndicators(data) {
    const closePrices = data.map(candle => parseFloat(candle.close));

    // Calculate RSI (14)
    const rsiInput = {
        values: closePrices,
        period: 14
    };
    const rsiValues = RSI.calculate(rsiInput);

    // Calculate EMA (200)
    const emaInput = {
        period: 200,
        values: closePrices
    };
    const emaValues = EMA.calculate(emaInput);

    // Get the very last index for current validation
    const currentRSI = rsiValues[rsiValues.length - 1];
    const currentEMA = emaValues[emaValues.length - 1];
    const currentPrice = closePrices[closePrices.length - 1];

    return { currentPrice, currentRSI, currentEMA };
}

function calculateRisk(price, type) {
    let stopLoss, takeProfit;

    if (type === 'LONG') {
        // SL: 1% below, TP: 2% above
        stopLoss = price * 0.99;
        takeProfit = price * 1.02;
    } else {
        // SHORT: SL: 1% above, TP: 2% below
        stopLoss = price * 1.01;
        takeProfit = price * 0.98;
    }

    return { stopLoss, takeProfit };
}

async function processPair(pair) {
    log(`Analyzing ${pair}...`);
    const data = await fetchCandles(pair);

    if (!data || data.length < 200) {
        log(`Insufficient data for ${pair}`);
        return;
    }

    const { currentPrice, currentRSI, currentEMA } = calculateIndicators(data);

    if (!currentRSI || !currentEMA) {
        log(`Could not calculate indicators for ${pair}`);
        return;
    }

    log(`${pair} -> Price: ${currentPrice}, RSI: ${currentRSI.toFixed(2)}, EMA(200): ${currentEMA.toFixed(2)}`);

    let signalType = null;

    // BUY Signal: Price > EMA 200 AND RSI < 30
    if (currentPrice > currentEMA && currentRSI < 40) {
        signalType = 'LONG';
    }
    // SELL Signal: Price < EMA 200 AND RSI > 70
    else if (currentPrice < currentEMA && currentRSI > 60) {
        signalType = 'SHORT';
    }

    if (signalType) {
        const { stopLoss, takeProfit } = calculateRisk(currentPrice, signalType);
        await sendAlert(pair, signalType, currentPrice, currentRSI, currentEMA, stopLoss, takeProfit);
    }
}

async function sendAlert(pair, type, price, rsi, ema, stopLoss, takeProfit) {
    const icon = type === 'LONG' ? '🟢' : '🔴';
    const message = `
🚨 <b>CRYPTO ALERT</b> 🚨

<b>Pair:</b> ${pair}
<b>Signal:</b> ${type} ${icon}

💰 <b>Entry Price:</b> ${price}
🛑 <b>Stop Loss (1%):</b> ${stopLoss.toFixed(4)}
🎯 <b>Take Profit (2%):</b> ${takeProfit.toFixed(4)}

📊 <b>Indicators:</b>
• <b>EMA (200):</b> ${ema.toFixed(2)}
• <b>RSI (14):</b> ${rsi.toFixed(2)}

-------------------------
`;
    try {
        if (CHAT_ID) {
            await bot.sendMessage(CHAT_ID, message, { parse_mode: 'HTML' });
            log(`✅ Sent alert for ${pair}`);
        } else {
            log('⚠️ TELEGRAM_CHAT_ID not set, skipping alert.');
            console.log(message);
        }
    } catch (error) {
        log(`❌ Failed to send Telegram message: ${error.message}`);
    }
}

async function runScreener() {
    log('--- Starting Scan ---');
    for (const pair of PAIRS) {
        await processPair(pair);
        // Rate limit: wait 1 second between requests
        await delay(1000);
    }
    log('--- Scan Complete ---\n');
}

// Start Immediate Scan
runScreener();

// Schedule every 1 minute
setInterval(runScreener, SCAN_INTERVAL);


if (CHAT_ID) {
    bot.sendMessage(CHAT_ID, "🚀 Bot started! Scanning market every 1 minute...")
        .then(() => log('Sent startup message to Telegram'))
        .catch(err => log(`Failed to send startup message: ${err.message}`));
}

log(`Bot started. Scanning every 1 minute (Timeframe: ${TIMEFRAME})...`);

