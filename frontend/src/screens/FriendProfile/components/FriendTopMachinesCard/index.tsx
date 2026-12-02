import { getCategoryByKey } from '@/src/constants/categories'
import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { Text, View } from 'react-native'
import { formatMachineHighlightMetric } from '../../helpers'
import { type FriendTopMachinesCardProps } from './types'

export function FriendTopMachinesCard(props: FriendTopMachinesCardProps) {
    const { machines } = props
    const { t } = useTheme()
    const { t: translate } = useI18n()
    const kgUnit = translate('common.units.kg')

    return (
        <View style={{ gap: 8 }}>
            <Text
                style={{
                    color: t.textPrimary,
                    fontSize: 16,
                    fontWeight: '700',
                    paddingHorizontal: 2,
                }}
            >
                {translate('friendProfile.topMachines.title')}
            </Text>

            {machines.length === 0 ? (
                <View
                    style={{
                        backgroundColor: t.card,
                        borderRadius: 14,
                        borderWidth: 1,
                        borderColor: t.border,
                        padding: 18,
                    }}
                >
                    <Text
                        style={{
                            color: t.textMuted,
                            fontSize: 13,
                            lineHeight: 19,
                        }}
                    >
                        {translate('friendProfile.topMachines.empty')}
                    </Text>
                </View>
            ) : (
                <View
                    style={{
                        backgroundColor: t.card,
                        borderRadius: 14,
                        borderWidth: 1,
                        borderColor: t.border,
                        overflow: 'hidden',
                    }}
                >
                    {machines.map((machine, index) => {
                        const category = getCategoryByKey(machine.categoryKey)
                        const unit = translate(
                            machine.sessionCount === 1
                                ? 'friendProfile.topMachines.sessionSingular'
                                : 'friendProfile.topMachines.sessionPlural',
                        )

                        return (
                            <View
                                key={machine.machineId}
                                style={{
                                    flexDirection: 'row',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    gap: 12,
                                    paddingHorizontal: 14,
                                    paddingVertical: 13,
                                    borderTopWidth: index === 0 ? 0 : 1,
                                    borderTopColor: t.border,
                                }}
                            >
                                <View style={{ flex: 1, minWidth: 0 }}>
                                    <Text
                                        numberOfLines={1}
                                        style={{
                                            color: t.textPrimary,
                                            fontSize: 14,
                                            fontWeight: '700',
                                        }}
                                    >
                                        {machine.name}
                                    </Text>
                                    <Text
                                        numberOfLines={1}
                                        style={{
                                            color: t.textMuted,
                                            fontSize: 12,
                                            marginTop: 2,
                                        }}
                                    >
                                        {translate(category.labelKey)} ·{' '}
                                        {translate(
                                            'friendProfile.topMachines.sessions',
                                            {
                                                count: machine.sessionCount,
                                                unit,
                                            },
                                        )}
                                    </Text>
                                </View>

                                <View style={{ alignItems: 'flex-end' }}>
                                    <Text
                                        style={{
                                            color: t.accent,
                                            fontSize: 14,
                                            fontWeight: '700',
                                            fontVariant: ['tabular-nums'],
                                        }}
                                    >
                                        {formatMachineHighlightMetric(
                                            machine,
                                            kgUnit,
                                        )}
                                    </Text>
                                    <Text
                                        style={{
                                            color: t.textDim,
                                            fontSize: 11,
                                        }}
                                    >
                                        {translate(
                                            'friendProfile.topMachines.bestRecord',
                                        )}
                                    </Text>
                                </View>
                            </View>
                        )
                    })}
                </View>
            )}
        </View>
    )
}
