package com.eyenav.controller;

import android.util.Log;
import io.socket.client.IO;
import io.socket.client.Socket;
import io.socket.emitter.Emitter;
import org.json.JSONObject;
import java.net.URISyntaxException;

public class WebSocketManager {
    private static final String TAG = "WebSocketManager";
    private Socket mSocket;
    private final Emitter.Listener mOnConnect;
    private final Emitter.Listener mOnDisconnect;
    private final Emitter.Listener mOnCommand;
    private final Emitter.Listener mOnPong;

    public interface CommandListener {
        void onCommandReceived(String action);
    }

    private final CommandListener mCommandListener;

    public WebSocketManager(String serverUrl, CommandListener listener, Runnable onConnect, Runnable onDisconnect) {
        mCommandListener = listener;
        mOnConnect = args -> {
            Log.d(TAG, "CONNECTED");
            if (onConnect != null) onConnect.run();
        };
        mOnDisconnect = args -> {
            Log.d(TAG, "DISCONNECTED");
            if (onDisconnect != null) onDisconnect.run();
        };
        mOnCommand = args -> {
            try {
                JSONObject data = (JSONObject) args[0];
                String action = data.optString("action", data.optString("command", ""));
                Log.d(TAG, "Action received: " + action);
                if (mCommandListener != null && !action.isEmpty()) {
                    mCommandListener.onCommandReceived(action);
                }
            } catch (Exception e) {
                Log.e(TAG, "Error parsing command", e);
            }
        };
        mOnPong = args -> {
            Log.d(TAG, "PONG received from server");
        };

        try {
            IO.Options options = new IO.Options();
            options.reconnection = true;
            options.reconnectionDelay = 1000;
            options.reconnectionAttempts = Integer.MAX_VALUE;
            mSocket = IO.socket(serverUrl, options);
            mSocket.on(Socket.EVENT_CONNECT, mOnConnect);
            mSocket.on(Socket.EVENT_DISCONNECT, mOnDisconnect);
            mSocket.on("command", mOnCommand);
            mSocket.on("media_command", mOnCommand);
            mSocket.on("pong_event", mOnPong);
        } catch (URISyntaxException e) {
            Log.e(TAG, "Invalid server URL: " + serverUrl, e);
        }
    }

    public void sendPing() {
        if (mSocket != null && mSocket.connected()) {
            mSocket.emit("ping_event", "PING");
            Log.d(TAG, "PING sent to server");
        }
    }

    public void sendAck(String command, boolean success, String reason) {
        if (mSocket != null && mSocket.connected()) {
            try {
                JSONObject payload = new JSONObject();
                payload.put("status", success ? "success" : "failed");
                payload.put("command", command);
                payload.put("time", String.valueOf(System.currentTimeMillis()));
                if (reason != null && !reason.isEmpty()) {
                    payload.put("reason", reason);
                }
                mSocket.emit("command_ack", payload);
                Log.d(TAG, "ACK emitted for " + command + ": " + payload);
            } catch (Exception e) {
                Log.e(TAG, "Error building ACK payload", e);
            }
        }
    }

    public void sendTvStatus(boolean tvConnected, String tvName, String tvIp, String status) {

        if (mSocket != null && mSocket.connected()) {
            try {
                JSONObject payload = new JSONObject();
                payload.put("tv_connected", tvConnected);
                payload.put("tv_name", tvName);
                payload.put("tv_ip", tvIp);
                payload.put("status", status);
                mSocket.emit("tv_status", payload);
                Log.d(TAG, "tv_status emitted to server: " + payload);
            } catch (Exception e) {
                Log.e(TAG, "Error building tv_status payload", e);
            }
        }
    }

    public void connect() {
        if (mSocket != null) {
            mSocket.connect();
        }
    }

    public void disconnect() {
        if (mSocket != null) {
            mSocket.disconnect();
        }
    }
}


