import { MachineCategoryKey } from '../constants/categories'
import { HistorySet } from './HistoryEntry'
import { MachineTrackingType } from './Machine'

export type PartyStatus = 'lobby' | 'active' | 'completed' | 'cancelled'
export type PartyMemberRole = 'host' | 'member'
export type PartyMemberStatus = 'joined' | 'training' | 'finished' | 'left'

export type PartyExerciseSnapshot = {
    exerciseKey: string
    position: number
    hostUserMachineId: string
    catalogMachineId?: string
    name: string
    description?: string
    instructions?: string[]
    photo?: string
    images?: string[]
    categoryKey: MachineCategoryKey
    substitutionGroup?: string
    trackingType: MachineTrackingType
    requiresWeight: boolean
}

export type PartyLiveSetState = {
    key: string
    weight: number
    reps: number
    confirmed: boolean
}

export type PartyLiveExerciseProgress = {
    sets?: PartyLiveSetState[]
    durationSeconds: number
    isComplete: boolean
}

export type PartyLiveMemberState = {
    userId: number
    online: boolean
    currentExerciseKey: string
    currentExerciseIndex: number
    startedAt: number
    restEndsAt?: number | null
    totalVolume: number
    totalConfirmedSets: number
    progressByExercise: Record<string, PartyLiveExerciseProgress>
    updatedAt: number
}

export type PartyMember = {
    userId: number
    name: string
    avatar: string
    role: PartyMemberRole
    status: PartyMemberStatus
    online: boolean
    summaryVolume: number
    summarySets: number
    summaryDurationSeconds: number
    joinedAt: string
    finishedAt?: string
    liveState?: PartyLiveMemberState
}

export type PartyExerciseHistory = {
    userMachineId?: string
    lastWeight?: number | null
    lastSets?: HistorySet[]
    recordSets?: HistorySet[]
}

export type PartySnapshot = {
    id: string
    code: string
    deepLink: string
    hostUserId: number
    hostWorkoutId?: number
    workoutTitle: string
    status: PartyStatus
    maxMembers: number
    startedAt?: string
    endedAt?: string
    expiresAt: string
    exercises: PartyExerciseSnapshot[]
    members: PartyMember[]
    myHistoryByExercise: Record<string, PartyExerciseHistory>
}

export type PartyInvite = {
    id: string
    partyId: string
    partyCode: string
    partyStatus: PartyStatus
    workoutTitle: string
    exerciseCount: number
    memberCount: number
    maxMembers: number
    status: string
    inviter: {
        id: number
        name: string
        avatar: string
    }
    expiresAt: string
    createdAt: string
}

export type FinishPartyExercisePayload = {
    exerciseKey: string
    sets: HistorySet[]
}

export type FinishPartyWorkoutPayload = {
    durationSeconds: number
    results: FinishPartyExercisePayload[]
}

export type FinishPartyWorkoutResponse = {
    savedEntryCount: number
    partyCompleted: boolean
    party: PartySnapshot
}

export type PartyPrNotice = {
    id: number
    userId: number
    memberName: string
    exerciseKey: string
    exerciseName: string
    weight: number
    reps: number
}

export type PartyWsEnvelope<TPayload = unknown> = {
    type: string
    requestId?: string
    timestamp?: string
    payload?: TPayload
}
