"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PriceMonitor = void 0;
const config_1 = require("./config");
class PriceMonitor {
    constructor(priceProvider, notificationHandlers) {
        this.priceProvider = priceProvider;
        this.notificationHandlers = notificationHandlers;
        this.lastPrice = null;
        this.priceHistory = [];
        this.maxHistorySize = 100;
    }
    // Check price and send alerts if threshold is met
    async checkPrice() {
        try {
            const currentPriceData = await this.priceProvider();
            const currentPrice = currentPriceData.price;
            const timestamp = new Date().toLocaleTimeString();
            console.log(`[${timestamp}] CES Price: ${currentPrice.toFixed(6)} (${currentPriceData.source})`);
            // Add to history
            this.addToHistory(currentPriceData);
            // Check if we should send an alert
            if (this.lastPrice !== null) {
                const changePercent = ((currentPrice - this.lastPrice) / this.lastPrice) * 100;
                const changeAbs = Math.abs(changePercent);
                // Log small changes
                if (changeAbs > 0) {
                    const arrow = changePercent > 0 ? '↑' : '↓';
                    console.log(`  ${arrow} Change: ${changePercent.toFixed(4)}% (threshold: ${config_1.config.priceChangeThreshold}%)`);
                }
                if (changeAbs >= config_1.config.priceChangeThreshold) {
                    const alert = {
                        previousPrice: this.lastPrice,
                        currentPrice: currentPrice,
                        changePercent: changePercent,
                        direction: changePercent > 0 ? 'up' : 'down',
                        timestamp: new Date()
                    };
                    await this.sendAlerts(alert);
                }
            }
            else {
                console.log('  ℹ Initial price recorded');
            }
            this.lastPrice = currentPrice;
        }
        catch (error) {
            console.error('Error checking price:', error);
            // Don't update lastPrice on error to avoid false alerts
        }
    }
    // Send alerts to all configured handlers
    async sendAlerts(alert) {
        const promises = this.notificationHandlers.map(handler => handler(alert).catch(err => console.error('Notification handler error:', err)));
        await Promise.allSettled(promises);
    }
    // Add price to history
    addToHistory(price) {
        this.priceHistory.push(price);
        if (this.priceHistory.length > this.maxHistorySize) {
            this.priceHistory.shift();
        }
    }
    // Get price history
    getPriceHistory() {
        return [...this.priceHistory];
    }
    // Get statistics
    getStatistics() {
        if (this.priceHistory.length === 0) {
            return null;
        }
        const prices = this.priceHistory.map(p => p.price);
        const avg = prices.reduce((a, b) => a + b, 0) / prices.length;
        const min = Math.min(...prices);
        const max = Math.max(...prices);
        return {
            average: avg,
            min: min,
            max: max,
            current: this.lastPrice,
            samples: prices.length,
            period: {
                start: this.priceHistory[0].timestamp,
                end: this.priceHistory[this.priceHistory.length - 1].timestamp
            }
        };
    }
}
exports.PriceMonitor = PriceMonitor;
