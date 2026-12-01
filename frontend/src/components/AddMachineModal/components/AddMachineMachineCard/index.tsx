import { MACHINE_CATEGORIES } from '@/src/constants/categories'
import { resolveMachineImages } from '@/src/components/ExerciseImageGalleryModal/helpers'
import { MachineImage } from '@/src/components/MachineImage'
import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { Ionicons } from '@expo/vector-icons'
import { Text, TouchableOpacity, View } from 'react-native'
import { type AddMachineMachineCardProps } from './types'

export function AddMachineMachineCard(props: AddMachineMachineCardProps) {
    const { machine, isSelected, onPress, onOpenInstructions, onOpenImages } =
        props
    const { t } = useTheme()
    const { t: translate } = useI18n()
    const hasInstructions = Boolean(
        machine.instructions && machine.instructions.length > 0,
    )
    const galleryImages = resolveMachineImages(machine.photo, machine.images)
    const thumbnailUri = galleryImages[0]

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
            {thumbnailUri ? (
                <TouchableOpacity
                    activeOpacity={0.84}
                    disabled={!onOpenImages}
                    onPress={(event) => {
                        event.stopPropagation?.()
                        onOpenImages?.(machine)
                    }}
                    accessibilityRole='button'
                    accessibilityLabel={translate(
                        'imageGallery.expandAccessibility',
                        { name: machine.name },
                    )}
                    style={{
                        width: 56,
                        height: 56,
                        borderRadius: 12,
                        overflow: 'hidden',
                        position: 'relative',
                    }}
                >
                    <MachineImage
                        uri={thumbnailUri}
                        style={{
                            width: 56,
                            height: 56,
                        }}
                    />
                    {galleryImages.length > 1 ? (
                        <View
                            style={{
                                position: 'absolute',
                                right: 3,
                                bottom: 3,
                                backgroundColor: 'rgba(0, 0, 0, 0.72)',
                                borderRadius: 6,
                                paddingHorizontal: 4,
                                paddingVertical: 1,
                            }}
                        >
                            <Text
                                style={{
                                    color: '#FFFFFF',
                                    fontSize: 9,
                                    fontWeight: '800',
                                }}
                            >
                                {galleryImages.length}
                            </Text>
                        </View>
                    ) : null}
                </TouchableOpacity>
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
