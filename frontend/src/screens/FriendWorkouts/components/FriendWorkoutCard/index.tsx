import { CategoryBadge } from '@/src/components/CategoryBadge'
import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { Ionicons } from '@expo/vector-icons'
import { useMemo } from 'react'
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native'
import { type FriendWorkoutCardProps } from './types'

export function FriendWorkoutCard(props: FriendWorkoutCardProps) {
    const { workout, isCopying, disableCopy, onPressOpen, onPressCopy } = props
    const { t } = useTheme()
    const { t: translate } = useI18n()

    const categories = useMemo(
        () => [...new Set(workout.machines.map((m) => m.categoryKey))],
        [workout.machines],
    )
    const machinePreview = workout.machines.map((m) => m.name).join(', ')

    return (
        <TouchableOpacity
            activeOpacity={0.84}
            onPress={onPressOpen}
            style={{
                backgroundColor: t.card,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: t.border,
                padding: 16,
                gap: 10,
            }}
        >
            <View
                style={{
                    flexDirection: 'row',
                    alignItems: 'flex-start',
                    justifyContent: 'space-between',
                    gap: 10,
                }}
            >
                <View style={{ flex: 1, minWidth: 0 }}>
                    {workout.folderName ? (
                        <View
                            style={{
                                flexDirection: 'row',
                                alignItems: 'center',
                                alignSelf: 'flex-start',
                                gap: 5,
                                paddingHorizontal: 8,
                                paddingVertical: 3,
                                borderRadius: 7,
                                backgroundColor: t.accentSoft,
                                marginBottom: 6,
                                maxWidth: '100%',
                            }}
                        >
                            <Ionicons
                                name='folder-outline'
                                size={12}
                                color={t.accent}
                            />
                            <Text
                                numberOfLines={1}
                                style={{
                                    color: t.accent,
                                    fontSize: 11,
                                    fontWeight: '700',
                                }}
                            >
                                {workout.folderName}
                            </Text>
                        </View>
                    ) : null}
                    <Text
                        numberOfLines={1}
                        style={{
                            color: t.textPrimary,
                            fontSize: 16,
                            fontWeight: '800',
                        }}
                    >
                        {workout.title}
                    </Text>
                    <Text
                        style={{
                            color: t.textMuted,
                            fontSize: 12,
                            marginTop: 2,
                        }}
                    >
                        {translate('day.machineCount', {
                            count: workout.machineCount,
                            pluralSuffix: workout.machineCount === 1 ? '' : 's',
                        })}
                    </Text>
                </View>

                <Ionicons name='chevron-forward' size={18} color={t.textDim} />
            </View>

            {workout.description ? (
                <Text
                    numberOfLines={2}
                    style={{
                        color: t.textMuted,
                        fontSize: 13,
                        lineHeight: 18,
                    }}
                >
                    {workout.description}
                </Text>
            ) : null}

            {categories.length > 0 ? (
                <View
                    style={{
                        flexDirection: 'row',
                        flexWrap: 'wrap',
                        gap: 6,
                    }}
                >
                    {categories.map((categoryKey) => (
                        <CategoryBadge
                            key={categoryKey}
                            categoryKey={categoryKey}
                        />
                    ))}
                </View>
            ) : null}

            {machinePreview ? (
                <Text
                    numberOfLines={2}
                    style={{
                        color: t.textDim,
                        fontSize: 12,
                        lineHeight: 18,
                    }}
                >
                    {machinePreview}
                </Text>
            ) : null}

            <View
                style={{
                    flexDirection: 'row',
                    gap: 8,
                    marginTop: 4,
                }}
            >
                <TouchableOpacity
                    activeOpacity={0.78}
                    onPress={onPressOpen}
                    style={{
                        flex: 1,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 6,
                        paddingVertical: 10,
                        borderRadius: 10,
                        backgroundColor: t.surface,
                        borderWidth: 1,
                        borderColor: t.border,
                    }}
                >
                    <Ionicons
                        name='trophy-outline'
                        size={15}
                        color={t.textPrimary}
                    />
                    <Text
                        style={{
                            color: t.textPrimary,
                            fontSize: 13,
                            fontWeight: '700',
                        }}
                    >
                        {translate('friendWorkouts.viewRecords')}
                    </Text>
                </TouchableOpacity>

                <TouchableOpacity
                    activeOpacity={0.82}
                    disabled={disableCopy}
                    onPress={(event) => {
                        event.stopPropagation?.()
                        onPressCopy()
                    }}
                    style={{
                        flex: 1,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 6,
                        paddingVertical: 10,
                        borderRadius: 10,
                        backgroundColor: t.accentSoft,
                        borderWidth: 1,
                        borderColor: t.accent + '45',
                        opacity: disableCopy && !isCopying ? 0.55 : 1,
                    }}
                >
                    {isCopying ? (
                        <ActivityIndicator size='small' color={t.accent} />
                    ) : (
                        <Ionicons
                            name='copy-outline'
                            size={15}
                            color={t.accent}
                        />
                    )}
                    <Text
                        style={{
                            color: t.accent,
                            fontSize: 13,
                            fontWeight: '700',
                        }}
                    >
                        {isCopying
                            ? translate('friendWorkouts.copying')
                            : translate('friendWorkouts.copyOne')}
                    </Text>
                </TouchableOpacity>
            </View>
        </TouchableOpacity>
    )
}
