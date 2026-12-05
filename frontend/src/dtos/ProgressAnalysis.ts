export type ProgressAnalysisStatusKey =
    | 'peak'
    | 'progress'
    | 'steady'
    | 'plateau'
    | 'regression'

export type ProgressAnalysisMetricsSnapshot = {
    windowDays: number
    workoutDaysCount: number
    recent30dWorkoutDays: number
    previous30dWorkoutDays: number
    totalSessionsCount: number
    totalSets: number
    totalReps: number
    totalVolumeKg: number
    recent30dVolumeKg: number
    previous30dVolumeKg: number
    volumeDeltaPct: number
    exercisesTracked: number
    personalRecordsCount: number
    analyzedFrom: string
    analyzedTo: string
}

export type ProgressAnalysis = {
    id: string
    score: number
    statusKey: ProgressAnalysisStatusKey
    overview: string
    strengths: string[]
    weaknesses: string[]
    tips: string[]
    metricsSnapshot: ProgressAnalysisMetricsSnapshot
    usedFreeQuota: boolean
    locale: string
    createdAt: string
}

export type ProgressAnalysisStatus = {
    freeAvailable: boolean
    nextFreeAt: string | null
    daysUntilNextFree: number
    userCredits: number
    canAnalyze: boolean
    requiresCredit: boolean
    loggedWorkoutDays60d: number
    minWorkoutDaysRequired: number
    latestAnalysis: ProgressAnalysis | null
}

export type GenerateProgressAnalysisResponse = {
    analysis: ProgressAnalysis
    remainingCredits: number
    status: ProgressAnalysisStatus
}
