package com.fitcha.workoutalarm

import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.MediaPlayer
import android.media.RingtoneManager
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.PowerManager
import android.os.VibrationAttributes
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import androidx.core.app.ServiceCompat

class WorkoutRestAlarmService : Service() {
  private var vibrator: Vibrator? = null
  private var mediaPlayer: MediaPlayer? = null
  private var wakeLock: PowerManager.WakeLock? = null
  private val handler = Handler(Looper.getMainLooper())
  private val autoStopRunnable = Runnable { stopSelf() }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val payload = WorkoutAlarmStore.getSavedAlarmPayload(this)
    val restEndsAtMs = intent?.getLongExtra("rest_ends_at", payload.restEndsAtMs)
      ?: payload.restEndsAtMs

    val notification = WorkoutAlarmStore.buildRestAlarmNotification(
      context = this,
      title = payload.alarmTitle,
      body = payload.alarmBody,
      readyActionTitle = payload.readyActionTitle,
      restEndsAtMs = restEndsAtMs
    )

    val foregroundType = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      ServiceInfo.FOREGROUND_SERVICE_TYPE_SHORT_SERVICE
    } else {
      0
    }

    ServiceCompat.startForeground(
      this,
      WorkoutAlarmStore.REST_ALARM_NOTIFICATION_ID,
      notification,
      foregroundType
    )

    acquireWakeLock()
    startLoopingVibration()
    startLoopingAlarmSound()

    // Stay safely below Android 14/15 shortService 3-minute ceiling.
    handler.removeCallbacks(autoStopRunnable)
    handler.postDelayed(autoStopRunnable, 120_000L)

    return START_NOT_STICKY
  }

  override fun onTimeout(startId: Int) {
    stopSelf()
  }

  override fun onDestroy() {
    handler.removeCallbacks(autoStopRunnable)
    stopVibration()
    stopAlarmSound()
    releaseWakeLock()
    super.onDestroy()
  }

  private fun acquireWakeLock() {
    try {
      releaseWakeLock()
      val pm = getSystemService(Context.POWER_SERVICE) as PowerManager
      wakeLock = pm.newWakeLock(
        PowerManager.PARTIAL_WAKE_LOCK,
        "fitcha:workout_rest_alarm_wakelock"
      ).apply {
        setReferenceCounted(false)
        acquire(125_000L)
      }
    } catch (_: Exception) {
      // Ignore wake lock failures on restricted devices.
    }
  }

  private fun releaseWakeLock() {
    try {
      wakeLock?.let {
        if (it.isHeld) it.release()
      }
    } catch (_: Exception) {
      // Ignore release errors.
    } finally {
      wakeLock = null
    }
  }

  private fun startLoopingVibration() {
    try {
      stopVibration()
      val resolvedVibrator = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        (getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as VibratorManager).defaultVibrator
      } else {
        @Suppress("DEPRECATION")
        getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
      }
      vibrator = resolvedVibrator

      val pattern = longArrayOf(0, 650, 350)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        val attrs = VibrationAttributes.Builder()
          .setUsage(VibrationAttributes.USAGE_ALARM)
          .build()
        resolvedVibrator.vibrate(VibrationEffect.createWaveform(pattern, 0), attrs)
      } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        @Suppress("DEPRECATION")
        resolvedVibrator.vibrate(
          VibrationEffect.createWaveform(pattern, 0),
          WorkoutAlarmStore.buildAlarmAudioAttributes()
        )
      } else {
        @Suppress("DEPRECATION")
        resolvedVibrator.vibrate(pattern, 0)
      }
    } catch (_: Exception) {
      // Keep alarm running even if vibration fails.
    }
  }

  private fun stopVibration() {
    try {
      vibrator?.cancel()
    } catch (_: Exception) {
      // Ignore cancel errors.
    } finally {
      vibrator = null
    }
  }

  private fun startLoopingAlarmSound() {
    try {
      stopAlarmSound()
      val alarmUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
        ?: RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION)
        ?: return

      val player = MediaPlayer().apply {
        setAudioAttributes(WorkoutAlarmStore.buildAlarmAudioAttributes())
        setDataSource(this@WorkoutRestAlarmService, alarmUri)
        isLooping = true
        prepare()
        start()
      }
      mediaPlayer = player
    } catch (_: Exception) {
      // If ringtone audio cannot be initialized, continuous vibration still alerts the user.
      stopAlarmSound()
    }
  }

  private fun stopAlarmSound() {
    try {
      mediaPlayer?.let {
        if (it.isPlaying) {
          it.stop()
        }
        it.release()
      }
    } catch (_: Exception) {
      // Ignore cleanup errors.
    } finally {
      mediaPlayer = null
    }
  }
}
