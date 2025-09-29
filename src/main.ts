import cron from 'node-cron';
import { config } from './config';
import { PriceMonitor } from './price-monitor';
import { 
  getQuickSwapPrice, 
  getCoinGeckoPrice, 
  getAggregatedPrice 
} from './price-provider';
import { 
  sendEmailNotification, 
  sendConsoleNotification, 
  
} from './notifcations';
import { initializeTelegramBot, createTelegramHandler, TelegramNotifier } from './notification-telegram';
// Add to main.ts after creating monitor:


// In createPriceMonitor function, add:

// Initialize price monitor with fallback options
export function createPriceMonitor() {
  // Try aggregated first, fallback to CoinGecko if DEX fails
  let priceProvider = getAggregatedPrice;
  const telegramBot = initializeTelegramBot(priceProvider);


  // You can also use a single provider:
  // const priceProvider = getCoinGeckoPrice; // Use only CoinGecko
  // const priceProvider = getQuickSwapPrice; // Use only QuickSwap (if liquidity exists)
  
  // Configure notification handlers
  const notificationHandlers = [
    sendConsoleNotification, // Always log to console
  ];
  if (telegramBot) {
  notificationHandlers.push(createTelegramHandler(telegramBot));
}
  // Add email notifications if configured
  if (config.emailConfig.auth.user && config.emailConfig.auth.pass) {
    notificationHandlers.push(sendEmailNotification);
    console.log('✓ Email notifications enabled');
  } else {
    console.log('ℹ Email notifications disabled (not configured)');
  }
  
  // Add webhook notifications if configured

  
  return new PriceMonitor(priceProvider, notificationHandlers);
}

// Start monitoring with interval
export function startIntervalMonitoring(monitor: PriceMonitor, intervalMs: number) {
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
export function startCronMonitoring(monitor: PriceMonitor, schedule: string) {
  console.log(`Starting price monitoring with cron schedule: ${schedule}`);
  
  // Initial check
  monitor.checkPrice();
  
  // Set up cron job
  const task = cron.schedule(schedule, () => {
    monitor.checkPrice();
  });
  
  // Return cleanup function
  return () => task.stop();
}

// Main execution
export async function main() {
  console.log('=================================');
  console.log('CES Token Price Monitor');
  console.log(`Token: ${config.cesTokenAddress}`);
  console.log(`Chain: Polygon`);
  console.log(`Threshold: ${config.priceChangeThreshold}%`);
  console.log('=================================\n');
  
  const monitor = createPriceMonitor();
  // Add to main.ts after creating monitor:
let telegramBot: TelegramNotifier | null = null;

// In createPriceMonitor function, add:


  
  // Use interval monitoring (every X milliseconds)
  const cleanup = startIntervalMonitoring(monitor, config.priceCheckInterval);
  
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
