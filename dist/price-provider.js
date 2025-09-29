"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.getAggregatedPrice = exports.getCoinGeckoPrice = exports.getQuickSwapPrice = void 0;
const ethers_1 = require("ethers");
const axios_1 = __importDefault(require("axios"));
const config_1 = require("./config");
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
const getQuickSwapPrice = async () => {
    try {
        const provider = new ethers_1.ethers.JsonRpcProvider(config_1.config.rpcUrl);
        const router = new ethers_1.ethers.Contract(config_1.config.quickswapRouter, routerABI, provider);
        // WMATIC address on Polygon
        const WMATIC = '0x0d500B1d8E8eF31E21C99d1Db9A6444d3ADf1270';
        // Get token decimals
        const tokenContract = new ethers_1.ethers.Contract(config_1.config.cesTokenAddress, erc20ABI, provider);
        const decimals = await tokenContract.decimals();
        // Amount to check price for (1 token)
        const amountIn = ethers_1.ethers.parseUnits('1', decimals);
        // Try direct path first: CES -> USDC
        try {
            const directPath = [config_1.config.cesTokenAddress, config_1.config.usdcAddress];
            const amounts = await router.getAmountsOut(amountIn, directPath);
            const usdcAmount = amounts[1];
            const price = parseFloat(ethers_1.ethers.formatUnits(usdcAmount, 6));
            return {
                price,
                timestamp: new Date(),
                source: 'QuickSwap (Direct)'
            };
        }
        catch (directError) {
            // If direct path fails, try through WMATIC: CES -> WMATIC -> USDC
            console.log('Direct path failed, trying through WMATIC...');
            try {
                const pathWithMatic = [config_1.config.cesTokenAddress, WMATIC, config_1.config.usdcAddress];
                const amounts = await router.getAmountsOut(amountIn, pathWithMatic);
                const usdcAmount = amounts[2]; // Get the final USDC amount
                const price = parseFloat(ethers_1.ethers.formatUnits(usdcAmount, 6));
                return {
                    price,
                    timestamp: new Date(),
                    source: 'QuickSwap (via WMATIC)'
                };
            }
            catch (maticError) {
                console.error('QuickSwap price fetch failed for all paths');
                throw new Error('No liquidity found on QuickSwap');
            }
        }
    }
    catch (error) {
        console.error('Error fetching QuickSwap price:', error);
        throw error;
    }
};
exports.getQuickSwapPrice = getQuickSwapPrice;
// Get price from CoinGecko API (alternative)
const getCoinGeckoPrice = async () => {
    try {
        const response = await axios_1.default.get(`https://api.coingecko.com/api/v3/simple/token_price/polygon-pos`, {
            params: {
                contract_addresses: config_1.config.cesTokenAddress.toLowerCase(),
                vs_currencies: 'usd'
            }
        });
        const price = response.data[config_1.config.cesTokenAddress.toLowerCase()]?.usd;
        if (!price) {
            throw new Error('Price not available from CoinGecko');
        }
        return {
            price,
            timestamp: new Date(),
            source: 'CoinGecko'
        };
    }
    catch (error) {
        console.error('Error fetching CoinGecko price:', error);
        throw error;
    }
};
exports.getCoinGeckoPrice = getCoinGeckoPrice;
// Aggregate price from multiple sources with better error handling
const getAggregatedPrice = async () => {
    const providers = [
        { provider: exports.getCoinGeckoPrice, name: 'CoinGecko' },
        { provider: exports.getQuickSwapPrice, name: 'QuickSwap' }
    ];
    const prices = [];
    const errors = [];
    // Try to get prices from all sources
    for (const { provider, name } of providers) {
        try {
            const price = await provider();
            prices.push(price);
            console.log(`✓ ${name}: ${price.price.toFixed(6)}`);
        }
        catch (error) {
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
exports.getAggregatedPrice = getAggregatedPrice;
