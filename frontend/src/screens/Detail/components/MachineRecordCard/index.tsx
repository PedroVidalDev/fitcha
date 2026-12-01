import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { formatDurationSeconds } from '@/src/utils/workoutRecords'
import { Ionicons } from '@expo/vector-icons'
import { Text, View } from 'react-native'
import { MachineRecordCardProps } from './types'

type RecordRow = {
    label: string
    value: string
}

export function MachineRecordCard(props: MachineRecordCardProps) {
    const { machine, history } = props
    const { t } = useTheme()
    const { t: translate } = useI18n()

    const kgUnit = translate('common.units.kg')

    const rows: RecordRow[] = []

    if (history.length > 0) {
        if (machine.trackingType === 'duration') {
            const bestDuration = history.reduce((max, entry) => {
                const total = entry.sets.reduce(
                    (acc, s) => acc + (s.durationSeconds || 0),
                    0,
                )
                return Math.max(max, total)
            }, 0)

            rows.push({
                label: translate('detail.records.bestDuration'),
                value: formatDurationSeconds(bestDuration),
            })
        } else {
            let maxWeight = 0
            let bestVolume = 0
            let maxReps = 0

            for (const entry of history) {
                let sessionVolume = 0
                for (const set of entry.sets) {
                    if (set.weight > maxWeight) maxWeight = set.weight
                    if (set.reps > maxReps) maxReps = set.reps
                    sessionVolume += (set.weight || 0) * (set.reps || 0)
                }
                if (sessionVolume > bestVolume) bestVolume = sessionVolume
            }

            if (machine.requiresWeight) {
                rows.push({
                    label: translate('detail.records.heaviestWeight'),
                    value: `${maxWeight} ${kgUnit}`,
                })
                rows.push({
                    label: translate('detail.records.bestVolume'),
                    value: `${Math.round(bestVolume).toLocaleString()} ${kgUnit}`,
                })
            }

            rows.push({
                label: translate('detail.records.bestReps'),
                value: `${maxReps} reps`,
            })
        }
    }

    return (
        <View
            style={{
                borderTopWidth: 1,
                borderTopColor: t.border,
                paddingTop: 18,
                marginTop: 6,
            }}
        >
            <View
                style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 8,
                    marginBottom: 12,
                }}
            >
                <Ionicons name='ribbon' size={18} color='#F59E0B' />
                <Text
                    style={{
                        color: t.textPrimary,
                        fontSize: 16,
                        fontWeight: '700',
                    }}
                >
                    {translate('detail.records.title')}
                </Text>
            </View>

            {rows.length === 0 ? (
                <Text
                    style={{
                        color: t.textMuted,
                        fontSize: 13,
                        lineHeight: 19,
                    }}
                >
                    {translate('detail.record.empty')}
                </Text>
            ) : (
                <View
                    style={{
                        backgroundColor: t.card,
                        borderRadius: 12,
                        borderWidth: 1,
                        borderColor: t.border,
                        overflow: 'hidden',
                    }}
                >
                    {rows.map((row, index) => (
                        <View
                            key={row.label}
                            style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                paddingHorizontal: 14,
                                paddingVertical: 13,
                                borderTopWidth: index === 0 ? 0 : 1,
                                borderTopColor: t.border,
                            }}
                        >
                            <Text
                                style={{
                                    color: t.textMuted,
                                    fontSize: 14,
                                    fontWeight: '500',
                                }}
                            >
                                {row.label}
                            </Text>
                            <Text
                                style={{
                                    color: t.accent,
                                    fontSize: 15,
                                    fontWeight: '700',
                                }}
                            >
                                {row.value}
                            </Text>
                        </View>
                    ))}
                </View>
            )}
        </View>
    )
}
