package com.fitcha.workoutalarm

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.graphics.Color
import android.media.AudioAttributes
import android.os.Build
import androidx.core.app.NotificationCompat

internal object WorkoutAlarmStore {
  const val ONGOING_CHANNEL_ID = "fitcha_workout_ongoing_v1"
  const val REST_ALARM_CHANNEL_ID = "fitcha_rest_alarm_v2"

  const val ONGOING_NOTIFICATION_ID = 41001
  const val REST_ALARM_NOTIFICATION_ID = 41002

  private const val ALARM_REQUEST_CODE = 41101
  private const val READY_ACTION_REQUEST_CODE = 41102
  private const val OPEN_APP_REQUEST_CODE = 41103

  private const val PREFS_NAME = "fitcha_workout_alarm_prefs"
  private const val KEY_ONGOING_TITLE = "ongoing_title"
  private const val KEY_ONGOING_BODY = "ongoing_body"
  private const val KEY_ONGOING_BODY_AFTER_READY = "ongoing_body_after_ready"
  private const val KEY_READY_ACTION_TITLE = "ready_action_title"
  private const val KEY_ALARM_TITLE = "alarm_title"
  private const val KEY_ALARM_BODY = "alarm_body"
  private const val KEY_WORKOUT_STARTED_AT = "workout_started_at"
  private const val KEY_REST_ENDS_AT = "rest_ends_at"
  private const val KEY_ACK_REST_ENDS_AT = "ack_rest_ends_at"
  private const val KEY_ONGOING_CHANNEL_NAME = "ongoing_channel_name"
  private const val KEY_ALARM_CHANNEL_NAME = "alarm_channel_name"

  fun ensureChannels(
    context: Context,
    ongoingChannelName: String? = null,
    alarmChannelName: String? = null
  ) {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return

    val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    if (!ongoingChannelName.isNullOrBlank()) {
      prefs.edit().putString(KEY_ONGOING_CHANNEL_NAME, ongoingChannelName).apply()
    }
    if (!alarmChannelName.isNullOrBlank()) {
      prefs.edit().putString(KEY_ALARM_CHANNEL_NAME, alarmChannelName).apply()
    }

    val resolvedOngoingName = prefs.getString(KEY_ONGOING_CHANNEL_NAME, "Workout in progress")
      ?: "Workout in progress"
    val resolvedAlarmName = prefs.getString(KEY_ALARM_CHANNEL_NAME, "Rest timer alarm")
      ?: "Rest timer alarm"

    val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager

    val ongoingChannel = NotificationChannel(
      ONGOING_CHANNEL_ID,
      resolvedOngoingName,
      NotificationManager.IMPORTANCE_LOW
    ).apply {
      setSound(null, null)
      enableVibration(false)
      setShowBadge(false)
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
    }
    manager.createNotificationChannel(ongoingChannel)

    val alarmChannel = NotificationChannel(
      REST_ALARM_CHANNEL_ID,
      resolvedAlarmName,
      NotificationManager.IMPORTANCE_HIGH
    ).apply {
      // Vibration-only high-importance channel (no alarm music) so smartbands mirror and buzz too.
      setSound(null, null)
      enableVibration(true)
      vibrationPattern = longArrayOf(0, 450, 250, 450)
      enableLights(true)
      lightColor = Color.parseColor("#F06B2A")
      lockscreenVisibility = Notification.VISIBILITY_PUBLIC
      setBypassDnd(true)
    }
    manager.createNotificationChannel(alarmChannel)
  }

  fun resolveSmallIcon(context: Context): Int {
    val notificationIcon = context.resources.getIdentifier(
      "notification_icon",
      "drawable",
      context.packageName
    )
    if (notificationIcon != 0) return notificationIcon

    val launcherIcon = context.applicationInfo.icon
    if (launcherIcon != 0) return launcherIcon

    return android.R.drawable.ic_lock_idle_alarm
  }

  fun createOpenAppPendingIntent(context: Context): PendingIntent {
    val launchIntent = context.packageManager.getLaunchIntentForPackage(context.packageName)
      ?: Intent(Intent.ACTION_MAIN).apply {
        addCategory(Intent.CATEGORY_LAUNCHER)
        setPackage(context.packageName)
      }
    launchIntent.addFlags(
      Intent.FLAG_ACTIVITY_SINGLE_TOP or
        Intent.FLAG_ACTIVITY_CLEAR_TOP or
        Intent.FLAG_ACTIVITY_NEW_TASK
    )

    return PendingIntent.getActivity(
      context,
      OPEN_APP_REQUEST_CODE,
      launchIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )
  }

  fun createReadyActionPendingIntent(context: Context, restEndsAtMs: Long): PendingIntent {
    val intent = Intent(context, WorkoutRestReadyReceiver::class.java).apply {
      putExtra(KEY_REST_ENDS_AT, restEndsAtMs)
    }
    return PendingIntent.getBroadcast(
      context,
      READY_ACTION_REQUEST_CODE,
      intent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )
  }

  fun buildOngoingNotification(
    context: Context,
    title: String,
    body: String,
    workoutStartedAtMs: Long,
    restEndsAtMs: Long,
    readyActionTitle: String
  ): Notification {
    ensureChannels(context)

    val now = System.currentTimeMillis()
    val isCountingDownRest = restEndsAtMs > now
    val openAppIntent = createOpenAppPendingIntent(context)

    val builder = NotificationCompat.Builder(context, ONGOING_CHANNEL_ID)
      .setSmallIcon(resolveSmallIcon(context))
      .setColor(Color.parseColor("#F06B2A"))
      .setContentTitle(title)
      .setContentText(body)
      .setStyle(NotificationCompat.BigTextStyle().bigText(body))
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setSilent(true)
      .setLocalOnly(true)
      .setAutoCancel(false)
      .setCategory(NotificationCompat.CATEGORY_WORKOUT)
      .setPriority(NotificationCompat.PRIORITY_LOW)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setContentIntent(openAppIntent)
      .setShowWhen(true)
      .setUsesChronometer(true)

    if (isCountingDownRest) {
      builder.setWhen(restEndsAtMs)
      builder.setChronometerCountDown(true)
      if (readyActionTitle.isNotBlank()) {
        builder.addAction(
          0,
          readyActionTitle,
          createReadyActionPendingIntent(context, restEndsAtMs)
        )
      }
    } else {
      val safeStart = if (workoutStartedAtMs > 0L) workoutStartedAtMs else now
      builder.setWhen(safeStart)
      builder.setChronometerCountDown(false)
    }

    return builder.build()
  }

  fun buildServiceOngoingNotification(
    context: Context,
    restEndsAtMs: Long
  ): Notification {
    ensureChannels(context)
    val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    val title = prefs.getString(KEY_ONGOING_TITLE, "Treino em andamento") ?: "Treino em andamento"
    val body = prefs.getString(KEY_ALARM_TITLE, "Descanso finalizado!") ?: "Descanso finalizado!"
    val readyActionTitle = prefs.getString(KEY_READY_ACTION_TITLE, "Pronto") ?: "Pronto"
    val workoutStartedAt = prefs.getLong(KEY_WORKOUT_STARTED_AT, System.currentTimeMillis())

    val openAppIntent = createOpenAppPendingIntent(context)
    val readyIntent = createReadyActionPendingIntent(context, restEndsAtMs)

    return NotificationCompat.Builder(context, ONGOING_CHANNEL_ID)
      .setSmallIcon(resolveSmallIcon(context))
      .setColor(Color.parseColor("#22C55E"))
      .setContentTitle(title)
      .setContentText(body)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setSilent(true)
      .setLocalOnly(true)
      .setAutoCancel(false)
      .setCategory(NotificationCompat.CATEGORY_WORKOUT)
      .setPriority(NotificationCompat.PRIORITY_LOW)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setContentIntent(openAppIntent)
      .setShowWhen(true)
      .setUsesChronometer(true)
      .setWhen(if (workoutStartedAt > 0L) workoutStartedAt else System.currentTimeMillis())
      .setChronometerCountDown(false)
      .addAction(0, readyActionTitle.ifBlank { "Pronto" }, readyIntent)
      .build()
  }

  fun buildRestAlarmNotification(
    context: Context,
    title: String,
    body: String,
    readyActionTitle: String,
    restEndsAtMs: Long
  ): Notification {
    ensureChannels(context)

    val openAppIntent = createOpenAppPendingIntent(context)
    val readyIntent = createReadyActionPendingIntent(context, restEndsAtMs)

    // Non-ongoing + localOnly=false + CATEGORY_REMINDER so smartbands (Mi Band, Amazfit, Galaxy Fit, Wear OS)
    // mirror the notification and vibrate on the user's wrist while the phone vibrates continuously.
    return NotificationCompat.Builder(context, REST_ALARM_CHANNEL_ID)
      .setSmallIcon(resolveSmallIcon(context))
      .setColor(Color.parseColor("#22C55E"))
      .setContentTitle(title)
      .setContentText(body)
      .setStyle(NotificationCompat.BigTextStyle().bigText(body))
      .setOngoing(false)
      .setLocalOnly(false)
      .setOnlyAlertOnce(false)
      .setAutoCancel(true)
      .setCategory(NotificationCompat.CATEGORY_REMINDER)
      .setPriority(NotificationCompat.PRIORITY_HIGH)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
      .setVibrate(longArrayOf(0, 450, 250, 450))
      .setSound(null)
      .setContentIntent(openAppIntent)
      .setFullScreenIntent(openAppIntent, true)
      .addAction(0, readyActionTitle.ifBlank { "Pronto" }, readyIntent)
      .build()
  }

  fun showOngoingNotification(
    context: Context,
    title: String,
    body: String,
    bodyAfterReady: String,
    readyActionTitle: String,
    workoutStartedAtMs: Long,
    restEndsAtMs: Long,
    ongoingChannelName: String?,
    alarmChannelName: String?
  ) {
    ensureChannels(context, ongoingChannelName, alarmChannelName)

    context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
      .edit()
      .putString(KEY_ONGOING_TITLE, title)
      .putString(KEY_ONGOING_BODY, body)
      .putString(KEY_ONGOING_BODY_AFTER_READY, bodyAfterReady)
      .putString(KEY_READY_ACTION_TITLE, readyActionTitle)
      .putLong(KEY_WORKOUT_STARTED_AT, workoutStartedAtMs)
      .putLong(KEY_REST_ENDS_AT, restEndsAtMs)
      .apply()

    val notification = buildOngoingNotification(
      context = context,
      title = title,
      body = body,
      workoutStartedAtMs = workoutStartedAtMs,
      restEndsAtMs = restEndsAtMs,
      readyActionTitle = readyActionTitle
    )

    try {
      val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      manager.notify(ONGOING_NOTIFICATION_ID, notification)
    } catch (_: SecurityException) {
      // Permission was revoked by the user.
    }
  }

  fun dismissOngoingNotification(context: Context) {
    val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    manager.cancel(ONGOING_NOTIFICATION_ID)
  }

  fun scheduleExactRestAlarm(
    context: Context,
    triggerAtMs: Long,
    alarmTitle: String,
    alarmBody: String,
    readyActionTitle: String,
    ongoingTitle: String,
    ongoingBodyAfterReady: String,
    workoutStartedAtMs: Long,
    ongoingChannelName: String?,
    alarmChannelName: String?
  ) {
    ensureChannels(context, ongoingChannelName, alarmChannelName)

    context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
      .edit()
      .putString(KEY_ALARM_TITLE, alarmTitle)
      .putString(KEY_ALARM_BODY, alarmBody)
      .putString(KEY_READY_ACTION_TITLE, readyActionTitle)
      .putString(KEY_ONGOING_TITLE, ongoingTitle)
      .putString(KEY_ONGOING_BODY_AFTER_READY, ongoingBodyAfterReady)
      .putLong(KEY_WORKOUT_STARTED_AT, workoutStartedAtMs)
      .putLong(KEY_REST_ENDS_AT, triggerAtMs)
      .putLong(KEY_ACK_REST_ENDS_AT, 0L)
      .apply()

    val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    val alarmIntent = Intent(context, WorkoutRestAlarmReceiver::class.java).apply {
      putExtra(KEY_REST_ENDS_AT, triggerAtMs)
    }
    val pendingIntent = PendingIntent.getBroadcast(
      context,
      ALARM_REQUEST_CODE,
      alarmIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )

    val safeTrigger = maxOf(System.currentTimeMillis() + 500L, triggerAtMs)

    try {
      val canScheduleExact =
        Build.VERSION.SDK_INT < Build.VERSION_CODES.S || alarmManager.canScheduleExactAlarms()

      if (canScheduleExact) {
        val showIntent = createOpenAppPendingIntent(context)
        val info = AlarmManager.AlarmClockInfo(safeTrigger, showIntent)
        alarmManager.setAlarmClock(info, pendingIntent)
      } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, safeTrigger, pendingIntent)
      } else {
        alarmManager.set(AlarmManager.RTC_WAKEUP, safeTrigger, pendingIntent)
      }
    } catch (_: SecurityException) {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        alarmManager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, safeTrigger, pendingIntent)
      } else {
        alarmManager.set(AlarmManager.RTC_WAKEUP, safeTrigger, pendingIntent)
      }
    }
  }

  fun cancelScheduledRestAlarm(context: Context) {
    val alarmManager = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
    val alarmIntent = Intent(context, WorkoutRestAlarmReceiver::class.java)
    val pendingIntent = PendingIntent.getBroadcast(
      context,
      ALARM_REQUEST_CODE,
      alarmIntent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )
    alarmManager.cancel(pendingIntent)
  }

  fun stopRestAlarmServiceAndNotification(context: Context) {
    cancelScheduledRestAlarm(context)
    try {
      context.stopService(Intent(context, WorkoutRestAlarmService::class.java))
    } catch (_: Exception) {
      // Ignore if service is not running.
    }
    val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    manager.cancel(REST_ALARM_NOTIFICATION_ID)
  }

  fun markRestAcknowledged(context: Context, restEndsAtMs: Long) {
    val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    val effectiveRestEndsAt = if (restEndsAtMs > 0L) {
      restEndsAtMs
    } else {
      prefs.getLong(KEY_REST_ENDS_AT, System.currentTimeMillis())
    }
    prefs.edit()
      .putLong(KEY_ACK_REST_ENDS_AT, effectiveRestEndsAt)
      .putLong(KEY_REST_ENDS_AT, 0L)
      .apply()
  }

  fun isRestAcknowledged(context: Context, restEndsAtMs: Long): Boolean {
    val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    val ack = prefs.getLong(KEY_ACK_REST_ENDS_AT, 0L)
    return restEndsAtMs > 0L && ack == restEndsAtMs
  }

  fun consumeAcknowledgedRestEndsAt(context: Context): Long {
    val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    val value = prefs.getLong(KEY_ACK_REST_ENDS_AT, 0L)
    if (value > 0L) {
      prefs.edit().putLong(KEY_ACK_REST_ENDS_AT, 0L).apply()
    }
    return value
  }

  fun refreshOngoingAfterReady(context: Context) {
    val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    val title = prefs.getString(KEY_ONGOING_TITLE, null) ?: return
    val body = prefs.getString(KEY_ONGOING_BODY_AFTER_READY, null)
      ?: prefs.getString(KEY_ONGOING_BODY, "")
      ?: ""
    val workoutStartedAt = prefs.getLong(KEY_WORKOUT_STARTED_AT, System.currentTimeMillis())

    val notification = buildOngoingNotification(
      context = context,
      title = title,
      body = body,
      workoutStartedAtMs = workoutStartedAt,
      restEndsAtMs = 0L,
      readyActionTitle = ""
    )

    try {
      val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      manager.notify(ONGOING_NOTIFICATION_ID, notification)
    } catch (_: SecurityException) {
      // Ignore if permission revoked.
    }
  }

  fun getSavedAlarmPayload(context: Context): SavedAlarmPayload {
    val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
    return SavedAlarmPayload(
      alarmTitle = prefs.getString(KEY_ALARM_TITLE, "Descanso finalizado!") ?: "Descanso finalizado!",
      alarmBody = prefs.getString(KEY_ALARM_BODY, "Hora da próxima série.") ?: "Hora da próxima série.",
      readyActionTitle = prefs.getString(KEY_READY_ACTION_TITLE, "Pronto") ?: "Pronto",
      restEndsAtMs = prefs.getLong(KEY_REST_ENDS_AT, 0L)
    )
  }

  fun buildAlarmAudioAttributes(): AudioAttributes {
    return AudioAttributes.Builder()
      .setUsage(AudioAttributes.USAGE_ALARM)
      .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
      .build()
  }

  data class SavedAlarmPayload(
    val alarmTitle: String,
    val alarmBody: String,
    val readyActionTitle: String,
    val restEndsAtMs: Long
  )
}
