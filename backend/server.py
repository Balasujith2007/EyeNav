# backend/server.py

"""Entry point for the EyeNav backend.

Runs the Socket.IO ASGI app + static web files using uvicorn.
The server listens on port 8765 and serves:
  - /socket.io/  → Socket.IO events (websocket.py)
  - /            → web/ static files  (index.html, app.js, etc.)
"""

import asyncio
import logging
import sys
from pathlib import Path
from threading import Thread

# Fix sys.path so backend imports work regardless of execution context
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import uvicorn
from starlette.applications import Starlette
from starlette.routing import Mount
from starlette.staticfiles import StaticFiles
from backend.websocket import app as sio_app, send_command, connected_clients
from backend.network import get_local_ip

logger = logging.getLogger("EyeNavServer")

BASE_DIR = Path(__file__).resolve().parent.parent
WEB_DIR = BASE_DIR / "web"

if not WEB_DIR.exists():
    print(f"ERROR: Web directory '{WEB_DIR}' does not exist.")
    sys.exit(1)

# Build the combined ASGI app:
#   /socket.io/ → Socket.IO handler
#   /           → static web files
combined_app = Starlette(
    routes=[
        Mount("/socket.io", app=sio_app),
        Mount("/", app=StaticFiles(directory=str(WEB_DIR), html=True), name="static"),
    ]
)



def start_server(host: str = "0.0.0.0", port: int = 8766):
    """Start the combined server in a background daemon thread."""
    ip = get_local_ip()
    print(f"Starting EyeNav server on http://{host}:{port}  (LAN: http://{ip}:{port})")

    def run():
        uvicorn.run(combined_app, host=host, port=port, log_level="info")

    thread = Thread(target=run, daemon=True)
    thread.start()
    return thread


class MobileControllerServer:
    """Manages the lifecycle of the EyeNav WebSocket/Socket.IO server."""

    def __init__(self, host: str = "0.0.0.0", port: int = 8766):
        self.host = host
        self.port = port
        self.thread = None

    def start(self):
        """Start the server in a background thread (idempotent)."""
        if not self.thread:
            self.thread = start_server(self.host, self.port)
            logger.info("MobileControllerServer started")
        else:
            logger.info("Server already running")

    def send_action(self, action: str):
        """Forward *action* to all connected Android clients."""
        from backend import websocket
        if websocket.server_loop is not None:
            asyncio.run_coroutine_threadsafe(websocket.send_command(action), websocket.server_loop)
        else:
            logger.warning("Attempted to send command '%s' but no server loop is active (no clients connected).", action)

    def get_status(self) -> dict:
        """Return a status dict suitable for overlay display in the main loop."""
        from backend import websocket
        return {
            "server_running": self.thread is not None,
            "ip_address": get_local_ip(),
            "connected_clients": len(websocket.connected_clients),
            "last_command": websocket.last_sent_command,
            "commands_sent": websocket.commands_sent,
        }


if __name__ == "__main__":
    import time

    srv = MobileControllerServer()
    srv.start()
    print("Server running. Open http://localhost:8765 in your browser.")
    try:
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        logger.info("Shutting down server")
