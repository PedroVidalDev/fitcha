import { CategoryBadge } from '@/src/components/CategoryBadge'
import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { DashboardMachineProgress } from '@/src/hooks/useDashboardSummary'
import { Ionicons } from '@expo/vector-icons'
import { Text, TouchableOpacity, View } from 'react-native'
import Svg, { Circle, Polyline } from 'react-native-svg'
import { formatDelta, formatMetric } from '../../helpers'

type HomeExerciseProgressRowProps = {
    item: DashboardMachineProgress
    onPress: () => void
    isLast?: boolean
}

function MiniSparkline(props: {
    values: number[]
    color: string
    dotBg: string
}) {
    const { values, color, dotBg } = props
    if (values.length < 2) return null

    const width = 58
    const height = 24
    const pad = 4
    const min = Math.min(...values)
    const max = Math.max(...values)
    const range = Math.max(max - min, 1)

    const coords = values.map((v, i) => ({
        x: pad + (i / (values.length - 1)) * (width - pad * 2),
        y: pad + ((max - v) / range) * (height - pad * 2),
    }))

    const last = coords[coords.length - 1]

    return (
        <Svg width={width} height={height}>
            <Polyline
                points={coords.map((c) => `${c.x},${c.y}`).join(' ')}
                fill='none'
                stroke={color}
                strokeWidth={2}
                strokeLinejoin='round'
                strokeLinecap='round'
            />
            <Circle
                cx={last.x}
                cy={last.y}
                r={2.8}
                fill={dotBg}
                stroke={color}
                strokeWidth={1.8}
            />
        </Svg>
    )
}

export function HomeExerciseProgressRow(props: HomeExerciseProgressRowProps) {
    const { item, onPress, isLast = false } = props
    const { t } = useTheme()
    const { t: translate } = useI18n()

    const hasPositiveDelta =
        item.deltaFromStart !== null && item.deltaFromStart > 0
    const hasNegativeDelta =
        item.deltaFromStart !== null && item.deltaFromStart < 0

    const deltaBg = hasPositiveDelta
        ? t.successBg
        : hasNegativeDelta
          ? t.dangerBg
          : t.surface
    const deltaTextColor = hasPositiveDelta
        ? t.success
        : hasNegativeDelta
          ? t.danger
          : t.textMuted

    const sparkValues = item.points.map((p) => p.value)

    return (
        <TouchableOpacity
            activeOpacity={0.75}
            onPress={onPress}
            style={{
                flexDirection: 'row',
                alignItems: 'center',
                paddingVertical: 13,
                paddingHorizontal: 14,
                gap: 12,
                borderBottomWidth: isLast ? 0 : 1,
                borderBottomColor: t.border,
            }}
        >
            <View style={{ flex: 1, gap: 4 }}>
                <Text
                    numberOfLines={1}
                    style={{
                        color: t.textPrimary,
                        fontSize: 15,
                        fontWeight: '700',
                    }}
                >
                    {item.name}
                </Text>

                <View
                    style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 8,
                    }}
                >
                    <CategoryBadge categoryKey={item.categoryKey} />
                    <Text
                        numberOfLines={1}
                        style={{
                            color: t.textMuted,
                            fontSize: 12,
                            fontWeight: '500',
                        }}
                    >
                        {item.latestMetric !== null
                            ? formatMetric(item.latestMetric, item.metricKind)
                            : translate('home.machine.noTraining')}
                    </Text>
                </View>
            </View>

            <View
                style={{
                    alignItems: 'flex-end',
                    gap: 4,
                }}
            >
                {sparkValues.length >= 2 ? (
                    <MiniSparkline
                        values={sparkValues}
                        color={hasNegativeDelta ? t.danger : t.accent}
                        dotBg={t.card}
                    />
                ) : null}

                {item.deltaFromStart !== null ? (
                    <View
                        style={{
                            backgroundColor: deltaBg,
                            paddingHorizontal: 7,
                            paddingVertical: 2,
                            borderRadius: 6,
                        }}
                    >
                        <Text
                            style={{
                                color: deltaTextColor,
                                fontSize: 11,
                                fontWeight: '700',
                            }}
                        >
                            {formatDelta(
                                item.deltaFromStart,
                                item.metricKind,
                                translate,
                            )}
                        </Text>
                    </View>
                ) : null}
            </View>

            <Ionicons name='chevron-forward' size={17} color={t.textDim} />
        </TouchableOpacity>
    )
}
