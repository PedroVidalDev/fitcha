import { WorkoutFolder } from '@/src/dtos/WorkoutFolder'
import { WorkoutWithMachines } from '@/src/hooks/useWorkouts'
import { type LayoutChangeEvent } from 'react-native'

export type WorkoutFolderSectionProps = {
    folder: WorkoutFolder
    depth?: 0 | 1
    workouts: WorkoutWithMachines[]
    subfolders?: WorkoutFolder[]
    workoutsByFolder?: Record<number, WorkoutWithMachines[]>
    expandedFolderIds?: Record<number, boolean>
    isExpanded: boolean
    isDropTargetActive?: boolean
    hoveredDropFolderId?: number | null
    isAnyWorkoutDragging?: boolean
    draggedWorkoutId?: number | null
    onLayout?: (event: LayoutChangeEvent) => void
    onBodyLayout?: (y: number) => void
    onSubfolderLayout?: (subfolderId: number, event: LayoutChangeEvent) => void
    onToggle: () => void
    onToggleSubfolder?: (subfolderId: number) => void
    onAddWorkout: () => void
    onAddWorkoutToSubfolder?: (subfolderId: number) => void
    onAddSubfolder?: () => void
    onRename: () => void
    onRenameSubfolder?: (subfolder: WorkoutFolder) => void
    onDelete: () => void
    onDeleteSubfolder?: (subfolder: WorkoutFolder) => void
    onDragWorkoutStart?: (
        workout: WorkoutWithMachines,
        absoluteY: number,
    ) => void
    onDragWorkoutMove?: (absoluteY: number) => void
    onDragWorkoutEnd?: () => void
}
