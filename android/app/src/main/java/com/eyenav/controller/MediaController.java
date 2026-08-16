package com.eyenav.controller;

import android.content.Context;
import android.media.AudioManager;
import android.os.SystemClock;
import android.view.KeyEvent;
import android.util.Log;

public class MediaController {
    private static final String TAG = "MediaController";
    private final Context mContext;
    private final AudioManager mAudioManager;

    public MediaController(Context context) {
        mContext = context;
        mAudioManager = (AudioManager) context.getSystemService(Context.AUDIO_SERVICE);
    }

    public void handleAction(String action) {
        Log.d(TAG, "Executing Action: " + action);
        if (mAudioManager == null || action == null) return;

        switch (action.toUpperCase().trim()) {
            case "VOLUME_UP":
                mAudioManager.adjustStreamVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_RAISE, AudioManager.FLAG_SHOW_UI);
                break;
            case "VOLUME_DOWN":
                mAudioManager.adjustStreamVolume(AudioManager.STREAM_MUSIC, AudioManager.ADJUST_LOWER, AudioManager.FLAG_SHOW_UI);
                break;
            case "NEXT":
                sendMediaKeyEvent(KeyEvent.KEYCODE_MEDIA_NEXT);
                break;
            case "PREVIOUS":
                sendMediaKeyEvent(KeyEvent.KEYCODE_MEDIA_PREVIOUS);
                break;
            case "PLAY":
                sendMediaKeyEvent(KeyEvent.KEYCODE_MEDIA_PLAY);
                break;
            case "PAUSE":
                sendMediaKeyEvent(KeyEvent.KEYCODE_MEDIA_PAUSE);
                break;
            case "PLAY_PAUSE":
                sendMediaKeyEvent(KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE);
                break;
            case "LEFT":
                sendMediaKeyEvent(KeyEvent.KEYCODE_DPAD_LEFT);
                break;
            case "RIGHT":
                sendMediaKeyEvent(KeyEvent.KEYCODE_DPAD_RIGHT);
                break;
            case "UP":
                sendMediaKeyEvent(KeyEvent.KEYCODE_DPAD_UP);
                break;
            case "DOWN":
                sendMediaKeyEvent(KeyEvent.KEYCODE_DPAD_DOWN);
                break;
            case "SELECT":
                sendMediaKeyEvent(KeyEvent.KEYCODE_DPAD_CENTER);
                break;
            default:
                Log.w(TAG, "Unknown action: " + action);
                break;
        }
    }

    private void sendMediaKeyEvent(int keyCode) {
        long eventTime = SystemClock.uptimeMillis();
        KeyEvent downEvent = new KeyEvent(eventTime, eventTime, KeyEvent.ACTION_DOWN, keyCode, 0);
        mAudioManager.dispatchMediaKeyEvent(downEvent);

        KeyEvent upEvent = new KeyEvent(eventTime, eventTime, KeyEvent.ACTION_UP, keyCode, 0);
        mAudioManager.dispatchMediaKeyEvent(upEvent);
    }
}

