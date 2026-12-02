import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { Platform, Text, TouchableOpacity, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { formatTime } from '../../helpers'
import { type WorkoutRestTimerCardProps } from './types'

export function WorkoutRestTimerCard(props: WorkoutRestTimerCardProps) {
    const { restStartedAt, targetSeconds, remainingSeconds, onAdjust, onSkip } =
        props
    const { t } = useTheme()
    const { t: translate } = useI18n()
    const insets = useSafeAreaInsets()

    if (!restStartedAt) return null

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
                bottom: Math.max(insets.bottom, 14) + 72,
                backgroundColor: t.card,
                borderRadius: 14,
                borderWidth: 1,
                borderColor: t.border,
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

                <Text
                    style={{
                        color:
                            remainingSeconds === 0 ? t.success : t.textPrimary,
                        fontSize: 20,
                        fontWeight: '700',
                        fontVariant: ['tabular-nums'],
                    }}
                >
                    {formatTime(remainingSeconds)}
                </Text>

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
                    activeOpacity={0.82}
                    onPress={onSkip}
                    style={{
                        backgroundColor: t.accent,
                        paddingHorizontal: 18,
                        paddingVertical: 8,
                        borderRadius: 9,
                        marginLeft: 4,
                    }}
                >
                    <Text
                        style={{
                            color: t.btnColor,
                            fontSize: 14,
                            fontWeight: '700',
                        }}
                    >
                        {translate('workout.rest.skip')}
                    </Text>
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
                        width: `${Math.round(progress * 100)}%`,
                        backgroundColor:
                            remainingSeconds === 0 ? t.success : t.accent,
                    }}
                />
            </View>
        </View>
    )
}
