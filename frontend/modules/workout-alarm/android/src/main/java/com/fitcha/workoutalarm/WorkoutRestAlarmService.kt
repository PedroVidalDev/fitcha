package com.fitcha.workoutalarm

import android.app.NotificationManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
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
  private var wakeLock: PowerManager.WakeLock? = null
  private val handler = Handler(Looper.getMainLooper())
  private val autoStopRunnable = Runnable { stopSelf() }
  private var wearableRepingRunnable: Runnable? = null

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val payload = WorkoutAlarmStore.getSavedAlarmPayload(this)
    val restEndsAtMs = intent?.getLongExtra("rest_ends_at", payload.restEndsAtMs)
      ?: payload.restEndsAtMs

    // Keep the foreground service anchored to the silent ongoing workout notification (localOnly=true)
    // so smartbands ignore it, while posting the non-ongoing wearable alert separately.
    val ongoingNotification = WorkoutAlarmStore.buildServiceOngoingNotification(
      context = this,
      restEndsAtMs = restEndsAtMs
    )

    val foregroundType = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      ServiceInfo.FOREGROUND_SERVICE_TYPE_SHORT_SERVICE
    } else {
      0
    }

    ServiceCompat.startForeground(
      this,
      WorkoutAlarmStore.ONGOING_NOTIFICATION_ID,
      ongoingNotification,
      foregroundType
    )

    acquireWakeLock()
    startLoopingVibration()
    postWearableRestAlert(payload, restEndsAtMs)
    scheduleWearableReping(payload, restEndsAtMs)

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
    wearableRepingRunnable?.let { handler.removeCallbacks(it) }
    wearableRepingRunnable = null
    stopVibration()
    releaseWakeLock()
    super.onDestroy()
  }

  private fun postWearableRestAlert(
    payload: WorkoutAlarmStore.SavedAlarmPayload,
    restEndsAtMs: Long
  ) {
    val alertNotification = WorkoutAlarmStore.buildRestAlarmNotification(
      context = this,
      title = payload.alarmTitle,
      body = payload.alarmBody,
      readyActionTitle = payload.readyActionTitle,
      restEndsAtMs = restEndsAtMs
    )
    try {
      val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      manager.notify(WorkoutAlarmStore.REST_ALARM_NOTIFICATION_ID, alertNotification)
    } catch (_: SecurityException) {
      // Permission was revoked.
    }
  }

  private fun scheduleWearableReping(
    payload: WorkoutAlarmStore.SavedAlarmPayload,
    restEndsAtMs: Long
  ) {
    wearableRepingRunnable?.let { handler.removeCallbacks(it) }
    val runnable = object : Runnable {
      override fun run() {
        try {
          val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
          manager.cancel(WorkoutAlarmStore.REST_ALARM_NOTIFICATION_ID)
        } catch (_: Exception) {
          // Ignore cancel errors.
        }
        postWearableRestAlert(payload, restEndsAtMs)
        handler.postDelayed(this, 15_000L)
      }
    }
    wearableRepingRunnable = runnable
    handler.postDelayed(runnable, 15_000L)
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
      // Keep notification running even if vibration fails.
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
}
