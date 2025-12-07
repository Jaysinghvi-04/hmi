const express = require('express');
const http = require('http');
const { Server } = require("socket.io");
const mqtt = require('mqtt');

// --- Configuration ---
const PORT = 3001;
const MQTT_BROKER = 'mqtt://test.mosquitto.org'; // Public broker for testing
const MQTT_TOPIC = 'plc01/telemetry';

// --- Server Setup ---
const app = express();
const path = require('path');
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*", // Allow React Frontend to connect
    methods: ["GET", "POST"]
  }
});

// Serve static files (so you can browse to http://localhost:3001/index.html instead of using file://)
app.use(express.static(path.join(__dirname)));

// --- 1. MQTT Client Setup (Listening to PLC) ---
const mqttClient = mqtt.connect(MQTT_BROKER);

mqttClient.on('connect', () => {
  console.log(`[MQTT] Connected to broker: ${MQTT_BROKER}`);
  mqttClient.subscribe(MQTT_TOPIC, (err) => {
    if (!err) {
      console.log(`[MQTT] Subscribed to topic: ${MQTT_TOPIC}`);
    }
  });
});

// --- 2. Main Data Processing Logic ---
mqttClient.on('message', (topic, message) => {
  if (topic === MQTT_TOPIC) {
    try {
      // Decode the message (Expecting JSON Array for 6 tanks)
      const rawString = message.toString();
      const tanksData = JSON.parse(rawString);

      // --- Alarm Logic ---
      const alarms = [];

      tanksData.forEach(tank => {
          // High Level Alarm (> 90%)
          if (tank.level >= 90) {
            alarms.push({ 
              id: `ALM_HI_T${tank.id}`, 
              msg: `CRITICAL: Tank ${tank.id} Level High (${Math.round(tank.level)}%)`, 
              severity: 'critical' 
            });
          }
          // Low Level Alarm (< 10%)
          else if (tank.level <= 10) {
             alarms.push({ 
              id: `ALM_LO_T${tank.id}`, 
              msg: `WARNING: Tank ${tank.id} Level Low (${Math.round(tank.level)}%)`, 
              severity: 'warning' 
            });
          }
      });

      // --- 3. Send to Frontend (Socket.IO) ---
      // This sends the full array of tanks to your React Dashboard
      io.emit('telemetry', tanksData);
      
      if (alarms.length > 0) {
        io.emit('alarms', alarms);
        console.log(`[ALARM] ${alarms.length} active alarms sent.`);
      }

      console.log(`[DATA] Received update for ${tanksData.length} tanks.`);

    } catch (error) {
      console.error("[ERROR] Failed to parse PLC message:", error);
    }
  }
});

// Socket connection logging — useful while reproducing client handshake errors
io.on('connection', (socket) => {
  console.log(`[SOCKET] Client connected: ${socket.id} (address=${socket.handshake.address})`);

  socket.on('disconnect', (reason) => {
    console.log(`[SOCKET] Client disconnected: ${socket.id} (reason=${reason})`);
  });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`--- HMI Backend running on http://localhost:${PORT} ---`);
});

// Handle common listen errors gracefully so running `node server.js` twice
// doesn't throw an unhandled exception and crash the process.
server.on('error', (err) => {
  if (err && err.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} already in use. Is another server instance running?`);
    console.error('Common fixes: stop the other process (lsof -iTCP:3001 -sTCP:LISTEN -Pn, kill <PID>) or choose a different PORT.');
    process.exit(1);
  }

  // Re-throw any unexpected errors
  throw err;
});