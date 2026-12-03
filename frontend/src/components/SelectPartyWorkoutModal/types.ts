import { WorkoutPlan } from '@/src/dtos/WorkoutPlan'

export type SelectPartyWorkoutModalProps = {
    visible: boolean
    title: string
    subtitle: string
    workouts: WorkoutPlan[]
    selectedWorkoutId?: number
    isBusy?: boolean
    errorMessage?: string | null
    onClose: () => void
    onSelect: (workoutId: number) => void
}
