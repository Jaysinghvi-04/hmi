const mqtt = require('mqtt');

// Connect to the public test broker (same as your server)
const client = mqtt.connect('mqtt://test.mosquitto.org');
const TOPIC = 'plc01/telemetry';

console.log("--- 🏭 6-Tank PLC Simulator Started ---");
console.log(`Connecting to MQTT broker...`);

// Initialize 6 Tanks with random starting values
let tanks = Array.from({ length: 6 }, (_, i) => ({
    id: i + 1,
    level: Math.floor(Math.random() * 100), // Random start level 0-100
    setpoint: 50,                           // Default setpoint
    pump: false,                            // false = STOPPED, true = RUNNING
    fillMode: Math.random() > 0.5           // Internal logic: is it currently filling or draining?
}));

client.on('connect', () => {
    console.log("✅ Connected to MQTT. Starting simulation loop...");
    
    // Run the physics loop every 1 second
    setInterval(() => {
        simulatePhysics();
        publishTelemetry();
    }, 1000);
});

function simulatePhysics() {
    // Update physics for all 6 tanks
    tanks = tanks.map(tank => {
        let newLevel = tank.level;

        // --- Physics Logic ---
        if (tank.pump) {
            // If pump is RUNNING, move level towards the setpoint
            if (newLevel < tank.setpoint) {
                newLevel += 2.5; // Fill rate
            } else if (newLevel > tank.setpoint) {
                newLevel -= 2.5; // Drain rate
            }
        } else {
            // If pump is STOPPED, add slight natural fluctuation (noise)
            // This makes it look "alive" instead of static
            newLevel += (Math.random() - 0.5) * 0.5;
        }

        // --- Logic to auto-toggle pumps (Simulation behavior) ---
        // In a real PLC, this would be PID control. Here we just toggle for demo.
        if (tank.pump && Math.abs(newLevel - tank.setpoint) < 2) {
            // If we reached the target, stop the pump
            tank.pump = false; 
            console.log(`[PLC] Tank ${tank.id} reached setpoint. Stopping pump.`);
        }

        // Keep values strictly between 0 and 100
        newLevel = Math.max(0, Math.min(100, newLevel));

        return { ...tank, level: newLevel };
    });

    // Randomly start a pump occasionally if it's stopped
    if (Math.random() > 0.8) {
        const randomTankIndex = Math.floor(Math.random() * 6);
        if (!tanks[randomTankIndex].pump) {
            tanks[randomTankIndex].pump = true;
            tanks[randomTankIndex].setpoint = Math.floor(Math.random() * 80) + 10; // Pick a new random target
            console.log(`[PLC] Auto-starting Pump ${randomTankIndex + 1} to target ${tanks[randomTankIndex].setpoint}`);
        }
    }
}

function publishTelemetry() {
    // Prepare payload
    // We send a JSON string so the backend can easily parse all 6 tanks at once
    const payload = JSON.stringify(tanks);
    
    client.publish(TOPIC, payload);
    console.log(`[TX] Sent update for 6 tanks.`);
}

// Handle errors
client.on('error', (err) => {
    console.error('MQTT Error:', err);
});