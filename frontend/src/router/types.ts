import { type CatalogMachine } from '@/src/dtos/CatalogMachine'
import { type FriendWorkout } from '@/src/dtos/Friend'
import { type ProgressAnalysis } from '@/src/dtos/ProgressAnalysis'
import { type NavigatorScreenParams } from '@react-navigation/native'

export type MainTabParamList = {
    Home: undefined
    Week: undefined
    CustomMachines: undefined
    Profile: undefined
}

export type RootStackParamList = {
    Login: undefined
    Register: undefined

    MainTabs: NavigatorScreenParams<MainTabParamList> | undefined
    Day: { workoutId: number }
    MachineDetail: { machineId: string; catalogMachine?: CatalogMachine }
    Workout: { workoutId: number; resume?: boolean; partyId?: string }
    PartyLobby: { partyId?: string } | undefined
    PartySummary: { partyId: string }
    ProfilePreferences: undefined
    ProfilePermissions: undefined
    ProfileSecurity: undefined
    Friends: undefined
    FriendProfile: { friendId: number }
    FriendWorkouts: { friendId: number; friendName?: string }
    FriendWorkoutDetail: {
        friendId: number
        friendName: string
        workout: FriendWorkout
    }
    ProgressAnalysisHistory: undefined
    ProgressAnalysisDetail: {
        analysisId: string
        initialAnalysis?: ProgressAnalysis
    }
}
