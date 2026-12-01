import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { Text, View } from 'react-native'
import { type HomeHeroCardProps } from './types'

export function HomeHeroCard(props: HomeHeroCardProps) {
    const { summary, firstName } = props
    const { t } = useTheme()
    const { t: translate } = useI18n()

    return (
        <View
            style={{
                backgroundColor: t.card,
                borderRadius: 14,
                padding: 16,
                borderWidth: 1,
                borderColor: t.border,
            }}
        >
            <Text
                style={{
                    color: t.textPrimary,
                    fontSize: 22,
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
                    lineHeight: 19,
                    marginTop: 4,
                }}
            >
                {summary.hasHistory
                    ? translate('home.header.summaryWithHistory', {
                          streak: summary.streak,
                          streakSuffix: summary.streak !== 1 ? 's' : '',
                          recent: summary.recentWorkoutDays,
                          recentSuffix:
                              summary.recentWorkoutDays !== 1 ? 's' : '',
                          activeSuffix:
                              summary.recentWorkoutDays !== 1 ? 's' : '',
                      })
                    : translate('home.header.summaryWithoutHistory')}
            </Text>

            <View
                style={{
                    flexDirection: 'row',
                    gap: 10,
                    marginTop: 14,
                }}
            >
                <View
                    style={{
                        flex: 1,
                        backgroundColor: t.surface,
                        borderRadius: 10,
                        padding: 12,
                    }}
                >
                    <Text
                        style={{
                            color: t.textMuted,
                            fontSize: 11,
                            fontWeight: '600',
                        }}
                    >
                        {translate('home.header.lastWorkout')}
                    </Text>
                    <Text
                        numberOfLines={1}
                        style={{
                            color: t.textPrimary,
                            fontSize: 15,
                            fontWeight: '700',
                            marginTop: 4,
                        }}
                    >
                        {summary.lastWorkoutLabel ??
                            translate('home.header.noRecord')}
                    </Text>
                </View>

                <View
                    style={{
                        flex: 1,
                        backgroundColor: t.accentSoft,
                        borderRadius: 10,
                        padding: 12,
                    }}
                >
                    <Text
                        style={{
                            color: t.accent,
                            fontSize: 11,
                            fontWeight: '600',
                        }}
                    >
                        {translate('home.header.nextTarget')}
                    </Text>
                    <Text
                        numberOfLines={1}
                        style={{
                            color: t.textPrimary,
                            fontSize: 15,
                            fontWeight: '700',
                            marginTop: 4,
                        }}
                    >
                        {summary.nextPlannedDayLabel ??
                            translate('home.header.buildWeek')}
                    </Text>
                </View>
            </View>
        </View>
    )
}
