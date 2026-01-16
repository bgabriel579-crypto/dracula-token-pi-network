require('dotenv').config();
const StellarSDK = require('@stellar/stellar-sdk');

// Configuration
const server = new StellarSDK.Horizon.Server('https://api.testnet.minepi.com');
const NETWORK_PASSPHRASE = 'Pi Testnet';

// DRACULA Token Configuration
const DRACULA_ASSET = new StellarSDK.Asset(
  'DRACULA',
  'GC3E4SQ5EJKLLQ5Q3SNLAFND45OSACSWGR4BTM67WTODT674SZVKFLFT'
);

// Simple Order Book for DRACULA/PI
class SimpleDEX {
  constructor() {
    this.orderBook = {
      buy: [],  // Buy orders (PI -> DRACULA)
      sell: []  // Sell orders (DRACULA -> PI)
    };
    this.trades = [];
    this.liquidity = {
      dracula: '10000000',  // 10M initial
      pi: '1000'            // 1000 PI initial
    };
  }

  // Add buy order (buy DRACULA with PI)
  addBuyOrder(buyerPublicKey, draculaAmount, maxPrice) {
    const piNeeded = (parseFloat(draculaAmount) * parseFloat(maxPrice)).toFixed(7);
    
    const order = {
      id: Date.now().toString(),
      type: 'buy',
      buyer: buyerPublicKey,
      draculaAmount,
      maxPrice,
      piNeeded,
      timestamp: new Date().toISOString(),
      status: 'pending'
    };

    this.orderBook.buy.push(order);
    console.log(`📈 Buy order added: ${draculaAmount} DRACULA at max ${maxPrice} PI`);
    
    this.matchOrders();
    return order;
  }

  // Add sell order (sell DRACULA for PI)
  addSellOrder(sellerPublicKey, draculaAmount, minPrice) {
    const piReceived = (parseFloat(draculaAmount) * parseFloat(minPrice)).toFixed(7);
    
    const order = {
      id: Date.now().toString(),
      type: 'sell',
      seller: sellerPublicKey,
      draculaAmount,
      minPrice,
      piReceived,
      timestamp: new Date().toISOString(),
      status: 'pending'
    };

    this.orderBook.sell.push(order);
    console.log(`📉 Sell order added: ${draculaAmount} DRACULA at min ${minPrice} PI`);
    
    this.matchOrders();
    return order;
  }

  // Match buy and sell orders
  matchOrders() {
    const buyOrders = this.orderBook.buy.sort((a, b) => parseFloat(b.maxPrice) - parseFloat(a.maxPrice));
    const sellOrders = this.orderBook.sell.sort((a, b) => parseFloat(a.minPrice) - parseFloat(b.minPrice));

    for (const buyOrder of buyOrders) {
      if (buyOrder.status !== 'pending') continue;

      for (const sellOrder of sellOrders) {
        if (sellOrder.status !== 'pending') continue;

        // Check if prices match
        if (parseFloat(buyOrder.maxPrice) >= parseFloat(sellOrder.minPrice)) {
          // Execute trade
          const tradeAmount = Math.min(
            parseFloat(buyOrder.draculaAmount),
            parseFloat(sellOrder.draculaAmount)
          );

          const tradePrice = (parseFloat(buyOrder.maxPrice) + parseFloat(sellOrder.minPrice)) / 2;
          const piAmount = (tradeAmount * tradePrice).toFixed(7);

          const trade = {
            id: Date.now().toString(),
            buyOrderId: buyOrder.id,
            sellOrderId: sellOrder.id,
            draculaAmount: tradeAmount.toString(),
            piAmount,
            price: tradePrice.toString(),
            timestamp: new Date().toISOString()
          };

          this.trades.push(trade);
          console.log(`💰 Trade executed: ${tradeAmount} DRACULA for ${piAmount} PI`);

          // Update order status
          if (parseFloat(buyOrder.draculaAmount) === tradeAmount) {
            buyOrder.status = 'filled';
          } else {
            buyOrder.draculaAmount = (parseFloat(buyOrder.draculaAmount) - tradeAmount).toString();
            buyOrder.piNeeded = (parseFloat(buyOrder.draculaAmount) * parseFloat(buyOrder.maxPrice)).toFixed(7);
          }

          if (parseFloat(sellOrder.draculaAmount) === tradeAmount) {
            sellOrder.status = 'filled';
          } else {
            sellOrder.draculaAmount = (parseFloat(sellOrder.draculaAmount) - tradeAmount).toString();
            sellOrder.piReceived = (parseFloat(sellOrder.draculaAmount) * parseFloat(sellOrder.minPrice)).toFixed(7);
          }

          break; // Move to next buy order
        }
      }
    }
  }

  // Get current price (last trade price or weighted average)
  getCurrentPrice() {
    if (this.trades.length > 0) {
      return this.trades[this.trades.length - 1].price;
    }
    
    // Fallback to liquidity ratio
    return (parseFloat(this.liquidity.pi) / parseFloat(this.liquidity.dracula)).toFixed(7);
  }

  // Get order book
  getOrderBook() {
    return {
      buy: this.orderBook.buy.filter(o => o.status === 'pending'),
      sell: this.orderBook.sell.filter(o => o.status === 'pending')
    };
  }

  // Get recent trades
  getRecentTrades(limit = 10) {
    return this.trades.slice(-limit);
  }

  // Add liquidity (manual)
  addLiquidity(draculaAmount, piAmount) {
    this.liquidity.dracula = (parseFloat(this.liquidity.dracula) + parseFloat(draculaAmount)).toString();
    this.liquidity.pi = (parseFloat(this.liquidity.pi) + parseFloat(piAmount)).toString();
    
    console.log(`💧 Liquidity added: ${draculaAmount} DRACULA + ${piAmount} PI`);
    console.log(`🏊 Total liquidity: ${this.liquidity.dracula} DRACULA + ${this.liquidity.pi} PI`);
    
    return this.liquidity;
  }

  // Get market stats
  getMarketStats() {
    const recentTrades = this.getRecentTrades(100);
    const volume24h = recentTrades.reduce((sum, trade) => sum + parseFloat(trade.draculaAmount), 0);
    const priceChange = this.getPriceChange();
    
    return {
      price: this.getCurrentPrice(),
      volume24h: volume24h.toString(),
      priceChange24h: priceChange,
      liquidity: this.liquidity,
      totalOrders: this.orderBook.buy.length + this.orderBook.sell.length,
      totalTrades: this.trades.length
    };
  }

  getPriceChange() {
    if (this.trades.length < 2) return '0';
    
    const recent = this.trades.slice(-10);
    const older = this.trades.slice(-20, -10);
    
    if (older.length === 0) return '0';
    
    const recentAvg = recent.reduce((sum, t) => sum + parseFloat(t.price), 0) / recent.length;
    const olderAvg = older.reduce((sum, t) => sum + parseFloat(t.price), 0) / older.length;
    
    const change = ((recentAvg - olderAvg) / olderAvg * 100).toFixed(2);
    return change;
  }
}

// Liquidity Pool Manager
class LiquidityPoolManager {
  constructor() {
    this.dex = new SimpleDEX();
    this.issuerKeypair = StellarSDK.Keypair.fromSecret(process.env.ISSUER_SECRET_KEY);
    this.distributorKeypair = StellarSDK.Keypair.fromSecret(process.env.DISTRIBUTOR_SECRET_KEY);
  }

  // Initialize with initial liquidity
  async initializeLiquidity() {
    console.log('🚀 Initializing DRACULA Liquidity Pool...\n');

    // Add initial liquidity to DEX
    this.dex.addLiquidity('10000000', '1000'); // 10M DRACULA + 1000 PI

    // Create some sample orders for demonstration
    this.dex.addSellOrder(this.issuerKeypair.publicKey(), '1000000', '0.0001');
    this.dex.addBuyOrder(this.distributorKeypair.publicKey(), '500000', '0.00011');
    this.dex.addSellOrder(this.issuerKeypair.publicKey(), '2000000', '0.00012');

    console.log('✅ Liquidity pool initialized!');
    console.log('📊 Current market stats:');
    this.printMarketStats();
  }

  printMarketStats() {
    const stats = this.dex.getMarketStats();
    
    console.log('\n📊 DRACULA Market Stats:');
    console.log(`💰 Current Price: ${stats.price} PI`);
    console.log(`📈 24h Volume: ${stats.volume24h} DRACULA`);
    console.log(`📊 24h Change: ${stats.priceChange24h}%`);
    console.log(`💧 Liquidity: ${stats.liquidity.dracula} DRACULA + ${stats.liquidity.pi} PI`);
    console.log(`📋 Orders: ${stats.totalOrders} | Trades: ${stats.totalTrades}`);
  }

  // Simulate trading
  simulateTrading() {
    console.log('\n🎮 Simulating Trading Activity...\n');

    // Simulate random trades
    for (let i = 0; i < 5; i++) {
      const isBuy = Math.random() > 0.5;
      const amount = (Math.random() * 100000 + 10000).toFixed(0);
      const price = (Math.random() * 0.00005 + 0.0001).toFixed(7);
      
      if (isBuy) {
        this.dex.addBuyOrder(
          `simulator_buy_${i}`,
          amount,
          price
        );
      } else {
        this.dex.addSellOrder(
          `simulator_sell_${i}`,
          amount,
          price
        );
      }
    }

    console.log('📈 Order Book:');
    const orderBook = this.dex.getOrderBook();
    
    console.log('\n🟢 Buy Orders:');
    orderBook.buy.slice(0, 3).forEach(order => {
      console.log(`  ${order.draculaAmount} DRACULA @ ${order.maxPrice} PI`);
    });
    
    console.log('\n🔴 Sell Orders:');
    orderBook.sell.slice(0, 3).forEach(order => {
      console.log(`  ${order.draculaAmount} DRACULA @ ${order.minPrice} PI`);
    });

    console.log('\n💰 Recent Trades:');
    const recentTrades = this.dex.getRecentTrades(3);
    recentTrades.forEach(trade => {
      console.log(`  ${trade.draculaAmount} DRACULA @ ${trade.price} PI`);
    });

    this.printMarketStats();
  }

  // Add more liquidity
  async addMoreLiquidity(draculaAmount, piAmount) {
    try {
      console.log(`💧 Adding liquidity: ${draculaAmount} DRACULA + ${piAmount} PI`);
      
      // In a real implementation, this would transfer tokens to the pool
      // For now, we just update the DEX liquidity
      this.dex.addLiquidity(draculaAmount, piAmount);
      
      console.log('✅ Liquidity added successfully!');
      this.printMarketStats();
      
      return { success: true };
    } catch (error) {
      console.error('❌ Error adding liquidity:', error.message);
      return { success: false, error: error.message };
    }
  }
}

// Main execution
async function main() {
  console.log('🧛‍♂️ DRACULA TOKEN - Liquidity Pool & DEX');
  console.log('==========================================\n');

  const poolManager = new LiquidityPoolManager();

  // Initialize pool
  await poolManager.initializeLiquidity();

  // Simulate some trading
  poolManager.simulateTrading();

  console.log('\n🎯 Next Steps:');
  console.log('1. Deploy trading interface');
  console.log('2. Connect real Pi Wallet');
  console.log('3. Enable real transactions');
  console.log('4. Add more liquidity providers');
  console.log('5. List on Pi Network DEX aggregators');
}

// Run if called directly
if (require.main === module) {
  main().catch(console.error);
}

module.exports = {
  SimpleDEX,
  LiquidityPoolManager
};
