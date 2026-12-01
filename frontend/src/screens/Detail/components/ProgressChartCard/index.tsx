import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { HistoryEntry } from '@/src/dtos/HistoryEntry'
import { formatDurationSeconds } from '@/src/utils/workoutRecords'
import { useEffect, useMemo, useState } from 'react'
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native'
import Svg, {
    Circle,
    G,
    Line,
    Polyline,
    Text as SvgText,
} from 'react-native-svg'
import { ProgressChartCardProps } from './types'

type ChartMetricMode =
    | 'volume'
    | 'maxWeight'
    | 'totalReps'
    | 'maxReps'
    | 'duration'

type ChartPoint = {
    id: string
    label: string
    value: number
    formattedValue: string
}

function getMetricValue(entry: HistoryEntry, mode: ChartMetricMode): number {
    if (mode === 'duration') {
        return entry.sets.reduce((acc, s) => acc + (s.durationSeconds || 0), 0)
    }
    if (mode === 'maxWeight') {
        return entry.sets.reduce((max, s) => Math.max(max, s.weight || 0), 0)
    }
    if (mode === 'maxReps') {
        return entry.sets.reduce((max, s) => Math.max(max, s.reps || 0), 0)
    }
    if (mode === 'totalReps') {
        return entry.sets.reduce((acc, s) => acc + (s.reps || 0), 0)
    }
    return entry.sets.reduce(
        (acc, s) => acc + (s.weight || 0) * (s.reps || 0),
        0,
    )
}

function formatMetricValue(
    value: number,
    mode: ChartMetricMode,
    kgUnit: string,
): string {
    if (mode === 'duration') {
        return formatDurationSeconds(Math.round(value))
    }
    if (mode === 'maxWeight' || mode === 'volume') {
        return `${Math.round(value).toLocaleString()} ${kgUnit}`
    }
    return `${Math.round(value)} reps`
}

export function ProgressChartCard(props: ProgressChartCardProps) {
    const {
        history,
        machine,
        width,
        period = 'all',
        isLoading = false,
        onChangePeriod,
    } = props
    const { t } = useTheme()
    const { t: translate } = useI18n()

    const availableMetrics = useMemo<
        { key: ChartMetricMode; label: string }[]
    >(() => {
        if (machine.trackingType === 'duration') {
            return [
                {
                    key: 'duration',
                    label: translate('detail.chart.metricDuration'),
                },
            ]
        }
        if (machine.requiresWeight) {
            return [
                {
                    key: 'maxWeight',
                    label: translate('detail.chart.metricMaxWeight'),
                },
                {
                    key: 'volume',
                    label: translate('detail.chart.metricVolume'),
                },
                {
                    key: 'totalReps',
                    label: translate('detail.chart.metricTotalReps'),
                },
            ]
        }
        return [
            {
                key: 'maxReps',
                label: translate('detail.records.bestReps'),
            },
            {
                key: 'totalReps',
                label: translate('detail.chart.metricTotalReps'),
            },
        ]
    }, [machine.requiresWeight, machine.trackingType, translate])

    const [metricMode, setMetricMode] = useState<ChartMetricMode>(
        availableMetrics[0].key,
    )

    useEffect(() => {
        if (!availableMetrics.some((m) => m.key === metricMode)) {
            setMetricMode(availableMetrics[0].key)
        }
    }, [availableMetrics, metricMode])

    const kgUnit = translate('common.units.kg')

    const points = useMemo<ChartPoint[]>(() => {
        const sorted = [...history].sort(
            (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
        )

        return sorted.map((entry) => {
            const value = getMetricValue(entry, metricMode)
            return {
                id: entry.id,
                label: entry.label,
                value,
                formattedValue: formatMetricValue(value, metricMode, kgUnit),
            }
        })
    }, [history, kgUnit, metricMode])

    const [selectedIndex, setSelectedIndex] = useState<number>(0)

    useEffect(() => {
        setSelectedIndex(Math.max(0, points.length - 1))
    }, [points.length, metricMode, period])

    const activePoint = points[selectedIndex] ?? points[points.length - 1]

    const svgWidth = Math.max(width, 260)
    const svgHeight = 184
    const padLeft = 48
    const padRight = 16
    const padTop = 14
    const padBottom = 28
    const plotWidth = svgWidth - padLeft - padRight
    const plotHeight = svgHeight - padTop - padBottom

    const values = points.map((p) => p.value)
    const rawMin = values.length > 0 ? Math.min(...values) : 0
    const rawMax = values.length > 0 ? Math.max(...values) : 10
    const minVal = rawMin === rawMax ? Math.max(0, rawMin - 5) : rawMin
    const maxVal = rawMin === rawMax ? rawMax + 5 : rawMax
    const range = Math.max(maxVal - minVal, 1)

    const yTicks = [maxVal, minVal + range / 2, minVal]

    const coords = points.map((point, index) => {
        const x =
            points.length === 1
                ? padLeft + plotWidth / 2
                : padLeft + (index / (points.length - 1)) * plotWidth
        const y = padTop + ((maxVal - point.value) / range) * plotHeight
        return { x, y, point, index }
    })

    const polylinePoints = coords.map((c) => `${c.x},${c.y}`).join(' ')

    const xLabelIndices = useMemo(() => {
        if (points.length === 0) return []
        if (points.length <= 4) return points.map((_, i) => i)
        const mid = Math.floor((points.length - 1) / 2)
        return [0, mid, points.length - 1]
    }, [points])

    return (
        <View style={{ paddingVertical: 14 }}>
            <View
                style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: 12,
                    gap: 8,
                }}
            >
                <View
                    style={{
                        flexDirection: 'row',
                        alignItems: 'baseline',
                        gap: 8,
                        flex: 1,
                    }}
                >
                    <Text
                        style={{
                            color: t.textPrimary,
                            fontSize: 18,
                            fontWeight: '700',
                        }}
                    >
                        {activePoint ? activePoint.formattedValue : '—'}
                    </Text>
                    {activePoint ? (
                        <Text
                            numberOfLines={1}
                            style={{
                                color: t.accent,
                                fontSize: 13,
                                fontWeight: '600',
                            }}
                        >
                            {activePoint.label}
                        </Text>
                    ) : null}
                </View>

                <View style={{ flexDirection: 'row', gap: 4 }}>
                    {(
                        [
                            {
                                key: '3m',
                                label: translate('detail.chart.period3m'),
                            },
                            {
                                key: '1y',
                                label: translate('detail.chart.period1y'),
                            },
                            {
                                key: 'all',
                                label: translate('detail.chart.periodAll'),
                            },
                        ] as const
                    ).map((opt) => {
                        const isSelected = period === opt.key
                        return (
                            <TouchableOpacity
                                key={opt.key}
                                activeOpacity={0.75}
                                disabled={isLoading || !onChangePeriod}
                                onPress={() => onChangePeriod?.(opt.key)}
                                style={{
                                    paddingHorizontal: 10,
                                    paddingVertical: 5,
                                    borderRadius: 8,
                                    backgroundColor: isSelected
                                        ? t.accentSoft
                                        : 'transparent',
                                    opacity: isLoading && !isSelected ? 0.5 : 1,
                                }}
                            >
                                <Text
                                    style={{
                                        color: isSelected
                                            ? t.accent
                                            : t.textMuted,
                                        fontSize: 12,
                                        fontWeight: '600',
                                    }}
                                >
                                    {opt.label}
                                </Text>
                            </TouchableOpacity>
                        )
                    })}
                </View>
            </View>

            {isLoading && points.length === 0 ? (
                <View
                    style={{
                        height: 132,
                        borderRadius: 12,
                        backgroundColor: t.surface,
                        alignItems: 'center',
                        justifyContent: 'center',
                    }}
                >
                    <ActivityIndicator size='small' color={t.accent} />
                </View>
            ) : points.length === 0 ? (
                <View
                    style={{
                        height: 132,
                        borderRadius: 12,
                        backgroundColor: t.surface,
                        alignItems: 'center',
                        justifyContent: 'center',
                        paddingHorizontal: 20,
                    }}
                >
                    <Text
                        style={{
                            color: t.textMuted,
                            fontSize: 13,
                            textAlign: 'center',
                        }}
                    >
                        {translate('detail.progress.empty')}
                    </Text>
                </View>
            ) : (
                <View style={{ alignItems: 'center' }}>
                    <Svg width={svgWidth} height={svgHeight}>
                        {yTicks.map((tick, idx) => {
                            const y =
                                padTop + ((maxVal - tick) / range) * plotHeight
                            const label =
                                metricMode === 'duration'
                                    ? formatDurationSeconds(Math.round(tick))
                                    : `${Math.round(tick)}`
                            return (
                                <G key={idx}>
                                    <Line
                                        x1={padLeft}
                                        y1={y}
                                        x2={svgWidth - padRight}
                                        y2={y}
                                        stroke={t.border}
                                        strokeWidth={1}
                                    />
                                    <SvgText
                                        x={padLeft - 8}
                                        y={y + 4}
                                        fontSize={10}
                                        fill={t.textDim}
                                        textAnchor='end'
                                    >
                                        {label}
                                    </SvgText>
                                </G>
                            )
                        })}

                        {coords.length > 1 ? (
                            <Polyline
                                points={polylinePoints}
                                fill='none'
                                stroke={t.accent}
                                strokeWidth={2.5}
                                strokeLinejoin='round'
                                strokeLinecap='round'
                            />
                        ) : null}

                        {coords.map((c) => {
                            const isSelected = c.index === selectedIndex
                            return (
                                <Circle
                                    key={c.point.id}
                                    cx={c.x}
                                    cy={c.y}
                                    r={isSelected ? 5.5 : 3.5}
                                    fill={isSelected ? t.accent : t.card}
                                    stroke={t.accent}
                                    strokeWidth={2}
                                    onPress={() => setSelectedIndex(c.index)}
                                />
                            )
                        })}

                        {xLabelIndices.map((idx) => {
                            const c = coords[idx]
                            if (!c) return null
                            return (
                                <SvgText
                                    key={`x-${idx}`}
                                    x={c.x}
                                    y={svgHeight - 8}
                                    fontSize={10}
                                    fill={t.textDim}
                                    textAnchor={
                                        idx === 0
                                            ? 'start'
                                            : idx === coords.length - 1
                                              ? 'end'
                                              : 'middle'
                                    }
                                >
                                    {c.point.label}
                                </SvgText>
                            )
                        })}
                    </Svg>
                </View>
            )}

            <View
                style={{
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    gap: 8,
                    marginTop: 12,
                }}
            >
                {availableMetrics.map((metric) => {
                    const isActive = metricMode === metric.key
                    return (
                        <TouchableOpacity
                            key={metric.key}
                            activeOpacity={0.8}
                            onPress={() => setMetricMode(metric.key)}
                            style={{
                                paddingHorizontal: 14,
                                paddingVertical: 8,
                                borderRadius: 999,
                                backgroundColor: isActive
                                    ? t.accent
                                    : t.surface,
                            }}
                        >
                            <Text
                                style={{
                                    color: isActive
                                        ? t.btnColor
                                        : t.textPrimary,
                                    fontSize: 13,
                                    fontWeight: '600',
                                }}
                            >
                                {metric.label}
                            </Text>
                        </TouchableOpacity>
                    )
                })}
            </View>
        </View>
    )
}
