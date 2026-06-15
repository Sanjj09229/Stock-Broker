const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const path = require('path');
const fs = require('fs');

const PORT = process.env.PORT || 3000;
const DB_FILE = path.join(__dirname, 'db.json');

// Initial stocks list
const STOCKS_METADATA = {
  'GOOG': { name: 'Alphabet Inc.', price: 175.00, volatility: 0.003 },
  'TSLA': { name: 'Tesla Inc.', price: 180.00, volatility: 0.006 },
  'AMZN': { name: 'Amazon.com Inc.', price: 185.00, volatility: 0.004 },
  'META': { name: 'Meta Platforms Inc.', price: 475.00, volatility: 0.005 },
  'NVDA': { name: 'NVIDIA Corporation', price: 125.00, volatility: 0.008 }
};

// Current prices and price history (last 30 points)
const stocksData = {};
const priceHistory = {};
const MAX_HISTORY = 30;

// Initialize stock data & price history
Object.entries(STOCKS_METADATA).forEach(([ticker, meta]) => {
  stocksData[ticker] = {
    ticker,
    name: meta.name,
    price: meta.price,
    prevPrice: meta.price,
    change: 0.0,
    changePercent: 0.0
  };
  
  // Create simulated history
  priceHistory[ticker] = [];
  let currentSimPrice = meta.price;
  for (let i = 0; i < MAX_HISTORY; i++) {
    const change = (Math.random() - 0.5) * meta.volatility * 2;
    currentSimPrice = currentSimPrice * (1 + change);
    priceHistory[ticker].push(Number(currentSimPrice.toFixed(2)));
  }
  stocksData[ticker].price = Number(currentSimPrice.toFixed(2));
});

// Load user subscriptions from local db.json
let userSubscriptions = {};
function loadSubscriptions() {
  try {
    if (fs.existsSync(DB_FILE)) {
      const data = fs.readFileSync(DB_FILE, 'utf8');
      userSubscriptions = JSON.parse(data);
      console.log('Subscriptions loaded from DB file.');
    } else {
      userSubscriptions = {};
      saveSubscriptions();
    }
  } catch (err) {
    console.error('Error loading subscriptions database:', err);
    userSubscriptions = {};
  }
}

function saveSubscriptions() {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(userSubscriptions, null, 2), 'utf8');
  } catch (err) {
    console.error('Error saving subscriptions database:', err);
  }
}

loadSubscriptions();

// Setup Express
const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// REST endpoints for quick login/subscription fallback or initial actions
app.post('/api/login', (req, res) => {
  const { email } = req.body;
  if (!email || !email.includes('@')) {
    return res.status(400).json({ error: 'Valid email is required' });
  }
  
  const normalizedEmail = email.toLowerCase().trim();
  if (!userSubscriptions[normalizedEmail]) {
    // Default subscriptions for new users
    userSubscriptions[normalizedEmail] = ['GOOG', 'TSLA'];
    saveSubscriptions();
  }
  
  res.json({
    email: normalizedEmail,
    subscriptions: userSubscriptions[normalizedEmail]
  });
});

// Create Server and WebSocket server
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

// Map client WebSocket connections to user emails
const activeClients = new Map(); // socket -> email

// Helper function to send JSON over WebSocket
function sendJson(ws, obj) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(obj));
  }
}

// WebSocket Connection Handler
wss.on('connection', (ws) => {
  console.log('Client connected');
  
  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message);
      
      switch (data.type) {
        case 'auth': {
          const email = data.email ? data.email.toLowerCase().trim() : null;
          if (!email) {
            sendJson(ws, { type: 'error', message: 'Auth failed: Email missing' });
            return;
          }
          
          activeClients.set(ws, email);
          
          // Verify user subscriptions exists
          if (!userSubscriptions[email]) {
            userSubscriptions[email] = ['GOOG', 'TSLA']; // Default
            saveSubscriptions();
          }
          
          console.log(`WebSocket authenticated for: ${email}`);
          
          // Send initial subscription list and stock history
          const subs = userSubscriptions[email];
          const stockDetails = {};
          const historyDetails = {};
          
          subs.forEach(ticker => {
            if (stocksData[ticker]) {
              stockDetails[ticker] = stocksData[ticker];
              historyDetails[ticker] = priceHistory[ticker];
            }
          });
          
          sendJson(ws, {
            type: 'init',
            email: email,
            subscriptions: subs,
            stocks: stockDetails,
            history: historyDetails
          });
          break;
        }
        
        case 'subscribe': {
          const email = activeClients.get(ws);
          const ticker = data.ticker ? data.ticker.toUpperCase() : null;
          
          if (!email) {
            sendJson(ws, { type: 'error', message: 'Not authenticated' });
            return;
          }
          
          if (!ticker || !STOCKS_METADATA[ticker]) {
            sendJson(ws, { type: 'error', message: `Unsupported stock: ${ticker}` });
            return;
          }
          
          if (!userSubscriptions[email]) {
            userSubscriptions[email] = [];
          }
          
          if (!userSubscriptions[email].includes(ticker)) {
            userSubscriptions[email].push(ticker);
            saveSubscriptions();
          }
          
          // Send update back to user
          sendJson(ws, {
            type: 'subscription_updated',
            subscriptions: userSubscriptions[email],
            newStock: stocksData[ticker],
            newStockHistory: priceHistory[ticker]
          });
          
          console.log(`${email} subscribed to ${ticker}`);
          break;
        }
        
        case 'unsubscribe': {
          const email = activeClients.get(ws);
          const ticker = data.ticker ? data.ticker.toUpperCase() : null;
          
          if (!email) {
            sendJson(ws, { type: 'error', message: 'Not authenticated' });
            return;
          }
          
          if (!ticker) return;
          
          if (userSubscriptions[email]) {
            userSubscriptions[email] = userSubscriptions[email].filter(t => t !== ticker);
            saveSubscriptions();
          }
          
          // Send update back to user
          sendJson(ws, {
            type: 'subscription_updated',
            subscriptions: userSubscriptions[email]
          });
          
          console.log(`${email} unsubscribed from ${ticker}`);
          break;
        }
        
        default:
          console.log('Unknown message type:', data.type);
      }
    } catch (err) {
      console.error('Error processing WS message:', err);
    }
  });
  
  ws.on('close', () => {
    const email = activeClients.get(ws);
    activeClients.delete(ws);
    console.log(`Client disconnected: ${email || 'unauthenticated'}`);
  });
  
  ws.on('error', (err) => {
    console.error('WS client error:', err);
  });
});

// Real-time stock update simulation loop (runs every 1 second)
setInterval(() => {
  // Update all stocks
  const updates = {};
  
  Object.keys(STOCKS_METADATA).forEach(ticker => {
    const meta = STOCKS_METADATA[ticker];
    const data = stocksData[ticker];
    
    // Simulate stock price random walk
    // (Math.random() - 0.48) gives a very slight upward drift over time
    const changePercent = (Math.random() - 0.485) * meta.volatility * 2;
    data.prevPrice = data.price;
    data.price = Number((data.price * (1 + changePercent)).toFixed(2));
    
    // Ensure price never falls to 0
    if (data.price <= 0.1) data.price = 0.1;
    
    data.change = Number((data.price - data.prevPrice).toFixed(2));
    data.changePercent = Number(((data.change / data.prevPrice) * 100).toFixed(2));
    
    // Update history
    priceHistory[ticker].push(data.price);
    if (priceHistory[ticker].length > MAX_HISTORY) {
      priceHistory[ticker].shift();
    }
    
    updates[ticker] = data;
  });
  
  // Broadcast matching updates to each active socket based on their subscriptions
  activeClients.forEach((email, ws) => {
    if (ws.readyState === WebSocket.OPEN) {
      const subs = userSubscriptions[email] || [];
      const userUpdates = {};
      
      subs.forEach(ticker => {
        if (updates[ticker]) {
          userUpdates[ticker] = updates[ticker];
        }
      });
      
      if (Object.keys(userUpdates).length > 0) {
        sendJson(ws, {
          type: 'update',
          timestamp: Date.now(),
          stocks: userUpdates
        });
      }
    }
  });
}, 1000);

// Start Server
server.listen(PORT, () => {
  console.log(`===================================================`);
  console.log(`Stock Broker Server is running on port ${PORT}`);
  console.log(`WebSocket Server is integrated`);
  console.log(`View application at: http://localhost:${PORT}`);
  console.log(`===================================================`);
});
