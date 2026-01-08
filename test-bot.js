const TelegramBot = require('node-telegram-bot-api');

// --- கீழே உள்ள இரண்டு வரிகளில் உங்க Details-ஐ Paste பண்ணுங்க ---
const token = '8141022292:AAGHXnd_Cqu6NDv2oIs5b8gt_YWN9F48C1E'; // BotFather கொடுத்த Token
const chatId = '1025264254';   // userinfobot கொடுத்த ID

const bot = new TelegramBot(token, { polling: false });

console.log("Sending test message...");

bot.sendMessage(chatId, "✅ Hello! Your Telegram Bot is working perfectly. 🚀")
    .then(() => {
        console.log("-----------------------------------------");
        console.log("SUCCESS: Message Sent! Check your Telegram.");
        console.log("-----------------------------------------");
    })
    .catch((error) => {
        console.error("-----------------------------------------");
        console.error("FAILED: Message not sent.");
        console.error("Error Message:", error.message);
        console.error("-----------------------------------------");
        console.log("Check these:");
        console.log("1. Token correct aa?");
        console.log("2. Chat ID correct aa?");
        console.log("3. Did you press 'Start' on your bot?");
    });