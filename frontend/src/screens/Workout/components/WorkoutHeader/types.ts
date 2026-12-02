export type WorkoutHeaderProps = {
    elapsed: number
    totalVolume: number
    totalConfirmedSets: number
    isRestActive: boolean
    onToggleRestTimer: () => void
    onFinish: () => void
    onQuit: () => void
}
