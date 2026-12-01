import { useI18n } from '@/src/contexts/I18nContext'
import { useTheme } from '@/src/contexts/ThemeContext'
import { Ionicons } from '@expo/vector-icons'
import { Text, TouchableOpacity, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { type WorkoutFooterActionsProps } from './types'

export function WorkoutFooterActions(props: WorkoutFooterActionsProps) {
    const { canGoBack, isLast, onPressBack, onPressNext } = props
    const { t } = useTheme()
    const { t: translate } = useI18n()
    const insets = useSafeAreaInsets()

    return (
        <View
            style={{
                backgroundColor: t.headerBg,
                borderTopWidth: 1,
                borderTopColor: t.border,
                paddingHorizontal: 16,
                paddingTop: 12,
                paddingBottom: Math.max(insets.bottom, 14),
            }}
        >
            <View style={{ flexDirection: 'row', gap: 10 }}>
                <TouchableOpacity
                    activeOpacity={0.75}
                    onPress={onPressBack}
                    disabled={!canGoBack}
                    style={{
                        flex: 0.9,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 6,
                        paddingVertical: 13,
                        borderRadius: 10,
                        backgroundColor: t.surface,
                        borderWidth: 1,
                        borderColor: t.border,
                        opacity: canGoBack ? 1 : 0.4,
                    }}
                >
                    <Ionicons
                        name='chevron-back'
                        size={18}
                        color={t.textPrimary}
                    />
                    <Text
                        style={{
                            color: t.textPrimary,
                            fontSize: 14,
                            fontWeight: '600',
                        }}
                    >
                        {translate('common.actions.back')}
                    </Text>
                </TouchableOpacity>

                <TouchableOpacity
                    activeOpacity={0.82}
                    onPress={onPressNext}
                    style={{
                        flex: 1.5,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 8,
                        paddingVertical: 13,
                        borderRadius: 10,
                        backgroundColor: t.accent,
                    }}
                >
                    <Text
                        style={{
                            color: t.btnColor,
                            fontSize: 15,
                            fontWeight: '700',
                        }}
                    >
                        {isLast
                            ? translate('common.actions.finishWorkout')
                            : translate('workout.nextMachine')}
                    </Text>
                    <Ionicons
                        name={isLast ? 'checkmark-done' : 'chevron-forward'}
                        size={18}
                        color={t.btnColor}
                    />
                </TouchableOpacity>
            </View>
        </View>
    )
}
