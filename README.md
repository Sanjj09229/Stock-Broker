# ApexTrade: Real-Time Stock Broker Client Dashboard

ApexTrade is a highly interactive, real-time client web dashboard designed to simulate a modern stock broker terminal. The project showcases seamless, asynchronous multi-user communication over WebSockets, featuring a premium dark-themed user interface, live SVG charts, and persistent storage.

---

## 🚀 Key Features (What the Dashboard Does)

1. **Secure Email Session Handling**:
   - Allows users to log in instantly using any valid email address (e.g., `sanjay@gmail.com`). 
   - No passwords are required; the email serves as a unique session key.

2. **Personalized Asset Subscriptions**:
   - Supports 5 major tech stocks: **Google (GOOG)**, **Tesla (TSLA)**, **Amazon (AMZN)**, **Meta (META)**, and **NVIDIA (NVDA)**.
   - Users can choose which assets to subscribe to using a dropdown manager.

3. **Asynchronous Real-Time Updates**:
   - Price updates are generated every second on the backend and pushed to the browser.
   - Prices update instantly on the screen without requiring a page refresh.
   - Visual flash feedback: Price increases flash **emerald green**, and decreases flash **ruby red**.

4. **Live Sparkline Trend Charts**:
   - Each subscribed stock card renders a mini historical trend graph.
   - Charts are drawn dynamically using high-performance, native SVG paths with transparent gradient fills (no external charting library required).
   - The graph shifts smoothly with every second-by-second tick, showing the last 30 data points.

5. **Multi-User Split-Screen Demo**:
   - Includes a **Split Screen Demo Mode** toggle in the header.
   - When enabled, the interface splits into two side-by-side terminal windows.
   - This lets you run two separate users concurrently (e.g., User A and User B) in a single browser window. You can watch them subscribe to different stocks and receive independent, asynchronous price updates.

6. **Local Subscription Persistence**:
   - Subscriptions are saved automatically to a server-side JSON database.
   - If a user logs out, reloads the browser, or restarts the server, their customized portfolio is automatically loaded back upon entering their email.

---

## 🛠️ Technology Stack (What We Used)

### Frontend (Client-Side)
- **HTML5**: Semi-semantic markup establishing layouts for the login wrapper and dashboard panels.
- **Vanilla CSS3 (No Tailwind/Bootstrap)**:
  - Custom CSS variables for clean theme customization.
  - Deep space dark background (`#080c16`) with glowing blurred ambient orbs.
  - CSS Grid and Flexbox for a responsive UI that adapts to split-screen and mobile viewports.
  - Glassmorphic card styling utilizing `backdrop-filter: blur(12px)`.
  - CSS `@keyframes` animations for pulsing connections and stock price flashes.
- **Vanilla ES6 JavaScript**:
  - Manages UI state and WebSocket connections.
  - Calculates and renders coordinate paths for SVG sparkline graphs on the fly.
  - Controls DOM manipulations dynamically.

### Backend (Server-Side)
- **Node.js**: Event-driven JavaScript runtime environment.
- **Express.js**: Web server framework hosting the frontend client files (`public/`).
- **WebSockets (via the `ws` package)**:
  - Handles active two-way connection channels.
  - Maps connected sockets to authenticated emails.
  - Employs server-side filtering: Only streams stock updates to users who are subscribed to them, saving network bandwidth.
- **JSON File-System Database**: A flat-file local JSON store (`db.json`) that manages user records persistently.

---

## ⚙️ How it Works (Under the Hood)
1. **Login & Handshake**: The browser sends a `POST` request to the Express API (`/api/login`) with the user's email. The server fetches or registers the user's subscriptions in `db.json`.
2. **WebSocket Upgrade**: The client establishes a WebSocket connection. Once authenticated, the server returns the initial price histories.
3. **Simulated Feed**: The server runs an interval loop every 1 second. It updates the prices of all 5 stocks using a **Random Walk** formula with customized volatility.
4. **Targeted Streaming**: The server loops through all open sockets and broadcasts price updates containing only the assets present in each user's subscription list.
5. **UI Rendering**: The client receives the payload, compares the price change direction (up/down), triggers a visual flash effect, appends the price to history, and updates the coordinate paths on the SVG sparkline.

---

## 📂 Project Directory Structure

```text
stock-broker-dashboard/
├── db.json               # Flat-file database storing user subscriptions (created dynamically)
├── package.json          # Node dependencies configuration
├── server.js             # Core backend server (HTTP & WebSockets)
├── README.md             # Documentation (This file)
└── public/               # Client-side files served by Express
    ├── index.html        # HTML structure & shell
    ├── style.css         # Styling system & animations
    └── app.js            # Client-side WebSocket controller & SVG renderer
```

---

## 💻 Step-by-Step Guide to Run the Project

### Prerequisites
Before running, make sure you have **Node.js** installed on your computer. You can download it from [nodejs.org](https://nodejs.org/).

---

### Method A: Running Inside VS Code (Recommended)

1. **Open the Project Folder**:
   - Open **VS Code**.
   - Go to the top menu: **File ➔ Open Folder...** (or press `Ctrl + K` then `Ctrl + O`).
   - Navigate to the project directory:
     `C:\Users\sanja\.gemini\antigravity\scratch\stock-broker-dashboard`
   - Click **Select Folder**.

2. **Open the Integrated Terminal**:
   - Go to the top menu in VS Code and click on **Terminal ➔ New Terminal** (or press `Ctrl + ~`).
   - A terminal will appear at the bottom of VS Code.

3. **Install Dependencies** (Only needed the first time):
   - In the terminal panel, run:
     ```bash
     npm install
     ```
   - This downloads the `express` and `ws` folders inside a `node_modules` directory.

4. **Start the Server**:
   - In the terminal panel, run:
     ```bash
     node server.js
     ```
   - You will see this output:
     ```text
     ===================================================
     Stock Broker Server is running on port 3000
     WebSocket Server is integrated
     View application at: http://localhost:3000
     ===================================================
     ```

5. **Open in Web Browser**:
   - Hold the `Ctrl` key and click the link `http://localhost:3000` inside your VS Code terminal.
   - *Alternatively, open Google Chrome or any browser and type `http://localhost:3000` into the address bar.*

---

### Method B: Running via Windows Command Prompt (Alternative)

1. **Open Command Prompt**:
   - Press the `Windows Key`, type `cmd`, and press `Enter`.

2. **Navigate to the Project Directory**:
   - Copy and run the following command:
     ```cmd
     cd C:\Users\sanja\.gemini\antigravity\scratch\stock-broker-dashboard
     ```

3. **Install Dependencies**:
   - Run:
     ```cmd
     npm install
     ```

4. **Start the Server**:
   - Run:
     ```cmd
     node server.js
     ```

5. **Open Web Browser**:
   - Open your browser and go to `http://localhost:3000`.
