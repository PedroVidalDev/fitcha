import { PartyExerciseSnapshot, PartyMember } from '@/src/dtos/Party'

export type FriendLiveWorkoutViewProps = {
    member: PartyMember
    exercises: PartyExerciseSnapshot[]
    onBackToMyWorkout: () => void
}
