import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { Text, View } from 'react-native'
import { DashboardPanel } from '../DashboardPanel'
import { type HomeRhythmSectionProps } from './types'

export function HomeRhythmSection(props: HomeRhythmSectionProps) {
    const { summary } = props
    const { t } = useTheme()
    const { t: translate } = useI18n()

    return (
        <DashboardPanel>
            <Text
                style={{
                    color: t.textPrimary,
                    fontSize: 17,
                    fontWeight: '700',
                }}
            >
                {summary.scheduledDayCount > 0
                    ? translate('home.rhythm.titleWithCount', {
                          count: summary.scheduledDayCount,
                          daySuffix: summary.scheduledDayCount > 1 ? 's' : '',
                          builtSuffix: summary.scheduledDayCount > 1 ? 's' : '',
                      })
                    : translate('home.rhythm.titleEmpty')}
            </Text>
            <Text
                style={{
                    color: t.textMuted,
                    fontSize: 13,
                    lineHeight: 19,
                    marginTop: 4,
                }}
            >
                {summary.nextPlannedDayLabel
                    ? translate('home.rhythm.subtitleWithNext', {
                          next: summary.nextPlannedDayLabel,
                      })
                    : translate('home.rhythm.subtitleEmpty')}
            </Text>

            <View
                style={{
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    gap: 8,
                    marginTop: 14,
                }}
            >
                {summary.weekPlan.map((day) => {
                    const isActive = day.machineCount > 0

                    return (
                        <View
                            key={day.dayIndex}
                            style={{
                                width: '22.5%',
                                minWidth: 68,
                                backgroundColor: day.isToday
                                    ? t.accentSoft
                                    : t.surface,
                                borderRadius: 10,
                                paddingVertical: 10,
                                paddingHorizontal: 10,
                                borderWidth: 1,
                                borderColor: day.isToday ? t.accent : t.border,
                                opacity: isActive ? 1 : 0.72,
                            }}
                        >
                            <Text
                                style={{
                                    color: day.isToday ? t.accent : t.textMuted,
                                    fontSize: 11,
                                    fontWeight: '700',
                                }}
                            >
                                {day.shortLabel}
                            </Text>
                            <Text
                                style={{
                                    color: isActive
                                        ? t.textPrimary
                                        : t.textMuted,
                                    fontSize: 18,
                                    fontWeight: '700',
                                    marginTop: 4,
                                }}
                            >
                                {day.machineCount}
                            </Text>
                            <Text
                                numberOfLines={1}
                                style={{
                                    color: t.textDim,
                                    fontSize: 10,
                                    marginTop: 2,
                                }}
                            >
                                {translate('week.machineCount', {
                                    count: day.machineCount,
                                    pluralSuffix:
                                        day.machineCount !== 1 ? 's' : '',
                                })}
                            </Text>
                        </View>
                    )
                })}
            </View>
        </DashboardPanel>
    )
}
