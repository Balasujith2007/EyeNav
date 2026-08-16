# backend/websocket.py

import asyncio
import time
import socketio
from socketio import AsyncServer, ASGIApp
from backend.network import get_local_ip

# Create a Socket.IO async server with CORS enabled
sio = AsyncServer(async_mode='asgi', cors_allowed_origins='*')
app = ASGIApp(sio)

# Global state
connected_clients = set()
last_sent_command = None
commands_sent = 0
packets_received = 0
server_loop = None
logs = []

# TV State
tv_status_data = {
    "tv_connected": False,
    "tv_name": "Scanning...",
    "tv_ip": "—",
    "status": "TV Offline"
}

def add_log(event_type: str, details: str = ""):
    global logs
    timestamp = time.strftime("%H:%M:%S")
    entry = {"timestamp": timestamp, "event": event_type, "details": details}
    logs.insert(0, entry)
    if len(logs) > 50:
        logs.pop()

@sio.event
async def connect(sid, environ):
    global server_loop, packets_received
    server_loop = asyncio.get_running_loop()
    connected_clients.add(sid)
    packets_received += 1
    add_log("CONNECTED", f"Client {sid}")
    print(f"CONNECTED: {sid} (Total clients: {len(connected_clients)})")
    await broadcast_status()

@sio.event
async def disconnect(sid):
    connected_clients.discard(sid)
    add_log("DISCONNECTED", f"Client {sid}")
    print(f"DISCONNECTED: {sid} (Total clients: {len(connected_clients)})")
    await broadcast_status()

@sio.event
async def ping_event(sid, data=None):
    global packets_received
    packets_received += 1
    add_log("HEARTBEAT", "PING -> PONG")
    await sio.emit('pong_event', {'timestamp': time.time()}, room=sid)
    await broadcast_status()

@sio.event
async def tv_status(sid, data):
    global packets_received, tv_status_data
    packets_received += 1
    if isinstance(data, dict):
        tv_status_data.update(data)
        add_log("TV_STATUS", f"{data.get('tv_name', 'TV')} - {data.get('status', 'OK')}")
        await broadcast_status()

@sio.event
async def command_ack(sid, data):
    """Handle command acknowledgment from Android client."""
    global packets_received
    packets_received += 1
    action = data.get('command', data.get('action', 'UNKNOWN')) if isinstance(data, dict) else str(data)
    status = data.get('status', 'success') if isinstance(data, dict) else 'success'
    add_log("ACK", f"{action} -> {status}")
    await broadcast_status()

@sio.event
async def command(sid, data):
    """Handle command events sent from web client."""
    global packets_received
    packets_received += 1
    action = data.get('action') if isinstance(data, dict) else str(data)
    if action:
        await send_command(action)

async def send_command(action: str):
    """Send a JSON command to all connected clients."""
    global last_sent_command, commands_sent
    payload = {"action": action, "command": action}
    last_sent_command = payload
    commands_sent += 1
    add_log(action.upper(), f"Command emitted (Packet Sent)")
    if connected_clients:
        await sio.emit('command', payload)
        await sio.emit('media_command', payload)
        print(f"Sent command: {payload}")
    else:
        print(f"Recorded command: {payload} (No remote clients connected)")
    await broadcast_status()


async def broadcast_status():
    ip = get_local_ip()
    await sio.emit('status', {
        'message': 'running',
        'server_running': True,
        'ip': ip,
        'clients': len(connected_clients),
        'connected_clients': len(connected_clients),
        'last_command': last_sent_command['action'] if last_sent_command else "—",
        'commands_sent': commands_sent,
        'packets_sent': commands_sent,
        'packets_received': packets_received,
        'tv_connected': tv_status_data.get('tv_connected', False),
        'tv_name': tv_status_data.get('tv_name', 'Scanning...'),
        'tv_ip': tv_status_data.get('tv_ip', '—'),
        'tv_status': tv_status_data.get('status', 'TV Offline'),
        'logs': logs[:10]
    })


def send_video_frame(frame_b64: str, meta: dict):
    global server_loop
    if server_loop is not None and connected_clients:
        try:
            asyncio.run_coroutine_threadsafe(
                sio.emit('video_frame', {'image': frame_b64, **meta}),
                server_loop
            )
        except Exception as e:
            pass


