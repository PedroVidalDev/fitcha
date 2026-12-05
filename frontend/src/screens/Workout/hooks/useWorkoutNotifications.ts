import {
    cancelRestFinishedNotifications,
    clearAllWorkoutNotifications,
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
        restStartedAt,
        restTargetSeconds,
    })

    useEffect(() => {
        latestStateRef.current = {
            workoutId,
            partyId,
            currentExerciseName,
            restStartedAt,
            restTargetSeconds,
        }
    }, [
        currentExerciseName,
        partyId,
        restStartedAt,
        restTargetSeconds,
        workoutId,
    ])

    // Subscribe to "Pronto" tapped directly on the rest-finished notification
    useEffect(() => {
        const unsubscribe = subscribeRestReadyFromNotification(() => {
            onRestAcknowledgedFromNotification()

            if (AppState.currentState !== 'active') {
                const current = latestStateRef.current
                void showOngoingWorkoutNotification({
                    workoutId: current.workoutId,
                    partyId: current.partyId,
                    exerciseName: current.currentExerciseName,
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

    // Handle background/foreground transitions for ongoing + rest notifications
    useEffect(() => {
        const subscription = AppState.addEventListener(
            'change',
            (nextAppState) => {
                setAppState(nextAppState)

                if (nextAppState === 'active') {
                    void dismissOngoingWorkoutNotification()
                    void cancelRestFinishedNotifications()
                    return
                }

                if (
                    nextAppState === 'background' ||
                    nextAppState === 'inactive'
                ) {
                    stopRestAlarmVibration()

                    const current = latestStateRef.current
                    const payload = {
                        workoutId: current.workoutId,
                        partyId: current.partyId,
                        exerciseName: current.currentExerciseName,
                    }

                    let remaining = 0
                    if (current.restStartedAt !== null) {
                        const elapsedSec = Math.floor(
                            (Date.now() - current.restStartedAt) / 1000,
                        )
                        remaining = Math.max(
                            0,
                            current.restTargetSeconds - elapsedSec,
                        )
                    }

                    void showOngoingWorkoutNotification({
                        ...payload,
                        isResting: current.restStartedAt !== null,
                    })

                    if (current.restStartedAt !== null) {
                        void scheduleRestFinishedNotifications(
                            Math.max(1, remaining),
                            payload,
                        )
                    }
                }
            },
        )

        return () => {
            subscription.remove()
        }
    }, [])

    // Ensure notifications and vibration are cleared when leaving the Workout screen
    useEffect(() => {
        return () => {
            void clearAllWorkoutNotifications()
        }
    }, [])
}
