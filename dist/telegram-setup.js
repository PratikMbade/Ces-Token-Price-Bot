"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
// telegram-setup.ts - Helper script to get your Telegram Chat ID
const axios_1 = __importDefault(require("axios"));
const readline = __importStar(require("readline"));
const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});
async function getTelegramUpdates(botToken) {
    try {
        const response = await axios_1.default.get(`https://api.telegram.org/bot${botToken}/getUpdates`);
        return response.data;
    }
    catch (error) {
        console.error('Error fetching updates:', error);
        throw error;
    }
}
async function sendTestMessage(botToken, chatId) {
    try {
        const response = await axios_1.default.post(`https://api.telegram.org/bot${botToken}/sendMessage`, {
            chat_id: chatId,
            text: '✅ Test message successful! Your Telegram bot is configured correctly.',
            parse_mode: 'HTML'
        });
        return response.data.ok;
    }
    catch (error) {
        console.error('Error sending test message:', error.response?.data || error.message);
        return false;
    }
}
async function validateBotToken(botToken) {
    try {
        const response = await axios_1.default.get(`https://api.telegram.org/bot${botToken}/getMe`);
        if (response.data.ok) {
            console.log(`✅ Bot found: @${response.data.result.username} (${response.data.result.first_name})`);
            return true;
        }
        return false;
    }
    catch (error) {
        console.error('❌ Invalid bot token');
        return false;
    }
}
async function main() {
    console.log('=================================');
    console.log('Telegram Bot Setup Helper');
    console.log('=================================\n');
    // Step 1: Get bot token
    const botToken = await new Promise((resolve) => {
        rl.question('Enter your bot token from BotFather: ', resolve);
    });
    console.log('\nValidating bot token...');
    const isValidToken = await validateBotToken(botToken);
    if (!isValidToken) {
        console.log('\nPlease get a valid bot token from @BotFather');
        rl.close();
        return;
    }
    console.log('\n📱 Please follow these steps:');
    console.log('1. Open Telegram');
    console.log('2. Search for your bot');
    console.log('3. Start a conversation with /start');
    console.log('4. Send any message (e.g., "Hello")\n');
    await new Promise((resolve) => {
        rl.question('Press Enter when you\'ve sent a message to your bot...', () => resolve());
    });
    console.log('\nFetching updates...');
    try {
        const updates = await getTelegramUpdates(botToken);
        if (!updates.ok) {
            console.error('❌ Failed to get updates');
            rl.close();
            return;
        }
        if (updates.result.length === 0) {
            console.log('\n❌ No messages found. Please make sure you:');
            console.log('1. Started a chat with your bot');
            console.log('2. Sent at least one message');
            console.log('\nRun this script again after sending a message to your bot.');
            rl.close();
            return;
        }
        // Extract unique chat IDs
        const chatIds = new Set();
        const chatInfo = {};
        updates.result.forEach((update) => {
            if (update.message) {
                const chatId = update.message.chat.id.toString();
                chatIds.add(chatId);
                chatInfo[chatId] = {
                    type: update.message.chat.type,
                    title: update.message.chat.title,
                    username: update.message.chat.username,
                    firstName: update.message.chat.first_name,
                    lastName: update.message.chat.last_name,
                    lastMessage: update.message.text,
                    date: new Date(update.message.date * 1000).toLocaleString()
                };
            }
        });
        if (chatIds.size === 0) {
            console.log('\n❌ No chat IDs found in messages');
            rl.close();
            return;
        }
        console.log('\n✅ Found the following chat(s):\n');
        const chatIdArray = Array.from(chatIds);
        chatIdArray.forEach((chatId, index) => {
            const info = chatInfo[chatId];
            console.log(`${index + 1}. Chat ID: ${chatId}`);
            console.log(`   Type: ${info.type}`);
            if (info.username)
                console.log(`   Username: @${info.username}`);
            if (info.firstName)
                console.log(`   Name: ${info.firstName} ${info.lastName || ''}`);
            if (info.title)
                console.log(`   Group Name: ${info.title}`);
            console.log(`   Last Message: "${info.lastMessage}"`);
            console.log(`   Time: ${info.date}\n`);
        });
        let selectedChatId;
        if (chatIdArray.length === 1) {
            selectedChatId = chatIdArray[0];
            console.log(`Using Chat ID: ${selectedChatId}`);
        }
        else {
            const selection = await new Promise((resolve) => {
                rl.question(`Select a chat (1-${chatIdArray.length}): `, resolve);
            });
            const index = parseInt(selection) - 1;
            if (index >= 0 && index < chatIdArray.length) {
                selectedChatId = chatIdArray[index];
            }
            else {
                console.log('Invalid selection');
                rl.close();
                return;
            }
        }
        console.log('\nSending test message...');
        const testSuccess = await sendTestMessage(botToken, selectedChatId);
        if (testSuccess) {
            console.log('✅ Test message sent successfully!\n');
            console.log('=================================');
            console.log('Add these to your .env file:');
            console.log('=================================');
            console.log(`TELEGRAM_BOT_TOKEN=${botToken}`);
            console.log(`TELEGRAM_CHAT_ID=${selectedChatId}`);
            console.log(`TELEGRAM_PERIODIC_UPDATES=true`);
            console.log(`TELEGRAM_UPDATE_INTERVAL=15`);
            console.log('=================================\n');
        }
        else {
            console.log('❌ Failed to send test message. Please check your configuration.');
        }
    }
    catch (error) {
        console.error('Error:', error);
    }
    rl.close();
}
// Run the setup
if (require.main === module) {
    main().catch(console.error);
}
// Instructions for use:
/*
To get your Telegram Chat ID:

1. First, create a bot:
   - Open Telegram and search for @BotFather
   - Send /newbot and follow instructions
   - Save the bot token

2. Run this setup script:
   npx ts-node src/telegram-setup.ts

3. Follow the on-screen instructions

4. The script will:
   - Validate your bot token
   - Find your chat ID
   - Send a test message
   - Generate the .env configuration

Alternative manual method:
1. Start a chat with your bot in Telegram
2. Send any message to the bot
3. Open this URL in your browser (replace YOUR_BOT_TOKEN):
   https://api.telegram.org/botYOUR_BOT_TOKEN/getUpdates
4. Look for "chat":{"id":123456789} in the response
5. Use that number as your TELEGRAM_CHAT_ID
*/ 
