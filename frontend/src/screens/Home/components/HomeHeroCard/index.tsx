import { WeeklyActivityCard } from '@/src/components/WeeklyActivityCard'
import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { Ionicons } from '@expo/vector-icons'
import { Text, View } from 'react-native'
import { type HomeHeroCardProps } from './types'

export function HomeHeroCard(props: HomeHeroCardProps) {
    const { summary, firstName } = props
    const { t } = useTheme()
    const { t: translate } = useI18n()

    return (
        <View style={{ gap: 14 }}>
            <View
                style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                }}
            >
                <View style={{ flex: 1 }}>
                    <Text
                        style={{
                            color: t.textPrimary,
                            fontSize: 24,
                            fontWeight: '700',
                        }}
                    >
                        {translate('home.header.greeting', {
                            name: firstName,
                        })}
                    </Text>
                    <Text
                        style={{
                            color: t.textMuted,
                            fontSize: 13,
                            marginTop: 2,
                        }}
                    >
                        {summary.lastWorkoutLabel
                            ? `${translate('home.header.lastWorkout')}: ${summary.lastWorkoutLabel}`
                            : translate('home.header.summaryWithoutHistory')}
                    </Text>
                </View>

                <View
                    style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 5,
                        backgroundColor: t.accentSoft,
                        paddingHorizontal: 12,
                        paddingVertical: 7,
                        borderRadius: 999,
                    }}
                >
                    <Ionicons name='flame' size={16} color={t.accent} />
                    <Text
                        style={{
                            color: t.accent,
                            fontSize: 14,
                            fontWeight: '700',
                        }}
                    >
                        {summary.streak}d
                    </Text>
                </View>
            </View>

            <WeeklyActivityCard
                days={summary.weekActivity}
                stats={[
                    {
                        label: translate('home.stats.last7Title'),
                        value: `${summary.recentWorkoutDays}/7`,
                    },
                    {
                        label: translate('home.stats.monthTitle'),
                        value: `${summary.monthlyWorkoutDays}`,
                    },
                    {
                        label: translate('home.stats.weekTitle'),
                        value: `${summary.scheduledDayCount}`,
                    },
                ]}
            />
        </View>
    )
}
