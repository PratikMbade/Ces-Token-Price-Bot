import { PriceProvider, NotificationHandler, PriceAlert, TokenPrice } from './type';
import { config } from './config';

export class PriceMonitor {
  private lastPrice: number | null = null;
  private priceHistory: TokenPrice[] = [];
  private maxHistorySize = 100;
  
  constructor(
    private priceProvider: PriceProvider,
    private notificationHandlers: NotificationHandler[]
  ) {}
  
  // Check price and send alerts if threshold is met
  async checkPrice(): Promise<void> {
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
          console.log(`  ${arrow} Change: ${changePercent.toFixed(4)}% (threshold: ${config.priceChangeThreshold}%)`);
        }
        
        if (changeAbs >= config.priceChangeThreshold) {
          const alert: PriceAlert = {
            previousPrice: this.lastPrice,
            currentPrice: currentPrice,
            changePercent: changePercent,
            direction: changePercent > 0 ? 'up' : 'down',
            timestamp: new Date()
          };
          
          await this.sendAlerts(alert);
        }
      } else {
        console.log('  ℹ Initial price recorded');
      }
      
      this.lastPrice = currentPrice;
    } catch (error) {
      console.error('Error checking price:', error);
      // Don't update lastPrice on error to avoid false alerts
    }
  }
  
  // Send alerts to all configured handlers
  private async sendAlerts(alert: PriceAlert): Promise<void> {
    const promises = this.notificationHandlers.map(handler =>
      handler(alert).catch(err => console.error('Notification handler error:', err))
    );
    
    await Promise.allSettled(promises);
  }
  
  // Add price to history
  private addToHistory(price: TokenPrice): void {
    this.priceHistory.push(price);
    if (this.priceHistory.length > this.maxHistorySize) {
      this.priceHistory.shift();
    }
  }
  
  // Get price history
  getPriceHistory(): TokenPrice[] {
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