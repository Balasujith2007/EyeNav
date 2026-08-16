package com.eyenav.controller;

import android.accessibilityservice.AccessibilityService;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityNodeInfo;

public class EyeNavAccessibilityService extends AccessibilityService implements WebSocketManager.CommandListener, SmartTvManager.TvStatusListener {
    private static final String TAG = "EyeNavService";
    private WebSocketManager mWebSocketManager;
    private MediaController mMediaController;
    private SmartTvManager mSmartTvManager;
    private NotificationHelper mNotificationHelper;
    private static EyeNavAccessibilityService sInstance = null;

    private final Handler mHeartbeatHandler = new Handler(Looper.getMainLooper());
    private static final long HEARTBEAT_INTERVAL_MS = 5000;

    public interface ConnectionStateListener {
        void onConnectionStateChanged(boolean connected);
        void onCommandLogged(String command);
    }

    private static ConnectionStateListener sListener = null;
    private boolean mIsConnected = false;
    private String mLastCommand = "None";

    public static EyeNavAccessibilityService getInstance() {
        return sInstance;
    }

    public static void setListener(ConnectionStateListener listener) {
        sListener = listener;
        if (listener != null && sInstance != null) {
            listener.onConnectionStateChanged(sInstance.mIsConnected);
        }
    }

    @Override
    protected void onServiceConnected() {
        super.onServiceConnected();
        sInstance = this;
        Log.d(TAG, "Accessibility Service Connected");
        mMediaController = new MediaController(this);
        mSmartTvManager = new SmartTvManager(this, this);
        mNotificationHelper = new NotificationHelper(this);
        initWebSocket();
    }

    public void initWebSocket() {
        stopHeartbeat();
        if (mWebSocketManager != null) {
            mWebSocketManager.disconnect();
        }

        SharedPreferences prefs = getSharedPreferences("EyeNavPrefs", Context.MODE_PRIVATE);
        String ip = prefs.getString("server_ip", "192.168.1.100");
        String port = prefs.getString("server_port", "8765");
        String url = "http://" + ip + ":" + port;

        Log.d(TAG, "Connecting to WebSocket: " + url);
        mWebSocketManager = new WebSocketManager(url, this, 
            () -> {
                mIsConnected = true;
                if (sListener != null) {
                    sListener.onConnectionStateChanged(true);
                }
                if (mNotificationHelper != null) {
                    mNotificationHelper.updateNotification(ip, mLastCommand, "Connected");
                }
                if (mSmartTvManager != null) {
                    mWebSocketManager.sendTvStatus(
                        mSmartTvManager.isConnected(),
                        mSmartTvManager.getTvName(),
                        mSmartTvManager.getTvIp(),
                        "TV Connected"
                    );
                }
                startHeartbeat();
            }, 
            () -> {
                mIsConnected = false;
                if (sListener != null) {
                    sListener.onConnectionStateChanged(false);
                }
                if (mNotificationHelper != null) {
                    mNotificationHelper.updateNotification(ip, mLastCommand, "Disconnected");
                }
                stopHeartbeat();
            }
        );
        mWebSocketManager.connect();
    }

    @Override
    public void onTvStatusUpdated(boolean connected, String tvName, String tvIp, String statusDetails) {
        if (mWebSocketManager != null && mIsConnected) {
            mWebSocketManager.sendTvStatus(connected, tvName, tvIp, statusDetails);
        }
    }

    private final Runnable mHeartbeatRunnable = new Runnable() {
        @Override
        public void run() {
            if (mIsConnected && mWebSocketManager != null) {
                mWebSocketManager.sendPing();
                if (mSmartTvManager != null) {
                    mWebSocketManager.sendTvStatus(
                        mSmartTvManager.isConnected(),
                        mSmartTvManager.getTvName(),
                        mSmartTvManager.getTvIp(),
                        "Ping Active"
                    );
                }
                mHeartbeatHandler.postDelayed(this, HEARTBEAT_INTERVAL_MS);
            }
        }
    };

    private void startHeartbeat() {
        mHeartbeatHandler.removeCallbacks(mHeartbeatRunnable);
        mHeartbeatHandler.post(mHeartbeatRunnable);
    }

    private void stopHeartbeat() {
        mHeartbeatHandler.removeCallbacks(mHeartbeatRunnable);
    }

    @Override
    public void onCommandReceived(String action) {
        if (sListener != null) {
            sListener.onCommandLogged(action);
        }
        
        if (action == null) return;
        String cmd = action.toUpperCase().trim();
        mLastCommand = cmd;

        SharedPreferences prefs = getSharedPreferences("EyeNavPrefs", Context.MODE_PRIVATE);
        String ip = prefs.getString("server_ip", "192.168.1.100");

        if (mNotificationHelper != null) {
            mNotificationHelper.updateNotification(ip, mLastCommand, mIsConnected ? "Connected" : "Disconnected");
        }


        boolean executed = false;
        String errorReason = null;


        try {
            // Pass to Smart TV manager
            if (mSmartTvManager != null) {
                mSmartTvManager.handleTvCommand(cmd);
            }

            // Command dispatcher for Android local execution
            switch (cmd) {
                case "BACK":
                    executed = performGlobalAction(GLOBAL_ACTION_BACK);
                    break;

                case "HOME":
                    executed = performGlobalAction(GLOBAL_ACTION_HOME);
                    break;

                case "SELECT":
                    executed = performSelectAction();
                    break;

                case "LEFT_CLICK":
                    executed = performSelectAction();
                    break;

                case "RIGHT_CLICK":
                    // Long press action for right click simulation
                    executed = performLongClickAction();
                    break;

                case "DOUBLE_CLICK":
                    executed = performDoubleClickAction();
                    break;

                case "SCROLL_UP":
                    executed = performScrollAction(true);
                    break;

                case "SCROLL_DOWN":
                    executed = performScrollAction(false);
                    break;

                default:
                    // Media, Volume, D-Pad, Next/Previous controls
                    if (mMediaController != null) {
                        mMediaController.handleAction(cmd);
                        executed = true;
                    }
                    break;
            }
        } catch (Exception e) {
            Log.e(TAG, "Error executing command: " + cmd, e);
            errorReason = e.getMessage();
            executed = false;
        }

        // Return ACK over WebSocket
        if (mWebSocketManager != null) {
            mWebSocketManager.sendAck(cmd, executed, errorReason);
        }
    }

    private boolean performSelectAction() {
        AccessibilityNodeInfo root = getRootInActiveWindow();
        if (root == null) return false;
        
        AccessibilityNodeInfo focusNode = root.findFocus(AccessibilityNodeInfo.FOCUS_INPUT);
        if (focusNode == null) {
            focusNode = root.findFocus(AccessibilityNodeInfo.FOCUS_ACCESSIBILITY);
        }
        
        boolean res = false;
        if (focusNode != null) {
            res = focusNode.performAction(AccessibilityNodeInfo.ACTION_CLICK);
            focusNode.recycle();
        }
        root.recycle();
        return res;
    }

    private boolean performLongClickAction() {
        AccessibilityNodeInfo root = getRootInActiveWindow();
        if (root == null) return false;
        
        AccessibilityNodeInfo focusNode = root.findFocus(AccessibilityNodeInfo.FOCUS_INPUT);
        if (focusNode == null) {
            focusNode = root.findFocus(AccessibilityNodeInfo.FOCUS_ACCESSIBILITY);
        }
        
        boolean res = false;
        if (focusNode != null) {
            res = focusNode.performAction(AccessibilityNodeInfo.ACTION_LONG_CLICK);
            focusNode.recycle();
        }
        root.recycle();
        return res;
    }

    private boolean performDoubleClickAction() {
        boolean first = performSelectAction();
        mHeartbeatHandler.postDelayed(this::performSelectAction, 100);
        return first;
    }

    private boolean performScrollAction(boolean up) {
        AccessibilityNodeInfo root = getRootInActiveWindow();
        if (root == null) return false;
        
        int action = up ? AccessibilityNodeInfo.ACTION_SCROLL_BACKWARD : AccessibilityNodeInfo.ACTION_SCROLL_FORWARD;
        boolean res = root.performAction(action);
        root.recycle();
        return res;
    }


    @Override
    public void onAccessibilityEvent(AccessibilityEvent event) {}

    @Override
    public void onInterrupt() {}

    @Override
    public void onDestroy() {
        stopHeartbeat();
        if (mSmartTvManager != null) {
            mSmartTvManager.stopDiscovery();
        }
        if (mWebSocketManager != null) {
            mWebSocketManager.disconnect();
        }
        sInstance = null;
        super.onDestroy();
    }
}


