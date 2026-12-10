import { WorkoutFolder } from '@/src/dtos/WorkoutFolder'
import { WorkoutWithMachines } from '@/src/hooks/useWorkouts'
import { type LayoutChangeEvent } from 'react-native'

export type WorkoutFolderSectionProps = {
    folder: WorkoutFolder
    workouts: WorkoutWithMachines[]
    isExpanded: boolean
    isDropTargetActive?: boolean
    isAnyWorkoutDragging?: boolean
    draggedWorkoutId?: number | null
    onLayout?: (event: LayoutChangeEvent) => void
    onToggle: () => void
    onAddWorkout: () => void
    onRename: () => void
    onDelete: () => void
    onDragWorkoutStart?: (
        workout: WorkoutWithMachines,
        absoluteY: number,
    ) => void
    onDragWorkoutMove?: (absoluteY: number) => void
    onDragWorkoutEnd?: () => void
}
