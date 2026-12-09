import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { Ionicons } from '@expo/vector-icons'
import { Platform, Text, TouchableOpacity, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { formatTime } from '../../helpers'
import { type WorkoutRestTimerCardProps } from './types'

export function WorkoutRestTimerCard(props: WorkoutRestTimerCardProps) {
    const {
        restStartedAt,
        targetSeconds,
        remainingSeconds,
        keyboardHeight = 0,
        onAdjust,
        onConfirmReady,
    } = props
    const { t } = useTheme()
    const { t: translate } = useI18n()
    const insets = useSafeAreaInsets()

    if (!restStartedAt) return null

    const isFinished = remainingSeconds === 0
    const progress =
        targetSeconds > 0
            ? Math.min(1, Math.max(0, remainingSeconds / targetSeconds))
            : 0

    return (
        <View
            style={{
                position: 'absolute',
                left: 16,
                right: 16,
                bottom:
                    keyboardHeight > 0
                        ? keyboardHeight + 12
                        : Math.max(insets.bottom, 14) + 72,
                backgroundColor: t.card,
                borderRadius: 14,
                borderWidth: isFinished ? 1.5 : 1,
                borderColor: isFinished ? t.success : t.border,
                overflow: 'hidden',
                ...Platform.select({
                    ios: {
                        shadowColor: t.shadow,
                        shadowOffset: { width: 0, height: 6 },
                        shadowOpacity: 0.14,
                        shadowRadius: 16,
                    },
                    android: { elevation: 8 },
                }),
            }}
        >
            <View
                style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingHorizontal: 14,
                    paddingVertical: 11,
                    gap: 10,
                }}
            >
                <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => onAdjust(-15)}
                    style={{
                        paddingHorizontal: 10,
                        paddingVertical: 6,
                        borderRadius: 8,
                        backgroundColor: t.surface,
                    }}
                >
                    <Text
                        style={{
                            color: t.accent,
                            fontSize: 13,
                            fontWeight: '700',
                        }}
                    >
                        -15
                    </Text>
                </TouchableOpacity>

                <View style={{ alignItems: 'center' }}>
                    <Text
                        style={{
                            color: isFinished ? t.success : t.textPrimary,
                            fontSize: 20,
                            fontWeight: '700',
                            fontVariant: ['tabular-nums'],
                        }}
                    >
                        {formatTime(remainingSeconds)}
                    </Text>
                    {isFinished ? (
                        <Text
                            style={{
                                color: t.success,
                                fontSize: 11,
                                fontWeight: '700',
                                marginTop: 1,
                            }}
                        >
                            {translate('workout.rest.finishedLabel')}
                        </Text>
                    ) : null}
                </View>

                <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => onAdjust(15)}
                    style={{
                        paddingHorizontal: 10,
                        paddingVertical: 6,
                        borderRadius: 8,
                        backgroundColor: t.surface,
                    }}
                >
                    <Text
                        style={{
                            color: t.accent,
                            fontSize: 13,
                            fontWeight: '700',
                        }}
                    >
                        +15
                    </Text>
                </TouchableOpacity>

                <TouchableOpacity
                    activeOpacity={0.78}
                    onPress={onConfirmReady}
                    accessibilityRole='button'
                    accessibilityLabel={translate('workout.rest.ready')}
                    style={{
                        width: 42,
                        height: 36,
                        borderRadius: 10,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: isFinished ? t.success : t.surface,
                        borderWidth: isFinished ? 0 : 1,
                        borderColor: t.border,
                        marginLeft: 4,
                    }}
                >
                    <Ionicons
                        name='checkmark'
                        size={20}
                        color={isFinished ? '#FFFFFF' : t.textMuted}
                    />
                </TouchableOpacity>
            </View>

            <View
                style={{
                    height: 3,
                    backgroundColor: t.surface,
                    width: '100%',
                }}
            >
                <View
                    style={{
                        height: '100%',
                        width: `${isFinished ? 100 : Math.round(progress * 100)}%`,
                        backgroundColor: isFinished ? t.success : t.accent,
                    }}
                />
            </View>
        </View>
    )
}
