export type WorkoutRestTimerCardProps = {
    restStartedAt: number | null
    targetSeconds: number
    remainingSeconds: number
    keyboardHeight?: number
    onAdjust: (deltaSeconds: number) => void
    onConfirmReady: () => void
}
