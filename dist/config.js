"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.config = void 0;
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
exports.config = {
    // Polygon RPC endpoints
    rpcUrl: process.env.RPC_URL || 'https://polygon-rpc.com',
    // Token configuration
    cesTokenAddress: '0x1Bdf71EDe1a4777dB1EebE7232BcdA20d6FC1610',
    // DEX Router addresses on Polygon
    quickswapRouter: '0xa5E0829CaCEd8fFDD4De3c43696c57F7D7A678ff', // QuickSwap V2 Router
    uniswapV3Quoter: '0xb27308f9F90D607463bb33eA1BeBb41C27CE5AB6', // Uniswap V3 Quoter
    // Stablecoins for price reference (USDC on Polygon)
    usdcAddress: '0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174',
    // Notification settings
    priceCheckInterval: parseInt(process.env.CHECK_INTERVAL || '60000'), // milliseconds (default 1 min)
    priceChangeThreshold: parseFloat(process.env.PRICE_THRESHOLD || '10'), // percentage
    // Email configuration (for notifications)
    emailConfig: {
        host: process.env.EMAIL_HOST || 'smtp.gmail.com',
        port: parseInt(process.env.EMAIL_PORT || '587'),
        secure: false,
        auth: {
            user: process.env.EMAIL_USER,
            pass: process.env.EMAIL_PASS
        }
    },
    notificationEmail: process.env.NOTIFICATION_EMAIL || 'your-email@example.com'
};
