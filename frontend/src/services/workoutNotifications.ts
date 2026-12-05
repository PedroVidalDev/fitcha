import AsyncStorage from '@react-native-async-storage/async-storage'
import * as Device from 'expo-device'
import * as Notifications from 'expo-notifications'
import { Platform, Vibration } from 'react-native'
import { translateRuntime } from '../translates/runtime'
import {
    getActiveWorkoutSession,
    saveActiveWorkoutSession,
} from './activeWorkout'
import { getScopedStorageKey } from './storage'

const WORKOUT_NOTIFICATIONS_ENABLED_KEY = 'fitcha_workout_notifications_enabled'

export const WORKOUT_ONGOING_CHANNEL_ID = 'workout_ongoing'
export const REST_ALARM_CHANNEL_ID = 'rest_timer_alarm'
export const REST_FINISHED_CATEGORY_ID = 'fitcha_rest_finished'
export const REST_ACTION_READY_ID = 'REST_READY'

const ONGOING_WORKOUT_NOTIFICATION_ID = 'fitcha_ongoing_workout'
const REST_FINISHED_NOTIFICATION_IDS = [
    'fitcha_rest_finished_1',
    'fitcha_rest_finished_2',
    'fitcha_rest_finished_3',
] as const

const REST_VIBRATION_PATTERN_ANDROID = [0, 500, 300]
const REST_ALARM_CHANNEL_VIBRATION_PATTERN = [
    0, 600, 350, 600, 350, 600, 350, 600, 350, 600, 350, 600,
]

type RestReadyListener = () => void

const restReadyListeners = new Set<RestReadyListener>()
let iosVibrationInterval: ReturnType<typeof setInterval> | null = null
let isRestAlarmVibrating = false

export type WorkoutNotificationPayload = {
    workoutId: number
    partyId?: string
    exerciseName?: string
    isResting?: boolean
}

export type NotificationToggleResult = {
    enabled: boolean
    permissionDenied: boolean
}

export function subscribeRestReadyFromNotification(
    listener: RestReadyListener,
) {
    restReadyListeners.add(listener)
    return () => {
        restReadyListeners.delete(listener)
    }
}

export function notifyRestReadyListeners() {
    restReadyListeners.forEach((listener) => {
        try {
            listener()
        } catch {
            // Listener failures should not interrupt notification cleanup.
        }
    })
}

export async function getWorkoutNotificationsEnabled(): Promise<boolean> {
    try {
        const key = await getScopedStorageKey(WORKOUT_NOTIFICATIONS_ENABLED_KEY)
        const raw = await AsyncStorage.getItem(key)
        return raw === 'true'
    } catch {
        return false
    }
}

async function saveWorkoutNotificationsEnabled(enabled: boolean) {
    try {
        const key = await getScopedStorageKey(WORKOUT_NOTIFICATIONS_ENABLED_KEY)
        await AsyncStorage.setItem(key, enabled ? 'true' : 'false')
    } catch {
        // Ignore storage write failures.
    }
}

export async function hasSystemNotificationPermission(): Promise<boolean> {
    if (Platform.OS === 'web') return false

    try {
        const { status } = await Notifications.getPermissionsAsync()
        return status === 'granted'
    } catch {
        return false
    }
}

export async function configureWorkoutNotificationChannelsAndCategories() {
    if (Platform.OS === 'web') return

    try {
        if (Platform.OS === 'android') {
            await Notifications.setNotificationChannelAsync(
                WORKOUT_ONGOING_CHANNEL_ID,
                {
                    name: translateRuntime(
                        'notifications.workout.ongoingChannelName',
                    ),
                    importance: Notifications.AndroidImportance.LOW,
                    sound: null,
                    vibrationPattern: [0],
                    enableVibrate: false,
                    lockscreenVisibility:
                        Notifications.AndroidNotificationVisibility.PUBLIC,
                },
            )

            await Notifications.setNotificationChannelAsync(
                REST_ALARM_CHANNEL_ID,
                {
                    name: translateRuntime(
                        'notifications.workout.restAlarmChannelName',
                    ),
                    importance: Notifications.AndroidImportance.MAX,
                    sound: 'default',
                    vibrationPattern: REST_ALARM_CHANNEL_VIBRATION_PATTERN,
                    enableVibrate: true,
                    lightColor: '#F06B2A',
                    lockscreenVisibility:
                        Notifications.AndroidNotificationVisibility.PUBLIC,
                },
            )
        }

        await Notifications.setNotificationCategoryAsync(
            REST_FINISHED_CATEGORY_ID,
            [
                {
                    identifier: REST_ACTION_READY_ID,
                    buttonTitle: translateRuntime(
                        'notifications.workout.restReadyAction',
                    ),
                    options: {
                        opensAppToForeground: false,
                    },
                },
            ],
        )
    } catch {
        // Keep notification setup resilient on unsupported environments.
    }
}

export async function setWorkoutNotificationsEnabled(
    nextEnabled: boolean,
): Promise<NotificationToggleResult> {
    if (!nextEnabled) {
        await saveWorkoutNotificationsEnabled(false)
        await clearAllWorkoutNotifications()
        return { enabled: false, permissionDenied: false }
    }

    if (Platform.OS === 'web') {
        await saveWorkoutNotificationsEnabled(true)
        return { enabled: true, permissionDenied: false }
    }

    if (!Device.isDevice) {
        await saveWorkoutNotificationsEnabled(true)
        await configureWorkoutNotificationChannelsAndCategories()
        return { enabled: true, permissionDenied: false }
    }

    await configureWorkoutNotificationChannelsAndCategories()

    const { status: existingStatus } = await Notifications.getPermissionsAsync()
    let finalStatus = existingStatus

    if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync()
        finalStatus = status
    }

    if (finalStatus !== 'granted') {
        await saveWorkoutNotificationsEnabled(false)
        return { enabled: false, permissionDenied: true }
    }

    await saveWorkoutNotificationsEnabled(true)
    return { enabled: true, permissionDenied: false }
}

export async function resolveEffectiveWorkoutNotificationsState(): Promise<{
    enabled: boolean
    systemGranted: boolean
}> {
    const savedEnabled = await getWorkoutNotificationsEnabled()
    if (Platform.OS === 'web' || !Device.isDevice) {
        return { enabled: savedEnabled, systemGranted: savedEnabled }
    }

    const systemGranted = await hasSystemNotificationPermission()
    return {
        enabled: savedEnabled && systemGranted,
        systemGranted,
    }
}

export async function showOngoingWorkoutNotification(
    payload: WorkoutNotificationPayload,
) {
    if (Platform.OS === 'web') return

    const { enabled } = await resolveEffectiveWorkoutNotificationsState()
    if (!enabled) return

    await configureWorkoutNotificationChannelsAndCategories()

    const title = translateRuntime('notifications.workout.ongoingTitle')
    const body = payload.isResting
        ? translateRuntime('notifications.workout.ongoingRestingBody', {
              exercise:
                  payload.exerciseName?.trim() ||
                  translateRuntime('notifications.workout.exerciseFallback'),
          })
        : payload.exerciseName?.trim()
          ? translateRuntime('notifications.workout.ongoingBodyWithExercise', {
                exercise: payload.exerciseName.trim(),
            })
          : translateRuntime('notifications.workout.ongoingBody')

    try {
        await Notifications.scheduleNotificationAsync({
            identifier: ONGOING_WORKOUT_NOTIFICATION_ID,
            content: {
                title,
                body,
                sticky: true,
                autoDismiss: false,
                sound: false,
                priority: Notifications.AndroidNotificationPriority.LOW,
                data: {
                    type: 'ongoing_workout',
                    workoutId: payload.workoutId,
                    partyId: payload.partyId ?? null,
                },
                ...(Platform.OS === 'android'
                    ? { channelId: WORKOUT_ONGOING_CHANNEL_ID }
                    : {}),
            },
            trigger: null,
        })
    } catch {
        // Ignore notification display errors so workout flow is never blocked.
    }
}

export async function dismissOngoingWorkoutNotification() {
    if (Platform.OS === 'web') return

    try {
        await Notifications.cancelScheduledNotificationAsync(
            ONGOING_WORKOUT_NOTIFICATION_ID,
        )
    } catch {
        // Ignore if notification was not scheduled.
    }

    try {
        await Notifications.dismissNotificationAsync(
            ONGOING_WORKOUT_NOTIFICATION_ID,
        )
    } catch {
        // Ignore if notification is already dismissed.
    }
}

export async function scheduleRestFinishedNotifications(
    remainingSeconds: number,
    payload: WorkoutNotificationPayload,
) {
    if (Platform.OS === 'web') return

    const { enabled } = await resolveEffectiveWorkoutNotificationsState()
    if (!enabled) return

    await cancelRestFinishedNotifications()
    await configureWorkoutNotificationChannelsAndCategories()

    const baseDelaySeconds = Math.max(1, Math.ceil(remainingSeconds))
    const offsets = [0, 10, 20]

    const title = translateRuntime('notifications.workout.restFinishedTitle')
    const body = payload.exerciseName?.trim()
        ? translateRuntime(
              'notifications.workout.restFinishedBodyWithExercise',
              {
                  exercise: payload.exerciseName.trim(),
              },
          )
        : translateRuntime('notifications.workout.restFinishedBody')

    for (let i = 0; i < REST_FINISHED_NOTIFICATION_IDS.length; i++) {
        const identifier = REST_FINISHED_NOTIFICATION_IDS[i]
        const triggerSeconds = baseDelaySeconds + offsets[i]

        try {
            await Notifications.scheduleNotificationAsync({
                identifier,
                content: {
                    title,
                    body,
                    sound: 'default',
                    sticky: true,
                    autoDismiss: false,
                    categoryIdentifier: REST_FINISHED_CATEGORY_ID,
                    priority: Notifications.AndroidNotificationPriority.MAX,
                    data: {
                        type: 'rest_finished',
                        workoutId: payload.workoutId,
                        partyId: payload.partyId ?? null,
                    },
                    ...(Platform.OS === 'android'
                        ? { channelId: REST_ALARM_CHANNEL_ID }
                        : {}),
                },
                trigger: {
                    type: Notifications.SchedulableTriggerInputTypes
                        .TIME_INTERVAL,
                    seconds: triggerSeconds,
                    repeats: false,
                },
            })
        } catch {
            // Keep scheduling resilient across devices.
        }
    }
}

export async function cancelRestFinishedNotifications() {
    if (Platform.OS === 'web') return

    await Promise.all(
        REST_FINISHED_NOTIFICATION_IDS.map(async (id) => {
            try {
                await Notifications.cancelScheduledNotificationAsync(id)
            } catch {
                // Ignore if notification was already fired or cancelled.
            }
            try {
                await Notifications.dismissNotificationAsync(id)
            } catch {
                // Ignore if notification was already dismissed.
            }
        }),
    )
}

export async function clearAllWorkoutNotifications() {
    stopRestAlarmVibration()
    await Promise.all([
        dismissOngoingWorkoutNotification(),
        cancelRestFinishedNotifications(),
    ])
}

export function startRestAlarmVibration() {
    if (Platform.OS === 'web' || isRestAlarmVibrating) return
    isRestAlarmVibrating = true

    try {
        if (Platform.OS === 'android') {
            Vibration.vibrate(REST_VIBRATION_PATTERN_ANDROID, true)
            return
        }

        // iOS does not loop custom Vibration.vibrate patterns natively.
        Vibration.vibrate()
        iosVibrationInterval = setInterval(() => {
            Vibration.vibrate()
        }, 1100)
    } catch {
        isRestAlarmVibrating = false
    }
}

export function stopRestAlarmVibration() {
    isRestAlarmVibrating = false

    if (iosVibrationInterval) {
        clearInterval(iosVibrationInterval)
        iosVibrationInterval = null
    }

    if (Platform.OS === 'web') return

    try {
        Vibration.cancel()
    } catch {
        // Ignore vibration cancel failures on unsupported platforms.
    }
}

export async function acknowledgeRestReadyFromNotification() {
    stopRestAlarmVibration()
    await cancelRestFinishedNotifications()

    try {
        const session = await getActiveWorkoutSession()
        if (session && session.restStartedAt !== null) {
            await saveActiveWorkoutSession({
                workoutId: session.workoutId,
                currentIdx: session.currentIdx,
                drafts: session.drafts,
                temporaryMachines: session.temporaryMachines,
                removedMachineIds: session.removedMachineIds,
                startedAt: session.startedAt,
                restStartedAt: null,
            })
        }
    } catch {
        // Ignore storage errors if no active session exists.
    }

    notifyRestReadyListeners()
}
