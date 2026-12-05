package com.fitcha.workoutalarm

import android.content.Context
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.lang.ref.WeakReference

class WorkoutAlarmModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("WorkoutAlarm")

    Events("onRestAlarmAcknowledged")

    OnCreate {
      activeInstance = WeakReference(this@WorkoutAlarmModule)
    }

    OnDestroy {
      if (activeInstance?.get() === this@WorkoutAlarmModule) {
        activeInstance = null
      }
    }

    Function("isAvailable") {
      true
    }

    AsyncFunction("showOngoingWorkoutNotification") { options: Map<String, Any?> ->
      val title = (options["title"] as? String).orEmpty()
      val body = (options["body"] as? String).orEmpty()
      val bodyAfterReady = (options["bodyAfterReady"] as? String) ?: body
      val readyActionTitle = (options["readyActionTitle"] as? String).orEmpty()
      val workoutStartedAtMs = (options["workoutStartedAtMs"] as? Number)?.toLong() ?: 0L
      val restEndsAtMs = (options["restEndsAtMs"] as? Number)?.toLong() ?: 0L
      val ongoingChannelName = options["ongoingChannelName"] as? String
      val alarmChannelName = options["alarmChannelName"] as? String

      WorkoutAlarmStore.showOngoingNotification(
        context = context,
        title = title,
        body = body,
        bodyAfterReady = bodyAfterReady,
        readyActionTitle = readyActionTitle,
        workoutStartedAtMs = workoutStartedAtMs,
        restEndsAtMs = restEndsAtMs,
        ongoingChannelName = ongoingChannelName,
        alarmChannelName = alarmChannelName
      )
    }

    AsyncFunction("dismissOngoingWorkoutNotification") {
      WorkoutAlarmStore.dismissOngoingNotification(context)
    }

    AsyncFunction("scheduleRestAlarm") { options: Map<String, Any?> ->
      val triggerAtMs = (options["triggerAtMs"] as? Number)?.toLong() ?: 0L
      if (triggerAtMs > 0L) {
        val alarmTitle = (options["alarmTitle"] as? String).orEmpty()
        val alarmBody = (options["alarmBody"] as? String).orEmpty()
        val readyActionTitle = (options["readyActionTitle"] as? String).orEmpty()
        val ongoingTitle = (options["ongoingTitle"] as? String).orEmpty()
        val ongoingBodyAfterReady = (options["ongoingBodyAfterReady"] as? String).orEmpty()
        val workoutStartedAtMs = (options["workoutStartedAtMs"] as? Number)?.toLong() ?: 0L
        val ongoingChannelName = options["ongoingChannelName"] as? String
        val alarmChannelName = options["alarmChannelName"] as? String

        WorkoutAlarmStore.scheduleExactRestAlarm(
          context = context,
          triggerAtMs = triggerAtMs,
          alarmTitle = alarmTitle,
          alarmBody = alarmBody,
          readyActionTitle = readyActionTitle,
          ongoingTitle = ongoingTitle,
          ongoingBodyAfterReady = ongoingBodyAfterReady,
          workoutStartedAtMs = workoutStartedAtMs,
          ongoingChannelName = ongoingChannelName,
          alarmChannelName = alarmChannelName
        )
      }
    }

    AsyncFunction("stopRestAlarm") {
      WorkoutAlarmStore.stopRestAlarmServiceAndNotification(context)
    }

    AsyncFunction("clearAll") {
      WorkoutAlarmStore.stopRestAlarmServiceAndNotification(context)
      WorkoutAlarmStore.dismissOngoingNotification(context)
    }

    AsyncFunction("consumeAcknowledgedRestEndsAt") {
      WorkoutAlarmStore.consumeAcknowledgedRestEndsAt(context).toDouble()
    }
  }

  companion object {
    @Volatile
    private var activeInstance: WeakReference<WorkoutAlarmModule>? = null

    fun emitRestAcknowledged(restEndsAtMs: Long) {
      try {
        activeInstance?.get()?.sendEvent(
          "onRestAlarmAcknowledged",
          mapOf("restEndsAtMs" to restEndsAtMs.toDouble())
        )
      } catch (_: Exception) {
        // React runtime may not be active when tapped in background; SharedPreferences handles sync on resume.
      }
    }
  }
}
