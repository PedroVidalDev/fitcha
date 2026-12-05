package com.fitcha.workoutalarm

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class WorkoutRestReadyReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent?) {
    val restEndsAtMs = intent?.getLongExtra("rest_ends_at", 0L) ?: 0L

    WorkoutAlarmStore.markRestAcknowledged(context, restEndsAtMs)
    WorkoutAlarmStore.stopRestAlarmServiceAndNotification(context)
    WorkoutAlarmStore.refreshOngoingAfterReady(context)
    WorkoutAlarmModule.emitRestAcknowledged(restEndsAtMs)
  }
}
