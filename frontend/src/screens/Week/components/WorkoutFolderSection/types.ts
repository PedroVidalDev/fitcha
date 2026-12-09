import { WorkoutFolder } from '@/src/dtos/WorkoutFolder'
import { WorkoutWithMachines } from '@/src/hooks/useWorkouts'

export type WorkoutFolderSectionProps = {
    folder: WorkoutFolder
    workouts: WorkoutWithMachines[]
    isExpanded: boolean
    onToggle: () => void
    onAddWorkout: () => void
    onRename: () => void
    onDelete: () => void
}
