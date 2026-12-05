import {
    ProgressAnalysis,
    ProgressAnalysisStatus,
} from '@/src/dtos/ProgressAnalysis'

export type HomeProgressAnalysisCardProps = {
    status: ProgressAnalysisStatus | null
    isLoadingStatus: boolean
    isGenerating: boolean
    onGenerate: () => void
    onOpenLatest: (analysis: ProgressAnalysis) => void
    onOpenHistory: () => void
    onOpenCredits: () => void
}
