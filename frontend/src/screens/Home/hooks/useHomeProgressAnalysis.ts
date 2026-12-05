import { useAuth } from '@/src/contexts/AuthContext'
import { useI18n } from '@/src/contexts/I18nContext'
import {
    ProgressAnalysis,
    ProgressAnalysisStatus,
} from '@/src/dtos/ProgressAnalysis'
import {
    generateProgressAnalysis,
    getProgressAnalysisStatus,
} from '@/src/services/progressAnalysis'
import { useCallback, useState } from 'react'
import { Alert } from 'react-native'

type UseHomeProgressAnalysisOptions = {
    onGenerated: (analysis: ProgressAnalysis) => void
}

export function useHomeProgressAnalysis(
    options: UseHomeProgressAnalysisOptions,
) {
    const { onGenerated } = options
    const { refreshUser } = useAuth()
    const { locale, t } = useI18n()

    const [status, setStatus] = useState<ProgressAnalysisStatus | null>(null)
    const [isLoadingStatus, setIsLoadingStatus] = useState(false)
    const [isGenerating, setIsGenerating] = useState(false)
    const [isCreditConfirmVisible, setIsCreditConfirmVisible] = useState(false)

    const refreshStatus = useCallback(async () => {
        setIsLoadingStatus(true)
        try {
            const nextStatus = await getProgressAnalysisStatus()
            setStatus(nextStatus)
        } catch {
            // Keep previous status if network temporarily fails
        } finally {
            setIsLoadingStatus(false)
        }
    }, [])

    const runGeneration = useCallback(async () => {
        if (isGenerating) return

        setIsCreditConfirmVisible(false)
        setIsGenerating(true)
        try {
            const response = await generateProgressAnalysis(locale)
            setStatus(response.status)
            void refreshUser()
            onGenerated(response.analysis)
        } catch (error) {
            Alert.alert(
                t('progressAnalysis.home.title'),
                error instanceof Error
                    ? error.message
                    : t('services.progressAnalysis.generateError'),
            )
            void refreshStatus()
        } finally {
            setIsGenerating(false)
        }
    }, [isGenerating, locale, onGenerated, refreshStatus, refreshUser, t])

    const requestGenerate = useCallback(() => {
        if (isGenerating) return

        if (status && !status.freeAvailable && status.userCredits > 0) {
            setIsCreditConfirmVisible(true)
            return
        }

        void runGeneration()
    }, [isGenerating, runGeneration, status])

    return {
        status,
        isLoadingStatus,
        isGenerating,
        isCreditConfirmVisible,
        closeCreditConfirm: () => setIsCreditConfirmVisible(false),
        refreshStatus,
        requestGenerate,
        confirmGenerateWithCredit: () => void runGeneration(),
    }
}
