# HMI Backend / Frontend

Quick notes to avoid the socket.io connection issues you saw in the browser devtools:

- Start the backend server so it serves the UI over HTTP (don't open `index.html` via `file://` in your browser).

  ```bash
  npm start
  # or
  node server.js
  ```

- Then open the dashboard in your browser at:

  http://localhost:3001/index.html

  This ensures the Socket.IO client connects to the same origin and avoids polling/XHR connection refusal errors.

- I also added socket connection logging to `server.js` so you can see connect/disconnect events in the server logs.

Convenience scripts
-------------------

You can now use the following npm helpers:

- Start the server normally:

  ```bash
  npm start
  ```

- Start the server in development mode (auto-restarts on change) — uses `nodemon`:

  ```bash
  npm run dev
  ```

- Stop any server instance listening on :3001 (useful if you accidentally run a second instance):

  ```bash
  npm run stop-server
  ```

The `stop-server` script looks for processes listening on port 3001 and will attempt to stop them gracefully. It's safer than running `kill` manually.
