import { WorkoutWithMachines } from '@/src/hooks/useWorkouts'

export type WorkoutProps = {
    index: number
    workout: WorkoutWithMachines
    canDrag?: boolean
    isBeingDragged?: boolean
    onDragStart?: (workout: WorkoutWithMachines, absoluteY: number) => void
    onDragMove?: (absoluteY: number) => void
    onDragEnd?: () => void
}
