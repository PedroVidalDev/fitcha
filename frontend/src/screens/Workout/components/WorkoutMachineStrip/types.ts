import { type WorkoutExerciseItem } from '../../types'

export type WorkoutMachineStripProps = {
    exercises: WorkoutExerciseItem[]
    currentIdx: number
    isPartyMode: boolean
    onSelectExercise: (index: number) => void
    onReorderExercises: (fromIndex: number, toIndex: number) => void
    onPressAddMachine: () => void
}
