import {
    cancelRestFinishedNotifications,
    clearAllWorkoutNotifications,
    consumeNativeRestAcknowledged,
    dismissOngoingWorkoutNotification,
    scheduleRestFinishedNotifications,
    showOngoingWorkoutNotification,
    startRestAlarmVibration,
    stopRestAlarmVibration,
    subscribeRestReadyFromNotification,
} from '@/src/services/workoutNotifications'
import { useEffect, useRef, useState } from 'react'
import { AppState, AppStateStatus } from 'react-native'

type UseWorkoutNotificationsParams = {
    workoutId: number
    partyId?: string
    currentExerciseName?: string
    workoutStartedAt: number
    restStartedAt: number | null
    restTargetSeconds: number
    restRemainingSeconds: number
    onRestAcknowledgedFromNotification: () => void
}

export function useWorkoutNotifications(params: UseWorkoutNotificationsParams) {
    const {
        workoutId,
        partyId,
        currentExerciseName,
        workoutStartedAt,
        restStartedAt,
        restTargetSeconds,
        restRemainingSeconds,
        onRestAcknowledgedFromNotification,
    } = params

    const [appState, setAppState] = useState<AppStateStatus>(
        AppState.currentState,
    )
    const latestStateRef = useRef({
        workoutId,
        partyId,
        currentExerciseName,
        workoutStartedAt,
        restStartedAt,
        restTargetSeconds,
    })

    useEffect(() => {
        latestStateRef.current = {
            workoutId,
            partyId,
            currentExerciseName,
            workoutStartedAt,
            restStartedAt,
            restTargetSeconds,
        }
    }, [
        currentExerciseName,
        partyId,
        restStartedAt,
        restTargetSeconds,
        workoutId,
        workoutStartedAt,
    ])

    // Subscribe to "Pronto" tapped directly on the notification (native Android or expo-notifications)
    useEffect(() => {
        const unsubscribe = subscribeRestReadyFromNotification(() => {
            onRestAcknowledgedFromNotification()

            if (AppState.currentState !== 'active') {
                const current = latestStateRef.current
                void showOngoingWorkoutNotification({
                    workoutId: current.workoutId,
                    partyId: current.partyId,
                    exerciseName: current.currentExerciseName,
                    workoutStartedAtMs: current.workoutStartedAt,
                    isResting: false,
                })
            }
        })

        return unsubscribe
    }, [onRestAcknowledgedFromNotification])

    // Foreground continuous vibration once rest timer hits 0 until user taps Confirm/Ready
    useEffect(() => {
        const shouldVibrate =
            appState === 'active' &&
            restStartedAt !== null &&
            restRemainingSeconds === 0

        if (shouldVibrate) {
            startRestAlarmVibration()
        } else {
            stopRestAlarmVibration()
        }
    }, [appState, restRemainingSeconds, restStartedAt])

    // Handle background/foreground transitions for live chronometer ongoing notification + exact rest alarm
    useEffect(() => {
        const subscription = AppState.addEventListener(
            'change',
            (nextAppState) => {
                setAppState(nextAppState)

                if (nextAppState === 'active') {
                    void (async () => {
                        const wasAckedInBackground =
                            await consumeNativeRestAcknowledged()
                        await dismissOngoingWorkoutNotification()
                        await cancelRestFinishedNotifications()

                        if (wasAckedInBackground) {
                            onRestAcknowledgedFromNotification()
                        }
                    })()
                    return
                }

                if (
                    nextAppState === 'background' ||
                    nextAppState === 'inactive'
                ) {
                    stopRestAlarmVibration()

                    const current = latestStateRef.current
                    const isResting = current.restStartedAt !== null
                    const restEndsAtMs = isResting
                        ? (current.restStartedAt as number) +
                          current.restTargetSeconds * 1000
                        : 0

                    const remainingSeconds = isResting
                        ? Math.max(
                              0,
                              Math.ceil((restEndsAtMs - Date.now()) / 1000),
                          )
                        : 0

                    const payload = {
                        workoutId: current.workoutId,
                        partyId: current.partyId,
                        exerciseName: current.currentExerciseName,
                        workoutStartedAtMs: current.workoutStartedAt,
                        restEndsAtMs,
                        isResting: isResting && remainingSeconds > 0,
                    }

                    void showOngoingWorkoutNotification(payload)

                    if (isResting) {
                        void scheduleRestFinishedNotifications(
                            Math.max(1, remainingSeconds),
                            payload,
                        )
                    }
                }
            },
        )

        return () => {
            subscription.remove()
        }
    }, [onRestAcknowledgedFromNotification])

    // Ensure notifications and alarms are cleared when leaving the Workout screen
    useEffect(() => {
        return () => {
            void clearAllWorkoutNotifications()
        }
    }, [])
}
