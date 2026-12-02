import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { Ionicons } from '@expo/vector-icons'
import { Text, TouchableOpacity, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { formatTime } from '../../helpers'
import { type WorkoutHeaderProps } from './types'

export function WorkoutHeader(props: WorkoutHeaderProps) {
    const {
        elapsed,
        totalVolume,
        totalConfirmedSets,
        isRestActive,
        onToggleRestTimer,
        onFinish,
        onQuit,
    } = props
    const { t } = useTheme()
    const { t: translate } = useI18n()
    const insets = useSafeAreaInsets()

    const formattedVolume = `${totalVolume.toLocaleString()} ${translate('common.units.kg')}`

    return (
        <View
            style={{
                backgroundColor: t.headerBg,
                paddingTop: Math.max(insets.top, 12),
                borderBottomWidth: 1,
                borderBottomColor: t.border,
            }}
        >
            <View
                style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingHorizontal: 16,
                    paddingVertical: 10,
                }}
            >
                <View
                    style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 8,
                    }}
                >
                    <TouchableOpacity
                        onPress={onQuit}
                        hitSlop={8}
                        style={{
                            width: 34,
                            height: 34,
                            borderRadius: 10,
                            alignItems: 'center',
                            justifyContent: 'center',
                        }}
                    >
                        <Ionicons
                            name='chevron-down'
                            size={24}
                            color={t.textPrimary}
                        />
                    </TouchableOpacity>
                    <Text
                        style={{
                            color: t.textPrimary,
                            fontSize: 16,
                            fontWeight: '700',
                        }}
                    >
                        {translate('workout.header.title')}
                    </Text>
                </View>

                <View
                    style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 10,
                    }}
                >
                    <TouchableOpacity
                        onPress={onToggleRestTimer}
                        activeOpacity={0.75}
                        style={{
                            width: 36,
                            height: 36,
                            borderRadius: 10,
                            backgroundColor: isRestActive
                                ? t.accentSoft
                                : t.surface,
                            alignItems: 'center',
                            justifyContent: 'center',
                        }}
                    >
                        <Ionicons
                            name='timer-outline'
                            size={20}
                            color={isRestActive ? t.accent : t.textPrimary}
                        />
                    </TouchableOpacity>

                    <TouchableOpacity
                        onPress={onFinish}
                        activeOpacity={0.82}
                        style={{
                            backgroundColor: t.accent,
                            paddingHorizontal: 16,
                            paddingVertical: 9,
                            borderRadius: 9,
                        }}
                    >
                        <Text
                            style={{
                                color: t.btnColor,
                                fontSize: 14,
                                fontWeight: '700',
                            }}
                        >
                            {translate('common.actions.finish')}
                        </Text>
                    </TouchableOpacity>
                </View>
            </View>

            <View
                style={{
                    flexDirection: 'row',
                    paddingHorizontal: 16,
                    paddingTop: 6,
                    paddingBottom: 12,
                    borderTopWidth: 1,
                    borderTopColor: t.border,
                    gap: 12,
                }}
            >
                <View style={{ flex: 1 }}>
                    <Text
                        style={{
                            color: t.textMuted,
                            fontSize: 11,
                            fontWeight: '500',
                        }}
                    >
                        {translate('workout.metrics.duration')}
                    </Text>
                    <Text
                        style={{
                            color: t.accent,
                            fontSize: 15,
                            fontWeight: '700',
                            marginTop: 2,
                            fontVariant: ['tabular-nums'],
                        }}
                    >
                        {formatTime(elapsed)}
                    </Text>
                </View>

                <View style={{ flex: 1 }}>
                    <Text
                        style={{
                            color: t.textMuted,
                            fontSize: 11,
                            fontWeight: '500',
                        }}
                    >
                        {translate('workout.metrics.volume')}
                    </Text>
                    <Text
                        style={{
                            color: t.textPrimary,
                            fontSize: 15,
                            fontWeight: '700',
                            marginTop: 2,
                            fontVariant: ['tabular-nums'],
                        }}
                    >
                        {formattedVolume}
                    </Text>
                </View>

                <View style={{ flex: 0.7 }}>
                    <Text
                        style={{
                            color: t.textMuted,
                            fontSize: 11,
                            fontWeight: '500',
                        }}
                    >
                        {translate('workout.metrics.sets')}
                    </Text>
                    <Text
                        style={{
                            color: t.textPrimary,
                            fontSize: 15,
                            fontWeight: '700',
                            marginTop: 2,
                            fontVariant: ['tabular-nums'],
                        }}
                    >
                        {totalConfirmedSets}
                    </Text>
                </View>
            </View>
        </View>
    )
}
