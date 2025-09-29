export interface TokenPrice {
  price: number;
  timestamp: Date;
  source: string;
}

export interface PriceAlert {
  previousPrice: number;
  currentPrice: number;
  changePercent: number;
  direction: 'up' | 'down';
  timestamp: Date;
}

export type NotificationHandler = (alert: PriceAlert) => Promise<void>;
export type PriceProvider = () => Promise<TokenPrice>;
