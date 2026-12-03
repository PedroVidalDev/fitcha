import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { Ionicons } from '@expo/vector-icons'
import { Fragment } from 'react'
import { Text, View } from 'react-native'
import { type WeeklyActivityCardProps } from './types'

export function WeeklyActivityCard(props: WeeklyActivityCardProps) {
    const { days, stats } = props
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
                {days.map((day) => (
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

            {stats.length > 0 ? (
                <View
                    style={{
                        flexDirection: 'row',
                        marginTop: 16,
                        paddingTop: 14,
                        borderTopWidth: 1,
                        borderTopColor: t.border,
                    }}
                >
                    {stats.map((stat, index) => (
                        <Fragment key={stat.label}>
                            {index > 0 ? (
                                <View
                                    style={{
                                        width: 1,
                                        backgroundColor: t.border,
                                        marginVertical: 2,
                                    }}
                                />
                            ) : null}
                            <View style={{ flex: 1, alignItems: 'center' }}>
                                <Text
                                    style={{
                                        color: t.textPrimary,
                                        fontSize: 16,
                                        fontWeight: '700',
                                    }}
                                >
                                    {stat.value}
                                </Text>
                                <Text
                                    style={{
                                        color: t.textMuted,
                                        fontSize: 11,
                                        marginTop: 2,
                                    }}
                                >
                                    {stat.label}
                                </Text>
                            </View>
                        </Fragment>
                    ))}
                </View>
            ) : null}
        </View>
    )
}
