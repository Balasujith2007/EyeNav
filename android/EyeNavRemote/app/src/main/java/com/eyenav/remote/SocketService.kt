package com.eyenav.remote

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat
import io.socket.client.IO
import io.socket.client.Socket
import io.socket.emitter.Emitter
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch
import org.json.JSONObject
import android.media.session.MediaSession
import android.media.session.PlaybackState
import android.media.session.MediaController
import android.media.AudioManager
import android.view.KeyEvent

class SocketService : Service() {
    private lateinit var socket: Socket
    private val serviceScope = CoroutineScope(Dispatchers.IO + Job())
    private val CHANNEL_ID = "EyNavRemoteChannel"
    private val NOTIFICATION_ID = 1

    companion object {
        const val ACTION_STATUS = "com.eyenav.remote.STATUS"
        const val EXTRA_CONNECTED = "connected"
        const val EXTRA_IP = "ip"
        val statusReceiver = android.content.BroadcastReceiver()
    }

    override fun onCreate() {
        super.onCreate()
        createNotificationChannel()
        startForeground(NOTIFICATION_ID, buildNotification("Initializing..."))
        initSocket()
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "EyeNav Remote Service",
                NotificationManager.IMPORTANCE_LOW
            )
            val manager = getSystemService(NotificationManager::class.java)
            manager.createNotificationChannel(channel)
        }
    }

    private fun buildNotification(content: String): Notification {
        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("EyeNav Remote")
            .setContentText(content)
            .setSmallIcon(android.R.drawable.ic_media_play)
            .setOngoing(true)
            .build()
    }

    private fun initSocket() {
        // Retrieve saved server configuration from shared preferences. This mirrors the configuration UI in MainActivity.
        val prefs = getSharedPreferences("EyeNavPrefs", Context.MODE_PRIVATE)
        val ip = prefs.getString("server_ip", "10.0.2.2") ?: "10.0.2.2"
        val port = prefs.getString("server_port", "8765") ?: "8765"
        val url = "http://$ip:$port"
        try {
            socket = IO.socket(url)
            socket.on(Socket.EVENT_CONNECT, onConnect)
            socket.on(Socket.EVENT_DISCONNECT, onDisconnect)
            socket.on("media_command", onMediaCommand)
            socket.connect()
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }

    private val onConnect = Emitter.Listener { args ->
        sendStatus(true)
        updateNotification("Connected to ${socket.io().uri()}")
    }

    private val onDisconnect = Emitter.Listener { args ->
        sendStatus(false)
        updateNotification("Disconnected")
    }

    private val onMediaCommand = Emitter.Listener { args ->
        if (args.isNotEmpty()) {
            val data = args[0]
            if (data is JSONObject) {
                val command = data.optString("command", "")
                handleMediaCommand(command)
            }
        }
    }

    private fun sendStatus(connected: Boolean) {
        val ip = getLocalIpAddress()
        val intent = Intent(ACTION_STATUS).apply {
            putExtra(EXTRA_CONNECTED, connected)
            putExtra(EXTRA_IP, ip)
        }
        sendBroadcast(intent)
    }

    private fun updateNotification(text: String) {
        val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        manager.notify(NOTIFICATION_ID, buildNotification(text))
    }

    private fun getLocalIpAddress(): String {
        return socket.io().uri().toString()
    }

    private fun handleMediaCommand(command: String) {
        val audioManager = getSystemService(Context.AUDIO_SERVICE) as AudioManager
        when (command.lowercase()) {
            "play", "pause" -> {
                // Toggle play/pause using media session if available
                // Simplified: send KEYCODE_MEDIA_PLAY_PAUSE
                sendMediaKeyEvent(KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE)
            }
            "next" -> sendMediaKeyEvent(KeyEvent.KEYCODE_MEDIA_NEXT)
            "previous" -> sendMediaKeyEvent(KeyEvent.KEYCODE_MEDIA_PREVIOUS)
            "volume_up" -> audioManager.adjustVolume(AudioManager.ADJUST_RAISE, AudioManager.FLAG_SHOW_UI)
            "volume_down" -> audioManager.adjustVolume(AudioManager.ADJUST_LOWER, AudioManager.FLAG_SHOW_UI)
            "home" -> {
                val intent = Intent(Intent.ACTION_MAIN)
                intent.addCategory(Intent.CATEGORY_HOME)
                intent.flags = Intent.FLAG_ACTIVITY_NEW_TASK
                startActivity(intent)
            }
            "back" -> {
                // Simulate back press
                sendMediaKeyEvent(KeyEvent.KEYCODE_BACK)
            }
        }
    }

    private fun sendMediaKeyEvent(keyCode: Int) {
        val eventDown = KeyEvent(KeyEvent.ACTION_DOWN, keyCode)
        val eventUp = KeyEvent(KeyEvent.ACTION_UP, keyCode)
        val am = getSystemService(Context.AUDIO_SERVICE) as AudioManager
        am.dispatchMediaKeyEvent(eventDown)
        am.dispatchMediaKeyEvent(eventUp)
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        // If service restarted, reinitialize socket with possible new IP
        intent?.getStringExtra("SERVER_IP")?.let { ip ->
            if (!::socket.isInitialized) {
                initSocket()
            }
        }
        return START_STICKY
    }

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onDestroy() {
        super.onDestroy()
        if (::socket.isInitialized) {
            socket.disconnect()
            socket.off()
        }
    }
}
