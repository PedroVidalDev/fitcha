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
                        fontSize: 14,
                        fontWeight: '700',
                        marginBottom: 14,
                    }}
                >
                    {translate('home.activity.title')}
                </Text>

                <View
                    style={{
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        gap: 4,
                    }}
                >
                    {summary.weekActivity.map((day) => (
                        <View
                            key={day.key}
                            style={{ alignItems: 'center', gap: 6, flex: 1 }}
                        >
                            <Text
                                style={{
                                    color: day.isToday ? t.accent : t.textMuted,
                                    fontSize: 11,
                                    fontWeight: day.isToday ? '700' : '500',
                                }}
                            >
                                {day.weekdayLabel}
                            </Text>
                            <View
                                style={{
                                    width: 34,
                                    height: 34,
                                    borderRadius: 17,
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    backgroundColor: day.isTrained
                                        ? t.accent
                                        : day.isToday
                                          ? t.accentSoft
                                          : t.surface,
                                    borderWidth:
                                        !day.isTrained && day.isToday ? 1.5 : 0,
                                    borderColor: t.accent,
                                }}
                            >
                                {day.isTrained ? (
                                    <Ionicons
                                        name='checkmark'
                                        size={18}
                                        color={t.btnColor}
                                    />
                                ) : (
                                    <Text
                                        style={{
                                            color: day.isToday
                                                ? t.accent
                                                : t.textDim,
                                            fontSize: 12,
                                            fontWeight: '700',
                                        }}
                                    >
                                        {day.dayNumber}
                                    </Text>
                                )}
                            </View>
                        </View>
                    ))}
                </View>

                <View
                    style={{
                        flexDirection: 'row',
                        marginTop: 16,
                        paddingTop: 14,
                        borderTopWidth: 1,
                        borderTopColor: t.border,
                    }}
                >
                    <View style={{ flex: 1, alignItems: 'center' }}>
                        <Text
                            style={{
                                color: t.textPrimary,
                                fontSize: 16,
                                fontWeight: '700',
                            }}
                        >
                            {summary.recentWorkoutDays}/7
                        </Text>
                        <Text
                            style={{
                                color: t.textMuted,
                                fontSize: 11,
                                marginTop: 2,
                            }}
                        >
                            {translate('home.stats.last7Title')}
                        </Text>
                    </View>

                    <View
                        style={{
                            width: 1,
                            backgroundColor: t.border,
                            marginVertical: 2,
                        }}
                    />

                    <View style={{ flex: 1, alignItems: 'center' }}>
                        <Text
                            style={{
                                color: t.textPrimary,
                                fontSize: 16,
                                fontWeight: '700',
                            }}
                        >
                            {summary.monthlyWorkoutDays}
                        </Text>
                        <Text
                            style={{
                                color: t.textMuted,
                                fontSize: 11,
                                marginTop: 2,
                            }}
                        >
                            {translate('home.stats.monthTitle')}
                        </Text>
                    </View>

                    <View
                        style={{
                            width: 1,
                            backgroundColor: t.border,
                            marginVertical: 2,
                        }}
                    />

                    <View style={{ flex: 1, alignItems: 'center' }}>
                        <Text
                            style={{
                                color: t.textPrimary,
                                fontSize: 16,
                                fontWeight: '700',
                            }}
                        >
                            {summary.scheduledDayCount}
                        </Text>
                        <Text
                            style={{
                                color: t.textMuted,
                                fontSize: 11,
                                marginTop: 2,
                            }}
                        >
                            {translate('home.stats.weekTitle')}
                        </Text>
                    </View>
                </View>
            </View>
        </View>
    )
}
