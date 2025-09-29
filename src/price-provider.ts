import { ethers } from 'ethers';
import axios from 'axios';
import { config } from './config';
import { TokenPrice, PriceProvider } from './type';

// ABI for QuickSwap Router (minimal)
const routerABI = [
  'function getAmountsOut(uint amountIn, address[] memory path) public view returns (uint[] memory amounts)'
];

// ABI for ERC20 (minimal)
const erc20ABI = [
  'function decimals() view returns (uint8)',
  'function symbol() view returns (string)',
  'function name() view returns (string)'
];

// Get price from QuickSwap DEX with WMATIC intermediate
export const getQuickSwapPrice: PriceProvider = async (): Promise<TokenPrice> => {
  try {
    const provider = new ethers.JsonRpcProvider(config.rpcUrl);
    const router = new ethers.Contract(config.quickswapRouter, routerABI, provider);
    
    // WMATIC address on Polygon
    const WMATIC = '0x0d500B1d8E8eF31E21C99d1Db9A6444d3ADf1270';
    
    // Get token decimals
    const tokenContract = new ethers.Contract(config.cesTokenAddress, erc20ABI, provider);
    const decimals = await tokenContract.decimals();
    
    // Amount to check price for (1 token)
    const amountIn = ethers.parseUnits('1', decimals);
    
    // Try direct path first: CES -> USDC
    try {
      const directPath = [config.cesTokenAddress, config.usdcAddress];
      const amounts = await router.getAmountsOut(amountIn, directPath);
      const usdcAmount = amounts[1];
      const price = parseFloat(ethers.formatUnits(usdcAmount, 6));
      
      return {
        price,
        timestamp: new Date(),
        source: 'QuickSwap (Direct)'
      };
    } catch (directError) {
      // If direct path fails, try through WMATIC: CES -> WMATIC -> USDC
      console.log('Direct path failed, trying through WMATIC...');
      
      try {
        const pathWithMatic = [config.cesTokenAddress, WMATIC, config.usdcAddress];
        const amounts = await router.getAmountsOut(amountIn, pathWithMatic);
        const usdcAmount = amounts[2]; // Get the final USDC amount
        const price = parseFloat(ethers.formatUnits(usdcAmount, 6));
        
        return {
          price,
          timestamp: new Date(),
          source: 'QuickSwap (via WMATIC)'
        };
      } catch (maticError) {
        console.error('QuickSwap price fetch failed for all paths');
        throw new Error('No liquidity found on QuickSwap');
      }
    }
  } catch (error) {
    console.error('Error fetching QuickSwap price:', error);
    throw error;
  }
};

// Get price from CoinGecko API (alternative)
export const getCoinGeckoPrice: PriceProvider = async (): Promise<TokenPrice> => {
  try {
    const response = await axios.get(
      `https://api.coingecko.com/api/v3/simple/token_price/polygon-pos`,
      {
        params: {
          contract_addresses: config.cesTokenAddress.toLowerCase(),
          vs_currencies: 'usd'
        }
      }
    );
    
    const price = response.data[config.cesTokenAddress.toLowerCase()]?.usd;
    
    if (!price) {
      throw new Error('Price not available from CoinGecko');
    }
    
    return {
      price,
      timestamp: new Date(),
      source: 'CoinGecko'
    };
  } catch (error) {
    console.error('Error fetching CoinGecko price:', error);
    throw error;
  }
};

// Aggregate price from multiple sources with better error handling
export const getAggregatedPrice: PriceProvider = async (): Promise<TokenPrice> => {
  const providers: { provider: PriceProvider; name: string }[] = [
    { provider: getCoinGeckoPrice, name: 'CoinGecko' },
    { provider: getQuickSwapPrice, name: 'QuickSwap' }
  ];
  
  const prices: TokenPrice[] = [];
  const errors: string[] = [];
  
  // Try to get prices from all sources
  for (const { provider, name } of providers) {
    try {
      const price = await provider();
      prices.push(price);
      console.log(`✓ ${name}: ${price.price.toFixed(6)}`);
    } catch (error) {
      const errorMsg = `✗ ${name}: ${error instanceof Error ? error.message : 'Unknown error'}`;
      errors.push(errorMsg);
      console.warn(errorMsg);
    }
  }
  
  if (prices.length === 0) {
    console.error('Failed to get price from any provider:', errors.join(', '));
    throw new Error('Failed to get price from any provider');
  }
  
  // Calculate average price
  const avgPrice = prices.reduce((sum, p) => sum + p.price, 0) / prices.length;
  
  return {
    price: avgPrice,
    timestamp: new Date(),
    source: `Aggregated (${prices.map(p => p.source).join(', ')})`
  };
};
