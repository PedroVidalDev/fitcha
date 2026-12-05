package com.fitcha.workoutalarm

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import androidx.core.content.ContextCompat

class WorkoutRestAlarmReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent?) {
    val restEndsAtMs = intent?.getLongExtra("rest_ends_at", 0L) ?: 0L
    if (WorkoutAlarmStore.isRestAcknowledged(context, restEndsAtMs)) {
      return
    }

    // Dismiss the resting countdown notification so it does not count into negative numbers while the alarm rings.
    WorkoutAlarmStore.dismissOngoingNotification(context)

    val serviceIntent = Intent(context, WorkoutRestAlarmService::class.java).apply {
      putExtra("rest_ends_at", restEndsAtMs)
    }

    try {
      ContextCompat.startForegroundService(context, serviceIntent)
    } catch (_: Exception) {
      // Fallback: post the high-priority insistent notification directly if FGS start fails.
      val payload = WorkoutAlarmStore.getSavedAlarmPayload(context)
      val notification = WorkoutAlarmStore.buildRestAlarmNotification(
        context = context,
        title = payload.alarmTitle,
        body = payload.alarmBody,
        readyActionTitle = payload.readyActionTitle,
        restEndsAtMs = restEndsAtMs
      )
      try {
        val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as android.app.NotificationManager
        manager.notify(WorkoutAlarmStore.REST_ALARM_NOTIFICATION_ID, notification)
      } catch (_: SecurityException) {
        // Permission revoked.
      }
    }
  }
}
