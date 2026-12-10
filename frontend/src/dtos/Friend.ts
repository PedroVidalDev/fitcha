import { MachineCategoryKey } from '../constants/categories'
import { MachineTrackingType } from './Machine'
import { WorkoutFolder } from './WorkoutFolder'
import { WorkoutPlan } from './WorkoutPlan'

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

export type FriendMachineSet = {
    weight: number
    reps: number
    durationSeconds: number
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
    bestSets?: FriendMachineSet[]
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

export type FriendWorkoutMachine = {
    machineId: string
    catalogMachineId?: string
    name: string
    description?: string
    photo?: string
    categoryKey: MachineCategoryKey
    trackingType: MachineTrackingType
    requiresWeight: boolean
    sessionCount: number
    metricKind: 'weight' | 'reps' | 'duration'
    bestMetricValue: number
    bestMaxWeight: number
    bestSets?: FriendMachineSet[]
    lastPerformedAt?: string | null
}

export type FriendWorkout = {
    id: number
    title: string
    description?: string
    folderName?: string
    machineCount: number
    machines: FriendWorkoutMachine[]
}

export type FriendWorkoutsResponse = {
    friend: FriendProfileInfo
    workouts: FriendWorkout[]
}

export type CopyFriendWorkoutsResponse = {
    folder: WorkoutFolder
    workouts: WorkoutPlan[]
    copiedCount: number
}
