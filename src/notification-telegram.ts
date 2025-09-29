// notification-telegram.ts
import axios from 'axios';
import { PriceAlert, NotificationHandler, TokenPrice } from './type';
import { config } from './config';

// Telegram Bot Configuration
export interface TelegramConfig {
  botToken: string;
  chatId: string;
  enablePeriodicUpdates: boolean;
  periodicUpdateInterval: number; // in minutes
  sendPriceCharts: boolean;
  timezone: string;
}

// Extended config for Telegram (add to your config.ts)
export const telegramConfig: TelegramConfig = {
  botToken: process.env.TELEGRAM_BOT_TOKEN || '',
  chatId: process.env.TELEGRAM_CHAT_ID || '',
  enablePeriodicUpdates: process.env.TELEGRAM_PERIODIC_UPDATES === 'true',
  periodicUpdateInterval: parseInt(process.env.TELEGRAM_UPDATE_INTERVAL || '15'), // minutes
  sendPriceCharts: process.env.TELEGRAM_SEND_CHARTS === 'true',
  timezone: process.env.TIMEZONE || 'UTC'
};

// Telegram Bot Class
export class TelegramNotifier {
  private baseUrl: string;
  private lastPeriodicUpdate: Date;
  private periodicTimer: NodeJS.Timeout | null = null;
  private priceHistory: { time: Date; price: number }[] = [];
  private dailyStats = {
    high: 0,
    low: Infinity,
    open: 0,
    volume: 0,
    priceChanges: 0
  };

  constructor(private config: TelegramConfig) {
    this.baseUrl = `https://api.telegram.org/bot${config.botToken}`;
    this.lastPeriodicUpdate = new Date();
    
    // Reset daily stats at midnight
    this.scheduleDailyReset();
  }

  // Send message to Telegram
  private async sendMessage(text: string, parseMode: 'HTML' | 'Markdown' = 'HTML'): Promise<void> {
    try {
      await axios.post(`${this.baseUrl}/sendMessage`, {
        chat_id: this.config.chatId,
        text,
        parse_mode: parseMode,
        disable_web_page_preview: false
      });
    } catch (error) {
      console.error('Error sending Telegram message:', error);
      throw error;
    }
  }

  // Send photo/chart to Telegram
  private async sendPhoto(photoUrl: string, caption: string): Promise<void> {
    try {
      await axios.post(`${this.baseUrl}/sendPhoto`, {
        chat_id: this.config.chatId,
        photo: photoUrl,
        caption,
        parse_mode: 'HTML'
      });
    } catch (error) {
      console.error('Error sending Telegram photo:', error);
    }
  }

  // Format price with emoji indicators
  private formatPrice(price: number, change?: number): string {
    const priceStr = `$${price.toFixed(6)}`;
    if (change === undefined) return priceStr;
    
    if (change > 10) return `${priceStr} 🚀`;
    if (change > 5) return `${priceStr} 🔥`;
    if (change > 0) return `${priceStr} 📈`;
    if (change < -10) return `${priceStr} 💀`;
    if (change < -5) return `${priceStr} 🔻`;
    if (change < 0) return `${priceStr} 📉`;
    return `${priceStr} ➡️`;
  }

  // Send price alert notification
  public async sendPriceAlert(alert: PriceAlert): Promise<void> {
    const emoji = alert.direction === 'up' ? '🟢 PRICE UP' : '🔴 PRICE DOWN';
    const percentChange = alert.changePercent.toFixed(2);
    const arrow = alert.direction === 'up' ? '↗️' : '↘️';
    
    // Calculate price difference
    const priceDiff = alert.currentPrice - alert.previousPrice;
    const priceDiffStr = priceDiff >= 0 ? `+$${priceDiff.toFixed(6)}` : `-$${Math.abs(priceDiff).toFixed(6)}`;
    
    const message = `
<b>${emoji} Alert!</b>

<b>CES Token Price Update</b>
━━━━━━━━━━━━━━━━━━

Previous: <code>${this.formatPrice(alert.previousPrice)}</code>
Current: <code>${this.formatPrice(alert.currentPrice, alert.changePercent)}</code>

<b>Change:</b> ${arrow} ${percentChange}% (${priceDiffStr})

<b>Time:</b> ${alert.timestamp.toLocaleString()}
<b>Token:</b> <code>${config.cesTokenAddress}</code>

${this.generatePriceBar(alert.changePercent)}

${this.getDailyStatsString()}

<a href="https://polygonscan.com/token/${config.cesTokenAddress}">View on PolygonScan</a> | <a href="https://www.dextools.io/app/polygon/pair-explorer/${config.cesTokenAddress}">DexTools</a>
    `.trim();

    await this.sendMessage(message);
    
    // Update daily stats
    this.updateDailyStats(alert.currentPrice);
  }

  // Send periodic price update (every 15 minutes)
  public async sendPeriodicUpdate(currentPrice: TokenPrice, priceHistory?: TokenPrice[]): Promise<void> {
    const now = new Date();
    const timeStr = now.toLocaleTimeString();
    
    // Calculate 15min change if we have history
    let change15min = 0;
    if (this.priceHistory.length > 0) {
      const price15minAgo = this.priceHistory[0].price;
      change15min = ((currentPrice.price - price15minAgo) / price15minAgo) * 100;
    }
    
    // Add current price to history
    this.priceHistory.push({ time: now, price: currentPrice.price });
    if (this.priceHistory.length > 96) { // Keep 24 hours of 15-min data
      this.priceHistory.shift();
    }
    
    // Calculate 1h, 4h, 24h changes
    const changes = this.calculateTimeframeChanges(currentPrice.price);
    
    const message = `
<b>📊 CES Token - Periodic Update</b>
━━━━━━━━━━━━━━━━━━

<b>Current Price:</b> <code>${this.formatPrice(currentPrice.price, change15min)}</code>
<b>Source:</b> ${currentPrice.source}
<b>Time:</b> ${timeStr}

<b>📈 Price Changes:</b>
├ 15min: ${this.formatChange(changes['15min'])}
├ 1hr: ${this.formatChange(changes['1hr'])}
├ 4hr: ${this.formatChange(changes['4hr'])}
└ 24hr: ${this.formatChange(changes['24hr'])}

<b>📊 24h Statistics:</b>
├ High: <code>$${this.dailyStats.high.toFixed(6)}</code>
├ Low: <code>$${this.dailyStats.low === Infinity ? currentPrice.price.toFixed(6) : this.dailyStats.low.toFixed(6)}</code>
├ Changes: ${this.dailyStats.priceChanges}
└ Spread: ${this.calculateSpread()}%

${this.generateMiniChart()}

<i>Next update in ${this.config.periodicUpdateInterval} minutes</i>
    `.trim();

    await this.sendMessage(message);
    
    // Update stats
    this.updateDailyStats(currentPrice.price);
    this.lastPeriodicUpdate = now;
  }

  // Calculate timeframe changes
  private calculateTimeframeChanges(currentPrice: number): Record<string, number> {
    const changes: Record<string, number> = {
      '15min': 0,
      '1hr': 0,
      '4hr': 0,
      '24hr': 0
    };
    
    if (this.priceHistory.length === 0) return changes;
    
    const now = Date.now();
    
    // Find prices at different timeframes
    const timeframes = {
      '15min': 15 * 60 * 1000,
      '1hr': 60 * 60 * 1000,
      '4hr': 4 * 60 * 60 * 1000,
      '24hr': 24 * 60 * 60 * 1000
    };
    
    for (const [key, ms] of Object.entries(timeframes)) {
      const targetTime = now - ms;
      const historicalEntry = this.priceHistory.find(h => h.time.getTime() >= targetTime);
      
      if (historicalEntry) {
        changes[key] = ((currentPrice - historicalEntry.price) / historicalEntry.price) * 100;
      }
    }
    
    return changes;
  }

  // Format change percentage with color codes
  private formatChange(change: number): string {
    const sign = change >= 0 ? '+' : '';
    const emoji = change > 0 ? '🟢' : change < 0 ? '🔴' : '⚪';
    return `${emoji} ${sign}${change.toFixed(2)}%`;
  }

  // Generate mini ASCII chart
  private generateMiniChart(): string {
    if (this.priceHistory.length < 2) return '';
    
    const last8 = this.priceHistory.slice(-8);
    const prices = last8.map(h => h.price);
    const max = Math.max(...prices);
    const min = Math.min(...prices);
    const range = max - min || 1;
    
    const chart = prices.map(p => {
      const normalized = (p - min) / range;
      if (normalized > 0.75) return '▰';
      if (normalized > 0.5) return '▱';
      if (normalized > 0.25) return '▭';
      return '▯';
    }).join('');
    
    return `<code>Chart (2hr): ${chart}</code>`;
  }

  // Generate visual price bar
  private generatePriceBar(changePercent: number): string {
    const maxBars = 20;
    const filledBars = Math.min(Math.abs(Math.floor(changePercent)), maxBars);
    const emptyBars = maxBars - filledBars;
    
    const filled = changePercent > 0 ? '🟩' : '🟥';
    const empty = '⬜';
    
    const bar = filled.repeat(filledBars) + empty.repeat(emptyBars);
    return `<code>${bar}</code>`;
  }

  // Update daily statistics
  private updateDailyStats(price: number): void {
    if (this.dailyStats.open === 0) {
      this.dailyStats.open = price;
    }
    this.dailyStats.high = Math.max(this.dailyStats.high, price);
    this.dailyStats.low = Math.min(this.dailyStats.low, price);
    this.dailyStats.priceChanges++;
  }

  // Get daily stats string
  private getDailyStatsString(): string {
    if (this.dailyStats.priceChanges === 0) return '';
    
    const dailyChange = this.dailyStats.open > 0 
      ? ((this.dailyStats.high - this.dailyStats.open) / this.dailyStats.open) * 100 
      : 0;
    
    return `
<b>📅 Daily Stats:</b>
Open: $${this.dailyStats.open.toFixed(6)}
High: $${this.dailyStats.high.toFixed(6)}
Low: $${this.dailyStats.low === Infinity ? 0 : this.dailyStats.low.toFixed(6)}
Change: ${dailyChange.toFixed(2)}%`;
  }

  // Calculate spread
  private calculateSpread(): string {
    if (this.dailyStats.low === Infinity || this.dailyStats.high === 0) return '0.00';
    const spread = ((this.dailyStats.high - this.dailyStats.low) / this.dailyStats.low) * 100;
    return spread.toFixed(2);
  }

  // Schedule daily reset
  private scheduleDailyReset(): void {
    const now = new Date();
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(0, 0, 0, 0);
    
    const msUntilMidnight = tomorrow.getTime() - now.getTime();
    
    setTimeout(() => {
      this.resetDailyStats();
      // Schedule next reset
      setInterval(() => this.resetDailyStats(), 24 * 60 * 60 * 1000);
    }, msUntilMidnight);
  }

  // Reset daily statistics
  private resetDailyStats(): void {
    this.dailyStats = {
      high: 0,
      low: Infinity,
      open: 0,
      volume: 0,
      priceChanges: 0
    };
    console.log('Daily statistics reset');
  }

  // Start periodic updates
  public startPeriodicUpdates(getPriceFunction: () => Promise<TokenPrice>): void {
    if (!this.config.enablePeriodicUpdates) {
      console.log('Telegram periodic updates are disabled');
      return;
    }
    
    const intervalMs = this.config.periodicUpdateInterval * 60 * 1000;
    console.log(`Starting Telegram periodic updates every ${this.config.periodicUpdateInterval} minutes`);
    
    // Send initial update
    getPriceFunction().then(price => {
      this.sendPeriodicUpdate(price).catch(console.error);
    });
    
    // Schedule periodic updates
    this.periodicTimer = setInterval(async () => {
      try {
        const price = await getPriceFunction();
        await this.sendPeriodicUpdate(price);
      } catch (error) {
        console.error('Error in periodic Telegram update:', error);
      }
    }, intervalMs);
  }

  // Stop periodic updates
  public stopPeriodicUpdates(): void {
    if (this.periodicTimer) {
      clearInterval(this.periodicTimer);
      this.periodicTimer = null;
      console.log('Telegram periodic updates stopped');
    }
  }

  // Send welcome message when bot starts
  public async sendWelcomeMessage(): Promise<void> {
    const message = `
<b>🤖 CES Token Monitor Started!</b>
━━━━━━━━━━━━━━━━━━

<b>Configuration:</b>
├ Token: <code>${config.cesTokenAddress}</code>
├ Chain: Polygon
├ Alert Threshold: ${config.priceChangeThreshold}%
├ Check Interval: ${config.priceCheckInterval / 1000}s
└ Updates Every: ${this.config.periodicUpdateInterval} min

<b>Features Enabled:</b>
${this.config.enablePeriodicUpdates ? '✅' : '❌'} Periodic Updates
${this.config.sendPriceCharts ? '✅' : '❌'} Price Charts
✅ Price Alerts
✅ 24h Statistics

<i>Bot is now monitoring CES token price...</i>
    `.trim();

    await this.sendMessage(message);
  }

  // Send shutdown message
  public async sendShutdownMessage(stats: any): Promise<void> {
    const message = `
<b>🛑 CES Token Monitor Stopped</b>
━━━━━━━━━━━━━━━━━━

<b>Final Statistics:</b>
├ Avg Price: $${stats.average.toFixed(6)}
├ Min Price: $${stats.min.toFixed(6)}
├ Max Price: $${stats.max.toFixed(6)}
├ Samples: ${stats.samples}
└ Duration: ${this.formatDuration(stats.period.start, stats.period.end)}

<i>Monitor has been shut down.</i>
    `.trim();

    await this.sendMessage(message);
  }

  // Format duration
  private formatDuration(start: Date, end: Date): string {
    const ms = end.getTime() - start.getTime();
    const hours = Math.floor(ms / (1000 * 60 * 60));
    const minutes = Math.floor((ms % (1000 * 60 * 60)) / (1000 * 60));
    return `${hours}h ${minutes}m`;
  }
}

// Create Telegram notification handler for price alerts
export const createTelegramHandler = (notifier: TelegramNotifier): NotificationHandler => {
  return async (alert: PriceAlert): Promise<void> => {
    await notifier.sendPriceAlert(alert);
  };
};

// Initialize Telegram bot
export function initializeTelegramBot(getPriceFunction: () => Promise<TokenPrice>): TelegramNotifier | null {
  if (!telegramConfig.botToken || !telegramConfig.chatId) {
    console.log('ℹ Telegram bot not configured (missing TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID)');
    return null;
  }
  
  try {
    const notifier = new TelegramNotifier(telegramConfig);
    
    // Send welcome message
    notifier.sendWelcomeMessage().catch(console.error);
    
    // Start periodic updates if enabled
    if (telegramConfig.enablePeriodicUpdates) {
      notifier.startPeriodicUpdates(getPriceFunction);
    }
    
    console.log('✅ Telegram bot initialized successfully');
    return notifier;
  } catch (error) {
    console.error('Failed to initialize Telegram bot:', error);
    return null;
  }
}

// Updated .env configuration for Telegram
/*
# Telegram Bot Configuration
TELEGRAM_BOT_TOKEN=YOUR_BOT_TOKEN_FROM_BOTFATHER
TELEGRAM_CHAT_ID=YOUR_CHAT_ID
TELEGRAM_PERIODIC_UPDATES=true
TELEGRAM_UPDATE_INTERVAL=15
TELEGRAM_SEND_CHARTS=false
TIMEZONE=America/New_York
*/

// Integration with main.ts
/*
// Add to main.ts imports:
import { initializeTelegramBot, createTelegramHandler, TelegramNotifier } from './notification-telegram';

// Add to main.ts after creating monitor:
let telegramBot: TelegramNotifier | null = null;

// In createPriceMonitor function, add:
const telegramBot = initializeTelegramBot(priceProvider);
if (telegramBot) {
  notificationHandlers.push(createTelegramHandler(telegramBot));
}

// In shutdown handler, add:
if (telegramBot) {
  await telegramBot.sendShutdownMessage(stats);
  telegramBot.stopPeriodicUpdates();
}
*/