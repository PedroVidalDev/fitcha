import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { ProgressAnalysis } from '@/src/dtos/ProgressAnalysis'
import { getProgressAnalysisById } from '@/src/services/progressAnalysis'
import {
    formatCompactVolumeKg,
    formatSignedPercent,
} from '@/src/utils/progressAnalysisStatus'
import { Ionicons } from '@expo/vector-icons'
import { useCallback, useEffect, useState } from 'react'
import {
    ActivityIndicator,
    ScrollView,
    Text,
    TouchableOpacity,
    View,
} from 'react-native'
import { AnalysisSectionCard } from './components/AnalysisSectionCard'
import { ScoreOverviewCard } from './components/ScoreOverviewCard'
import { ProgressAnalysisDetailScreenProps } from './types'

export default function ProgressAnalysisDetailScreen(
    props: ProgressAnalysisDetailScreenProps,
) {
    const { route } = props
    const { analysisId, initialAnalysis } = route.params
    const { t: theme } = useTheme()
    const { t } = useI18n()

    const [analysis, setAnalysis] = useState<ProgressAnalysis | null>(
        initialAnalysis ?? null,
    )
    const [isLoading, setIsLoading] = useState(!initialAnalysis)
    const [errorMessage, setErrorMessage] = useState<string | null>(null)

    const loadAnalysis = useCallback(async () => {
        setIsLoading(true)
        setErrorMessage(null)
        try {
            const loaded = await getProgressAnalysisById(analysisId)
            setAnalysis(loaded)
        } catch (error) {
            setErrorMessage(
                error instanceof Error
                    ? error.message
                    : t('services.progressAnalysis.loadDetailError'),
            )
        } finally {
            setIsLoading(false)
        }
    }, [analysisId, t])

    useEffect(() => {
        if (initialAnalysis) {
            setAnalysis(initialAnalysis)
            setIsLoading(false)
            return
        }

        void loadAnalysis()
    }, [initialAnalysis, loadAnalysis])

    if (isLoading) {
        return (
            <View
                style={{
                    flex: 1,
                    backgroundColor: theme.bg,
                    alignItems: 'center',
                    justifyContent: 'center',
                }}
            >
                <ActivityIndicator size='large' color={theme.accent} />
            </View>
        )
    }

    if (errorMessage || !analysis) {
        return (
            <View
                style={{
                    flex: 1,
                    backgroundColor: theme.bg,
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: 24,
                    gap: 12,
                }}
            >
                <Ionicons
                    name='alert-circle-outline'
                    size={36}
                    color={theme.danger}
                />
                <Text
                    style={{
                        color: theme.textPrimary,
                        fontSize: 15,
                        textAlign: 'center',
                    }}
                >
                    {errorMessage ??
                        t('services.progressAnalysis.loadDetailError')}
                </Text>
                <TouchableOpacity
                    activeOpacity={0.82}
                    onPress={() => void loadAnalysis()}
                    style={{
                        backgroundColor: theme.accent,
                        paddingHorizontal: 18,
                        paddingVertical: 10,
                        borderRadius: 10,
                    }}
                >
                    <Text
                        style={{
                            color: theme.btnColor,
                            fontSize: 14,
                            fontWeight: '700',
                        }}
                    >
                        {t('common.actions.tryAgain')}
                    </Text>
                </TouchableOpacity>
            </View>
        )
    }

    const { metricsSnapshot } = analysis
    const hasPreviousVolume = metricsSnapshot.previous30dVolumeKg > 0

    const metricItems = [
        {
            label: t('progressAnalysis.metrics.workoutDays'),
            value: `${metricsSnapshot.workoutDaysCount}`,
            sub: t('progressAnalysis.metrics.recentVsPrevious', {
                recent: metricsSnapshot.recent30dWorkoutDays,
                previous: metricsSnapshot.previous30dWorkoutDays,
            }),
        },
        {
            label: t('progressAnalysis.metrics.totalVolume'),
            value: formatCompactVolumeKg(metricsSnapshot.totalVolumeKg),
            sub: hasPreviousVolume
                ? t('progressAnalysis.metrics.volumeDelta', {
                      delta: formatSignedPercent(
                          metricsSnapshot.volumeDeltaPct,
                      ),
                  })
                : t('progressAnalysis.metrics.setsReps', {
                      sets: metricsSnapshot.totalSets,
                      reps: metricsSnapshot.totalReps,
                  }),
        },
        {
            label: t('progressAnalysis.metrics.records'),
            value: `${metricsSnapshot.personalRecordsCount}`,
            sub: t('progressAnalysis.metrics.exercisesTracked', {
                count: metricsSnapshot.exercisesTracked,
            }),
        },
    ]

    return (
        <ScrollView
            style={{ flex: 1, backgroundColor: theme.bg }}
            contentContainerStyle={{
                padding: 16,
                paddingBottom: 40,
                gap: 14,
            }}
            showsVerticalScrollIndicator={false}
        >
            <ScoreOverviewCard analysis={analysis} />

            <View
                style={{
                    flexDirection: 'row',
                    gap: 10,
                }}
            >
                {metricItems.map((metric) => (
                    <View
                        key={metric.label}
                        style={{
                            flex: 1,
                            backgroundColor: theme.card,
                            borderRadius: 12,
                            padding: 12,
                            borderWidth: 1,
                            borderColor: theme.border,
                            gap: 4,
                        }}
                    >
                        <Text
                            numberOfLines={1}
                            style={{
                                color: theme.textMuted,
                                fontSize: 11,
                                fontWeight: '600',
                            }}
                        >
                            {metric.label}
                        </Text>
                        <Text
                            numberOfLines={1}
                            style={{
                                color: theme.textPrimary,
                                fontSize: 18,
                                fontWeight: '800',
                                fontVariant: ['tabular-nums'],
                            }}
                        >
                            {metric.value}
                        </Text>
                        <Text
                            numberOfLines={2}
                            style={{
                                color: theme.textDim,
                                fontSize: 11,
                                lineHeight: 14,
                            }}
                        >
                            {metric.sub}
                        </Text>
                    </View>
                ))}
            </View>

            <AnalysisSectionCard
                title={t('progressAnalysis.detail.strengthsTitle')}
                items={analysis.strengths}
                icon='checkmark-circle-outline'
                tone='success'
            />

            <AnalysisSectionCard
                title={t('progressAnalysis.detail.weaknessesTitle')}
                items={analysis.weaknesses}
                icon='alert-circle-outline'
                tone='danger'
            />

            <AnalysisSectionCard
                title={t('progressAnalysis.detail.tipsTitle')}
                items={analysis.tips}
                icon='bulb-outline'
                tone='accent'
            />
        </ScrollView>
    )
}
