// ApexTrade Client Terminal Engine

// Stock logo SVG components for premium visual look
const LOGO_SVGS = {
  'GOOG': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10c5.52 0 10-4.48 10-10S17.52 2 12 2zm0 14c-2.21 0-4-1.79-4-4s1.79-4 4-4 4 1.79 4 4-1.79 4-4 4zm4-4h-4" />
           </svg>`,
  'TSLA': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
           </svg>`,
  'AMZN': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4zM3 6h18M16 10a4 4 0 0 1-8 0" />
           </svg>`,
  'META': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M10 16c-2.21 0-4-1.79-4-4s1.79-4 4-4 4 1.79 4 4-1.79 4-4 4z" />
            <path d="M14 16c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4z" />
           </svg>`,
  'NVDA': `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z" />
            <path d="M12 6a6 6 0 0 1 6 6c0 2.2-1.2 4.1-3 5" />
            <path d="M12 9a3 3 0 0 1 3 3c0 1.1-.6 2-1.5 2.5" />
           </svg>`
};

// Application State
let isSplitMode = false;

// Terminal structure to keep code modular and support multi-user split screens
const terminals = {
  'a': {
    id: 'a',
    email: null,
    ws: null,
    subscribed: [],
    stocks: {},
    history: {},
    elements: null
  },
  'b': {
    id: 'b',
    email: null,
    ws: null,
    subscribed: [],
    stocks: {},
    history: {},
    elements: null
  }
};

// Initialize DOM element references for each terminal
function initTerminalElements() {
  Object.keys(terminals).forEach(id => {
    terminals[id].elements = {
      loginWrapper: document.getElementById(`login-wrapper-${id}`),
      loginForm: document.getElementById(`login-form-${id}`),
      emailInput: document.getElementById(`email-input-${id}`),
      dashboardContent: document.getElementById(`dashboard-content-${id}`),
      avatar: document.getElementById(`avatar-${id}`),
      emailDisplay: document.getElementById(`user-email-display-${id}`),
      statusDot: document.getElementById(`status-dot-${id}`),
      statusText: document.getElementById(`status-text-${id}`),
      subCount: document.getElementById(`sub-count-${id}`),
      stockSelect: document.getElementById(`stock-select-${id}`),
      subscribeBtn: document.getElementById(`subscribe-btn-${id}`),
      stocksGrid: document.getElementById(`stocks-grid-${id}`),
      emptyState: document.getElementById(`empty-state-${id}`),
      logoutBtn: document.getElementById(`logout-btn-${id}`)
    };
  });
}

// Set up UI Event listeners
function setupEventListeners() {
  const toggleSplitBtn = document.getElementById('toggle-split-btn');
  const workspaceContainer = document.getElementById('workspace-container');
  const panelB = document.getElementById('panel-b');
  const splitBtnText = document.getElementById('split-btn-text');

  // Toggle Split-Screen Demo Mode
  toggleSplitBtn.addEventListener('click', () => {
    isSplitMode = !isSplitMode;
    
    if (isSplitMode) {
      workspaceContainer.classList.add('split-mode');
      panelB.classList.remove('hidden');
      toggleSplitBtn.classList.add('btn-primary');
      toggleSplitBtn.classList.remove('btn-secondary');
      splitBtnText.textContent = "Single Screen Mode";
    } else {
      workspaceContainer.classList.remove('split-mode');
      panelB.classList.add('hidden');
      toggleSplitBtn.classList.remove('btn-primary');
      toggleSplitBtn.classList.add('btn-secondary');
      splitBtnText.textContent = "Split Screen Demo Mode";
      
      // If terminal B is running, disconnect it
      disconnectTerminal(terminals.b);
    }
  });

  // Setup form submits and action listeners for both terminals
  Object.values(terminals).forEach(term => {
    // Login Submit
    term.elements.loginForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const email = term.elements.emailInput.value.trim();
      if (email) {
        connectTerminal(term, email);
      }
    });

    // Subscribe Button Click
    term.elements.subscribeBtn.addEventListener('click', () => {
      const ticker = term.elements.stockSelect.value;
      if (ticker) {
        subscribeStock(term, ticker);
      }
    });

    // Logout Button Click
    term.elements.logoutBtn.addEventListener('click', () => {
      disconnectTerminal(term);
    });
  });
}

// Authenticate and establish WebSocket connection
async function connectTerminal(term, email) {
  try {
    // 1. Initial REST login check and retrieve initial configuration
    const response = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    });
    
    if (!response.ok) {
      const err = await response.json();
      alert(`Login failed: ${err.error || 'Server error'}`);
      return;
    }
    
    const userData = await response.json();
    term.email = userData.email;
    
    // 2. Adjust UI state
    term.elements.loginWrapper.classList.add('hidden');
    term.elements.dashboardContent.classList.remove('hidden');
    
    // Update user headers
    term.elements.emailDisplay.textContent = term.email;
    term.elements.avatar.textContent = term.email.substring(0, 2).toUpperCase();
    
    // 3. Open WebSocket Connection
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}`;
    
    term.elements.statusDot.className = 'status-dot pulsing';
    term.elements.statusText.textContent = 'Connecting...';
    
    term.ws = new WebSocket(wsUrl);
    
    term.ws.onopen = () => {
      term.elements.statusDot.className = 'status-dot pulsing';
      term.elements.statusText.textContent = 'Active Real-Time';
      // Authenticate WebSocket Session
      term.ws.send(JSON.stringify({
        type: 'auth',
        email: term.email
      }));
    };
    
    term.ws.onmessage = (event) => {
      const message = JSON.parse(event.data);
      handleWebSocketMessage(term, message);
    };
    
    term.ws.onclose = () => {
      term.elements.statusDot.className = 'status-dot disconnected';
      term.elements.statusText.textContent = 'Connection Closed';
    };
    
    term.ws.onerror = (err) => {
      console.error(`Terminal ${term.id} WS Error:`, err);
      term.elements.statusDot.className = 'status-dot disconnected';
      term.elements.statusText.textContent = 'Connection Error';
    };
    
  } catch (error) {
    console.error('Error connecting terminal:', error);
    alert('Failed to connect to the server terminal. Please ensure server is running.');
  }
}

// Disconnect websocket and restore login screen
function disconnectTerminal(term) {
  if (term.ws) {
    term.ws.close();
    term.ws = null;
  }
  
  term.email = null;
  term.subscribed = [];
  term.stocks = {};
  term.history = {};
  
  // Clear select and stocks grid
  term.elements.stockSelect.value = '';
  term.elements.stocksGrid.innerHTML = '';
  term.elements.emptyState.classList.remove('hidden');
  term.elements.stocksGrid.appendChild(term.elements.emptyState);
  
  // Reset input and switch panels
  term.elements.emailInput.value = '';
  term.elements.dashboardContent.classList.add('hidden');
  term.elements.loginWrapper.classList.remove('hidden');
}

// Handle WebSocket Streams
function handleWebSocketMessage(term, message) {
  switch (message.type) {
    case 'init': {
      term.subscribed = message.subscriptions;
      term.stocks = message.stocks;
      term.history = message.history;
      
      renderDashboardGrid(term);
      updateSelectOptions(term);
      break;
    }
    
    case 'subscription_updated': {
      term.subscribed = message.subscriptions;
      if (message.newStock) {
        term.stocks[message.newStock.ticker] = message.newStock;
        term.history[message.newStock.ticker] = message.newStockHistory;
      }
      
      // Clean up unsubscribed items from local cache
      Object.keys(term.stocks).forEach(ticker => {
        if (!term.subscribed.includes(ticker)) {
          delete term.stocks[ticker];
          delete term.history[ticker];
        }
      });
      
      renderDashboardGrid(term);
      updateSelectOptions(term);
      break;
    }
    
    case 'update': {
      // Process real-time price changes
      Object.entries(message.stocks).forEach(([ticker, data]) => {
        const prevData = term.stocks[ticker];
        
        // Save price in history
        if (!term.history[ticker]) {
          term.history[ticker] = [];
        }
        term.history[ticker].push(data.price);
        if (term.history[ticker].length > 30) {
          term.history[ticker].shift();
        }
        
        // Update model cache
        term.stocks[ticker] = data;
        
        // Trigger live visual update on UI
        updateStockCardUI(term, ticker, prevData, data);
      });
      break;
    }
    
    case 'error':
      console.error(`Backend reported error on terminal ${term.id}:`, message.message);
      break;
  }
}

// Request backend subscription update
function subscribeStock(term, ticker) {
  if (term.ws && term.ws.readyState === WebSocket.OPEN) {
    term.ws.send(JSON.stringify({
      type: 'subscribe',
      ticker
    }));
    // Reset selection box
    term.elements.stockSelect.value = '';
  }
}

// Request backend unsubscribe action
function unsubscribeStock(term, ticker) {
  if (term.ws && term.ws.readyState === WebSocket.OPEN) {
    term.ws.send(JSON.stringify({
      type: 'unsubscribe',
      ticker
    }));
  }
}

// Render the grid cards based on active subscriptions
function renderDashboardGrid(term) {
  // Clear grid except the hidden empty state template
  term.elements.stocksGrid.innerHTML = '';
  term.elements.stocksGrid.appendChild(term.elements.emptyState);
  
  term.elements.subCount.textContent = term.subscribed.length;
  
  if (term.subscribed.length === 0) {
    term.elements.emptyState.classList.remove('hidden');
    return;
  }
  
  term.elements.emptyState.classList.add('hidden');
  
  term.subscribed.forEach(ticker => {
    const data = term.stocks[ticker];
    if (!data) return;
    
    const card = document.createElement('div');
    card.className = 'stock-card';
    card.id = `card-${term.id}-${ticker}`;
    
    const isUp = data.change >= 0;
    const trendClass = isUp ? 'up' : 'down';
    const sign = isUp ? '+' : '';
    const logoSvg = LOGO_SVGS[ticker] || '';
    
    card.innerHTML = `
      <div class="stock-card-header">
        <div class="stock-identity">
          <div class="stock-logo">${logoSvg}</div>
          <div class="stock-titles">
            <h5>${ticker}</h5>
            <span>${data.name}</span>
          </div>
        </div>
        <button class="btn-unsubscribe" onclick="handleCardUnsubscribe('${term.id}', '${ticker}')" title="Unsubscribe">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>
      </div>
      <div class="stock-card-body">
        <div class="stock-price-display">
          <span>Live Value</span>
          <div class="stock-price-value" id="price-${term.id}-${ticker}">$${data.price.toFixed(2)}</div>
        </div>
        <div class="trend-badge ${trendClass}" id="trend-${term.id}-${ticker}">
          <span class="trend-arrow">${isUp ? '▲' : '▼'}</span>
          <span class="trend-percentage">${sign}${data.changePercent.toFixed(2)}%</span>
        </div>
      </div>
      <div class="stock-card-footer">
        <div class="sparkline-wrapper">
          <svg class="sparkline-svg" id="spark-${term.id}-${ticker}" viewBox="0 0 200 50" preserveAspectRatio="none"></svg>
        </div>
      </div>
    `;
    
    term.elements.stocksGrid.appendChild(card);
    // Draw initial historical sparkline
    drawSparkline(term, ticker);
  });
}

// Global hook for card unsubscribe button inside dynamically rendered template
window.handleCardUnsubscribe = function(termId, ticker) {
  const term = terminals[termId];
  if (term) {
    unsubscribeStock(term, ticker);
  }
};

// Update active option elements (cannot subscribe to already active items)
function updateSelectOptions(term) {
  const select = term.elements.stockSelect;
  const options = select.options;
  
  for (let i = 1; i < options.length; i++) {
    const opt = options[i];
    if (term.subscribed.includes(opt.value)) {
      opt.disabled = true;
      opt.text = `${opt.value} (Subscribed)`;
    } else {
      opt.disabled = false;
      opt.text = opt.value + ' (' + getStockCompanyName(opt.value) + ')';
    }
  }
}

function getStockCompanyName(ticker) {
  const names = {
    'GOOG': 'Alphabet Inc.',
    'TSLA': 'Tesla Inc.',
    'AMZN': 'Amazon.com Inc.',
    'META': 'Meta Platforms Inc.',
    'NVDA': 'NVIDIA Corporation'
  };
  return names[ticker] || '';
}

// Dynamically update existing Stock Card DOM Elements with Price Flashes and recalculate sparkline paths
function updateStockCardUI(term, ticker, prevData, currentData) {
  const priceEl = document.getElementById(`price-${term.id}-${ticker}`);
  const trendEl = document.getElementById(`trend-${term.id}-${ticker}`);
  
  if (!priceEl || !trendEl) return;
  
  const isUp = currentData.price >= (prevData ? prevData.price : currentData.price);
  
  // Update Price
  priceEl.textContent = `$${currentData.price.toFixed(2)}`;
  
  // Set Flash Animation
  priceEl.classList.remove('flash-up', 'flash-down');
  // Trigger reflow to restart css animation
  void priceEl.offsetWidth; 
  priceEl.classList.add(isUp ? 'flash-up' : 'flash-down');
  
  // Update Trend Badge
  const changeIsUp = currentData.change >= 0;
  const trendClass = changeIsUp ? 'up' : 'down';
  const sign = changeIsUp ? '+' : '';
  
  trendEl.className = `trend-badge ${trendClass}`;
  trendEl.innerHTML = `
    <span class="trend-arrow">${changeIsUp ? '▲' : '▼'}</span>
    <span class="trend-percentage">${sign}${currentData.changePercent.toFixed(2)}%</span>
  `;
  
  // Re-draw Sparkline
  drawSparkline(term, ticker);
}

// Draw smooth gradient SVG sparkline path
function drawSparkline(term, ticker) {
  const svg = document.getElementById(`spark-${term.id}-${ticker}`);
  if (!svg) return;
  
  const prices = term.history[ticker];
  if (!prices || prices.length < 2) return;
  
  const svgWidth = 200;
  const svgHeight = 50;
  
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const range = max - min === 0 ? 1 : max - min;
  
  // Add a bit of padding to top & bottom so charts look nicer
  const padMin = min - range * 0.05;
  const padMax = max + range * 0.05;
  const padRange = padMax - padMin;
  
  // Calculate points
  const points = prices.map((price, index) => {
    const x = (index / (prices.length - 1)) * svgWidth;
    const y = svgHeight - ((price - padMin) / padRange) * svgHeight;
    return { x, y };
  });
  
  // Build line path
  let dLine = `M ${points[0].x} ${points[0].y}`;
  for (let i = 1; i < points.length; i++) {
    dLine += ` L ${points[i].x} ${points[i].y}`;
  }
  
  // Build fill area path (closes the shape to the bottom of the SVG viewport)
  const dArea = `${dLine} L ${points[points.length - 1].x} ${svgHeight} L ${points[0].x} ${svgHeight} Z`;
  
  // Detect positive or negative performance overall for line color scheme
  const initialPrice = prices[0];
  const finalPrice = prices[prices.length - 1];
  const isPositive = finalPrice >= initialPrice;
  const strokeColor = isPositive ? 'var(--trend-up)' : 'var(--trend-down)';
  const gradId = `gradient-${term.id}-${ticker}`;
  const stopColor = isPositive ? '#10b981' : '#ef4444';
  
  // Render inner SVGs with standard reusable layouts
  svg.innerHTML = `
    <defs>
      <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${stopColor}" stop-opacity="0.25"/>
        <stop offset="100%" stop-color="${stopColor}" stop-opacity="0.00"/>
      </linearGradient>
    </defs>
    <path d="${dArea}" fill="url(#${gradId})" />
    <path d="${dLine}" fill="none" stroke="${strokeColor}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
  `;
}

// App Initialization
document.addEventListener('DOMContentLoaded', () => {
  initTerminalElements();
  setupEventListeners();
});
