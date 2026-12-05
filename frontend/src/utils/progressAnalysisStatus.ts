import { Ionicons } from '@expo/vector-icons'
import { ProgressAnalysisStatusKey } from '../dtos/ProgressAnalysis'
import { ThemePalette } from '../styles/theme'
import { SupportedLocale, TranslationKey } from '../translates'

type StatusVisualStyle = {
    color: string
    bgColor: string
    icon: keyof typeof Ionicons.glyphMap
    labelKey: TranslationKey
}

export function getProgressAnalysisStatusVisual(
    statusKey: ProgressAnalysisStatusKey | string,
    theme: ThemePalette,
): StatusVisualStyle {
    switch (statusKey) {
        case 'peak':
            return {
                color: theme.success,
                bgColor: theme.successBg,
                icon: 'trophy',
                labelKey: 'progressAnalysis.status.peak',
            }
        case 'progress':
            return {
                color: theme.accent,
                bgColor: theme.accentSoft,
                icon: 'trending-up',
                labelKey: 'progressAnalysis.status.progress',
            }
        case 'steady':
            return {
                color: theme.textPrimary,
                bgColor: theme.surface,
                icon: 'remove-outline',
                labelKey: 'progressAnalysis.status.steady',
            }
        case 'plateau':
            return {
                color: theme.accent,
                bgColor: theme.accentSoft,
                icon: 'pause-circle-outline',
                labelKey: 'progressAnalysis.status.plateau',
            }
        case 'regression':
            return {
                color: theme.danger,
                bgColor: theme.dangerBg,
                icon: 'trending-down',
                labelKey: 'progressAnalysis.status.regression',
            }
        default:
            return {
                color: theme.textPrimary,
                bgColor: theme.surface,
                icon: 'analytics-outline',
                labelKey: 'progressAnalysis.status.steady',
            }
    }
}

export function formatAnalysisDate(
    isoDate: string,
    locale: SupportedLocale,
): string {
    const parsed = new Date(isoDate)
    if (Number.isNaN(parsed.getTime())) {
        return isoDate
    }

    try {
        return new Intl.DateTimeFormat(locale, {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
        }).format(parsed)
    } catch {
        return parsed.toISOString().slice(0, 10)
    }
}

export function formatCompactVolumeKg(volumeKg: number): string {
    if (!Number.isFinite(volumeKg) || volumeKg <= 0) {
        return '0 kg'
    }

    if (volumeKg >= 1000) {
        const tonnes = volumeKg / 1000
        return `${tonnes >= 10 ? tonnes.toFixed(1) : tonnes.toFixed(2)} t`
    }

    return `${Math.round(volumeKg)} kg`
}

export function formatSignedPercent(value: number): string {
    if (!Number.isFinite(value) || value === 0) {
        return '0%'
    }

    const rounded = Math.round(value)
    return rounded > 0 ? `+${rounded}%` : `${rounded}%`
}
