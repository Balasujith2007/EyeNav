package com.eyenav.controller;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.os.Build;
import androidx.core.app.NotificationCompat;

public class NotificationHelper {
    private static final String CHANNEL_ID = "eyenav_status_channel";
    private static final String CHANNEL_NAME = "EyeNav Service Status";
    private static final int NOTIFICATION_ID = 1001;

    private final Context mContext;
    private final NotificationManager mNotificationManager;

    public NotificationHelper(Context context) {
        mContext = context;
        mNotificationManager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        createNotificationChannel();
    }

    private void createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                CHANNEL_NAME,
                NotificationManager.IMPORTANCE_LOW
            );
            channel.setDescription("Shows active connection and command status for EyeNav");
            if (mNotificationManager != null) {
                mNotificationManager.createNotificationChannel(channel);
            }
        }
    }

    public Notification buildNotification(String serverIp, String lastCommand, String connectionStatus) {
        String title = "EyeNav Connected";
        String ipLine = "Server: " + (serverIp != null ? serverIp : "—");
        String cmdLine = "Received: " + (lastCommand != null ? lastCommand : "None");
        String statusLine = "Status: " + (connectionStatus != null ? connectionStatus : "Connected");

        String contentText = ipLine + " | " + cmdLine + " | " + statusLine;
        
        NotificationCompat.Builder builder = new NotificationCompat.Builder(mContext, CHANNEL_ID)
            .setContentTitle(title)
            .setContentText(contentText)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(ipLine + "\n" + cmdLine + "\n" + statusLine))
            .setSmallIcon(android.R.drawable.stat_notify_sync)
            .setOngoing(true)
            .setPriority(NotificationCompat.PRIORITY_LOW);

        return builder.build();
    }

    public void updateNotification(String serverIp, String lastCommand, String connectionStatus) {
        if (mNotificationManager != null) {
            mNotificationManager.notify(NOTIFICATION_ID, buildNotification(serverIp, lastCommand, connectionStatus));
        }
    }

    public int getNotificationId() {
        return NOTIFICATION_ID;
    }
}

