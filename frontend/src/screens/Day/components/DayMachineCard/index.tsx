import { CategoryBadge } from '@/src/components/CategoryBadge'
import { MachineImage } from '@/src/components/MachineImage'
import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { Ionicons } from '@expo/vector-icons'
import { Platform, Pressable, Text, TouchableOpacity, View } from 'react-native'
import { type DayMachineCardProps } from './types'

export function DayMachineCard(props: DayMachineCardProps) {
    const {
        item,
        showDragHandle = false,
        isDragged = false,
        onPress,
        onDelete,
    } = props
    const { t } = useTheme()
    const { t: translate } = useI18n()

    return (
        <Pressable
            onPress={onPress}
            style={({ pressed }) => ({
                borderRadius: 14,
                backgroundColor: t.card,
                borderWidth: isDragged ? 1.5 : 1,
                borderColor: isDragged ? t.accent : t.border,
                opacity: pressed && !isDragged ? 0.8 : 1,
                ...Platform.select({
                    ios: {
                        shadowColor: t.shadow,
                        shadowOffset: { width: 0, height: isDragged ? 8 : 1 },
                        shadowOpacity: isDragged
                            ? 0.22
                            : t.mode === 'light'
                              ? 0.04
                              : 0.16,
                        shadowRadius: isDragged ? 14 : 4,
                    },
                    android: {
                        elevation: isDragged ? 8 : t.mode === 'light' ? 1 : 2,
                    },
                }),
            })}
        >
            <View
                style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    paddingVertical: 14,
                    paddingHorizontal: 14,
                    gap: 12,
                }}
            >
                {showDragHandle ? (
                    <Ionicons
                        name='reorder-three-outline'
                        size={20}
                        color={isDragged ? t.accent : t.textDim}
                    />
                ) : null}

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
                        selectable={false}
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

                <TouchableOpacity
                    accessibilityRole='button'
                    accessibilityLabel={translate('day.removeAccessibility')}
                    hitSlop={6}
                    onPress={(event) => {
                        event.stopPropagation?.()
                        onDelete()
                    }}
                    style={{
                        padding: 6,
                    }}
                >
                    <Ionicons
                        name='trash-outline'
                        size={18}
                        color={t.textDim}
                    />
                </TouchableOpacity>

                <Ionicons name='chevron-forward' size={18} color={t.textDim} />
            </View>
        </Pressable>
    )
}
