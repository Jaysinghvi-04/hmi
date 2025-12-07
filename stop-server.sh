#!/usr/bin/env sh
# stop-server.sh — find & kill processes listening on :3001
# POSIX-friendly and safe: will only kill matching PIDs and print results.

PORT=3001

# Resolve script directory and the absolute path to the server.js we intend to manage.
SCRIPT_DIR=$(CDPATH= cd -- "$(dirname "${0:-}")" 2>/dev/null && pwd -P)
SERVER_PATH="$SCRIPT_DIR/server.js"

echo "Searching for processes listening on port ${PORT}..."

# Use lsof to list PIDs; `-t` prints only PIDs which is handy
PIDS=$(lsof -t -iTCP:${PORT} -sTCP:LISTEN -Pn 2>/dev/null || true)

if [ -z "$PIDS" ]; then
  echo "No process found listening on port ${PORT}"
  exit 0
fi

echo "Found PID(s): $PIDS"

for pid in $PIDS; do
  # Check if PID is still running
  # Attempt to stop the process and any parent nodemon/node wrapper that might auto-restart it.
  if kill -0 "$pid" 2>/dev/null; then
    echo "Stopping PID $pid..."
    kill "$pid" 2>/dev/null || echo "Failed to kill $pid — try sudo kill $pid"

    # Also try to find and stop a parent `nodemon` or `node` supervisor process that would restart the child
    parent_pid=$(ps -p "$pid" -o ppid= 2>/dev/null | tr -d ' ' || true)
    while [ -n "$parent_pid" ] && [ "$parent_pid" != "1" ]; do
      CMD=$(ps -p "$parent_pid" -o comm= 2>/dev/null | tr -d ' ' || true)
      if [ -n "$CMD" ]; then
        case "$CMD" in
          nodemon|node|npm*|nodejs)
            echo "Also stopping parent process $parent_pid ($CMD)..."
            kill "$parent_pid" 2>/dev/null || echo "Failed to kill parent $parent_pid"
            # if the parent didn't die quickly, escalate
            sleep 0.2
            if kill -0 "$parent_pid" 2>/dev/null; then
              echo "Parent $parent_pid still alive; escalating to SIGKILL..."
              kill -9 "$parent_pid" 2>/dev/null || echo "Failed to force-kill $parent_pid"
            fi
            ;;
          *)
            # parent isn't nodemon/node — don't escalate
            break
            ;;
        esac
      fi
      parent_pid=$(ps -p "$parent_pid" -o ppid= 2>/dev/null | tr -d ' ' || true)
    done
  else
    echo "PID $pid is not running"
  fi
done

# Try to find any processes that run this exact server.js path (safer than generic 'server.js')
if [ -n "$SERVER_PATH" ] && [ -f "$SERVER_PATH" ]; then
  # Find processes whose command-line includes the absolute server path
  NODESRV=$(pgrep -f "$SERVER_PATH" || true)
  if [ -n "$NODESRV" ]; then
    echo "Found node processes referencing ${SERVER_PATH}: $NODESRV — attempting to stop them..."
    for p in $NODESRV; do
      if kill -0 "$p" 2>/dev/null; then
        echo "Stopping process $p..."
        kill "$p" 2>/dev/null || echo "Failed to stop $p"
        sleep 0.2
        if kill -0 "$p" 2>/dev/null; then
          echo "Process $p still alive; escalating to SIGKILL..."
          kill -9 "$p" 2>/dev/null || echo "Failed to force-kill $p"
        fi
      fi
    done
  fi
fi

echo "Done."

# After attempted stops, check if anything still listens and forcibly kill
LEFT=$(lsof -t -iTCP:${PORT} -sTCP:LISTEN -Pn 2>/dev/null || true)
if [ -n "$LEFT" ]; then
  echo "Processes still listening on ${PORT}: $LEFT — attempting forced kill"
  for p in $LEFT; do
    kill -9 "$p" 2>/dev/null || echo "Unable to force-kill $p"
  done
fi
