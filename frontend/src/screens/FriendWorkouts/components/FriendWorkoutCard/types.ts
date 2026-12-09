import { FriendWorkout } from '@/src/dtos/Friend'

export type FriendWorkoutCardProps = {
    workout: FriendWorkout
    isCopying: boolean
    disableCopy: boolean
    onPressOpen: () => void
    onPressCopy: () => void
}
