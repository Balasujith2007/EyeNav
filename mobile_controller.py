import asyncio
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))

from backend import server

# Mapping from desktop actions to Android command strings
_DIRECTION_MAP = {
    "LEFT": "PREVIOUS",
    "RIGHT": "NEXT",
    "UP": "VOLUME_UP",
    "DOWN": "VOLUME_DOWN",
}

_BLINK_MAP = {
    "Left Click": "SELECT",
    "Right Click": "BACK",
    # Additional mappings can be added for double/long blinks when implemented
}

class MobileController:
    """Facade that forwards EyeNav actions to the Android client via the WebSocket server.

    The server runs in a background thread (started on initialization). This class provides
    simple synchronous methods that can be called from the existing main loop.
    """

    def __init__(self, host: str = "0.0.0.0", port: int = 8766):
        self.server = server.MobileControllerServer(host=host, port=port)
        self.server.start()
        self.last_direction = "CENTER"
        import time
        time.sleep(0.1)

    def _send(self, action: str):
        """Synchronously send an action string to the Android client.
        ``action`` must be one of the values defined in the protocol JSON schema.
        """
        try:
            print(action)
            self.server.send_action(action)
        except Exception as e:
            # Logging for debugging; the main application continues to work even if the
            # network layer fails.
            import logging
            logging.getLogger("EyeNavMobileController").error("Failed to send command %s: %s", action, e)

    def handle_direction(self, direction: str):
        """Map a head‑movement direction to a command and forward it.
        ``direction`` is one of ``LEFT``, ``RIGHT``, ``UP``, ``DOWN`` or ``CENTER``.
        """
        if direction != self.last_direction:
            self.last_direction = direction
            if direction != "CENTER":
                print(direction)
                action = _DIRECTION_MAP.get(direction)
                if action:
                    self._send(action)

    def handle_blink(self, blink_action: str):
        """Map a blink action label to a command and forward it.
        ``blink_action`` is one of ``Left Click``, ``Right Click``, or ``None``.
        """
        if blink_action in ["Left Click", "Right Click"]:
            print("BLINK")
            action = _BLINK_MAP.get(blink_action)
            if action:
                self._send(action)

    def get_status(self):
        """Return current server status dictionary for UI display."""
        return self.server.get_status()

    def send_frame(self, frame_b64: str, meta: dict):
        """Send webcam frame & metadata to web dashboard clients."""
        from backend.websocket import send_video_frame
        send_video_frame(frame_b64, meta)
