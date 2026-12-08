import { ProgressAnalysisStatus } from '@/src/dtos/ProgressAnalysis'
import { ThemePalette } from '@/src/styles/theme'
import { TranslationKey, TranslationParams } from '@/src/translates'

type QuotaBadgeConfig = {
    key: TranslationKey
    params?: TranslationParams
    color: string
    backgroundColor: string
}

export function getQuotaBadgeConfig(
    status: ProgressAnalysisStatus | null,
    theme: ThemePalette,
): QuotaBadgeConfig | null {
    if (!status) return null

    if (status.freeAvailable) {
        if (status.userCredits === 1) {
            return {
                key: 'progressAnalysis.home.freeAvailableWithCredit',
                color: theme.success,
                backgroundColor: theme.successBg,
            }
        }

        if (status.userCredits > 1) {
            return {
                key: 'progressAnalysis.home.freeAvailableWithCredits',
                params: { credits: status.userCredits },
                color: theme.success,
                backgroundColor: theme.successBg,
            }
        }

        return {
            key: 'progressAnalysis.home.freeAvailable',
            color: theme.success,
            backgroundColor: theme.successBg,
        }
    }

    if (status.userCredits === 1) {
        return {
            key: 'progressAnalysis.home.cooldownWithCredit',
            params: { days: status.daysUntilNextFree },
            color: theme.accent,
            backgroundColor: theme.accentSoft,
        }
    }

    if (status.userCredits > 1) {
        return {
            key: 'progressAnalysis.home.cooldownWithCredits',
            params: {
                days: status.daysUntilNextFree,
                credits: status.userCredits,
            },
            color: theme.accent,
            backgroundColor: theme.accentSoft,
        }
    }

    return {
        key: 'progressAnalysis.home.cooldownNoCredits',
        params: { days: status.daysUntilNextFree },
        color: theme.textMuted,
        backgroundColor: theme.surface,
    }
}
