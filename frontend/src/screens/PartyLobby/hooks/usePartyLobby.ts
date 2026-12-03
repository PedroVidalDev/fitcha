import { useAuth } from '@/src/contexts/AuthContext'
import { useParty } from '@/src/contexts/PartyContext'
import { useWorkouts } from '@/src/hooks/useWorkouts'
import { useFocusEffect } from '@react-navigation/native'
import { useCallback, useEffect, useRef, useState } from 'react'
import { PartyLobbyScreenProps } from '../types'

export function usePartyLobby(props: PartyLobbyScreenProps) {
    const { navigation } = props
    const { user } = useAuth()
    const {
        activeParty,
        isConnected,
        refreshActiveParty,
        updatePartyWorkout,
        inviteFriends,
        startParty,
        leaveParty,
    } = useParty()
    const { workouts, refresh: refreshWorkouts } = useWorkouts()

    const [isInviteModalVisible, setIsInviteModalVisible] = useState(false)
    const [isCodeModalVisible, setIsCodeModalVisible] = useState(false)
    const [isWorkoutPickerVisible, setIsWorkoutPickerVisible] = useState(false)
    const [isLeaveConfirmVisible, setIsLeaveConfirmVisible] = useState(false)
    const [isStarting, setIsStarting] = useState(false)
    const [isLeaving, setIsLeaving] = useState(false)
    const [isUpdatingWorkout, setIsUpdatingWorkout] = useState(false)
    const [isRefreshing, setIsRefreshing] = useState(false)
    const [errorMessage, setErrorMessage] = useState<string | null>(null)
    const navigatedToWorkoutRef = useRef(false)

    useFocusEffect(
        useCallback(() => {
            void refreshActiveParty()
            void refreshWorkouts()
        }, [refreshActiveParty, refreshWorkouts]),
    )

    const handleRefresh = useCallback(async () => {
        if (isRefreshing) return
        setIsRefreshing(true)
        try {
            await refreshActiveParty()
        } finally {
            setIsRefreshing(false)
        }
    }, [isRefreshing, refreshActiveParty])

    // Auto-enter WorkoutScreen when host starts the party
    useEffect(() => {
        if (
            activeParty &&
            activeParty.status === 'active' &&
            !navigatedToWorkoutRef.current
        ) {
            navigatedToWorkoutRef.current = true
            navigation.replace('Workout', {
                workoutId: activeParty.hostWorkoutId ?? 0,
                partyId: activeParty.id,
            })
        }
    }, [activeParty, navigation])

    const isHost = Boolean(
        user && activeParty && activeParty.hostUserId === user.id,
    )

    const handleStartParty = useCallback(async () => {
        if (!isHost || isStarting) return
        setErrorMessage(null)
        setIsStarting(true)
        try {
            const started = await startParty()
            navigatedToWorkoutRef.current = true
            navigation.replace('Workout', {
                workoutId: started.hostWorkoutId ?? 0,
                partyId: started.id,
            })
        } catch (error) {
            setErrorMessage(error instanceof Error ? error.message : '')
        } finally {
            setIsStarting(false)
        }
    }, [isHost, isStarting, navigation, startParty])

    const handleSelectWorkout = useCallback(
        async (workoutId: number) => {
            if (!isHost || isUpdatingWorkout) return
            setErrorMessage(null)
            setIsUpdatingWorkout(true)
            try {
                await updatePartyWorkout(workoutId)
                setIsWorkoutPickerVisible(false)
            } catch (error) {
                setErrorMessage(error instanceof Error ? error.message : '')
            } finally {
                setIsUpdatingWorkout(false)
            }
        },
        [isHost, isUpdatingWorkout, updatePartyWorkout],
    )

    const handleInviteFriends = useCallback(
        async (friendIds: number[]) => {
            await inviteFriends(friendIds)
        },
        [inviteFriends],
    )

    const handleConfirmLeave = useCallback(async () => {
        if (isLeaving) return
        setIsLeaving(true)
        try {
            await leaveParty()
            setIsLeaveConfirmVisible(false)
            navigation.goBack()
        } catch (error) {
            setErrorMessage(error instanceof Error ? error.message : '')
        } finally {
            setIsLeaving(false)
        }
    }, [isLeaving, leaveParty, navigation])

    return {
        user,
        activeParty,
        workouts,
        isHost,
        isConnected,
        isInviteModalVisible,
        isCodeModalVisible,
        isWorkoutPickerVisible,
        isLeaveConfirmVisible,
        isStarting,
        isLeaving,
        isUpdatingWorkout,
        isRefreshing,
        errorMessage,
        setIsInviteModalVisible,
        setIsCodeModalVisible,
        setIsWorkoutPickerVisible,
        setIsLeaveConfirmVisible,
        handleRefresh,
        handleStartParty,
        handleSelectWorkout,
        handleInviteFriends,
        handleConfirmLeave,
    }
}
