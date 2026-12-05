import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import {
    formatAnalysisDate,
    getProgressAnalysisStatusVisual,
} from '@/src/utils/progressAnalysisStatus'
import { Ionicons } from '@expo/vector-icons'
import { Text, View } from 'react-native'
import Svg, { Circle } from 'react-native-svg'
import { ScoreOverviewCardProps } from './types'

const RING_SIZE = 104
const STROKE_WIDTH = 9
const RADIUS = (RING_SIZE - STROKE_WIDTH) / 2
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

export function ScoreOverviewCard(props: ScoreOverviewCardProps) {
    const { analysis } = props
    const { t: theme } = useTheme()
    const { locale, t } = useI18n()

    const clampedScore = Math.max(0, Math.min(100, Math.round(analysis.score)))
    const strokeDashoffset = CIRCUMFERENCE * (1 - clampedScore / 100)
    const statusVisual = getProgressAnalysisStatusVisual(
        analysis.statusKey,
        theme,
    )
    const dateLabel = formatAnalysisDate(analysis.createdAt, locale)

    return (
        <View
            style={{
                backgroundColor: theme.card,
                borderRadius: 16,
                padding: 18,
                borderWidth: 1,
                borderColor: theme.border,
                gap: 16,
            }}
        >
            <View
                style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 16,
                }}
            >
                <View
                    style={{
                        width: RING_SIZE,
                        height: RING_SIZE,
                        alignItems: 'center',
                        justifyContent: 'center',
                    }}
                >
                    <Svg width={RING_SIZE} height={RING_SIZE}>
                        <Circle
                            cx={RING_SIZE / 2}
                            cy={RING_SIZE / 2}
                            r={RADIUS}
                            stroke={theme.surface}
                            strokeWidth={STROKE_WIDTH}
                            fill='none'
                        />
                        <Circle
                            cx={RING_SIZE / 2}
                            cy={RING_SIZE / 2}
                            r={RADIUS}
                            stroke={statusVisual.color}
                            strokeWidth={STROKE_WIDTH}
                            strokeDasharray={`${CIRCUMFERENCE} ${CIRCUMFERENCE}`}
                            strokeDashoffset={strokeDashoffset}
                            strokeLinecap='round'
                            rotation={-90}
                            originX={RING_SIZE / 2}
                            originY={RING_SIZE / 2}
                            fill='none'
                        />
                    </Svg>
                    <View
                        style={{
                            position: 'absolute',
                            alignItems: 'center',
                            justifyContent: 'center',
                        }}
                    >
                        <Text
                            style={{
                                color: theme.textPrimary,
                                fontSize: 28,
                                fontWeight: '800',
                                fontVariant: ['tabular-nums'],
                            }}
                        >
                            {clampedScore}
                        </Text>
                        <Text
                            style={{
                                color: theme.textDim,
                                fontSize: 11,
                                fontWeight: '600',
                            }}
                        >
                            / 100
                        </Text>
                    </View>
                </View>

                <View style={{ flex: 1, gap: 8 }}>
                    <View
                        style={{
                            alignSelf: 'flex-start',
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 6,
                            backgroundColor: statusVisual.bgColor,
                            paddingHorizontal: 10,
                            paddingVertical: 5,
                            borderRadius: 999,
                        }}
                    >
                        <Ionicons
                            name={statusVisual.icon}
                            size={14}
                            color={statusVisual.color}
                        />
                        <Text
                            style={{
                                color: statusVisual.color,
                                fontSize: 12,
                                fontWeight: '800',
                                letterSpacing: 0.6,
                            }}
                        >
                            {t(statusVisual.labelKey)}
                        </Text>
                    </View>

                    <Text
                        style={{
                            color: theme.textPrimary,
                            fontSize: 18,
                            fontWeight: '700',
                        }}
                    >
                        {t('progressAnalysis.detail.overviewTitle')}
                    </Text>

                    <View
                        style={{
                            flexDirection: 'row',
                            flexWrap: 'wrap',
                            alignItems: 'center',
                            gap: 8,
                        }}
                    >
                        <Text
                            style={{
                                color: theme.textMuted,
                                fontSize: 12,
                                fontWeight: '600',
                            }}
                        >
                            {dateLabel}
                        </Text>
                        <View
                            style={{
                                backgroundColor: theme.surface,
                                paddingHorizontal: 8,
                                paddingVertical: 2,
                                borderRadius: 6,
                            }}
                        >
                            <Text
                                style={{
                                    color: theme.textMuted,
                                    fontSize: 11,
                                    fontWeight: '600',
                                }}
                            >
                                {t(
                                    analysis.usedFreeQuota
                                        ? 'progressAnalysis.quota.freeBadge'
                                        : 'progressAnalysis.quota.creditBadge',
                                )}
                            </Text>
                        </View>
                    </View>
                </View>
            </View>

            <View
                style={{
                    height: 1,
                    backgroundColor: theme.border,
                }}
            />

            <Text
                style={{
                    color: theme.textPrimary,
                    fontSize: 14,
                    lineHeight: 21,
                }}
            >
                {analysis.overview}
            </Text>
        </View>
    )
}
