require('dotenv').config();
const StellarSDK = require('@stellar/stellar-sdk');
const http = require('http');
const fs = require('fs');
const path = require('path');

// Import DEX
const { SimpleDEX, LiquidityPoolManager } = require('./simple-dex.js');

// Configuration
const PORT = 3000;
const HOST = 'localhost';

// Initialize DEX
const dex = new SimpleDEX();
const poolManager = new LiquidityPoolManager();

// Initialize liquidity pool
async function initializeDEX() {
  console.log('🚀 Initializing DEX...');
  await poolManager.initializeLiquidity();
  console.log('✅ DEX ready for trading!');
}

// HTTP Server
const server = http.createServer((req, res) => {
  // Enable CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  // Parse URL
  const url = new URL(req.url, `http://${HOST}:${PORT}`);
  
  // API Routes
  if (url.pathname === '/api/stats') {
    handleStats(req, res);
  } else if (url.pathname === '/api/orders') {
    handleOrders(req, res);
  } else if (url.pathname === '/api/trades') {
    handleTrades(req, res);
  } else if (url.pathname === '/api/swap' && req.method === 'POST') {
    handleSwap(req, res);
  } else if (url.pathname === '/api/liquidity' && req.method === 'POST') {
    handleLiquidity(req, res);
  } else {
    // Serve static files
    serveStatic(req, res);
  }
});

// API Handlers
function handleStats(req, res) {
  try {
    const stats = dex.getMarketStats();
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(stats));
  } catch (error) {
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: error.message }));
  }
}

function handleOrders(req, res) {
  try {
    const orderBook = dex.getOrderBook();
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(orderBook));
  } catch (error) {
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: error.message }));
  }
}

function handleTrades(req, res) {
  try {
    const trades = dex.getRecentTrades(20);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(trades));
  } catch (error) {
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: error.message }));
  }
}

function handleSwap(req, res) {
  let body = '';
  req.on('data', chunk => {
    body += chunk.toString();
  });

  req.on('end', () => {
    try {
      const { type, amount, price, user } = JSON.parse(body);
      
      let order;
      if (type === 'buy') {
        order = dex.addBuyOrder(user, amount, price);
      } else if (type === 'sell') {
        order = dex.addSellOrder(user, amount, price);
      } else {
        throw new Error('Invalid order type');
      }

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: true, order }));
    } catch (error) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: error.message }));
    }
  });
}

function handleLiquidity(req, res) {
  let body = '';
  req.on('data', chunk => {
    body += chunk.toString();
  });

  req.on('end', () => {
    try {
      const { draculaAmount, piAmount } = JSON.parse(body);
      const result = poolManager.addMoreLiquidity(draculaAmount, piAmount);
      
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(result));
    } catch (error) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: error.message }));
    }
  });
}

// Static file server
function serveStatic(req, res) {
  let filePath = path.join(__dirname, req.url === '/' ? 'trading-interface.html' : req.url);
  
  // Security check
  if (!filePath.startsWith(__dirname)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  // Get file extension
  const extname = path.extname(filePath);
  let contentType = 'text/html';

  switch (extname) {
    case '.js':
      contentType = 'text/javascript';
      break;
    case '.css':
      contentType = 'text/css';
      break;
    case '.json':
      contentType = 'application/json';
      break;
    case '.png':
      contentType = 'image/png';
      break;
    case '.jpg':
      contentType = 'image/jpg';
      break;
    case '.svg':
      contentType = 'image/svg+xml';
      break;
  }

  // Read and serve file
  fs.readFile(filePath, (error, content) => {
    if (error) {
      if (error.code === 'ENOENT') {
        res.writeHead(404);
        res.end('File not found');
      } else {
        res.writeHead(500);
        res.end('Server error');
      }
    } else {
      res.writeHead(200, { 'Content-Type': contentType });
      res.end(content);
    }
  });
}

// Start server
async function startServer() {
  try {
    // Initialize DEX first
    await initializeDEX();
    
    // Start HTTP server
    server.listen(PORT, HOST, () => {
      console.log(`\n🧛‍♂️ DRACULA DEX Server Started!`);
      console.log(`🌐 Server: http://${HOST}:${PORT}`);
      console.log(`📊 Trading Interface: http://${HOST}:${PORT}`);
      console.log(`🔗 API: http://${HOST}:${PORT}/api/stats`);
      console.log(`\n🎮 Open your browser and navigate to: http://${HOST}:${PORT}`);
      console.log(`\n💡 Features:`);
      console.log(`   - Real-time trading`);
      console.log(`   - Order book matching`);
      console.log(`   - Liquidity management`);
      console.log(`   - Market statistics`);
      console.log(`\n🦇 Happy Trading!`);
    });
    
    // Simulate some trading activity
    setInterval(() => {
      const isBuy = Math.random() > 0.5;
      const amount = (Math.random() * 50000 + 5000).toFixed(0);
      const price = (Math.random() * 0.00005 + 0.0001).toFixed(7);
      
      if (isBuy) {
        dex.addBuyOrder(`bot_buy_${Date.now()}`, amount, price);
      } else {
        dex.addSellOrder(`bot_sell_${Date.now()}`, amount, price);
      }
    }, 5000); // Every 5 seconds
    
  } catch (error) {
    console.error('❌ Error starting server:', error);
    process.exit(1);
  }
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log('\n🦇 Shutting down DRACULA DEX server...');
  server.close(() => {
    console.log('✅ Server stopped gracefully');
    process.exit(0);
  });
});

// Start the server
startServer();
