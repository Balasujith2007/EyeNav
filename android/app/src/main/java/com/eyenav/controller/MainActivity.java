package com.eyenav.controller;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.provider.Settings;
import android.view.View;
import android.widget.Button;
import android.widget.EditText;
import android.widget.TextView;
import androidx.appcompat.app.AppCompatActivity;

public class MainActivity extends AppCompatActivity implements EyeNavAccessibilityService.ConnectionStateListener {

    private EditText mIpInput;
    private EditText mPortInput;
    private TextView mStatusText;
    private TextView mLogsText;
    private Button mSaveConnectBtn;
    private Button mOpenSettingsBtn;
    
    private SharedPreferences mPrefs;
    private final StringBuilder mLogsBuilder = new StringBuilder();

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);

        mIpInput = findViewById(R.id.ip_input);
        mPortInput = findViewById(R.id.port_input);
        mStatusText = findViewById(R.id.status_text);
        mLogsText = findViewById(R.id.logs_text);
        mSaveConnectBtn = findViewById(R.id.save_connect_btn);
        mOpenSettingsBtn = findViewById(R.id.open_settings_btn);

        mPrefs = getSharedPreferences("EyeNavPrefs", Context.MODE_PRIVATE);
        mIpInput.setText(mPrefs.getString("server_ip", "192.168.1.100"));
        mPortInput.setText(mPrefs.getString("server_port", "8765"));

        mSaveConnectBtn.setOnClickListener(v -> {
            String ip = mIpInput.getText().toString().trim();
            String port = mPortInput.getText().toString().trim();
            
            mPrefs.edit()
                .putString("server_ip", ip)
                .putString("server_port", port)
                .apply();
            
            mLogsBuilder.append("Saved configuration: ").append(ip).append(":").append(port).append("\n");
            mLogsText.setText(mLogsBuilder.toString());

            EyeNavAccessibilityService serviceInstance = EyeNavAccessibilityService.getInstance();
            if (serviceInstance != null) {
                serviceInstance.initWebSocket();
            } else {
                mLogsBuilder.append("Accessibility service is NOT enabled. Please enable it in Settings.\n");
                mLogsText.setText(mLogsBuilder.toString());
            }
        });

        mOpenSettingsBtn.setOnClickListener(v -> {
            Intent intent = new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS);
            startActivity(intent);
        });

        checkServiceStatus();
    }

    @Override
    protected void onResume() {
        super.onResume();
        checkServiceStatus();
        EyeNavAccessibilityService.setListener(this);
    }

    @Override
    protected void onPause() {
        EyeNavAccessibilityService.setListener(null);
        super.onPause();
    }

    private void checkServiceStatus() {
        if (EyeNavAccessibilityService.getInstance() != null) {
            mStatusText.setText("Status: Service Enabled");
        } else {
            mStatusText.setText("Status: Service Disabled (Enable in Settings)");
        }
    }

    @Override
    public void onConnectionStateChanged(boolean connected) {
        runOnUiThread(() -> {
            if (connected) {
                mStatusText.setText("Status: Connected to Server");
            } else {
                checkServiceStatus();
            }
        });
    }

    @Override
    public void onCommandLogged(String command) {
        runOnUiThread(() -> {
            mLogsBuilder.insert(0, "Received action: " + command + "\n");
            if (mLogsBuilder.length() > 2000) {
                mLogsBuilder.setLength(2000);
            }
            mLogsText.setText(mLogsBuilder.toString());
        });
    }
}
