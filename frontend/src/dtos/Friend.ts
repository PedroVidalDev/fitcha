import { MachineCategoryKey } from '../constants/categories'
import { MachineTrackingType } from './Machine'

export type Friend = {
    id: number
    name: string
    avatar: string
    friendsSince: string
    lastWorkoutAt?: string | null
}

export type FriendCountResponse = {
    count: number
}

export type FriendQR = {
    code: string
    payload: string
    userId: number
    name: string
    avatar: string
}

export type FriendQRPreview = {
    userId: number
    name: string
    avatar: string
    alreadyFriend: boolean
    isSelf: boolean
}

export type FriendProfileInfo = {
    id: number
    name: string
    avatar: string
    friendsSince: string
}

export type FriendMachineHighlight = {
    machineId: string
    name: string
    categoryKey: MachineCategoryKey
    trackingType: MachineTrackingType
    requiresWeight: boolean
    sessionCount: number
    metricKind: 'weight' | 'reps' | 'duration'
    bestMetricValue: number
    bestMaxWeight: number
    lastPerformedAt: string
}

export type FriendSummary = {
    friend: FriendProfileInfo
    workoutDates: string[]
    totalSessions: number
    totalWorkouts: number
    topMachines: FriendMachineHighlight[]
}

export type MachineLeaderboardEntry = {
    rank: number
    userId: number
    name: string
    avatar: string
    metricKind: 'weight' | 'reps' | 'duration'
    metricValue: number
    maxWeight: number
    achievedAt: string
    isCurrentUser: boolean
}

export type MachineLeaderboardResponse = {
    catalogMachineId: string
    entries: MachineLeaderboardEntry[]
}

export type BatchMachineLeaderboardsResponse = {
    byCatalogMachine: Record<string, MachineLeaderboardEntry[]>
}
