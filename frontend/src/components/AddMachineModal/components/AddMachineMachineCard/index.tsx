import { MACHINE_CATEGORIES } from '@/src/constants/categories'
import { MachineImage } from '@/src/components/MachineImage'
import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { Ionicons } from '@expo/vector-icons'
import { Text, TouchableOpacity, View } from 'react-native'
import { type AddMachineMachineCardProps } from './types'

export function AddMachineMachineCard(props: AddMachineMachineCardProps) {
    const { machine, isSelected, onPress, onOpenInstructions } = props
    const { t } = useTheme()
    const { t: translate } = useI18n()
    const hasInstructions = Boolean(
        machine.instructions && machine.instructions.length > 0,
    )

    return (
        <TouchableOpacity
            activeOpacity={0.78}
            onPress={onPress}
            style={{
                flexDirection: 'row',
                gap: 12,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: isSelected ? t.accent : t.border,
                backgroundColor: isSelected ? t.chipBg : t.inputBg,
                padding: 12,
            }}
        >
            {machine.photo ? (
                <MachineImage
                    uri={machine.photo}
                    style={{
                        width: 56,
                        height: 56,
                        borderRadius: 12,
                    }}
                />
            ) : (
                <View
                    style={{
                        width: 56,
                        height: 56,
                        borderRadius: 12,
                        backgroundColor: t.card,
                        borderWidth: 0.5,
                        borderColor: t.border,
                    }}
                />
            )}

            <View style={{ flex: 1 }}>
                <Text
                    style={{
                        color: t.textPrimary,
                        fontSize: 15,
                        fontWeight: '800',
                    }}
                >
                    {machine.name}
                </Text>
                <Text
                    style={{
                        color: isSelected ? t.accent : t.textDim,
                        fontSize: 12,
                        fontWeight: '700',
                        marginTop: 4,
                        textTransform: 'uppercase',
                    }}
                >
                    {translate(
                        MACHINE_CATEGORIES.find(
                            (item) => item.key === machine.categoryKey,
                        )?.labelKey ?? 'categories.peito',
                    )}
                </Text>
                {machine.kind === 'custom' ? (
                    <Text
                        style={{
                            color: t.accent,
                            fontSize: 10,
                            fontWeight: '800',
                            marginTop: 4,
                            textTransform: 'uppercase',
                        }}
                    >
                        {translate('customMachines.badge')}
                    </Text>
                ) : null}
                {!!machine.description && (
                    <Text
                        style={{
                            color: t.textMuted,
                            fontSize: 12,
                            lineHeight: 18,
                            marginTop: 6,
                        }}
                        numberOfLines={2}
                    >
                        {machine.description}
                    </Text>
                )}
                {hasInstructions && onOpenInstructions ? (
                    <TouchableOpacity
                        activeOpacity={0.75}
                        onPress={(event) => {
                            event.stopPropagation?.()
                            onOpenInstructions(machine)
                        }}
                        hitSlop={6}
                        accessibilityRole='button'
                        accessibilityLabel={translate(
                            'exerciseInstructions.accessibilityLabel',
                            { name: machine.name },
                        )}
                        style={{
                            alignSelf: 'flex-start',
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 5,
                            marginTop: 8,
                            paddingHorizontal: 9,
                            paddingVertical: 5,
                            borderRadius: 8,
                            backgroundColor: t.surface,
                            borderWidth: 1,
                            borderColor: t.border,
                        }}
                    >
                        <Ionicons
                            name='list-outline'
                            size={13}
                            color={t.accent}
                        />
                        <Text
                            style={{
                                color: t.textPrimary,
                                fontSize: 11,
                                fontWeight: '700',
                            }}
                        >
                            {translate('exerciseInstructions.cta')}
                        </Text>
                    </TouchableOpacity>
                ) : null}
            </View>
        </TouchableOpacity>
    )
}
