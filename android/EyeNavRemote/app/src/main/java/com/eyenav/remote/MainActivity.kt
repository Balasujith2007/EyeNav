package com.eyenav.remote

import android.content.Intent
import android.os.Bundle
import android.os.IBinder
import android.widget.Button
import android.widget.EditText
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat.startForegroundService

class MainActivity : AppCompatActivity() {
    private lateinit var statusText: TextView
    private lateinit var ipEdit: EditText
    private lateinit var connectBtn: Button
    private var serviceIntent: Intent? = null

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)
        statusText = findViewById(R.id.statusText)
        ipEdit = findViewById(R.id.ipEdit)
        connectBtn = findViewById(R.id.connectBtn)

        connectBtn.setOnClickListener {
            val ip = ipEdit.text.toString().ifBlank { "10.0.2.2" }
            serviceIntent = Intent(this, SocketService::class.java).apply {
                putExtra("SERVER_IP", ip)
            }
            ContextCompat.startForegroundService(this, serviceIntent!!)
        }
    }

    override fun onStart() {
        super.onStart()
        // Register a simple broadcast receiver to get status updates from the service
        registerReceiver(SocketService.statusReceiver) { intent ->
            val connected = intent.getBooleanExtra("connected", false)
            val ip = intent.getStringExtra("ip") ?: ""
            runOnUiThread {
                statusText.text = if (connected) "Connected to $ip" else "Disconnected"
            }
        }
    }

    override fun onStop() {
        super.onStop()
        unregisterReceiver(SocketService.statusReceiver)
    }
}
