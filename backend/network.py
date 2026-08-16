# backend/network.py

"""Network utilities for the EyeNav backend.

Provides a helper to get the local IP address of the machine, useful for
displaying the address that Android clients should connect to.
"""

import socket
from typing import Optional

def get_local_ip() -> str:
    """Return the local IP address of the current machine.

    Attempts to open a UDP socket to a non‑routable address; the OS will select
    the appropriate outbound interface, and we read the socket's own address.
    If any error occurs, fall back to ``127.0.0.1``.
    """
    try:
        # The address does not need to be reachable – we just need a socket.
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        # Use a dummy address; no packets are sent.
        s.connect(("10.255.255.255", 1))
        ip = s.getsockname()[0]
    except Exception:
        ip = "127.0.0.1"
    finally:
        try:
            s.close()
        except Exception:
            pass
    return ip
