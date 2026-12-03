import {
    FinishPartyWorkoutPayload,
    FinishPartyWorkoutResponse,
    PartyInvite,
    PartyLiveExerciseProgress,
    PartyPrNotice,
    PartySnapshot,
} from '@/src/dtos/Party'

export type PartyLogSetEventInput = {
    exerciseKey: string
    setKey: string
    weight: number
    reps: number
    isPr?: boolean
}

export type PartySyncStateEventInput = {
    currentExerciseKey: string
    currentExerciseIndex: number
    restEndsAt?: number | null
    progressByExercise: Record<string, PartyLiveExerciseProgress>
}

export type PartyContextValue = {
    activeParty: PartySnapshot | null
    pendingInvites: PartyInvite[]
    isConnected: boolean
    isHydrating: boolean
    latestPrNotice: PartyPrNotice | null
    clearPrNotice: () => void
    refreshActiveParty: () => Promise<PartySnapshot | null>
    refreshPendingInvites: () => Promise<PartyInvite[]>
    createParty: (workoutId: number) => Promise<PartySnapshot>
    updatePartyWorkout: (workoutId: number) => Promise<PartySnapshot>
    inviteFriends: (friendIds: number[]) => Promise<PartyInvite[]>
    joinParty: (partyId: string) => Promise<PartySnapshot>
    joinPartyByCode: (code: string) => Promise<PartySnapshot>
    declineInvite: (inviteId: string) => Promise<void>
    startParty: () => Promise<PartySnapshot>
    finishPartyWorkout: (
        payload: FinishPartyWorkoutPayload,
    ) => Promise<FinishPartyWorkoutResponse>
    leaveParty: () => Promise<void>
    clearFinishedParty: () => void
    emitExerciseSelected: (exerciseKey: string, index: number) => void
    emitSetLogged: (input: PartyLogSetEventInput) => void
    emitSetUnconfirmed: (exerciseKey: string, setKey: string) => void
    emitDurationLogged: (exerciseKey: string, durationSeconds: number) => void
    emitRestTimerUpdated: (restEndsAt: number | null) => void
    emitSyncState: (input: PartySyncStateEventInput) => void
}
