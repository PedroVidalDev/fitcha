export type ExerciseInstructionsModalProps = {
    visible: boolean
    exerciseName: string
    description?: string
    instructions: string[]
    onClose: () => void
}
