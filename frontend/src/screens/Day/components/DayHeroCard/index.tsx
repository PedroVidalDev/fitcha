import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { Text, View } from 'react-native'
import { type DayHeroCardProps } from './types'

export function DayHeroCard(props: DayHeroCardProps) {
    const { workout, totalMachines } = props
    const { t } = useTheme()
    const { t: translate } = useI18n()

    return (
        <View
            style={{
                backgroundColor: t.card,
                borderRadius: 14,
                padding: 16,
                marginBottom: 14,
                borderWidth: 1,
                borderColor: t.border,
            }}
        >
            <View
                style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                }}
            >
                <Text
                    style={{
                        flex: 1,
                        color: t.textPrimary,
                        fontSize: 20,
                        fontWeight: '700',
                    }}
                >
                    {workout.title}
                </Text>
                <View
                    style={{
                        backgroundColor: t.accentSoft,
                        paddingHorizontal: 10,
                        paddingVertical: 4,
                        borderRadius: 8,
                    }}
                >
                    <Text
                        style={{
                            color: t.accent,
                            fontSize: 12,
                            fontWeight: '600',
                        }}
                    >
                        {translate('day.machineCount', {
                            count: totalMachines,
                            pluralSuffix: totalMachines !== 1 ? 's' : '',
                        })}
                    </Text>
                </View>
            </View>
            <Text
                style={{
                    color: t.textMuted,
                    fontSize: 13,
                    lineHeight: 19,
                    marginTop: 6,
                }}
            >
                {workout.description?.trim() ||
                    translate('day.emptyDescription')}
            </Text>
        </View>
    )
}
