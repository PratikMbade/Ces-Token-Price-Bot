"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createPriceMonitor = createPriceMonitor;
exports.startIntervalMonitoring = startIntervalMonitoring;
exports.startCronMonitoring = startCronMonitoring;
exports.main = main;
const node_cron_1 = __importDefault(require("node-cron"));
const config_1 = require("./config");
const price_monitor_1 = require("./price-monitor");
const price_provider_1 = require("./price-provider");
const notifcations_1 = require("./notifcations");
const notification_telegram_1 = require("./notification-telegram");
// Add to main.ts after creating monitor:
// In createPriceMonitor function, add:
// Initialize price monitor with fallback options
function createPriceMonitor() {
    // Try aggregated first, fallback to CoinGecko if DEX fails
    let priceProvider = price_provider_1.getAggregatedPrice;
    const telegramBot = (0, notification_telegram_1.initializeTelegramBot)(priceProvider);
    // You can also use a single provider:
    // const priceProvider = getCoinGeckoPrice; // Use only CoinGecko
    // const priceProvider = getQuickSwapPrice; // Use only QuickSwap (if liquidity exists)
    // Configure notification handlers
    const notificationHandlers = [
        notifcations_1.sendConsoleNotification, // Always log to console
    ];
    if (telegramBot) {
        notificationHandlers.push((0, notification_telegram_1.createTelegramHandler)(telegramBot));
    }
    // Add email notifications if configured
    if (config_1.config.emailConfig.auth.user && config_1.config.emailConfig.auth.pass) {
        notificationHandlers.push(notifcations_1.sendEmailNotification);
        console.log('✓ Email notifications enabled');
    }
    else {
        console.log('ℹ Email notifications disabled (not configured)');
    }
    // Add webhook notifications if configured
    return new price_monitor_1.PriceMonitor(priceProvider, notificationHandlers);
}
// Start monitoring with interval
function startIntervalMonitoring(monitor, intervalMs) {
    console.log(`Starting price monitoring every ${intervalMs / 1000} seconds...`);
    // Initial check
    monitor.checkPrice();
    // Set up interval
    const interval = setInterval(() => {
        monitor.checkPrice();
    }, intervalMs);
    // Return cleanup function
    return () => clearInterval(interval);
}
// Start monitoring with cron schedule
function startCronMonitoring(monitor, schedule) {
    console.log(`Starting price monitoring with cron schedule: ${schedule}`);
    // Initial check
    monitor.checkPrice();
    // Set up cron job
    const task = node_cron_1.default.schedule(schedule, () => {
        monitor.checkPrice();
    });
    // Return cleanup function
    return () => task.stop();
}
// Main execution
async function main() {
    console.log('=================================');
    console.log('CES Token Price Monitor');
    console.log(`Token: ${config_1.config.cesTokenAddress}`);
    console.log(`Chain: Polygon`);
    console.log(`Threshold: ${config_1.config.priceChangeThreshold}%`);
    console.log('=================================\n');
    const monitor = createPriceMonitor();
    // Add to main.ts after creating monitor:
    let telegramBot = null;
    // In createPriceMonitor function, add:
    // Use interval monitoring (every X milliseconds)
    const cleanup = startIntervalMonitoring(monitor, config_1.config.priceCheckInterval);
    // Or use cron monitoring (e.g., every minute: '* * * * *')
    // const cleanup = startCronMonitoring(monitor, '*/1 * * * *');
    // Handle graceful shutdown
    process.on('SIGINT', () => {
        console.log('\nShutting down price monitor...');
        cleanup();
        // Show final statistics
        const stats = monitor.getStatistics();
        if (stats) {
            console.log('\nFinal Statistics:');
            console.log(`Average Price: $${stats.average.toFixed(6)}`);
            console.log(`Min Price: $${stats.min.toFixed(6)}`);
            console.log(`Max Price: $${stats.max.toFixed(6)}`);
            console.log(`Total Samples: ${stats.samples}`);
        }
        process.exit(0);
    });
}
// Run if this is the main module
if (require.main === module) {
    main().catch(console.error);
}
