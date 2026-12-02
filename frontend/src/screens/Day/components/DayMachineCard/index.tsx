import { AnimatedCard } from '@/src/components/AnimatedCard'
import { CategoryBadge } from '@/src/components/CategoryBadge'
import { GradientCard } from '@/src/components/GradientCard'
import { MachineImage } from '@/src/components/MachineImage'
import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { Ionicons } from '@expo/vector-icons'
import { Text, View } from 'react-native'
import { type DayMachineCardProps } from './types'

export function DayMachineCard(props: DayMachineCardProps) {
    const { item, index, onPress, onLongPress } = props
    const { t } = useTheme()
    const { t: translate } = useI18n()

    return (
        <AnimatedCard index={index}>
            <GradientCard onPress={onPress} onLongPress={onLongPress}>
                {item.photo ? (
                    <MachineImage
                        uri={item.photo}
                        style={{
                            width: 44,
                            height: 44,
                            borderRadius: 22,
                            borderWidth: 1,
                            borderColor: t.border,
                        }}
                    />
                ) : (
                    <View
                        style={{
                            width: 44,
                            height: 44,
                            borderRadius: 22,
                            backgroundColor: t.accentSoft,
                            justifyContent: 'center',
                            alignItems: 'center',
                        }}
                    >
                        <Ionicons
                            name='barbell-outline'
                            size={20}
                            color={t.accent}
                        />
                    </View>
                )}

                <View style={{ flex: 1 }}>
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
                            marginTop: 4,
                        }}
                    >
                        <CategoryBadge categoryKey={item.categoryKey} />
                        {item.lastWeight ? (
                            <Text
                                style={{
                                    color: t.textMuted,
                                    fontSize: 12,
                                    fontWeight: '600',
                                }}
                            >
                                {translate('day.maxWeight', {
                                    weight: item.lastWeight,
                                })}
                            </Text>
                        ) : null}
                    </View>
                </View>

                <Ionicons name='chevron-forward' size={18} color={t.textDim} />
            </GradientCard>
        </AnimatedCard>
    )
}
