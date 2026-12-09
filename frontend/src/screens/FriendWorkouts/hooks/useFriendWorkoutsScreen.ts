import { CopyFriendWorkoutsResponse, FriendWorkout } from '@/src/dtos/Friend'
import { copyFriendWorkouts, getFriendWorkouts } from '@/src/services/friends'
import {
    loadWorkoutData,
    markWorkoutDataStale,
} from '@/src/services/workoutData'
import { useCallback, useEffect, useState } from 'react'

export function useFriendWorkoutsScreen(
    friendId: number,
    fallbackFriendName?: string,
) {
    const [friendName, setFriendName] = useState(fallbackFriendName ?? '')
    const [workouts, setWorkouts] = useState<FriendWorkout[]>([])
    const [isLoading, setIsLoading] = useState(true)
    const [errorMessage, setErrorMessage] = useState('')
    const [copyingWorkoutId, setCopyingWorkoutId] = useState<
        number | 'all' | null
    >(null)
    const [copyError, setCopyError] = useState('')
    const [copiedResult, setCopiedResult] =
        useState<CopyFriendWorkoutsResponse | null>(null)

    const load = useCallback(async () => {
        setIsLoading(true)
        setErrorMessage('')
        try {
            const response = await getFriendWorkouts(friendId)
            setFriendName(response.friend.name)
            setWorkouts(response.workouts)
        } catch (error) {
            setErrorMessage(
                error instanceof Error ? error.message : 'Erro ao carregar',
            )
        } finally {
            setIsLoading(false)
        }
    }, [friendId])

    useEffect(() => {
        void load()
    }, [load])

    const handleCopy = useCallback(
        async (workoutIds?: number[]) => {
            if (copyingWorkoutId !== null) return
            const targetKey: number | 'all' =
                workoutIds && workoutIds.length === 1 ? workoutIds[0] : 'all'
            setCopyingWorkoutId(targetKey)
            setCopyError('')
            try {
                const response = await copyFriendWorkouts(friendId, workoutIds)
                markWorkoutDataStale()
                await loadWorkoutData({ forceSync: true }).catch(() => {})
                setCopiedResult(response)
            } catch (error) {
                setCopyError(
                    error instanceof Error ? error.message : 'Erro ao copiar',
                )
            } finally {
                setCopyingWorkoutId(null)
            }
        },
        [copyingWorkoutId, friendId],
    )

    const clearCopiedResult = useCallback(() => {
        setCopiedResult(null)
    }, [])

    const clearCopyError = useCallback(() => {
        setCopyError('')
    }, [])

    return {
        friendName,
        workouts,
        isLoading,
        errorMessage,
        reload: load,
        copyingWorkoutId,
        copyError,
        clearCopyError,
        copiedResult,
        clearCopiedResult,
        copyAllWorkouts: () => void handleCopy(),
        copySingleWorkout: (workoutId: number) => void handleCopy([workoutId]),
    }
}
