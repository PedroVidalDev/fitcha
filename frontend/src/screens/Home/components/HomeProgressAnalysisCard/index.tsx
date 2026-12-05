import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import {
    formatAnalysisDate,
    getProgressAnalysisStatusVisual,
} from '@/src/utils/progressAnalysisStatus'
import { Ionicons } from '@expo/vector-icons'
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native'
import { HomeProgressAnalysisCardProps } from './types'

export function HomeProgressAnalysisCard(props: HomeProgressAnalysisCardProps) {
    const {
        status,
        isLoadingStatus,
        isGenerating,
        onGenerate,
        onOpenLatest,
        onOpenHistory,
        onOpenCredits,
    } = props
    const { t: theme } = useTheme()
    const { locale, t } = useI18n()

    const latest = status?.latestAnalysis ?? null
    const hasEnoughData = status
        ? status.loggedWorkoutDays60d >= status.minWorkoutDaysRequired
        : true
    const needsCreditsOnly =
        status !== null &&
        hasEnoughData &&
        !status.freeAvailable &&
        status.userCredits <= 0

    let quotaBadgeText = ''
    let quotaBadgeColor = theme.accent
    let quotaBadgeBg = theme.accentSoft

    if (status) {
        if (status.freeAvailable) {
            quotaBadgeText = t('progressAnalysis.home.freeAvailable')
            quotaBadgeColor = theme.success
            quotaBadgeBg = theme.successBg
        } else if (status.userCredits > 0) {
            quotaBadgeText = t('progressAnalysis.home.cooldownWithCredits', {
                days: status.daysUntilNextFree,
            })
            quotaBadgeColor = theme.accent
            quotaBadgeBg = theme.accentSoft
        } else {
            quotaBadgeText = t('progressAnalysis.home.cooldownNoCredits', {
                days: status.daysUntilNextFree,
            })
            quotaBadgeColor = theme.textMuted
            quotaBadgeBg = theme.surface
        }
    }

    const latestVisual = latest
        ? getProgressAnalysisStatusVisual(latest.statusKey, theme)
        : null

    const handlePrimaryPress = () => {
        if (isGenerating) return
        if (needsCreditsOnly) {
            onOpenCredits()
            return
        }
        onGenerate()
    }

    const primaryButtonDisabled =
        isGenerating || isLoadingStatus || !hasEnoughData

    return (
        <View
            style={{
                backgroundColor: theme.card,
                borderRadius: 14,
                padding: 16,
                borderWidth: 1,
                borderColor: theme.border,
                gap: 12,
            }}
        >
            <View
                style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                }}
            >
                <View
                    style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 8,
                        flex: 1,
                        minWidth: 0,
                    }}
                >
                    <View
                        style={{
                            width: 32,
                            height: 32,
                            borderRadius: 9,
                            backgroundColor: theme.accentSoft,
                            alignItems: 'center',
                            justifyContent: 'center',
                        }}
                    >
                        <Ionicons
                            name='sparkles'
                            size={17}
                            color={theme.accent}
                        />
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                        <Text
                            numberOfLines={1}
                            style={{
                                color: theme.textPrimary,
                                fontSize: 16,
                                fontWeight: '700',
                            }}
                        >
                            {t('progressAnalysis.home.title')}
                        </Text>
                        <Text
                            numberOfLines={1}
                            style={{
                                color: theme.textMuted,
                                fontSize: 12,
                            }}
                        >
                            {t('progressAnalysis.home.subtitle')}
                        </Text>
                    </View>
                </View>

                {latest ? (
                    <TouchableOpacity onPress={onOpenHistory} hitSlop={8}>
                        <Text
                            style={{
                                color: theme.accent,
                                fontSize: 13,
                                fontWeight: '600',
                            }}
                        >
                            {t('progressAnalysis.home.viewHistory')}
                        </Text>
                    </TouchableOpacity>
                ) : null}
            </View>

            {quotaBadgeText ? (
                <View
                    style={{
                        alignSelf: 'flex-start',
                        backgroundColor: quotaBadgeBg,
                        paddingHorizontal: 10,
                        paddingVertical: 5,
                        borderRadius: 8,
                    }}
                >
                    <Text
                        style={{
                            color: quotaBadgeColor,
                            fontSize: 12,
                            fontWeight: '700',
                        }}
                    >
                        {quotaBadgeText}
                    </Text>
                </View>
            ) : null}

            {latest && latestVisual ? (
                <TouchableOpacity
                    activeOpacity={0.78}
                    onPress={() => onOpenLatest(latest)}
                    style={{
                        backgroundColor: theme.surface,
                        borderRadius: 12,
                        padding: 12,
                        gap: 8,
                        borderWidth: 1,
                        borderColor: theme.border,
                    }}
                >
                    <View
                        style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 8,
                        }}
                    >
                        <View
                            style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                gap: 8,
                            }}
                        >
                            <View
                                style={{
                                    backgroundColor: latestVisual.bgColor,
                                    paddingHorizontal: 9,
                                    paddingVertical: 4,
                                    borderRadius: 8,
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    gap: 5,
                                }}
                            >
                                <Ionicons
                                    name={latestVisual.icon}
                                    size={13}
                                    color={latestVisual.color}
                                />
                                <Text
                                    style={{
                                        color: latestVisual.color,
                                        fontSize: 11,
                                        fontWeight: '800',
                                        letterSpacing: 0.5,
                                    }}
                                >
                                    {t(latestVisual.labelKey)}
                                </Text>
                            </View>

                            <Text
                                style={{
                                    color: theme.textPrimary,
                                    fontSize: 15,
                                    fontWeight: '800',
                                    fontVariant: ['tabular-nums'],
                                }}
                            >
                                {latest.score}/100
                            </Text>
                        </View>

                        <Text
                            style={{
                                color: theme.textDim,
                                fontSize: 11,
                                fontWeight: '600',
                            }}
                        >
                            {formatAnalysisDate(latest.createdAt, locale)}
                        </Text>
                    </View>

                    <Text
                        numberOfLines={2}
                        style={{
                            color: theme.textMuted,
                            fontSize: 13,
                            lineHeight: 18,
                        }}
                    >
                        {latest.overview}
                    </Text>

                    <View
                        style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 4,
                        }}
                    >
                        <Text
                            style={{
                                color: theme.accent,
                                fontSize: 12,
                                fontWeight: '700',
                            }}
                        >
                            {t('progressAnalysis.home.openLatest')}
                        </Text>
                        <Ionicons
                            name='chevron-forward'
                            size={14}
                            color={theme.accent}
                        />
                    </View>
                </TouchableOpacity>
            ) : (
                <Text
                    style={{
                        color: theme.textMuted,
                        fontSize: 13,
                        lineHeight: 19,
                    }}
                >
                    {hasEnoughData
                        ? t('progressAnalysis.home.emptyDescription')
                        : t('progressAnalysis.home.needMoreWorkouts', {
                              current: status?.loggedWorkoutDays60d ?? 0,
                              min: status?.minWorkoutDaysRequired ?? 2,
                          })}
                </Text>
            )}

            <TouchableOpacity
                activeOpacity={0.82}
                disabled={primaryButtonDisabled}
                onPress={handlePrimaryPress}
                style={{
                    backgroundColor: isGenerating
                        ? theme.accent
                        : primaryButtonDisabled || needsCreditsOnly
                          ? theme.surface
                          : theme.accent,
                    borderRadius: 10,
                    paddingVertical: 12,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 8,
                    borderWidth:
                        !isGenerating &&
                        (primaryButtonDisabled || needsCreditsOnly)
                            ? 1
                            : 0,
                    borderColor: theme.border,
                    opacity: isGenerating
                        ? 0.85
                        : primaryButtonDisabled
                          ? 0.65
                          : 1,
                }}
            >
                {isGenerating ? (
                    <>
                        <ActivityIndicator
                            size='small'
                            color={theme.btnColor}
                        />
                        <Text
                            style={{
                                color: theme.btnColor,
                                fontSize: 14,
                                fontWeight: '700',
                            }}
                        >
                            {t('progressAnalysis.home.generating')}
                        </Text>
                    </>
                ) : (
                    <>
                        <Ionicons
                            name={
                                needsCreditsOnly
                                    ? 'wallet-outline'
                                    : 'analytics-outline'
                            }
                            size={17}
                            color={
                                primaryButtonDisabled || needsCreditsOnly
                                    ? theme.textPrimary
                                    : theme.btnColor
                            }
                        />
                        <Text
                            style={{
                                color:
                                    primaryButtonDisabled || needsCreditsOnly
                                        ? theme.textPrimary
                                        : theme.btnColor,
                                fontSize: 14,
                                fontWeight: '700',
                            }}
                        >
                            {needsCreditsOnly
                                ? t('progressAnalysis.home.buyCreditsCta')
                                : status && !status.freeAvailable
                                  ? t(
                                        'progressAnalysis.home.analyzeWithCreditCta',
                                    )
                                  : t('progressAnalysis.home.analyzeFreeCta')}
                        </Text>
                    </>
                )}
            </TouchableOpacity>
        </View>
    )
}
