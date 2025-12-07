const { io } = require('socket.io-client');

const socket = io('http://localhost:3001', {
  reconnectionAttempts: 3,
  timeout: 5000
});

socket.on('connect', () => {
  console.log('[TEST CLIENT] Connected to server, id =', socket.id);
  socket.close();
});

socket.on('connect_error', (err) => {
  console.error('[TEST CLIENT] connect_error', err.message);
  process.exit(1);
});

socket.on('disconnect', (reason) => {
  console.log('[TEST CLIENT] disconnected', reason);
});
